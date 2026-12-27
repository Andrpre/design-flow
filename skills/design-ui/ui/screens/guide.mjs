// «Как это работает»: схема всего пути для того, кто открыл design-flow впервые. Единственная страница со своим текстом, из файлов задач ничего не берёт.
// Оранжевый — вы, сиреневый — агент.
import { icon } from '../parts.mjs';
import { head } from './head.mjs';

const art = (body, box = '0 0 120 76') => `<svg class="art" viewBox="${box}" aria-hidden="true">${body}</svg>`;
const page = (x, y, w, h, more = '') => `<rect class="p" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>${more}`;
const lines = (x, y, ...w) => w.map((v, i) => `<path class="g" d="M${x} ${y + i * 8}h${v}"/>`).join('');
const tick = (x, y, cls = 'o') => `<circle class="${cls}" cx="${x}" cy="${y}" r="8"/><path class="k" d="M${x - 3.5} ${y + 0.5}l2.5 2.5 4.5-5"/>`;
const pen = (x, y) => `<g transform="translate(${x} ${y}) rotate(45)"><rect class="o" x="-4" y="-26" width="8" height="22" rx="2"/><path class="o" d="M-4-3h8L0 5Z"/></g>`;
const talk = (x, y, w, h, cls, left) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/><path class="${cls}" d="M${left ? x + 4 : x + w - 4} ${y + h - 8}v13l${left ? 12 : -12}-9Z"/>`;

const STEPS = [
  { name: 'Задача', you: 'Рассказываете', agent: 'Собирает материалы', say: '/design-task', art: talk(8, 10, 50, 28, 'o', true) + page(74, 12, 26, 34, lines(79, 21, 16, 16)) + '<path class="l" d="M64 36h16l5 6h27v26H64z"/>' },
  { name: 'Бриф', you: 'Читаете, говорите «да»', agent: 'Спрашивает и пишет', art: page(36, 8, 48, 60, `<rect class="l" x="43" y="16" width="24" height="6" rx="3"/>${lines(43, 32, 34, 34, 28, 34)}`) + tick(84, 62) },
  { name: 'Макет', you: 'Рисуете сами', agent: 'или собирает черновик', say: '/design-build', art: page(22, 12, 30, 54, '<rect class="l" x="27" y="18" width="20" height="18" rx="2"/><path class="g" d="M27 44h20M27 51h13"/>') + page(58, 20, 46, 34, '<rect class="l" x="63" y="26" width="16" height="22" rx="2"/><path class="g" d="M84 30h14M84 38h10"/>') + pen(94, 58) },
  { name: 'Проверка', you: 'Решаете: править или нет', agent: 'Находит ошибки', say: '/design-review', art: page(30, 8, 40, 60, `<rect class="f" x="36" y="14" width="28" height="20" rx="2"/>${lines(36, 43, 28, 18)}<rect class="f" x="36" y="56" width="28" height="7" rx="3"/>`) + '<circle class="l" cx="68" cy="22" r="8"/><circle class="l" cx="68" cy="58" r="8"/><text x="68" y="25.500">1</text><text x="68" y="61.500">2</text>' + tick(94, 22) + tick(94, 58) },
  { name: 'Правки', you: 'Пересылаете письмо', agent: 'Делит его на просьбы', say: '/design-feedback', loop: true, art: '<rect class="o" x="10" y="20" width="42" height="32" rx="4"/><path class="k" d="m14 25 17 13 17-13"/><path class="a" d="M58 36h10m-4-4 4 4-4 4"/>' + [12, 32, 52].map((y) => `<rect class="l" x="76" y="${y}" width="34" height="13" rx="4"/>`).join('') },
  { name: 'Передача', you: 'Отдаёте работу', agent: 'Проверяет файлы', art: `<path class="p" d="M26 18h24l6 7h38v41H26z"/>${lines(36, 38, 44, 32)}` + tick(92, 62, 'l') },
];
const who = (cls, name, text) => `<p class="${cls}"><span class="sr">${name}: </span>${text}</p>`;
const step = (s, i) => `<li class="${s.loop ? 'may' : ''}"><h3><b>${i + 1}</b>${s.name}${s.loop ? '<small>если есть</small>' : ''}</h3>${art(s.art)}${who('you', 'Вы', s.you)}${who('bot', 'Агент', s.agent)}${s.say ? `<code>${s.say}</code>` : ''}</li>`;

const RULES = [
  ['Сначала — для кого и зачем', 'Цвет и шрифты потом', '<circle class="o" cx="60" cy="38" r="9"/><circle class="r" cx="60" cy="38" r="19"/><circle class="r" cx="60" cy="38" r="29"/>'],
  ['Несите оригиналы', 'Письмо целиком, а не пересказ', page(20, 12, 36, 50, lines(26, 22, 24, 24, 18, 24, 12)) + '<path class="a" d="M64 38h10m-4-4 4 4-4 4"/>' + tick(94, 38)],
  ['Читайте бриф до «да»', 'По нему соберут и проверят макет', page(18, 8, 32, 40, `<rect class="l" x="24" y="15" width="14" height="5" rx="2.500"/>${lines(24, 28, 20, 14)}`) + '<path class="a" d="M54 22c14 0 14-4 26-4M54 34c14 0 14 18 26 18"/>' + page(84, 6, 18, 26) + '<circle class="r" cx="91" cy="50" r="8"/><path class="a" d="m97 56 7 7"/>'],
  ['Замысел — ваш', 'О вкусе агент спросит, а не решит', '<path class="o" d="M60 8a21 21 0 0 1 11 39v7H49v-7A21 21 0 0 1 60 8Z"/><path class="a" d="M52 60h16M55 67h10"/>'],
  ['Отвечайте на каждое замечание', 'Правлю, так задумано или потом', [['o', 10, 'правлю'], ['f', 31, 'задумано'], ['f', 52, 'потом']].map(([c, y, t]) => `<circle class="l" cx="28" cy="${y + 7}" r="6"/><rect class="${c}" x="42" y="${y}" width="58" height="14" rx="7"/><text x="71" y="${y + 10.5}">${t}</text>`).join('')],
  ['Говорите почему', 'Причину агент запомнит', talk(16, 14, 50, 28, 'o', true) + '<path class="a" d="M72 34h10m-4-4 4 4-4 4"/><path class="p" d="M88 20h16v32l-8-6-8 6z"/>'],
  ['Поменяли макет — покажите', 'Иначе агент судит по старому', '<g opacity=".45">' + page(24, 14, 28, 44) + '</g><path class="a" d="M57 36h9m-4-4 4 4-4 4"/>' + page(72, 14, 28, 44, '<rect class="o" x="77" y="20" width="18" height="16" rx="2"/>')],
  ['Смотрите сами', 'Агент ошибается, решаете вы', '<path class="p" d="M22 38c10-17 23-25 38-25s28 8 38 25c-10 17-23 25-38 25S32 55 22 38Z"/><circle class="o" cx="60" cy="38" r="13"/><circle class="d" cx="60" cy="38" r="5"/>'],
];
const rule = ([title, text, pic], i) => `<li>${art(pic)}<h3><b>${i + 1}</b>${title}</h3><p>${text}</p></li>`;

const part = (title, html, cls = '') => `<section class="${cls}"><h2>${title}</h2>${html}</section>`;
const place = (name, verb, text, pic) => `<li>${art(pic)}<h3>${name}</h3><p>${verb}</p><small>${text}</small></li>`;

const duo = `<div class="duo"><div class="you"><h2>Вы</h2><p>замысел</p><p>вкус</p><p>решения</p></div><div class="both">макет</div><div class="bot"><h2>Агент</h2><p>память</p><p>проверка</p><p>сборка</p></div></div>`;
const chat = `<ol class="chat"><li class="you">Нужна афиша к Новому году</li><li class="bot">Вот бриф. Всё верно?</li><li class="wait">${icon('clock')}Агент ждёт вас</li><li class="you">Да, но без снежинок</li><li class="bot">Готово. Рисуете сами или собрать?</li></ol>`;
const places = `<ul class="places">${[
  place('Чат', 'Говорите', 'Всё меняется здесь', talk(18, 10, 52, 26, 'o', true) + talk(50, 40, 52, 22, 'l')),
  place('Редактор', 'Рисуете', 'Figma или другой', page(26, 10, 68, 54, '<rect class="f" x="34" y="18" width="22" height="38" rx="2"/><path class="g" d="M64 22h22M64 30h16"/>') + pen(84, 58)),
  place('Доска', 'Смотрите', 'Что известно о задаче', page(18, 10, 84, 54, '<path class="f" d="M22 10h20v54H22a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4Z"/><rect class="l" x="50" y="18" width="20" height="16" rx="2"/><rect class="l" x="75" y="18" width="20" height="16" rx="2"/><path class="g" d="M50 44h44M50 52h30"/>')),
].join('')}</ul>`;
const memory = `<ol class="memory"><li>${art(page(38, 8, 44, 60, `<rect class="o" x="45" y="15" width="30" height="22" rx="2"/>${lines(45, 47, 30, 20)}`))}<h3>Задача</h3><p>«Цены пишем без копеек»</p></li><li class="core">${art('<path class="l" d="M36 6h48v64L60 54 36 70z"/><path class="k" d="M47 22h26M47 32h18"/>')}<h3>Память бренда</h3><p>Запомнит после вашего «да»</p></li><li>${art(page(20, 14, 34, 50, '<rect class="f" x="26" y="20" width="22" height="16" rx="2"/>') + page(66, 14, 34, 50, '<rect class="f" x="72" y="20" width="22" height="16" rx="2"/>') + tick(54, 62, 'l') + tick(100, 62, 'l'))}<h3>Следующие задачи</h3><p>Напоминать не нужно</p></li></ol>`;
/* Обе колонки делают одно и то же: слова для разговора, команда — если агент не понял. */
const SAY = [
  ['Настрой design-flow', '/design-setup', 'один раз'],
  ['Нужна афиша к Новому году', '/design-task'],
  ['Собери макет', '/design-build'],
  ['Проверь макет', '/design-review'],
  ['Вот письмо заказчика', '/design-feedback'],
  ['Сократи тексты на экране', '/design-ux'],
  ['Открой доску', '/design-ui'],
];
const say = `<ul class="say"><li class="top"><b>Своими словами</b><b>или командой</b></li>${SAY.map(([text, code, note]) => `<li><p>${text}</p><code>${code}</code>${note ? `<small>${note}</small>` : ''}</li>`).join('')}</ul>`;

export default {
  render: () => ({
    title: 'Как это работает', head: head({ title: 'Как это работает' }), aside: '',
    main: `<div class="guide">${duo}${part('Путь задачи', `<ol class="steps">${STEPS.map(step).join('')}</ol><p class="loop"><span>Сколько угодно кругов</span></p>`)}${part('Что написать агенту', say)}<div class="pair">${part('Агент показал — и ждёт', chat)}${part('Где что происходит', places)}</div>${part('Сказали один раз — помнит всегда', memory)}${part('Восемь правил хорошей работы', `<ol class="rules">${RULES.map(rule).join('')}</ol>`)}</div>`,
  }),
};
