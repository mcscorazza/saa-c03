COURSE.add({
id: 'ops', icon: '📊', title: 'Monitoramento, IaC e operações', domains: [2, 1, 3],
summary: 'CloudWatch, CloudTrail, Config, CloudFormation e Systems Manager.',
lessons: [
{ title: 'CloudWatch, CloudTrail e Config', min: 25, body: `
| | CloudWatch | CloudTrail | Config |
| Foco | **Desempenho** e operação | **Auditoria** de API | **Configuração** e conformidade |
| Exemplo | CPU acima de 80% | Quem terminou a instância | O SG ficou aberto para o mundo? |
## CloudWatch
- Métricas EC2 a cada 5 minutos no monitoramento básico e a cada 1 minuto no **detailed**
- **Memória e uso de disco do SO não vêm por padrão**: instale o **CloudWatch agent**
- **Alarms** acionam SNS, Auto Scaling e ações em EC2 (como **recover**)
- **Logs**: retenção configurável, **metric filters**, **Logs Insights** para consulta e subscription filters para streaming
- **X-Ray**: tracing distribuído entre serviços
## CloudTrail
O Event history guarda 90 dias de eventos de gerenciamento. Para reter mais e registrar **data events** (ex.: leitura de objetos S3), crie uma **trail**.
## Config
Registra o histórico de configuração. **Rules** avaliam conformidade e podem acionar **remediação** com Systems Manager. **Aggregators** juntam várias contas.
`},
{ title: 'Infraestrutura como código e Systems Manager', min: 20, body: `
## CloudFormation
- Templates declarativos e **stacks**
- **Change sets** mostram o impacto antes de aplicar
- **StackSets** implantam em várias contas e regiões
- **Drift detection** encontra mudanças manuais
- {{DeletionPolicy}}: Retain ou Snapshot protege dados
- **CDK** gera CloudFormation a partir de linguagens de programação
- **Service Catalog** oferece produtos pré-aprovados para autosserviço
## Systems Manager
| Capacidade | Uso |
| Session Manager | Shell sem SSH aberto |
| Run Command | Executar comandos em frotas |
| Patch Manager | Aplicar patches em janelas |
| Parameter Store | Configurações |
| Automation | Runbooks |
## Outros
- **AWS Health Dashboard**: eventos da AWS que afetam sua conta
- **Trusted Advisor**: recomendações de custo, segurança, performance, resiliência e limites
- **Service Quotas**: ver e pedir aumento de limites
- **Amazon Managed Grafana** e **Managed Service for Prometheus**: observabilidade com ferramentas abertas
:::exam
**Replicar o mesmo ambiente em várias contas e regiões** = CloudFormation **StackSets**.
:::
`}
],
lab: { title: 'Observabilidade e IaC', steps: [
'Escreva um template CloudFormation com um bucket e um tópico SNS',
'Crie a stack, altere o template e revise o change set',
'Crie um alarme do CloudWatch que publique no tópico',
'Faça uma mudança manual e rode drift detection',
'Apague a stack']},
cards: [
['Métrica de memória do EC2 vem por padrão?', 'Não. É preciso o CloudWatch agent.'],
['Implantar stacks em várias contas', 'CloudFormation StackSets'],
['Prever mudanças antes de atualizar uma stack', 'Change sets'],
['Retenção do Event history do CloudTrail', '90 dias'],
['Tracing distribuído', 'AWS X-Ray'],
['Detectar e remediar configuração fora do padrão', 'AWS Config rules com remediação via SSM Automation'],
['Recomendações de custo, segurança e limites', 'AWS Trusted Advisor']
],
questions: [
{ d: 3, q: 'A equipe precisa criar alarmes com base no uso de memória das instâncias Linux. O que é necessário?', o: ['*Instalar o CloudWatch agent para publicar a métrica de memória', 'Apenas ativar o detailed monitoring', 'Ativar o CloudTrail', 'Usar o AWS Config'], e: 'O hipervisor não enxerga a memória usada dentro do SO.' },
{ d: 1, q: 'Um grupo de segurança foi alterado e a auditoria quer saber QUEM fez a mudança. Onde procurar?', o: ['*AWS CloudTrail', 'Métricas do CloudWatch', 'VPC Flow Logs', 'AWS Cost Explorer'], e: 'O CloudTrail registra a identidade, o horário e os parâmetros da chamada.' },
{ d: 1, q: 'Sempre que um Security Group liberar SSH para 0.0.0.0/0, a regra deve ser detectada e corrigida automaticamente. O que usar?', o: ['*AWS Config rule com remediação automática', 'Amazon Macie', 'AWS Budgets', 'AWS Artifact'], e: 'O Config avalia a configuração continuamente e aciona a remediação.' },
{ d: 2, q: 'A empresa precisa reproduzir a mesma infraestrutura em outra Região, de forma versionada e repetível. Qual é a abordagem recomendada?', o: ['*Definir a infraestrutura em templates CloudFormation', 'Documentar os cliques do console', 'Copiar apenas as AMIs', 'Criar VPC Peering'], e: 'IaC permite recriar o ambiente com consistência, essencial para DR.' },
{ d: 2, q: 'Uma atualização de stack não pode excluir acidentalmente um banco de dados e deve preservar os dados se o recurso for removido. O que configurar?', o: ['*DeletionPolicy e UpdateReplacePolicy com Snapshot ou Retain no recurso', 'Apenas drift detection', 'Uma tag chamada Importante', 'Um alarme do CloudWatch'], e: 'As políticas controlam o que acontece com o recurso em exclusão ou substituição.' },
{ d: 2, q: 'Uma instância deve ser recuperada automaticamente quando um status check de sistema falhar, mantendo ID e IPs privados. O que usar?', o: ['*Alarme do CloudWatch com ação de recover (ou a recuperação automática do EC2)', 'Um novo Elastic IP manual', 'AWS Budgets', 'S3 Event Notifications'], e: 'A recuperação move a instância para hardware saudável preservando a identidade, em tipos compatíveis.' },
{ d: 3, q: 'Requisições atravessam API Gateway, várias funções Lambda e DynamoDB. É preciso localizar onde está a latência. Qual serviço usar?', o: ['*AWS X-Ray', 'AWS CloudTrail', 'AWS Config', 'Amazon Inspector'], e: 'O X-Ray mostra o rastreamento ponta a ponta.' }
]});
