COURSE.deepen('data', {
lessons: [
{ min: 35, body: `
## Aprofundando: por que o formato importa
Em um formato de **linhas** (CSV, JSON), ler uma coluna exige ler a linha inteira. Em um formato **colunar** (Parquet, ORC), o motor lê apenas as colunas necessárias e usa estatísticas para pular blocos.
### Exemplo ilustrativo
Uma tabela CSV de 1 TB tem 20 colunas de tamanho parecido, e a consulta usa 2 colunas de um dia entre 100 dias.
| Etapa | Volume lido (aproximado) |
| CSV sem partição | 1 TB |
| Particionado por dia | 10 GB |
| Parquet lendo 2 de 20 colunas | cerca de 1 GB, ainda menor com compressão |
Os números reais dependem da distribuição dos dados, mas o raciocínio vale: **ler menos** é mais barato e mais rápido.
## Layout de partições
~~~
s3://lake/eventos/ano=2026/mes=11/dia=26/parte-000.parquet
SELECT count(*) FROM eventos WHERE ano='2026' AND mes='11' AND dia='26';
~~~
- O filtro precisa usar a **coluna de partição** para haver poda
- Partições demais e **arquivos pequenos demais** prejudicam. Compacte em arquivos maiores
- **Partition projection** no Athena evita gerenciar milhares de partições no catálogo
## Camadas de um data lake
>> Raw (dado original, imutável) -> Curated (limpo, em Parquet) -> Consumption (agregado para o negócio)
Formatos de tabela como **Apache Iceberg** trazem transações, evolução de schema e atualizações ao lake. O **S3 Tables** oferece tabelas Iceberg gerenciadas.
## Athena
- **Workgroups** separam times, aplicam **limite de dados lidos** e controlam o local dos resultados
- **Federated queries** consultam outras fontes por conectores
- Os resultados são gravados no S3, que também precisa de proteção
## Glue
| Componente | Função |
| Crawler | Descobre schema e partições |
| Data Catalog | Metadados usados por Athena, Redshift Spectrum e EMR |
| Job | ETL em Spark ou Python |
| Job bookmarks | Processam **apenas dados novos** |
| DataBrew | Preparação visual de dados |
## Redshift
- Armazenamento **colunar** e processamento massivamente paralelo
- Nós **RA3** separam computação do armazenamento gerenciado
- **Distribution key** e **sort key** influenciam o desempenho
- Carregue com **COPY** a partir do S3 em arquivos divididos, em vez de INSERTs linha a linha
- **Concurrency scaling** absorve picos de consultas, e **WLM** gerencia prioridades
- **Data sharing** compartilha dados sem copiá-los
- **Enhanced VPC Routing** força o tráfego de COPY e UNLOAD pela VPC
- Não é banco **OLTP**
## EMR
| Nó | Função | Spot? |
| Primary | Coordena o cluster | Arriscado |
| Core | Executa tarefas **e armazena HDFS** | Com cautela |
| Task | Só executa tarefas | Bom candidato |
Use **clusters transitórios** com dados no S3 (EMRFS) para pagar só durante o job. Há **EMR Serverless** e EMR no EKS.
## Lake Formation
Permissões no nível de **banco, tabela, coluna, linha e célula**, com compartilhamento entre contas, sem depender só de bucket policies.
` },
{ min: 20, body: `
## Aprofundando: como reconhecer o serviço
| Se a entrada é... | E o objetivo é... | Serviço |
| Foto ou vídeo | Detectar objetos, rostos, conteúdo impróprio | Rekognition |
| Documento escaneado | Extrair campos e tabelas | Textract |
| Texto | Entidades, sentimento, idioma, PII | Comprehend |
| Texto clínico | Entidades médicas | Comprehend Medical |
| Áudio | Transcrever | Transcribe |
| Texto | Gerar fala | Polly |
| Conversa | Intenções e diálogo | Lex |
| Dados próprios para modelo customizado | Treinar e hospedar | SageMaker AI |
| Prompt | Usar modelo de fundação | Bedrock |
## Combinando serviços
- Central de atendimento: **Amazon Connect + Lex + Lambda**
- Documentos: **Textract -> Comprehend -> DynamoDB**, com Step Functions e revisão humana quando a confiança for baixa
- RAG: **Bedrock Knowledge Bases** recupera conteúdo próprio para fundamentar respostas, e **Guardrails** aplicam filtros
## Inferência no SageMaker AI
| Modo | Quando |
| Real-time | Baixa latência e tráfego constante |
| Serverless | Tráfego intermitente |
| Asynchronous | Payloads grandes ou processamento demorado |
| Batch transform | Inferência em lote, sem endpoint permanente |
` }
],
extra: [{ title: 'Casos resolvidos: dados e analytics', min: 25, body: `
## Caso 1: plataforma de clickstream
Milhões de eventos por hora precisam ficar consultáveis em minutos com SQL, com o menor esforço e custo.
:::reveal Ver resolução
**Data Firehose** convertendo para **Parquet** com particionamento por data, destino **S3**, catálogo no **Glue** e consultas no **Athena**, com dashboards no QuickSight. Um cluster Redshift ou EMR permanente só se justificaria com consultas frequentes e complexas.
:::
## Caso 2: relatórios pesados no banco transacional
Relatórios com joins sobre 3 anos de dados derrubam o Aurora.
:::reveal Ver resolução
Separar OLTP de OLAP: replicar para o **Redshift** (por **zero-ETL** quando suportado, ou DMS ou Glue) e executar os relatórios lá. Uma read replica aliviaria a primária, mas continuaria sendo um banco orientado a linhas para uma carga analítica.
:::
## Caso 3: acesso por coluna
Analistas não podem ver a coluna de CPF, mas o time de compliance pode.
:::reveal Ver resolução
**Lake Formation** com permissões por coluna sobre as tabelas do Data Catalog. Manter duas cópias dos dados aumenta custo e risco de divergência.
:::
` }],
cards: [
['Processar só dados novos em um job Glue', 'Job bookmarks'],
['Limitar dados lidos por time no Athena', 'Workgroups com limites'],
['Forma eficiente de carregar o Redshift', 'Comando COPY a partir do S3, com vários arquivos'],
['Nó do EMR mais seguro para Spot', 'Task node (não armazena HDFS)'],
['Permissão por coluna e linha no data lake', 'AWS Lake Formation'],
['Por que Parquet reduz custo no Athena', 'É colunar: lê só as colunas necessárias e comprime melhor.']
],
questions: [
{ d: 4, q: 'Um cluster Amazon EMR processa dados armazenados no S3. A empresa quer reduzir custos usando Spot sem arriscar a perda de dados do HDFS. Onde usar Spot preferencialmente?', o: ['*Nos task nodes', 'No único primary node', 'Em todos os core nodes com HDFS crítico', 'No bucket S3'], e: 'Task nodes não armazenam HDFS, então a interrupção afeta apenas tarefas que podem ser reexecutadas.' },
{ d: 1, q: 'Em um data lake consultado por várias equipes, algumas não podem ver colunas com dados pessoais. A empresa quer controle central e sem duplicar tabelas. Qual serviço usar?', o: ['*AWS Lake Formation com permissões por coluna', 'S3 Lifecycle', 'Amazon Kinesis', 'AWS Backup'], e: 'O Lake Formation aplica permissões finas sobre o catálogo em serviços integrados.' },
{ d: 4, q: 'Um job diário do AWS Glue reprocessa todos os arquivos históricos, aumentando custo e duração. Como processar somente os arquivos novos com pouco desenvolvimento?', o: ['*Habilitar job bookmarks', 'Aumentar o número de workers', 'Criar um crawler a cada arquivo', 'Converter o bucket para One Zone-IA'], e: 'Job bookmarks mantêm o estado do que já foi processado, quando o job está configurado para usá-los.' },
{ d: 3, q: 'A carga de dados no Redshift com milhões de comandos INSERT individuais está muito lenta. Qual é a abordagem recomendada?', o: ['*Gravar os dados em vários arquivos no S3 e usar o comando COPY', 'Aumentar o TTL do DNS', 'Usar uma transação por linha', 'Inserir via ElastiCache'], e: 'O COPY carrega em paralelo a partir de vários arquivos.' },
{ d: 4, q: 'A empresa quer impedir que consultas acidentais do Athena de uma equipe leiam volumes enormes e gerem custos altos. O que configurar?', o: ['*Um workgroup dedicado com limite de dados lidos por consulta', 'MFA Delete no bucket', 'Auto Scaling no Athena', 'NACL no bucket'], e: 'Workgroups permitem controles de uso e separação de custos por equipe.' }
]});
