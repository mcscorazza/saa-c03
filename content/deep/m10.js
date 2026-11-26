COURSE.deepen('ops', {
lessons: [
{ min: 25, body: `
## Aprofundando: anatomia de uma métrica
Uma métrica é identificada por **namespace**, **nome** e **dimensões**. Cada alarme define:
| Parâmetro | Exemplo |
| Statistic ou percentil | Average, Sum, p99 |
| Period | 60 s |
| Evaluation periods | 5 |
| Datapoints to alarm | 3 de 5 |
| Missing data | missing, notBreaching, breaching ou ignore |
Exigir "3 de 5" reduz alarmes por picos isolados.
:::tip Média esconde problema
Com 99 requisições de 100 ms e 1 de 10 s, a média é cerca de 199 ms. Os **percentis** (p95, p99) mostram a experiência dos usuários mais afetados.
:::
- **Composite alarms** combinam alarmes e reduzem ruído
- **Anomaly detection** cria faixas esperadas em vez de um limiar fixo
- Métricas de **alta resolução** chegam a granularidade de segundos
- **Embedded Metric Format** extrai métricas a partir de logs estruturados
- **Synthetics canaries** testam a aplicação de fora, antes de o usuário reclamar. **RUM** mede a experiência real
## Pipeline de logs
>> Agente ou serviço -> Log group -> (Subscription filter) -> Firehose -> S3 ou OpenSearch
Por padrão, um log group **não expira**: defina a retenção para controlar custo.
~~~
fields @timestamp, @message
| filter @message like /ERROR/
| stats count() as erros by bin(5m)
~~~
## Observabilidade entre contas
Um **monitoring account** pode visualizar métricas, logs e traces de várias contas de origem.
## Config em profundidade
- **Configuration recorder** registra mudanças em recursos suportados
- Regras são acionadas por **mudança** ou **periodicamente**
- **Conformance packs** agrupam regras e remediações
- Config **não impede** a criação: para prevenir, use SCP, IAM ou hooks do CloudFormation. Há regras **proativas** que avaliam antes do provisionamento em fluxos integrados
` },
{ min: 30, body: `
## Aprofundando: anatomia de um template
~~~
AWSTemplateFormatVersion: '2010-09-09'
Parameters:
  Ambiente:
    Type: String
    AllowedValues: [dev, prod]
Conditions:
  EhProd: !Equals [!Ref Ambiente, prod]
Resources:
  Dados:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain
    UpdateReplacePolicy: Retain
    Properties:
      VersioningConfiguration:
        Status: !If [EhProd, Enabled, Suspended]
Outputs:
  NomeDoBucket:
    Value: !Ref Dados
    Export:
      Name: !Sub 'dados-\${Ambiente}'
~~~
Somente **Resources** é obrigatório.
| Recurso do CloudFormation | Para quê |
| Parameters e Mappings | Reutilizar o template |
| Conditions | Variar recursos por ambiente |
| Outputs e ImportValue | Compartilhar valores entre stacks |
| Nested stacks | Reaproveitar componentes |
| DependsOn | Ordem quando não há referência implícita |
| CreationPolicy e cfn-signal | Esperar a aplicação da EC2 ficar pronta |
| Stack policy | Proteger recursos contra atualizações |
| Termination protection | Impedir a exclusão da stack |
## Rollback
Se a criação ou atualização falha, o padrão é **reverter**. Os change sets mostram quando um recurso será **substituído** (replacement), o que pode apagar dados.
:::warn
Alterar certas propriedades (por exemplo, o nome de um banco) exige **substituição** do recurso. Sempre revise o change set.
:::
## StackSets
- Com permissões **service-managed**, integram-se ao Organizations e podem implantar automaticamente em **contas novas** de uma OU
- Controlam concorrência e tolerância a falhas por conta e Região
## Systems Manager: requisitos
Para uma instância ser **gerenciada**: agente SSM instalado, **permissões IAM** (instance profile ou configuração de gerenciamento padrão) e **conectividade** com os endpoints do SSM. Servidores on-premises também podem ser registrados (híbrido).
- **State Manager** mantém uma configuração desejada
- **Maintenance Windows** agendam tarefas
- **Patch baselines** definem quais patches são aprovados, e **patch groups** separam ambientes
- **AppConfig** libera configurações e feature flags gradualmente, com validação e rollback
` }
],
extra: [{ title: 'Casos resolvidos: operações', min: 25, body: `
## Caso 1: alerta de erro de aplicação
A aplicação grava "PAYMENT_FAILED" nos logs. O time quer ser avisado quando houver mais de 10 ocorrências em 5 minutos.
:::reveal Ver resolução
CloudWatch agent envia os logs, um **metric filter** transforma o texto em métrica, um **alarme** com período de 5 minutos e estatística Sum dispara um tópico **SNS**.
:::
## Caso 2: baseline em contas novas
Toda conta nova da organização precisa nascer com uma role de auditoria e regras do Config.
:::reveal Ver resolução
**StackSets service-managed** com implantação automática na OU, ou **Control Tower** com customizações. Um script manual não garante cobertura das contas futuras.
:::
## Caso 3: patching sem SSH
200 instâncias privadas precisam de patches mensais, com relatório de conformidade.
:::reveal Ver resolução
**Patch Manager** com patch baseline, **Maintenance Window** e relatórios de compliance. As instâncias precisam ser gerenciadas pelo SSM (agente, IAM e rede). Não é preciso bastion nem porta 22.
:::
` }],
cards: [
['Única seção obrigatória de um template CloudFormation', 'Resources'],
['Retenção padrão de um log group', 'Nunca expira, até você configurar'],
['Transformar texto de log em alarme', 'Metric filter + CloudWatch alarm'],
['Três requisitos para uma instância gerenciada pelo SSM', 'Agente, permissões IAM e conectividade'],
['Por que usar p99 em vez de média?', 'A média esconde a latência de uma minoria de requisições lentas.'],
['Config impede a criação de recursos fora do padrão?', 'As regras detectivas não. Para prevenir, use SCP, IAM ou controles proativos e preventivos.']
],
questions: [
{ d: 2, q: 'Um template CloudFormation cria uma EC2 e a stack é marcada como concluída antes de a instalação da aplicação terminar. A stack deve falhar se a aplicação não ficar pronta no prazo. O que usar?', o: ['*CreationPolicy com cfn-signal enviado ao final do bootstrap', 'Apenas DependsOn', 'Um Output com o ID da instância', 'Drift detection'], e: 'A CreationPolicy faz o CloudFormation aguardar o sinal de sucesso e reverter se ele não chegar.' },
{ d: 1, q: 'Uma organização quer que uma configuração de auditoria seja implantada automaticamente em qualquer conta nova adicionada a uma OU. Qual é a solução com menos esforço?', o: ['*CloudFormation StackSets com permissões service-managed e implantação automática', 'Executar manualmente um script a cada conta', 'Uma SCP que cria os recursos', 'Copiar uma AMI entre as contas'], e: 'StackSets integrado ao Organizations implanta em novas contas. SCP não cria recursos.' },
{ d: 2, q: 'Um alarme dispara com frequência por picos de um minuto que se resolvem sozinhos. A equipe só quer ser avisada quando o problema persistir. Qual ajuste é o mais adequado?', o: ['*Exigir várias violações, por exemplo 3 de 5 períodos de avaliação', 'Apagar a métrica', 'Aumentar a retenção dos logs', 'Desativar o monitoramento detalhado e o alarme'], e: 'A configuração M de N reduz o ruído sem esconder problemas persistentes.' },
{ d: 4, q: 'A fatura do CloudWatch Logs cresce continuamente. Os logs só precisam ficar consultáveis por 30 dias, e os log groups estão com a configuração padrão. Qual é a correção mais direta?', o: ['*Definir a retenção de 30 dias nos log groups', 'Criar mais métricas customizadas', 'Habilitar data events do CloudTrail', 'Duplicar os logs em outra Região'], e: 'Por padrão os logs não expiram. A retenção remove os dados antigos automaticamente.' },
{ d: 3, q: 'Uma equipe quer descobrir problemas de um fluxo de login antes que usuários reais reclamem, inclusive em períodos sem tráfego. O que usar?', o: ['*CloudWatch Synthetics canaries', 'AWS CloudTrail', 'VPC Flow Logs', 'AWS Artifact'], e: 'Os canaries executam o fluxo de forma programada e alertam sobre falhas e latência.' }
]});
