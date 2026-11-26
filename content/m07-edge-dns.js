COURSE.add({
id: 'edge', icon: '🌍', title: 'DNS e borda: Route 53, CloudFront', domains: [3, 2, 1, 4],
summary: 'Políticas de roteamento, CDN, Global Accelerator e computação na borda.',
lessons: [
{ title: 'Amazon Route 53', min: 25, body: `
DNS gerenciado com registro de domínios e health checks.
## Alias x CNAME
- **CNAME**: aponta um nome para outro nome. **Não** pode ser usado no apex (exemplo.com)
- **Alias**: extensão do Route 53, funciona no **apex**, aponta para recursos AWS (ELB, CloudFront, website S3, API Gateway) e as consultas para eles não são cobradas
## Políticas de roteamento
| Política | Quando |
| Simple | Um recurso, sem health check na decisão |
| Weighted | Dividir tráfego por peso: canary, blue/green |
| Latency | Enviar à região com menor latência |
| Failover | Ativo/passivo com health check |
| Geolocation | Decidir pela **localização do usuário** (idioma, compliance) |
| Geoproximity | Distância entre usuário e recurso, com **bias** ajustável |
| Multivalue answer | Várias respostas saudáveis |
| IP-based | Decidir pelo CIDR do cliente |
- **Private hosted zone**: DNS interno da VPC
- **Resolver endpoints**: **inbound** permite que o on-premises resolva nomes da AWS. **Outbound** permite que a VPC encaminhe consultas ao DNS on-premises
:::warn
Failover via DNS depende de **TTL** e do cache dos clientes. Para failover rápido com IP fixo, pense em Global Accelerator.
:::
`},
{ title: 'CloudFront e Global Accelerator', min: 30, body: `
## CloudFront (CDN)
- Faz cache na borda. Origens: S3, ALB, API Gateway ou qualquer servidor HTTP
- **TTL** e **cache policy** definem o cache. **Invalidation** remove conteúdo antes do TTL. Nomes versionados de arquivo são melhores
- **OAC**: só o CloudFront lê o bucket privado (substitui o antigo OAI)
- **Signed URL / Signed cookies**: conteúdo privado. URL para um arquivo, cookies para muitos
- **Geo restriction**, **WAF** e **field-level encryption**
- **Origin failover** com origin group
- Certificado ACM do CloudFront precisa estar em **us-east-1**
## Computação na borda
| | CloudFront Functions | Lambda@Edge |
| Linguagem | JavaScript leve | Node.js e Python |
| Escala e latência | Submilissegundo, volume enorme | Maior capacidade, tempo mais longo |
| Uso | Reescrever URL, headers, redirects | Lógica complexa, chamadas externas |
## CloudFront x Global Accelerator
| | CloudFront | Global Accelerator |
| Protocolos | HTTP/HTTPS (e WebSocket) | **TCP e UDP** |
| Cache | Sim | Não |
| IP | DNS | **2 IPs anycast estáticos** |
| Ideal | Conteúdo web, estático e dinâmico | Jogos, VoIP, IoT, failover regional rápido |
:::exam
**UDP, IPs fixos globais ou failover entre regiões em segundos** = Global Accelerator. **Cache de conteúdo** = CloudFront.
:::
`}
],
lab: { title: 'Site estático seguro e global', steps: [
'Crie um bucket privado com um index.html',
'Crie uma distribuição CloudFront com OAC apontando para o bucket',
'Confirme que a URL direta do S3 é negada e a do CloudFront funciona',
'Altere o arquivo, observe o cache e faça uma invalidation',
'Desative e apague a distribuição e o bucket']},
cards: [
['Registro para o apex apontando a um ALB', 'Alias (A/AAAA)'],
['Política do Route 53 para canary', 'Weighted'],
['Geolocation x Geoproximity', 'Geolocation: pela localização do usuário. Geoproximity: pela proximidade, com bias.'],
['Região do certificado ACM usado no CloudFront', 'us-east-1'],
['Restringir S3 somente ao CloudFront', 'Origin Access Control (OAC)'],
['Quantos IPs anycast o Global Accelerator fornece (IPv4)?', '2 estáticos'],
['On-premises resolvendo nomes privados da AWS', 'Route 53 Resolver inbound endpoint'],
['Conteúdo pago com muitos arquivos de vídeo', 'CloudFront signed cookies']
],
questions: [
{ d: 3, q: 'Um site com arquivos estáticos no S3 em uma Região tem usuários no mundo todo reclamando de lentidão. Qual é a melhor solução?', o: ['*Distribuir o conteúdo com Amazon CloudFront', 'Aumentar os prefixos do bucket', 'Usar Direct Connect', 'Trocar a classe para Standard-IA'], e: 'A CDN coloca o conteúdo em cache próximo dos usuários.' },
{ d: 1, q: 'O conteúdo de um bucket S3 deve ser acessível SOMENTE através da distribuição CloudFront. O que configurar?', o: ['*Origin Access Control e uma bucket policy permitindo apenas a distribuição', 'Tornar o bucket público e usar um header secreto no navegador', 'Ativar o website hosting público', 'Criar um NAT Gateway'], e: 'O OAC assina as requisições do CloudFront e o bucket permanece privado.' },
{ d: 3, q: 'Um jogo multiplayer usa UDP, precisa de IPs fixos e deve levar jogadores à Região saudável mais próxima com failover rápido. O que usar?', o: ['*AWS Global Accelerator', 'Amazon CloudFront', 'Route 53 simple routing', 'Application Load Balancer sozinho'], e: 'Global Accelerator atende TCP e UDP com IPs anycast e failover rápido pela rede da AWS.' },
{ d: 2, q: 'Uma empresa quer um site secundário estático que receba tráfego somente se a aplicação principal falhar. Como configurar o Route 53?', o: ['*Failover routing com health check no primário', 'Weighted routing 50/50', 'Latency routing sem health check', 'Geolocation routing'], e: 'Failover routing implementa o padrão ativo/passivo.' },
{ d: 2, q: 'A equipe quer enviar 10% do tráfego para uma nova versão em outro ALB e ampliar gradualmente. Qual política usar?', o: ['*Weighted', 'Failover', 'Simple', 'Geolocation'], e: 'Pesos controlam a proporção de tráfego.' },
{ d: 1, q: 'Por requisitos legais, usuários de um país devem sempre ser direcionados a uma pilha específica. Qual política do Route 53 usar?', o: ['*Geolocation', 'Latency', 'Multivalue answer', 'Weighted'], e: 'Geolocation decide pela origem geográfica do usuário. Não substitui controles de acesso, pois a localização é inferida.' },
{ d: 3, q: 'É preciso reescrever URLs e adicionar headers em altíssimo volume na borda, com custo e latência mínimos. O que usar?', o: ['*CloudFront Functions', 'Lambda@Edge com chamadas a banco', 'EC2 em cada Região', 'AWS Batch'], e: 'CloudFront Functions é feito para transformações leves em grande escala.' },
{ d: 2, q: 'Servidores on-premises precisam resolver nomes de uma private hosted zone do Route 53 através de uma VPN. O que configurar?', o: ['*Route 53 Resolver inbound endpoint e encaminhamento no DNS local', 'Route 53 Resolver outbound endpoint apenas', 'Uma public hosted zone', 'CloudFront com OAC'], e: 'O inbound endpoint recebe consultas vindas de fora da VPC.' },
{ d: 4, q: 'Uma aplicação serve muitos downloads diretamente de EC2 através de um ALB. Como reduzir a carga nas instâncias e o custo de entrega?', o: ['*Colocar CloudFront na frente e armazenar o conteúdo em cache na borda', 'Aumentar o tamanho das instâncias', 'Adicionar um NAT Gateway', 'Usar Capacity Reservations'], e: 'O cache reduz requisições à origem. A transferência de origens AWS para o CloudFront não é cobrada.' }
]});
