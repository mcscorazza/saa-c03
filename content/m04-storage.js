COURSE.add({
id: 'storage', icon: '🪣', title: 'Armazenamento: S3, EBS, EFS e FSx', domains: [1, 3, 4, 2],
summary: 'Classes do S3, segurança, replicação, volumes de bloco e sistemas de arquivos.',
lessons: [
{ title: 'S3: fundamentos e classes de armazenamento', min: 30, widget: 's3', body: `
Armazenamento de **objetos** com durabilidade projetada de **99,999999999% (11 noves)** e consistência **forte** de leitura após escrita.
- Upload multipart recomendado acima de 100 MB e obrigatório acima de 5 GB
- O tamanho máximo de objeto foi ampliado de 5 TB para 50 TB no fim de 2025. Materiais e questões antigas ainda citam 5 TB
| Classe | AZs | Duração mínima | Recuperação |
| Standard | 3+ | – | Imediata |
| Intelligent-Tiering | 3+ | – | Imediata (camadas de arquivo opcionais são assíncronas) |
| Express One Zone | 1 | – | Latência de um dígito de ms |
| Standard-IA | 3+ | 30 dias | Imediata, com taxa |
| One Zone-IA | 1 | 30 dias | Imediata, com taxa |
| Glacier Instant Retrieval | 3+ | 90 dias | Milissegundos |
| Glacier Flexible Retrieval | 3+ | 90 dias | Minutos a horas |
| Glacier Deep Archive | 3+ | 180 dias | Cerca de 12 h (bulk até 48 h) |
## Lifecycle
Regras fazem **transição** entre classes e **expiração** de objetos, versões antigas e uploads multipart incompletos.
:::exam
**Padrão de acesso desconhecido** = Intelligent-Tiering. **Padrão previsível** (ex.: frio após 30 dias) = regra de Lifecycle.
:::
`},
{ title: 'S3: segurança e proteção de dados', min: 30, body: `
## Controle de acesso
- **Block Public Access**: trava no nível de conta e de bucket
- **Bucket policy** e políticas IAM. ACLs ficam desativadas por padrão em buckets novos
- **Presigned URL**: acesso temporário a um objeto específico, para download ou upload
- **Access Points**: políticas separadas por aplicação em buckets compartilhados
## Criptografia em repouso
| Tipo | Chave gerenciada por | Quando |
| SSE-S3 | S3 | Padrão para novos objetos |
| SSE-KMS | KMS | Auditoria de uso da chave e controle por key policy. **S3 Bucket Keys** reduz chamadas e custo de KMS |
| DSSE-KMS | KMS | Duas camadas, requisitos regulatórios |
| SSE-C | Cliente envia a chave a cada requisição | O cliente guarda as chaves. Exige HTTPS |
| Client-side | Cliente | Cifra antes de enviar |
Em trânsito, force HTTPS negando requisições com {{aws:SecureTransport}} igual a false.
## Proteção contra exclusão e alteração
- **Versioning**: recupera sobrescritas e exclusões
- **MFA Delete**: exige MFA para apagar versões ou suspender o versionamento
- **Object Lock (WORM)**: modo **Governance** pode ser contornado com permissão especial. Modo **Compliance** não pode ser removido por ninguém, nem pelo root, até o fim da retenção. **Legal hold** não tem prazo
## Replicação
**CRR** (entre regiões) e **SRR** (mesma região) exigem versionamento nos dois buckets. Só objetos novos são replicados. Para os existentes, use **S3 Batch Replication**. Com requisito de prazo, use **Replication Time Control**.
:::exam
**Ninguém pode apagar por 7 anos** = Object Lock em modo **Compliance**.
:::
`},
{ title: 'S3: desempenho, eventos e hospedagem', min: 20, body: `
- Pelo menos **3.500 PUT/COPY/POST/DELETE** e **5.500 GET/HEAD** por segundo **por prefixo**. Distribuir em prefixos aumenta o total
- **Multipart upload**: paralelismo e retomada de partes
- **Byte-range fetch**: downloads paralelos ou leitura parcial
- **Transfer Acceleration**: uploads de longa distância passando pelas edge locations
- **Eventos**: notificam Lambda, SQS, SNS ou EventBridge
- **Site estático**: o endpoint de website só atende HTTP. Para HTTPS e cache, use **CloudFront com Origin Access Control (OAC)** e mantenha o bucket privado
>> Upload no S3 -> Evento -> SQS -> Lambda gera miniatura
:::tip
Para consultar com SQL os arquivos no S3, use o **Athena**. O S3 Select, citado em materiais antigos, não é mais oferecido a novos clientes.
:::
`},
{ title: 'EBS e Instance Store', min: 20, body: `
**EBS** é armazenamento de **bloco** em rede, preso a **uma AZ**.
| Tipo | Perfil | Uso |
| gp3 | SSD geral, IOPS e throughput configuráveis separadamente do tamanho (base de 3.000 IOPS) | Padrão para quase tudo |
| gp2 | SSD geral, IOPS proporcional ao tamanho | Legado |
| io2 Block Express | SSD de IOPS provisionado, alta durabilidade | Bancos críticos |
| st1 | HDD de throughput | Big data, logs, leitura sequencial |
| sc1 | HDD frio | Menor custo por GB em bloco |
- HDDs **não** podem ser volume de boot
- **Snapshots** são incrementais, ficam no S3 (gerenciado pela AWS) e podem ser copiados entre regiões. **Data Lifecycle Manager** automatiza
- Para mudar de AZ: snapshot e novo volume na AZ de destino
- Criptografar um volume existente: snapshot, cópia criptografada e novo volume
- **Multi-Attach** (io1 e io2): várias instâncias na mesma AZ, exige file system preparado para cluster
## Instance Store
Disco físico local, com IOPS altíssimo, porém **efêmero**: os dados se perdem ao parar, hibernar ou terminar a instância. Bom para cache e temporários.
`},
{ title: 'EFS, FSx e Storage Gateway', min: 20, body: `
| Necessidade | Serviço |
| NFS compartilhado entre muitas instâncias Linux, multi-AZ e elástico | **EFS** |
| SMB, Windows, integração com Active Directory | **FSx for Windows File Server** |
| HPC e ML com altíssimo throughput, integrado ao S3 | **FSx for Lustre** |
| NFS, SMB e iSCSI com recursos NetApp | **FSx for NetApp ONTAP** |
| ZFS gerenciado | **FSx for OpenZFS** |
No EFS, Lifecycle move arquivos para classes **Infrequent Access** e **Archive**. As classes **One Zone** são mais baratas.
## Storage Gateway (híbrido)
- **S3 File Gateway**: on-premises grava via NFS ou SMB e os arquivos viram objetos no S3, com cache local
- **Volume Gateway**: volumes iSCSI. **Cached** mantém o principal na AWS. **Stored** mantém o principal local, com backup na AWS
- **Tape Gateway**: substitui fitas físicas por fitas virtuais
:::exam
Palavras-chave: **POSIX/NFS compartilhado Linux** = EFS. **SMB/Windows** = FSx for Windows. **HPC** = Lustre. **Software de backup em fita** = Tape Gateway.
:::
`}
],
lab: { title: 'S3 com versionamento e lifecycle', steps: [
'Crie um bucket e confirme o Block Public Access ativado',
'Ative versionamento, envie duas versões de um arquivo, apague e restaure removendo o delete marker',
'Gere uma presigned URL pela CLI e teste a expiração',
'Crie uma regra de lifecycle para mover a Standard-IA em 30 dias e expirar versões antigas',
'Esvazie e apague o bucket (inclusive todas as versões)']},
cards: [
['Durabilidade do S3', '99,999999999% (11 noves)'],
['Duração mínima: Standard-IA, Glacier Instant e Deep Archive', '30, 90 e 180 dias'],
['Object Lock que nem o root remove', 'Modo Compliance'],
['Pré-requisito da replicação S3', 'Versionamento na origem e no destino'],
['Requisições por segundo por prefixo', '3.500 de escrita e 5.500 de leitura'],
['Um volume EBS pode ser anexado em outra AZ?', 'Não. Faça snapshot e crie o volume na outra AZ.'],
['Tipos EBS que não servem para boot', 'st1 e sc1'],
['Sistema de arquivos para Windows com AD', 'FSx for Windows File Server'],
['Sistema de arquivos para HPC integrado ao S3', 'FSx for Lustre'],
['Quando o Instance Store perde dados?', 'Ao parar, hibernar ou terminar a instância, ou se o disco falhar.'],
['HTTPS em site estático no S3', 'CloudFront na frente, com OAC e bucket privado.']
],
questions: [
{ d: 4, q: 'Uma empresa armazena arquivos cujo padrão de acesso é imprevisível. Quer reduzir custos sem taxa de recuperação e sem impacto no desempenho. Qual classe usar?', o: ['*S3 Intelligent-Tiering', 'S3 Glacier Flexible Retrieval', 'S3 One Zone-IA', 'S3 Standard-IA'], e: 'Intelligent-Tiering ajusta a camada pelo uso, sem taxas de recuperação.' },
{ d: 4, q: 'Registros regulatórios devem ser guardados por 7 anos, quase nunca são lidos e podem levar até 12 horas para recuperar. Qual é a classe mais econômica?', o: ['*S3 Glacier Deep Archive', 'S3 Glacier Instant Retrieval', 'S3 Standard-IA', 'S3 Intelligent-Tiering sem camadas de arquivo'], e: 'Deep Archive tem o menor custo e recuperação padrão em cerca de 12 h.' },
{ d: 1, q: 'Documentos financeiros não podem ser alterados nem excluídos por NINGUÉM, incluindo o root, durante 5 anos. O que configurar?', o: ['*S3 Object Lock em modo Compliance com retenção de 5 anos', 'S3 Object Lock em modo Governance', 'Somente versionamento', 'Uma bucket policy com Deny para s3:DeleteObject'], e: 'Somente o modo Compliance impede a remoção por qualquer identidade. Uma bucket policy pode ser alterada.' },
{ d: 1, q: 'A empresa precisa cifrar objetos com chave cujo uso seja auditável e cujo acesso possa ser controlado por key policy. Qual opção usar?', o: ['*SSE-KMS com uma customer managed key', 'SSE-S3', 'Somente HTTPS', 'S3 Versioning'], e: 'SSE-KMS registra o uso da chave no CloudTrail e permite controle fino pela key policy.' },
{ d: 1, q: 'Usuários autenticados de um site precisam baixar um relatório privado do S3 por um link válido por 10 minutos. Qual é a melhor solução?', o: ['*Gerar uma presigned URL no backend', 'Tornar o objeto público por 10 minutos', 'Criar um usuário IAM para cada visitante', 'Enviar as access keys ao navegador'], e: 'A presigned URL concede acesso temporário a um objeto específico.' },
{ d: 2, q: 'Uma regra de compliance exige cópia dos objetos em outra Região. O bucket já tem milhões de objetos. O que fazer? (Escolha 2)', o: ['*Ativar versionamento e configurar Cross-Region Replication', '*Usar S3 Batch Replication para os objetos existentes', 'Configurar Transfer Acceleration', 'Usar S3 One Zone-IA', 'Criar um snapshot EBS do bucket'], e: 'CRR replica objetos novos. Batch Replication cobre os que já existiam.' },
{ d: 3, q: 'Centenas de instâncias Linux em várias AZs precisam ler e gravar simultaneamente no mesmo sistema de arquivos POSIX, com capacidade elástica. Qual serviço usar?', o: ['*Amazon EFS', 'Um volume EBS gp3 compartilhado', 'Instance Store', 'FSx for Windows File Server'], e: 'O EFS é NFS gerenciado, multi-AZ e elástico.' },
{ d: 3, q: 'Um treinamento de ML precisa de um sistema de arquivos com throughput massivo para processar dados que estão no S3. O que usar?', o: ['*Amazon FSx for Lustre integrado ao bucket', 'Amazon EBS sc1', 'S3 Glacier Flexible Retrieval', 'AWS Storage Gateway Tape Gateway'], e: 'FSx for Lustre é um file system paralelo de alto desempenho com integração ao S3.' },
{ d: 3, q: 'Um banco de dados em EC2 exige IOPS muito altos, consistentes e alta durabilidade do volume. Qual tipo EBS escolher?', o: ['*io2 Block Express', 'st1', 'sc1', 'gp2 pequeno'], e: 'io2 Block Express é a opção para cargas críticas intensivas em IOPS.' },
{ d: 4, q: 'Um volume gp2 foi superdimensionado apenas para obter mais IOPS. Qual mudança tende a reduzir o custo mantendo o desempenho?', o: ['*Migrar para gp3 e provisionar IOPS e throughput independentemente da capacidade', 'Migrar para sc1', 'Migrar para io2 com o mesmo tamanho', 'Trocar por Instance Store'], e: 'No gp3 o desempenho é desacoplado do tamanho e o preço por GB é menor que no gp2.' },
{ d: 2, q: 'Uma aplicação on-premises grava arquivos via SMB. A empresa quer armazená-los como objetos no S3, mantendo cache local para os recentes. O que usar?', o: ['*S3 File Gateway', 'Volume Gateway em modo stored', 'Tape Gateway', 'AWS Direct Connect apenas'], e: 'O S3 File Gateway expõe NFS ou SMB e persiste como objetos no S3.' },
{ d: 3, q: 'Usuários no mundo todo enviam arquivos grandes para um bucket em uma única Região e os uploads são lentos. O que melhora o desempenho? (Escolha 2)', o: ['*S3 Transfer Acceleration', '*Multipart upload', 'S3 Object Lock', 'Mudar para S3 Standard-IA', 'Ativar MFA Delete'], e: 'Transfer Acceleration usa a rede da AWS a partir da borda, e o multipart paraleliza o envio.' }
]});
