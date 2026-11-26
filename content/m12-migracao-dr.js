COURSE.add({
id: 'dr', icon: '🚚', title: 'Migração e Disaster Recovery', domains: [2, 3, 4],
summary: 'DMS, DataSync, Transfer Family, Application Migration Service, AWS Backup e estratégias de DR.',
lessons: [
{ title: 'Estratégias e serviços de migração', min: 30, body: `
## Os 7 Rs
- **Retire** (desativar), **Retain** (manter), **Relocate** (mover em bloco, no nível da plataforma)
- **Rehost** (lift-and-shift), **Replatform** (pequenas otimizações, como ir para RDS)
- **Repurchase** (trocar por SaaS), **Refactor** (redesenhar, geralmente cloud-native)
| Serviço | Para quê |
| **Application Migration Service (MGN)** | Rehost de servidores com replicação contínua em nível de bloco |
| **DMS** | Migrar bancos com a origem em operação, com CDC (replicação contínua) |
| **SCT / DMS Schema Conversion** | Converter schema entre motores diferentes (ex.: Oracle para Aurora PostgreSQL) |
| **DataSync** | Transferir **arquivos e objetos** online (NFS, SMB, HDFS, S3, EFS, FSx) de forma agendada e verificada |
| **Transfer Family** | **SFTP, FTPS, FTP e AS2** gerenciados sobre S3 ou EFS |
| **Snow Family** | Transferência física quando a rede é inviável |
:::info Disponibilidade
A AWS restringiu o Snow Family para novos clientes (o Snowball Edge deixou de ser oferecido a eles no fim de 2025). Questões da prova ainda podem citá-lo para transferências offline.
:::
## Conta rápida de transferência
Em 1 Gbps sustentado, 100 TB levam cerca de **9 a 10 dias**. Se o prazo ou a banda não permitirem, a opção é transferência física.
:::exam
**Migrar banco com downtime mínimo** = DMS com CDC. **Motores diferentes** = converter o schema e depois usar DMS.
:::
`},
{ title: 'Disaster Recovery e AWS Backup', min: 30, widget: 'dr', body: `
- **RPO**: quanto de **dados** se pode perder (tempo entre o último ponto recuperável e o desastre)
- **RTO**: quanto **tempo** o serviço pode ficar fora
| Estratégia | Custo | RTO/RPO | O que fica ligado na região de DR |
| Backup & Restore | Menor | Horas | Nada, só os backups |
| Pilot Light | Baixo | Dezenas de minutos | Dados replicados e núcleo mínimo |
| Warm Standby | Médio | Minutos | Ambiente completo em escala reduzida |
| Multi-site ativo/ativo | Maior | Quase zero | Capacidade plena atendendo |
:::exam
Escolha **a estratégia mais barata que ainda cumpre** o RTO e o RPO do enunciado.
:::
## Ferramentas
- **AWS Backup**: backup central com planos, cópia **entre regiões e contas**, e **Vault Lock** (imutabilidade)
- **Elastic Disaster Recovery (DRS)**: replicação contínua de servidores para recuperação rápida e barata
- **Aurora Global Database**, **DynamoDB Global Tables** e **S3 CRR** replicam dados
- **Route 53** e **Global Accelerator** redirecionam o tráfego
:::warn
Replicação **não** substitui backup: exclusões e corrupções também são replicadas. Mantenha point-in-time recovery e backups isolados.
:::
`}
],
lab: { title: 'Backup centralizado', steps: [
'Crie um plano no AWS Backup com retenção curta e seleção por tag',
'Marque um volume EBS pequeno com a tag e faça um backup sob demanda',
'Restaure o recovery point em um novo volume',
'Apague volumes, recovery points e o plano']},
cards: [
['RPO x RTO', 'RPO: perda de dados tolerada. RTO: tempo de indisponibilidade tolerado.'],
['DR mais barata', 'Backup & Restore'],
['Pilot light x warm standby', 'Pilot light: núcleo mínimo, computação desligada. Warm standby: ambiente funcional reduzido sempre ligado.'],
['SFTP gerenciado gravando no S3', 'AWS Transfer Family'],
['Copiar NFS on-premises para EFS ou S3 pela rede', 'AWS DataSync'],
['Rehost de servidores', 'AWS Application Migration Service'],
['Migração de banco com origem ativa', 'AWS DMS com CDC'],
['Replicação substitui backup?', 'Não. Corrupção e exclusão também são replicadas.']
],
questions: [
{ d: 2, q: 'Uma aplicação interna tolera RTO de 24 horas e RPO de 12 horas. Qual estratégia de DR atende com o menor custo?', o: ['*Backup & Restore com backups copiados para outra Região', 'Multi-site ativo/ativo', 'Warm standby', 'Duas Regiões com capacidade plena'], e: 'Os requisitos são folgados. Backup & Restore cumpre com o menor custo.' },
{ d: 2, q: 'O requisito é RTO de minutos: a Região de DR deve ter uma cópia funcional em escala reduzida, que escala no desastre. Qual estratégia é essa?', o: ['*Warm standby', 'Pilot light', 'Backup & Restore', 'Multi-AZ'], e: 'Warm standby mantém um ambiente completo e funcional em tamanho menor.' },
{ d: 2, q: 'Uma empresa quer manter na Região de DR o banco replicado e os servidores de aplicação desligados ou não provisionados até o desastre. Qual estratégia é essa?', o: ['*Pilot light', 'Warm standby', 'Multi-site ativo/ativo', 'Blue/green'], e: 'No pilot light só o núcleo, principalmente os dados, fica ativo.' },
{ d: 3, q: 'É preciso migrar um banco Oracle on-premises para Aurora PostgreSQL com downtime mínimo. Quais ações são necessárias? (Escolha 2)', o: ['*Converter o schema com DMS Schema Conversion ou AWS SCT', '*Usar AWS DMS com carga inicial e replicação contínua (CDC)', 'Copiar os arquivos de dados para o S3 e anexar ao Aurora', 'Usar AWS DataSync para sincronizar o banco em execução', 'Criar uma read replica Oracle no Aurora'], e: 'Migração heterogênea exige converter o schema. O DMS com CDC mantém o destino atualizado até o corte.' },
{ d: 3, q: 'Uma empresa precisa transferir periodicamente dados de um NFS on-premises para o S3, com agendamento, criptografia em trânsito e verificação de integridade. O que usar?', o: ['*AWS DataSync', 'AWS DMS', 'AWS Transfer Family', 'Amazon Data Firehose'], e: 'DataSync foi feito para transferência gerenciada de arquivos e objetos.' },
{ d: 2, q: 'Parceiros enviam arquivos via SFTP. A empresa quer parar de manter o servidor, sem mudar o processo dos parceiros, armazenando no S3. O que usar?', o: ['*AWS Transfer Family', 'Presigned URLs, exigindo que os parceiros mudem o cliente', 'Storage Gateway Tape Gateway', 'Amazon MQ'], e: 'O Transfer Family fornece o endpoint SFTP gerenciado.' },
{ d: 4, q: 'Uma empresa precisa mover centenas de terabytes em poucas semanas, mas a conexão é de 100 Mbps e muito utilizada. Considerando um cliente elegível ao serviço, qual é a opção adequada?', o: ['*Dispositivos físicos da família AWS Snow', 'Upload pela internet com a CLI', 'Site-to-Site VPN', 'AWS DMS'], e: 'A 100 Mbps, 100 TB já levariam mais de 90 dias. A transferência física é viável.' },
{ d: 2, q: 'A empresa precisa de backups centralizados de vários serviços, copiados para outra conta e imutáveis contra exclusão. O que usar?', o: ['*AWS Backup com cópia entre contas e Vault Lock', 'Scripts manuais de snapshot na mesma conta', 'S3 Transfer Acceleration', 'RDS Multi-AZ apenas'], e: 'AWS Backup centraliza as políticas e o Vault Lock protege os recovery points.' },
{ d: 2, q: 'Um erro de aplicação apagou registros em uma tabela DynamoDB há 2 horas. Qual recurso permite recuperar o estado anterior?', o: ['*Point-in-time recovery, restaurando em uma nova tabela', 'Global Tables', 'DAX', 'Auto Scaling'], e: 'Global Tables replicariam a exclusão. O PITR restaura o estado em um instante anterior.' }
]});
