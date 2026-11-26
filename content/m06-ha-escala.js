COURSE.add({
id: 'ha', icon: '⚖️', title: 'Balanceamento e Auto Scaling', domains: [2, 3, 4],
summary: 'ALB, NLB, GWLB, políticas de escala e desenho de aplicações stateless.',
lessons: [
{ title: 'Elastic Load Balancing', min: 25, body: `
| | ALB | NLB | GWLB |
| Camada | 7 (HTTP, HTTPS, gRPC) | 4 (TCP, UDP, TLS) | 3 (appliances) |
| Roteamento | Path, host, header, query, método | Por porta e protocolo | Para frotas de firewalls e IDS/IPS (GENEVE) |
| IP estático | Não (use Global Accelerator, ou NLB na frente) | **Sim, 1 por AZ (aceita Elastic IP)** | – |
| Destinos | Instância, IP, Lambda | Instância, IP, ALB | Instância, IP |
| WAF | **Sim** | Não | Não |
- **Health checks** retiram destinos não saudáveis
- **Cross-zone load balancing**: distribui entre destinos de todas as AZs. Ligado por padrão no ALB
- **Sticky sessions**: fixa o usuário em um destino. Prefira guardar sessão fora da instância
- **SNI**: vários certificados TLS no mesmo listener
- **Connection draining (deregistration delay)**: conclui requisições antes de remover o destino
- Para ver o IP do cliente atrás do ALB, use o header {{X-Forwarded-For}}
:::exam
**Roteamento por URL** = ALB. **Milhões de conexões TCP/UDP, latência baixíssima ou IP fixo** = NLB. **Inspecionar tráfego com appliance de terceiros** = GWLB.
:::
`},
{ title: 'EC2 Auto Scaling', min: 25, widget: 'asg', body: `
Um **Auto Scaling group (ASG)** mantém capacidade mínima, desejada e máxima usando um **Launch Template** (launch configurations são legado).
| Política | Quando usar |
| **Target tracking** | Manter uma métrica no alvo (ex.: CPU 50%). É a opção mais simples |
| **Step scaling** | Reações diferentes conforme o tamanho do desvio |
| **Simple scaling** | Legado, com cooldown |
| **Scheduled** | Padrão conhecido (todo dia às 8h) |
| **Predictive** | Padrões cíclicos aprendidos do histórico, provisiona antes |
- **Health check do ELB** no ASG: substitui instâncias que a aplicação não responde (o padrão só olha o status do EC2)
- **Lifecycle hooks**: pausam o lançamento ou o término para executar ações (configurar, salvar logs)
- **Instance refresh**: atualiza a frota gradualmente
- **Warm pool**: instâncias pré-inicializadas
:::exam
Workers consumindo SQS: escale pelo **backlog por instância** (mensagens na fila dividido pelo número de instâncias), não só por CPU.
:::
`},
{ title: 'Padrões de arquitetura resiliente', min: 20, body: `
>> Route 53 -> CloudFront -> ALB (multi-AZ) -> ASG (multi-AZ) -> Aurora multi-AZ + ElastiCache
- **Stateless**: sessão em ElastiCache ou DynamoDB e arquivos em S3 ou EFS. Assim qualquer instância pode ser substituída
- **Eliminar pontos únicos de falha**: pelo menos 2 AZs em todas as camadas
- **Estabilidade estática**: para sobreviver à perda de uma AZ sem depender de lançar nada na hora, provisione folga. Se precisa de 4 instâncias e usa 2 AZs, coloque 4 em cada. Com 3 AZs, 2 em cada
- **Self-healing barato**: ASG com mín 1 e máx 1 recria uma instância única que falhar, em qualquer AZ configurada
:::reveal A aplicação exige no mínimo 6 instâncias mesmo com a perda de uma AZ. Há 3 AZs. Quantas por AZ?
**3 por AZ (9 no total)**. Perdendo uma AZ, restam 6.
:::
`}
],
lab: { title: 'Aplicação web altamente disponível', steps: [
'Crie um Launch Template com user data que exibe o ID da instância',
'Crie um ASG em 2 AZs ligado a um target group de um ALB',
'Ative o health check do ELB no ASG',
'Termine uma instância e observe a reposição',
'Adicione target tracking de CPU e gere carga',
'Apague o ASG, o ALB e o target group']},
cards: [
['Load balancer com IP estático', 'Network Load Balancer (um por AZ)'],
['Load balancer com roteamento por path e host', 'Application Load Balancer'],
['Load balancer para appliances de segurança', 'Gateway Load Balancer'],
['Política de escala mais simples para manter CPU em 50%', 'Target tracking'],
['Escala para pico com horário conhecido', 'Scheduled scaling'],
['Para que servem lifecycle hooks?', 'Executar ações antes de a instância entrar em serviço ou ser terminada.'],
['IP do cliente atrás de um ALB', 'Header X-Forwarded-For'],
['O ALB pode usar AWS WAF?', 'Sim. O NLB não.']
],
questions: [
{ d: 3, q: 'Uma aplicação precisa encaminhar /api para um grupo de microsserviços e /imagens para outro, no mesmo domínio. O que usar?', o: ['*Application Load Balancer com regras por path', 'Network Load Balancer', 'Gateway Load Balancer', 'Um Elastic IP por serviço'], e: 'Roteamento por caminho é recurso de camada 7 do ALB.' },
{ d: 3, q: 'Um serviço TCP precisa suportar milhões de conexões com latência muito baixa e fornecer IPs fixos para os clientes liberarem no firewall. O que usar?', o: ['*Network Load Balancer com Elastic IPs', 'Application Load Balancer', 'CloudFront', 'Classic Load Balancer com sticky sessions'], e: 'O NLB oferece alto desempenho em camada 4 e um IP estático por AZ.' },
{ d: 2, q: 'Instâncias de um ASG passam nos status checks do EC2, mas a aplicação trava e o ALB as marca como não saudáveis. Elas não são substituídas. O que fazer?', o: ['*Configurar o ASG para usar também os health checks do ELB', 'Aumentar a capacidade máxima', 'Ativar sticky sessions', 'Usar um placement group'], e: 'Por padrão o ASG só considera o status do EC2.' },
{ d: 2, q: 'Usuários perdem o carrinho de compras quando o Auto Scaling remove instâncias. Qual é a solução mais robusta?', o: ['*Armazenar as sessões em um armazenamento externo como ElastiCache ou DynamoDB', 'Ativar sticky sessions no ALB', 'Desativar o scale-in', 'Salvar as sessões no Instance Store'], e: 'Externalizar o estado torna a camada web stateless. Sticky sessions não protegem contra a perda da instância.' },
{ d: 3, q: 'O tráfego sobe todos os dias úteis exatamente às 9h e a aplicação demora para escalar. Qual é a solução mais simples?', o: ['*Scheduled scaling para aumentar a capacidade antes das 9h', 'Simple scaling com cooldown maior', 'Reduzir a capacidade máxima', 'Trocar para um NLB'], e: 'Com padrão conhecido, o agendamento provisiona antecipadamente.' },
{ d: 2, q: 'Uma aplicação precisa de no mínimo 4 instâncias mesmo com a falha de uma AZ, sem depender de lançar novas instâncias durante a falha. Qual desenho atende com menos instâncias?', o: ['*2 instâncias em cada uma de 3 AZs', '4 instâncias em cada uma de 2 AZs', '2 instâncias em cada uma de 2 AZs', '4 instâncias em uma única AZ'], e: 'Com 3 AZs, perder uma deixa 4 instâncias, usando 6 no total contra 8 no desenho de 2 AZs.' },
{ d: 1, q: 'A empresa precisa inspecionar todo o tráfego com appliances virtuais de firewall de terceiros, de forma escalável e transparente. O que usar?', o: ['*Gateway Load Balancer', 'Application Load Balancer', 'NAT Gateway', 'VPC Peering'], e: 'O GWLB distribui tráfego para frotas de appliances preservando os pacotes originais.' },
{ d: 4, q: 'Um servidor único não crítico precisa ser recriado automaticamente se falhar, com o menor custo. O que fazer?', o: ['*Criar um ASG com mínimo 1, desejado 1 e máximo 1 em várias AZs', 'Manter uma segunda instância idêntica sempre ligada', 'Usar um Dedicated Host', 'Configurar multi-região ativo/ativo'], e: 'O ASG repõe a instância sem custo de capacidade duplicada. Há indisponibilidade durante a reposição.' },
{ d: 2, q: 'Antes de uma instância ser terminada pelo ASG, é preciso enviar os logs locais para o S3. Qual recurso usar?', o: ['*Lifecycle hook de término', 'User data', 'Cross-zone load balancing', 'Reserved Instances'], e: 'O lifecycle hook pausa o término para a automação rodar.' }
]});
