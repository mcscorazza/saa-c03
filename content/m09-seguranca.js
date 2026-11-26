COURSE.add({
id: 'sec', icon: '🛡️', title: 'Serviços de segurança', domains: [1],
summary: 'KMS, segredos, certificados, WAF, Shield e serviços de detecção.',
lessons: [
{ title: 'KMS e criptografia', min: 25, body: `
## Tipos de chave no KMS
| Tipo | Controle |
| AWS owned | Invisível para você |
| AWS managed (aws/serviço) | Você vê e audita, mas não edita a política |
| **Customer managed** | Você controla key policy, rotação, compartilhamento e exclusão |
- **Key policy** é a base do acesso à chave. Políticas IAM só valem se a key policy permitir
- **Envelope encryption**: o KMS protege a **data key**, e a data key cifra os dados. A operação Encrypt direta aceita até 4 KB
- Rotação automática em customer managed keys simétricas, sem precisar recifrar os dados antigos
- Exclusão tem período de espera de 7 a 30 dias
- **Multi-Region keys**: mesmo material em várias regiões, para decifrar sem chamada entre regiões
- Para compartilhar um snapshot ou AMI criptografados com outra conta, use uma **customer managed key** e conceda acesso a ela
- **CloudHSM**: HSM dedicado, de um único locatário, quando você precisa de controle exclusivo das chaves
`},
{ title: 'Segredos, parâmetros e certificados', min: 15, body: `
| | Secrets Manager | SSM Parameter Store |
| Rotação automática nativa | **Sim** | Não (precisa de automação própria) |
| Custo | Por segredo e por chamada | Camada standard sem custo adicional |
| Criptografia | Sempre com KMS | SecureString com KMS |
| Replicação entre regiões | Sim | Não nativa |
| Uso | Credenciais de banco, chaves de API | Configurações e segredos simples |
## AWS Certificate Manager (ACM)
- Certificados TLS públicos para ELB, CloudFront e API Gateway, com **renovação automática** para os emitidos pelo ACM
- Certificados importados **não** renovam sozinhos
- Para certificados internos, use o **AWS Private CA**
`},
{ title: 'Proteção de borda: WAF, Shield e Firewall Manager', min: 20, body: `
| Serviço | Protege contra |
| **AWS WAF** | Ataques de camada 7: SQL injection, XSS, bots, rate limit, bloqueio por país ou IP. Associa a CloudFront, ALB, API Gateway, AppSync, Cognito |
| **Shield Standard** | DDoS comuns de camadas 3 e 4. Incluído sem custo |
| **Shield Advanced** | DDoS sofisticados, equipe de resposta (SRT) e proteção de custos. Pago |
| **Network Firewall** | Filtragem stateful e IPS no tráfego da VPC |
| **Firewall Manager** | Aplica regras de WAF, Shield, SGs e Network Firewall em **várias contas** |
| **Route 53 Resolver DNS Firewall** | Bloqueia consultas DNS a domínios maliciosos |
:::exam
**SQL injection ou XSS** = WAF. **DDoS com suporte especializado e proteção de custos** = Shield Advanced. **Gerenciar regras na organização inteira** = Firewall Manager.
:::
`},
{ title: 'Detecção, auditoria e conformidade', min: 20, body: `
| Serviço | Pergunta que responde |
| **GuardDuty** | Há atividade **maliciosa** acontecendo? (analisa CloudTrail, Flow Logs, DNS e outras fontes) |
| **Inspector** | Há **vulnerabilidades** em EC2, imagens ECR e Lambda? |
| **Macie** | Há **dados sensíveis (PII)** no S3? |
| **Detective** | Qual a **causa raiz** de um achado? |
| **Security Hub** | Qual a visão **agregada** da postura de segurança? |
| **Config** | A **configuração** está em conformidade e como mudou? |
| **CloudTrail** | **Quem fez** qual chamada de API e quando? |
| **Artifact** | Onde estão os **relatórios de conformidade** da AWS? |
| **Audit Manager** | Como coletar evidências para auditorias? |
>> GuardDuty detecta -> EventBridge -> Lambda isola a instância
:::tip
Memorize em trio: **GuardDuty = ameaças**, **Inspector = vulnerabilidades**, **Macie = dados sensíveis**.
:::
`}
],
lab: { title: 'Chaves e segredos', steps: [
'Crie uma customer managed key e leia a key policy',
'Ative a criptografia padrão SSE-KMS com Bucket Key em um bucket',
'Crie um parâmetro SecureString e leia pela CLI',
'Consulte no CloudTrail os eventos de uso da chave',
'Agende a exclusão da chave e apague o resto']},
cards: [
['Detectar PII no S3', 'Amazon Macie'],
['Detectar atividade maliciosa na conta', 'Amazon GuardDuty'],
['Buscar CVEs em EC2 e imagens', 'Amazon Inspector'],
['Bloquear SQL injection', 'AWS WAF'],
['Rotação nativa de segredos', 'AWS Secrets Manager'],
['Quem apagou o recurso?', 'AWS CloudTrail'],
['Como o recurso estava configurado antes?', 'AWS Config'],
['HSM dedicado de um único locatário', 'AWS CloudHSM'],
['Limite direto da operação Encrypt do KMS', '4 KB. Acima disso, envelope encryption.']
],
questions: [
{ d: 1, q: 'Uma aplicação atrás de um ALB sofre tentativas de SQL injection e cross-site scripting. Qual é a solução?', o: ['*Associar um web ACL do AWS WAF ao ALB com regras apropriadas', 'Ativar somente o Shield Standard', 'Adicionar regras Deny no Security Group', 'Habilitar o Amazon Macie'], e: 'O WAF inspeciona a camada 7.' },
{ d: 1, q: 'A equipe precisa descobrir automaticamente quais buckets S3 contêm dados pessoais. Qual serviço usar?', o: ['*Amazon Macie', 'Amazon Inspector', 'Amazon GuardDuty', 'AWS Shield'], e: 'O Macie descobre e classifica dados sensíveis no S3.' },
{ d: 1, q: 'É preciso detectar continuamente sinais de comprometimento, como instâncias falando com servidores de mineração de criptomoedas, sem instalar infraestrutura. O que habilitar?', o: ['*Amazon GuardDuty', 'AWS Config', 'AWS Artifact', 'AWS Certificate Manager'], e: 'O GuardDuty é detecção de ameaças gerenciada.' },
{ d: 1, q: 'A empresa quer varredura automática de vulnerabilidades de software em instâncias EC2 e imagens de contêiner. Qual serviço usar?', o: ['*Amazon Inspector', 'Amazon Macie', 'AWS CloudTrail', 'AWS Firewall Manager'], e: 'O Inspector avalia CVEs e exposição de rede.' },
{ d: 1, q: 'A política exige criptografar um snapshot EBS e compartilhá-lo com outra conta. Qual abordagem funciona?', o: ['*Cifrar com uma customer managed key, permitir a outra conta na key policy e compartilhar o snapshot', 'Cifrar com a chave padrão aws/ebs e compartilhar', 'Tornar o snapshot criptografado público', 'Enviar o material da chave por e-mail'], e: 'Snapshots cifrados com a AWS managed key não podem ser compartilhados entre contas.' },
{ d: 1, q: 'Uma organização com muitas contas precisa aplicar e manter regras do WAF de forma central, inclusive em contas novas. O que usar?', o: ['*AWS Firewall Manager', 'Configuração manual em cada conta', 'Amazon Detective', 'AWS Trusted Advisor'], e: 'O Firewall Manager aplica políticas de segurança em toda a organização.' },
{ d: 1, q: 'Uma empresa crítica quer proteção avançada contra DDoS, acesso a especialistas de resposta e proteção contra custos de escala causados por ataques. O que contratar?', o: ['*AWS Shield Advanced', 'AWS Shield Standard', 'Amazon Inspector', 'Network ACLs'], e: 'Esses benefícios são do Shield Advanced.' },
{ d: 1, q: 'Um bucket deve recusar qualquer acesso que não use TLS. Como fazer?', o: ['*Bucket policy com Deny quando aws:SecureTransport for false', 'Ativar SSE-S3', 'Ativar versionamento', 'Usar Object Lock'], e: 'SSE protege em repouso. A condição aws:SecureTransport controla o transporte.' },
{ d: 1, q: 'Um site em ALB precisa de certificado TLS público com renovação automática e mínimo esforço. O que usar?', o: ['*Certificado público emitido pelo AWS Certificate Manager', 'Certificado autoassinado nas instâncias', 'Certificado importado e renovado manualmente', 'Uma chave KMS no listener'], e: 'Certificados emitidos pelo ACM são renovados automaticamente quando a validação continua válida.' },
{ d: 1, q: 'Os logs de auditoria de todas as contas devem ser centralizados e protegidos contra alteração por administradores das contas membro. Qual é a melhor solução?', o: ['*Uma organization trail do CloudTrail gravando em um bucket de uma conta dedicada de logs, com proteções de acesso', 'Cada conta guarda os logs no próprio disco', 'Usar apenas o Event history do console', 'Enviar logs por e-mail'], e: 'A trilha organizacional centraliza e a conta separada limita quem pode alterar. Validação de integridade e Object Lock reforçam.' }
]});
