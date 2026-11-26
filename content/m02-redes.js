COURSE.add({
id: 'vpc', icon: '🌐', title: 'Redes: Amazon VPC', domains: [1, 2, 4],
summary: 'Sub-redes, rotas, firewalls, endpoints, conectividade híbrida e entre VPCs.',
lessons: [
{ title: 'VPC, sub-redes e roteamento', min: 30, body: `
Uma **VPC** é sua rede privada em uma Região. Cada **sub-rede** vive em **uma única AZ**.
- CIDR da VPC entre /16 e /28. Evite sobrepor com on-premises e outras VPCs
- A AWS reserva **5 IPs** em cada sub-rede. Um /24 tem 251 utilizáveis
- **Sub-rede pública**: a route table tem {{0.0.0.0/0}} apontando para o **Internet Gateway**
- **Sub-rede privada**: não tem rota direta para o IGW
- Vale a rota **mais específica** (longest prefix match)
## Saída para a internet a partir de sub-redes privadas
| | NAT Gateway | NAT Instance |
| Gestão | Gerenciado | Você administra a EC2 |
| Escala | Automática | Limitada ao tipo de instância |
| Disponibilidade | Resiliente dentro de uma AZ | Depende do seu failover |
| Security Group | Não se aplica | Sim (e desativar source/destination check) |
Para IPv6, a saída sem entrada é feita com o **Egress-Only Internet Gateway**.
:::exam
Para alta disponibilidade no modelo clássico (zonal): **um NAT Gateway por AZ**, e a route table privada de cada AZ aponta para o NAT da própria AZ. Isso também evita tráfego entre AZs.
:::
>> Usuário -> Internet Gateway -> ALB (sub-redes públicas) -> App (sub-redes privadas) -> Banco (sub-redes isoladas)
`},
{ title: 'Security Groups, NACLs e diagnóstico', min: 25, widget: 'vpc', body: `
| | Security Group | Network ACL |
| Nível | Interface de rede (instância) | Sub-rede |
| Estado | **Stateful** | **Stateless** |
| Regras | Somente Allow | Allow e **Deny** |
| Avaliação | Todas as regras | Em ordem numérica, a primeira que casar vence |
| Referencia outro SG | Sim | Não |
- SG novo: nega toda entrada e permite toda saída
- NACL **default** permite tudo. NACL **customizada** nova nega tudo
:::exam
**Bloquear um IP específico** na camada de rede: **NACL** (SG não tem Deny). Em HTTP com ALB ou CloudFront, o **AWS WAF** também resolve.
:::
:::tip
Em camadas, faça o SG do banco aceitar a porta apenas a partir do **SG da aplicação**, e não de faixas de IP.
:::
## Ferramentas de diagnóstico
- **VPC Flow Logs**: metadados do tráfego (aceito ou rejeitado), sem conteúdo dos pacotes
- **Reachability Analyzer**: analisa a configuração do caminho entre origem e destino
- **Traffic Mirroring**: copia pacotes para inspeção profunda
- **AWS Network Firewall**: firewall gerenciado stateful no nível da VPC, com IPS e filtro de domínios
`},
{ title: 'VPC Endpoints e PrivateLink', min: 20, body: `
Endpoints permitem acessar serviços **sem passar pela internet**.
| | Gateway Endpoint | Interface Endpoint (PrivateLink) |
| Serviços | **Somente S3 e DynamoDB** | A maioria dos serviços e serviços de terceiros |
| Como funciona | Entrada na route table | ENI com IP privado na sub-rede |
| Custo | Sem cobrança adicional | Por hora e por GB |
| Acesso de on-premises | Não | Sim, via VPN ou Direct Connect |
:::exam
EC2 privada acessando muito o S3 e pagando caro de NAT Gateway: **Gateway Endpoint**. Mais barato e privado.
:::
## Expor um serviço a outras VPCs
**PrivateLink** com um **Network Load Balancer** no lado do provedor: o consumidor cria um interface endpoint. Só o serviço fica exposto, não a rede inteira, e funciona mesmo com **CIDRs sobrepostos**.
Proteja o acesso com **endpoint policies** e, no bucket, com a condição {{aws:SourceVpce}}.
`},
{ title: 'Conectividade entre VPCs e híbrida', min: 25, body: `
## Entre VPCs
- **VPC Peering**: conexão 1 para 1, **não transitiva**, sem CIDR sobreposto. Funciona entre contas e regiões
- **Transit Gateway**: hub central para muitas VPCs, VPNs e Direct Connect. **Roteamento transitivo** controlado por route tables
## Com o data center
| | Site-to-Site VPN | Direct Connect |
| Meio | Túnel IPsec pela internet | Link dedicado privado |
| Prazo | Rápido (horas) | Semanas |
| Desempenho | Variável | Consistente |
| Criptografia | Sim | **Não por padrão** (use VPN sobre DX ou MACsec) |
- **Client VPN**: acesso remoto de usuários individuais
- **Direct Connect Gateway**: um DX alcançando VPCs em várias regiões
- **VPN CloudHub**: várias filiais se comunicando por VPN
:::exam
**Conexão consistente, alta banda, privada** = Direct Connect. **Rápido e barato** = VPN. **DX com backup econômico** = VPN como failover. **Resiliência máxima** = DX em locais distintos.
:::
:::reveal Dezenas de VPCs precisam se comunicar entre si e com on-premises. Peering ou Transit Gateway?
**Transit Gateway**. Com peering seriam n(n-1)/2 conexões e não haveria roteamento transitivo para o on-premises.
:::
`}
],
lab: { title: 'Monte uma VPC de duas camadas', steps: [
'Crie uma VPC 10.0.0.0/16 com 2 sub-redes públicas e 2 privadas em AZs diferentes',
'Crie o IGW e as route tables, e confirme o que torna cada sub-rede pública ou privada',
'Lance uma EC2 privada e conecte com Session Manager (exige role e saída por NAT ou endpoints)',
'Crie um Gateway Endpoint do S3 e observe a nova entrada na route table',
'Rode o Reachability Analyzer entre dois recursos',
'Apague NAT Gateway, Elastic IPs, endpoints e instâncias']},
cards: [
['IPs reservados pela AWS em cada sub-rede', '5'],
['Security Group é stateful ou stateless?', '**Stateful**. A NACL é stateless.'],
['Quais serviços têm Gateway Endpoint?', 'S3 e DynamoDB.'],
['VPC Peering é transitivo?', 'Não.'],
['Direct Connect é criptografado por padrão?', 'Não. Use IPsec VPN sobre DX ou MACsec.'],
['O que torna uma sub-rede pública?', 'Rota para um Internet Gateway na route table.'],
['Como bloquear um IP específico na sub-rede?', 'Regra Deny na Network ACL.'],
['Saída IPv6 sem permitir entrada', 'Egress-Only Internet Gateway'],
['Expor um serviço a centenas de VPCs de clientes com CIDRs sobrepostos', 'AWS PrivateLink (NLB + interface endpoint)']
],
questions: [
{ d: 4, q: 'Instâncias em sub-redes privadas transferem terabytes por dia para o S3 através de um NAT Gateway, gerando alto custo. Qual solução reduz o custo com o MENOR esforço?', o: ['*Criar um Gateway Endpoint para o S3 e associá-lo às route tables privadas', 'Substituir o NAT Gateway por um Internet Gateway nas sub-redes privadas', 'Contratar Direct Connect', 'Criar um segundo NAT Gateway'], e: 'O Gateway Endpoint do S3 não tem cobrança adicional e elimina o processamento de dados no NAT para esse tráfego.' },
{ d: 2, q: 'Uma arquitetura usa sub-redes privadas em três AZs e um único NAT Gateway zonal. A empresa quer evitar que a falha de uma AZ derrube a saída para a internet das demais. O que fazer?', o: ['*Criar um NAT Gateway em cada AZ e apontar a route table de cada sub-rede privada para o NAT local', 'Aumentar o tamanho do NAT Gateway', 'Adicionar um segundo Internet Gateway à VPC', 'Usar VPC Peering consigo mesma'], e: 'Um NAT Gateway zonal é resiliente apenas dentro da sua AZ. Um por AZ isola a falha.' },
{ d: 1, q: 'Um servidor web está sendo atacado a partir de um endereço IP específico. Como bloquear esse IP na borda da sub-rede?', o: ['*Adicionar uma regra Deny de entrada na Network ACL com número menor que o das regras Allow', 'Adicionar uma regra Deny no Security Group', 'Remover a regra de saída do Security Group', 'Criar um VPC Endpoint'], e: 'Security Groups não têm regra Deny. A NACL tem, e as regras são avaliadas em ordem numérica.' },
{ d: 1, q: 'O banco de dados deve aceitar conexões somente das instâncias da camada de aplicação, que escalam dinamicamente. Qual é a melhor configuração?', o: ['*No Security Group do banco, permitir a porta do banco tendo como origem o Security Group da aplicação', 'Liberar o CIDR inteiro da VPC', 'Adicionar manualmente o IP de cada instância', 'Liberar 0.0.0.0/0 e confiar na senha do banco'], e: 'Referenciar o SG da aplicação acompanha o autoscaling automaticamente e aplica o menor privilégio.' },
{ d: 2, q: 'Uma empresa precisa interligar 40 VPCs e o data center, com roteamento centralizado e fácil de gerenciar. O que usar?', o: ['*AWS Transit Gateway', 'VPC Peering em malha completa', 'Um NAT Gateway compartilhado', 'Gateway Endpoints'], e: 'O Transit Gateway atua como hub com roteamento transitivo, evitando a malha de peerings.' },
{ d: 1, q: 'Um provedor SaaS precisa oferecer um serviço TCP privado a muitas VPCs de clientes, alguns com CIDRs sobrepostos, sem expor o restante da rede. Qual solução atende?', o: ['*Publicar o serviço com AWS PrivateLink atrás de um Network Load Balancer', 'VPC Peering com cada cliente', 'Um ALB público com lista de IPs', 'Transit Gateway compartilhado com todos'], e: 'PrivateLink expõe apenas o serviço, de forma privada e unidirecional, e funciona com CIDRs sobrepostos.' },
{ d: 3, q: 'Uma empresa precisa de conectividade com a AWS com banda alta e desempenho consistente para replicação contínua de grandes volumes. Qual opção escolher?', o: ['*AWS Direct Connect', 'Site-to-Site VPN pela internet', 'AWS Client VPN', 'Internet Gateway com Elastic IP'], e: 'Direct Connect oferece link dedicado com desempenho previsível.' },
{ d: 2, q: 'Uma empresa com um Direct Connect quer um caminho de contingência com o menor custo, aceitando desempenho reduzido durante falhas. O que fazer?', o: ['*Configurar uma Site-to-Site VPN como backup', 'Contratar um segundo Direct Connect dedicado em outro local', 'Usar VPC Peering com o data center', 'Usar S3 Transfer Acceleration'], e: 'A VPN é o backup econômico. Um segundo DX é mais caro, embora mais robusto.' },
{ d: 1, q: 'A auditoria exige registrar metadados de todo o tráfego IP aceito e rejeitado nas interfaces da VPC. O que habilitar?', o: ['*VPC Flow Logs', 'AWS CloudTrail', 'Amazon Inspector', 'AWS Trusted Advisor'], e: 'Flow Logs capturam metadados de fluxo IP. O CloudTrail registra chamadas de API.' }
]});
