COURSE.deepen('vpc', {
lessons: [
{ min: 35, body: `
## Aprofundando: planejamento de CIDR
O número de endereços de um bloco é 2 elevado a (32 menos o prefixo).
| Prefixo | Endereços | Utilizáveis em sub-rede AWS |
| /28 | 16 | 11 |
| /26 | 64 | 59 |
| /24 | 256 | 251 |
| /20 | 4.096 | 4.091 |
| /16 | 65.536 | – (tamanho máximo de VPC) |
Em {{10.0.1.0/24}} ficam reservados: {{.0}} (rede), {{.1}} (roteador), {{.2}} (DNS), {{.3}} (uso futuro) e {{.255}} (broadcast, que a VPC não suporta). O DNS da VPC também responde no endereço **base da VPC + 2**.
- Não é possível redimensionar uma sub-rede. Dá para **adicionar CIDRs secundários** à VPC
- Reserve folga: ALB, endpoints, Lambda em VPC, tarefas Fargate e pods do EKS consomem IPs
- Planeje faixas únicas por VPC e por filial desde o início. CIDR sobreposto impede peering e roteamento
## Um layout de referência
| Sub-rede | AZ a | AZ b | Rota padrão |
| Pública (ALB, NAT) | 10.0.0.0/24 | 10.0.1.0/24 | Internet Gateway |
| Aplicação | 10.0.16.0/20 | 10.0.32.0/20 | NAT |
| Dados | 10.0.64.0/24 | 10.0.65.0/24 | Nenhuma |
## Como a route table decide
| Destino | Alvo |
| 10.0.0.0/16 | local |
| 10.1.0.0/16 | peering |
| 10.1.5.0/24 | Transit Gateway |
| 0.0.0.0/0 | NAT |
Um pacote para {{10.1.5.9}} segue para o **Transit Gateway**, porque /24 é mais específico que /16. Um pacote para {{10.1.9.9}} usa o peering. A rota local garante a comunicação entre sub-redes da VPC. Para forçar inspeção entre sub-redes, é possível criar rotas mais específicas apontando para um appliance ou endpoint de firewall.
Cada sub-rede usa **uma** route table. Sem associação explícita, usa a **main route table**. Manter a principal sem rota para a internet evita exposição acidental.
## NAT Gateway: zonal e regional
O modelo clássico, ainda o padrão ao criar, é o **zonal**: o gateway vive em uma sub-rede e uma AZ. Em novembro de 2025 a AWS lançou o modo **regional**, que se expande pelas AZs onde há cargas.
| | Zonal | Regional |
| Alta disponibilidade | Você cria um por AZ | Expansão entre AZs gerenciada (no modo automático) |
| Conectividade privada (private NAT) | Sim | Não |
:::warn Para a prova
Muitas questões foram escritas antes do modo regional e esperam **"um NAT Gateway em cada AZ"**. No modo regional, enquanto o gateway não se expande para uma AZ nova, o tráfego dela passa por outra AZ.
:::
## Diagnóstico de limites do NAT
- Muitas conexões simultâneas para o **mesmo destino** podem esgotar portas. A métrica {{ErrorPortAllocation}} do CloudWatch denuncia isso
- O custo tem duas partes: **por hora** e **por GB processado**
## IPv6
Endereços IPv6 na VPC são globalmente roteáveis. A privacidade vem de rotas e firewalls: o **Egress-Only Internet Gateway** permite saída iniciada de dentro e bloqueia conexões iniciadas de fora. Para clientes IPv6 acessarem destinos IPv4, existe a combinação **DNS64 + NAT64**.
` },
{ min: 30, body: `
## Aprofundando: portas efêmeras
Quando um cliente conecta na porta 443, a resposta volta para uma porta temporária alta escolhida pelo cliente. Como a NACL é stateless, essa volta precisa de regra.
### NACL de uma sub-rede web
| Direção | Nº | Porta | Origem ou destino | Ação |
| Entrada | 90 | Todas | 203.0.113.25/32 | Deny |
| Entrada | 100 | 443 | 0.0.0.0/0 | Allow |
| Entrada | * | Todas | 0.0.0.0/0 | Deny |
| Saída | 100 | 1024-65535 | 0.0.0.0/0 | Allow |
| Saída | * | Todas | 0.0.0.0/0 | Deny |
A regra 90 vem antes da 100, então o IP bloqueado não alcança a 443. Se a numeração fosse invertida, o bloqueio nunca seria avaliado. Essa NACL cobre apenas respostas a clientes: se as instâncias **iniciarem** conexões (ou o ALB precisar falar com destinos em outra sub-rede), são necessárias mais regras.
## Cadeia de Security Groups
| SG | Entrada permitida | Origem |
| sg-alb | 443 | 0.0.0.0/0 |
| sg-app | 8080 | sg-alb |
| sg-db | 5432 | sg-app |
Não há IPs fixos na cadeia interna, e instâncias novas herdam a regra ao entrar no grupo. As regras de vários SGs em uma interface são **somadas**.
:::tip
Como o SG é stateful e rastreia conexões, **remover uma regra** não necessariamente derruba na hora conexões já estabelecidas e rastreadas. Para bloqueio imediato em nível de sub-rede, a NACL avalia cada pacote.
:::
## Lendo um VPC Flow Log
~~~
2 123456789012 eni-0a1b 198.51.100.7 10.0.1.15 51544 22 6 3 180 1700000000 1700000060 REJECT OK
~~~
Os campos principais são interface, IP de origem, IP de destino, porta de origem, porta de destino, protocolo (6 = TCP), pacotes, bytes, intervalo e ação. Aqui houve uma tentativa de SSH **rejeitada**.
- ACCEPT na entrada e REJECT na saída da resposta sugere **NACL**, já que um SG não bloquearia a volta
- Destinos de logs: CloudWatch Logs, S3 ou Amazon Data Firehose
- Alguns tráfegos não são registrados, como o para o DNS da Amazon e o de metadados da instância
## Método para "não conecta"
1. DNS resolve para o IP esperado?
2. Há rota de ida **e** de volta?
3. SG de destino permite a entrada? SG de origem permite a saída?
4. NACLs das duas sub-redes permitem ida e volta?
5. O processo está escutando na porta e o firewall do SO permite?
6. Os health checks do load balancer têm acesso liberado?
:::info Timeout x recusa
**Timeout** costuma indicar pacote descartado (rota, SG, NACL). **Connection refused** indica que o host respondeu, mas não há processo escutando.
:::
` },
{ min: 20, body: `
## Aprofundando: como cada endpoint funciona
### Gateway Endpoint
Adiciona à route table uma rota cujo destino é a **prefix list** do serviço. O nome DNS do S3 continua resolvendo para endereços públicos, mas a rota leva o tráfego pela rede da AWS. Consequências:
- O SG de saída precisa permitir o destino (é possível referenciar a prefix list)
- Só vale para recursos **da própria VPC** e da mesma Região do endpoint. Quem chega por peering, VPN ou Transit Gateway não aproveita a rota
### Interface Endpoint
Cria ENIs nas sub-redes escolhidas, protegidas por **Security Groups**. Com **private DNS** habilitado, o nome público do serviço passa a resolver para os IPs privados, e a aplicação não muda. Crie ENIs em várias AZs para disponibilidade.
### Pacote para instâncias privadas sem internet
Para usar Session Manager sem NAT, são necessários endpoints de interface do {{ssm}} e do {{ssmmessages}} (e, em configurações antigas do agente, {{ec2messages}}). Para baixar imagens do ECR em sub-redes isoladas: endpoints {{ecr.api}} e {{ecr.dkr}}, o **Gateway Endpoint do S3** (onde ficam as camadas) e, se houver envio de logs, o do CloudWatch Logs.
## Três camadas de restrição
~~~
{
  "Effect": "Deny",
  "Principal": "*",
  "Action": "s3:*",
  "Resource": ["arn:aws:s3:::dados-sigilosos", "arn:aws:s3:::dados-sigilosos/*"],
  "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0abc123" } }
}
~~~
- **Bucket policy** acima: o bucket só é acessível através daquele endpoint
- **Endpoint policy**: limita quais buckets podem ser acessados **a partir** da VPC, o que dificulta exfiltração para buckets de terceiros
- **IAM**: o que a identidade pode fazer
:::warn
Um Deny amplo como esse também bloqueia o acesso pelo console e por administradores fora da VPC. Planeje exceções antes de aplicar.
:::
` },
{ min: 30, body: `
## Aprofundando: Transit Gateway
O Transit Gateway tem **attachments** (VPC, VPN, Direct Connect gateway, peering entre TGWs) e **route tables próprias**.
- **Associação**: define qual tabela é consultada para o tráfego que **entra** por um attachment
- **Propagação**: define em quais tabelas as rotas de um attachment são anunciadas
Com isso se isola produção de desenvolvimento: ambos alcançam serviços compartilhados, mas não um ao outro.
| Tabela | Associados | Rotas propagadas |
| tgw-rt-prod | VPCs de produção | Serviços compartilhados, on-premises |
| tgw-rt-dev | VPCs de desenvolvimento | Serviços compartilhados |
| tgw-rt-shared | Serviços compartilhados | Produção, desenvolvimento, on-premises |
Também é preciso criar rotas **nas route tables das VPCs** apontando para o TGW. Com ECMP, várias VPNs somam banda.
## Peering: o que não funciona
Se A tem peering com B e B com C, A não alcança C. A VPC B também não serve de trânsito para que A use o **IGW, o NAT, a VPN ou o Gateway Endpoint** de B.
## Site-to-Site VPN por dentro
- Componentes: **Virtual Private Gateway** ou Transit Gateway no lado AWS e **Customer Gateway** representando o equipamento local
- Cada conexão oferece **dois túneis** em endpoints distintos
- Um túnel padrão suporta até cerca de 1,25 Gbps (há opções de maior capacidade em cenários específicos)
- Com BGP, o failover e a propagação de rotas são dinâmicos
- **Accelerated VPN** usa a rede do Global Accelerator (com Transit Gateway)
## Direct Connect por dentro
- Conexões **dedicadas** (portas como 1, 10, 100 Gbps ou mais) ou **hosted** via parceiro, com capacidades menores
- **Private VIF**: acessa VPCs. **Public VIF**: acessa endpoints públicos da AWS. **Transit VIF**: acessa Transit Gateway via Direct Connect Gateway
- **LAG** agrega conexões no mesmo local
| Nível de resiliência | Desenho |
| Econômico | 1 DX com VPN de backup |
| Alto | 1 conexão em cada um de 2 locais DX |
| Máximo | 2 ou mais conexões, em equipamentos distintos, em cada um de 2 locais |
:::exam
Se o prazo é de **dias**, Direct Connect novo provavelmente não atende. Uma resposta comum é **VPN agora**, migrando para DX depois.
:::
## Qual usar?
| Requisito | Solução |
| Poucas VPCs, alto volume entre duas | Peering (sem taxa por GB de um hub) |
| Muitas VPCs e híbrido | Transit Gateway |
| Expor só um serviço | PrivateLink |
| Compartilhar a mesma rede entre contas | VPC sharing com AWS RAM |
` }
],
extra: [{ title: 'Casos resolvidos: redes', min: 30, body: `
## Caso 1: a aplicação privada perdeu o acesso ao S3
Após adicionar um Gateway Endpoint, instâncias deixaram de acessar um bucket que antes funcionava. A bucket policy permite apenas o IP público do NAT Gateway.
:::reveal Ver resolução
Com o endpoint, o tráfego **não passa mais pelo NAT**, então o S3 deixa de ver o IP público dele. A condição aws:SourceIp não vale para tráfego por VPC endpoint. A correção é trocar a condição para **aws:SourceVpce** (ou aws:SourceVpc).
:::
## Caso 2: só alguns clientes falham
O ALB funciona para a maioria, mas, depois que a equipe criou uma NACL customizada nas sub-redes públicas permitindo entrada 443 e saída 443, as conexões passaram a expirar.
:::reveal Ver resolução
A NACL é **stateless**. As respostas vão para **portas efêmeras** do cliente, que não estão liberadas na saída. É preciso liberar a faixa 1024-65535 na saída para os clientes, a porta dos targets na saída para as sub-redes de aplicação e as portas efêmeras na entrada para receber as respostas deles.
:::
## Caso 3: aquisição com redes iguais
A empresa adquirida usa 10.0.0.0/16, igual à matriz. Um sistema da matriz precisa consumir **uma API** da adquirida.
:::reveal Ver resolução
**PrivateLink**: NLB na frente da API e interface endpoint na VPC consumidora. Peering e Transit Gateway dependem de endereçamento sem sobreposição para rotear diretamente. Renumerar a rede inteira é caro e desnecessário para uma única API.
:::
## Caso 4: custo de inspeção e egress
Há 15 VPCs, cada uma com NAT Gateways em 3 AZs. A empresa quer centralizar a saída e inspecionar domínios.
:::reveal Ver resolução
**VPC de egress central** ligada por Transit Gateway, com **AWS Network Firewall** e NAT. Isso centraliza política e reduz a quantidade de NATs. O trade-off é pagar processamento no Transit Gateway: a economia depende do volume de tráfego e precisa ser calculada, e o Gateway Endpoint do S3 deve continuar **local em cada VPC**.
:::
` }],
cards: [
['Quantos IPs utilizáveis há em uma sub-rede /26?', '59 (64 menos 5)'],
['aws:SourceIp funciona para tráfego via VPC endpoint?', 'Não. Use aws:SourceVpce ou aws:SourceVpc.'],
['Associação x propagação no Transit Gateway', 'Associação: tabela consultada pelo tráfego que entra. Propagação: tabelas que recebem as rotas do attachment.'],
['Túneis por conexão Site-to-Site VPN', 'Dois'],
['Qual VIF do Direct Connect alcança um Transit Gateway?', 'Transit VIF, via Direct Connect Gateway.'],
['Métrica do NAT Gateway que indica esgotamento de portas', 'ErrorPortAllocation'],
['Connection refused x timeout', 'Refused: o host respondeu e nada escuta na porta. Timeout: pacote descartado no caminho.']
],
questions: [
{ d: 1, q: 'Uma empresa adicionou um Gateway Endpoint do S3 à VPC. Depois disso, o acesso a um bucket cuja política permite apenas o Elastic IP do NAT Gateway passou a ser negado. Qual alteração restaura o acesso mantendo o tráfego privado?', o: ['*Alterar a bucket policy para permitir pela condição aws:SourceVpce com o ID do endpoint', 'Adicionar um Internet Gateway às sub-redes privadas', 'Incluir o CIDR privado das instâncias na condição aws:SourceIp', 'Remover o Block Public Access'], e: 'O tráfego pelo endpoint não usa o IP do NAT, e aws:SourceIp não se aplica a ele. A condição correta identifica o endpoint.' },
{ d: 2, q: 'Instâncias privadas em duas AZs usam NAT Gateways zonais, um por AZ. Ambas as route tables privadas apontam para o NAT da AZ A. O que acontece se a AZ A falhar, e como corrigir?', o: ['*A AZ B perde a saída para a internet; a route table da AZ B deve apontar para o NAT da AZ B', 'Nada, pois o NAT Gateway migra sozinho para a AZ B', 'Somente a entrada é afetada; basta um novo Elastic IP', 'O Internet Gateway assume a tradução de endereços das instâncias privadas'], e: 'Ter dois NATs não basta: o roteamento precisa usar o local. NAT zonal não migra entre AZs.' },
{ d: 1, q: 'Em uma rede com Transit Gateway, VPCs de produção e desenvolvimento devem acessar uma VPC de serviços compartilhados, mas não podem se comunicar entre si. Como implementar?', o: ['*Usar route tables separadas no Transit Gateway, controlando associações e propagações', 'Usar uma única route table do Transit Gateway com todas as rotas propagadas', 'Criar peering transitivo passando pela VPC compartilhada', 'Ativar DNS64 nas VPCs'], e: 'A segmentação no TGW é feita com tabelas distintas, que definem quais destinos cada attachment conhece.' },
{ d: 2, q: 'Uma empresa precisa de conectividade híbrida com a MÁXIMA resiliência para uma carga crítica, tolerando a falha de um local do Direct Connect inteiro e ainda mantendo redundância de dispositivos no local restante. Qual desenho atende?', o: ['*Duas conexões em equipamentos distintos em cada um de dois locais do Direct Connect', 'Duas conexões em um LAG no mesmo equipamento', 'Uma conexão com dois private VIFs', 'Um Direct Connect com duas route tables na VPC'], e: 'VIFs e LAG no mesmo ponto não protegem contra a falha do local. A resiliência máxima combina diversidade de locais e de dispositivos.' },
{ d: 1, q: 'Tarefas Fargate em sub-redes sem qualquer rota para a internet precisam baixar imagens privadas do Amazon ECR. Quais endpoints são necessários? (Escolha 2)', o: ['*Endpoints de interface do ECR (ecr.api e ecr.dkr)', '*Gateway Endpoint do S3', 'Gateway Endpoint do DynamoDB', 'Endpoint de interface do Route 53 público', 'Internet Gateway associado às sub-redes privadas'], e: 'A API e o registro do ECR usam interface endpoints, e as camadas das imagens vêm do S3. Logs podem exigir um endpoint adicional.' },
{ d: 3, q: 'Uma aplicação atrás de NAT Gateway abre dezenas de milhares de conexões simultâneas para o mesmo endpoint externo e começa a apresentar falhas intermitentes. Qual métrica ajuda a confirmar a causa mais provável?', o: ['*ErrorPortAllocation', 'CPUCreditBalance do NAT Gateway', 'FreeStorageSpace', 'UnHealthyHostCount da VPC'], e: 'Falhas na alocação de portas de origem aparecem nessa métrica. Mitigações incluem reutilizar conexões, distribuir destinos ou aumentar endereços e gateways.' }
]});
