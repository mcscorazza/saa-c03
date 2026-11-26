COURSE.deepen('ec2', {
lessons: [
{ min: 25, body: `
## Aprofundando: decodificando o nome da instância
Em {{c7gn.2xlarge}}: **c** é a família (computação), **7** a geração, **g** indica Graviton, **n** rede otimizada e **2xlarge** o tamanho. Outras letras comuns: **a** (AMD), **i** (Intel), **d** (disco NVMe local).
## Instâncias burstable (família T)
Elas têm uma **linha de base** de CPU. Abaixo dela, acumulam créditos. Acima, gastam.
- Modo **standard**: sem créditos, o desempenho cai para a linha de base
- Modo **unlimited**: continua em burst e pode gerar cobrança adicional
- Métrica a vigiar: {{CPUCreditBalance}}
:::exam
Aplicação em instância T que fica **lenta depois de um tempo sob carga** indica esgotamento de créditos. Para CPU alta e sustentada, mude para M ou C.
:::
## Ciclo de vida
| Estado | Cobra computação? | EBS | RAM e Instance Store | IP público automático |
| Running | Sim | Mantido | Mantidos | Mantido |
| Stopped | Não | Mantido e cobrado | Perdidos | Liberado (muda ao iniciar) |
| Hibernated | Não (há cobrança durante a transição) | Mantido, com a RAM gravada | RAM restaurada, Instance Store perdido | Muda |
| Terminated | Não | Apagado se DeleteOnTermination | Perdidos | Liberado |
O **Elastic IP** e o IP privado primário persistem no stop e start. O volume raiz é apagado por padrão no término, e volumes adicionais em geral são mantidos.
## IMDSv2 na prática
~~~
TOKEN=$(curl -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
curl -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/instance-id
~~~
Exigir o token via PUT dificulta ataques de **SSRF**, em que a aplicação é induzida a buscar a URL de metadados e vazar credenciais da role. O **hop limit** controla se contêineres conseguem alcançar o serviço.
## User data e AMIs
- Por padrão o user data roda **como root** e **apenas no primeiro boot**
- Não é lugar para segredos: quem acessa a instância ou tem a permissão de leitura do atributo consegue vê-lo
- Uma AMI com volumes EBS referencia **snapshots**. Desregistrar a AMI não significa, por si só, que os snapshots foram apagados
- **EC2 Image Builder** automatiza a criação, o teste e a distribuição de golden AMIs
### Bake x bootstrap
| | Assar na AMI | Configurar no boot |
| Tempo de inicialização | Curto | Longo |
| Atualização | Exige nova imagem | Pega a versão mais recente |
| Previsibilidade | Alta | Depende de repositórios externos |
A prática comum é híbrida: dependências pesadas na AMI e configuração do ambiente no boot.
` },
{ min: 15, body: `
## Aprofundando: de onde vem o desempenho
Três limites independentes podem ser o gargalo: **vCPU e memória**, **banda de rede** e **banda de EBS** da instância. Um volume io2 rápido em uma instância pequena fica limitado pela instância.
- **EBS-optimized**: banda dedicada ao EBS, padrão nos tipos atuais
- **Jumbo frames (MTU 9001)** melhoram o throughput dentro da VPC. Tráfego pela internet usa 1500
- Cluster placement group: para reduzir erro de **insufficient capacity**, lance todas as instâncias juntas e use o mesmo tipo. Se falhar, parar e iniciar o grupo pode realocá-lo
- Partition placement group: até **7 partições por AZ**, e a aplicação pode descobrir em qual partição está para posicionar réplicas
| Recurso de rede | O que é |
| ENI | Interface virtual. Pode ser movida na mesma AZ levando IP privado, SGs e MAC |
| ENA | Alta banda e baixa latência para tráfego IP |
| EFA | ENA mais bypass do SO para comunicação entre nós |
:::tip
Software com **licença presa ao endereço MAC**: uma ENI secundária preserva o MAC ao ser movida para uma instância substituta na mesma AZ.
:::
` },
{ min: 25, body: `
## Aprofundando: comparando compromissos
| | Standard RI | Convertible RI | EC2 Instance SP | Compute SP |
| Trocar tamanho | Sim, em condições (Linux, regional) | Por troca | Sim, na família | Sim |
| Trocar família | Não | Sim, por troca | Não | Sim |
| Trocar Região | Não | Não | Não | Sim |
| Vale para Fargate e Lambda | Não | Não | Não | Sim |
| Vender no Marketplace | Sim | Não | Não | Não |
- Pagamento **All Upfront** dá o maior desconto, seguido de **Partial** e **No Upfront**
- **RI zonal** reserva capacidade na AZ. **RI regional** não reserva capacidade, mas dá flexibilidade de AZ
- Savings Plans **não reservam capacidade**
## Conta de exemplo
Preços fictícios para entender o método: On-Demand a US$ 0,10 por hora e compromisso equivalente a US$ 0,06 por hora.
- Compromisso 24x7: 730 h x 0,06 = **US$ 43,80** por mês, usando ou não
- On-Demand por 200 h: 200 x 0,10 = **US$ 20,00**
- Ponto de equilíbrio: 43,80 / 0,10 = **438 h**, ou 60% de utilização
Ou seja, nesse exemplo o compromisso só compensa se o recurso rodar mais de 60% do tempo. É por isso que se compromete a **base estável**, não o pico.
## Spot em detalhe
- O preço varia de forma gradual conforme oferta e demanda. A interrupção ocorre principalmente quando a AWS precisa da capacidade de volta
- Sinais: **rebalance recommendation** (risco elevado, pode chegar antes) e **aviso de interrupção** de 2 minutos, disponíveis nos metadados e no EventBridge
- **Capacity Rebalancing** no ASG tenta lançar substitutas antes
- Alocação **price-capacity-optimized** equilibra preço e chance de interrupção
- Requisito para dar certo: trabalho **idempotente**, com checkpoint ou fila
:::exam
Arquitetura robusta com Spot: **fila SQS + ASG com vários tipos de instância e várias AZs**. Se um worker some, a mensagem volta após o visibility timeout.
:::
` },
{ min: 30, body: `
## Aprofundando: anatomia do ECS
>> Cluster -> Service (mantém N tasks) -> Task (um ou mais contêineres) -> Task Definition (a receita)
- **Service**: repõe tasks, integra com o load balancer e faz deploy gradual
- **Standalone task**: executa e termina, como um job
- No modo de rede **awsvpc**, cada task tem a própria ENI e o próprio Security Group
- **Service Auto Scaling** ajusta o número de tasks. Com launch type EC2, os **capacity providers** também escalam as instâncias. São dois níveis de escala
| Role | Quem usa | Para quê |
| Task role | Seu código | Chamar S3, DynamoDB etc. |
| Task execution role | Agente do ECS ou Fargate | Puxar imagem, enviar logs, injetar segredos |
| Instance profile (EC2) | A instância do cluster | Registrar-se no cluster |
### Persistência em contêineres
O disco da task é efêmero. Para arquivos compartilhados e persistentes, monte **EFS**, disponível em EC2 e Fargate.
## EKS em uma visão
- A AWS gerencia o **control plane**. Os nós podem ser **managed node groups**, nós autogerenciados, Fargate ou o modo automatizado do EKS
- Permissão AWS por pod: **IAM Roles for Service Accounts** ou **EKS Pod Identity**, evitando dar todas as permissões ao nó
- Escala: Horizontal Pod Autoscaler para pods e Cluster Autoscaler ou **Karpenter** para nós
- **ECS Anywhere** e **EKS Anywhere** levam orquestração para fora da AWS
## Qual computação escolher?
| Sinal no enunciado | Escolha provável |
| Evento curto, até 15 min | Lambda |
| Contêiner de longa duração sem gerir servidor | ECS ou EKS no Fargate |
| GPU específica ou acesso ao host | EC2 (ou contêineres em EC2) |
| Milhares de jobs em lote | AWS Batch |
| Aplicação web tradicional, time sem foco em infra | Elastic Beanstalk |
## Estratégias de deploy no Beanstalk
| Estratégia | Característica |
| All at once | Rápida, com indisponibilidade |
| Rolling | Por lotes, reduz capacidade durante o deploy |
| Rolling com lote adicional | Mantém a capacidade total |
| Immutable | Instâncias novas, rollback seguro |
| Blue/green | Ambiente separado e troca de URL (CNAME) |
` }
],
extra: [{ title: 'Casos resolvidos: computação', min: 30, body: `
## Caso 1: a frota mista
Uma API precisa de no mínimo 8 instâncias o tempo todo, chega a 20 em horário comercial e tem picos imprevisíveis até 30. Há também um processamento noturno reexecutável.
:::reveal Ver resolução
- **Base de 8**: Savings Plan, pois roda 24x7
- **De 8 a 20**: avaliar a utilização. Se são cerca de 50 h por semana (30% do tempo), On-Demand ou mistura com Spot tende a ser melhor que compromisso
- **Picos**: On-Demand, e Spot apenas na fração que a API tolera perder
- **Noturno**: Spot com fila e checkpoint
Antes de comprar o compromisso, fazer **rightsizing**: comprometer-se com instâncias superdimensionadas perpetua o desperdício.
:::
## Caso 2: bootstrap lento com health check agressivo
Instâncias novas levam 6 minutos para ficar prontas. Com health check do ELB ativo e grace period de 60 segundos, o ASG entra em um ciclo de lançar e terminar.
:::reveal Ver resolução
O ASG considera a instância não saudável antes de ela terminar de subir. Solução imediata: **aumentar o health check grace period** para cobrir o boot. Solução estrutural: **golden AMI** ou warm pool para encurtar o boot, e lifecycle hook para liberar a instância só quando estiver pronta.
:::
## Caso 3: job de 40 minutos disparado por arquivo
Cada arquivo no S3 exige 40 minutos de processamento em contêiner, algumas vezes por dia.
:::reveal Ver resolução
Evento do S3 via **EventBridge** iniciando uma **task Fargate** (ou um job no **AWS Batch** se houver fila, prioridades e muitos jobs). Lambda não serve por causa do limite de 15 minutos. Uma EC2 sempre ligada pagaria por ociosidade.
:::
` }],
cards: [
['O que acontece com o IP público automático no stop/start?', 'É liberado e um novo é atribuído. Elastic IP persiste.'],
['Métrica que explica lentidão em instâncias T', 'CPUCreditBalance'],
['Savings Plans reservam capacidade?', 'Não. Para isso use Capacity Reservation (ou RI zonal).'],
['Ponto de equilíbrio de um compromisso', 'Custo fixo do compromisso dividido pelo preço On-Demand por hora.'],
['Quando o user data roda por padrão?', 'No primeiro boot, como root.'],
['Persistência compartilhada para tasks Fargate', 'Amazon EFS'],
['Máximo de partições por AZ em um partition placement group', '7']
],
questions: [
{ d: 3, q: 'Uma aplicação em instâncias da família T no modo standard funciona bem no início do dia, mas após uma hora de carga contínua o desempenho cai drasticamente, sem falta de memória. Qual é a causa e a correção mais adequada para a carga sustentada?', o: ['*Os créditos de CPU se esgotaram; migrar para uma família de uso geral ou otimizada para computação', 'O volume EBS foi desanexado; trocar para Instance Store', 'O IP público mudou; usar Elastic IP', 'O user data está sendo reexecutado; desativar o IMDS'], e: 'Instâncias standard caem para a linha de base sem créditos. Para uso sustentado, M ou C são mais adequadas. O modo unlimited é outra opção, com custo extra.' },
{ d: 2, q: 'Um ASG com health checks do ELB termina repetidamente instâncias novas antes que a aplicação, que leva 5 minutos para iniciar, fique pronta. Qual é a correção imediata mais adequada?', o: ['*Aumentar o health check grace period para cobrir o tempo de inicialização', 'Reduzir o limiar de healthy para zero', 'Desativar todas as Availability Zones menos uma', 'Usar sticky sessions'], e: 'O grace period adia a avaliação de saúde. Depois, vale reduzir o tempo de boot com uma golden AMI.' },
{ d: 4, q: 'Um processamento de imagens lê trabalhos de uma fila SQS. Cada item leva 3 minutos e pode ser refeito. A empresa quer reduzir custo sem perder trabalhos quando houver falta de capacidade de um tipo de instância. Qual desenho é o melhor?', o: ['*ASG com Spot em vários tipos e AZs, usando price-capacity-optimized, apagando a mensagem somente após o sucesso', 'Um único tipo Spot em uma única AZ, apagando a mensagem ao recebê-la', 'Dedicated Hosts com alocação fixa', 'Spot sem fila, guardando o estado no Instance Store'], e: 'A diversificação reduz o risco de interrupção simultânea e a mensagem não apagada volta à fila.' },
{ d: 4, q: 'Um servidor roda cerca de 150 horas por mês, de forma previsível. Um compromisso 24x7 teria custo mensal equivalente a 60% do On-Demand em tempo integral. Qual é a opção mais barata entre as duas?', o: ['*On-Demand ligando apenas quando necessário, pois a utilização está abaixo do ponto de equilíbrio de 60%', 'O compromisso, porque todo uso previsível deve ser comprometido', 'Ambos custam o mesmo', 'Dedicated Host 24x7'], e: '150 de 730 horas são cerca de 20% de utilização. Abaixo de 60%, pagar sob demanda custa menos que o compromisso integral.' },
{ d: 1, q: 'Uma aplicação web vulnerável a SSRF roda em EC2 com uma IAM role. Qual configuração reduz o risco de roubo das credenciais temporárias pelo serviço de metadados?', o: ['*Exigir IMDSv2 nas instâncias', 'Guardar access keys no user data', 'Atribuir um Elastic IP', 'Ativar detailed monitoring'], e: 'O IMDSv2 exige um token obtido via PUT e enviado em header, o que bloqueia muitos vetores simples de SSRF. A vulnerabilidade da aplicação também deve ser corrigida.' },
{ d: 3, q: 'Em um cluster ECS com launch type EC2, o Service Auto Scaling aumenta o número desejado de tasks, mas várias ficam pendentes por falta de CPU no cluster. O que falta?', o: ['*Escalar a capacidade do cluster, por exemplo com um capacity provider ligado a um Auto Scaling group e managed scaling', 'Aumentar a retenção de logs', 'Trocar a task role', 'Criar uma segunda task definition idêntica'], e: 'Há dois níveis de escala: tasks e instâncias. O capacity provider ajusta as instâncias à demanda das tasks.' }
]});
