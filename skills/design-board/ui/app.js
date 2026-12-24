{
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TURN = { you: 'Ваш ход', agent: 'Работает агент', wait: 'Ждём других', done: 'Завершена', bad: 'Не читается' };
  const VIEWS = { state: 'Состояние', context: 'Контекст', log: 'Решения' };
  const FROM = { designer: 'Дизайнер', agent: 'Черновик агента', reference: 'Референс', generator: 'Генератор' };
  const HINT = 'Доска только показывает. Менять задачу нужно в чате с вашим агентом.';
  const who = (t) => (t.error ? 'bad' : t.closedAt ? 'done' : { designer: 'you', agent: 'agent', others: 'wait' }[t.turn?.who] || 'agent');
  const date = (d) => { const x = new Date(String(d).length === 10 ? `${d}T12:00` : d); return isNaN(x) ? String(d ?? '') : x.toLocaleDateString('ru', { day: 'numeric', month: 'long', ...(x.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }); };

  /* Картинки: размер узнаём до показа, поэтому страница не прыгает. */
  const size = new Map(); // url → [ширина, высота] или null, если не открылась
  const load = (url) => new Promise((ok) => { if (size.has(url)) return ok(); const i = new Image(); i.onload = () => { size.set(url, [i.naturalWidth || 300, i.naturalHeight || 300]); ok(); }; i.onerror = () => { size.set(url, null); ok(); }; i.src = url; });
  const urls = (v, r = []) => { if (Array.isArray(v)) v.forEach((x) => urls(x, r)); else if (v && typeof v === 'object') { if (v.url && v.from) r.push(v.url); Object.values(v).forEach((x) => urls(x, r)); } return r; };
  const ready = (t, i) => Promise.race([Promise.all(urls(t.stages?.[i]?.result).map(load)), new Promise((r) => { setTimeout(r, 1500); })]);

  const hole = (text) => `<div class="slot"><span>${esc(text)}</span></div>`;
  const pic = (p) => {
    if (!p) return '';
    if (!p.url) return hole(`Нет файла: ${p.label || p.file || 'картинка'}`);
    const s = size.get(p.url);
    if (s === null) return hole(`Не открывается: ${p.label || p.file}`);
    return `<button class="pic" data-zoom="${esc(p.url)}" data-label="${esc(p.label)}" aria-label="Открыть крупно: ${esc(p.label)}"><img src="${esc(p.url)}" alt="${esc(p.label)}"${s ? ` width="${s[0]}" height="${s[1]}"` : ''}></button>`;
  };
  const web = (s) => /^https?:\/\//i.test(s || '');
  const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  const origin = (p) => (p?.source ? `${FROM[p.from] || 'Источник'}: ${web(p.source) ? link(p.source, new URL(p.source).hostname) : esc(p.source)}` : esc(FROM[p?.from] || ''));
  const chip = (text, kind = '') => `<span class="chip ${kind}">${esc(text)}</span>`;
  const figure = (p) => `<figure>${pic(p)}<figcaption><h3>${esc(p.label)}</h3><p>${origin(p)}</p></figcaption></figure>`;
  const row = (title, text, extra = '') => `<li><b>${title}</b>${text ? `<span>${text}</span>` : ''}${extra}</li>`;
  const num = (v) => String(v).replace('.', ',');
  const req = (r) => `${esc(r.text)}${r.guess ? ' <span class="guess">предположение</span>' : ''}`;

  const VERDICT = { chosen: ['Выбрано', 'on'], partly: ['Взяли часть', 'on'], rejected: ['Отклонено', ''] };
  const direction = (d, pics) => `<article class="${d.verdict === 'rejected' ? 'out' : ''}">${pics ? (d.image ? pic(d.image) : hole('Эскиза пока нет')) : '<div></div>'}<div class="from"><span>${d.image ? origin(d.image) : ''}</span>${VERDICT[d.verdict] ? chip(...VERDICT[d.verdict]) : ''}</div>
      <h3>${esc(d.name)}</h3><p class="by">${d.by === 'designer' ? 'Идея дизайнера' : 'Идея агента'}</p><p>${esc(d.idea)}</p><p class="risk">Риск: ${esc(d.risk)}</p>
      <div>${d.why ? `<p class="why">Почему: ${esc(d.why)}</p>` : ''}${d.refs?.length ? `<div class="refs">${d.refs.map(pic).join('')}<p>${[...new Set(d.refs.map(origin))].join('<br>')}</p></div>` : ''}</div></article>`;

  const state = (f) => (f.fixed === true ? ['Исправлено', 'on'] : f.fixed === false ? ['Не исправлено', 'hot'] : { fix: ['В работе', ''], keep: ['Так задумано', ''], later: ['Отложено', 'hold'] }[f.answer] || ['Ждёт ответа', 'hot']);
  const proof = (f) => (f.basis === 'measured' && f.measure ? `Измерено: ${f.measure.type === 'contrast' ? `контраст ${num(f.measure.value)} : 1, нужно от ${num(f.measure.need)} : 1` : `${num(f.measure.value)}, нужно ${num(f.measure.need)} ${f.measure.unit || ''}`}` : f.req ? `Требование ${f.req}` : f.axis === 'rules' ? 'Правило бренда' : '');
  const settled = (f) => f.fixed === true || (f.answer === 'keep' && f.fixed !== false);

  const DO = { do: 'сделать', ask: 'уточнить', no: 'не делать' };
  const urgent = (p) => (p.done === true ? 5 : p.done === false ? 1 : { do: 2, ask: 3, no: 4 }[p.verdict] ?? 0); // сверху то, что ждёт дизайнера
  const edit = (p) => {
    const st = p.done === true ? ['Сделано', 'on'] : p.done === false ? ['Не сделано', 'hot'] : { do: ['Делаем', ''], ask: ['Уточняем', 'hold'], no: ['Не делаем', ''] }[p.verdict] || ['Ждёт решения', 'hot'];
    const tags = [{ error: 'Ошибка', new: 'Новая работа', question: 'Вопрос', errand: 'Дело вне макета' }[p.kind], p.req && p.verdict !== 'do' && (/^R\d+$/.test(p.req) ? `Спорит с ${p.req}` : `Спорит: ${p.req}`), p.clash?.length && `Спорит с ${[p.clash].flat().map((c) => String(c).replace(/^P/, '№ ')).join(', ')}`].filter(Boolean);
    const was = Array.isArray(p.history) ? p.history.at(-1) : null;
    const line = (a, t) => (t ? `<p>${a}: ${esc(t)}</p>` : '');
    return `<li><div class="top">${p.id ? `<b>${esc(String(p.id).replace(/^P/, '№ '))}</b>` : ''}${chip(...st)}${tags.map((t) => chip(t)).join('')}</div><h3>«${esc(p.quote)}»</h3>${(Array.isArray(p.also) ? p.also : []).map((q) => line(q?.who || 'И ещё', q?.quote)).join('')}${line('Заказчик ответил', p.answer)}<p>${esc(p.means)}</p>${p.verdict ? line('Почему', p.why || (p.verdict === p.advice ? p.reason : '')) : p.advice ? `<p class="fix">Совет: ${DO[p.advice] || esc(p.advice)}${p.reason ? `. ${esc(p.reason)}` : ''}</p>` : ''}${was?.verdict && !p.verdict ? line('Раньше решили', `${DO[was.verdict]}${was.why || was.reason ? `. ${was.why || was.reason}` : ''}`) : ''}${(p.verdict || p.advice) === 'ask' ? line('Вопрос заказчику', p.question) : ''}${p.who ? `<p class="proof">${esc(p.who)}</p>` : ''}</li>`;
  };

  const VALUE = { yes: ['ok', 'Да'], weak: ['mid', 'Слабо'], no: ['no', 'Нет'], unseen: ['unseen', 'Не видно'] };
  // Новый вид результата — ещё один блок здесь, а не новый экран под тип задачи.
  const BLOCKS = {
    list: (b) => `${b.title ? `<h3 class="sub">${esc(b.title)}</h3>` : ''}<ul class="rows">${b.items.map((i) => row(esc(i.title), esc(i.text))).join('')}</ul>`,
    directions: (b) => {
      const pics = b.items.some((d) => d.image), words = b.items.filter((d) => d.verdict === 'rejected' && !d.image), small = words.length < b.items.length ? words : [], main = b.items.filter((d) => !small.includes(d));
      return `<div class="gallery dirs ${pics ? '' : 'plain'}">${main.map((d) => direction(d, pics)).join('')}</div>${small.length ? `<h3 class="sub" style="margin-top:22px">Отклонили ещё на словах</h3><ul class="rows">${small.map((d) => row(esc(d.name), esc(d.idea) + (d.why ? `. Почему: ${esc(d.why)}` : ''))).join('')}</ul>` : ''}`;
    },
    gallery: (b) => `<div class="gallery">${b.items.map(figure).join('')}${hole('Готовится').repeat(Math.max(0, Math.min(24, (b.expected || 0) - b.items.length)))}</div>`,
    compare: (b) => `<div class="compare">${b.items.map(figure).join('')}</div>`,
    matrix: (b) => `<div class="scroll"><table class="matrix"><thead><tr><th scope="col">Сверка с брифом</th>${(b.cols || []).map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.items.map((r) => `<tr><th scope="row">${esc(r.title)}</th>${(Array.isArray(r.values) ? r.values : []).map((v) => { const [c, n] = VALUE[v] || ['unseen', v]; return `<td class="${c}">${esc(n)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`,
    findings: (b) => {
      const s = b.image?.url && size.get(b.image.url), n = (f, i) => /^F(\d+)$/.exec(f.id)?.[1] || i + 1;
      return `<div class="findings ${!b.image ? 'none' : s && s[0] > s[1] * 1.2 ? 'wide' : ''}">${b.image ? `<div class="pins"><div class="frame">${pic(b.image)}${s ? b.items.map((f, i) => (Number.isFinite(f.x) && Number.isFinite(f.y) ? `<span class="pin ${settled(f) ? 'ok' : ''}" aria-hidden="true" style="left:${f.x}%;top:${f.y}%">${n(f, i)}</span>` : '')).join('') : ''}</div><p class="snap">${esc(b.image.label)}${b.old ? ', прошлая версия' : ''}</p></div>` : ''}
        <ol>${b.items.map((f, i) => `<li data-n="${n(f, i)}" class="${settled(f) ? 'ok' : ''}"><div class="top">${chip(...state(f))}${f.weight === 'major' ? chip('Важно') : ''}</div><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p>${f.fix && !settled(f) ? `<p class="fix">Предлагаю: ${esc(f.fix)}</p>` : ''}${f.why ? `<p>${f.answer === 'later' ? 'Отложено' : 'Почему'}: ${esc(f.why)}</p>` : ''}${proof(f) ? `<p class="proof">${esc(proof(f))}</p>` : ''}</li>`).join('')}</ol></div>`;
    },
    feedback: (b) => `${b.title ? `<h3 class="sub">${b.letterUrl ? link(b.letterUrl, b.title) : esc(b.title)}</h3>` : ''}<ul class="rows edits">${[...b.items].sort((x, y) => urgent(x) - urgent(y)).map(edit).join('')}</ul>`,
    files: (b) => `<ul class="rows">${b.items.map((i) => row(i.url ? link(i.url, i.title) : esc(i.title), esc(i.text), !i.url ? chip('Файла нет', 'hot') : i.ok ? chip('Проверен', 'on') : chip('Не проверен', 'hot'))).join('')}</ul>`,
  };
  const trouble = (title, text) => `<div class="trouble"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
  const draw = (b) => { try { return BLOCKS[b.type] ? BLOCKS[b.type](b) : trouble('Незнакомый блок', `Доска не умеет показывать «${b.type}». Обновите скилл design-board.`); } catch { return trouble('Блок не получилось показать', 'Попросите агента проверить файлы задачи.'); } };
  // Свежий снимок и последний круг правок первыми.
  const order = (blocks) => { const edits = blocks.filter((b) => b.type === 'feedback'); if (edits.length > 1) return [...edits.reverse(), ...blocks.filter((b) => b.type !== 'feedback')]; const shots = blocks.filter((b) => b.type === 'findings'); if (shots.length < 2) return blocks; const names = new Set(), marked = [...shots].reverse().map((b) => { const l = b.image?.label, old = names.has(l); names.add(l); return { ...b, old }; }); return [...marked, ...blocks.filter((b) => b.type !== 'findings')]; };

  const stage = (t, i) => {
    const s = t.stages[i];
    if (!s) return '<div class="soon"><h2>Маршрута пока нет</h2><p>Агент предложит его, когда соберёт бриф.</p></div>';
    if (s.id === 'brief' && t.brief?.goal) return `<h2>${esc(t.brief.goal)}</h2><ul class="rows">${t.brief.reqs.map((r) => row(esc(r.id), req(r))).join('')}</ul>`;
    if (s.error) return `<h2>${esc(s.name)}</h2>${trouble('Файл результата не читается', `${s.error}. Попросите агента проверить задачу.`)}`;
    if (!s.result) return `<div class="soon"><h2>${esc(s.name)}</h2><p>${{ now: 'Этап начат. Результат появится здесь, как только агент его запишет.', done: 'Этап закончен, но результат не записан.' }[s.status] || 'До этого этапа ещё не дошли.'}</p></div>`;
    return `<h2>${esc(s.result.title || s.name)}</h2>${s.status === 'next' ? '<p class="was">Этап сейчас не открыт. Это результат, записанный раньше.</p>' : ''}${order(s.result.blocks).map((b) => `<div>${draw(b)}</div>`).join('')}`;
  };

  /* Экраны. Каждый — набор участков: обновляется только тот, где что-то изменилось. */
  const seen = {}; // этап, который дизайнер открыл сам
  const at = (t) => { const now = t.stages.findIndex((s) => s.status === 'now'); return now >= 0 ? now : t.closedAt ? t.stages.length - 1 : Math.max(0, t.stages.findIndex((s) => s.status === 'next')); };
  const cur = (t) => { const i = t.stages.findIndex((s) => s.id === seen[t.id]); return i >= 0 ? i : at(t); };
  const box = (cls, tag, html, more = '') => ({ cls, tag, html, more });
  const SCREENS = {
    state: (t) => {
      const w = who(t), now = at(t);
      return ['board', [
        box(`now ${w}`, 'section', `<p>${TURN[w]}</p><h2>${esc(t.closedAt ? `Закончили ${date(t.closedAt)}` : t.turn?.text || 'Агент не записал, чей ход')}</h2>${t.turn?.say && !t.closedAt ? `<div class="say"><p>Например, скажите агенту</p><q>${esc(t.turn.say)}</q><button data-copy="${esc(t.turn.say)}">Скопировать</button></div>` : ''}`),
        box('route', 'section', `<h2>Маршрут</h2>${!t.stages.length ? '<p class="note">Ещё не предложен</p>' : t.approved ? '' : '<p class="note">Предложен, ждёт вашего согласия</p>'}<ol>${t.stages.map((s, i) => { const c = s.status === 'done' ? 'past' : i === now ? `cur ${w}` : 'next'; return `<li class="${c}"><button data-step="${esc(s.id)}" aria-pressed="${i === cur(t)}"><i aria-hidden="true"></i><span>${esc(s.name)}</span><small>${s.status === 'done' ? 'Готово' : s.status === 'now' ? 'Сейчас' : 'Впереди'}</small></button></li>`; }).join('')}</ol>`),
        box('stage', 'section', stage(t, cur(t)), 'id="stage"'),
      ]];
    },
    context: (t) => {
      const b = t.brief || { goal: '', reqs: [], yes: [], no: [], limits: [] }, li = (a) => `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
      const asks = [...t.questions.filter((q) => q.answer == null).map((q) => [q.to, q.text]), ...t.sources.filter((s) => s.status === 'waiting').map((s) => [s.title, s.note || 'ещё не прислали'])];
      const known = t.questions.filter((q) => q.answer != null);
      return ['context', [
        box('goal', 'section', `<h2>${esc(b.goal || 'Цель ещё не записана')}</h2>`),
        box('reqs', 'section', `<h2>Требования</h2>${b.reqs.length ? `<ol>${b.reqs.map((r) => `<li data-n="${esc(r.id)}"><span>${req(r)}</span></li>`).join('')}</ol>` : '<p>Появятся вместе с брифом.</p>'}`),
        box('', 'section', `<h2>Материалы</h2><ul class="rows">${t.sources.filter((s) => s.status !== 'waiting').map((s) => row(s.url ? link(s.url, s.title) : web(s.link) ? link(s.link, s.title) : esc(s.title), esc(s.note || (s.file && !s.url ? 'Файл пропал из папки' : '')))).join('') || row('Пока пусто', '')}</ul>`),
        b.yes.length + b.no.length ? box('taste', 'section', `<div><h2>Так</h2>${li(b.yes)}</div><div><h2>Не так</h2>${li(b.no)}</div>`) : null,
        asks.length ? box('asks', 'section', `<h2>Ждём</h2>${asks.map(([w, q]) => `<p><b>${esc(w)}</b> ${esc(q)}</p>`).join('')}`) : null,
        b.limits.length ? box('', 'section', `<h2>Границы</h2><ul class="rows">${b.limits.map((x) => row(esc(x), '')).join('')}</ul>`) : null,
        known.length ? box('', 'section', `<h2>Ответили</h2><ul class="rows">${known.map((q) => row(`${esc(q.to)}: ${esc(q.text)}`, esc(q.answer))).join('')}</ul>`) : null,
      ].filter(Boolean)];
    },
    log: (t) => (t.decisions.length ? ['log', [...t.decisions].reverse().map((d) => box('', 'li', `<time>${esc(date(d.date))}</time><div><h2>${esc(d.text)}</h2>${d.why ? `<p>${esc(d.why)}</p>` : ''}</div>`))]
      : ['log', [box('empty', 'li', '<h2>Решений пока нет</h2><p>Агент записывает сюда развилки, отказы и договорённости.</p>')]]),
  };

  const patch = (el, html) => { if (el._html === html) return false; el.innerHTML = html; el._html = html; return true; };
  function paint(kind, boxes, fresh) {
    const view = $('#view'), shape = kind + boxes.map((b) => b.tag).join();
    if (view._shape !== shape) {
      const wrap = document.createElement(kind === 'log' ? 'ol' : 'div'); wrap.className = kind;
      wrap.innerHTML = boxes.map((b) => `<${b.tag} ${b.more}></${b.tag}>`).join(''); view.replaceChildren(wrap); view._shape = shape;
    }
    boxes.forEach((b, i) => {
      const el = view.firstChild.children[i], focus = el.contains(document.activeElement) ? document.activeElement.dataset : null;
      const changed = patch(el, b.html); el.className = b.cls;
      if (changed && fresh) { void el.offsetWidth; el.classList.add('fresh'); }
      if (changed && focus?.step) el.querySelector(`[data-step="${CSS.escape(focus.step)}"]`)?.focus({ preventScroll: true });
    });
  }

  let tasks = null, shown = '', run = 0;
  const parse = () => { const [id, v] = location.hash.slice(1).split('/'); return { t: tasks.find((x) => x.id === id) || tasks[0], view: VIEWS[v] ? v : 'state' }; };

  function side(t) {
    const item = (x) => `<li><a href="#${x.id}/state" data-id="${x.id}"><span class="cover">${x.cover ? `<img src="${esc(x.cover)}" alt="">` : esc([...String(x.title || x.id)][0].toUpperCase())}</span><span class="name"><span>${esc(x.title || x.id)}</span><small class="${who(x)}">${TURN[who(x)]}</small></span></a></li>`;
    const open = tasks.filter((x) => !x.closedAt), closed = tasks.filter((x) => x.closedAt), strip = $('#tasks');
    const html = open.map(item).join('') + (closed.length ? `<li class="group">Завершённые</li>${closed.map(item).join('')}` : ''), x = strip.scrollLeft;
    const focus = strip.contains(document.activeElement) && document.activeElement.dataset.id;
    if (patch(strip, html)) { strip.scrollLeft = x; if (focus) strip.querySelector(`[data-id="${focus}"]`)?.focus({ preventScroll: true }); }
    strip.querySelectorAll('a').forEach((l) => (l.dataset.id === t.id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
    const on = strip.querySelector('[aria-current]').parentElement;
    if (strip._on !== t.id && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = on.offsetLeft - strip.offsetLeft;
    strip._on = t.id;
  }

  async function render(fresh = false) {
    const me = ++run;
    if (!tasks.length) {
      $('#title').textContent = 'Задач пока нет'; $('#kind').textContent = ''; patch($('#tabs'), ''); $('#tabs').hidden = true; patch($('#tasks'), ''); shown = '';
      return paint('one', [box('empty', 'section', '<h2>Начните с чата</h2><p>Напишите агенту /design и опишите задачу своими словами. Она появится здесь сама.</p>')]);
    }
    const { t, view } = parse(), key = `${t.id}/${view}`;
    if (!t.error && view === 'state') await ready(t, cur(t));
    if (me !== run) return; // пока грузились картинки, открыли другое
    side(t);
    $('#title').textContent = t.title || t.id; $('#kind').textContent = t.kind || ''; document.title = `${t.title || t.id} — доска дизайна`;
    $('#tabs').hidden = !!t.error;
    patch($('#tabs'), Object.entries(VIEWS).map(([k, n]) => `<a href="#${t.id}/${k}" ${k === view ? 'aria-current="page"' : ''}>${n}</a>`).join(''));
    if (t.error) paint('one', [box('empty', 'section', `<h2>Задача не читается</h2><p>${esc(t.error)}</p><p>Попросите агента проверить её файлы.</p>`)]);
    else paint(...SCREENS[view](t), fresh && key === shown);
    if (key !== shown) { $('#content').scrollTop = 0; if (shown) $('#live').textContent = `${t.title}: ${VIEWS[view]}`; } else if (fresh) $('#live').textContent = 'Доска обновилась';
    shown = key;
  }

  /* Обновление: раз в две секунды спрашиваем, изменилось ли что-нибудь. */
  let tag = '', timer;
  async function poll() {
    clearTimeout(timer);
    try {
      const r = await fetch('/api/board', { headers: tag ? { 'If-None-Match': tag } : {}, cache: 'no-store' });
      if (r.status === 200) { const first = !tasks; tag = r.headers.get('ETag') || ''; tasks = (await r.json()).tasks; await render(!first); } else if (r.status !== 304) throw new Error(r.status);
      $('#hint').textContent = HINT; $('#hint').classList.remove('off');
    } catch {
      $('#hint').textContent = 'Доска остановлена, на экране последние данные. Попросите агента открыть её снова: /design-board'; $('#hint').classList.add('off');
    }
    timer = setTimeout(poll, document.hidden ? 60000 : 2000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.step) { const { t } = parse(); if (t.stages[at(t)]?.id === b.dataset.step) delete seen[t.id]; else seen[t.id] = b.dataset.step; render(); } // текущий этап доска ведёт сама
    else if (b.dataset.zoom) { $('#zoom').innerHTML = `<img src="${esc(b.dataset.zoom)}" alt="${esc(b.dataset.label)}"><button class="close" data-close autofocus>Закрыть</button>`; $('#zoom').showModal(); } else if ('close' in b.dataset) $('#zoom').close();
    else if (b.dataset.copy) {
      let ok = true;
      try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; getSelection().selectAllChildren(b.previousElementSibling); }
      b.textContent = ok ? 'Скопировано' : 'Выделено'; $('#live').textContent = b.textContent;
      setTimeout(() => { b.textContent = 'Скопировать'; }, 1600);
    }
  });
  $('#zoom').addEventListener('click', (e) => { if (e.target.id === 'zoom') e.target.close(); });
  addEventListener('hashchange', () => { if (tasks && location.hash !== '#content') render(); });
  Promise.race([document.fonts.load('600 16px Geologica', 'Аa'), new Promise((r) => { setTimeout(r, 500); })]).finally(poll);
}
