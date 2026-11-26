COURSE.deepen('edge', {
lessons: [
{ min: 30, body: `
## Aprofundando: como uma consulta é resolvida
>> Cliente -> Resolver recursivo -> Servidor raiz -> Servidor do TLD (.com) -> Servidor autoritativo (Route 53) -> Resposta em cache pelo TTL
| Registro | Conteúdo |
| A / AAAA | IPv4 / IPv6 |
| CNAME | Outro nome |
| MX | Servidores de e-mail |
| TXT | Texto (verificações, SPF) |
| NS | Servidores autoritativos da zona |
| CAA | Quais autoridades podem emitir certificados |
Registrador e DNS são papéis separados: dá para registrar o domínio em um provedor e hospedar a zona no Route 53 apontando os **NS** do registrador para os da hosted zone.
## TTL e migrações
Um TTL alto reduz consultas e custo, mas atrasa mudanças. Antes de migrar, **reduza o TTL** com antecedência maior que o TTL antigo, faça a troca e depois aumente novamente. Registros alias para recursos AWS usam o TTL definido pelo destino.
## Health checks
- Podem monitorar um **endpoint**, outros health checks (**calculated**) ou o estado de um **alarme do CloudWatch**
- Os verificadores ficam na internet. Para recursos **privados**, crie um alarme do CloudWatch e um health check baseado nele
- Em registros alias para ELB, use **Evaluate Target Health**
## Combinando políticas
Políticas podem ser **aninhadas**. Exemplo de ativo/ativo global com failover:
>> Latency (escolhe a Região) -> Weighted (distribui entre pilhas da Região) -> Health checks removem o que falhou
- **Geolocation**: crie um registro **default**, senão usuários sem correspondência não recebem resposta
- **Multivalue**: devolve até 8 registros saudáveis. Não substitui um load balancer
- **Weighted**: a proporção é o peso dividido pela soma. Peso 0 deixa de receber tráfego (se houver outros com peso)
- Se **todos** os registros falharem no health check, o Route 53 tende a responder como se estivessem saudáveis, em vez de não responder
## Split-view DNS
Uma public e uma private hosted zone com o **mesmo nome** devolvem respostas diferentes dentro e fora da VPC. A VPC precisa de {{enableDnsSupport}} e {{enableDnsHostnames}} ativados.
## DNSSEC
O Route 53 suporta assinatura DNSSEC, que protege a **autenticidade das respostas** contra adulteração. Não criptografa as consultas.
` },
{ min: 35, body: `
## Aprofundando: o caminho de uma requisição
>> Viewer -> Edge location -> (Regional edge cache) -> (Origin Shield opcional) -> Origem
Em um **cache hit**, a origem nem é chamada. A meta é aumentar o **cache hit ratio**.
## Cache key
A cache key define quando duas requisições compartilham o mesmo objeto. Quanto mais headers, cookies e query strings entram nela, **menor** o hit ratio.
| Política | Controla |
| Cache policy | O que entra na chave e os TTLs |
| Origin request policy | O que é **enviado à origem** sem necessariamente fazer parte da chave |
| Response headers policy | Headers adicionados à resposta, como os de segurança e CORS |
:::exam
**Hit ratio baixo** costuma vir de headers, cookies ou query strings demais na chave. Inclua só o que **muda a resposta**.
:::
### Behaviors por caminho
| Path | Origem | Cache |
| /static/* | S3 | Longo, com nomes versionados |
| /api/* | ALB | Desativado ou muito curto |
| Default | ALB | Conforme os headers da origem |
O CloudFront também beneficia **conteúdo dinâmico**: termina TLS perto do usuário e reaproveita conexões pela rede da AWS.
## Protegendo uma origem ALB
Para impedir que usuários contornem o CloudFront (e o WAF):
- **VPC origins**, que permitem usar um ALB **privado** como origem
- Ou, com ALB público: Security Group liberando a **managed prefix list do CloudFront** e um **header secreto** validado pela regra do ALB
## Signed URL x presigned URL
| | CloudFront signed URL ou cookie | S3 presigned URL |
| Passa pelo CloudFront | Sim, com cache | Não |
| Quem assina | Chave de um key group do CloudFront | Credenciais IAM |
| Restrições | Validade, IP, caminho com curingas (política customizada) | Validade e operação específica |
## HTTPS em duas pernas
- **Viewer protocol policy**: redirecionar HTTP para HTTPS
- **Origin protocol policy**: HTTPS entre CloudFront e origem, com certificado válido para o nome da origem
## Preço
**Price classes** restringem as edge locations usadas para reduzir custo, em troca de maior latência nas regiões excluídas.
## Global Accelerator por dentro
>> Usuário -> IP anycast -> Edge mais próxima -> Rede global da AWS -> Endpoint group (Região) -> ALB, NLB, EC2 ou Elastic IP
- **Traffic dial** controla a porcentagem de cada Região
- **Endpoint weights** controlam a distribuição dentro do grupo
- **Client affinity** mantém o cliente no mesmo endpoint
- Como os IPs não mudam, o failover **não depende de cache de DNS**
- Há **custom routing accelerator** para mapear usuários a destinos específicos, útil em jogos
` }
],
extra: [{ title: 'Casos resolvidos: DNS e borda', min: 25, body: `
## Caso 1: o cache que não funciona
O hit ratio é de 3%. A distribuição encaminha todos os headers, cookies e query strings na chave. O conteúdo varia apenas pelo parâmetro de idioma.
:::reveal Ver resolução
Criar uma **cache policy** que inclua na chave **somente o parâmetro de idioma**. Se a origem precisar de outros dados para log, use uma origin request policy com cuidado: se a resposta variar por algo que não está na chave, um usuário pode receber o conteúdo de outro.
:::
## Caso 2: failover lento
A empresa usa failover do Route 53, mas parte dos clientes corporativos continua no endpoint antigo por muito tempo.
:::reveal Ver resolução
Clientes e resolvedores podem manter o DNS em cache além do desejado. Se o requisito é **failover rápido e IPs fixos para allowlist**, use **Global Accelerator** com endpoint groups em duas Regiões. Os IPs permanecem os mesmos.
:::
## Caso 3: vídeo por assinatura
Assinantes assistem a vídeos em HLS (milhares de pequenos segmentos). Não assinantes não podem acessar.
:::reveal Ver resolução
**CloudFront com signed cookies** (um cookie autoriza muitos arquivos sem mudar as URLs), bucket **privado com OAC** e, se necessário, geo restriction. Signed URL por segmento seria inviável de gerenciar, e presigned URL do S3 perderia a CDN.
:::
` }],
cards: [
['O que entra na cache key e onde configurar?', 'Headers, cookies e query strings definidos na cache policy.'],
['Cache policy x origin request policy', 'A primeira define a chave e o TTL. A segunda, o que é enviado à origem.'],
['Health check de recurso privado no Route 53', 'Baseado em alarme do CloudWatch.'],
['Controlar percentual por Região no Global Accelerator', 'Traffic dial'],
['Por que criar registro default na política Geolocation?', 'Para responder usuários cuja localização não corresponda a nenhuma regra.'],
['Usar ALB privado como origem do CloudFront', 'CloudFront VPC origins']
],
questions: [
{ d: 3, q: 'Uma distribuição CloudFront tem hit ratio muito baixo. A resposta da origem varia somente pelo parâmetro "lang", mas a cache key inclui todos os cookies, headers e query strings. Qual mudança melhora o desempenho?', o: ['*Configurar a cache policy para incluir na chave apenas o que altera a resposta, ou seja, o parâmetro lang', 'Reduzir o TTL para zero', 'Criar invalidations a cada minuto', 'Usar um NLB como origem'], e: 'Uma chave menor permite que mais requisições compartilhem o mesmo objeto em cache.' },
{ d: 1, q: 'O WAF está associado ao CloudFront, mas atacantes acessam o ALB diretamente pela internet e contornam a proteção. Qual solução remove a exposição pública da origem?', o: ['*Usar um ALB interno como VPC origin do CloudFront', 'Aumentar o TTL do cache', 'Trocar o nome DNS do ALB', 'Habilitar sticky sessions'], e: 'Com VPC origins, o ALB pode ficar privado. Em ALB público, a alternativa é combinar prefix list do CloudFront e header secreto.' },
{ d: 2, q: 'O Route 53 precisa fazer failover com base na saúde de um banco em sub-rede privada, que os verificadores públicos não alcançam. Como fazer?', o: ['*Criar um alarme do CloudWatch sobre uma métrica de saúde e um health check do Route 53 baseado no alarme', 'Expor o banco publicamente', 'Usar apenas TTL zero', 'Criar um CNAME no apex'], e: 'Health checks podem observar alarmes, o que cobre recursos privados sem expô-los.' },
{ d: 2, q: 'Uma empresa tem endpoints em duas Regiões atrás de um AWS Global Accelerator e quer direcionar gradualmente apenas parte do tráfego da Região nova antes de liberar tudo. Qual controle usar?', o: ['*Traffic dial do endpoint group', 'TTL do registro alias', 'Cache policy', 'Security Group dos clientes'], e: 'O traffic dial ajusta a porcentagem de tráfego encaminhada ao grupo regional.' },
{ d: 3, q: 'A origem de uma distribuição global recebe muitas requisições repetidas vindas de diferentes caches regionais. Qual recurso adiciona uma camada central de cache para reduzir a carga na origem?', o: ['*CloudFront Origin Shield', 'S3 Object Lock', 'Route 53 Resolver outbound', 'AWS Shield Advanced'], e: 'O Origin Shield consolida requisições antes da origem, melhorando o aproveitamento do cache.' }
]});
