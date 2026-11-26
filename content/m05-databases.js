COURSE.add({
id: 'db', icon: '🗄️', title: 'Bancos de dados e cache', domains: [2, 3, 4, 1],
summary: 'RDS, Aurora, DynamoDB, ElastiCache e como escolher o banco certo.',
lessons: [
{ title: 'Amazon RDS: HA e leitura', min: 30, body: `
| | Multi-AZ DB instance | Multi-AZ DB cluster | Read Replica |
| Objetivo | **Alta disponibilidade** | HA com leitura | **Escalar leitura** |
| Replicação | Síncrona | Semissíncrona | Assíncrona |
| Standby atende leitura | Não | Sim (2 standbys) | Sim |
| Failover | Automático | Automático, mais rápido | Promoção manual |
| Entre regiões | Não | Não | **Sim** |
- **Backups automáticos** com retenção de até 35 dias e **point-in-time recovery**. Restaurar sempre cria uma **nova** instância
- **Snapshots manuais** ficam até serem apagados
- **Storage Auto Scaling** aumenta o disco automaticamente
- **RDS Proxy**: pool de conexões. Ideal com **Lambda** e muitos clientes de vida curta, e reduz o impacto do failover
- **RDS Custom**: acesso ao SO para Oracle e SQL Server com requisitos especiais
## Segurança
- Criptografia KMS definida na criação. Para cifrar um banco existente: snapshot, cópia criptografada e restauração
- **IAM database authentication** (MySQL, PostgreSQL, MariaDB) usa token temporário
- Credenciais no **Secrets Manager** com rotação automática
:::warn
Multi-AZ clássico **não** melhora performance de leitura. Read replica **não** é, por si só, failover automático.
:::
`},
{ title: 'Amazon Aurora', min: 20, body: `
Compatível com MySQL e PostgreSQL, com armazenamento distribuído.
- **6 cópias** dos dados em **3 AZs**, com autorreparo e crescimento automático do storage
- Até **15 Aurora Replicas** com baixo lag, que também são alvos de failover
- **Endpoints**: writer (cluster), **reader** (balanceia réplicas) e custom
- **Aurora Serverless v2**: capacidade ajustada automaticamente
- **Global Database**: replicação entre regiões baseada em storage, com lag típico abaixo de 1 s (RPO baixo) e recuperação em outra região em cerca de minutos
- **Cloning**: cópia rápida por copy-on-write, ótima para testes
- **Backtrack** (Aurora MySQL): rebobina o banco sem restaurar backup
- **I/O-Optimized**: sem cobrança por I/O, vantajoso em cargas intensivas
:::exam
**DR entre regiões com RPO de cerca de 1 segundo para banco relacional** = Aurora Global Database.
:::
`},
{ title: 'DynamoDB', min: 30, body: `
NoSQL chave-valor e documento, **serverless**, multi-AZ, com latência de milissegundos.
- Item de até **400 KB**
- Chave: **partition key**, ou partition key + **sort key**. Escolha uma partition key com **alta cardinalidade** para evitar hot partitions
## Capacidade
| Modo | Quando |
| On-demand | Tráfego imprevisível, picos, apps novos |
| Provisioned + Auto Scaling | Tráfego previsível. Permite capacidade reservada |
## Índices e recursos
- **GSI**: outra partition key, criado a qualquer momento, leituras eventualmente consistentes
- **LSI**: mesma partition key com outra sort key, **somente na criação** da tabela
- **DAX**: cache em memória compatível com a API do DynamoDB, latência de **microssegundos**
- **Streams**: captura mudanças e aciona Lambda
- **Global Tables**: multi-região e **multi-ativo**
- **TTL**: expira itens sem consumir capacidade de escrita
- **PITR**: restauração a qualquer ponto em até 35 dias
- **Standard-IA table class** para dados pouco acessados
- Leitura eventualmente consistente por padrão. Fortemente consistente é opcional e custa o dobro
:::exam
**Multi-região com escrita em todas** = Global Tables. **Microssegundos** = DAX. **Apagar sessões antigas sem custo** = TTL.
:::
`},
{ title: 'Cache e escolha do banco', min: 20, widget: 'db', body: `
## ElastiCache
| | Valkey / Redis OSS | Memcached |
| Estruturas ricas (sorted sets, pub/sub) | Sim | Não |
| Replicação e Multi-AZ | Sim | Não replica |
| Backup | Sim | Limitado (opção serverless) |
| Multi-thread simples | – | Sim |
## Estratégias de cache
- **Lazy loading (cache-aside)**: carrega quando falta. Pode ficar desatualizado, então use TTL
- **Write-through**: grava no cache junto com o banco. Mais atualizado, com mais escritas
:::exam
**Leaderboard** = sorted sets. **Sessões compartilhadas** para tornar a aplicação stateless = ElastiCache ou DynamoDB.
:::
Use o laboratório abaixo para revisar os bancos de propósito específico.
`}
],
lab: { title: 'DynamoDB na prática', steps: [
'Crie uma tabela on-demand com partition key userId e sort key createdAt',
'Insira itens e compare Query com Scan',
'Adicione um GSI e consulte por outro atributo',
'Habilite TTL e PITR',
'Apague a tabela']},
cards: [
['Multi-AZ DB instance x Read Replica', 'Multi-AZ: HA, síncrono, standby não lê. Read replica: escala leitura, assíncrona.'],
['Cópias de dados no Aurora', '6 cópias em 3 AZs'],
['Máximo de Aurora Replicas', '15'],
['Quando usar RDS Proxy', 'Muitas conexões curtas (Lambda) ou para reduzir o impacto do failover.'],
['Tamanho máximo de item no DynamoDB', '400 KB'],
['Quando um LSI pode ser criado?', 'Somente na criação da tabela.'],
['Cache de microssegundos para DynamoDB', 'DAX'],
['DynamoDB multi-região multi-ativo', 'Global Tables'],
['Retenção máxima de backup automático do RDS', '35 dias'],
['Cache com replicação e Multi-AZ', 'ElastiCache Valkey ou Redis OSS']
],
questions: [
{ d: 2, q: 'Um banco RDS PostgreSQL de produção deve sobreviver à falha de uma AZ com failover automático e sem mudar a string de conexão. O que fazer?', o: ['*Habilitar implantação Multi-AZ', 'Criar uma read replica na mesma AZ', 'Agendar snapshots a cada hora', 'Aumentar o tipo da instância'], e: 'Multi-AZ faz failover automático e o endpoint DNS permanece o mesmo.' },
{ d: 3, q: 'Relatórios pesados estão degradando as escritas de um RDS MySQL. Os relatórios toleram pequeno atraso. Qual é a melhor solução?', o: ['*Criar uma read replica e direcionar os relatórios para ela', 'Apontar os relatórios para o standby de um Multi-AZ DB instance', 'Reduzir a retenção de backup', 'Mudar o armazenamento para magnético'], e: 'A read replica descarrega leituras. O standby do Multi-AZ clássico não aceita consultas.' },
{ d: 3, q: 'Milhares de funções Lambda abrem conexões com um Aurora e esgotam o limite de conexões. O que usar com o menor esforço?', o: ['*Amazon RDS Proxy', 'Uma instância NAT maior', 'Amazon SQS entre o Aurora e o storage', 'DAX'], e: 'O RDS Proxy faz pooling e reaproveita conexões.' },
{ d: 2, q: 'Uma aplicação global com banco relacional precisa de recuperação em outra Região com RPO de poucos segundos e leituras locais de baixa latência. O que usar?', o: ['*Amazon Aurora Global Database', 'Snapshots diários copiados para outra Região', 'RDS Multi-AZ em uma Região', 'ElastiCache Memcached'], e: 'O Global Database replica pela camada de storage com lag tipicamente abaixo de 1 segundo.' },
{ d: 2, q: 'Um jogo precisa de banco NoSQL com leituras e escritas de baixa latência em três Regiões, aceitando escrita em qualquer uma. O que escolher?', o: ['*DynamoDB Global Tables', 'RDS com read replicas entre regiões', 'Amazon Redshift', 'Aurora com uma única instância writer'], e: 'Global Tables são multi-ativas.' },
{ d: 3, q: 'Uma aplicação com DynamoDB tem leituras repetitivas e precisa de latência de microssegundos com mudanças mínimas no código. O que usar?', o: ['*DynamoDB Accelerator (DAX)', 'ElastiCache Memcached com lógica própria', 'Um GSI', 'Amazon Athena'], e: 'O DAX é compatível com a API do DynamoDB e responde em microssegundos.' },
{ d: 4, q: 'Um app novo terá tráfego totalmente imprevisível, com longos períodos ociosos. Qual configuração DynamoDB evita planejar capacidade e pagar por ociosidade de throughput?', o: ['*Modo de capacidade on-demand', 'Provisioned com valor alto fixo', 'Capacidade reservada de 3 anos', 'DAX com nós grandes'], e: 'No on-demand você paga por requisição.' },
{ d: 4, q: 'Um banco relacional de desenvolvimento é usado de forma intermitente e imprevisível. Qual opção ajusta a capacidade automaticamente?', o: ['*Aurora Serverless v2', 'RDS Reserved Instance grande', 'Redshift com nós fixos', 'Oracle em Dedicated Host'], e: 'Aurora Serverless v2 escala conforme a demanda. Confira a capacidade mínima configurada, que influencia o custo ocioso.' },
{ d: 1, q: 'Um banco RDS existente não está criptografado e a política agora exige criptografia em repouso. Como atender?', o: ['*Criar um snapshot, copiá-lo com criptografia KMS e restaurar uma nova instância', 'Marcar a opção de criptografia na instância em execução', 'Ativar SSL nas conexões', 'Criptografar a VPC'], e: 'A criptografia não é ativada diretamente em uma instância existente. SSL protege apenas o tráfego.' },
{ d: 1, q: 'As senhas do banco precisam ser rotacionadas automaticamente e não podem ficar no código. Qual serviço usar?', o: ['*AWS Secrets Manager', 'Variáveis de ambiente em texto puro', 'Um objeto público no S3', 'AWS Certificate Manager'], e: 'O Secrets Manager armazena e rotaciona segredos com integração nativa ao RDS.' },
{ d: 3, q: 'Um ranking de jogo em tempo real precisa ser ordenado e atualizado com latência muito baixa. O que usar?', o: ['*ElastiCache com sorted sets (Valkey ou Redis OSS)', 'ElastiCache Memcached', 'S3 com Athena', 'RDS com ORDER BY a cada requisição'], e: 'Sorted sets mantêm o ranking ordenado em memória.' },
{ d: 2, q: 'Itens de sessão em DynamoDB devem ser removidos depois de expirados, sem consumir capacidade de escrita. O que usar?', o: ['*DynamoDB TTL', 'Um job com Scan e DeleteItem', 'DynamoDB Streams apenas', 'Um LSI'], e: 'O TTL remove itens expirados sem custo de escrita. A remoção não é instantânea.' }
]});
