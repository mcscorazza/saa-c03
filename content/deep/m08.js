COURSE.deepen('serverless', {
lessons: [
{ min: 25, body: `
## Aprofundando: ciclo de vida de uma mensagem
>> SendMessage -> Visível -> ReceiveMessage -> Invisível (visibility timeout) -> DeleteMessage (sucesso) ou volta a ficar visível
- Um ReceiveMessage retorna até **10 mensagens**
- O consumidor pode **estender** o timeout durante um processamento longo com {{ChangeMessageVisibility}}, como um heartbeat
- Timeout curto demais gera duplicidade. Longo demais atrasa a retentativa após uma falha
## Idempotência na prática
Use um identificador de negócio e uma **escrita condicional**:
~~~
PutItem tabela=processados, item={ id: pedidoId }
        condição: attribute_not_exists(id)
se falhar a condição: já foi processado ou está em andamento
~~~
Em produção também é preciso tratar a falha **entre** marcar e concluir, por exemplo com um estado "em andamento" com expiração.
## FIFO em detalhe
- **Message group ID**: ordem dentro do grupo e paralelismo entre grupos
- **Deduplication ID** (ou deduplicação por conteúdo): descarta repetições em uma janela de **5 minutos**
- Uma mensagem com falha **bloqueia o seu grupo** até ser processada ou ir para a DLQ
- A DLQ de uma fila FIFO também precisa ser FIFO
- Não se converte uma fila Standard em FIFO. Cria-se outra
## DLQ e operação
- {{maxReceiveCount}} define quando a mensagem vai para a DLQ
- Em filas Standard, o timestamp original é preservado, então a retenção da DLQ deve ser **maior** que a da fila de origem
- Depois de corrigir o erro, use o **redrive** para devolver as mensagens
- Alarme em {{ApproximateNumberOfMessagesVisible}} na DLQ
| Métrica | O que indica |
| ApproximateNumberOfMessagesVisible | Backlog |
| ApproximateAgeOfOldestMessage | Atraso no consumo |
| ApproximateNumberOfMessagesNotVisible | Em processamento |
## Segurança
- **Queue policy** controla quem envia e recebe. Para o SNS ou o S3 publicarem, a fila precisa permitir o serviço, com condição de {{aws:SourceArn}}
- Criptografia com SSE-SQS ou SSE-KMS. Com KMS, o produtor precisa de permissão na chave
:::info Payloads
O limite passou a **1 MiB** em agosto de 2025. Para conteúdos maiores, a **Extended Client Library** guarda o corpo no S3 (até 2 GB) e envia a referência. Cada bloco de 64 KB conta como uma requisição na cobrança.
:::
` },
{ min: 30, body: `
## Aprofundando: SNS
- **Filter policies** fazem cada assinatura receber só o que interessa, sem filtrar no consumidor
~~~
{ "tipoEvento": ["pedido_criado", "pedido_cancelado"], "valor": [{ "numeric": [">=", 1000] }] }
~~~
- Falhas de entrega podem ir para uma **DLQ da assinatura**
- Para persistência e consumo no ritmo do consumidor, assine uma **fila SQS**
## EventBridge
| Elemento | Função |
| Event bus | Padrão (eventos AWS), customizado ou de parceiro |
| Rule | Padrão de correspondência e destinos |
| Pipes | Integração ponto a ponto entre origem e destino, com filtro e enriquecimento |
| Scheduler | Agendamentos únicos ou recorrentes em grande escala |
~~~
{
  "source": ["aws.ec2"],
  "detail-type": ["EC2 Instance State-change Notification"],
  "detail": { "state": ["terminated"] }
}
~~~
O EventBridge faz retentativas e permite **DLQ por destino**. Eventos podem ir para outra conta ou Região.
## Kinesis Data Streams
- Cada **shard** aceita 1 MB/s ou 1.000 registros/s de escrita e oferece 2 MB/s de leitura compartilhada
- A **partition key** decide o shard. Ordem garantida **dentro do shard**
- Retenção de 24 horas por padrão, extensível até **365 dias**
- **Enhanced fan-out**: 2 MB/s **por consumidor** por shard, com push
- Modo **on-demand** ou **provisioned**
### Dimensionando
Ingestão de 6 MB/s e 4.000 registros/s: pela banda são 6 shards, pelos registros são 4. Vale o **maior**, ou seja, **6 shards** (com folga e distribuição uniforme de chaves).
:::warn
{{ProvisionedThroughputExceededException}} em um único shard com os outros ociosos indica **partition key mal distribuída**. Adicionar shards pode não resolver se uma só chave concentra o tráfego.
:::
## Firehose
Faz **buffer** por tamanho ou tempo, e por isso é *quase* em tempo real. Pode transformar com Lambda, converter para **Parquet ou ORC**, compactar e particionar. Não armazena o stream para replay.
## Comparação final
| Requisito | Escolha |
| Uma tarefa processada por um consumidor | SQS |
| Notificar muitos assinantes com alto volume | SNS |
| Rotear por conteúdo e integrar SaaS | EventBridge |
| Ler o mesmo dado várias vezes, em ordem | Kinesis Data Streams ou MSK |
| Apenas entregar em um destino | Firehose |
` },
{ min: 35, body: `
## Aprofundando: modelos de invocação
| Modelo | Exemplos | Tratamento de erro |
| Síncrono | API Gateway, ALB | O chamador recebe o erro e decide tentar de novo |
| Assíncrono | S3, SNS, EventBridge | O Lambda enfileira e tenta de novo (por padrão 2 retentativas). Use destinations ou DLQ |
| Event source mapping (polling) | SQS, Kinesis, DynamoDB Streams | O Lambda lê em lotes |
O payload síncrono é de até 6 MB. O de invocações **assíncronas** foi ampliado de 256 KB para 1 MB em 2025.
### Lotes e falhas parciais
Com SQS, se o lote falha, **todas** as mensagens voltam, inclusive as que deram certo. Ative **ReportBatchItemFailures** para devolver apenas as que falharam. Em streams, um registro "envenenado" pode **travar o shard**: configure bisect batch, máximo de retentativas, idade máxima e destino de falha.
## Concorrência
~~~
concorrência aproximada = requisições por segundo x duração média em segundos
200 req/s x 0,5 s = 100 execuções simultâneas
~~~
- A concorrência da conta é **compartilhada** entre as funções da Região. Uma função descontrolada pode causar throttling nas outras
- **Reserved concurrency** isola e limita. Serve para proteger um banco de dados
- Para SQS como gatilho, **maximum concurrency** no event source mapping limita o consumo sem desperdiçar tentativas
- Recomenda-se visibility timeout de pelo menos **6 vezes** o timeout da função
## Cold start
>> Baixar código -> Iniciar runtime -> Executar inicialização -> Executar handler
Reduza o pacote, inicialize clientes e conexões **fora do handler** para reaproveitar, e use provisioned concurrency ou SnapStart quando a latência exigir. Nunca presuma que o ambiente será reutilizado.
## Custo e desempenho
A cobrança é por **GB-segundo**. Mais memória também dá mais CPU: uma função de CPU pode terminar tão mais rápido que o custo **não aumenta**. O **Lambda Power Tuning** ajuda a medir. Há opção **arm64** com bom preço-desempenho.
## Versões, aliases e rede
- **Versões** são imutáveis. **Aliases** apontam para versões e permitem dividir tráfego (canary)
- Em VPC, associe sub-redes em várias AZs. Colocar a função em sub-rede **pública não dá** internet a ela: use sub-rede privada com NAT
- **Function URL** expõe um endpoint HTTPS simples, sem os recursos do API Gateway
- **Resource-based policy** autoriza outros serviços a invocar. A **execution role** define o que a função pode fazer
` },
{ min: 30, body: `
## Aprofundando: API Gateway
| Recurso | REST API | HTTP API |
| Cache de resposta | Sim | Não |
| Usage plans e API keys | Sim | Não |
| Transformação com mapping templates | Sim | Limitada |
| Authorizer JWT nativo | Via Cognito ou Lambda | Sim |
| AWS WAF direto | Sim | Não |
| Custo e latência | Maiores | Menores |
- Throttling padrão por conta e Região é de **10.000 req/s** com burst de 5.000 (valores ajustáveis e menores em algumas Regiões)
- **Edge-optimized** usa a rede do CloudFront. **Regional** é indicado quando você mesmo coloca um CloudFront na frente. **Private** só é acessível pela VPC com interface endpoint
- **VPC Link** conecta a API a backends privados
- **Integração direta** com serviços (ex.: enviar para SQS) dispensa uma Lambda só de repasse
## Padrão assíncrono para tarefas longas
>> POST -> API Gateway -> SQS -> responde 202 com ID -> worker processa -> status no DynamoDB -> cliente consulta ou recebe por WebSocket
## Step Functions
| Estado | Função |
| Task | Executa trabalho (Lambda ou integração com serviços) |
| Choice | Desvia por condição |
| Parallel | Ramos fixos em paralelo |
| Map | Itera sobre uma coleção. O modo distributed processa grandes volumes do S3 |
| Wait | Aguarda tempo |
- **Retry** e **Catch** declarativos
- **.waitForTaskToken** pausa até um sistema ou pessoa devolver o token: ideal para **aprovação manual**
- **.sync** aguarda a conclusão de um job (Batch, ECS, Glue)
### Saga
Em transações distribuídas, cada etapa tem uma **ação compensatória**. Se o pagamento falhar após reservar o estoque, o fluxo executa a liberação do estoque.
## AppSync
API **GraphQL** gerenciada, com várias fontes de dados e atualizações em tempo real. Útil quando o cliente precisa escolher campos e combinar fontes em uma chamada.
` }
],
extra: [{ title: 'Casos resolvidos: arquiteturas orientadas a eventos', min: 35, body: `
## Caso 1: a Lambda derruba o banco
Uma fila recebe 100 mil mensagens de uma vez. A Lambda escala e o RDS fica sem conexões.
:::reveal Ver resolução
Limitar o consumo com **maximum concurrency** no event source mapping da fila (preferível a depender só de reserved concurrency baixa, que gera throttling e retentativas) e usar **RDS Proxy**. A fila segura o excedente. Aumentar o banco para o pico seria caro.
:::
## Caso 2: um pedido envenenado
Uma fila FIFO parou de processar os pedidos de **um** cliente, e os demais seguem normais.
:::reveal Ver resolução
Uma mensagem com falha **bloqueia o message group** daquele cliente. Configure uma **DLQ FIFO** com maxReceiveCount, alarme e redrive. Atenção: ao mover a mensagem para a DLQ, as seguintes prosseguem. Se a ordem estrita for inegociável, a aplicação precisa tratar essa lacuna.
:::
## Caso 3: escolha o serviço
Cliques de um site precisam alimentar, de forma independente, um detector de fraude em tempo real e um recomendador, com possibilidade de reprocessar 7 dias, e ainda arquivar tudo no S3 em Parquet.
:::reveal Ver resolução
**Kinesis Data Streams** com retenção de 7 dias, dois consumidores (com enhanced fan-out se a leitura exigir) e um **Firehose** lendo o stream para entregar **Parquet no S3**. SQS apagaria as mensagens após o consumo e SNS não oferece esse replay.
:::
## Caso 4: dimensione a concorrência
Uma API recebe 400 req/s e a função leva 250 ms. Quantas execuções simultâneas?
:::reveal Ver resolução
400 x 0,25 = **100**. Se a duração subir para 2 s por lentidão no banco, a concorrência vai a **800** com o mesmo tráfego. Latência em dependências consome concorrência.
:::
` }],
cards: [
['Janela de deduplicação do SQS FIFO', '5 minutos'],
['Máximo de mensagens por ReceiveMessage', '10'],
['Devolver só as mensagens com falha do lote', 'ReportBatchItemFailures'],
['Capacidade de um shard do Kinesis', 'Escrita: 1 MB/s ou 1.000 registros/s. Leitura compartilhada: 2 MB/s.'],
['Fórmula da concorrência no Lambda', 'Requisições por segundo x duração média em segundos'],
['Filtrar mensagens por assinatura no SNS', 'Filter policies'],
['Pausar um fluxo até aprovação humana', 'Step Functions com .waitForTaskToken'],
['Visibility timeout recomendado com gatilho Lambda', 'Pelo menos 6 vezes o timeout da função']
],
questions: [
{ d: 3, q: 'Um stream precisa ingerir 6 MB por segundo, em 4.000 registros por segundo, com chaves bem distribuídas. Qual é o número mínimo de shards no modo provisionado, sem folga?', o: ['*6', '4', '3', '10'], e: 'Cada shard aceita 1 MB/s ou 1.000 registros/s. A banda exige 6 e os registros 4, então vale 6.' },
{ d: 3, q: 'Uma API recebe 400 requisições por segundo e cada invocação Lambda dura em média 250 ms. Qual é a concorrência aproximada necessária?', o: ['*100', '400', '1.600', '250'], e: '400 x 0,25 segundo = 100 execuções simultâneas.' },
{ d: 2, q: 'Uma função Lambda consome SQS em lotes de 10. Quando uma mensagem falha, todas as 10 são reprocessadas. Como reprocessar apenas as que falharam?', o: ['*Habilitar ReportBatchItemFailures e retornar os IDs das mensagens com falha', 'Aumentar o batch size', 'Desativar a DLQ', 'Reduzir a retenção da fila'], e: 'A resposta parcial do lote faz apenas os itens informados voltarem a ficar visíveis. O consumidor continua precisando ser idempotente.' },
{ d: 2, q: 'Uma fila SQS alimenta uma função Lambda que grava em um banco com capacidade limitada. Picos causam excesso de conexões. Qual é a forma mais adequada de limitar quantas invocações essa fila gera ao mesmo tempo?', o: ['*Configurar maximum concurrency no event source mapping', 'Aumentar o tamanho máximo da mensagem', 'Ativar short polling', 'Usar um tópico SNS no lugar da fila'], e: 'O limite no mapeamento controla o consumo daquela fila, que mantém o backlog até haver capacidade.' },
{ d: 4, q: 'Um tópico SNS envia todos os eventos a cinco filas, mas cada consumidor descarta 90% das mensagens recebidas. Como reduzir processamento e custo com a menor mudança?', o: ['*Aplicar filter policies nas assinaturas', 'Criar um consumidor EC2 central que filtre e redistribua', 'Trocar as filas por um único volume EBS', 'Aumentar o visibility timeout'], e: 'As filter policies fazem o SNS entregar a cada fila apenas os eventos relevantes.' },
{ d: 1, q: 'Um tópico SNS precisa publicar em uma fila SQS. A assinatura foi criada, mas nenhuma mensagem chega. Não há filtros e a fila não usa KMS. Qual é a causa mais provável?', o: ['*A queue policy não permite que o SNS execute sqs:SendMessage na fila', 'O SQS não pode assinar tópicos SNS', 'Falta um Internet Gateway', 'A fila precisa usar long polling'], e: 'A fila precisa autorizar o serviço SNS, de preferência restringindo pelo ARN do tópico.' },
{ d: 2, q: 'Em um processo de compra, o estoque é reservado, depois o pagamento é cobrado e então o envio é criado. Se uma etapa posterior falhar, as anteriores precisam ser desfeitas. Qual abordagem usar?', o: ['*Orquestrar uma saga no Step Functions com ações compensatórias via Catch', 'Usar uma transação de banco única entre serviços independentes', 'Publicar tudo em um SNS e ignorar falhas', 'Aumentar o timeout de uma única função'], e: 'A saga coordena etapas e compensações, com tratamento de erro declarativo.' }
]});
