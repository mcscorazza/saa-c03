COURSE.deepen('iam', {
lessons: [
{ min: 20, body: `
## Aprofundando: como pensar em Regiões e AZs
Escolher uma Região envolve quatro critérios, normalmente nesta ordem:
1. **Obrigação legal**: se o dado precisa ficar em um país, isso elimina as demais opções
2. **Latência** até os usuários
3. **Disponibilidade do serviço**: nem todo serviço ou tipo de instância existe em toda Região
4. **Preço**: o mesmo recurso tem valores diferentes entre Regiões
As AZs de uma Região ficam fisicamente separadas (energia, refrigeração e rede independentes), mas próximas o bastante para permitir **replicação síncrona**. Entre Regiões a distância torna a replicação tipicamente **assíncrona**, e é por isso que quase toda solução multi-Região tem RPO maior que zero.
:::info Nome de AZ x ID de AZ
O nome {{us-east-1a}} pode apontar para data centers físicos diferentes em contas diferentes. O **AZ ID** (ex.: {{use1-az1}}) é o identificador consistente. Use-o ao alinhar recursos entre contas, por exemplo para evitar tráfego entre AZs em sub-redes compartilhadas.
:::
## Escopo dos serviços
Saber o escopo ajuda a eliminar alternativas impossíveis.
| Escopo | Exemplos | Consequência |
| Global | IAM, Route 53, CloudFront, Organizations | Não se cria uma cópia por Região |
| Regional | VPC, S3 (o bucket vive em uma Região), DynamoDB, Lambda, SQS | A AWS distribui entre AZs em boa parte deles |
| Zonal | Instância EC2, volume EBS, sub-rede, NAT Gateway zonal | **Você** precisa replicar em outra AZ |
:::exam
Quando o enunciado descreve um recurso **zonal** em uma única AZ e pede alta disponibilidade, a resposta precisa duplicar ou substituir justamente esse recurso.
:::
## Disponibilidade em números
Componentes **em série** multiplicam a disponibilidade: dois componentes de 99,9% dão cerca de 99,8%. Componentes **redundantes em paralelo** combinam as probabilidades de falha: dois de 99% independentes dão 99,99%. A conta pressupõe falhas independentes, e é a separação entre AZs que aproxima essa condição.
| Disponibilidade | Indisponibilidade aproximada por ano |
| 99% | 3,65 dias |
| 99,9% | 8,8 horas |
| 99,99% | 53 minutos |
| 99,999% | 5 minutos |
## Os pilares como critério de decisão
| Pilar | Pergunta que ele faz | Exemplo de trade-off |
| Confiabilidade | Recupera sozinho de falhas? | Multi-AZ custa mais e reduz interrupções |
| Performance | O recurso é adequado à carga? | Cache reduz latência e adiciona risco de dado antigo |
| Custo | Há desperdício? | Spot é barato e pode ser interrompido |
| Segurança | Menor privilégio e rastreabilidade? | Mais controles podem aumentar a operação |
Princípios que se repetem na prova: **escalar horizontalmente**, **parar de adivinhar capacidade**, **automatizar a recuperação**, **testar a recuperação** e **gerenciar mudanças por automação**.
` },
{ min: 35, body: `
## Aprofundando: lendo uma política
~~~
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListarApenasAPastaDoProprioUsuario",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::empresa-docs",
      "Condition": { "StringLike": { "s3:prefix": "home/\${aws:username}/*" } }
    },
    {
      "Sid": "LerEGravarObjetosProprios",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::empresa-docs/home/\${aws:username}/*"
    }
  ]
}
~~~
Repare em três detalhes: a variável de política permite **uma única política para todos os usuários**, a listagem usa o ARN do bucket com uma condição de prefixo, e a leitura usa o ARN dos objetos.
### Armadilhas de sintaxe
- {{NotAction}} com {{Allow}} permite **tudo o que não estiver listado**, o que costuma ser amplo demais
- {{NotAction}} com {{Deny}} é útil para negar tudo exceto uma lista, como em uma política que exige MFA
- Várias **chaves** dentro de um operador de condição são combinadas com E. Vários **valores** de uma mesma chave são combinados com OU (para operadores não negados)
- {{BoolIfExists}} trata o caso em que a chave não está presente na requisição
~~~
{
  "Effect": "Deny",
  "NotAction": ["iam:ListMFADevices", "iam:EnableMFADevice", "sts:GetSessionToken"],
  "Resource": "*",
  "Condition": { "BoolIfExists": { "aws:MultiFactorAuthPresent": "false" } }
}
~~~
Esse trecho ilustra a ideia de negar quase tudo a quem não autenticou com MFA. Uma política real precisa liberar também as ações necessárias para a pessoa cadastrar o próprio dispositivo.
## Tipos de política e o papel de cada uma
| Tipo | Onde é anexada | Concede acesso? | Função |
| Baseada em identidade | Usuário, grupo, role | Sim | O que a identidade pode fazer |
| Baseada em recurso | Bucket, fila, tópico, chave KMS, função Lambda | Sim | Quem pode usar o recurso |
| Permissions boundary | Usuário ou role | Não | Teto das políticas de identidade |
| SCP | Raiz, OU ou conta | Não | Teto das identidades das contas membro |
| RCP | Raiz, OU ou conta | Não | Teto de acesso a recursos suportados |
| Session policy | Ao assumir a role | Não | Restringe uma sessão específica |
## Roles em detalhe
Toda role tem duas partes:
- **Trust policy**: quem pode assumir (um serviço, uma conta, um provedor federado)
- **Permissions policy**: o que a sessão pode fazer depois
~~~
{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
  "Action": "sts:AssumeRole",
  "Condition": { "StringEquals": { "sts:ExternalId": "cliente-8f3a" } }
}
~~~
O {{:root}} no principal de uma trust policy não significa "só o usuário root". Ele delega à conta 111122223333 a decisão de quais identidades dela, com permissão de {{sts:AssumeRole}}, podem assumir a role.
### Ao assumir uma role, você troca de permissões
A sessão passa a ter **somente** as permissões da role. As permissões originais não se somam. Quando alguém precisa ler de uma conta e gravar em outra na mesma operação, uma **política baseada em recurso** pode ser melhor, porque a identidade mantém as próprias permissões.
### iam:PassRole
Para entregar uma role a um serviço (lançar EC2 com instance profile, criar uma função Lambda), quem faz a operação precisa de {{iam:PassRole}} sobre aquela role. Restringir essa ação evita **escalada de privilégio**: sem a restrição, um usuário poderia anexar uma role administrativa a uma instância que ele controla.
:::warn
Acesso **cross-account** exige permissão dos **dois lados**: a conta do recurso precisa confiar, e a identidade na conta de origem precisa de um Allow. Se o objeto estiver cifrado com KMS, a **key policy** também precisa permitir.
:::
## ABAC: controle por atributos
Em vez de criar uma política por projeto, compare tags do principal com tags do recurso.
~~~
"Condition": {
  "StringEquals": { "aws:ResourceTag/projeto": "\${aws:PrincipalTag/projeto}" }
}
~~~
Vantagem: novos projetos não exigem novas políticas. Cuidado: é preciso **controlar quem pode alterar as tags**, pois elas passam a definir acesso.
` },
{ min: 25, body: `
## Aprofundando: desenho de uma organização
>> Raiz -> OU Security (log archive, audit) + OU Infrastructure (rede) + OU Workloads (prod, não prod) + OU Sandbox
Usar várias contas isola o **raio de impacto**, separa cobrança, evita disputa por quotas e simplifica permissões. A conta de gerenciamento deve conter o mínimo de cargas, porque SCPs não a protegem.
### Herança de SCPs
A permissão efetiva é a **interseção** dos níveis: uma ação precisa estar permitida na raiz, em cada OU do caminho e na própria conta. Um Deny em qualquer nível bloqueia.
- Estratégia **deny list**: manter FullAWSAccess e adicionar Denies específicos. É a mais comum
- Estratégia **allow list**: substituir FullAWSAccess por uma lista do que é permitido
~~~
{
  "Effect": "Deny",
  "NotAction": ["iam:*", "organizations:*", "route53:*", "cloudfront:*", "support:*", "sts:*"],
  "Resource": "*",
  "Condition": { "StringNotEquals": { "aws:RequestedRegion": ["sa-east-1", "us-east-1"] } }
}
~~~
A lista de exceções acima é apenas ilustrativa. A documentação mantém um exemplo mais completo de serviços globais.
## Federação: como o fluxo funciona
>> Usuário autentica no IdP -> IdP emite asserção SAML ou token OIDC -> STS valida -> Credenciais temporárias de uma role
| Chamada STS | Quando |
| AssumeRole | Cross-account ou troca de role por identidade AWS |
| AssumeRoleWithSAML | Federação corporativa SAML |
| AssumeRoleWithWebIdentity | Tokens OIDC (ex.: CI externo, EKS) |
| GetSessionToken | Credenciais temporárias para usuário IAM, em geral com MFA |
:::tip
Para cargas **fora da AWS** que usam certificados X.509, o **IAM Roles Anywhere** fornece credenciais temporárias sem access keys fixas. Em pipelines de CI com suporte a OIDC, use um provedor de identidade OIDC no IAM.
:::
## Faturamento consolidado
- Uma única fatura, com o uso somado para as faixas de desconto por volume
- Savings Plans e Reserved Instances podem ser **compartilhados** entre contas, e o compartilhamento pode ser desativado
- **Tag policies** padronizam tags, **backup policies** padronizam backups
` }
],
extra: [{ title: 'Casos resolvidos: identidade e acesso', min: 30, body: `
## Como usar esta aula
Em cada caso, **decida antes de abrir a resolução**. O treino está em justificar por que as outras opções falham.
## Caso 1: relatórios entre contas
Uma função Lambda na conta A precisa ler um bucket da conta B, cifrado com uma customer managed key da conta B, e gravar o resultado em um bucket da conta A.
:::reveal Ver resolução
São três permissões do lado de B e uma de A:
- Na role da Lambda (A): s3:GetObject no bucket de B, kms:Decrypt na chave de B e s3:PutObject no bucket de A
- Na bucket policy de B: permitir a role de A
- Na key policy de B: permitir a role de A usar kms:Decrypt
Usar a **política de recurso** é melhor que assumir uma role em B, porque a função mantém a permissão de gravar em A sem trocar de sessão. Com a chave padrão aws/s3 isso não funcionaria, pois a política dela não pode ser editada.
:::
## Caso 2: desenvolvedores criando roles
Os times precisam criar roles para suas funções sem depender da equipe de segurança, mas não podem escalar privilégios.
:::reveal Ver resolução
Permitir iam:CreateRole e iam:AttachRolePolicy **somente quando** a condição iam:PermissionsBoundary apontar para o boundary aprovado. Também é preciso negar a alteração da própria política de boundary, negar a remoção do boundary e restringir iam:PassRole a um padrão de nomes. Só dar IAMFullAccess "com orientação" não é um controle.
:::
## Caso 3: guardrail que não pode ser desativado
Nenhuma conta membro pode parar o CloudTrail nem sair da organização, mesmo que o administrador local tenha AdministratorAccess.
:::reveal Ver resolução
**SCP** com Deny para cloudtrail:StopLogging, cloudtrail:DeleteTrail e organizations:LeaveOrganization. Uma política IAM local poderia ser removida pelo próprio administrador. Uma regra do Config detectaria depois do fato.
:::
## Roteiro para diagnosticar um Access Denied
1. Quem é o principal real? Verifique com {{aws sts get-caller-identity}}
2. Há Deny explícito em identidade, recurso, SCP, RCP, boundary, sessão ou endpoint policy?
3. Existe um Allow para a **ação exata** no **ARN exato**?
4. A condição está satisfeita (MFA, IP, VPC endpoint, tag, organização)?
5. Há criptografia KMS envolvida?
6. É cross-account? Os dois lados permitem?
` }],
cards: [
['O que faz iam:PassRole e por que restringir?', 'Autoriza entregar uma role a um serviço. Sem restrição, permite escalada de privilégio.'],
['Ao assumir uma role, as permissões se somam às originais?', 'Não. A sessão passa a ter apenas as permissões da role.'],
['Dois componentes em série de 99,9%: disponibilidade aproximada', '99,8%'],
['Várias chaves em um mesmo bloco de condição são combinadas como?', 'Com E lógico. Vários valores da mesma chave, com OU (operadores não negados).'],
['Como obter um identificador de AZ consistente entre contas?', 'Pelo AZ ID.']
],
questions: [
{ d: 1, q: 'Um analista na conta A precisa copiar objetos de um bucket da conta A para um bucket da conta B em uma única operação de cópia. Ele deve manter o acesso à origem durante a operação. Qual configuração atende com menos complexidade?', o: ['*Bucket policy no destino permitindo o principal da conta A, e política de identidade em A permitindo ler a origem e gravar no destino', 'Fazer o analista assumir uma role em B que tenha apenas permissão no bucket de destino', 'Criar um usuário IAM em B e usar as duas access keys na mesma chamada', 'Aplicar uma SCP em B concedendo s3:PutObject ao analista'], e: 'Ao assumir a role, ele perderia as permissões de origem. A política de recurso mantém a identidade original. SCP não concede permissão.' },
{ d: 1, q: 'Um desenvolvedor tem permissão para lançar instâncias EC2. A equipe de segurança quer impedir que ele associe uma role administrativa a uma instância e a use para obter privilégios. O que controlar?', o: ['*Permitir iam:PassRole somente para os ARNs das roles aprovadas', 'Negar ec2:DescribeInstances', 'Exigir criptografia dos volumes EBS', 'Usar um Security Group sem regras de saída para o desenvolvedor'], e: 'A associação de uma role a um serviço depende de iam:PassRole. Limitar os ARNs bloqueia a escalada.' },
{ d: 1, q: 'Uma empresa cria novos projetos toda semana. Engenheiros só devem gerenciar recursos cuja tag de projeto seja igual à tag atribuída a eles pelo provedor de identidade. Qual solução escala com menos manutenção?', o: ['*ABAC com condições comparando aws:PrincipalTag e aws:ResourceTag, controlando quem pode alterar as tags', 'Uma política gerenciada nova e um grupo para cada projeto', 'Uma conta root por engenheiro', 'NACLs separadas por projeto'], e: 'ABAC permite que uma política genérica acompanhe novos projetos. Proteger as tags é essencial.' },
{ d: 1, q: 'Um pipeline de CI hospedado fora da AWS suporta tokens OIDC e hoje usa access keys de longa duração armazenadas como segredo. Como eliminar essas chaves?', o: ['*Configurar um provedor OIDC no IAM e fazer o pipeline assumir uma role com condições restritivas na trust policy', 'Rotacionar manualmente as access keys a cada ano', 'Armazenar as chaves em um bucket S3 criptografado', 'Compartilhar um usuário IAM entre todos os repositórios'], e: 'Com OIDC o pipeline recebe credenciais temporárias via AssumeRoleWithWebIdentity. A trust policy deve restringir emissor, audiência e sujeito.' },
{ d: 1, q: 'Uma SCP anexada a uma OU permite apenas s3:* em estratégia de allow list. Uma role em uma conta dessa OU tem AdministratorAccess. O que a role consegue fazer, considerando os demais níveis permitindo tudo?', o: ['*Somente ações do S3', 'Qualquer ação, pois AdministratorAccess prevalece', 'Nenhuma ação, pois SCPs sempre negam', 'Apenas ações de leitura em todos os serviços'], e: 'O efetivo é a interseção entre o teto da SCP e o que a política IAM concede.' },
{ d: 2, q: 'Uma aplicação depende em série de dois componentes independentes, cada um com 99,9% de disponibilidade. Sem redundância, qual é a disponibilidade composta aproximada?', o: ['*99,8%', '99,9999%', '99,9%', '99,99%'], e: '0,999 x 0,999 é aproximadamente 0,998. Dependências em série reduzem a disponibilidade.' }
]});
