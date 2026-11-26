COURSE.add({
id: 'data', icon: '📈', title: 'Dados, analytics e IA', domains: [3, 4],
summary: 'Data lake, Athena, Glue, Redshift, EMR, OpenSearch e serviços de IA.',
lessons: [
{ title: 'Pipeline de dados e data lake', min: 25, body: `
>> Ingestão (Kinesis, Firehose, DMS) -> S3 (data lake) -> Catálogo e ETL (Glue) -> Consulta (Athena, Redshift) -> Visualização (QuickSight)
| Serviço | Função |
| **Athena** | SQL serverless direto no S3, cobrado por dados lidos |
| **Glue** | ETL serverless, **crawlers** e **Data Catalog** |
| **Lake Formation** | Permissões finas e governança do data lake |
| **Redshift** | Data warehouse. **Spectrum** consulta o S3 sem carregar. Há opção Serverless |
| **EMR** | Spark, Hadoop e ecossistema gerenciados |
| **OpenSearch Service** | Busca textual e análise de logs |
| **MSK** | Apache Kafka gerenciado |
| **Managed Service for Apache Flink** | Processamento de streams com estado |
| **QuickSight (Quick Sight)** | Dashboards de BI |
:::exam
**Reduzir custo do Athena**: formato **colunar** (Parquet ou ORC), **compressão** e **particionamento**.
:::
:::tip
**Consultas SQL esporádicas no S3** = Athena. **Consultas complexas e frequentes com muitos joins** = Redshift. **Código Spark ou Hadoop existente** = EMR.
:::
`},
{ title: 'Serviços de IA gerenciados', min: 15, body: `
A prova pede reconhecer qual serviço pronto resolve o problema.
| Serviço | Faz o quê |
| Rekognition | Análise de imagens e vídeos |
| Textract | Extrai texto, formulários e tabelas de documentos |
| Comprehend | Linguagem natural: sentimento, entidades, PII |
| Transcribe | Fala para texto |
| Polly | Texto para fala |
| Translate | Tradução |
| Lex | Chatbots por voz e texto |
| Kendra | Busca empresarial inteligente |
| SageMaker AI | Criar, treinar e implantar modelos próprios |
| Bedrock | Modelos de fundação via API |
A oferta de alguns serviços de IA muda para novos clientes com o tempo. Vale conferir o ciclo de vida no site da AWS.
>> Áudio no S3 -> Transcribe -> Comprehend (sentimento) -> Athena -> Dashboard
`}
],
lab: { title: 'Consulte um data lake', steps: [
'Envie um CSV para o S3',
'Crie um crawler do Glue para catalogar os dados',
'Consulte no Athena e observe o volume de dados lido',
'Converta para Parquet com CTAS e compare',
'Apague bucket, crawler e tabelas']},
cards: [
['SQL serverless sobre o S3', 'Amazon Athena'],
['Como reduzir custo do Athena', 'Parquet/ORC, compressão e partições'],
['ETL serverless e catálogo', 'AWS Glue'],
['Consultar S3 a partir do Redshift', 'Redshift Spectrum'],
['Extrair tabelas de PDFs digitalizados', 'Amazon Textract'],
['Sentimento em textos', 'Amazon Comprehend'],
['Busca textual e análise de logs', 'Amazon OpenSearch Service']
],
questions: [
{ d: 3, q: 'Analistas precisam rodar consultas SQL ocasionais em logs armazenados no S3, sem gerenciar servidores. O que usar?', o: ['*Amazon Athena', 'Cluster EMR permanente', 'RDS com importação dos logs', 'DynamoDB com Scan'], e: 'O Athena consulta o S3 diretamente e é serverless.' },
{ d: 4, q: 'Consultas do Athena sobre grandes arquivos CSV estão caras. O que reduz o custo? (Escolha 2)', o: ['*Converter os dados para Parquet com compressão', '*Particionar os dados pelas colunas usadas nos filtros', 'Dividir tudo em milhões de arquivos minúsculos', 'Mover os dados ativos para o Glacier Deep Archive', 'Ativar MFA Delete'], e: 'Como a cobrança é por dados lidos, formato colunar e partições reduzem a leitura.' },
{ d: 3, q: 'Uma empresa precisa de um data warehouse para consultas analíticas complexas e frequentes sobre dados estruturados em escala de petabytes. Qual serviço usar?', o: ['*Amazon Redshift', 'Amazon DynamoDB', 'Amazon ElastiCache', 'Amazon EFS'], e: 'Redshift é o data warehouse colunar para OLAP.' },
{ d: 3, q: 'A empresa tem jobs Apache Spark e quer migrá-los para um cluster gerenciado com pouca alteração. O que usar?', o: ['*Amazon EMR', 'Amazon Athena apenas', 'AWS Lambda com 15 minutos', 'Amazon Redshift Spectrum'], e: 'O EMR executa o ecossistema Spark e Hadoop.' },
{ d: 3, q: 'Formulários digitalizados precisam ter campos e tabelas extraídos automaticamente. Qual serviço usar?', o: ['*Amazon Textract', 'Amazon Rekognition', 'Amazon Polly', 'Amazon Translate'], e: 'O Textract vai além do OCR simples e entende formulários e tabelas.' },
{ d: 4, q: 'Um pipeline precisa descobrir o schema de arquivos no S3 e executar ETL para Parquet sem administrar clusters. O que usar?', o: ['*AWS Glue com crawlers e jobs', 'Hadoop instalado em EC2', 'Amazon MQ', 'AWS DataSync'], e: 'O Glue é o ETL serverless com catálogo.' },
{ d: 3, q: 'A equipe precisa de busca textual e dashboards sobre logs quase em tempo real. Qual combinação atende?', o: ['*Amazon Data Firehose entregando para o Amazon OpenSearch Service', 'S3 Glacier com restauração sob demanda', 'AWS Backup para o RDS', 'SQS FIFO com Lambda gravando em EBS'], e: 'O Firehose entrega o stream e o OpenSearch indexa para busca e visualização.' }
]});
