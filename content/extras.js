COURSE.pages.prova = { title: '🎓 A prova e a estratégia', body: `
## Formato
| Item | SAA-C03 |
| Questões | 65 (50 pontuadas e 15 não pontuadas, sem identificação) |
| Duração | 130 minutos, cerca de 2 minutos por questão |
| Tipos | Múltipla escolha (1 de 4) e múltipla resposta (2 ou mais de 5 ou mais) |
| Nota | Escala de 100 a 1000, aprovação com **720** |
| Penalidade por erro | Não há. **Responda todas** |
| Idiomas | Inclui português do Brasil |
| Preço | US$ 150 (impostos podem variar) |
| Validade | 3 anos |
## Domínios
| Domínio | Peso |
| 1. Projetar arquiteturas seguras | 30% |
| 2. Projetar arquiteturas resilientes | 26% |
| 3. Projetar arquiteturas de alto desempenho | 24% |
| 4. Projetar arquiteturas otimizadas em custo | 20% |
:::info Confira antes de agendar
Regras e formato mudam. Consulte o exam guide e a página oficial da certificação. Se o inglês não é sua primeira língua e você fizer a prova em inglês, verifique a acomodação de 30 minutos extras (ESL +30), que precisa ser pedida **antes** do agendamento.
:::
## Como ler uma questão
1. Leia a **última frase primeiro** para saber o que está sendo pedido
2. Sublinhe mentalmente os **requisitos**: custo, disponibilidade, latência, segurança, esforço operacional
3. Identifique o **qualificador**: MOST cost-effective, LEAST operational overhead, MOST secure, HIGHEST availability
4. Elimine alternativas que **violam um requisito** ou que não existem tecnicamente
5. Entre as que sobrarem, escolha pela otimização pedida
6. Sem certeza? Responda, marque para revisão e siga
## Atalhos de raciocínio (não são regras absolutas)
- **Menor esforço operacional** → serviço gerenciado ou serverless
- Solução que exige **script próprio em EC2** quando há serviço nativo costuma estar errada
- **Access keys fixas** quase nunca são a resposta
- **Desacoplar** → SQS, SNS, EventBridge
- Atenção a soluções **corretas porém exageradas** quando o pedido é custo
## Quando marcar a prova
- Aulas concluídas e quizzes com 80% ou mais
- Pelo menos 3 simulados completos com 80% ou mais
- Faça também simulados de **outra fonte**, inclusive o conjunto oficial no **AWS Skill Builder**, para não decorar este banco de questões
## Fontes oficiais
- Exam guide do SAA-C03 em docs.aws.amazon.com/aws-certification
- FAQs dos serviços principais (S3, EC2, VPC, RDS, IAM)
- AWS Well-Architected Framework
- Página de ciclo de vida de produtos em aws.amazon.com/products/lifecycle
` };

COURSE.pages.cheatsheet = { title: '📋 Resumão para a véspera', body: `
## Números que valem lembrar
| Item | Valor |
| S3: durabilidade | 11 noves |
| S3: requisições por prefixo | 3.500 escrita / 5.500 leitura por segundo |
| S3: duração mínima | IA 30, Glacier Instant e Flexible 90, Deep Archive 180 dias |
| VPC: IPs reservados por sub-rede | 5 |
| Spot: aviso de interrupção | 2 min |
| Spread placement group | 7 por AZ |
| Lambda | 15 min, 10.240 MB, /tmp 10 GB, concorrência padrão 1.000 |
| SQS | retenção até 14 dias, visibility 30 s (máx. 12 h), long polling até 20 s |
| DynamoDB | item 400 KB, PITR até 35 dias |
| RDS | backup automático até 35 dias |
| Aurora | 6 cópias, 3 AZs, 15 réplicas |
| KMS | Encrypt direto até 4 KB, exclusão em 7 a 30 dias |
| CloudTrail Event history | 90 dias |
## Fluxo de arquitetura de referência
>> Route 53 -> CloudFront + WAF -> ALB -> ASG ou Fargate -> ElastiCache -> Aurora Multi-AZ
## Frases que decidem
- **Sem servidor, SQL no S3** → Athena
- **NFS compartilhado Linux** → EFS
- **SMB Windows** → FSx for Windows
- **UDP + IP fixo global** → Global Accelerator
- **Roteamento por URL** → ALB
- **IP estático + TCP** → NLB
- **Privado até S3/DynamoDB** → Gateway Endpoint
- **Muitas VPCs** → Transit Gateway
- **Imutável de verdade** → Object Lock Compliance
- **Rotação de senha** → Secrets Manager
- **Pool de conexões** → RDS Proxy
- **Microssegundos no DynamoDB** → DAX
` };

COURSE.pages.glossario = { title: '📖 Comparativos rápidos', body: `
## Confusões clássicas
| Par | Diferença essencial |
| Security Group x NACL | Stateful na interface x stateless na sub-rede |
| Multi-AZ x Read Replica | Disponibilidade x escala de leitura |
| SQS x SNS | Fila com pull x pub/sub com push |
| SNS x EventBridge | Fan-out simples e de alto volume x roteamento rico de eventos |
| Kinesis Streams x Firehose | Consumidores próprios com replay x entrega gerenciada |
| CloudFront x Global Accelerator | Cache HTTP x aceleração TCP/UDP sem cache |
| CloudWatch x CloudTrail x Config | Métricas e logs x chamadas de API x configuração |
| GuardDuty x Inspector x Macie | Ameaças x vulnerabilidades x dados sensíveis |
| Secrets Manager x Parameter Store | Rotação nativa x configuração simples |
| EBS x EFS x S3 | Bloco em uma AZ x arquivos compartilhados x objetos |
| DataSync x Storage Gateway x Transfer Family | Mover dados x acesso híbrido contínuo x protocolo SFTP |
| WAF x Shield x Network Firewall | Camada 7 x DDoS x tráfego da VPC |
| SCP x Permissions Boundary | Teto para contas x teto para um usuário ou role |
| Gateway x Interface Endpoint | Rota para S3/DynamoDB x ENI via PrivateLink |
` };

COURSE.triggers = [
['Acesso privado ao S3 a partir da VPC sem custo adicional', 'Gateway Endpoint'],
['Conectar dezenas de VPCs com roteamento transitivo', 'Transit Gateway'],
['Link dedicado com desempenho consistente até o data center', 'Direct Connect'],
['Padrão de acesso desconhecido no S3', 'S3 Intelligent-Tiering'],
['Arquivo de longo prazo no menor custo, recuperação em horas', 'S3 Glacier Deep Archive'],
['Objetos que ninguém pode apagar, nem o root', 'S3 Object Lock (Compliance)'],
['Sistema de arquivos NFS compartilhado entre várias AZs', 'Amazon EFS'],
['Compartilhamento SMB integrado ao Active Directory', 'FSx for Windows File Server'],
['File system de alto desempenho para HPC', 'FSx for Lustre'],
['Absorver picos e desacoplar produtor de consumidor', 'Amazon SQS'],
['Uma mensagem entregue a vários assinantes (push)', 'Amazon SNS'],
['Streaming em tempo real com replay e vários consumidores', 'Kinesis Data Streams'],
['Entregar streaming no S3 sem gerenciar consumidores', 'Amazon Data Firehose'],
['Migrar broker AMQP ou JMS sem reescrever a aplicação', 'Amazon MQ'],
['Orquestrar etapas com retentativas e estado', 'AWS Step Functions'],
['Muitas conexões de Lambda ao banco relacional', 'RDS Proxy'],
['Relacional replicado globalmente com RPO de cerca de 1 segundo', 'Aurora Global Database'],
['NoSQL multi-região com escrita em todas as regiões', 'DynamoDB Global Tables'],
['Latência de microssegundos em leituras do DynamoDB', 'DAX'],
['SQL ad hoc em arquivos no S3, serverless', 'Amazon Athena'],
['Data warehouse para OLAP em petabytes', 'Amazon Redshift'],
['Jogo UDP com IPs estáticos globais', 'AWS Global Accelerator'],
['Cache global de conteúdo web', 'Amazon CloudFront'],
['Bloquear SQL injection e XSS', 'AWS WAF'],
['Proteção avançada contra DDoS com equipe de resposta', 'AWS Shield Advanced'],
['Encontrar PII em buckets', 'Amazon Macie'],
['Detecção inteligente de ameaças na conta', 'Amazon GuardDuty'],
['Varredura de vulnerabilidades em EC2 e ECR', 'Amazon Inspector'],
['Rotacionar automaticamente credenciais de banco', 'AWS Secrets Manager'],
['Descobrir quem chamou uma API', 'AWS CloudTrail'],
['Histórico e conformidade de configuração de recursos', 'AWS Config'],
['SSO de funcionários em várias contas', 'IAM Identity Center'],
['Cadastro e login de usuários de um app', 'Amazon Cognito User Pools'],
['Restringir regiões em todas as contas', 'Service Control Policy'],
['Migrar banco com o mínimo de downtime', 'AWS DMS'],
['Sincronizar arquivos on-premises com a AWS pela rede', 'AWS DataSync'],
['SFTP gerenciado com armazenamento no S3', 'AWS Transfer Family'],
['Rehost de servidores com replicação contínua', 'AWS Application Migration Service'],
['Rightsizing baseado em métricas', 'AWS Compute Optimizer'],
['Carga tolerante a interrupção com o menor preço', 'Spot Instances']
];

const WEEK = (t, ...items) => ({ t, items });COURSE.plans = {
8: [
WEEK('Base e identidade', 'Ler "A prova e a estratégia"', 'Fazer o módulo Fundamentos e IAM (aulas, quiz e flashcards)', 'Lab: proteger a conta e criar alerta no Budgets'),
WEEK('Redes', 'Fazer o módulo Redes: Amazon VPC', 'Praticar o rastreador de pacotes até acertar sem tentativa e erro', 'Lab: VPC de duas camadas', 'Revisar flashcards pendentes'),
WEEK('Computação e escala', 'Fazer o módulo Computação', 'Fazer o módulo Balanceamento e Auto Scaling', 'Lab: aplicação altamente disponível'),
WEEK('Armazenamento', 'Fazer o módulo Armazenamento', 'Lab: S3 com versionamento e lifecycle', 'Fazer um mini simulado para medir o ponto de partida'),
WEEK('Bancos e borda', 'Fazer o módulo Bancos de dados e cache', 'Fazer o módulo DNS e borda', 'Revisar o caderno de erros'),
WEEK('Serverless e segurança', 'Fazer o módulo Desacoplamento e serverless', 'Fazer o módulo Serviços de segurança', '10 minutos diários no treinador de palavras-chave'),
WEEK('Fechar o conteúdo', 'Fazer os módulos Monitoramento, Dados e analytics', 'Fazer os módulos Migração/DR e Custos', 'Primeiro simulado completo e revisão de todos os erros'),
WEEK('Reta final', 'Simulado completo deste curso', 'Pelo menos 2 simulados de outra fonte (ex.: AWS Skill Builder)', 'Revisar o domínio com a menor nota', 'Ler o Resumão e os Comparativos', 'Descansar na véspera')
],
6: [
WEEK('IAM e redes', 'Fundamentos e IAM', 'Redes: Amazon VPC', 'Labs de conta segura e VPC'),
WEEK('Computação e armazenamento', 'Computação', 'Armazenamento', 'Mini simulado diagnóstico'),
WEEK('Bancos, escala e borda', 'Bancos de dados', 'Balanceamento e Auto Scaling', 'DNS e borda'),
WEEK('Serverless e segurança', 'Desacoplamento e serverless', 'Serviços de segurança', 'Revisar caderno de erros e flashcards'),
WEEK('Restante do conteúdo', 'Monitoramento e IaC', 'Dados e analytics', 'Migração, DR e Custos', 'Primeiro simulado completo'),
WEEK('Reta final', '2 simulados completos, incluindo um de outra fonte', 'Revisar os pontos fracos', 'Resumão e Comparativos')
],
12: [
WEEK('Fundamentos', 'Fundamentos e IAM', 'Lab de conta segura'),
WEEK('Redes I', 'Aulas 1 e 2 de VPC', 'Praticar o rastreador de pacotes'),
WEEK('Redes II', 'Aulas 3 e 4 de VPC', 'Quiz e lab de VPC'),
WEEK('Computação', 'Módulo de Computação e lab'),
WEEK('Armazenamento', 'Módulo de Armazenamento e lab'),
WEEK('Bancos de dados', 'Módulo de Bancos e lab', 'Mini simulado diagnóstico'),
WEEK('Escala e borda', 'Balanceamento e Auto Scaling', 'DNS e borda', 'Labs'),
WEEK('Serverless', 'Desacoplamento e serverless e lab'),
WEEK('Segurança', 'Serviços de segurança e lab', 'Revisar IAM'),
WEEK('Operações e dados', 'Monitoramento e IaC', 'Dados e analytics'),
WEEK('Migração e custos', 'Migração e DR', 'Otimização de custos', 'Primeiro simulado completo'),
WEEK('Reta final', 'Simulados de duas fontes', 'Caderno de erros zerado', 'Resumão')
]
};
