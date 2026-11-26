COURSE.deepen('db', {
lessons: [
{ min: 30, body: `
## Aprofundando: como o failover Multi-AZ funciona
1. A AWS detecta falha da instância, do armazenamento ou da AZ (ou há uma operação de manutenção)
2. O standby é promovido
3. O **registro DNS do endpoint** passa a apontar para a nova primária
4. A aplicação precisa **reconectar**
Um Multi-AZ DB instance costuma completar o failover em cerca de 1 a 2 minutos. O Multi-AZ DB cluster tende a ser bem mais rápido. Para a aplicação se recuperar:
- Use o **endpoint DNS**, nunca o IP
- Respeite o TTL baixo e evite cache eterno de DNS no cliente (cuidado com a JVM)
- Implemente **retentativa com backoff**
- **RDS Proxy** reduz o tempo de recuperação das conexões
:::info Multi-AZ também ajuda na manutenção
Em várias operações, o RDS atualiza primeiro o standby e faz o failover. Upgrades de **versão do motor**, porém, podem atingir as duas instâncias. Para mudanças arriscadas, avalie **Blue/Green Deployments**, que mantém um ambiente verde sincronizado e faz a troca com pouca interrupção.
:::
## Read replicas em detalhe
- Até **15** em MySQL, MariaDB, PostgreSQL e SQL Server. A documentação traz particularidades para outros motores
- Cada réplica tem **endpoint próprio**. A aplicação precisa separar leitura de escrita
- A replicação é assíncrona, então há **lag** (métrica {{ReplicaLag}}). Leitura logo após escrita pode não ver o dado
- Uma réplica pode ser Multi-AZ, em outra Região ou ser **promovida** a banco independente (a promoção quebra a replicação)
- Backups automáticos precisam estar habilitados na origem
- Replicação entre Regiões gera custo de transferência
### Padrões de uso
| Objetivo | Desenho |
| HA na Região | Multi-AZ |
| Escalar leitura | Réplicas |
| DR em outra Região com promoção manual | Réplica cross-Region |
| HA + leitura | Multi-AZ DB cluster, ou Multi-AZ + réplicas |
## Backups e restauração
- Backups automáticos combinam snapshot diário e **logs de transação**, permitindo restaurar até minutos antes da falha (o ponto mais recente costuma estar cerca de 5 minutos atrás)
- Ao restaurar, nasce uma **nova instância com novo endpoint**. É preciso conferir SGs, parameter groups e atualizar a aplicação
- Snapshots podem ser copiados entre Regiões e compartilhados entre contas
- Retenção acima de 35 dias: snapshots manuais ou **AWS Backup**
## Quando RDS não basta
Escrita acima da capacidade de uma primária: avalie instância maior, cache, filas para suavizar escritas, **sharding**, Aurora (incluindo opções de escala horizontal) ou mudar o modelo para DynamoDB. **Read replica não escala escrita.**
` },
{ min: 25, body: `
## Aprofundando: arquitetura de armazenamento
O compute é separado do storage. Todas as instâncias do cluster enxergam o **mesmo volume distribuído**.
- Uma gravação é confirmada com **quórum de 4 das 6** cópias
- A leitura tolera quórum de 3 de 6
- Perder uma **AZ inteira** (2 cópias) não interrompe escritas
- Perder uma AZ mais uma cópia mantém a leitura disponível
Como as réplicas não precisam reaplicar todo o armazenamento, o lag costuma ser bem menor que o de réplicas tradicionais. O volume cresce automaticamente. Versões recentes do motor suportam até **256 TiB**, e as anteriores, 128 TiB.
## Failover
- Com réplica: uma é promovida, normalmente em menos de um minuto. A **tier de prioridade** (0 a 15) define a preferência
- Sem réplica: o Aurora precisa criar uma nova instância, o que demora mais
- Para HA real, tenha **pelo menos uma réplica em outra AZ**
## Endpoints
| Endpoint | Aponta para |
| Cluster (writer) | A primária atual |
| Reader | Balanceia **conexões** entre réplicas |
| Custom | Subconjunto escolhido, como réplicas maiores para relatórios |
| Instance | Uma instância específica |
O reader endpoint balanceia no momento da conexão. Um pool com poucas conexões longas pode concentrar a carga em uma réplica.
**Aurora Auto Scaling** adiciona e remove réplicas conforme CPU ou conexões.
## Global Database
- Uma Região primária para escrita e Regiões secundárias para leitura
- **Switchover** (planejado, sem perda de dados) x **failover** (desastre, com possível perda do que não replicou)
- **Write forwarding** permite enviar escritas pela secundária, que as encaminha à primária. Isso não torna o banco multi-ativo
:::exam
Para **escrita ativa em várias Regiões com chave-valor**, pense em DynamoDB Global Tables. Para **SQL com leitura global e DR rápido**, Aurora Global Database. A AWS também oferece o **Aurora DSQL**, um banco SQL distribuído distinto, que pode aparecer em materiais recentes.
:::
` },
{ min: 40, body: `
## Aprofundando: partições e chaves
O DynamoDB distribui itens em partições a partir do hash da partition key. Cada partição suporta cerca de **3.000 RCU** e **1.000 WCU** por segundo.
| Chave | Qualidade |
| userId em app com milhões de usuários | Boa |
| status com 3 valores possíveis | Ruim: concentra tudo |
| Data de hoje em ingestão contínua | Ruim: todo o tráfego vai para uma chave |
| deviceId com sort key timestamp | Boa para séries por dispositivo |
Quando uma única chave é inevitavelmente quente, use **write sharding**: acrescente um sufixo (ex.: {{2026-11-26#7}}) e agregue na leitura. A capacidade adaptativa ajuda, mas não supera o limite por partição para um único item.
## Cálculo de capacidade
- **1 RCU** = 1 leitura fortemente consistente por segundo de até **4 KB** (ou 2 eventualmente consistentes)
- **1 WCU** = 1 escrita por segundo de até **1 KB**
- Leituras e escritas **transacionais** custam o dobro
- Sempre arredonde o tamanho **para cima, por item**
### Exemplo 1
80 leituras fortes por segundo de itens de 6 KB: cada item usa 2 unidades (teto de 6/4). Total **160 RCU**. Eventualmente consistente: **80 RCU**.
### Exemplo 2
50 escritas por segundo de itens de 2,5 KB: cada uma usa 3 WCU. Total **150 WCU**.
## Query x Scan
- **Query**: exige a partition key e usa a sort key para intervalos. Eficiente
- **Scan**: lê a tabela inteira. Um **filtro não reduz o consumo**, pois é aplicado depois da leitura
- Uma página traz até 1 MB. Continue com LastEvaluatedKey
## Modelagem por padrão de acesso
Primeiro liste as consultas, depois desenhe as chaves.
| PK | SK | Dado |
| CLIENTE#42 | PERFIL | Nome e e-mail |
| CLIENTE#42 | PEDIDO#2026-03-01#981 | Pedido |
| CLIENTE#42 | PEDIDO#2026-04-12#1055 | Pedido |
Uma Query com PK = CLIENTE#42 e SK começando com PEDIDO#2026 retorna os pedidos do ano. Para buscar pedido por número, crie um **GSI** com o número como chave.
## Consistência, transações e concorrência
- GSIs são **sempre eventualmente consistentes**
- No modo provisionado, um GSI com capacidade de escrita insuficiente pode **estrangular a tabela base**
- **Transações** oferecem ACID em vários itens
- **Escritas condicionais** implementam bloqueio otimista, por exemplo gravando somente se a versão for a esperada
- Global Tables, no modo padrão, são eventualmente consistentes entre Regiões e resolvem conflitos por **última escrita vence**. Há também um modo de consistência forte multi-Região, com suas próprias restrições
## Streams
Retêm mudanças por **24 horas**. Podem enviar a chave, a imagem nova, a antiga ou ambas. Casos de uso: auditoria, replicação, notificações e atualização de índices de busca.
## Integrações úteis
- **Export to S3** (usa PITR) sem consumir a capacidade de leitura da tabela
- **Import from S3** para criar uma tabela nova
- Acesso privado por **Gateway Endpoint**
- Controle fino por item com a condição IAM {{dynamodb:LeadingKeys}}
` },
{ min: 20, body: `
## Aprofundando: topologias de cache
- **Cluster mode disabled**: um shard, com uma primária e até 5 réplicas. Escala leitura
- **Cluster mode enabled**: vários shards, cada um com réplicas. Escala **escrita e memória**
- **Serverless**: sem escolher nós, escala automaticamente
- Segurança: criptografia em trânsito e em repouso, e autenticação por token ou RBAC
## Problemas clássicos
| Problema | Causa | Mitigação |
| Dado desatualizado | Cache não invalidado | TTL e invalidação na escrita |
| Cache stampede | Muitas chaves expiram juntas | TTL com variação aleatória e trava de recarga |
| Cache frio | Nó novo vazio | Pré-aquecimento |
| Evictions altas | Memória insuficiente | Escalar e rever a política de eviction |
### Lazy loading em pseudocódigo
~~~
valor = cache.get(chave)
se valor não existe:
    valor = banco.consultar(chave)
    cache.set(chave, valor, ttl=300)
retornar valor
~~~
## MemoryDB
O **Amazon MemoryDB** é um banco em memória **durável**, compatível com Valkey e Redis OSS. Use-o quando os dados em memória são a **fonte principal**. ElastiCache é tipicamente um **cache** na frente de outro banco.
## DAX x ElastiCache
| | DAX | ElastiCache |
| Integração | Compatível com a API do DynamoDB | A aplicação gerencia o cache |
| Escrita | Write-through | Estratégia escolhida por você |
| Uso | Só DynamoDB | Qualquer fonte, inclusive agregações calculadas |
O DAX **não acelera leituras fortemente consistentes**: elas vão direto ao DynamoDB e não são armazenadas em cache.
` }
],
extra: [{ title: 'Casos resolvidos: bancos de dados', min: 35, body: `
## Caso 1: o e-commerce na promoção
Aurora com a primária a 90% de CPU. 85% das consultas são leituras de catálogo, que muda poucas vezes ao dia.
:::reveal Ver resolução
Em ordem de impacto: **cache** do catálogo no ElastiCache (e CloudFront para respostas públicas), depois **Aurora Replicas com Auto Scaling** usando o reader endpoint. Aumentar a instância ajuda temporariamente. Migrar o catálogo para DynamoDB exigiria remodelagem, e o enunciado teria de pedir isso.
:::
## Caso 2: throttling com capacidade sobrando
Uma tabela com 10.000 WCU provisionadas usa 2.000 no total, mas há throttling. A partition key é a data do dia.
:::reveal Ver resolução
**Hot partition**: todas as escritas vão para uma única chave, limitada a cerca de 1.000 WCU por partição. Aumentar a capacidade total não resolve. É preciso **redesenhar a chave** (por exemplo, usar o ID do dispositivo ou adicionar um sufixo de shard).
:::
## Caso 3: dimensionamento
Uma API faz 300 leituras eventualmente consistentes por segundo de itens de 9 KB e 40 escritas por segundo de itens de 1,5 KB.
:::reveal Ver resolução
Leituras: 9 KB ocupa 3 unidades de 4 KB. 300 x 3 / 2 = **450 RCU**. Escritas: 1,5 KB arredonda para 2. 40 x 2 = **80 WCU**.
:::
## Caso 4: apagaram a tabela errada
Um script executou um UPDATE sem WHERE em um RDS Multi-AZ com read replica.
:::reveal Ver resolução
Standby e réplica **receberam a mesma alteração**. A recuperação é por **point-in-time recovery** para uma nova instância no instante anterior ao erro, seguida de cópia dos dados corretos ou troca de endpoint. Em Aurora MySQL, o Backtrack, se habilitado antes, seria mais rápido.
:::
` }],
cards: [
['1 RCU equivale a', '1 leitura forte (ou 2 eventuais) por segundo de até 4 KB'],
['1 WCU equivale a', '1 escrita por segundo de até 1 KB'],
['Throughput aproximado por partição do DynamoDB', '3.000 RCU e 1.000 WCU'],
['Quórum de escrita do Aurora', '4 de 6 cópias'],
['Um filtro em Scan reduz a capacidade consumida?', 'Não'],
['Retenção do DynamoDB Streams', '24 horas'],
['DAX acelera leituras fortemente consistentes?', 'Não'],
['MemoryDB x ElastiCache', 'MemoryDB: banco primário durável em memória. ElastiCache: normalmente cache.'],
['Switchover x failover no Aurora Global Database', 'Switchover é planejado e sem perda. Failover responde a desastre e pode perder dados não replicados.']
],
questions: [
{ d: 3, q: 'Uma tabela precisa suportar 80 leituras fortemente consistentes por segundo de itens de 6 KB. Quantas RCUs são necessárias no modo provisionado?', o: ['*160', '80', '120', '480'], e: 'Cada item de 6 KB consome 2 unidades de 4 KB. 80 x 2 = 160.' },
{ d: 3, q: 'Uma aplicação grava 50 itens por segundo, cada um com 2,5 KB, com escritas padrão. Quantas WCUs são necessárias?', o: ['*150', '125', '50', '300'], e: 'Cada item arredonda para 3 KB, ou seja, 3 WCU. 50 x 3 = 150. Transacionais custariam o dobro.' },
{ d: 3, q: 'Uma tabela DynamoDB usa o status do pedido (ABERTO, PAGO, ENVIADO) como partition key. Há throttling apesar de a capacidade total estar folgada. Qual é a melhor correção?', o: ['*Redesenhar a chave com um atributo de alta cardinalidade, como o ID do pedido, e usar um índice adequado para consultas por status', 'Adicionar DAX para aumentar a capacidade de escrita', 'Trocar Query por Scan', 'Criar um LSI na tabela existente'], e: 'Poucos valores concentram o tráfego. LSI não pode ser criado depois e mantém a mesma partition key. Um GSI por status também precisa de cuidado para não virar hot partition.' },
{ d: 2, q: 'Uma aplicação Java continua tentando conectar ao banco antigo por muitos minutos após um failover Multi-AZ do RDS que já foi concluído. Qual é a causa mais provável?', o: ['*O cliente mantém em cache o DNS antigo ou não recria as conexões', 'O RDS Multi-AZ exige alterar a string de conexão', 'O standby não tem dados', 'O backup automático está desativado'], e: 'O endpoint permanece, mas o IP por trás dele muda. Ajuste o cache de DNS, o pool e as retentativas, ou use RDS Proxy.' },
{ d: 2, q: 'Uma empresa precisa fazer um upgrade de versão principal de um RDS MySQL com o menor risco e pouca indisponibilidade, testando o ambiente novo antes da troca. O que usar?', o: ['*Amazon RDS Blue/Green Deployments', 'Aplicar o upgrade direto na primária Multi-AZ em horário de pico', 'Restaurar um snapshot semanal e trocar o IP', 'Criar um DAX'], e: 'O ambiente verde é replicado a partir do azul, pode ser testado e depois promovido. É preciso respeitar as limitações de compatibilidade de replicação.' },
{ d: 1, q: 'Em um app multi-inquilino, cada usuário autenticado só pode ler e gravar itens do DynamoDB cuja partition key seja o próprio ID. As credenciais vêm do Cognito. Como impor isso na AWS?', o: ['*Política IAM com a condição dynamodb:LeadingKeys ligada à identidade do usuário', 'Filtrar os resultados apenas no JavaScript do cliente', 'Criar uma VPC por usuário', 'Usar Scan com FilterExpression'], e: 'A condição restringe as chaves acessíveis na própria autorização. Filtro no cliente não é controle de segurança.' },
{ d: 4, q: 'É preciso analisar mensalmente com Athena todos os dados de uma grande tabela DynamoDB sem consumir a capacidade de leitura da produção nem manter código de extração. Qual é a melhor opção?', o: ['*Exportar a tabela para o S3 usando o recurso nativo de export com PITR habilitado', 'Executar Scan completo com alta concorrência', 'Criar um DAX e fazer Scan por ele', 'Replicar para outra Região e consultar com Athena diretamente na tabela'], e: 'O export nativo usa os dados do PITR e não consome RCU da tabela. Há custos próprios do export, do PITR e do S3.' }
]});
