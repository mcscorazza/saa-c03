/* Motor do curso: roteamento, renderização, quiz, simulado, flashcards e progresso. */
(function () {
  'use strict';
  const M = COURSE.modules;
  const DOMAINS = {
    1: { name: 'Arquiteturas seguras', w: 30 },
    2: { name: 'Arquiteturas resilientes', w: 26 },
    3: { name: 'Alto desempenho', w: 24 },
    4: { name: 'Custo otimizado', w: 20 }
  };
  const EXAM_MIX = { 1: 20, 2: 17, 3: 15, 4: 13 };

  const ALL_Q = M.flatMap(m => m.questions.map((q, i) => ({ ...q, id: m.id + '-q' + i, mod: m.id })));
  const QMAP = Object.fromEntries(ALL_Q.map(q => [q.id, q]));
  const ALL_CARDS = M.flatMap(m => m.cards.map((c, i) => ({ id: m.id + '-c' + i, mod: m.id, f: c[0], b: c[1] })));

  /* ---------- estado ---------- */
  const KEY = 'saa-c03-progress-v1';
  const fresh = () => ({ lessons: {}, checks: {}, wrong: {}, answered: {}, quiz: {}, cards: {}, exams: [], plan: { weeks: 8, start: '' }, theme: '', exam: null });
  let S = fresh();
  try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* sem armazenamento: segue em memória */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* idem */ } };

  /* ---------- utilitários ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const bar = (v, color) => `<div class="bar"><i style="width:${v}%${color ? ';background:' + color : ''}"></i></div>`;
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
  const modById = id => M.find(m => m.id === id);
  const dtag = d => `<span class="tag d${d}">D${d} · ${DOMAINS[d].name}</span>`;

  /* ---------- mini-markdown ---------- */
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\{\{(.+?)\}\}/g, '<code>$1</code>');
  function md(src) {
    const raw = src.trim().split('\n'), L = raw.map(l => l.trim());
    let out = '', i = 0;
    while (i < L.length) {
      const l = L[i];
      if (!l) { i++; continue; }
      let m;
      if ((m = l.match(/^:::(exam|warn|tip|info|reveal)\s*(.*)$/))) {
        const body = []; i++;
        while (i < L.length && L[i] !== ':::') body.push(raw[i++]);
        i++;
        const titles = { exam: '🎯 Cai na prova', warn: '⚠️ Pegadinha', tip: '💡 Dica', info: 'ℹ️ Saiba' };
        out += m[1] === 'reveal'
          ? `<details class="reveal"><summary>🤔 ${inline(m[2])}</summary>${md(body.join('\n'))}</details>`
          : `<div class="callout ${m[1]}"><b>${titles[m[1]]}${m[2] ? ': ' + inline(m[2]) : ''}</b>${md(body.join('\n'))}</div>`;
        continue;
      }
      if (l.startsWith('>> ')) { out += '<div class="flow">' + l.slice(3).split('->').map(x => `<span>${inline(x.trim())}</span>`).join('<em>→</em>') + '</div>'; i++; continue; }
      if (l === '~~~') {
        const code = []; i++;
        while (i < L.length && L[i] !== '~~~') code.push(raw[i++]);
        i++;
        out += `<pre>${esc(code.join('\n'))}</pre>`;
        continue;
      }
      if (l.startsWith('### ')) { out += `<h4>${inline(l.slice(4))}</h4>`; i++; continue; }
      if (l.startsWith('## ')) { out += `<h3>${inline(l.slice(3))}</h3>`; i++; continue; }
      if (l.startsWith('|')) {
        const rows = [];
        while (i < L.length && L[i].startsWith('|')) rows.push(L[i++].replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim())));
        out += '<div class="tbl"><table><thead><tr>' + rows[0].map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>' +
          rows.slice(1).map(r => '<tr>' + r.map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
        continue;
      }
      if (/^(- |\d+\. )/.test(l)) {
        const ol = /^\d/.test(l), re = ol ? /^\d+\. / : /^- /, items = [];
        while (i < L.length && re.test(L[i])) items.push(`<li>${inline(L[i++].replace(re, ''))}</li>`);
        out += `<${ol ? 'ol' : 'ul'}>${items.join('')}</${ol ? 'ol' : 'ul'}>`;
        continue;
      }
      out += `<p>${inline(l)}</p>`; i++;
    }
    return out;
  }

  /* ---------- progresso ---------- */
  const lessonKey = (m, i) => m.id + '/' + i;
  const modDone = m => m.lessons.filter((_, i) => S.lessons[lessonKey(m, i)]).length;
  const totalLessons = M.reduce((n, m) => n + m.lessons.length, 0);
  const doneLessons = () => M.reduce((n, m) => n + modDone(m), 0);
  function domainStats(d) {
    const qs = ALL_Q.filter(q => q.d === d && q.id in S.answered);
    return { n: qs.length, ok: qs.filter(q => S.answered[q.id]).length };
  }
  function record(q, ok) {
    S.answered[q.id] = ok ? 1 : 0;
    if (ok) delete S.wrong[q.id]; else S.wrong[q.id] = 1;
    save();
  }

  /* ---------- componente de questão ---------- */
  function prepare(q) {
    const opts = shuffle(q.o.map(t => ({ t: t.replace(/^\*/, ''), c: t.startsWith('*') })));
    return { q, opts, need: opts.filter(o => o.c).length, sel: [], done: false, flag: false };
  }
  const isRight = it => it.sel.length === it.need && it.sel.every(i => it.opts[i].c);
  function questionHTML(it, reveal) {
    return `<div>${dtag(it.q.d)}${it.need > 1 ? `<span class="tag">Escolha ${it.need}</span>` : ''}</div>
    <p class="qtext">${inline(it.q.q)}</p>` + it.opts.map((o, i) => {
      let c = it.sel.includes(i) ? 'sel' : '';
      if (reveal) c = o.c ? 'right' : it.sel.includes(i) ? 'wrong' : '';
      return `<button class="opt ${c}" data-o="${i}" ${reveal ? 'disabled' : ''}><b>${'ABCDEF'[i]}</b><span>${inline(o.t)}</span></button>`;
    }).join('') + (reveal ? `<div class="callout ${isRight(it) ? 'tip' : 'warn'}"><b>${isRight(it) ? '✅ Correto' : it.sel.length ? '❌ Incorreto' : '⏭️ Sem resposta'}</b><p>${inline(it.q.e)}</p><p><a href="#/m/${it.q.mod}">Revisar: ${esc(modById(it.q.mod).title)}</a></p></div>` : '');
  }
  function toggle(it, i) {
    if (it.need === 1) it.sel = [i];
    else if (it.sel.includes(i)) it.sel = it.sel.filter(x => x !== i);
    else if (it.sel.length < it.need) it.sel.push(i);
  }

  /* ---------- quiz com correção imediata ---------- */
  function runQuiz(el, questions, title, onEnd) {
    const items = shuffle(questions).map(prepare);
    let n = 0;
    const draw = () => {
      const it = items[n];
      el.innerHTML = `<h1>${esc(title)}</h1><p class="sub">Questão ${n + 1} de ${items.length}</p>${bar(pct(n, items.length))}
        <div class="card">${questionHTML(it, it.done)}
        <div class="row" style="margin-top:14px">${it.done
          ? `<button class="btn primary" data-a="next">${n + 1 < items.length ? 'Próxima →' : 'Ver resultado'}</button>`
          : `<button class="btn primary" data-a="check" ${it.sel.length === it.need ? '' : 'disabled'}>Responder</button>`}</div></div>`;
      $$('.opt', el).forEach(b => b.onclick = () => { toggle(it, +b.dataset.o); draw(); });
      const c = $('[data-a=check]', el); if (c) c.onclick = () => { it.done = true; record(it.q, isRight(it)); draw(); updateNav(); };
      const nx = $('[data-a=next]', el); if (nx) nx.onclick = () => { if (++n < items.length) { draw(); scrollTo(0, 0); } else end(); };
    };
    const end = () => {
      const ok = items.filter(isRight).length, p = pct(ok, items.length);
      if (onEnd) onEnd(p);
      el.innerHTML = `<h1>${esc(title)}</h1><div class="card"><div class="score ${p >= 72 ? 'ok' : 'bad'}">${p}%</div>
      <p>${ok} de ${items.length} corretas. ${p >= 80 ? 'Excelente. Pode seguir em frente.' : p >= 72 ? 'Bom. Revise os erros antes de avançar.' : 'Releia as aulas e refaça o quiz.'}</p>
      <div class="row" style="margin-top:14px"><button class="btn primary" data-a="again">Refazer</button><a class="btn" href="#/erros">Revisar erros</a><a class="btn" href="#/">Início</a></div></div>`;
      $('[data-a=again]', el).onclick = () => runQuiz(el, questions, title, onEnd);
    };
    draw();
  }

  /* ---------- simulado ---------- */
  let ticker = null;
  function buildExam(size) {
    const mini = size < 65;
    let picked = [];
    for (const d of [1, 2, 3, 4]) {
      const want = mini ? Math.round(size * DOMAINS[d].w / 100) : EXAM_MIX[d];
      const pool = shuffle(ALL_Q.filter(q => q.d === d));
      /* prioriza questões nunca respondidas ou erradas */
      pool.sort((a, b) => (S.answered[a.id] === 1) - (S.answered[b.id] === 1));
      picked = picked.concat(pool.slice(0, want));
    }
    const items = shuffle(picked).map(prepare);
    const minutes = mini ? items.length * 2 : 130;
    S.exam = { items: items.map(it => ({ id: it.q.id, opts: it.opts, need: it.need, sel: [], flag: false })), n: 0, end: Date.now() + minutes * 60000, label: mini ? 'Mini simulado' : 'Simulado completo' };
    save();
  }
  function examView(el) {
    if (S.exam && !S.exam.items.every(i => QMAP[i.id])) S.exam = null;
    if (!S.exam) {
      el.innerHTML = `<h1>📝 Simulados</h1><p class="sub">Questões sorteadas com o peso oficial dos domínios, cronômetro e correção só no final.</p>
      <div class="grid"><div class="card"><h3>Completo</h3><p class="muted">65 questões · 130 minutos</p><p><button class="btn primary" data-s="65">Começar</button></p></div>
      <div class="card"><h3>Mini</h3><p class="muted">cerca de 20 questões · 40 minutos</p><p><button class="btn primary" data-s="20">Começar</button></p></div></div>
      <div class="callout info"><b>Sobre a nota</b><p>A AWS usa uma escala de 100 a 1000 (aprovação com 720) que não equivale a percentual direto. Aqui o resultado é o percentual de acertos. Como margem de segurança, busque 80% ou mais. As questões são originais deste curso, não são questões da prova real, e o banco tem ${ALL_Q.length} itens, então elas se repetem entre tentativas.</p></div>
      ${S.exams.length ? '<h2>Histórico</h2><div class="card"><div class="tbl"><table><tr><th>Data</th><th>Tipo</th><th>Acertos</th><th>D1</th><th>D2</th><th>D3</th><th>D4</th></tr>' +
        [...S.exams].reverse().map(x => `<tr><td>${esc(x.date)}</td><td>${esc(x.label)}</td><td class="${x.p >= 72 ? 'ok' : 'bad'}"><b>${+x.p}%</b></td>${[1, 2, 3, 4].map(d => `<td>${+x.dom[d]}%</td>`).join('')}</tr>`).join('') + '</table></div></div>' : ''}`;
      $$('[data-s]', el).forEach(b => b.onclick = () => { buildExam(+b.dataset.s); examView(el); });
      return;
    }
    const E = S.exam;
    const full = x => ({ ...x, q: QMAP[x.id] });
    const finish = () => {
      clearInterval(ticker);
      const items = E.items.map(full);
      const dom = {};
      for (const d of [1, 2, 3, 4]) { const g = items.filter(i => i.q.d === d); dom[d] = pct(g.filter(isRight).length, g.length); }
      items.forEach(i => record(i.q, isRight(i)));
      const ok = items.filter(isRight).length, p = pct(ok, items.length);
      S.exams.push({ date: new Date().toLocaleDateString('pt-BR'), label: E.label, p, dom });
      S.exam = null; save(); updateNav();
      el.innerHTML = `<h1>Resultado · ${esc(E.label)}</h1><div class="card"><div class="score ${p >= 72 ? 'ok' : 'bad'}">${p}%</div><p>${ok} de ${items.length} corretas</p>
      ${[1, 2, 3, 4].map(d => `<p style="margin-top:10px">${dtag(d)} <b>${dom[d]}%</b></p>${bar(dom[d], `var(--d${d})`)}`).join('')}
      <div class="row" style="margin-top:16px"><button class="btn primary" data-a="back">Voltar aos simulados</button></div></div>
      <h2>Gabarito comentado</h2><div class="row"><button class="btn sm on" data-f="wrong">Só os erros</button><button class="btn sm" data-f="all">Todas</button></div><div id="rev"></div>`;
      const rev = mode => { $('#rev', el).innerHTML = items.filter(i => mode === 'all' || !isRight(i)).map(i => `<div class="card" style="margin-top:12px">${questionHTML(i, true)}</div>`).join('') || '<p class="card">Nenhum erro. 🎉</p>'; };
      rev('wrong');
      $$('[data-f]', el).forEach(b => b.onclick = () => { $$('[data-f]', el).forEach(x => x.classList.toggle('on', x === b)); rev(b.dataset.f); });
      $('[data-a=back]', el).onclick = () => examView(el);
      scrollTo(0, 0);
    };
    const draw = () => {
      const it = full(E.items[E.n]);
      el.innerHTML = `<div class="row between"><h1>${esc(E.label)}</h1><span class="timer" id="timer"></span></div>
      <p class="sub">Questão ${E.n + 1} de ${E.items.length}</p><div class="card">${questionHTML(it, false)}
      <div class="row between" style="margin-top:14px"><button class="btn" data-a="prev" ${E.n ? '' : 'disabled'}>← Anterior</button>
      <button class="btn" data-a="flag">${it.flag ? '🚩 Marcada' : '🏳️ Marcar para revisão'}</button>
      <button class="btn primary" data-a="next" ${E.n < E.items.length - 1 ? '' : 'disabled'}>Próxima →</button></div></div>
      <div class="card"><div class="qnav">${E.items.map((x, i) => `<button data-n="${i}" class="${x.flag ? 'flag' : x.sel.length === x.need ? 'ans' : ''} ${i === E.n ? 'cur' : ''}">${i + 1}</button>`).join('')}</div>
      <div class="row between" style="margin-top:14px"><button class="btn sm" data-a="quit">Descartar</button><button class="btn primary" data-a="end">Finalizar prova</button></div></div>`;
      $$('.opt', el).forEach(b => b.onclick = () => { toggle(it, +b.dataset.o); E.items[E.n].sel = it.sel; save(); draw(); });
      $$('[data-n]', el).forEach(b => b.onclick = () => { E.n = +b.dataset.n; draw(); });
      const on = (a, f) => $(`[data-a=${a}]`, el).onclick = f;
      on('prev', () => { E.n--; draw(); });
      on('next', () => { E.n++; draw(); });
      on('flag', () => { E.items[E.n].flag = !E.items[E.n].flag; save(); draw(); });
      on('quit', () => { if (confirm('Descartar este simulado?')) { clearInterval(ticker); S.exam = null; save(); examView(el); } });
      on('end', () => { const left = E.items.filter(x => x.sel.length < x.need).length; if (confirm(left ? `Há ${left} questão(ões) sem resposta completa. Finalizar mesmo assim?` : 'Finalizar a prova?')) finish(); });
      tick();
    };
    const tick = () => {
      const t = $('#timer'); if (!t) return;
      const s = Math.max(0, Math.round((E.end - Date.now()) / 1000));
      t.textContent = `⏱ ${String(s / 3600 | 0)}:${String((s % 3600) / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      t.classList.toggle('low', s < 600);
      if (!s) finish();
    };
    clearInterval(ticker);
    if (Date.now() >= E.end) { finish(); return; }
    ticker = setInterval(tick, 1000);
    draw();
  }

  /* ---------- flashcards (sistema Leitner) ---------- */
  const GAP = [0, 1, 3, 7, 14, 30];
  function cardsView(el, filter = 'all') {
    const pool = ALL_CARDS.filter(c => filter === 'all' || c.mod === filter);
    let queue = shuffle(pool.filter(c => !S.cards[c.id] || S.cards[c.id].due <= today()));
    let turned = false;
    const draw = () => {
      const c = queue[0];
      const mastered = pool.filter(x => S.cards[x.id] && S.cards[x.id].box >= 4).length;
      el.innerHTML = `<h1>🃏 Flashcards</h1><p class="sub">Repetição espaçada: o que você erra volta logo, o que você acerta volta cada vez mais tarde.</p>
      <div class="row between"><select id="fsel"><option value="all">Todos os módulos</option>${M.map(m => `<option value="${m.id}" ${m.id === filter ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}</select>
      <span class="muted">Para hoje: <b>${queue.length}</b> · Dominados: <b>${mastered}/${pool.length}</b></span></div>
      ${c ? `<div class="flip" id="flip" tabindex="0"><div class="flip-inner"><div class="face"><div>${inline(c.f)}<p class="muted" style="font-size:.8rem;margin-top:18px">clique ou tecle espaço para virar</p></div></div><div class="face back"><div>${turned ? inline(c.b) : ''}</div></div></div></div>
      <div class="row" style="justify-content:center"><button class="btn" data-g="0">1 · Errei</button><button class="btn" data-g="1">2 · Difícil</button><button class="btn primary" data-g="2">3 · Sabia</button></div>`
        : `<div class="card" style="margin-top:16px">🎉 Nada pendente neste filtro. Volte amanhã.<p style="margin-top:12px"><button class="btn" id="all">Revisar tudo de novo</button></p></div>`}`;
      $('#fsel', el).onchange = e => cardsView(el, e.target.value);
      if (!c) { $('#all', el).onclick = () => { queue = shuffle(pool); draw(); }; return; }
      const flip = () => { turned = !turned; $('.back div', el).innerHTML = inline(c.b); $('#flip', el).classList.toggle('turned', turned); };
      $('#flip', el).onclick = flip;
      const grade = g => {
        const st = S.cards[c.id] || { box: 0 };
        st.box = g === 0 ? 0 : g === 1 ? Math.max(1, st.box) : Math.min(5, st.box + 1);
        st.due = today() + GAP[st.box];
        S.cards[c.id] = st; save();
        queue.shift(); if (g === 0) queue.splice(Math.min(4, queue.length), 0, c);
        turned = false; draw();
      };
      $$('[data-g]', el).forEach(b => b.onclick = () => grade(+b.dataset.g));
      keyHandler = e => {
        if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
        if (e.code === 'Space') { e.preventDefault(); flip(); }
        if (['1', '2', '3'].includes(e.key)) grade(+e.key - 1);
      };
    };
    keyHandler = null;
    draw();
  }

  /* ---------- treinador de palavras-chave ---------- */
  function trainerView(el) {
    let streak = 0, total = 0, ok = 0, last = -1;
    const T = COURSE.triggers;
    const next = () => {
      let i; do { i = Math.random() * T.length | 0; } while (i === last); last = i;
      const [clue, ans] = T[i];
      const wrong = shuffle([...new Set(T.map(t => t[1]).filter(a => a !== ans))]).slice(0, 3);
      const opts = shuffle([ans, ...wrong]);
      el.innerHTML = `<h1>⚡ Treinador de palavras-chave</h1><p class="sub">Leia o requisito como aparece no enunciado e escolha a solução.</p>
      <p class="muted">Sequência: <b>${streak}</b> 🔥 · Acertos: <b>${ok}/${total}</b></p>
      <div class="card"><p class="qtext">“${esc(clue)}”</p>${opts.map(o => `<button class="opt" data-v="${esc(o)}"><span>${esc(o)}</span></button>`).join('')}
      <div class="row" style="margin-top:12px"><button class="btn primary" id="nx" hidden>Próximo →</button></div></div>`;
      $$('.opt', el).forEach(b => b.onclick = () => {
        const hit = b.dataset.v === ans; total++; ok += hit; streak = hit ? streak + 1 : 0;
        $$('.opt', el).forEach(x => { x.disabled = true; if (x.dataset.v === ans) x.classList.add('right'); });
        if (!hit) b.classList.add('wrong');
        $('#nx', el).hidden = false; $('#nx', el).focus();
      });
      $('#nx', el).onclick = next;
    };
    next();
  }

  /* ---------- páginas ---------- */
  function home(el) {
    const nextM = M.find(m => modDone(m) < m.lessons.length);
    const nextI = nextM ? nextM.lessons.findIndex((_, i) => !S.lessons[lessonKey(nextM, i)]) : 0;
    const ans = Object.keys(S.answered).length, hits = Object.values(S.answered).filter(Boolean).length;
    el.innerHTML = `<div class="hero"><h1>AWS Solutions Architect Associate</h1><p>Curso guiado para a certificação SAA-C03: aulas, laboratórios interativos, quizzes, flashcards e simulados.</p>
    <div class="row">${nextM ? `<a class="btn primary" href="#/m/${nextM.id}/${nextI}">${doneLessons() ? 'Continuar' : 'Começar'}: ${esc(nextM.lessons[nextI].title)} →</a>` : '<a class="btn primary" href="#/simulado">Hora dos simulados →</a>'}<a class="btn" href="#/prova">Como é a prova</a></div></div>
    <div class="grid">
      <div class="card stat"><b>${pct(doneLessons(), totalLessons)}%</b><small>${doneLessons()} de ${totalLessons} aulas concluídas</small>${bar(pct(doneLessons(), totalLessons))}</div>
      <div class="card stat"><b>${pct(hits, ans)}%</b><small>acerto em ${ans} de ${ALL_Q.length} questões vistas</small>${bar(pct(hits, ans), 'var(--ok)')}</div>
      <div class="card stat"><b>${S.exams.length ? S.exams[S.exams.length - 1].p + '%' : '–'}</b><small>último simulado (${S.exams.length} feitos)</small><p><a href="#/simulado">Fazer simulado</a></p></div>
    </div>
    <h2>Desempenho por domínio</h2><div class="card">${[1, 2, 3, 4].map(d => { const s = domainStats(d); return `<div class="row between" style="margin-top:8px"><span>${dtag(d)} <span class="muted">peso ${DOMAINS[d].w}%</span></span><b>${s.n ? pct(s.ok, s.n) + '%' : '–'}</b></div>${bar(pct(s.ok, s.n), `var(--d${d})`)}`; }).join('')}</div>
    <h2>Trilha do curso</h2><div class="grid">${M.map((m, i) => `<a class="card" href="#/m/${m.id}"><div style="font-size:1.8rem">${m.icon}</div><b>${i + 1}. ${esc(m.title)}</b><p class="muted" style="font-size:.86rem">${esc(m.summary)}</p>${bar(pct(modDone(m), m.lessons.length))}<small class="muted">${modDone(m)}/${m.lessons.length} aulas${m.id in S.quiz ? ` · quiz ${S.quiz[m.id]}%` : ''}</small></a>`).join('')}</div>`;
  }

  function moduleView(el, m) {
    const idx = M.indexOf(m);
    el.innerHTML = `<p class="muted">Módulo ${idx + 1} de ${M.length}</p><h1>${m.icon} ${esc(m.title)}</h1><p class="sub">${esc(m.summary)}</p><p>${m.domains.map(dtag).join('')}</p>
    <h2>Aulas</h2><div class="lesson-list">${m.lessons.map((l, i) => `<a href="#/m/${m.id}/${i}" class="${S.lessons[lessonKey(m, i)] ? 'done' : ''}"><span class="dot">${S.lessons[lessonKey(m, i)] ? '✓' : i + 1}</span><span>${esc(l.title)}</span><small class="muted" style="margin-left:auto">${l.min} min</small></a>`).join('')}</div>
    <h2>Fixação</h2><div class="row"><a class="btn primary" href="#/quiz/${m.id}">Quiz do módulo (${m.questions.length})</a><a class="btn" href="#/cards/${m.id}">Flashcards (${m.cards.length})</a></div>
    ${m.lab ? `<h2>🛠️ Mão na massa no console AWS</h2><div class="card checklist"><p><b>${esc(m.lab.title)}</b></p>${m.lab.steps.map((s, i) => checkbox(`lab-${m.id}-${i}`, inline(s))).join('')}<div class="callout warn"><b>⚠️ Cuidado com custos</b><p>Crie um alerta no AWS Budgets antes de começar, confira as condições atuais do Free Tier e apague os recursos ao terminar.</p></div></div>` : ''}`;
    bindChecks(el);
  }
  const checkbox = (k, html) => `<label><input type="checkbox" data-k="${k}" ${S.checks[k] ? 'checked' : ''}><span>${html}</span></label>`;
  const bindChecks = el => $$('[data-k]', el).forEach(c => c.onchange = () => { if (c.checked) S.checks[c.dataset.k] = 1; else delete S.checks[c.dataset.k]; save(); });

  function addToc(body) {
    const hs = $$(':scope > h3', body);
    if (hs.length < 3) return;
    const nav = document.createElement('details');
    nav.className = 'toc'; nav.open = true;
    nav.innerHTML = '<summary>Nesta aula</summary>' + hs.map((h, n) => `<button data-t="${n}">${esc(h.textContent)}</button>`).join('');
    body.prepend(nav);
    $$('[data-t]', nav).forEach(b => b.onclick = () => hs[+b.dataset.t].scrollIntoView());
  }

  function lessonView(el, m, i) {
    const l = m.lessons[i], key = lessonKey(m, i);
    const prev = i ? `#/m/${m.id}/${i - 1}` : `#/m/${m.id}`;
    const nxt = i + 1 < m.lessons.length ? `#/m/${m.id}/${i + 1}` : `#/quiz/${m.id}`;
    el.innerHTML = `<p><a href="#/m/${m.id}">← ${esc(m.title)}</a></p><h1>${esc(l.title)}</h1><p class="sub">Aula ${i + 1} de ${m.lessons.length} · ${l.min} min</p>
    <div class="card lesson-body">${md(l.body)}</div>
    ${l.widget ? `<div class="card"><h3 style="margin-top:0">🧪 Laboratório interativo</h3><div id="widget"></div></div>` : ''}
    <div class="row between"><a class="btn" href="${prev}">← Anterior</a><button class="btn ${S.lessons[key] ? 'on' : ''}" id="done">${S.lessons[key] ? '✓ Concluída' : 'Marcar como concluída'}</button><a class="btn primary" href="${nxt}" id="go">${i + 1 < m.lessons.length ? 'Concluir e avançar →' : 'Concluir e fazer o quiz →'}</a></div>`;
    addToc($('.lesson-body', el));
    if (l.widget) WIDGETS[l.widget].render($('#widget', el));
    $('#done', el).onclick = () => { if (S.lessons[key]) delete S.lessons[key]; else S.lessons[key] = 1; save(); updateNav(); const b = $('#done', el); b.classList.toggle('on', !!S.lessons[key]); b.textContent = S.lessons[key] ? '✓ Concluída' : 'Marcar como concluída'; };
    $('#go', el).onclick = () => { S.lessons[key] = 1; save(); };
  }

  function labsView(el) {
    el.innerHTML = `<h1>🧪 Laboratórios interativos</h1><p class="sub">Simuladores para entender o comportamento dos serviços. São modelos simplificados.</p>` +
      Object.entries(WIDGETS).map(([k, w]) => `<div class="card"><h3 style="margin-top:0">${w.title}</h3><div data-w="${k}"></div></div>`).join('');
    $$('[data-w]', el).forEach(d => WIDGETS[d.dataset.w].render(d));
  }

  function planView(el) {
    const P = S.plan, weeks = COURSE.plans[P.weeks];
    const fmt = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    el.innerHTML = `<h1>🗓️ Plano de estudos</h1><p class="sub">Escolha o ritmo e a data de início. Marque as tarefas conforme avançar.</p>
    <div class="card row"><span>Ritmo:</span>${Object.keys(COURSE.plans).map(w => `<button class="btn sm ${+w === P.weeks ? 'on' : ''}" data-w="${w}">${w} semanas</button>`).join('')}<span style="margin-left:auto">Início: <input type="date" id="start" value="${esc(P.start)}"></span></div>
    ${weeks.map((w, i) => {
      let range = '';
      if (P.start) { const a = new Date(P.start + 'T00:00'); a.setDate(a.getDate() + 7 * i); const b = new Date(a); b.setDate(b.getDate() + 6); range = ` · ${fmt(a)} a ${fmt(b)}`; }
      return `<div class="card checklist"><b>Semana ${i + 1}${range}: ${esc(w.t)}</b>${w.items.map((t, j) => checkbox(`plan-${P.weeks}-${i}-${j}`, inline(t))).join('')}</div>`;
    }).join('')}`;
    $$('[data-w]', el).forEach(b => b.onclick = () => { P.weeks = +b.dataset.w; save(); planView(el); });
    $('#start', el).onchange = e => { P.start = e.target.value; save(); planView(el); };
    bindChecks(el);
  }

  function pageView(el, p) { el.innerHTML = `<h1>${p.title}</h1><div class="card lesson-body">${md(p.body)}</div>`; }

  function errorsView(el) {
    const qs = Object.keys(S.wrong).map(id => QMAP[id]).filter(Boolean);
    if (!qs.length) { el.innerHTML = '<h1>🔁 Caderno de erros</h1><div class="card">Nenhum erro pendente. Questões erradas em quizzes e simulados aparecem aqui até você acertá-las.</div>'; return; }
    el.innerHTML = `<h1>🔁 Caderno de erros</h1><div class="card"><p>Você tem <b>${qs.length}</b> questão(ões) pendente(s). Ao acertar, ela sai do caderno.</p><p style="margin-top:12px"><button class="btn primary" id="go">Praticar erros</button></p></div>`;
    $('#go', el).onclick = () => runQuiz(el, qs, 'Revisão de erros');
  }

  function practiceView(el) {
    el.innerHTML = `<h1>🎲 Prática livre</h1><p class="sub">10 questões sorteadas com correção imediata.</p><div class="grid">
    <div class="card"><b>Todos os domínios</b><p><button class="btn primary" data-d="0">Começar</button></p></div>
    ${[1, 2, 3, 4].map(d => `<div class="card">${dtag(d)}<p class="muted">${ALL_Q.filter(q => q.d === d).length} questões no banco</p><p><button class="btn" data-d="${d}">Começar</button></p></div>`).join('')}</div>`;
    $$('[data-d]', el).forEach(b => b.onclick = () => { const d = +b.dataset.d; runQuiz(el, shuffle(ALL_Q.filter(q => !d || q.d === d)).slice(0, 10), 'Prática livre'); });
  }

  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function searchView(el, term) {
    const t = norm(term);
    const hits = [];
    M.forEach(m => m.lessons.forEach((l, i) => {
      const plain = (l.title + ' ' + l.body).replace(/:::\w*|~~~|###?|\*\*|\{\{|\}\}|\||>>/g, ' ').replace(/\s+/g, ' ');
      const p = norm(plain).indexOf(t);
      if (p >= 0) hits.push({ m, i, l, snip: plain.slice(Math.max(0, p - 60), p + 120) });
    }));
    el.innerHTML = `<h1>🔎 Busca: ${esc(term)}</h1><p class="sub">${hits.length} aula(s)</p>` + hits.map(h => `<a class="card" href="#/m/${h.m.id}/${h.i}"><b>${h.m.icon} ${esc(h.l.title)}</b><p class="muted" style="font-size:.86rem">…${esc(h.snip)}…</p></a>`).join('');
  }

  /* ---------- navegação ---------- */
  const view = document.getElementById('view');
  let keyHandler = null;
  document.addEventListener('keydown', e => { if (keyHandler) keyHandler(e); });

  function updateNav() {
    const h = location.hash || '#/';
    const link = (href, icon, label, extra = '') => `<a href="${href}" class="${h === href || (href !== '#/' && h.startsWith(href + '/')) ? 'active' : ''}"><span>${icon}</span><span>${esc(label)}</span>${extra}</a>`;
    $('#nav').innerHTML = link('#/', '🏠', 'Início') + link('#/plano', '🗓️', 'Plano de estudos') + link('#/prova', '🎓', 'A prova e estratégia') +
      '<h4>Módulos</h4>' + M.map(m => link('#/m/' + m.id, m.icon, m.title, `<span class="pct">${modDone(m) === m.lessons.length ? '✅' : pct(modDone(m), m.lessons.length) + '%'}</span>`)).join('') +
      '<h4>Treinar</h4>' + link('#/labs', '🧪', 'Laboratórios') + link('#/cards', '🃏', 'Flashcards') + link('#/treinador', '⚡', 'Palavras-chave') + link('#/pratica', '🎲', 'Prática livre') + link('#/simulado', '📝', 'Simulados') + link('#/erros', '🔁', 'Caderno de erros', `<span class="pct">${Object.keys(S.wrong).length || ''}</span>`) +
      '<h4>Consulta</h4>' + link('#/cheatsheet', '📋', 'Resumão') + link('#/glossario', '📖', 'Comparativos rápidos');
  }

  function route() {
    clearInterval(ticker); keyHandler = null;
    const [, page = '', a, b] = (location.hash || '#/').split('/');
    const m = a && modById(a);
    if (page === 'm' && m) b !== undefined && m.lessons[+b] ? lessonView(view, m, +b) : moduleView(view, m);
    else if (page === 'quiz' && m) runQuiz(view, ALL_Q.filter(q => q.mod === m.id), 'Quiz: ' + m.title, p => { S.quiz[m.id] = Math.max(p, S.quiz[m.id] || 0); save(); });
    else if (page === 'cards') cardsView(view, m ? m.id : 'all');
    else if (page === 'simulado') examView(view);
    else if (page === 'treinador') trainerView(view);
    else if (page === 'labs') labsView(view);
    else if (page === 'plano') planView(view);
    else if (page === 'erros') errorsView(view);
    else if (page === 'pratica') practiceView(view);
    else if (COURSE.pages[page]) pageView(view, COURSE.pages[page]);
    else home(view);
    updateNav();
    $('#sidebar').classList.remove('open');
    scrollTo(0, 0);
  }

  const applyTheme = () => { document.documentElement.dataset.theme = S.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); };
  $('#theme').onclick = () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); };
  $('#menu').onclick = () => $('#sidebar').classList.toggle('open');
  $('#search').oninput = e => { const v = e.target.value.trim(); if (v.length >= 2) { clearInterval(ticker); keyHandler = null; searchView(view, v); } else if (!v) route(); };
  $('#export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = 'progresso-saa-c03.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('#import').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    try {
      const data = JSON.parse(await e.target.files[0].text());
      if (!data || typeof data.lessons !== 'object') throw new Error('formato');
      S = Object.assign(fresh(), data); save(); applyTheme(); route(); alert('Progresso importado.');
    } catch (err) { alert('Arquivo inválido.'); }
    e.target.value = '';
  };
  addEventListener('hashchange', () => { $('#search').value = ''; route(); });
  applyTheme(); route();
})();
