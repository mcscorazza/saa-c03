COURSE.add({
id: 'iam', icon: '🔐', title: 'Fundamentos e IAM', domains: [1, 2],
summary: 'Infraestrutura global, responsabilidade compartilhada, identidades, políticas e multi-conta.',
lessons: [
{ title: 'Infraestrutura global e Well-Architected', min: 20, body: `
## Os blocos físicos
| Conceito | O que é | Quando importa |
| Região | Área geográfica com no mínimo 3 AZs | Latência, compliance, preço, serviços disponíveis |
| Availability Zone | Um ou mais data centers isolados, ligados por rede de baixa latência | Alta disponibilidade |
| Edge Location | Ponto de presença próximo ao usuário | CloudFront, Route 53, Global Accelerator |
| Local Zone | Extensão da região perto de grandes centros | Latência de um dígito de ms para usuários locais |
| Wavelength | Infraestrutura dentro de redes 5G | Apps móveis de latência ultrabaixa |
| Outposts | Hardware AWS no seu data center | Residência de dados, latência on-premises |
:::exam
**Alta disponibilidade** quase sempre significa **Multi-AZ**. **Multi-Region** aparece quando o enunciado fala em desastre regional, usuários globais ou residência de dados.
:::
## Responsabilidade compartilhada
- **AWS: segurança DA nuvem.** Hardware, data centers, rede global, virtualização.
- **Cliente: segurança NA nuvem.** Dados, IAM, configuração de rede, criptografia, patch do sistema operacional em EC2.
- A linha muda conforme o serviço. No RDS a AWS aplica patch no SO e no motor (você escolhe a janela). No Lambda você cuida do código, das dependências e das permissões.
## Os 6 pilares do Well-Architected
- Excelência operacional
- Segurança
- Confiabilidade
- Eficiência de performance
- Otimização de custos
- Sustentabilidade
A prova é construída em cima desses pilares. O **Well-Architected Tool** avalia cargas de trabalho contra eles.
:::reveal Em EC2, quem aplica patches no sistema operacional convidado?
O **cliente**. A AWS cuida do hipervisor para baixo. O Systems Manager Patch Manager ajuda a automatizar.
:::
`},
{ title: 'IAM: usuários, grupos, roles e políticas', min: 30, widget: 'iam', body: `
O IAM é **global** e controla quem pode fazer o quê.
| Identidade | Características | Uso típico |
| Root | Acesso total à conta | Somente tarefas que exigem root. Proteja com MFA e não crie access keys |
| Usuário IAM | Credenciais de longo prazo | Casos específicos em que federação não é possível |
| Grupo | Coleção de usuários (não aninha) | Atribuir permissões em lote |
| Role | Sem credenciais fixas, é **assumida** e gera credenciais temporárias via STS | EC2, Lambda, acesso cross-account, federação |
## Anatomia de uma política
- {{Effect}}: Allow ou Deny
- {{Action}}: por exemplo {{s3:GetObject}}
- {{Resource}}: ARNs afetados
- {{Condition}}: por exemplo {{aws:SourceIp}}, {{aws:MultiFactorAuthPresent}}, {{aws:PrincipalOrgID}}, {{aws:RequestedRegion}}
- {{Principal}}: presente em políticas **baseadas em recurso** (bucket policy, key policy, SQS policy, trust policy)
## Lógica de avaliação
>> Deny explícito? -> Limites (SCP, RCP, boundary, session) -> Existe Allow? -> Senão, Deny implícito
:::exam
Aplicação em EC2 precisa acessar S3? A resposta é **IAM role** (instance profile). Nunca grave access keys em código, AMI ou variável de ambiente.
:::
:::warn
{{s3:ListBucket}} age sobre o ARN do **bucket**. {{s3:GetObject}} age sobre o ARN dos **objetos** (com /* no final). Misturar os dois é um erro clássico.
:::
## Boas práticas
- MFA para root e usuários privilegiados
- Menor privilégio. O **IAM Access Analyzer** encontra acessos externos e ajuda a gerar políticas a partir do CloudTrail
- Credential report e last accessed information para limpar o que não é usado
`},
{ title: 'Multi-conta: Organizations, Identity Center e federação', min: 25, body: `
## AWS Organizations
- Conta de gerenciamento e contas membro agrupadas em **OUs**
- **Faturamento consolidado**: descontos por volume e compartilhamento de Reserved Instances e Savings Plans
- **SCP (Service Control Policy)**: teto de permissões de contas e OUs. **Não concede** nada e **não afeta a conta de gerenciamento**
- **RCP (Resource Control Policy)**: teto de permissões sobre recursos da organização
- **Control Tower**: monta uma landing zone multi-conta com guardrails (controls)
- **AWS RAM**: compartilha recursos (sub-redes, Transit Gateway, regras do Route 53 Resolver) entre contas
## Identidade federada
| Necessidade | Serviço |
| Funcionários acessando várias contas AWS com SSO | **IAM Identity Center** (integra com Entra ID, Okta, AD) |
| Usuários finais de app web ou mobile (login, cadastro, login social) | **Cognito User Pools** |
| Dar credenciais AWS temporárias a usuários do app | **Cognito Identity Pools** |
| Microsoft AD gerenciado na AWS | **AWS Managed Microsoft AD** |
| Usar o AD on-premises sem replicar | **AD Connector** (proxy) |
:::exam
Acesso cross-account: crie uma **role** na conta de destino com trust policy para a conta de origem, que chama {{sts:AssumeRole}}. Quando um **terceiro** assume a role, use **External ID** contra o problema do confused deputy.
:::
:::tip
**User Pool = autenticação** (quem é você, devolve JWT). **Identity Pool = autorização na AWS** (troca o token por credenciais temporárias).
:::
`}
],
lab: { title: 'Proteja sua conta antes de tudo', steps: [
'Ative MFA no usuário root',
'Crie um orçamento no AWS Budgets com alerta por e-mail',
'Configure um acesso administrativo pelo IAM Identity Center e pare de usar o root',
'Crie uma role para EC2 com a política AmazonS3ReadOnlyAccess e examine a trust policy',
'No Policy Simulator, teste uma ação permitida e uma negada']},
cards: [
['Uma SCP concede permissões?', 'Não. Ela apenas define o teto. Ainda é preciso um Allow por política IAM.'],
['A SCP afeta a conta de gerenciamento?', 'Não.'],
['O que vence: Allow ou Deny explícito?', 'O **Deny explícito**, sempre.'],
['Como uma EC2 deve obter credenciais?', 'Por uma **IAM role** via instance profile (credenciais temporárias e rotacionadas).'],
['Mínimo de AZs de uma Região', '3'],
['Cognito User Pool x Identity Pool', 'User Pool autentica usuários do app. Identity Pool entrega credenciais AWS temporárias.'],
['Para que serve o Permissions Boundary?', 'Limitar o máximo de permissões que uma política de identidade pode dar a um usuário ou role. Útil para delegar a criação de IAM.'],
['Para que serve o External ID?', 'Evitar o confused deputy quando um terceiro assume uma role na sua conta.'],
['Serviço de SSO para várias contas AWS', 'IAM Identity Center']
],
questions: [
{ d: 1, q: 'Uma aplicação em instâncias EC2 precisa ler objetos de um bucket S3. Qual é a forma MAIS segura de conceder o acesso?', o: ['*Criar uma IAM role com permissão mínima e associá-la às instâncias por um instance profile', 'Gravar access keys de um usuário IAM em um arquivo na AMI', 'Passar access keys pelo user data', 'Tornar o bucket público e restringir pelo nome dos objetos'], e: 'Roles entregam credenciais temporárias rotacionadas automaticamente. Não há segredo de longo prazo para vazar.' },
{ d: 1, q: 'Uma empresa com dezenas de contas precisa impedir que qualquer usuário das contas membro, inclusive o root delas, crie recursos fora de sa-east-1 e us-east-1. Serviços globais devem continuar funcionando. O que usar?', o: ['*Uma SCP no AWS Organizations com Deny condicionado a aws:RequestedRegion, com exceções para serviços globais', 'Uma política IAM em cada usuário', 'Uma regra do AWS Config que apenas detecta os recursos', 'Um Permissions Boundary aplicado somente aos administradores'], e: 'A SCP é um controle preventivo central que vale também para o root das contas membro. O Config detecta, mas não impede.' },
{ d: 1, q: 'Um fornecedor externo, com a própria conta AWS, precisa de acesso periódico aos logs da sua conta. Qual abordagem é a mais segura?', o: ['*Uma IAM role com trust policy para a conta do fornecedor, exigindo External ID', 'Um usuário IAM com access keys enviadas ao fornecedor', 'Compartilhar as credenciais do root com MFA', 'Uma bucket policy com Principal igual a asterisco'], e: 'Role cross-account com External ID usa credenciais temporárias e evita o confused deputy.' },
{ d: 1, q: 'Um aplicativo móvel precisa permitir login com Google e, depois, que cada usuário envie fotos direto para o S3 com credenciais temporárias. Qual combinação atende?', o: ['*Cognito User Pool para autenticação e Cognito Identity Pool para credenciais AWS', 'Um usuário IAM para cada usuário do app', 'IAM Identity Center para os usuários finais', 'AWS Directory Service com AD Connector'], e: 'User Pool trata login social e tokens. Identity Pool troca o token por credenciais temporárias com permissões limitadas.' },
{ d: 1, q: 'Funcionários autenticados no provedor de identidade corporativo precisam de single sign-on para várias contas da organização, com permissões gerenciadas centralmente. Qual serviço usar?', o: ['*AWS IAM Identity Center', 'Amazon Cognito User Pools', 'Um usuário IAM em cada conta', 'AWS RAM'], e: 'O IAM Identity Center integra o IdP corporativo e distribui permission sets nas contas da organização.' },
{ d: 1, q: 'Uma empresa quer delegar a desenvolvedores a criação de IAM roles, garantindo que essas roles nunca tenham mais permissões que um limite definido. Qual recurso usar?', o: ['*Permissions boundary, exigido por condição na política dos desenvolvedores', 'Grupos IAM aninhados', 'Uma access key com expiração', 'Security Groups'], e: 'O boundary define o máximo de permissões. Uma condição pode obrigar que toda role criada tenha o boundary.' },
{ d: 2, q: 'Uma aplicação crítica deve continuar disponível se um data center inteiro falhar, com a menor complexidade. Qual desenho atende?', o: ['*Distribuir os recursos em pelo menos duas Availability Zones da mesma Região', 'Usar duas instâncias maiores na mesma AZ', 'Distribuir em Edge Locations', 'Usar um placement group do tipo cluster'], e: 'AZs são isoladas contra falhas. Multi-AZ resolve a falha de data center sem a complexidade de multi-região.' },
{ d: 1, q: 'Uma bucket policy deve permitir acesso somente a identidades que pertençam à organização da empresa, inclusive contas criadas no futuro. Qual é a forma mais simples?', o: ['*Usar a condição aws:PrincipalOrgID', 'Listar o ARN de cada conta e atualizar manualmente', 'Habilitar S3 Transfer Acceleration', 'Criar um usuário IAM compartilhado'], e: 'aws:PrincipalOrgID cobre todas as contas da organização sem manutenção da lista.' },
{ d: 1, q: 'Quais ações são boas práticas para o usuário root? (Escolha 2)', o: ['*Ativar MFA', '*Não criar access keys para o root', 'Usar o root nas tarefas administrativas diárias', 'Compartilhar a senha com o time de operações', 'Embutir as chaves do root no pipeline de CI'], e: 'O root deve ter MFA, não ter access keys e ser usado só em tarefas que exigem essa identidade.' }
]});
