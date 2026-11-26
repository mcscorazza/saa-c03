/* Laboratórios interativos. Modelos didáticos simplificados. */
const WIDGETS = (function () {
  const $ = (s, el) => el.querySelector(s);
  const select = (id, label, opts) => `<div class="field"><label>${label}</label><select id="${id}">${opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select></div>`;
  const check = (id, label, on) => `<div class="field"><label style="font-weight:500"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label></div>`;
  const out = (el, cls, title, text) => { $('.result', el).className = 'result ' + cls; $('.result', el).innerHTML = `<b class="big">${title}</b>${text}`; };
  const live = (el, fn) => { el.querySelectorAll('input,select').forEach(i => i.oninput = fn); fn(); };

  return {
    iam: {
      title: '🔐 Avaliador de políticas IAM',
      render(el) {
        el.innerHTML = '<p>Uma identidade tenta executar uma ação em um recurso da <b>mesma conta</b>. Ligue e desligue as condições.</p>' +
          check('deny', 'Existe um <b>Deny explícito</b> em alguma política aplicável') +
          check('scp', 'A SCP da organização permite a ação', true) +
          check('pb', 'Há um Permissions Boundary configurado') +
          check('pbok', '…e o boundary permite a ação', true) +
          check('idp', 'A política de identidade (usuário ou role) permite') +
          check('rp', 'A política baseada em recurso permite diretamente ao ARN do usuário IAM') + '<div class="result"></div>';
        live(el, () => {
          const v = id => $('#' + id, el).checked;
          if (v('deny')) return out(el, 'deny', '⛔ Negado', 'Deny explícito sempre vence qualquer Allow.');
          if (!v('scp')) return out(el, 'deny', '⛔ Negado', 'A SCP define o teto de permissões da conta membro. Ela não concede nada, mas pode bloquear até o root da conta membro.');
          if (v('rp')) return out(el, 'good', '✅ Permitido', 'Na mesma conta, uma política de recurso que cita o ARN do <b>usuário IAM</b> concede o acesso por si só, mesmo sem Allow na política de identidade ou no boundary. Para roles e sessões as regras têm nuances. Entre contas, os dois lados precisam permitir.');
          if (!v('idp')) return out(el, 'deny', '⛔ Negado (implícito)', 'Sem nenhum Allow, vale a negação implícita padrão.');
          if (v('pb') && !v('pbok')) return out(el, 'deny', '⛔ Negado', 'O Permissions Boundary limita o máximo que a política de identidade pode conceder.');
          out(el, 'good', '✅ Permitido', 'Há um Allow na política de identidade e nenhuma barreira bloqueia.');
        });
      }
    },
    vpc: {
      title: '🌐 Rastreador de pacotes na VPC',
      render(el) {
        el.innerHTML = '<p>Simule a conectividade de uma instância EC2 e descubra onde o pacote para.</p>' +
          select('dir', 'Cenário', [['in', 'Usuário da internet acessa a aplicação (HTTPS) na EC2'], ['out', 'A EC2 baixa uma atualização da internet'], ['s3', 'A EC2 acessa o Amazon S3 sem passar pela internet']]) +
          select('sub', 'Rota da sub-rede da EC2', [['pub', '0.0.0.0/0 → Internet Gateway'], ['nat', '0.0.0.0/0 → NAT Gateway (em sub-rede pública)'], ['iso', 'Apenas rota local']]) +
          check('ip', 'A EC2 tem IP público ou Elastic IP') + check('gwe', 'Há um Gateway Endpoint do S3 na route table') +
          check('nin', 'NACL permite o tráfego de entrada', true) + check('nout', 'NACL permite o tráfego de saída (inclui portas efêmeras)', true) +
          check('sgin', 'Security Group tem regra de entrada na porta 443') + check('sgout', 'Security Group tem regra de saída liberada', true) +
          '<div class="topo"></div><div class="result"></div>';
        live(el, () => {
          const v = id => $('#' + id, el).checked, dir = $('#dir', el).value, sub = $('#sub', el).value;
          let hops;
          const nacl = (ok, why) => ['NACL', ok, why];
          const both = nacl(v('nin') && v('nout'), 'NACL é stateless: a ida e a volta precisam de regras explícitas.');
          if (dir === 'in') hops = [
            ['Internet', true],
            ['Internet Gateway + rota', sub === 'pub', 'Para receber conexões diretas da internet, a sub-rede precisa de rota para o IGW. Um NAT Gateway não aceita conexões iniciadas de fora.'],
            ['IP público', v('ip'), 'Sem IP público a EC2 não é alcançável diretamente. Na prática, o comum é pôr um ALB público na frente de uma EC2 privada.'],
            both,
            ['Security Group', v('sgin'), 'Security Group nega tudo na entrada por padrão. Falta liberar a 443. A resposta sai automaticamente, pois ele é stateful.'],
            ['EC2', true]];
          else if (dir === 'out') hops = [
            ['EC2', true],
            ['Security Group', v('sgout'), 'Falta regra de saída no Security Group. A resposta voltaria sem regra de entrada, porque ele é stateful.'],
            both,
            ['Route table', sub !== 'iso', 'Só há rota local: não existe caminho para a internet.'],
            sub === 'pub' ? ['IP público + IGW', v('ip'), 'Em sub-rede pública sem IP público, a EC2 não navega. Dê um IP público ou use uma sub-rede privada com NAT.'] : ['NAT Gateway → IGW', true],
            ['Internet', true]];
          else hops = [
            ['EC2', true],
            ['Security Group', v('sgout'), 'Falta regra de saída no Security Group.'],
            both,
            ['Gateway Endpoint', v('gwe'), 'Sem o endpoint, o acesso usaria os endereços públicos do S3 via IGW ou NAT. O Gateway Endpoint mantém o tráfego na rede da AWS e não tem custo adicional.'],
            ['Amazon S3', true]];
          const bad = hops.findIndex(h => !h[1]);
          $('.topo', el).innerHTML = hops.map((h, i) => `<span class="node ${bad < 0 || i < bad ? 'pass' : i === bad ? 'block' : ''}">${h[0]}</span>`).join('→');
          if (bad < 0) out(el, 'good', '✅ Conectado', dir === 's3' ? 'Tráfego privado até o S3. A rota do endpoint (prefix list) é mais específica que 0.0.0.0/0.' : 'Todos os saltos permitem o pacote.');
          else out(el, 'deny', '⛔ Bloqueado em: ' + hops[bad][0], hops[bad][2]);
        });
      }
    },
    s3: {
      title: '🪣 Escolha a classe de armazenamento S3',
      render(el) {
        el.innerHTML = select('freq', 'Padrão de acesso', [['hot', 'Frequente'], ['unk', 'Desconhecido ou variável'], ['month', 'Menos de uma vez por mês'], ['quarter', 'Cerca de uma vez por trimestre'], ['year', 'Uma ou duas vezes por ano, ou quase nunca']]) +
          select('wait', 'Quando precisar do dado, quanto pode esperar?', [['ms', 'Milissegundos'], ['min', 'Minutos a algumas horas'], ['hrs', '12 horas ou mais']]) +
          check('re', 'O dado pode ser recriado facilmente se uma AZ for perdida') + check('lat', 'Preciso de latência de um dígito de milissegundo, na mesma AZ do processamento') + '<div class="result"></div>';
        live(el, () => {
          const f = $('#freq', el).value, w = $('#wait', el).value, re = $('#re', el).checked;
          let r;
          if ($('#lat', el).checked) r = ['S3 Express One Zone', 'Classe de alta performance em uma única AZ, para cargas muito sensíveis à latência (ML, analytics interativo).'];
          else if (f === 'hot') r = ['S3 Standard', 'Sem taxa de recuperação nem duração mínima. Multi-AZ.'];
          else if (f === 'unk') r = ['S3 Intelligent-Tiering', 'Move objetos entre camadas conforme o uso, sem taxa de recuperação. Há uma pequena taxa de monitoramento por objeto.'];
          else if (f === 'month') r = re ? ['S3 One Zone-IA', 'Mais barata que a Standard-IA, mas em uma única AZ. Mínimo de 30 dias.'] : ['S3 Standard-IA', 'Acesso imediato, Multi-AZ, taxa por GB recuperado. Mínimo de 30 dias.'];
          else if (w === 'ms') r = ['S3 Glacier Instant Retrieval', 'Arquivo com leitura em milissegundos. Mínimo de 90 dias.'];
          else if (w === 'hrs' && f === 'year') r = ['S3 Glacier Deep Archive', 'A opção de menor custo. Recuperação padrão em até 12 h (bulk em até 48 h). Mínimo de 180 dias.'];
          else r = ['S3 Glacier Flexible Retrieval', 'Expedited em 1 a 5 min, Standard em 3 a 5 h, Bulk em 5 a 12 h. Mínimo de 90 dias.'];
          out(el, 'good', r[0], r[1]);
        });
      }
    },
    dr: {
      title: '🚑 Estratégias de Disaster Recovery',
      render(el) {
        const S = [
          ['Backup & Restore', '$', 'Horas', 'Horas', 'Só backups copiados para outra região. A infraestrutura é recriada com IaC no desastre.'],
          ['Pilot Light', '$$', 'Minutos', 'Dezenas de minutos', 'Dados replicados e núcleo mínimo ativo (ex.: banco). A computação fica desligada até o desastre.'],
          ['Warm Standby', '$$$', 'Segundos', 'Minutos', 'Cópia funcional em escala reduzida, sempre rodando. No desastre, basta escalar e redirecionar o tráfego.'],
          ['Multi-Site Active/Active', '$$$$', 'Próximo de zero', 'Próximo de zero', 'Duas ou mais regiões atendendo tráfego ao mesmo tempo.']];
        el.innerHTML = '<p>Arraste: quanto menor o RTO e o RPO exigidos, maior o custo.</p><input type="range" min="0" max="3" value="0" aria-label="Estratégia"><div class="row between muted"><small>Mais barato</small><small>Recuperação mais rápida</small></div><div class="result"></div>';
        live(el, () => { const s = S[+$('input', el).value]; out(el, 'good', `${s[0]} · custo ${s[1]}`, `<p><b>RPO</b> (perda de dados): ${s[2]} · <b>RTO</b> (tempo para voltar): ${s[3]}</p><p>${s[4]}</p><p class="muted">Valores são ordens de grandeza e dependem da implementação.</p>`); });
      }
    },
    asg: {
      title: '📈 Auto Scaling com Target Tracking',
      render(el) {
        el.innerHTML = '<p>Ajuste a demanda. O grupo calcula a capacidade para manter a CPU média perto do alvo. Cada instância atende 100 unidades de carga a 100% de CPU.</p>' +
          '<div class="field"><label>Demanda: <span id="lv"></span></label><input type="range" id="load" min="0" max="1200" step="10" value="150"></div>' +
          '<div class="field"><label>CPU alvo: <span id="tv"></span></label><input type="range" id="tg" min="30" max="80" step="5" value="50"></div>' +
          '<div class="row"><label>Mín <input type="number" id="min" value="2" min="1" max="20" style="width:75px"></label><label>Máx <input type="number" id="max" value="12" min="1" max="30" style="width:75px"></label></div><div class="servers"></div><div class="result"></div>';
        live(el, () => {
          const load = +$('#load', el).value, tg = +$('#tg', el).value;
          const min = Math.min(20, Math.max(1, +$('#min', el).value || 1)), max = Math.max(min, Math.min(30, +$('#max', el).value || min));
          const want = Math.ceil(load / tg), n = Math.max(min, Math.min(max, want)), cpu = Math.round(load / n);
          $('#lv', el).textContent = load; $('#tv', el).textContent = tg + '%';
          $('.servers', el).innerHTML = Array.from({ length: n }, () => `<div class="${cpu > 80 ? 'hot' : ''}">🖥️</div>`).join('');
          out(el, cpu > 80 ? 'deny' : 'good', `${n} instância(s) · CPU média ${Math.min(cpu, 100)}%`, want > max ? 'O grupo bateu no <b>máximo</b>. Há risco de degradação.' : want < min ? 'A capacidade <b>mínima</b> mantém a alta disponibilidade mesmo com pouca carga.' : 'A capacidade desejada acompanha a demanda. No serviço real há tempo de warm-up e o scale-in é mais conservador.');
        });
      }
    },
    sqs: {
      title: '📬 Simulador SQS: visibility timeout e DLQ',
      render(el) {
        let q = [], dlq = [], log = [], seq = 0;
        el.innerHTML = '<p>Envie mensagens e consuma uma por vez. Se o consumidor falhar (não apagar), a mensagem reaparece quando o visibility timeout expira. Após 3 recebimentos sem sucesso, vai para a DLQ.</p>' +
          '<div class="row"><button class="btn sm primary" data-a="send">Enviar mensagem</button><button class="btn sm" data-a="recv">Receber</button><button class="btn sm" data-a="ok">Processar com sucesso (apagar)</button><button class="btn sm" data-a="to">Expirar visibility timeout (falha)</button></div>' +
          '<p style="margin-top:10px"><b>Fila principal</b></p><div class="msgs" id="q"></div><p><b>Dead-Letter Queue</b></p><div class="msgs" id="d"></div><div class="log"></div>';
        const draw = () => {
          $('#q', el).innerHTML = q.map(m => `<span class="msg ${m.hid ? 'hidden-msg' : ''}">#${m.id} ${m.hid ? '(invisível, em processamento)' : ''} · rx ${m.rx}</span>`).join('') || '<span class="muted">vazia</span>';
          $('#d', el).innerHTML = dlq.map(m => `<span class="msg">#${m.id}</span>`).join('') || '<span class="muted">vazia</span>';
          $('.log', el).innerHTML = log.slice(-30).reverse().join('<br>') || 'Eventos aparecem aqui.';
        };
        const act = {
          send() { q.push({ id: ++seq, rx: 0, hid: false }); log.push(`SendMessage #${seq}`); },
          recv() { const m = q.find(x => !x.hid); if (!m) return log.push('ReceiveMessage: nada visível'); m.hid = true; m.rx++; log.push(`ReceiveMessage #${m.id}: fica invisível para outros consumidores`); },
          ok() { const m = q.find(x => x.hid); if (!m) return log.push('Nenhuma mensagem em processamento'); q = q.filter(x => x !== m); log.push(`DeleteMessage #${m.id}`); },
          to() { const m = q.find(x => x.hid); if (!m) return log.push('Nenhuma mensagem em processamento'); m.hid = false; if (m.rx >= 3) { q = q.filter(x => x !== m); dlq.push(m); log.push(`#${m.id} excedeu maxReceiveCount=3: movida para a DLQ`); } else log.push(`#${m.id} voltou a ficar visível: pode ser processada de novo (por isso o consumidor deve ser idempotente)`); }
        };
        el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { act[b.dataset.a](); draw(); });
        draw();
      }
    },
    compute: {
      title: '💰 Modelo de compra de computação',
      render(el) {
        el.innerHTML = select('w', 'Perfil da carga', [['steady', 'Estável, 24x7, por 1 a 3 anos'], ['spiky', 'Imprevisível, curta, não pode ser interrompida'], ['batch', 'Tolerante a interrupção (batch, CI, processamento distribuído)'], ['res', 'Precisa de capacidade garantida em uma AZ para um evento'], ['lic', 'Licença por socket ou core (BYOL), ou exigência de hardware físico exclusivo']]) +
          check('flex', 'Quero liberdade para trocar de família, região ou migrar para Fargate/Lambda') + '<div class="result"></div>';
        live(el, () => {
          const w = $('#w', el).value, f = $('#flex', el).checked;
          const r = { steady: f ? ['Compute Savings Plans', 'Compromisso em US$/hora. Vale para EC2, Fargate e Lambda, em qualquer região e família. Desconto de até 66%.'] : ['EC2 Instance Savings Plans ou Reserved Instances Standard', 'Desconto de até 72% comprometendo-se com uma família em uma região.'], spiky: ['On-Demand', 'Sem compromisso e sem interrupção por preço.'], batch: ['Spot Instances', 'Até 90% de desconto. A AWS pode retomar a capacidade com aviso de 2 minutos.'], res: ['On-Demand Capacity Reservation', 'Garante capacidade em uma AZ sem prazo obrigatório. Cobra mesmo ociosa; combine com Savings Plans para obter desconto.'], lic: ['Dedicated Host', 'Servidor físico exclusivo com visibilidade de sockets e cores.'] }[w];
          out(el, 'good', r[0], r[1]);
        });
      }
    },
    db: {
      title: '🗄️ Qual banco de dados?',
      render(el) {
        const R = {
          sql: ['Amazon RDS', 'Relacional gerenciado (MySQL, PostgreSQL, MariaDB, Oracle, SQL Server, Db2).'],
          aur: ['Amazon Aurora', 'Compatível com MySQL e PostgreSQL, com 6 cópias em 3 AZs e até 15 réplicas.'],
          sls: ['Aurora Serverless v2', 'Relacional que ajusta a capacidade automaticamente para carga variável.'],
          kv: ['DynamoDB', 'Chave-valor e documento, serverless, latência de milissegundos em qualquer escala.'],
          cache: ['ElastiCache (Valkey, Redis OSS ou Memcached)', 'Cache em memória com latência abaixo de 1 ms. Para microssegundos só no DynamoDB, use DAX.'],
          dw: ['Amazon Redshift', 'Data warehouse colunar para OLAP.'],
          graph: ['Amazon Neptune', 'Grafos: redes sociais, fraude, recomendação.'],
          doc: ['Amazon DocumentDB', 'Documentos com compatibilidade MongoDB.'],
          ts: ['Amazon Timestream', 'Séries temporais. Verifique a disponibilidade atual do modo para novos clientes.'],
          cas: ['Amazon Keyspaces', 'Compatível com Apache Cassandra.']
        };
        el.innerHTML = select('n', 'Qual é a necessidade principal?', [['sql', 'SQL tradicional, migração de banco existente'], ['aur', 'SQL com alta disponibilidade e desempenho nativos da nuvem'], ['sls', 'SQL com carga intermitente ou imprevisível'], ['kv', 'Chave-valor em escala massiva, serverless'], ['cache', 'Cache de leituras e sessões'], ['dw', 'Analytics com consultas complexas em grandes volumes'], ['graph', 'Relacionamentos altamente conectados'], ['doc', 'Aplicação MongoDB'], ['cas', 'Aplicação Cassandra'], ['ts', 'Métricas de IoT ao longo do tempo']]) + '<div class="result"></div>';
        live(el, () => { const r = R[$('#n', el).value]; out(el, 'good', r[0], r[1]); });
      }
    }
  };
})();
