COURSE.add({
id: 'cost', icon: '💰', title: 'Otimização de custos', domains: [4],
summary: 'Ferramentas de custo, rightsizing, transferência de dados e armadilhas comuns.',
lessons: [
{ title: 'Ferramentas de gestão de custos', min: 20, body: `
| Ferramenta | Use para |
| **Cost Explorer** | Visualizar e prever gastos, recomendações de Savings Plans e RI |
| **Budgets** | **Alertas** e ações quando o custo ou uso passa (ou vai passar) do limite |
| **Cost and Usage Report / Data Exports** | Dados mais **detalhados**, no S3, para consultar com Athena |
| **Cost Anomaly Detection** | Detectar gastos fora do padrão |
| **Compute Optimizer** | **Rightsizing** de EC2, ASG, EBS, Lambda e outros com base em métricas |
| **Trusted Advisor** | Recursos ociosos ou subutilizados (verificações completas dependem do plano de suporte) |
| **S3 Storage Lens / Storage Class Analysis** | Entender uso e padrões de acesso no S3 |
- **Cost allocation tags** (precisam ser ativadas no billing) separam custos por time ou projeto
- **Pricing Calculator** estima antes de construir
`},
{ title: 'Onde o dinheiro vaza', min: 25, body: `
## Transferência de dados (regras gerais)
- **Entrada** da internet: em geral sem cobrança
- **Saída** para a internet: cobrada
- Entre **AZs**: normalmente cobrada
- Entre **Regiões**: cobrada
- Mesma AZ usando **IP privado**: geralmente sem custo
- De origens AWS para o **CloudFront**: sem cobrança
## Checklist de economia
1. Desligar ambientes de dev fora do horário (Instance Scheduler ou scheduled scaling)
2. Rightsizing antes de comprar compromisso
3. Savings Plans ou RI para a base estável e Spot para o tolerante a falhas
4. Graviton quando a aplicação suportar ARM
5. Lifecycle no S3 e abortar multipart incompletos
6. Apagar volumes EBS desanexados, snapshots antigos, IPs públicos ociosos e load balancers sem uso (endereços IPv4 públicos são cobrados)
7. Gateway Endpoints para S3 e DynamoDB em vez de NAT
8. CloudFront e cache para reduzir carga e transferência
:::exam
A frase **MOST cost-effective** significa: a opção mais barata **que ainda atende todos os requisitos**. Descarte primeiro o que viola requisito e só então compare preço.
:::
:::reveal Uma instância parada deixa de gerar qualquer custo?
Não. A computação para de ser cobrada, mas **volumes EBS**, snapshots e Elastic IPs continuam gerando custo.
:::
`}
],
lab: { title: 'Visibilidade de custos', steps: [
'Explore o Cost Explorer agrupando por serviço',
'Ative uma cost allocation tag',
'Configure o Cost Anomaly Detection',
'Procure volumes desanexados e IPs ociosos na conta']},
cards: [
['Alerta quando o gasto previsto passar do orçamento', 'AWS Budgets'],
['Dados de faturamento mais detalhados', 'Cost and Usage Report (Data Exports)'],
['Recomendação de rightsizing', 'AWS Compute Optimizer'],
['Dados entrando na AWS pela internet', 'Em geral sem cobrança'],
['O que continua cobrando com EC2 parada?', 'EBS, snapshots e IPs elásticos'],
['Separar custos por projeto', 'Cost allocation tags, ativadas no billing']
],
questions: [
{ d: 4, q: 'O time financeiro quer ser avisado quando o gasto mensal previsto ultrapassar um valor. O que usar?', o: ['*AWS Budgets com alerta de custo previsto', 'AWS CloudTrail', 'VPC Flow Logs', 'AWS Artifact'], e: 'O Budgets alerta sobre custos reais e previstos.' },
{ d: 4, q: 'Ambientes de desenvolvimento em EC2 e RDS são usados somente em horário comercial. Qual é a forma simples de reduzir custos?', o: ['*Agendar a parada fora do expediente e o início antes dele', 'Comprar Reserved Instances de 3 anos para uso 24x7', 'Migrar para Dedicated Hosts', 'Aumentar as instâncias'], e: 'Desligar o que não é usado elimina a maior parte das horas de computação. No RDS, a instância parada é reiniciada automaticamente após 7 dias.' },
{ d: 4, q: 'Antes de comprar Savings Plans, a empresa quer identificar instâncias superdimensionadas com base no uso real. Qual serviço usar?', o: ['*AWS Compute Optimizer', 'AWS Shield', 'Amazon Macie', 'AWS Certificate Manager'], e: 'O Compute Optimizer recomenda tamanhos a partir das métricas.' },
{ d: 4, q: 'Finanças precisa analisar com SQL o faturamento no maior nível de detalhe, por recurso e hora. Qual é a melhor solução?', o: ['*Exportar o Cost and Usage Report para o S3 e consultar com Athena', 'Usar apenas o total da fatura mensal', 'Consultar o CloudTrail', 'Usar métricas de CPU'], e: 'O CUR é a fonte mais granular de custos.' },
{ d: 4, q: 'Uma organização quer aproveitar descontos por volume e compartilhar benefícios de Savings Plans entre contas. O que usar?', o: ['*Faturamento consolidado do AWS Organizations', 'VPC Peering entre contas', 'IAM cross-account roles', 'AWS RAM para compartilhar faturas'], e: 'O faturamento consolidado agrega o uso e compartilha descontos, conforme as configurações de compartilhamento.' },
{ d: 4, q: 'Objetos no S3 são muito acessados nos primeiros 30 dias, raramente até 1 ano (mas precisam de acesso imediato) e depois podem ser excluídos. Qual é a solução mais econômica e adequada?', o: ['*Lifecycle: transição para Standard-IA após 30 dias e expiração após 365 dias', 'Manter tudo em S3 Standard', 'Mover para Deep Archive após 30 dias', 'Usar EBS gp3'], e: 'Standard-IA mantém acesso imediato com armazenamento mais barato. A viabilidade também depende do tamanho e do volume de leitura.' },
{ d: 4, q: 'Um serviço troca grandes volumes entre instâncias em AZs diferentes sem requisito de resiliência: é um processamento temporário e reexecutável. O que reduz o custo de transferência?', o: ['*Colocar as instâncias comunicantes na mesma AZ usando IP privado', 'Usar IPs públicos entre elas', 'Colocá-las em Regiões diferentes', 'Rotear o tráfego por um NAT Gateway'], e: 'Tráfego privado dentro da mesma AZ evita a cobrança entre AZs. Só vale quando a perda de resiliência é aceitável.' },
{ d: 4, q: 'A conta acumula armazenamento invisível de uploads multipart que falharam. Qual é a solução automática?', o: ['*Regra de lifecycle com AbortIncompleteMultipartUpload', 'Ativar MFA Delete', 'Ativar Transfer Acceleration', 'Configurar CRR'], e: 'A regra remove partes de uploads incompletos após o prazo definido.' }
]});
