COURSE.deepen('ha', {
lessons: [
{ min: 30, body: `
## Aprofundando: anatomia de um load balancer
>> Listener (porta e protocolo) -> Regras (ALB) -> Target group (com health check) -> Targets
- No ALB, as regras são avaliadas por **prioridade** e podem encaminhar, redirecionar (ex.: HTTP para HTTPS), responder com valor fixo ou autenticar
- **Weighted target groups** permitem canary e blue/green dentro do mesmo ALB
- **Autenticação nativa** no listener HTTPS integra com Cognito ou um IdP OIDC
- O ALB precisa de sub-redes em **pelo menos duas AZs**
## Health checks
| Parâmetro | Efeito |
| Interval | Frequência |
| Timeout | Quanto esperar a resposta |
| Healthy threshold | Sucessos seguidos para voltar |
| Unhealthy threshold | Falhas seguidas para sair |
Um alvo leva cerca de intervalo x limiar para ser retirado. Com 30 s e 3 falhas, são cerca de 90 s.
### Health check raso ou profundo?
Um endpoint que testa também o banco parece mais completo, mas, se o banco falhar, **todas** as instâncias ficam não saudáveis e o ASG pode substituí-las em massa sem resolver nada. Em geral, o health check do load balancer deve refletir a saúde **daquela instância**, e dependências são monitoradas por alarmes.
## Cross-zone na prática
Cenário: AZ A com 2 alvos e AZ B com 8, e o DNS divide o tráfego 50/50 entre os nós.
| Cross-zone | Cada alvo em A | Cada alvo em B |
| Desligado | 25% | 6,25% |
| Ligado | 10% | 10% |
No ALB vem ligado (pode ser ajustado no target group). No NLB e no GWLB vem **desligado** por padrão, e ligá-lo no NLB gera cobrança de tráfego entre AZs.
## Preservação do IP de origem
- **ALB**: o alvo vê o IP do ALB. O cliente aparece em X-Forwarded-For
- **NLB**: pode **preservar o IP do cliente** conforme o tipo de alvo e a configuração. Há também o **Proxy Protocol v2**
- NLB suporta Security Groups quando eles são associados na criação
## TLS
| Modo | Onde termina | Observação |
| Offload | No load balancer | Menos CPU nos alvos |
| Reencrypt | Termina no LB e abre novo TLS até o alvo | Criptografia nos dois trechos |
| Passthrough (NLB com listener TCP) | No alvo | O LB não vê o conteúdo |
O ALB suporta **mutual TLS** para autenticar clientes por certificado.
## Erros HTTP que ajudam no diagnóstico
| Código | Pista comum |
| 502 | O alvo respondeu de forma inválida ou fechou a conexão |
| 503 | Sem alvos registrados ou disponíveis |
| 504 | O alvo demorou além do tempo limite ou a conexão não se completou (SG, aplicação lenta) |
` },
{ min: 30, body: `
## Aprofundando: como o target tracking calcula
A política cria e gerencia os alarmes do CloudWatch. A ideia aproximada é:
~~~
capacidade nova = capacidade atual x (métrica atual / alvo)
4 instâncias x (90% / 50%) = 7,2 -> 8 instâncias
~~~
Isso funciona quando a métrica é **inversamente proporcional à capacidade**: se dobrar instâncias, cada uma fica com cerca de metade. Boas métricas: CPU média e requisições por alvo ({{ALBRequestCountPerTarget}}). Má métrica: total de requisições do load balancer, que não muda ao adicionar instâncias.
## Backlog por instância: exemplo
- Cada mensagem leva 4 s, então uma instância processa 1 por vez
- A latência aceitável na fila é 120 s
- **Backlog aceitável por instância** = 120 / 4 = **30 mensagens**
- Com 1.500 mensagens na fila: 1.500 / 30 = **50 instâncias**
Publique essa métrica (ou use metric math) e aplique target tracking com alvo 30.
## Tempos que influenciam a escala
| Configuração | Função |
| Health check grace period | Ignora falhas de saúde enquanto a instância sobe |
| Default instance warmup | Quando as métricas da instância nova passam a contar |
| Cooldown | Pausa usada principalmente em simple scaling |
| Deregistration delay | Conclui requisições em andamento (padrão de 300 s no ELB) |
## Política de término
Na política padrão, o ASG procura primeiro **equilibrar as AZs** e depois considera fatores como a versão mais antiga do launch template e a proximidade da próxima hora de cobrança. **Scale-in protection** protege instâncias com trabalho em andamento.
## Outros detalhes
- Várias políticas ativas: no scale-out, vale a que pedir **mais capacidade**
- O ASG **rebalanceia** AZs, lançando antes de terminar quando possível
- **Standby** retira uma instância de serviço para depuração
- Suspender processos (como ReplaceUnhealthy) ajuda a investigar sem que a instância seja trocada
- **Maintenance policy** e **instance refresh** controlam quanto da frota fica saudável durante atualizações
` },
{ min: 25, body: `
## Aprofundando: padrões de resiliência
| Padrão | Problema que resolve |
| Retry com backoff exponencial e jitter | Falhas transitórias sem tempestade de retentativas |
| Timeout curto | Evita acumular threads presas |
| Circuit breaker | Para de chamar uma dependência que está falhando |
| Fila como amortecedor | Picos e indisponibilidade do consumidor |
| Idempotência | Retentativas sem efeitos duplicados |
| Degradação graciosa | Mantém o essencial quando um componente falha |
| Bulkhead e arquitetura em células | Limita o raio de impacto |
### Por que o jitter
Se mil clientes falham ao mesmo tempo e todos tentam de novo em exatamente 1 s, 2 s e 4 s, a dependência recebe ondas sincronizadas. O **jitter** adiciona aleatoriedade e espalha a carga.
## Estratégias de deploy
| Estratégia | Rollback | Capacidade extra |
| Rolling | Lento | Pouca |
| Blue/green | Rápido, redirecionando o tráfego | Dobro durante a troca |
| Canary | Rápido, com impacto limitado | Pequena |
Com ALB, blue/green pode usar dois target groups. Com Route 53 ponderado, a troca depende de TTL de DNS. O **CodeDeploy** automatiza essas estratégias para EC2, Lambda e ECS.
## Zonal shift
O **Amazon Application Recovery Controller** permite afastar temporariamente o tráfego de uma AZ com problemas (zonal shift e zonal autoshift). Isso só funciona bem se as outras AZs tiverem **capacidade suficiente**.
` }
],
extra: [{ title: 'Casos resolvidos: escala e resiliência', min: 30, body: `
## Caso 1: instâncias saudáveis e site fora
Todas as instâncias foram substituídas repetidamente durante uma indisponibilidade de 10 minutos do banco. O health check chama uma rota que consulta o banco.
:::reveal Ver resolução
O health check **profundo** acoplou a saúde de cada instância ao banco. A substituição em massa não corrige o banco e ainda atrasa a recuperação. Separe a verificação de **vida da aplicação** (usada pelo ELB e ASG) do monitoramento de dependências (alarmes), e faça a aplicação degradar com elegância.
:::
## Caso 2: capacidade para perder uma AZ
Em pico são necessárias 12 instâncias. Compare 2 e 3 AZs sem depender de lançar instâncias durante a falha.
:::reveal Ver resolução
Com 2 AZs: 12 em cada, **24** no total (100% de folga). Com 3 AZs: 6 em cada, **18** no total (50% de folga). Com 4 AZs: 4 em cada, **16**. Mais AZs reduzem o excedente, ao custo de eventual tráfego entre AZs e complexidade.
:::
## Caso 3: workers que terminam no meio do trabalho
No scale-in, o ASG termina workers processando vídeos de 20 minutos.
:::reveal Ver resolução
Opções complementares: o worker ativa **scale-in protection** enquanto processa e desativa ao ficar ocioso. Um **lifecycle hook** permite concluir ou salvar o estado antes do término, estendendo o tempo com heartbeats. A fila com visibility timeout adequado (estendido durante o processamento) garante que o trabalho volte se a instância sumir.
:::
` }],
cards: [
['Cross-zone: padrão no ALB e no NLB', 'ALB ligado. NLB desligado.'],
['Cálculo do backlog aceitável por instância', 'Latência aceitável dividida pelo tempo de processamento por mensagem.'],
['503 e 504 no ALB', '503: sem alvos disponíveis. 504: alvo demorou demais ou conexão não se completou.'],
['Por que usar jitter?', 'Para evitar ondas sincronizadas de retentativas.'],
['Métrica ideal para target tracking', 'Uma que diminua proporcionalmente ao adicionar capacidade, como requisições por alvo.'],
['Proteger instância ocupada no scale-in', 'Scale-in protection (e lifecycle hooks no término).']
],
questions: [
{ d: 3, q: 'Cada worker processa uma mensagem em 4 segundos, uma por vez. O tempo máximo aceitável de espera na fila é de 2 minutos. Em um target tracking baseado em backlog por instância, qual valor-alvo é adequado?', o: ['*30 mensagens por instância', '4 mensagens por instância', '120 mensagens por instância', '480 mensagens por instância'], e: '120 segundos divididos por 4 segundos resultam em 30 mensagens por instância.' },
{ d: 2, q: 'Durante uma falha curta de um serviço de terceiros, milhares de clientes refazem as chamadas ao mesmo tempo e prolongam a indisponibilidade. Qual técnica reduz esse problema?', o: ['*Backoff exponencial com jitter e limite de tentativas', 'Retentativas imediatas e infinitas', 'Aumentar o timeout para uma hora', 'Sticky sessions'], e: 'Backoff reduz a frequência e o jitter dessincroniza os clientes. O limite evita sobrecarga indefinida.' },
{ d: 2, q: 'Em pico, uma aplicação precisa de 12 instâncias e deve suportar a perda de uma AZ sem lançar capacidade durante o evento. Usando 3 AZs com distribuição uniforme, qual é o número mínimo total?', o: ['*18', '12', '15', '24'], e: 'As duas AZs restantes precisam somar 12, ou seja, 6 por AZ: 18 no total.' },
{ d: 1, q: 'Um serviço precisa de criptografia TLS de ponta a ponta em que o balanceador NÃO descriptografe o tráfego, pois o certificado e a chave privada devem ficar somente nos servidores. O que usar?', o: ['*Network Load Balancer com listener TCP na porta 443 (passthrough)', 'Application Load Balancer com certificado ACM', 'ALB com redirecionamento HTTP', 'NLB com listener TLS que termina a sessão'], e: 'O listener TCP apenas encaminha os bytes, e o TLS termina nos alvos. ALB e listener TLS terminam a conexão no balanceador.' },
{ d: 3, q: 'Uma equipe quer escalar um serviço web atrás de um ALB para que cada instância receba cerca de 1.000 requisições por minuto. Qual métrica usar no target tracking?', o: ['*ALBRequestCountPerTarget', 'Total de requisições do ALB', 'NetworkPacketsIn do ALB inteiro', 'Número de instâncias em serviço'], e: 'A métrica por alvo cai quando se adiciona capacidade, que é o que o target tracking precisa.' },
{ d: 2, q: 'Uma nova versão deve receber inicialmente 5% do tráfego, com possibilidade de reversão rápida e sem depender do TTL de DNS. A aplicação está atrás de um ALB. O que fazer?', o: ['*Usar dois target groups com pesos no listener do ALB', 'Usar Route 53 simple routing', 'Atualizar todas as instâncias de uma vez', 'Criar um segundo NAT Gateway'], e: 'Pesos entre target groups são aplicados no próprio ALB e podem ser alterados rapidamente.' }
]});
