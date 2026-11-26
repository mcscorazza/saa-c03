COURSE.deepen('dr', {
lessons: [
{ min: 35, body: `
## Aprofundando: fases de uma migração
>> Assess (inventário e business case) -> Mobilize (landing zone, plano, ondas) -> Migrate and modernize
| Ferramenta | Papel |
| Application Discovery Service | Coleta inventário e dependências on-premises |
| Migration Hub | Acompanha o andamento |
| Migration Evaluator | Apoia o business case |
A oferta dessas ferramentas de planejamento tem mudado, com algumas fechadas a novos clientes. Confira o ciclo de vida atual.
## Application Migration Service
1. Instala-se o agente nos servidores de origem
2. Os discos são **replicados continuamente** em blocos para uma área de staging de baixo custo
3. Fazem-se **testes** sem interromper a origem
4. No **cutover**, as instâncias são lançadas já convertidas
## DMS em detalhe
>> Source endpoint -> Instância ou capacidade de replicação -> Target endpoint
| Tipo de tarefa | Quando |
| Full load | Há janela de parada |
| Full load + CDC | Migrar com a origem ativa |
| CDC apenas | Sincronizar após carga feita por outro meio |
- Opção **Multi-AZ** para a replicação, e há DMS Serverless
- O DMS migra **dados**. Objetos como procedures, triggers e índices secundários exigem atenção separada
- Funciona também com destinos como S3, Kinesis e DynamoDB
- A origem permanece operando durante a migração
### Cutover seguro
1. Carga completa e CDC até o lag chegar perto de zero
2. Validar os dados
3. Parar as escritas na origem
4. Aguardar o CDC aplicar o restante
5. Apontar a aplicação para o destino
6. Manter um plano de retorno
## DataSync, Storage Gateway ou Transfer Family?
| Preciso... | Serviço |
| **Mover** ou sincronizar dados, uma vez ou agendado | DataSync |
| Continuar usando **on-premises** com armazenamento na AWS | Storage Gateway |
| Receber arquivos via **SFTP, FTPS, FTP ou AS2** | Transfer Family |
DataSync usa um **agente** para origens on-premises, verifica integridade, preserva metadados, permite **limitar banda** e funciona pela internet, VPN, Direct Connect ou VPC endpoints.
## Cálculo de transferência
~~~
tempo (s) = volume em bits / (banda em bits por segundo x utilização)

50 TB = 50 x 8 x 10^12 = 4 x 10^14 bits
500 Mbps a 80% = 4 x 10^8 bps
tempo = 10^6 s, cerca de 11,6 dias
~~~
Se o prazo for de 5 dias, a rede não serve. A prova costuma esperar que você faça essa estimativa.
` },
{ min: 35, body: `
## Aprofundando: medindo RPO e RTO
>> Último backup (00:00) -> Desastre (05:30) -> Serviço restaurado (08:30)
Nesse exemplo, perdem-se **5h30** de dados (RPO obtido) e o serviço fica **3h** fora (RTO obtido). Se o objetivo for RPO de 1 hora, backups diários não atendem, ainda que a restauração seja rápida.
O RTO inclui **tudo**: detectar, decidir, provisionar, restaurar, validar e redirecionar.
## Disponibilidade x recuperação de desastres
- **HA** lida com falhas esperadas dentro de uma Região, automaticamente
- **DR** lida com eventos de grande porte, incluindo **corrupção lógica** e comprometimento de conta
- **Backup** protege a história dos dados, e a **replicação** protege o estado atual
## Data plane x control plane
No failover, prefira mecanismos do **data plane** (que continuam funcionando sob estresse), como health checks já configurados, em vez de depender de criar ou alterar recursos. Capacidade pré-provisionada reduz o risco de não haver recursos na hora. O **Application Recovery Controller** oferece routing controls para comandar o failover.
## Como replicar cada camada
| Camada | Mecanismo |
| AMIs e snapshots | Cópia entre Regiões (automatizável com DLM ou AWS Backup) |
| Infraestrutura | CloudFormation ou CDK |
| Objetos | S3 Replication |
| Relacional | Read replica cross-Region ou Aurora Global Database |
| DynamoDB | Global Tables |
| Arquivos | EFS Replication |
| Imagens de contêiner | Replicação do ECR |
| Segredos e chaves | Réplica de segredos e multi-Region keys |
:::warn Itens esquecidos
Quotas de serviço na Região de DR, certificados ACM regionais, chaves KMS, segredos, registros DNS e dependências externas. Um plano **não testado** não é confiável.
:::
## AWS Backup
- **Backup plan**: frequência, retenção, transição para armazenamento frio e cópia
- **Atribuição por tags** ou ARNs
- **Vault** com access policy própria
- **Vault Lock em modo compliance**: após o período de carência, nem o root altera ou remove a proteção
- **Logically air-gapped vault** adiciona isolamento
- **Restore testing** automatiza a validação das restaurações
- Em organizações, **backup policies** aplicam planos a várias contas
## Elastic Disaster Recovery
Replica continuamente em nível de bloco para uma staging area econômica e lança instâncias no desastre, com RPO tipicamente de **segundos** e RTO de **minutos**. Suporta **failback**. Difere do MGN pelo objetivo: **DR contínuo**, e não migração única.
` }
],
extra: [{ title: 'Casos resolvidos: migração e DR', min: 35, body: `
## Caso 1: escolha a estratégia
| Sistema | RPO | RTO |
| A: relatórios internos | 24 h | 48 h |
| B: ERP | 15 min | 1 h |
| C: pagamentos | Segundos | Menos de 1 min |
:::reveal Ver resolução
**A**: Backup & Restore. **B**: pilot light ou warm standby, conforme o tempo medido para ativar a computação. Para 1 hora, um pilot light bem automatizado pode bastar, o que economiza. **C**: multi-site ativo/ativo ou warm standby com failover automatizado, cuidando da consistência de dados entre Regiões. Cada sistema recebe a estratégia proporcional: aplicar a de C em todos seria desperdício.
:::
## Caso 2: migração de 80 TB
Um servidor de arquivos NFS de 80 TB, link dedicado de 1 Gbps com 60% disponível para a migração, prazo de 3 semanas.
:::reveal Ver resolução
80 TB = 6,4 x 10^14 bits. A 600 Mbps são cerca de 1,07 x 10^6 s, **12,3 dias**. Cabe no prazo: **DataSync** com limite de banda e sincronizações incrementais até o cutover. Não há necessidade de transferência física.
:::
## Caso 3: ransomware
Os dados de produção foram cifrados por um atacante com credenciais administrativas. Havia replicação entre Regiões.
:::reveal Ver resolução
A replicação provavelmente **copiou o dado corrompido**. A recuperação depende de **versões anteriores ou backups imutáveis** em conta isolada: AWS Backup com Vault Lock ou vault logicamente isolado, e S3 com Object Lock. Também é preciso eliminar o acesso do invasor antes de restaurar.
:::
` }],
cards: [
['Fórmula do tempo de transferência', 'Volume em bits dividido pela banda efetiva em bits por segundo.'],
['O RTO inclui o tempo de detecção e decisão?', 'Sim. É o tempo total até o serviço voltar.'],
['MGN x Elastic Disaster Recovery', 'MGN: migração. DRS: recuperação de desastres contínua, com failback.'],
['DMS migra automaticamente todas as procedures e triggers?', 'Não. Trate schema e objetos de código separadamente.'],
['DataSync x Storage Gateway', 'DataSync move dados. Storage Gateway dá acesso híbrido contínuo.'],
['Último backup 00:00, desastre 05:30. Perda de dados?', '5 horas e 30 minutos']
],
questions: [
{ d: 3, q: 'Uma empresa precisa transferir 50 TB (decimais) por um link de 500 Mbps usando em média 80% da banda. Qual é a duração aproximada?', o: ['*Cerca de 12 dias', 'Cerca de 1 dia', 'Cerca de 3 dias', 'Cerca de 60 dias'], e: '4 x 10^14 bits divididos por 4 x 10^8 bps resultam em 10^6 segundos, cerca de 11,6 dias.' },
{ d: 2, q: 'Um sistema faz backup diário à meia-noite. A empresa passa a exigir RPO de 1 hora, e o tempo de restauração já atende ao RTO. O que precisa mudar?', o: ['*Aumentar a proteção dos dados, com backups ao menos de hora em hora ou recuperação point-in-time', 'Apenas usar instâncias maiores para restaurar', 'Adicionar CloudFront', 'Reduzir o TTL do DNS'], e: 'RPO depende da distância entre pontos recuperáveis. Acelerar a restauração só afeta o RTO.' },
{ d: 2, q: 'A empresa quer DR para servidores on-premises e em EC2 com RPO de segundos e RTO de minutos, pagando por uma infraestrutura de preparação econômica em vez de uma cópia completa sempre ligada. Qual serviço atende?', o: ['*AWS Elastic Disaster Recovery', 'AWS DataSync agendado diariamente', 'Snapshots manuais semanais', 'AWS Transfer Family'], e: 'O DRS replica continuamente em blocos para uma staging area de baixo custo e lança os servidores quando necessário.' },
{ d: 2, q: 'Em uma migração de banco com AWS DMS (full load e CDC), qual sequência de cutover reduz o risco de perda de dados?', o: ['*Aguardar o lag baixar, validar, interromper as escritas na origem, aplicar as mudanças restantes e então redirecionar a aplicação', 'Redirecionar a aplicação antes do fim da carga completa', 'Apagar a origem assim que o CDC iniciar', 'Manter escritas independentes nos dois bancos sem sincronização reversa'], e: 'Parar as escritas e drenar o CDC garante que o destino tenha todos os dados antes da troca.' },
{ d: 1, q: 'Após um incidente em que um administrador comprometido apagou backups, a empresa quer que os recovery points não possam ser excluídos antes do prazo, nem pelo root. O que usar?', o: ['*AWS Backup Vault Lock em modo compliance', 'Vault Lock em modo governance apenas', 'Replicação assíncrona de volumes', 'Tags de proteção'], e: 'O modo compliance torna a trava imutável após o período de carência. O modo governance pode ser alterado por quem tem permissão.' },
{ d: 2, q: 'Durante um teste de DR, o CloudFormation falha na Região secundária porque não consegue lançar a quantidade de instâncias necessária. Qual lição de planejamento se aplica? (Escolha 2)', o: ['*Verificar e ajustar antecipadamente as service quotas na Região de DR', '*Avaliar capacidade pré-provisionada ou reservada conforme o RTO', 'Remover os testes de DR', 'Usar somente uma AZ', 'Aumentar o TTL dos registros DNS'], e: 'Quotas e capacidade precisam estar prontas antes do desastre, e os testes servem para descobrir isso.' }
]});
