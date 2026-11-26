COURSE.add({
id: 'serverless', icon: '⚡', title: 'Desacoplamento e serverless', domains: [2, 3, 1, 4],
summary: 'SQS, SNS, EventBridge, Kinesis, Lambda, API Gateway e Step Functions.',
lessons: [
{ title: 'Amazon SQS', min: 25, widget: 'sqs', body: `
Fila gerenciada que **desacopla** produtores e consumidores e absorve picos. Consumidores fazem **pull**.
| | Standard | FIFO |
| Ordem | Melhor esforço | Garantida por message group |
| Entrega | Pelo menos uma vez | Deduplicação, processamento exactly-once |
| Throughput | Praticamente ilimitado | 300 msg/s, 3.000 com batch, e mais no modo high throughput |
| Nome | Livre | Termina em .fifo |
- Retenção padrão de 4 dias, de 1 minuto a **14 dias**
- **Visibility timeout** padrão de 30 s, máximo de 12 h. Ajuste para ser maior que o tempo de processamento
- **Long polling** (até 20 s) reduz respostas vazias e custo
- **Dead-letter queue** isola mensagens que falham repetidamente
- **Delay queue**: atrasa a entrega em até 15 minutos
- Tamanho máximo da mensagem: era 256 KB e foi ampliado para 1 MiB em 2025. Para payloads maiores, grave no S3 e envie a referência
:::exam
**Mensagens processadas duas vezes**: aumente o visibility timeout e faça o consumidor ser **idempotente**.
:::
`},
{ title: 'SNS, EventBridge, Kinesis e MQ', min: 25, body: `
| Serviço | Modelo | Escolha quando |
| **SNS** | Pub/sub com **push** | Fan-out para SQS, Lambda, HTTP, e-mail, SMS |
| **EventBridge** | Barramento de eventos com regras | Roteamento por conteúdo, eventos de SaaS e AWS, agendamento (Scheduler), archive e replay |
| **Kinesis Data Streams** | Stream ordenado por shard, com **replay** | Dados em tempo real, vários consumidores, ordem por chave |
| **Amazon Data Firehose** | Entrega gerenciada quase em tempo real | Carregar para S3, Redshift, OpenSearch sem gerenciar consumidores |
| **Amazon MQ** | ActiveMQ e RabbitMQ gerenciados | Migrar app que usa JMS, AMQP, MQTT sem reescrever |
## Fan-out
>> Pedido -> SNS topic -> Fila de estoque + Fila de faturamento + Fila de e-mail
Cada serviço tem a própria fila, processa no seu ritmo e uma falha não afeta os outros. Com SNS FIFO + SQS FIFO há ordenação.
:::exam
**Migração com mínimo de código e protocolos padrão** = Amazon MQ. **Aplicação nova** = SQS e SNS.
:::
`},
{ title: 'AWS Lambda', min: 25, body: `
Executa código sob demanda, cobrando por requisição e por duração.
- Timeout máximo de **15 minutos**
- Memória de 128 MB a **10.240 MB**. A CPU cresce junto com a memória
- {{/tmp}} de até 10 GB
- Concorrência padrão de **1.000** execuções simultâneas por região (ajustável)
- **Reserved concurrency**: garante e **limita** a concorrência de uma função
- **Provisioned concurrency**: ambientes pré-aquecidos contra **cold start**
- **SnapStart**: reduz cold start em runtimes suportados
- Dentro de uma VPC, a função acessa recursos privados. Para ter internet, precisa de NAT
- **Layers** compartilham dependências. Também aceita imagem de contêiner
- **Invocação assíncrona**: tem retentativas, com destinations ou DLQ
:::warn
Processo de 30 minutos **não** cabe em uma única execução Lambda. Considere Fargate, AWS Batch ou dividir com Step Functions.
:::
`},
{ title: 'API Gateway, Step Functions e arquitetura serverless', min: 20, body: `
## API Gateway
- Tipos: **REST** (mais recursos: API keys, usage plans, cache), **HTTP** (mais simples e barato) e **WebSocket**
- Endpoints: edge-optimized, regional e private
- **Throttling** protege o backend. O cliente recebe 429
- Autorização: IAM, Cognito, Lambda authorizer ou JWT
- O timeout padrão de integração é de 29 s. Para tarefas longas, responda logo e processe de forma assíncrona
## Step Functions
Orquestra fluxos com estados, retentativas, paralelismo e espera.
- **Standard**: até 1 ano, histórico auditável
- **Express**: até 5 minutos, alto volume
## Padrão clássico
>> CloudFront + S3 -> API Gateway -> Lambda -> DynamoDB
:::exam
**Menor overhead operacional** costuma apontar para serverless e serviços gerenciados.
:::
`}
],
lab: { title: 'API serverless com fila', steps: [
'Crie uma função Lambda que grava um item no DynamoDB, com role de menor privilégio',
'Exponha com uma HTTP API do API Gateway',
'Crie uma fila SQS com DLQ como gatilho de uma segunda função',
'Force um erro e acompanhe a mensagem até a DLQ, vendo os logs no CloudWatch',
'Apague API, funções, filas e tabela']},
cards: [
['Retenção máxima no SQS', '14 dias (padrão 4)'],
['Visibility timeout: padrão e máximo', '30 s e 12 h'],
['Timeout máximo do Lambda', '15 minutos'],
['Memória máxima do Lambda', '10.240 MB'],
['Como evitar cold start', 'Provisioned concurrency (ou SnapStart quando suportado)'],
['Padrão de fan-out', 'SNS publicando em várias filas SQS'],
['Quando preferir Kinesis a SQS', 'Quando há necessidade de replay, múltiplos consumidores e ordem por shard em streaming.'],
['Migrar RabbitMQ sem reescrever', 'Amazon MQ'],
['Orquestrar várias Lambdas com retry e espera', 'AWS Step Functions']
],
questions: [
{ d: 2, q: 'Um site recebe picos de pedidos e o serviço de processamento fica sobrecarregado, perdendo pedidos. Como tornar a solução resiliente?', o: ['*Colocar uma fila SQS entre o site e os processadores, escalando-os pelo backlog', 'Aumentar o timeout do cliente', 'Usar uma única instância maior', 'Enviar os pedidos por e-mail'], e: 'A fila absorve o pico e retém mensagens até o processamento.' },
{ d: 2, q: 'Um evento de pedido precisa ser processado independentemente por três sistemas, sem que a falha de um afete os outros. Qual arquitetura usar?', o: ['*Um tópico SNS com uma fila SQS para cada sistema', 'Uma única fila SQS lida pelos três', 'Chamadas síncronas em sequência', 'Um volume EBS compartilhado'], e: 'No fan-out cada sistema recebe sua cópia. Em uma única fila, os consumidores competiriam pelas mensagens.' },
{ d: 2, q: 'Mensagens de uma fila SQS são processadas mais de uma vez porque o processamento leva até 2 minutos. O visibility timeout está em 30 segundos. O que fazer?', o: ['*Aumentar o visibility timeout para um valor maior que o tempo de processamento', 'Reduzir a retenção da mensagem', 'Desativar long polling', 'Aumentar o delay da fila'], e: 'A mensagem reaparece antes do fim do processamento. O consumidor também deve ser idempotente.' },
{ d: 2, q: 'Transações de cada cliente precisam ser processadas na ordem de envio e sem duplicação introduzida pela fila. Clientes diferentes podem ser processados em paralelo. O que usar?', o: ['*SQS FIFO com o ID do cliente como message group ID', 'SQS Standard com long polling', 'SNS Standard para e-mail', 'FIFO com um único message group para todos'], e: 'Cada message group mantém sua ordem e grupos diferentes processam em paralelo.' },
{ d: 3, q: 'Milhares de sensores enviam dados contínuos. Várias aplicações precisam consumir os mesmos dados em tempo real e reprocessar as últimas 24 horas. O que usar?', o: ['*Amazon Kinesis Data Streams', 'Amazon SQS Standard', 'Amazon SNS', 'AWS Batch'], e: 'Kinesis mantém os registros para múltiplos consumidores e replay.' },
{ d: 3, q: 'Dados de streaming devem ser entregues ao S3 quase em tempo real, sem gerenciar consumidores nem capacidade. Qual é a solução mais simples?', o: ['*Amazon Data Firehose', 'Consumidores próprios em EC2', 'Amazon MQ', 'Step Functions Standard'], e: 'O Firehose é entrega totalmente gerenciada, com buffer, transformação e compressão opcionais.' },
{ d: 3, q: 'Uma função Lambda tem latência alta nas primeiras invocações após picos, e a aplicação exige tempo de resposta consistente. O que configurar?', o: ['*Provisioned concurrency', 'Aumentar o timeout', 'Reduzir a memória', 'Reserved concurrency igual a zero'], e: 'Provisioned concurrency mantém ambientes inicializados.' },
{ d: 4, q: 'Um script que roda 2 minutos, uma vez por hora, está em uma EC2 ligada o tempo todo. Qual alternativa reduz custo e operação?', o: ['*EventBridge Scheduler acionando uma função Lambda', 'Reservar a EC2 por 3 anos', 'Migrar para um Dedicated Host', 'Usar um cluster EKS dedicado'], e: 'Com Lambda você paga apenas pelo tempo de execução.' },
{ d: 2, q: 'Um fluxo de aprovação tem várias etapas, retentativas, ramificações e pode aguardar uma pessoa por vários dias. O que usar?', o: ['*AWS Step Functions Standard', 'Uma única função Lambda com sleep', 'Step Functions Express', 'SNS com e-mail apenas'], e: 'Standard suporta execuções longas com estado e callbacks. Express é limitado a 5 minutos.' },
{ d: 2, q: 'Uma empresa vai migrar uma aplicação que usa um broker com protocolo AMQP e não quer alterar o código de mensageria. Qual serviço usar?', o: ['*Amazon MQ', 'Amazon SQS', 'Amazon SNS', 'Amazon Kinesis Data Streams'], e: 'O Amazon MQ suporta protocolos padrão de brokers existentes.' },
{ d: 1, q: 'Uma API REST pública precisa proteger o backend contra excesso de requisições e controlar cotas por cliente. O que usar?', o: ['*API Gateway com throttling, usage plans e API keys', 'Somente um NAT Gateway', 'Elastic IP no backend', 'S3 Lifecycle'], e: 'REST APIs oferecem usage plans e limites por cliente. API key identifica o cliente, mas não é mecanismo de autenticação.' }
]});
