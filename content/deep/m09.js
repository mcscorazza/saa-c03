COURSE.deepen('sec', {
lessons: [
{ min: 35, body: `
## Aprofundando: envelope encryption passo a passo
### Para cifrar
1. A aplicação chama {{GenerateDataKey}}
2. O KMS devolve a data key **em texto claro** e a mesma chave **cifrada**
3. A aplicação cifra os dados localmente com a chave em claro
4. Descarta a chave em claro e **armazena a chave cifrada junto aos dados**
### Para decifrar
1. Envia a data key cifrada ao KMS ({{Decrypt}})
2. Recebe a chave em claro e decifra os dados localmente
Vantagens: os dados grandes não trafegam até o KMS, há menos latência e a chave principal nunca sai do serviço.
## Quem pode usar a chave
Uma key policy padrão delega à conta, permitindo que políticas IAM funcionem:
~~~
{
  "Sid": "PermitirPoliticasIAMDaConta",
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
  "Action": "kms:*",
  "Resource": "*"
}
~~~
Sem uma instrução assim, ou sem citar o principal diretamente, uma política IAM sozinha **não** dá acesso. Separe **administradores da chave** (gerenciam) de **usuários da chave** (cifram e decifram).
- **Grants** delegam permissões temporárias e granulares, muito usadas por serviços AWS
- A condição {{kms:ViaService}} limita o uso da chave a chamadas feitas por um serviço específico
- **Encryption context** adiciona dados autenticados, registrados no CloudTrail, que precisam coincidir na decifragem
## Rotação
- A rotação automática troca o **material** e mantém o mesmo ID e ARN. O material antigo continua disponível para decifrar
- O período padrão é anual e pode ser ajustado. Também existe rotação sob demanda
- Chaves assimétricas, HMAC e com material importado têm restrições à rotação automática
- Rotação **não** recifra os dados existentes
## Exclusão é perigosa
Dados cifrados com uma chave excluída ficam **irrecuperáveis**. Antes de excluir, **desabilite** a chave e observe o uso no CloudTrail.
## Criptografia por serviço
| Serviço | Como ligar em recurso existente sem criptografia |
| EBS | Snapshot, cópia cifrada, novo volume (há opção de criptografia padrão por Região para novos) |
| RDS | Snapshot, cópia cifrada, restauração |
| EFS | Criar um file system cifrado e migrar os dados |
| S3 | Novos objetos já são cifrados. Para trocar a chave dos antigos, copiar (Batch Operations) |
| DynamoDB | Sempre cifrado em repouso. Pode-se escolher o tipo de chave |
## CloudHSM x KMS
| | KMS | CloudHSM |
| HSM | Gerenciado e multi-tenant | Dedicado a você |
| Gestão de usuários e chaves | Via IAM e key policy | Você administra no HSM. A AWS não acessa as chaves |
| APIs | AWS KMS | PKCS#11, JCE, CNG |
| Disponibilidade | Gerenciada | Você cria o cluster com HSMs em várias AZs |
Um **custom key store** permite usar o KMS com chaves mantidas em CloudHSM ou em um gerenciador externo.
` },
{ min: 20, body: `
## Aprofundando: rotação no Secrets Manager
A rotação é executada por uma função Lambda (ou gerenciada, em integrações como a senha mestra do RDS) em quatro etapas:
>> createSecret -> setSecret -> testSecret -> finishSecret
- Versões são marcadas com **staging labels** como AWSCURRENT, AWSPENDING e AWSPREVIOUS
- A estratégia de **usuários alternados** evita interrupção: enquanto um é trocado, o outro continua válido
- A aplicação deve **buscar o segredo em tempo de execução**, com cache, e recarregar se a autenticação falhar
- A Lambda de rotação precisa de rede até o banco e até a API do Secrets Manager
- Acesso entre contas exige política no segredo e uso de uma **customer managed key**
## Injetando segredos em cargas
ECS pode referenciar segredos do Secrets Manager ou do Parameter Store na task definition. No Lambda, há uma extensão com cache. Evite gravar o valor em variáveis de ambiente visíveis.
## Validação de certificados no ACM
- **Validação por DNS**: um registro CNAME. Permite **renovação automática** enquanto o registro existir
- **Validação por e-mail**: exige ação humana
- O certificado é **regional**. Para um ALB em sa-east-1, crie-o lá. Para o CloudFront, em us-east-1
- A AWS ampliou as opções de certificados exportáveis. O padrão clássico da prova é usar o certificado em serviços integrados
` },
{ min: 25, body: `
## Aprofundando: como o WAF decide
>> Requisição -> Regras em ordem de prioridade -> Allow, Block, Count, CAPTCHA ou Challenge -> Ação padrão
- **Managed rule groups** da AWS cobrem OWASP comuns, SQLi, IPs maliciosos e bots
- **Rate-based rules** limitam requisições por IP ou outra chave de agregação
- **Count** serve para testar uma regra **sem bloquear**, evitando falsos positivos em produção
- Logs vão para CloudWatch Logs, S3 ou Firehose
- Um web ACL para CloudFront é global (criado a partir de us-east-1). Para ALB e API Gateway, é regional
## Defesa contra DDoS em camadas
| Camada | Medida |
| Borda | CloudFront e Route 53, que absorvem volume na rede global |
| Rede | Shield |
| Aplicação | WAF com rate-based rules |
| Origem | Não expor diretamente, usar prefix list ou VPC origins |
| Capacidade | Auto Scaling, cache e limites no API Gateway |
## Network Firewall
- Implantado em **sub-redes próprias** por AZ, e o tráfego é direcionado por **route tables**
- Regras stateless e stateful, compatíveis com **Suricata**, e filtro de domínios por SNI ou host
- Em muitas VPCs, usa-se uma VPC de inspeção com Transit Gateway
| Controle | Onde atua |
| Security Group | Interface |
| NACL | Sub-rede, sem estado |
| Network Firewall | Fluxos roteados da VPC, com inspeção |
| WAF | Requisições HTTP em serviços integrados |
| DNS Firewall | Consultas DNS da VPC |
` },
{ min: 25, body: `
## Aprofundando: GuardDuty e Inspector
- GuardDuty analisa fontes fundamentais **sem você precisar habilitar os logs** para consumo próprio. Planos adicionais cobrem S3, EKS, RDS, Lambda, runtime e verificação de malware
- O GuardDuty **detecta**, não bloqueia. A resposta é automatizada com EventBridge
- Inspector faz varredura **contínua**, usando o agente SSM em EC2 (há também modo sem agente), e reavalia quando surgem novas CVEs
- Em organizações, delegue um **administrator account** para esses serviços
## Automação de resposta
>> Achado de alta severidade -> EventBridge -> Step Functions -> isolar com SG sem regras -> snapshot para forense -> notificar via SNS
:::tip
Em uma instância comprometida, **não termine de imediato** se precisar investigar: isole, preserve evidências, revogue as credenciais da role e só então substitua.
:::
## CloudTrail em detalhe
| Tipo de evento | Exemplo | Registrado por padrão em trail |
| Management | CreateBucket, TerminateInstances | Sim |
| Data | GetObject, Invoke de Lambda | Não, precisa habilitar |
| Insights | Anomalias no volume de chamadas | Não, precisa habilitar |
- **Log file integrity validation** comprova que os arquivos não foram alterados
- CloudTrail **não é em tempo real**. Para reagir a chamadas, use regras do EventBridge
## Segurança no S3 do log central
Conta dedicada, bucket policy permitindo apenas o serviço gravar, Block Public Access, versionamento, Object Lock e SCP impedindo a desativação da trilha.
` }
],
extra: [{ title: 'Casos resolvidos: segurança em camadas', min: 35, body: `
## Caso 1: proteja uma aplicação web de três camadas
Requisitos: HTTPS, proteção contra SQLi, banco sem acesso da internet, senha rotacionada e dados cifrados.
:::reveal Ver resolução
- **ACM** no CloudFront e no ALB
- **WAF** com managed rules de SQLi e rate limit
- ALB privado como VPC origin, ou ALB restrito ao CloudFront
- App em sub-redes privadas e banco em sub-redes isoladas, com **SGs encadeados**
- **Secrets Manager** com rotação, IAM role para a aplicação
- **KMS** em RDS, S3 e EBS, e TLS até o banco
- CloudTrail, GuardDuty e Flow Logs
:::
## Caso 2: compartilhar uma AMI cifrada
A conta A precisa permitir que a conta B lance instâncias a partir de uma AMI cifrada.
:::reveal Ver resolução
A AMI precisa usar uma **customer managed key**. A key policy de A permite o uso pela conta B (incluindo as ações necessárias como DescribeKey, CreateGrant e decifragem) e B concede a permissão correspondente às suas identidades ou à role do Auto Scaling. Depois compartilha-se a AMI **e os snapshots**. Uma boa prática é B **copiar** a AMI recifrando com a própria chave, para não depender da chave de A.
:::
## Caso 3: chave apagada
Alguém agendou a exclusão de uma chave usada em backups.
:::reveal Ver resolução
Durante o período de espera, **cancele a exclusão** e reabilite a chave. Previna com SCP ou key policy restringindo kms:ScheduleKeyDeletion e um alarme via EventBridge sobre esse evento. Após a exclusão efetiva, não há recuperação.
:::
## Caso 4: qual serviço?
Auditoria pede: o relatório SOC 2 da AWS, a lista de buckets com CPF, os pacotes vulneráveis nas imagens e quem alterou uma bucket policy.
:::reveal Ver resolução
Nesta ordem: **Artifact**, **Macie** (com identificadores adequados ao tipo de dado), **Inspector** e **CloudTrail**.
:::
` }],
cards: [
['Chamada KMS que inicia a envelope encryption', 'GenerateDataKey'],
['Rotação de chave KMS recifra os dados antigos?', 'Não. Mantém o mesmo ID e preserva o material antigo para decifrar.'],
['Testar uma regra do WAF sem bloquear', 'Ação Count'],
['Condição para usar a chave só por um serviço', 'kms:ViaService'],
['GuardDuty bloqueia ataques?', 'Não. Detecta. A resposta é automatizada (EventBridge, Lambda, Step Functions).'],
['Data events do CloudTrail vêm habilitados na trilha?', 'Não'],
['Validação ACM que permite renovação automática sem ação humana', 'DNS (mantendo o CNAME)']
],
questions: [
{ d: 1, q: 'Uma aplicação precisa cifrar arquivos de 2 GB usando uma chave protegida pelo KMS, sem enviar o conteúdo ao serviço. Qual é o fluxo correto?', o: ['*Chamar GenerateDataKey, cifrar localmente, descartar a chave em claro e guardar a data key cifrada junto ao arquivo', 'Enviar o arquivo inteiro para a operação Encrypt', 'Guardar a data key em claro junto ao arquivo', 'Exportar o material da customer managed key e embuti-lo no código'], e: 'Esse é o padrão de envelope encryption. A operação Encrypt direta aceita só até 4 KB.' },
{ d: 1, q: 'Um administrador IAM tem uma política permitindo kms:Decrypt em uma chave, mas recebe acesso negado. A key policy não cita o administrador nem delega permissões à conta. O que explica?', o: ['*A key policy precisa permitir o principal diretamente ou habilitar o uso de políticas IAM da conta', 'Políticas IAM nunca se aplicam ao KMS', 'É preciso ativar a rotação automática', 'A chave precisa ser multi-Região'], e: 'No KMS, a key policy é o ponto de partida do acesso.' },
{ d: 1, q: 'Antes de ativar uma nova regra gerenciada do WAF em produção, a equipe quer medir quais requisições seriam afetadas sem bloqueá-las. O que fazer?', o: ['*Configurar a regra ou o grupo com ação Count e analisar métricas e logs', 'Bloquear tudo por uma hora', 'Ativar o Shield Advanced', 'Aplicar a regra como NACL'], e: 'Count permite observar falsos positivos antes de passar a bloquear.' },
{ d: 1, q: 'É necessário registrar quem leu objetos específicos de um bucket sensível por meio de chamadas de API. O que configurar?', o: ['*Data events do S3 no CloudTrail para o bucket', 'Somente o Event history', 'VPC Flow Logs', 'AWS Config sem outras opções'], e: 'GetObject é um data event e precisa ser habilitado. Considere o volume e o custo.' },
{ d: 1, q: 'Uma política exige que chaves criptográficas fiquem em HSMs dedicados à empresa, com acesso via PKCS#11 e sem que a AWS possa gerenciar os usuários das chaves. Qual serviço atende?', o: ['*AWS CloudHSM', 'AWS Secrets Manager', 'AWS managed keys do KMS', 'AWS Certificate Manager público'], e: 'CloudHSM oferece HSMs dedicados, com administração das chaves pelo cliente e interfaces padrão.' },
{ d: 1, q: 'Quando o GuardDuty gera um achado crítico sobre uma instância, a empresa quer isolá-la automaticamente e preservar evidências para investigação. Qual solução atende?', o: ['*Regra do EventBridge acionando um fluxo que troca os Security Groups por um de isolamento e cria snapshots', 'Configurar o GuardDuty para bloquear pacotes diretamente', 'Terminar imediatamente a instância e apagar os volumes', 'Enviar apenas um relatório mensal'], e: 'O GuardDuty não remedia sozinho. A automação via EventBridge isola e preserva. Também é preciso tratar conexões já estabelecidas e credenciais.' },
{ d: 1, q: 'A empresa quer permitir que o uso de uma chave KMS aconteça somente quando a chamada vier através do Amazon S3 em uma Região específica. Qual condição ajuda a impor isso?', o: ['*kms:ViaService', 'aws:SecureTransport igual a false', 's3:prefix', 'ec2:InstanceType'], e: 'kms:ViaService restringe o uso a requisições feitas por determinado serviço em nome do principal.' }
]});
