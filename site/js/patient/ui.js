/* Drawing pieces shared by the patient pages. */
import { h, s, t, tx, getLang, modal, toast } from '/insider-key-prueba/js/core.js';
import { S, load, why } from './state.js';
import { onDay } from '/insider-key-prueba/js/routine.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const PATHS = {
  /* three plain vessels for the skincare routine */
  vbottle: 'M9 10h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM10 10V7h4v3M10 7V4h4M7 4h3M7 15h10',
  vdrop: 'M9 12h6a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 15 21H9a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 9 12zM9.5 12V9h5v3M10.5 9V5a1.5 1.5 0 0 1 3 0v4M12 15v3',
  vjar: 'M6 11h12v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM5 7.5h14V11H5zM6 15h12',
  mteam: 'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4M20 19v-1.3a3.2 3.2 0 0 0-2.4-3.1M15.5 4.3a3.2 3.2 0 0 1 0 6.1',
  mjourney: 'M4 17l5-5 3.5 3.5L20 8M15 8h5v5',
  mpay: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5zM3 10h18M7 15h3',
  mmsg: 'M4 16a9 9 0 1 1 4 4l-6 2z',
  mhelp: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.8 9.4a2.3 2.3 0 1 1 3.5 2c-.8.5-1.3 1-1.3 1.9M12 16.8h.01',
  mdoc: 'M6 3h8l4 4v14H6zM9.5 11.5h5M9.5 15.5h5M14 3v4.5h4',
  mrew: 'M3 9h18v3.5H3zM5 12.5V20h14v-7.5M12 9v11M12 9C4.5 9 7.5 2.5 12 9c4.5-6.5 7.5 0 0 0',
  mpha: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  mperson: 'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M5 20a7 7 0 0 1 14 0',
  mhist: 'M7 4h10a2 2 0 0 1 2 2v14H5V6a2 2 0 0 1 2-2zM9 9h6M9 13h6M9 17h4',
  mgoal: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 12h.01',
  mrem: 'M18 15V10a6 6 0 1 0-12 0v5l-2 2h16zM10 20a2 2 0 0 0 4 0',
  msec: 'M12 3l7 3v5.5c0 4.5-3 8.3-7 9.5-4-1.2-7-5-7-9.5V6z',
  mlang: 'M4 6h10M9 4v2M6 6c.5 4 3 7.5 7 9.5M11.5 9c-.8 2.8-2.8 5.2-6 6.8M13 19l3.5-8 3.5 8M14.2 16.5h4.6',
  me: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
  chat: 'M4 16a9 9 0 1 1 4 4l-6 2z',
  cal: 'M5 6.5h14V19H5zM5 10.5h14M9 4v4M15 4v4',
  morning: 'M3 18h18M7 16a5 5 0 0 1 10 0M12 4v3M5.6 8.6l2 2M18.4 8.6l-2 2',
  afternoon: 'M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  night: 'M10.5 3.5a8.5 8.5 0 1 0 10 10A7.5 7.5 0 0 1 10.5 3.5z',
  down: 'M6 9l6 6 6-6',
  right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', check: 'M5 12.5l4.5 4.5L19 7.5',
  watch: 'M8 7h8a2 2 0 012 2v6a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 012-2zM9 7l.6-4h4.8L15 7M9 17l.6 4h4.8l.6-4M12 10v2.5l1.5 1',
  today: 'M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7',
  plan: 'M5 19c5 0 3-7 7-7s2-7 7-7M5 19h.01M19 5h.01',
  health: 'M4 12h3.5l2-5 4 10 2.2-5H20',
  nutrition: 'M12 20c5-2 7-5.5 7-9.5C19 8 17 6 15 6c-1.3 0-2.3.6-3 1.5C11.3 6.6 10.3 6 9 6c-2 0-4 2-4 4.5C5 14.5 7 18 12 20zM12 7.5C12 5.5 13 4 15 3.5',
  visits: 'M5 6.5h14V19H5zM5 10.5h14M9 4v4M15 4v4',
  flake: 'M12 4v16M5 8l14 8M19 8L5 16',
  spark: 'M12 4v5M12 15v5M4 12h5M15 12h5'
};
export const icon = k => s('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' }, s('path', { d: PATHS[k] || PATHS.right }));
export const num = v => (typeof v === 'number' ? v.toLocaleString(getLang() === 'es' ? 'es-MX' : 'en-US', { maximumFractionDigits: 4 }) : tx(v));

export const head = (label, title, extra) => h('header', { class: 'head' }, h('div', { class: 'head-t' }, label && h('p', { class: 'label' }, label), h('h1', { tabindex: '-1' }, title)), extra);
export const card = (cls, ...kids) => h('section', { class: 'card ' + (cls || '') }, kids);
export const title = (text, extra) => h('div', { class: 'between' }, h('h2', {}, text), extra && h('span', { class: 'label num' }, extra));
export const sectionLabel = (text, extra) => h('div', { class: 'sec-head between' }, h('p', { class: 'label' }, text), extra && h('span', { class: 'sec-meta' }, extra));
/* One line that opens a sheet, or a block that opens in place: secondary things stay one touch away. */
export const link = (text, sub, onclick, key) => h('li', {}, h('button', { type: 'button', class: 'line', 'data-k': key, onclick }, PATHS[key] && icon(key), h('span', { class: 'grow' }, h('span', { class: 'block' }, text), sub && h('span', { class: 'muted block' }, sub)), icon('right')));
export const fold = (text, extra, ...kids) => h('details', { class: 'card fold' }, h('summary', {}, h('span', {}, text), extra !== null && extra !== undefined && extra !== false && h('small', { class: 'num' }, extra)), kids);
export const calmly = (what, more) => h('div', { class: 'quiet' }, h('img', { src: '/insider-key-prueba/img/symbol.png', alt: '', width: 503, height: 365 }), h('p', { class: 'lead2' }, what), more && h('p', { class: 'muted' }, more));
export const empty = (what, more) => h('div', { class: 'empty' }, h('p', {}, what), more && h('p', { class: 'muted small' }, more));
export const tile = (value, label, unit, sub) => h('div', { class: 'card tile' }, h('p', { class: 'mid num' }, value, unit && h('span', { class: 'unit' }, unit)), h('p', { class: 'label' }, label), sub && h('p', { class: 'small muted' }, sub));
export const cols = (...all) => { const c = all.map(x => x && [x].flat().filter(Boolean)).filter(x => x?.length); return h('div', { class: 'cols n' + c.length }, c.map(x => h('div', { class: 'stack rise' }, x))); };
export const chips = (items, picked, pick, label, cls = '') => glide(h('div', { class: ('chips slide ' + cls).trim(), role: 'group', 'aria-label': label }, items.map(([k, text]) => h('button', { type: 'button', class: 'chip', 'data-k': label + k, 'aria-pressed': String(k === picked), onclick: () => pick(k) }, text))), label);

/* Replaces only its own content and gives the focus back to the same control. */
export function keepFocus(fn) { const k = document.activeElement?.dataset?.k; fn(); if (k) document.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }
export function live(cls, fn) { const n = h('div', { class: cls }), up = () => keepFocus(() => n.replaceChildren(...[fn(up)].flat(Infinity).filter(Boolean))); up(); return n; }

/* The ring of the plan. With sessions, every session is one piece of the ring; without them it is a plain line.
   Gauges draw themselves once per visit; later renders appear already drawn. */
const drawn = new Set();
const at = (deg, r = 42) => { const a = deg * Math.PI / 180; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; };
const arc = (a, b) => { const [x, y] = at(a), [u, v] = at(b); return `M${x.toFixed(3)} ${y.toFixed(3)}A42 42 0 ${b - a > 180 ? 1 : 0} 1 ${u.toFixed(3)} ${v.toFixed(3)}`; };
export function gauge(key, value, { big, unit = '%', label, sub, said, parts, startLabel, endLabel }) {
  const v = Math.max(0, Math.min(1, value || 0)), first = !drawn.has(key) && !calm(); drawn.add(key);
  const pieces = parts?.total > 0 && parts.total <= 40 ? parts.total : 0, step = 270 / (pieces || 1), gap = pieces > 1 ? Math.min(5.5, step * .34) : 0;
  const lines = pieces
    ? Array.from({ length: pieces }, (_, i) => { const d = arc(135 + i * step + gap / 2, 135 + (i + 1) * step - gap / 2), on = i < (parts.done || 0); return [s('path', { d, class: 'g-off' }), on && s('path', { d, pathLength: 1, class: 'g-on', style: `--i:${i};--n:${parts.done}` })]; })
    : [s('path', { d: arc(135, 405), class: 'g-off' }), v > 0 && s('path', { d: arc(135, 135 + 270 * v), pathLength: 1, class: 'g-on', style: '--i:0;--n:1' })];
  const end = pieces ? 135 + (parts.done || 0) * step - gap / 2 : 135 + 270 * v, [tx0, ty0] = at(end);
  const shown = big ?? Math.round(v * 100), n = h('span', { class: 'num' }, shown);
  if (first && typeof shown === 'number' && shown > 1) { const t0 = performance.now(), run = now => { const p = Math.min(1, Math.max(0, now - t0) / 1300); n.textContent = Math.round(shown * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); }
  return h('div', { class: 'gauge arc' + (first ? ' draw' : '') + (pieces > 16 ? ' fine' : ''), role: 'img', 'aria-label': said || `${shown}${unit} ${sub || label || ''}` },
    s('svg', { viewBox: '0 0 100 88', 'aria-hidden': 'true' }, lines, v > 0 && s('g', { class: 'g-tip', transform: `translate(${tx0} ${ty0})` }, s('circle', { r: 6, class: 'halo' }), s('circle', { r: 2.9, class: 'tip' })),
      startLabel && s('text', { x: 20, y: 86, 'text-anchor': 'middle', class: 'arc-end' }, startLabel), endLabel && s('text', { x: 80, y: 86, 'text-anchor': 'middle', class: 'arc-end' }, endLabel)),
    h('div', { class: 'g-in', 'aria-hidden': 'true' }, label && h('p', { class: 'g-label' }, label), h('p', { class: 'big' }, n, unit && h('span', { class: 'unit' }, unit)), sub && h('p', { class: 'g-sub muted' }, sub)));
}

/* The light of the chosen option travels from the previous one: the group is drawn again, its last place is remembered here. */
const places = new Map();
export function glide(group, key) {
  requestAnimationFrame(() => {
    const on = group.querySelector('[aria-pressed=true]'); if (!on || !group.isConnected) return;
    const b = [on.offsetLeft, on.offsetTop, on.offsetWidth, on.offsetHeight], a = places.get(key); places.set(key, b);
    if (!a || calm() || a.join() === b.join()) return;
    const thumb = h('i', { class: 'thumb', 'aria-hidden': 'true' }), look = getComputedStyle(on), box = ([x, y, w, hh]) => ({ transform: `translate(${x}px,${y}px)`, width: w + 'px', height: hh + 'px' });
    thumb.style.borderRadius = look.borderRadius; thumb.style.background = look.backgroundColor; group.append(thumb); group.classList.add('gliding');
    const done = () => { thumb.remove(); group.classList.remove('gliding'); };
    thumb.animate([box(a), box(b)], { duration: 420, easing: 'cubic-bezier(.3,1.25,.4,1)', fill: 'both' }).finished.then(done, done);
  });
  return group;
}

/* Powers of ten as people write them: 2.35e3 -> 2.35 × 10³ */
export const tens = v => String(v ?? '').replace(/(\d(?:[.,]\d+)?)e\+?(\d{1,2})\b/gi, (_, a, b) => `${a} × 10${[...b].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')}`);

/* 01, 02, 03… only for the sections that a patient really has. */
export const counter = (from = 0) => () => String(++from).padStart(2, '0');

export function spark(values, w = 48, hgt = 24) {
  const v = values.filter(x => typeof x === 'number'); if (v.length < 2) return null;
  const lo = Math.min(...v), span = Math.max(...v) - lo || 1, p = v.map((x, i) => [4 + i * (w - 8) / (v.length - 1), v.every(y => y === v[0]) ? hgt / 2 : hgt - 4 - (x - lo) / span * (hgt - 8)]);
  return s('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'spark', 'aria-hidden': 'true' }, s('path', { d: 'M' + p.map(q => q.map(n => n.toFixed(1)).join(' ')).join('L') }), s('circle', { cx: p.at(-1)[0], cy: p.at(-1)[1], r: 2.6 }));
}

export const langSwitch = (pick, prefix = '') => h('div', { class: 'langs', role: 'group', 'aria-label': t('Language', 'Idioma') }, [['en', 'English'], ['es', 'Español']].map(([k, n]) => h('button', { type: 'button', class: 'chip', lang: k, 'data-k': prefix + 'lang' + k, 'aria-pressed': String(getLang() === k), onclick: () => pick(k) }, n)));

/* A form inside a dialog: errors stay next to the button, success closes and refreshes. */
export function ask(heading, intro, fields, button, send, ok) {
  const err = h('p', { class: 'err', role: 'alert' }), go = h('button', { class: 'btn', type: 'submit' }, button);
  const form = h('form', { class: 'stack', onsubmit: async e => {
    e.preventDefault(); go.disabled = true; err.textContent = '';
    try { await send(Object.fromEntries(new FormData(form))); document.querySelectorAll('dialog').forEach(x => x.close()); toast(ok); await load(); S.render(); } catch (x) { err.textContent = why(x); go.disabled = false; }
  } }, intro && h('p', { class: 'muted' }, intro), fields, err, go);
  const d = modal(heading, form); return d;
}
export const area = (name, label, hint, max = 2000) => h('label', { class: 'field' }, h('span', {}, label), h('textarea', { name, rows: 4, required: true, maxlength: max, placeholder: hint }));
export const urgent = () => h('p', { class: 'small muted' }, t('If it is urgent, such as trouble breathing or swelling of the face, call 911 now. Do not wait for an answer here.', 'Si es urgente, como dificultad para respirar o hinchazón de la cara, llama al 911 ahora. No esperes la respuesta aquí.'));
export const fileLink = (st, text) => st?.file_id && h('a', { class: 'btn2', href: '/api/files/' + encodeURIComponent(st.file_id), target: '_blank', rel: 'noopener' }, text || t('Open', 'Abrir'));

/* Extracts which weekdays (0=Mon..6=Sun) an item applies to from its days[] array or explicit text, without guessing when periodic. */
const MONDAY = '2024-01-01';
const DAY_RE = [
  [/\b(lunes|monday)\b/i, 0],
  [/\b(martes|tuesday)\b/i, 1],
  [/\b(mi[eé]rcoles|wednesday)\b/i, 2],
  [/\b(jueves|thursday)\b/i, 3],
  [/\b(viernes|friday)\b/i, 4],
  [/\b(s[aá]bados?|saturdays?)\b/i, 5],
  [/\b(domingos?|sundays?)\b/i, 6],
];
export function weekDaysOf(x) {
  if (Array.isArray(x.days) && x.days.length) {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(Date.parse(MONDAY + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10);
      if (onDay(x.days, d)) out.push(i);
    }
    return { days: out, explicit: true };
  }
  const raw = [x.dose?.es, x.dose?.en, typeof x.dose === 'string' ? x.dose : '', x.scheme?.es, x.scheme?.en, typeof x.scheme === 'string' ? x.scheme : ''].filter(Boolean).join(' · ');
  if (/lunes\s+a\s+viernes|monday\s+(?:to|through|–|-)\s+friday/i.test(raw)) return { days: [0, 1, 2, 3, 4], explicit: true };
  if (/lunes\s+a\s+s[aá]bado|monday\s+(?:to|through|–|-)\s+saturday/i.test(raw)) return { days: [0, 1, 2, 3, 4, 5], explicit: true };
  const named = DAY_RE.filter(([re]) => re.test(raw)).map(([, i]) => i);
  if (named.length) return { days: named, explicit: true };
  if (/\b(cada\s+\d+\s+d[ií]as|every\s+\d+\s+days|[123]\s+ve(?:z|ces)\s+(?:por|a\s+la)\s+semana|once\s+a\s+week|twice\s+a\s+week|un\s+d[ií]a\s+fijo|noches\s+alternas|d[ií]as\s+alternos|cada\s+mes|mensual)\b/i.test(raw)) {
    return { days: [], explicit: false };
  }
  return { days: [0, 1, 2, 3, 4, 5, 6], explicit: false };
}

/* Concise 1-line summary of a dose or scheme for compact rows; full text stays in the expanded view. */
export function briefText(v, max = 62) {
  const str = String(tx(v) || '').replace(/\s+/g, ' ').trim();
  if (!str) return '';
  const first = str.split(/\.(?:\s|$)/)[0].trim();
  const base = first.length <= max ? first : str;
  return base.length <= max ? base : base.slice(0, max - 1).trimEnd() + '…';
}
