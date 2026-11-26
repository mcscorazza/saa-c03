COURSE.add({
id: 'ec2', icon: '🖥️', title: 'Computação: EC2 e contêineres', domains: [3, 4, 2],
summary: 'Famílias de instância, AMIs, placement groups, opções de compra, ECS, EKS e Fargate.',
lessons: [
{ title: 'EC2: tipos, AMI e inicialização', min: 25, body: `
## Famílias de instância
| Família | Perfil | Exemplo de uso |
| T | Uso geral com CPU expansível (burst) | Dev, sites pequenos |
| M | Uso geral equilibrado | Aplicações comuns |
| C | Otimizada para computação | Batch, encoding, HPC |
| R, X | Otimizada para memória | Bancos em memória, SAP |
| I, D | Otimizada para armazenamento local | NoSQL, data warehouse |
| P, G, Trn, Inf | Aceleradas | ML, gráficos |
O sufixo **g** indica processador **Graviton (ARM)**, com bom preço por desempenho.
## Inicialização
- **AMI**: imagem regional. Pode ser copiada para outra região
- **User data**: script executado no primeiro boot
- **Golden AMI**: dependências pré-instaladas para escalar mais rápido
- **Hibernate**: grava a RAM no volume EBS raiz (criptografado) e retoma depressa
- **IMDSv2**: metadados com token de sessão. Prefira exigir a v2 (proteção contra SSRF)
:::exam
**Reduzir o tempo de scale-out** quando a instalação é lenta: golden AMI e, se preciso, **warm pool** no Auto Scaling.
:::
:::tip
Para acesso administrativo sem abrir a porta 22 e sem bastion: **Systems Manager Session Manager**.
:::
`},
{ title: 'Placement groups e rede de alto desempenho', min: 15, body: `
| Estratégia | Como distribui | Quando usar |
| **Cluster** | Juntas na mesma AZ | HPC, latência mínima e throughput alto entre nós |
| **Spread** | Cada instância em hardware distinto (máx. 7 por AZ) | Poucas instâncias críticas |
| **Partition** | Grupos em racks separados | Kafka, Cassandra, HDFS |
- **ENA**: rede aprimorada padrão
- **EFA (Elastic Fabric Adapter)**: comunicação de baixa latência para **HPC e ML distribuído** (MPI, NCCL), no Linux
- **ENI**: interface de rede que pode ser movida entre instâncias da mesma AZ
:::exam
HPC fortemente acoplado: **cluster placement group + EFA**. Armazenamento paralelo: **FSx for Lustre**.
:::
`},
{ title: 'Opções de compra', min: 25, widget: 'compute', body: `
| Opção | Desconto aproximado | Ponto-chave |
| On-Demand | Base | Sem compromisso |
| Compute Savings Plans | até 66% | Flexível: EC2, Fargate, Lambda |
| EC2 Instance Savings Plans | até 72% | Família e região fixas |
| Reserved Instances | até 72% | Standard ou Convertible, 1 ou 3 anos |
| Spot | até 90% | Pode ser interrompida com aviso de 2 min |
| Dedicated Host | Varia | Servidor físico, BYOL por socket ou core |
| Dedicated Instance | Varia | Hardware não compartilhado com outras contas |
| Capacity Reservation | Sem desconto por si só | Garante capacidade em uma AZ |
:::exam
Combine: **base estável com Savings Plans ou RI**, picos com **On-Demand**, e trabalho tolerante a falha com **Spot**. Um Auto Scaling group pode misturar On-Demand e Spot (mixed instances policy).
:::
:::warn
**Nunca** escolha Spot para banco de dados ou carga que não tolera interrupção. Diversifique tipos e AZs e use a estratégia de alocação price-capacity-optimized.
:::
`},
{ title: 'Contêineres e outras formas de computação', min: 20, body: `
| Serviço | O que é |
| **ECS** | Orquestrador de contêineres nativo da AWS |
| **EKS** | Kubernetes gerenciado |
| **Fargate** | Computação serverless para ECS e EKS, sem gerenciar servidores |
| **ECR** | Registro de imagens, com scan de vulnerabilidades |
| **AWS Batch** | Filas e agendamento de jobs em lote, com Spot opcional |
| **Elastic Beanstalk** | PaaS: você envia o código e ele provisiona a infraestrutura, que continua acessível |
| **Lightsail** | VPS simples com preço previsível |
- No ECS, a **task role** dá permissões ao código do contêiner. A **task execution role** é usada pelo agente para baixar imagens, buscar segredos e enviar logs
:::exam
**Contêineres com o menor overhead operacional** = Fargate. **Já usa Kubernetes** ou quer portabilidade = EKS.
:::
`}
],
lab: { title: 'Lance e automatize uma instância', steps: [
'Lance uma instância pequena com user data que instala um servidor web',
'Anexe uma role com AmazonSSMManagedInstanceCore e conecte pelo Session Manager',
'Exija IMDSv2',
'Crie uma AMI a partir dela e um Launch Template usando essa AMI',
'Termine a instância, remova a AMI e os snapshots']},
cards: [
['Placement group para latência mínima entre nós', 'Cluster'],
['Placement group para Kafka, HDFS, Cassandra', 'Partition'],
['Limite do spread placement group', '7 instâncias em execução por AZ por grupo'],
['Aviso antes da interrupção Spot', '2 minutos'],
['Desconto máximo aproximado do Spot', 'Até 90%'],
['Savings Plan que cobre Lambda e Fargate', 'Compute Savings Plans'],
['Adaptador de rede para HPC com MPI', 'Elastic Fabric Adapter (EFA)'],
['Task role x task execution role', 'Task role: permissões do seu código. Execution role: permissões do agente (pull de imagem, logs, segredos).'],
['Licença por core físico (BYOL)', 'Dedicated Host']
],
questions: [
{ d: 4, q: 'Um job de renderização pode ser interrompido e retomado a partir de checkpoints. Deve rodar com o menor custo. Qual opção usar?', o: ['*Instâncias Spot', 'Dedicated Hosts', 'On-Demand', 'Capacity Reservations'], e: 'Cargas tolerantes a interrupção e com checkpoint são o caso ideal para Spot.' },
{ d: 4, q: 'Uma empresa tem uso estável de computação 24x7 e planeja migrar parte de EC2 para Fargate no próximo ano. Qual compromisso dá desconto com a maior flexibilidade?', o: ['*Compute Savings Plans', 'Standard Reserved Instances', 'EC2 Instance Savings Plans', 'Dedicated Hosts'], e: 'Compute Savings Plans continuam valendo ao mudar de família, região ou para Fargate e Lambda.' },
{ d: 3, q: 'Uma simulação científica fortemente acoplada exige a menor latência possível entre os nós. O que usar? (Escolha 2)', o: ['*Cluster placement group', '*Elastic Fabric Adapter', 'Spread placement group', 'Instâncias distribuídas em várias Regiões', 'NAT Gateway dedicado'], e: 'Cluster aproxima os nós e o EFA otimiza a comunicação entre eles.' },
{ d: 2, q: 'Sete instâncias críticas de uma aplicação devem ter a menor chance de falhar simultaneamente por problema de hardware. Qual placement group usar dentro de uma AZ?', o: ['*Spread', 'Cluster', 'Nenhum, apenas aumentar o tamanho', 'Dedicated Instance'], e: 'Spread coloca cada instância em hardware distinto, com limite de 7 por AZ por grupo.' },
{ d: 3, q: 'Uma equipe quer executar contêineres sem provisionar, aplicar patches ou escalar servidores. Qual opção atende?', o: ['*Amazon ECS com AWS Fargate', 'ECS com tipo de lançamento EC2', 'Kubernetes instalado em EC2', 'EC2 com Docker e scripts cron'], e: 'Fargate elimina a gestão das instâncias.' },
{ d: 1, q: 'Cada microsserviço em ECS precisa acessar apenas os próprios recursos AWS. Como conceder as permissões?', o: ['*Uma task role distinta por task definition, com menor privilégio', 'Uma role única e ampla nas instâncias do cluster', 'Access keys em variáveis de ambiente', 'Usar apenas a task execution role para o código'], e: 'A task role isola as permissões por serviço.' },
{ d: 4, q: 'Um software legado é licenciado por core físico e a empresa quer reaproveitar as licenças. Qual opção usar?', o: ['*EC2 Dedicated Hosts', 'Instâncias Spot', 'AWS Fargate', 'Instâncias On-Demand com tenancy padrão'], e: 'Dedicated Hosts dão visibilidade de sockets e cores para BYOL.' },
{ d: 3, q: 'Um Auto Scaling group demora 10 minutos para colocar uma instância em serviço por causa da instalação de dependências. Como acelerar?', o: ['*Criar uma AMI com as dependências pré-instaladas e usá-la no launch template', 'Aumentar o health check grace period', 'Trocar o ALB por um NLB', 'Ativar o detailed monitoring do EC2'], e: 'A golden AMI retira o trabalho do boot. O grace period só atrasa a verificação de saúde.' },
{ d: 1, q: 'Administradores precisam de acesso por shell a instâncias privadas, sem bastion host, sem portas de entrada abertas e com auditoria. O que usar?', o: ['*AWS Systems Manager Session Manager', 'Abrir SSH para 0.0.0.0/0', 'Atribuir Elastic IP a cada instância', 'VPC Peering com o notebook do administrador'], e: 'Session Manager usa o agente SSM e IAM, sem portas de entrada, e registra as sessões.' }
]});
