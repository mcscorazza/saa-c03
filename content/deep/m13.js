COURSE.deepen('cost', {
lessons: [
{ min: 25, body: `
## Aprofundando: o ciclo de FinOps
>> Dar visibilidade -> Alocar custos -> Otimizar uso -> Otimizar preço -> Governar
**Otimizar o uso vem antes do preço**: primeiro elimine o desperdício e ajuste tamanhos, depois assuma compromissos.
## Budgets em detalhe
- Tipos: **custo**, **uso**, utilização e cobertura de **RI** e **Savings Plans**
- Alertas sobre valor **real** ou **previsto**
- **Budget actions** podem aplicar uma política IAM ou SCP, ou parar instâncias EC2 e RDS selecionadas
- Os dados de custo são atualizados algumas vezes ao dia, então **não é um bloqueio instantâneo**
## Utilização x cobertura
| Métrica | Pergunta | Se está baixa |
| **Utilização** | Quanto do compromisso comprado estou usando? | Comprei demais ou mal |
| **Cobertura** | Quanto do meu uso elegível está coberto? | Há uso ainda a preço cheio |
Exemplo: compromisso de 10 unidades e uso de 20. Utilização de 100% e cobertura de 50%.
## Alocação
- Cost allocation tags **não são retroativas** por padrão ao serem ativadas
- **Cost Categories** agrupam custos por regras
- Usar **contas separadas** é a forma mais limpa de separar custos
- **Billing Conductor** apoia chargeback com taxas customizadas
## Compute Optimizer
Analisa métricas históricas e recomenda mudanças para EC2, ASG, EBS, Lambda, ECS em Fargate e outros. Para considerar **memória** em EC2, é preciso publicar essa métrica (CloudWatch agent). Sem isso, uma recomendação baseada só em CPU pode reduzir demais.
` },
{ min: 35, body: `
## Aprofundando por serviço
### Computação
| Situação | Ação |
| CPU média de 5% e memória folgada | Rightsizing |
| Carga fora do horário | Agendar parada |
| Tráfego variável | Auto Scaling |
| Execuções curtas e esporádicas | Lambda |
| Lambda com volume altíssimo e constante | Comparar com contêineres ou EC2 |
| Fargate tolerante a interrupção | Fargate Spot |
### Armazenamento
| Situação | Ação |
| Volumes gp2 | Migrar para gp3 após validar desempenho |
| io1 ou io2 com IOPS ociosos | Reduzir IOPS ou avaliar gp3 |
| Muitos snapshots | Data Lifecycle Manager e retenção |
| EFS com dados frios | Lifecycle para IA e Archive |
| S3 versionado crescendo | Expirar versões não correntes |
:::warn
Não é possível **reduzir** o tamanho de um volume EBS. Para diminuir, crie um volume menor e copie os dados.
:::
### Bancos de dados
- Reserved Instances ou planos de economia para base estável
- Aurora Serverless v2 para carga variável, observando a capacidade mínima
- DynamoDB **on-demand x provisioned**: provisionado com Auto Scaling costuma sair mais barato em carga estável
- Cache reduz a necessidade de réplicas grandes
- RDS parado volta a iniciar sozinho após **7 dias**
## Rede: onde estão as surpresas
| Item | Observação | Alternativa |
| NAT Gateway | Hora + GB processado | Gateway Endpoint, IPv6 ou revisão do tráfego |
| Interface Endpoint | Hora por AZ + GB | Avaliar volume antes de criar dezenas |
| IPv4 público | Cobrado por hora | Reduzir IPs públicos usando load balancer |
| Transit Gateway | Attachment por hora + GB | Peering para pares de alto volume |
| Tráfego entre AZs | Cobrado nos dois sentidos em muitos casos | Evitar idas e voltas desnecessárias |
| Saída para internet | Cobrada por GB | CloudFront e compressão |
## NAT x endpoint de interface: método
Com **preços fictícios**: endpoint a US$ 0,01 por hora por AZ e US$ 0,01 por GB, e NAT já existente processando a US$ 0,045 por GB. Em 2 AZs, o custo fixo mensal do endpoint é 2 x 730 x 0,01 = US$ 14,60. A economia por GB é 0,035. O endpoint compensa acima de cerca de **417 GB por mês**. Se o NAT puder ser **eliminado**, o custo por hora dele também entra na conta.
## Compromissos: estratégia
1. Analise 30 a 60 dias de uso já otimizado
2. Cubra a **base mínima estável**, não o pico
3. Compre em parcelas ao longo do tempo para escalonar vencimentos
4. Acompanhe utilização e cobertura
` }
],
extra: [{ title: 'Casos resolvidos: reduzindo uma fatura', min: 30, body: `
## Caso: auditoria de uma conta
Itens encontrados:
- 12 instâncias de desenvolvimento ligadas 24x7, usadas 50 h por semana
- 3 TB de volumes EBS desanexados
- 40 TB por mês de EC2 para S3 passando por NAT Gateway
- Logs sem retenção definida
- Bucket versionado com 80% do volume em versões antigas
- Produção estável sem nenhum compromisso
:::reveal Ver plano em ordem de prioridade
1. **Gateway Endpoint do S3**: elimina o processamento no NAT desse tráfego, com esforço mínimo
2. **Agendar o dev**: 50 de 168 horas são cerca de 30%, então a computação pode cair cerca de 70% (o EBS continua sendo cobrado)
3. **Volumes desanexados**: confirmar com os donos, criar snapshot se necessário e apagar
4. **Lifecycle** das versões antigas e retenção dos logs, após confirmar exigências de compliance
5. **Rightsizing** da produção com Compute Optimizer
6. **Savings Plans** sobre a base, **depois** dos ajustes anteriores
:::
## Como responder questões de custo
1. Liste os requisitos **obrigatórios**
2. Elimine o que os viola
3. Identifique o **componente dominante** do custo no enunciado: computação, armazenamento, requisição ou transferência
4. Escolha a opção que ataca esse componente
5. Em caso de empate, prefira a de **menor esforço operacional**
:::reveal Um bucket com poucos GB e bilhões de GETs por mês. Qual é o custo dominante?
**Requisições** (e possivelmente transferência). Mudar a classe de armazenamento quase não ajuda, e uma classe IA poderia piorar. Cache com **CloudFront** reduz os GETs na origem.
:::
` }],
cards: [
['Utilização x cobertura de Savings Plans', 'Utilização: quanto do compromisso é usado. Cobertura: quanto do uso elegível está coberto.'],
['O que vem primeiro: rightsizing ou compromisso?', 'Rightsizing'],
['É possível diminuir um volume EBS?', 'Não diretamente. Crie um menor e copie os dados.'],
['Quando o RDS parado volta a iniciar?', 'Após 7 dias'],
['Dado necessário para o Compute Optimizer considerar memória no EC2', 'Métrica de memória publicada, por exemplo pelo CloudWatch agent'],
['Muitos GETs em poucos dados no S3: o que ataca o custo?', 'Cache, como CloudFront']
],
questions: [
{ d: 4, q: 'Uma empresa comprometeu o equivalente a 10 unidades de computação e usa continuamente 20 unidades elegíveis, sendo as 10 comprometidas totalmente consumidas. Qual é a situação?', o: ['*Utilização de 100% e cobertura de 50%', 'Utilização de 50% e cobertura de 100%', 'Utilização e cobertura de 50%', 'Utilização e cobertura de 100%'], e: 'Todo o compromisso é usado, mas só metade do uso está coberta.' },
{ d: 4, q: 'Um site distribui poucos gigabytes de arquivos públicos no S3, mas recebe bilhões de downloads por mês. Qual mudança ataca melhor o custo dominante e a latência?', o: ['*Colocar CloudFront na frente com TTLs adequados', 'Mover os objetos para Standard-IA', 'Mover os objetos para Glacier Flexible Retrieval', 'Habilitar versionamento'], e: 'Requisições e transferência dominam. O cache reduz requisições ao S3, e a classe IA acrescentaria taxas de recuperação.' },
{ d: 4, q: 'A equipe quer reduzir um volume EBS gp3 de 2 TB que só usa 200 GB. Como fazer?', o: ['*Criar um volume menor, copiar os dados e substituir o original após validação', 'Alterar o tamanho para 300 GB com Elastic Volumes', 'Apagar snapshots para encolher o volume', 'Mudar o tipo para gp2, que reduz o tamanho automaticamente'], e: 'Elastic Volumes permite aumentar, não diminuir. É necessário migrar os dados.' },
{ d: 4, q: 'Uma carga contínua e muito previsível usa DynamoDB no modo on-demand há um ano. Qual ação provavelmente reduz o custo sem mudar a aplicação?', o: ['*Avaliar o modo provisioned com Auto Scaling e capacidade reservada para a base', 'Trocar Query por Scan', 'Adicionar Global Tables', 'Aumentar o tamanho dos itens'], e: 'Em carga estável e com boa utilização, o provisionado tende a custar menos. A decisão deve ser confirmada com os dados de uso.' },
{ d: 4, q: 'Um Compute Optimizer sugere reduzir instâncias com base em CPU baixa, mas a aplicação é intensiva em memória e essa métrica não é coletada. O que fazer antes de aplicar a recomendação?', o: ['*Publicar métricas de memória, aguardar histórico suficiente e reavaliar', 'Aplicar imediatamente a menor instância possível', 'Desativar o monitoramento de CPU', 'Comprar Reserved Instances para o tamanho atual'], e: 'Sem memória, a análise é incompleta. Comprar compromisso antes do rightsizing pode fixar o desperdício.' }
]});
