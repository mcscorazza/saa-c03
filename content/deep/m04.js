COURSE.deepen('storage', {
lessons: [
{ min: 30, body: `
## Aprofundando: modelo de dados
Um bucket guarda objetos identificados por uma **chave**. Não há diretórios reais: {{relatorios/2026/jan.csv}} é uma chave inteira, e o console simula pastas usando o prefixo. Consequências:
- "Renomear uma pasta" significa **copiar e apagar** cada objeto
- Um objeto é substituído por inteiro: não se edita um trecho no lugar (o S3 não é um disco)
- Cada objeto tem metadados e até 10 tags, úteis em lifecycle e políticas
## O custo do S3 tem várias partes
1. Armazenamento por GB-mês
2. **Requisições** (PUT, GET, LIST, transições)
3. **Recuperação** por GB nas classes IA e Glacier
4. Transferência de dados
5. Recursos opcionais (replicação, monitoramento do Intelligent-Tiering)
### Cobranças mínimas
| Classe | Duração mínima | Tamanho mínimo cobrável ou sobrecarga |
| Standard-IA e One Zone-IA | 30 dias | 128 KB por objeto |
| Glacier Instant Retrieval | 90 dias | 128 KB por objeto |
| Glacier Flexible Retrieval | 90 dias | 40 KB de metadados adicionais por objeto |
| Deep Archive | 180 dias | 40 KB de metadados adicionais por objeto |
:::warn Milhões de arquivos minúsculos
Mover objetos de poucos KB para IA ou Glacier pode **aumentar** o custo, por causa das mínimas, da sobrecarga e da cobrança por transição. Uma saída é **agregá-los** em arquivos maiores antes de arquivar. Por padrão, o Lifecycle não faz transição de objetos menores que 128 KB.
:::
## Intelligent-Tiering por dentro
- Começa na camada de acesso frequente
- Após **30 dias** sem acesso vai para acesso infrequente, e após **90 dias** para a camada de arquivo com acesso instantâneo
- As camadas **Archive Access** e **Deep Archive Access** são opcionais e exigem restauração
- Um acesso traz o objeto de volta à camada frequente
- Objetos menores que 128 KB não são monitorados e permanecem na camada frequente
## Restaurando do Glacier
Objetos em Flexible Retrieval e Deep Archive precisam de uma **restauração**, que cria uma cópia temporária por um número de dias. Para Flexible Retrieval, a recuperação expedited depende da demanda. Quem precisa de garantia pode comprar **provisioned capacity**. Deep Archive **não tem** opção expedited.
## Exemplo de lifecycle
~~~
{
  "Rules": [{
    "ID": "ciclo-de-logs",
    "Status": "Enabled",
    "Filter": { "Prefix": "logs/" },
    "Transitions": [
      { "Days": 30, "StorageClass": "STANDARD_IA" },
      { "Days": 90, "StorageClass": "GLACIER" }
    ],
    "Expiration": { "Days": 2555 },
    "NoncurrentVersionExpiration": { "NoncurrentDays": 30 },
    "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
  }]
}
~~~
Na API, {{GLACIER}} corresponde à Flexible Retrieval. Para ir de Standard para Standard-IA via lifecycle, o objeto precisa ter pelo menos 30 dias. As transições só vão "para baixo": para voltar a uma classe mais quente, copie o objeto.
` },
{ min: 35, body: `
## Aprofundando: versionamento
- Estados: não versionado, habilitado ou **suspenso**. Depois de habilitado, não volta a "não versionado"
- Um DELETE sem ID de versão cria um **delete marker**. O objeto parece sumir, mas as versões continuam existindo **e sendo cobradas**
- Apagar **uma versão específica** é permanente
- Para limpar: lifecycle com expiração de versões não correntes e de delete markers órfãos
## Object Lock em detalhe
| Mecanismo | Duração | Quem pode remover |
| Retenção Governance | Até uma data | Quem tem s3:BypassGovernanceRetention e declara o bypass |
| Retenção Compliance | Até uma data | **Ninguém**. Só é possível estender |
| Legal hold | Indefinida | Quem tem s3:PutObjectLegalHold |
O Object Lock protege **versões** de objetos. Um delete simples ainda pode criar um delete marker, mas a versão protegida permanece. Exige versionamento.
## Bucket policies que você precisa reconhecer
### Exigir TLS
~~~
{
  "Effect": "Deny", "Principal": "*", "Action": "s3:*",
  "Resource": ["arn:aws:s3:::meu-bucket", "arn:aws:s3:::meu-bucket/*"],
  "Condition": { "Bool": { "aws:SecureTransport": "false" } }
}
~~~
### Permitir somente uma distribuição CloudFront (OAC)
~~~
{
  "Effect": "Allow",
  "Principal": { "Service": "cloudfront.amazonaws.com" },
  "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::meu-bucket/*",
  "Condition": { "StringEquals": {
    "AWS:SourceArn": "arn:aws:cloudfront::111122223333:distribution/E123ABC" } }
}
~~~
## Object Ownership
Com a opção **Bucket owner enforced** (padrão em buckets novos), as ACLs são desativadas e o dono do bucket é dono de todos os objetos, inclusive os enviados por outras contas. Isso resolve o problema clássico em que a conta dona do bucket não conseguia ler objetos gravados por terceiros.
## Presigned URLs
A URL carrega a assinatura de **quem a gerou** e não pode exceder as permissões dessa identidade. Com SigV4, o máximo é de 7 dias, mas, se for assinada com credenciais temporárias, deixa de funcionar quando elas expiram.
## SSE-KMS em escala
Cada operação pode chamar o KMS, o que gera **custo** e pode atingir a **quota de requisições** (erros de throttling). O **S3 Bucket Key** usa uma chave intermediária no nível do bucket e reduz muito essas chamadas.
:::exam
Upload e download com SSE-KMS exigem permissões no **S3 e na chave**. Sintoma típico: o usuário tem s3:GetObject e recebe Access Denied porque falta **kms:Decrypt**.
:::
## Replicação: o que saber
- Precisa de uma **IAM role** que o S3 assume
- Não é encadeada: se A replica para B e B para C, os objetos de A não chegam a C por isso
- A réplica pode usar outra classe e outra conta, podendo transferir a propriedade
- A exclusão de uma versão específica **não é replicada**, o que protege contra exclusão maliciosa. A replicação de delete markers é configurável
- Objetos cifrados com SSE-KMS exigem configuração explícita e permissões nas chaves
- Replicação **bidirecional** e **Multi-Region Access Points** permitem um endpoint global com failover
` },
{ min: 20, body: `
## Aprofundando: calculando o multipart
- Entre 1 e 10.000 partes
- Cada parte, exceto a última, tem no mínimo 5 MiB
- Se uma parte falha, só ela é reenviada
- Partes de uploads não concluídos **ocupam espaço e geram cobrança** até serem abortadas
## Escalando requisições
Os limites de 3.500 e 5.500 valem **por prefixo particionado**, sem limite de quantidade de prefixos. Com 4 prefixos bem distribuídos é possível chegar a cerca de 22.000 GETs por segundo. O S3 escala gradualmente, e um salto brusco pode causar respostas **503 Slow Down**: use **retentativas com backoff exponencial**.
## Processamento por eventos
| Destino | Quando |
| SQS | Absorver rajadas e controlar o consumo |
| SNS | Fan-out simples |
| Lambda | Processamento direto |
| EventBridge | Filtros avançados por metadados, vários destinos e archive |
:::warn Loop recursivo
Uma Lambda acionada por uploads que **grava no mesmo bucket e prefixo** aciona a si mesma indefinidamente. Grave em outro bucket ou use filtros de prefixo e sufixo.
:::
## CORS
Se a página em um domínio faz requisições JavaScript a um bucket em outro, o bucket precisa de uma **configuração CORS** permitindo a origem. CORS é um controle do navegador, **não substitui** permissões.
## S3 Batch Operations
Executa uma ação em **bilhões de objetos** a partir de um manifesto (por exemplo, gerado pelo **S3 Inventory**): copiar, alterar tags, restaurar do Glacier, invocar Lambda ou recriptografar.
` },
{ min: 25, body: `
## Aprofundando: IOPS, throughput e latência
- **IOPS**: operações por segundo. Importa em acesso aleatório e pequeno (bancos)
- **Throughput**: MB por segundo. Importa em leitura sequencial e grande (logs, ETL)
- Relação aproximada: throughput = IOPS x tamanho da operação. 3.000 IOPS x 16 KiB dá cerca de 47 MiB/s
| Tipo | Capacidade | IOPS máximos | Throughput máximo |
| gp3 | 1 GiB a 64 TiB | 80.000 | 2.000 MiB/s |
| gp2 | 1 GiB a 16 TiB | 16.000 (3 IOPS por GiB) | 250 MiB/s |
| io2 Block Express | 4 GiB a 64 TiB | 256.000 | 4.000 MiB/s |
| st1 | 125 GiB a 16 TiB | 500 | 500 MiB/s |
| sc1 | 125 GiB a 16 TiB | 250 | 250 MiB/s |
:::info Limites ampliados
Em setembro de 2025 o gp3 passou de 16 TiB, 16.000 IOPS e 1.000 MiB/s para os valores da tabela. Questões antigas podem usar os limites anteriores, por exemplo indicando io2 para quem precisa de mais de 16.000 IOPS. Atingir o máximo também depende do tipo de instância.
:::
### Exemplo gp2
Um gp2 de 200 GiB tem 600 IOPS de base (com burst até 3.000). Para sustentar 6.000 IOPS no gp2 seriam necessários 2.000 GiB. No gp3, basta provisionar 6.000 IOPS no volume de 200 GiB.
## Snapshots
- Incrementais: apenas blocos alterados são gravados, mas **cada snapshot permite restaurar o volume completo**
- Apagar um snapshot antigo não quebra os posteriores
- Um volume restaurado carrega os blocos sob demanda, com latência no primeiro acesso. **Fast Snapshot Restore** elimina esse efeito, com custo
- **Snapshot Archive** é mais barato para retenção longa, com restauração demorada
- **Recycle Bin** protege contra exclusão acidental
- Para consistência em vários volumes (RAID), use snapshots **multi-volume** e, idealmente, consistentes com a aplicação
## RAID
**RAID 0** soma desempenho e **aumenta o risco**: a perda de um volume compromete o conjunto. O RAID 1 duplica dados, mas dois volumes na mesma AZ não substituem uma réplica em outra AZ.
` },
{ min: 25, body: `
## Aprofundando: EFS
- Cria **mount targets** por AZ, protegidos por Security Group que libera **NFS, porta 2049**
- Pode ser montado de on-premises via Direct Connect ou VPN
- **Access points** impõem usuário POSIX e diretório raiz por aplicação, muito usados com Lambda e contêineres
| Throughput | Quando |
| Elastic | Cargas variáveis, escala automaticamente. Recomendado na maioria dos casos |
| Provisioned | Necessidade conhecida de throughput acima do que o tamanho daria |
| Bursting | Throughput proporcional ao volume armazenado |
O modo de desempenho **General Purpose** tem a menor latência. O **Max I/O** é uma opção mais antiga para paralelismo muito alto, com mais latência.
## FSx for Lustre: dois tipos de implantação
| Scratch | Persistent |
| Processamento temporário, sem replicação dos dados | Cargas mais longas, dados replicados na AZ |
| Menor custo | Substitui servidores de arquivos com falha |
A integração com S3 carrega os dados sob demanda e pode exportar os resultados de volta.
## FSx for Windows e ONTAP
- Windows: implantação **Multi-AZ**, integração com AD, suporte a DFS, cotas e shadow copies
- ONTAP: **multiprotocolo** (útil quando clientes Linux e Windows acessam os mesmos dados), snapshots, clones, tiering e SnapMirror para migrar NetApp existente
## Comparação final
| | EBS | EFS | S3 |
| Tipo | Bloco | Arquivo | Objeto |
| Acesso | Em geral uma instância | Milhares de clientes | API HTTP |
| Escopo | AZ | Regional (ou One Zone) | Regional (ou uma AZ em classes específicas) |
| Capacidade | Provisionada | Elástica | Elástica |
| Típico | SO e banco de dados | Conteúdo compartilhado | Data lake, backup, mídia |
` }
],
extra: [{ title: 'Casos resolvidos: armazenamento', min: 30, body: `
## Caso 1: a fatura que não caiu
Um lifecycle moveu 500 milhões de objetos de 8 KB para Glacier Flexible Retrieval e o custo **subiu**.
:::reveal Ver resolução
Cada objeto arquivado soma **40 KB de metadados** (parte cobrada como Glacier e parte como Standard), muito mais que os 8 KB originais, além das **requisições de transição** (500 milhões). A solução é agregar os arquivos (por hora ou dia) antes de arquivar, ou usar filtros de tamanho no lifecycle. Calcule o ponto de retorno antes de transicionar.
:::
## Caso 2: proteção contra credencial comprometida
Backups em S3 precisam resistir mesmo que um administrador seja comprometido.
:::reveal Ver resolução
Camadas: **versionamento**, **Object Lock em Compliance** com retenção definida, **replicação para outra conta** com propriedade transferida ao destino, e acesso muito restrito a essa conta. MFA Delete ajuda, mas não oferece a imutabilidade do modo Compliance. Cuidado: Compliance também impede **você** de apagar antes do prazo e de parar de pagar por aqueles dados.
:::
## Caso 3: upload direto do navegador
Usuários enviam vídeos de 4 GB. Hoje o arquivo passa pelo servidor web, que sofre.
:::reveal Ver resolução
O backend autentica o usuário e gera **presigned URLs de multipart**, e o navegador envia as partes direto ao S3. Configurar **CORS**, limitar a chave ao prefixo do usuário, abortar uploads incompletos via lifecycle e processar o resultado por **evento**. Com usuários distantes, avaliar Transfer Acceleration.
:::
## Caso 4: qual armazenamento?
Um CMS em várias instâncias Linux precisa do **mesmo diretório de uploads**, sem alterar o código que usa operações de arquivo.
:::reveal Ver resolução
**EFS**. O S3 exigiria mudar o código para a API (ou adotar uma camada de montagem com semântica diferente). EBS não é compartilhado entre AZs. Se fosse Windows com SMB, a resposta seria FSx for Windows.
:::
` }],
cards: [
['Tamanho mínimo cobrável em Standard-IA', '128 KB'],
['Deep Archive tem recuperação expedited?', 'Não'],
['Limite de partes no multipart', '10.000 partes, mínimo de 5 MiB cada (exceto a última)'],
['O que um DELETE simples faz em bucket versionado?', 'Cria um delete marker. As versões permanecem e são cobradas.'],
['Erro ao ler objeto SSE-KMS tendo s3:GetObject', 'Falta kms:Decrypt (IAM e/ou key policy).'],
['Limites atuais do gp3', '64 TiB, 80.000 IOPS e 2.000 MiB/s (antes: 16 TiB, 16.000 e 1.000)'],
['Porta liberada no SG do mount target do EFS', '2049 (NFS)'],
['Resposta 503 Slow Down no S3', 'Usar backoff exponencial e distribuir a carga entre prefixos.'],
['A replicação S3 é encadeada (A para B para C)?', 'Não']
],
questions: [
{ d: 4, q: 'Uma aplicação gera bilhões de objetos de 5 KB por ano, que devem ser retidos por anos e raramente lidos em lote. A empresa quer o arquivamento mais econômico. O que fazer primeiro?', o: ['*Agregar os objetos em arquivos maiores e então arquivar os agregados no Glacier', 'Mover cada objeto imediatamente para Deep Archive', 'Mover cada objeto para Standard-IA após 30 dias', 'Habilitar versionamento para compactar os objetos'], e: 'Sobrecarga por objeto e custo de requisições dominam em objetos minúsculos. A agregação reduz ambos.' },
{ d: 1, q: 'Um usuário tem permissão IAM s3:GetObject em um bucket, mas recebe Access Denied ao baixar objetos cifrados com uma customer managed key da mesma conta. A bucket policy não nega o acesso. Qual é a causa mais provável?', o: ['*Falta permissão kms:Decrypt na chave', 'O bucket precisa ser público', 'É necessário ativar Transfer Acceleration', 'Falta s3:PutObject'], e: 'Ler objetos SSE-KMS exige permissão no S3 e permissão para usar a chave.' },
{ d: 1, q: 'Um bucket versionado precisa resistir a um administrador que tente apagar permanentemente versões de relatórios antes de 3 anos. Um prazo adicional pode ser aplicado a documentos sob litígio, sem data conhecida de término. Quais recursos usar? (Escolha 2)', o: ['*Object Lock em modo Compliance com retenção de 3 anos', '*Legal hold nas versões sob litígio', 'Object Lock em modo Governance para todos', 'Apenas delete markers', 'Lifecycle com expiração em 3 anos'], e: 'Compliance garante a retenção com prazo. O legal hold cobre o período indeterminado. Lifecycle sozinho não protege contra exclusão.' },
{ d: 3, q: 'Uma função Lambda é acionada por cada upload em um bucket, redimensiona a imagem e grava o resultado no mesmo local. A conta passa a registrar invocações descontroladas. Qual é a correção?', o: ['*Gravar a saída em outro bucket ou prefixo e filtrar o evento para não incluir a saída', 'Aumentar a memória da função', 'Ativar versionamento', 'Trocar o bucket para One Zone-IA'], e: 'A saída acionava o próprio gatilho. Separar origem e destino quebra a recursão.' },
{ d: 4, q: 'Um bucket com SSE-KMS processa milhões de objetos por hora. A empresa observa alto custo de KMS e erros de throttling, mas precisa continuar usando uma customer managed key. O que fazer?', o: ['*Habilitar S3 Bucket Keys', 'Trocar para SSE-C sem avaliar a gestão de chaves', 'Desativar a criptografia', 'Criar um NAT Gateway por prefixo'], e: 'Bucket Keys reduzem muito as chamadas ao KMS mantendo SSE-KMS. O efeito vale para objetos gravados após a habilitação.' },
{ d: 3, q: 'Um workload em EC2 precisa de leitura sequencial intensiva de grandes arquivos de log, com o menor custo em EBS, em volume que não é de boot. Qual tipo é o mais indicado?', o: ['*st1 (Throughput Optimized HDD)', 'io2 Block Express', 'sc1 quando o acesso é frequente e o throughput importa', 'gp2 pequeno com IOPS altos'], e: 'st1 é otimizado para acesso sequencial frequente. sc1 é mais barato, mas voltado a dados frios.' },
{ d: 2, q: 'Uma empresa usa CRR de um bucket de origem para outro. Um invasor apaga permanentemente versões específicas na origem. O que acontece com essas versões no destino, no comportamento do S3 Replication?', o: ['*Permanecem, pois exclusões de versões específicas não são replicadas', 'São apagadas imediatamente', 'São movidas para Deep Archive', 'São convertidas em delete markers com legal hold'], e: 'O S3 não replica exclusões permanentes por ID de versão. Ainda assim, proteja o destino com conta separada e Object Lock.' }
]});
