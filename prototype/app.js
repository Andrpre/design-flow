{
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'design-flow-prototype-1';
  // reached — докуда дошла задача, view — какой этап открыт, saved — решение на доске записано и ждёт «продолжай» в чате.
  const start = (reached) => ({ task: 'main', reached, view: reached, saved: false, answered: reached > 0, pick: null, borrow: [], why: {}, reject: '', rejecting: false, rejected: false, marks: {}, reasons: {}, active: 'f1', round: 1, shot: 1, edits: {}, cmyk: false, done: false, brandAdded: false, chat: false });
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* хранилище недоступно */ }
  if (!s || !(s.reached >= 0)) s = start(1);
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* не страшно */ } };

  // Контраст считаем по-настоящему, чтобы цифра в замечании совпадала со снимком.
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const onWhite = (h) => (1.05 / (lum(h) + .05)).toFixed(1).replace('.', ',');
  const fact = (x) => x.replace('@LOW', onWhite('#a3a3a0')).replace('@HIGH', onWhite('#5c5c58'));

  const dir = () => DIRS[s.pick];
  const others = () => Object.keys(DIRS).filter((k) => k !== s.pick);
  const fixed = () => Object.fromEntries(FINDINGS.filter((f) => s.marks[f.id] === 'fix').map((f) => [f.id, true]));
  const allMarked = () => FINDINGS.every((f) => s.marks[f.id]);
  const allEdits = () => EDITS.every((e) => s.edits[e.id]);
  const btn = (act, label, cls = '', attrs = '') => `<button class="btn ${cls}" data-act="${act}" id="b-${act}" ${attrs}>${label}</button>`;
  const where = (path, text) => `<p class="where"><code>${path}</code> ${text}</p>`;
  const reply = () => EDITS.map((e) => ({ do: ACCEPT, ask: ASK, no: REFUSE }[s.edits[e.id]] || {})[e.id]).filter(Boolean).join('\n');

  const STATUS = () => {
    if (s.done) return ['Готово', 'done', 'Задача завершена'];
    if (s.rejected) return ['Работает ИИ', 'ai', 'Ищет новые направления'];
    if (s.saved) return ['Ваш ход', 'you', 'Напишите ИИ «продолжай»'];
    return ['Ваш ход', 'you', ['Ответьте на вопросы и согласуйте бриф', 'Выберите направление', 'Нарисуйте макет', s.round === 2 ? 'Посмотрите, что изменилось' : 'Ответьте на замечания', 'Разберите правки заказчика', 'Проверьте комплект файлов'][s.reached]];
  };

  // Строка внизу: что записано и как передать ход ИИ.
  const bar = (text, act, label, ok = true) => s.view !== s.reached || s.done ? '' : s.saved
    ? `<div class="bar"><p><b>Записано в папку задачи.</b> Дальше ИИ ждёт слова «продолжай» в чате.</p>${btn('go', 'Продолжай', 'main')}</div>`
    : `<div class="bar"><p>${text}</p>${btn(act, label, 'main', ok ? '' : 'disabled')}</div>`;

  const SCREENS = [
    () => `<div class="two">
        <section><h2>Что делаем</h2>
          <p class="lead">Страница и афиша, чтобы зрители «Орбиты» купили зимний абонемент до 31 января.</p>
          <ol class="reqs">${REQS.map(([k, v]) => `<li><b>${k}</b>${v}</li>`).join('')}</ol></section>
        <section><h2>По какому вкусу судим</h2>
          <dl class="taste"><dt>Так</dt><dd>Поздний сеанс: тихо, но ждёшь начала</dd><dd>Афиши 60-х: одна мысль, крупная форма</dd>
          <dt class="not">Не так</dt><dd>Распродажа: взрывы, проценты, таймер</dd><dd>Стриминг: сетка из постеров</dd></dl></section>
      </div>
      <section><h2>Вопросы первого раунда</h2><ul class="qs">${QUESTIONS.map((q) => `<li><b>${q.q}</b><span>${s.answered ? `${q.a}${q.own ? ' <em>ваш вариант</em>' : ''}` : `Совет ИИ. ${q.rec}`}</span></li>`).join('')}</ul></section>
      ${bar(s.answered ? 'Все вопросы закрыты. Проверьте, что в брифе нет лишнего.' : 'Осталось три ответа. Отвечать нужно в чате, можно на всё сразу.', s.answered ? 'okbrief' : 'answer', s.answered ? 'Согласовать бриф' : 'Ответить в чате')}
      ${where('brief.md', 'Бриф, ответы и критерии вкуса.')}`,

    () => {
      if (s.rejected) return `<section class="empty"><h2>ИИ ищет новые направления</h2><p>Причина записана${s.reject.trim() ? `: «${esc(s.reject.trim())}»` : ''}. Старые три сохранены, чтобы к ним не возвращаться случайно.</p><p class="muted">Второй круг в прототипе не нарисован.</p>${btn('unreject', 'Вернуться к трём направлениям')}</section>`;
      const locked = s.reached > 1 || s.saved;
      return `<div class="dirs">${Object.entries(DIRS).map(([k, d]) => `<article class="${s.pick ? (s.pick === k ? 'on' : 'off') : ''}">
          <button class="pic" data-zoom="${k}" aria-label="Открыть «${d.name}» крупно">${Art.direction(k, 'Направление «' + d.name + '»')}</button>
          <h2>${d.name}</h2><p>${d.idea}</p>
          <p class="pm"><b>Сильное</b> ${d.plus}</p><p class="pm"><b>Риск</b> ${d.risk}</p>
          ${locked ? `<p class="tag">${s.pick === k ? 'Выбрано' : 'Не выбрано'}</p>` : `<button class="btn ${s.pick === k ? 'main' : ''}" data-pick="${k}" aria-pressed="${s.pick === k}">${s.pick === k ? 'Выбрано' : 'Выбрать'}</button>`}
        </article>`).join('')}</div>
      ${s.pick ? `<section class="decide"><h2>Берём «${dir().name}»</h2>
          ${others().map((k) => `<div class="from"><h3>Из «${DIRS[k].name}»</h3>
            <div><div class="chips">${DIRS[k].borrow.map((b) => { const id = k + ':' + b, on = s.borrow.includes(id); return `<button class="chip" data-borrow="${id}" aria-pressed="${on}" ${locked ? 'disabled' : ''}>${on ? 'Берём: ' : ''}${b}</button>`; }).join('')}</div>
            <label for="why-${k}">Почему не оно целиком</label><input id="why-${k}" data-why="${k}" value="${esc(s.why[k] || '')}" placeholder="Можно не заполнять" ${locked ? 'disabled' : ''}></div></div>`).join('')}</section>` : ''}
      ${s.rejecting && !s.pick ? `<section class="decide"><h2>Что не так со всеми тремя?</h2><label for="reject">Одной фразой, ИИ учтёт это в новых</label><textarea id="reject" rows="3">${esc(s.reject)}</textarea><div class="row">${btn('sendreject', 'Искать дальше', 'main')}${btn('cancelreject', 'Отмена')}</div></section>` : ''}
      ${!s.pick && !s.rejecting ? `<p class="none">${btn('reject', 'Ни одно не подходит')}</p>` : ''}
      ${s.pick ? bar('Причины и заимствования попадут в историю решений.', 'okdir', 'Закрепить выбор') : ''}
      ${where('directions/', 'Три наброска, выбор и причины отказа.')}`;
    },

    () => `<div class="split"><div class="shot small">${Art.direction(s.pick, 'Выбранное направление')}</div>
        <section><h2>Рисуете вы</h2><p class="lead">Откройте свой редактор. ИИ не меняет макет, пока вы сами не попросите.</p>
          <h3>Опора</h3><ul class="plain"><li>Направление «${dir().name}»</li>${s.borrow.map((b) => `<li>${esc(b.split(':')[1])}, из «${DIRS[b.split(':')[0]].name}»</li>`).join('')}</ul>
          <h3>Не забыть</h3><ul class="plain">${REQS.slice(0, 4).map((r) => `<li>${r[1]}</li>`).join('')}</ul>
          <h3>Можно поручить в чате</h3><ul class="plain"><li>Тексты для страницы и поста</li><li>Список форматов и размеров</li><li>Состояния кнопки и ошибки оплаты</li></ul></section></div>
      ${bar('Когда макет готов, отдайте ссылку или снимок на проверку.', 'oklayout', 'Макет готов')}
      ${where('layout.md', 'Ссылка на макет и последний снимок.')}`,

    () => {
      const v2 = s.round === 2 && s.shot === 2, locked = s.round === 2 || s.saved || s.reached > 3;
      return `<div class="split"><div class="shot">
          ${s.round === 2 ? `<div class="seg" role="group" aria-label="Версия снимка">${[1, 2].map((v) => `<button data-shot="${v}" aria-pressed="${s.shot === v}">${v === 1 ? 'Было' : 'Стало'}</button>`).join('')}</div>` : ''}
          <div class="canvas">${Art.page(s.pick, v2 ? fixed() : {}, {}, 'Снимок макета страницы')}
          ${FINDINGS.map((f, i) => v2 && s.marks[f.id] === 'fix' ? '' : `<button class="pin ${s.marks[f.id] || ''}" data-pin="${f.id}" aria-pressed="${s.active === f.id}" aria-label="Замечание ${i + 1}: ${f.title}" style="left:${f.x / 3.6}%;top:${f.y / 7.6}%">${i + 1}</button>`).join('')}</div></div>
        <section><h2>${s.round === 2 ? 'Перепроверка' : 'Измерено или сверено с брифом'}</h2>
          ${s.round === 2 ? `<p>${Object.keys(fixed()).length ? `Исправлено: ${Object.keys(fixed()).length}. Рядом ничего не сломалось.` : 'Вы оставили всё как есть. Новых замечаний нет.'}</p>` : ''}
          <ol class="finds">${FINDINGS.map((f) => { const m = s.marks[f.id]; return `<li class="${s.active === f.id ? 'on' : ''}" data-find="${f.id}">
            <p class="meta">${f.kind} · ${f.weight}</p><h3>${f.title}</h3><p>${fact(f.fact)}</p><p>${fact(f.fix)}</p>
            ${locked ? `<p class="tag">${m === 'fix' ? (s.round === 2 || s.reached > 3 ? 'Исправлено' : 'Правлю') : 'Так задумано'}${m === 'keep' && s.reasons[f.id] ? ': ' + esc(s.reasons[f.id]) : ''}</p>`
              : `<div class="row"><button class="btn" data-mark="${f.id}:fix" aria-pressed="${m === 'fix'}">Правлю</button><button class="btn" data-mark="${f.id}:keep" aria-pressed="${m === 'keep'}">Так задумано</button></div>
              ${m === 'keep' ? `<label for="r-${f.id}">Почему, чтобы ИИ не поднимал это снова</label><input id="r-${f.id}" data-reason="${f.id}" value="${esc(s.reasons[f.id] || '')}">` : ''}`}</li>`; }).join('')}</ol>
          <h2>Судить вам</h2><p class="muted">Это вкус. ИИ только напоминает о вопросе.</p><ul class="plain">${EYE.map((e) => `<li>${e}</li>`).join('')}</ul></section></div>
      ${s.round === 2 ? bar('Макет можно показывать заказчику.', 'okreview', 'Показал, есть правки') : bar(allMarked() ? 'Все замечания разобраны.' : `Без ответа: ${FINDINGS.filter((f) => !s.marks[f.id]).length} из ${FINDINGS.length}.`, 'okmarks', 'Записать ответы', allMarked())}
      ${where('reviews/', 'Замечания, ответы и снимки до и после.')}`;
    },

    () => { const locked = s.saved || s.reached > 4; return `<p class="lead">Ольга, заказчик, прислала одно сообщение. ИИ разобрал его на три правки.</p>
      <ul class="edits">${EDITS.map((e) => `<li><blockquote>${e.quote}</blockquote><div><p>${e.means}</p><p class="muted">ИИ советует: ${VERDICTS[e.rec].toLowerCase()}. ${e.why}</p>
        <div class="seg" role="group" aria-label="Решение">${Object.entries(VERDICTS).map(([k, v]) => `<button data-edit="${e.id}:${k}" aria-pressed="${s.edits[e.id] === k}" ${locked ? 'disabled' : ''}>${v}</button>`).join('')}</div></div></li>`).join('')}</ul>
      ${locked ? '' : `<p class="none">${btn('alledits', 'Согласиться со всеми советами')}</p>`}
      <section class="decide"><h2>Ответ заказчику</h2>${reply() ? `<p class="letter" id="letter">${esc(reply())}</p>${btn('copy', 'Скопировать ответ')}<p class="muted">Отправляете вы. Если подключён трекер или почта, ИИ отправит после вашего «да».</p>` : '<p class="muted">Соберётся из ваших решений.</p>'}</section>
      ${bar(allEdits() ? 'Решения приняты по всем правкам.' : 'Выберите решение по каждой правке.', 'okedits', 'Записать решения', allEdits())}
      ${where('feedback/', 'Исходное сообщение, решения и ответ.')}`; },

    () => `<ul class="files">${FILES.map((f) => { const bad = f.bad && !s.cmyk; return `<li class="${bad ? 'bad' : ''}"><div class="thumb"><div style="width:${f.w}px;height:${f.h}px">${Art.direction(s.pick, f.name)}</div></div><div><h3>${f.name}</h3><p>${bad ? f.bad : f.note}</p>${bad ? btn('cmyk', 'Файл заменён, проверить') : ''}</div></li>`; }).join('')}</ul>
      ${s.done ? `<section class="decide"><h2>Запомнить на будущее?</h2><p>В этой задаче заказчик просил цену крупнее. ИИ предлагает правило: цена у кнопки не мельче 38.</p>${s.brandAdded ? '<p class="tag">Добавлено в правила бренда</p>' : btn('brandadd', 'Добавить в правила бренда')}</section>`
      : bar(s.cmyk ? 'Все четыре файла прошли проверку.' : 'Один файл не готов к печати.', 'finish', 'Завершить задачу', s.cmyk)}
      ${where('export/', 'Финальные файлы и результат проверки.')}`,
  ];

  // Сценарий чата: собирается из состояния, чтобы совпадать с доской.
  function talk() {
    const m = [['me', '/design Нужна страница и афиша зимнего абонемента. ТЗ и два референса приложил.'], ['ai', `Прочитал. Три вопроса.\n${QUESTIONS.map((q, i) => `${i + 1}. ${q.q} ${q.rec}`).join('\n')}`]];
    if (s.answered) m.push(['me', 'Ок, кроме третьего. Тон тёплый: свои зовут своих.'], ['ai', 'Записал. Бриф на доске, проверьте и согласуйте.']);
    const go = (i) => s.reached > i || (s.reached === i && s.saved);
    if (s.reached > 0) m.push(['me', 'продолжай'], ['ai', 'Три направления на доске. Они отличаются идеей, а не цветом.']);
    if (s.rejected) m.push(['me', 'Ни одно не подходит, причина на доске.'], ['ai', 'Понял. Ищу другие.']);
    if (s.reached > 1) m.push(['me', 'продолжай'], ['ai', `Вижу выбор: «${dir().name}»${s.borrow.length ? `, плюс ${s.borrow.map((b) => b.split(':')[1].toLowerCase()).join(', ')}` : ''}. Рисуете вы. Скажите, когда проверить.`]);
    if (s.reached > 2) m.push(['me', 'Проверь макет, вот ссылка.'], ['ai', 'Четыре замечания на доске. Ещё два вопроса про вкус, их решаете вы.']);
    if (s.round === 2) m.push(['me', 'Поправил, посмотри ещё раз.'], ['ai', 'Перепроверил. На доске видно, что было и что стало.']);
    if (s.reached > 3) m.push(['me', EDITS.map((e) => e.quote).join('. ') + '. Это от Ольги.'], ['ai', 'Разобрал на три правки. Одна спорит с брифом, одну лучше уточнить.']);
    if (s.reached > 4) m.push(['me', 'Внёс правки, файлы в папке export.'], ['ai', `Проверил четыре файла.${s.cmyk ? '' : ' Афиша в RGB, для печати не годится.'}`]);
    if (s.done) m.push(['me', 'Всё, закрывай.'], ['ai', 'Задача закрыта. Есть одно предложение в правила бренда.']);
    let next = '';
    if (!s.answered) next = btn('answer', 'Ок, кроме третьего', 'main', 'id="c-answer"');
    else if (go(s.reached) && !s.done) next = btn('go', 'продолжай', 'main');
    return { m, next };
  }

  function draw() {
    const act = document.activeElement, keep = act && act.id, sel = keep && 'selectionStart' in act ? act.selectionStart : null;
    const key = act && act.dataset && ['zoom', 'pick', 'borrow', 'mark', 'edit', 'pin', 'shot', 'view', 'task'].find((k) => act.dataset[k]);
    const val = key && act.dataset[key];
    const [turn, cls, next] = STATUS();
    $('#side').innerHTML = `<p class="logo">Дизайн</p><ul>${TASKS.map((t) => `<li><button data-task="${t.id}" aria-current="${s.task === t.id}"><span>${t.name}</span><small class="st ${t.id === 'main' ? cls : t.cls}">${t.id === 'main' ? turn : t.turn}</small></button></li>`).join('')}</ul>
      <ul class="lib"><li><button data-task="brand" aria-current="${s.task === 'brand'}"><span>Правила бренда</span></button></li></ul>`;

    let body;
    const other = TASKS.find((t) => t.id === s.task);
    if (s.task === 'brand') {
      body = `<header><h1>Правила бренда</h1><p class="lead">Общие для всех задач. ИИ сверяется с ними при проверке и предлагает новые, когда решение повторяется.</p></header>
        <div class="two"><section><h2>Правила</h2><ul class="qs">${BRAND.rules.concat(s.brandAdded ? ['Цена у кнопки не мельче 38'] : []).map((r) => `<li><b>${r}</b></li>`).join('')}</ul></section>
        <section><h2>Наше и не наше</h2><dl class="taste"><dt>Наше</dt><dd>${BRAND.yes}</dd><dt class="not">Не наше</dt><dd>${BRAND.no}</dd></dl></section></div>${where('_бренд/', 'Можно хранить в общей папке команды.')}`;
    } else if (other.text) {
      body = `<header><h1>${other.name}</h1><p class="turn"><b class="st ${other.cls}">${other.turn}</b></p></header><p class="lead">${other.text}</p><p class="muted">В прототипе подробно собрана одна задача.</p>${btn('back', 'Открыть «Абонемент в кино»')}`;
    } else {
      body = `<header><div class="head"><h1>${TASKS[0].name}</h1><button class="btn chatbtn" data-act="chat" id="b-chat" aria-expanded="${s.chat}">Чат</button></div>
        <p class="turn"><b class="st ${cls}">${turn}</b> ${next}</p>
        <ol class="steps">${STAGES.map((g, i) => `<li><button data-view="${i}" ${i > s.reached ? 'disabled' : ''} ${i === s.view ? 'aria-current="step"' : ''} class="${i < s.reached || s.done ? 'past' : ''}">${g.name}</button></li>`).join('')}</ol></header>${SCREENS[s.view]()}`;
    }
    $('#main').innerHTML = `<div class="page">${body}</div>`;
    $('#app').classList.toggle('open', s.chat);

    const { m, next: chip } = talk();
    $('#chat').innerHTML = `<header><div><b>Чат с ИИ</b><small>Отдельное окно. Здесь показан, чтобы видеть сценарий целиком</small></div><button class="btn close" data-act="chat" id="c-close">Закрыть</button></header>
      <div class="log" id="log" tabindex="0">${m.map(([w, x]) => `<p class="${w}">${esc(x)}</p>`).join('')}</div>
      <footer>${chip.replace(/id="b-/, 'id="c-')}<button class="btn" data-act="restart" id="c-restart">Пройти с брифа</button></footer>`;
    const strip = $('.steps'), cur = $('.steps [aria-current]');
    if (cur) strip.scrollLeft = cur.offsetLeft - strip.offsetLeft - 16;
    const log = $('#log'); log.scrollTop = log.scrollHeight;

    let el = keep && document.getElementById(keep);
    if (!el && key) el = [...document.querySelectorAll(`[data-${key}]`)].find((x) => x.dataset[key] === val);
    if (el) { el.focus({ preventScroll: true }); if (sel !== null && el.setSelectionRange) el.setSelectionRange(sel, sel); }
    persist();
  }

  const advance = () => { s.reached += 1; s.view = s.reached; s.saved = false; };
  const ACTS = {
    answer() { s.answered = true; },
    okbrief() { s.saved = true; }, okdir() { s.saved = true; }, oklayout: advance, okreview: advance, okmarks() { s.saved = true; }, okedits() { s.saved = true; },
    go() { if (s.reached === 3) { s.round = 2; s.shot = 2; s.saved = false; s.active = null; } else advance(); },
    reject() { s.rejecting = true; }, cancelreject() { s.rejecting = false; }, sendreject() { s.rejected = true; s.rejecting = false; }, unreject() { s.rejected = false; },
    alledits() { EDITS.forEach((e) => { s.edits[e.id] = e.rec; }); },
    cmyk() { s.cmyk = true; }, finish() { s.done = true; }, brandadd() { s.brandAdded = true; },
    back() { s.task = 'main'; }, chat() { s.chat = !s.chat; },
    restart() { s = start(0); },
  };
  const TOP = ['go', 'oklayout', 'okreview', 'restart', 'back', 'sendreject', 'unreject'];

  async function copy(b) {
    let ok = true;
    try { await navigator.clipboard.writeText(reply()); } catch {
      ok = false;
      const r = document.createRange(); r.selectNodeContents($('#letter')); getSelection().removeAllRanges(); getSelection().addRange(r);
    }
    b.textContent = ok ? 'Скопировано' : 'Выделено, скопируйте вручную';
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) { const li = ev.target.closest('[data-find]'); if (li && !ev.target.closest('input,label') && s.active !== li.dataset.find) { s.active = li.dataset.find; draw(); } return; }
    const d = b.dataset;
    if (d.act === 'copy') { copy(b); return; }
    if (d.act === 'closezoom') { $('#zoom').close(); return; }
    if (d.zoom) {
      const v = DIRS[d.zoom];
      $('#zoom').innerHTML = `<div class="big">${Art.direction(d.zoom, 'Направление «' + v.name + '»')}</div><div class="side2"><h2>${v.name}</h2><p>${v.idea}</p><p class="pm"><b>Сильное</b> ${v.plus}</p><p class="pm"><b>Риск</b> ${v.risk}</p><button class="btn main" data-act="closezoom">Закрыть</button></div>`;
      $('#zoom').showModal(); return;
    }
    let top = false;
    if (d.act) { if (!ACTS[d.act]) return; ACTS[d.act](); top = TOP.includes(d.act); }
    else if (d.view) { s.view = +d.view; top = true; }
    else if (d.task) { s.task = d.task; top = true; }
    else if (d.pick) { s.pick = d.pick; s.borrow = s.borrow.filter((x) => !x.startsWith(d.pick + ':')); s.rejecting = false; }
    else if (d.borrow) s.borrow = s.borrow.includes(d.borrow) ? s.borrow.filter((x) => x !== d.borrow) : [...s.borrow, d.borrow];
    else if (d.mark) { const [id, v] = d.mark.split(':'); s.marks[id] = v; s.active = id; }
    else if (d.edit) { const [id, v] = d.edit.split(':'); s.edits[id] = v; }
    else if (d.pin) s.active = d.pin;
    else if (d.shot) s.shot = +d.shot;
    else return;
    draw();
    if (top) { scrollTo(0, 0); }
    if (d.pin) $(`[data-find="${d.pin}"]`)?.scrollIntoView({ block: 'nearest' });
  });
  // Поля сохраняются без перерисовки, чтобы не сбивать ввод.
  document.addEventListener('input', (ev) => {
    const e = ev.target;
    if (e.id === 'reject') s.reject = e.value;
    else if (e.dataset.why) s.why[e.dataset.why] = e.value;
    else if (e.dataset.reason) s.reasons[e.dataset.reason] = e.value;
    persist();
  });
  $('#zoom').addEventListener('click', (e) => { if (e.target.id === 'zoom') e.target.close(); });
  draw();
}
