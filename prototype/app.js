{
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TURN = { you: 'Ваш ход', agent: 'Работает агент', wait: 'Ждём других' };
  const VIEWS = { state: 'Состояние', context: 'Контекст', log: 'Решения' };
  const seen = {}; // какой этап открыт в каждой задаче

  const pic = (name, label) => `<button class="pic" data-zoom="${esc(name)}" data-label="${esc(label)}" aria-label="Открыть крупно: ${esc(label)}">${Art(name, esc(label))}</button>`;
  const figure = ([name, title, text]) => `<figure>${pic(name, title)}<figcaption><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}</figcaption></figure>`;
  const rows = (items) => `<ul class="rows">${items.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul>`;

  // Новый вид результата — ещё один блок здесь, а не новый экран под тип задачи.
  const BLOCKS = {
    list: (b) => rows(b.items),
    // У каждой картинки подписано, откуда она: эскиз, референс, схема или генератор.
    directions: (b) => `<div class="gallery dirs">${b.items.map((d) => `<article>${pic(d.image, `${d.name}, ${d.from.toLowerCase()}`)}<p class="from">${esc(d.from)}</p><h3>${esc(d.name)}</h3><p class="by">${esc(d.by)}</p><p>${esc(d.idea)}</p><p class="risk">Риск: ${esc(d.risk[0].toLowerCase() + d.risk.slice(1))}</p>
      ${d.refs ? `<div class="refs">${d.refs.map(([a, l]) => pic(a, l)).join('')}<p>Референсы. ${esc(d.found)}</p></div>` : ''}</article>`).join('')}</div>`,
    gallery: (b) => `<div class="gallery">${b.items.map(figure).join('')}</div>`,
    slots: (b) => `<div class="gallery four">${b.items.map(figure).join('')}${'<div class="slot"><span>Готовится</span></div>'.repeat(b.total - b.items.length)}</div>`,
    matrix: (b) => `<table class="matrix"><thead><tr><th scope="col">Сверка с брифом</th>${b.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.items.map(([r, ...v]) => `<tr><th scope="row">${esc(r)}</th>${v.map((x) => `<td class="${x ? 'ok' : 'mid'}">${x ? 'Да' : 'Слабо'}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
    compare: (b) => `<div class="compare">${b.items.map(figure).join('')}</div>`,
    findings: (b) => `<div class="findings"><div class="pins">${Art(b.art, 'Снимок макета')}${b.items.map(([x, y], i) => `<span class="pin" aria-hidden="true" style="left:${x}%;top:${y}%">${i + 1}</span>`).join('')}</div>
      <ol>${b.items.map(([, , a, t]) => `<li><h3>${esc(a)}</h3><p>${esc(t)}</p></li>`).join('')}</ol></div>`,
  };

  const stage = (t, i) => {
    const s = t.steps[i];
    return s.soon ? `<div class="soon"><h2>${esc(s.name)}</h2><p>До этого этапа ещё не дошли. Здесь появится ${esc(s.soon)}.</p></div>`
      : `<h2>${esc(s.out)}</h2>${s.blocks.map((b) => BLOCKS[b.type](b)).join('')}`;
  };

  const SCREENS = {
    state: (t) => {
      const cur = seen[t.id] ?? t.at;
      return `<div class="board">
        <section class="now ${t.turn}"><p>${TURN[t.turn]}</p><h2>${esc(t.now)}</h2>
          <div class="say"><p>Например, скажите агенту</p><q>${esc(t.say)}</q><button data-copy="${esc(t.say)}">Скопировать</button></div></section>
        <section class="route"><h2>Маршрут</h2><ol>${t.steps.map((s, i) => `<li class="${i < t.at ? 'past' : i === t.at ? 'cur ' + t.turn : 'next'}"><button data-step="${i}" aria-pressed="${i === cur}"><i aria-hidden="true"></i><span>${esc(s.name)}</span><small>${i < t.at ? 'Готово' : i === t.at ? 'Сейчас' : 'Впереди'}</small></button></li>`).join('')}</ol></section>
        <section class="stage" id="stage">${stage(t, cur)}</section>
      </div>`;
    },
    context: (t) => `<div class="context">
        <section class="goal"><h2>${esc(t.goal)}</h2></section>
        <section class="reqs"><h2>Требования</h2><ol>${t.reqs.map((r) => `<li>${esc(r)}</li>`).join('')}</ol></section>
        <section><h2>Материалы</h2>${rows(t.sources)}</section>
        ${t.yes.length ? `<section class="taste"><div><h2>Так</h2><ul>${t.yes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><div><h2>Не так</h2><ul>${t.no.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></section>` : ''}
        <section class="asks"><h2>Ждём ответа</h2>${t.asks.map(([w, q]) => `<p><b>${esc(w)}</b> ${esc(q)}</p>`).join('')}</section>
      </div>`,
    log: (t) => `<ol class="log">${[...t.log].reverse().map(([d, a, b]) => `<li><time>${esc(d)}</time><div><h2>${esc(a)}</h2><p>${esc(b)}</p></div></li>`).join('')}</ol>`,
  };

  // Список задач рисуется один раз, дальше меняется только отметка текущей.
  $('#tasks').innerHTML = TASKS.map((t) => `<li><a href="#${t.id}-state" data-id="${t.id}"><span class="cover ${t.cover.split(':')[0]}">${Art(t.cover, '')}</span><span class="name">${esc(t.title)}<small class="${t.turn}">${TURN[t.turn]}</small></span></a></li>`).join('');

  let shown = '';
  function route(first) {
    const [id, v] = location.hash.slice(1).split('-');
    if (location.hash === '#content') return;
    const t = TASKS.find((x) => x.id === id) || TASKS[0], view = VIEWS[v] ? v : 'state', key = t.id + view;
    if (key === shown) return;
    shown = key;
    $('#title').textContent = t.title; $('#kind').textContent = t.kind;
    $('#tabs').innerHTML = Object.entries(VIEWS).map(([k, n]) => `<a href="#${t.id}-${k}" ${k === view ? 'aria-current="page"' : ''}>${n}</a>`).join('');
    document.querySelectorAll('#tasks a').forEach((a) => (a.dataset.id === t.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    $('#view').innerHTML = SCREENS[view](t);
    $('#content').scrollTop = 0;
    const strip = $('#tasks'), on = $('#tasks [aria-current]').parentElement;
    strip.scrollLeft = on.offsetLeft - strip.offsetLeft;
    if (!first) { $('#live').textContent = `${t.title}: ${VIEWS[view]}`; }
    current = t;
  }
  let current = TASKS[0];

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.step) { // меняется только карточка результата, остальное стоит на месте
      seen[current.id] = +b.dataset.step;
      document.querySelectorAll('[data-step]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      $('#stage').innerHTML = stage(current, +b.dataset.step);
    } else if (b.dataset.zoom) {
      $('#zoom').innerHTML = `${Art(b.dataset.zoom, esc(b.dataset.label))}<button class="close" data-close autofocus>Закрыть</button>`;
      $('#zoom').showModal();
    } else if ('close' in b.dataset) $('#zoom').close();
    else if (b.dataset.copy) {
      let ok = true;
      try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; getSelection().selectAllChildren(b.previousElementSibling); }
      b.textContent = ok ? 'Скопировано' : 'Выделено'; $('#live').textContent = b.textContent;
      setTimeout(() => { b.textContent = 'Скопировать'; }, 1600);
    }
  });
  $('#zoom').addEventListener('click', (e) => { if (e.target.id === 'zoom') e.target.close(); });
  addEventListener('hashchange', () => route());
  // Ждём свой шрифт, чтобы текст не перестраивался на глазах. Не дольше полсекунды.
  Promise.race([document.fonts.load('600 16px Geologica', 'Аa'), new Promise((r) => { setTimeout(r, 500); })]).finally(() => route(true));
}
