/* Drawing pieces shared by the patient pages. */
import { h, s, t, tx, getLang, modal, toast } from '/insider-key-prueba/js/core.js';
import { S, load, why } from './state.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const PATHS = {
  mmsg: 'M4 16a9 9 0 1 1 4 4l-6 2z',
  mdoc: 'M5 3h10l4 4v14H5zM9 11h6M9 15h6M14 3v5h5',
  mrew: 'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C1 8 7-2 12 9c11-1 5-11 0 0',
  mpha: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  me: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
  chat: 'M4 16a9 9 0 1 1 4 4l-6 2z',
  morning: 'M2 19h20M6 17a6 6 0 0 1 12 0M12 3v4M3 8l3 3M21 8l-3 3',
  night: 'M10 3a9 9 0 1 0 11 11A9 9 0 0 1 10 3z',
   right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', check: 'M5 12.500l4.500 4.500L19 7.500', watch: 'M8 7h8a2 2 0 012 2v6a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 012-2zM9 7l.6-4h4.800L15 7M9 17l.6 4h4.800l.6-4M12 10v2.500l1.500 1', today: 'M12 4v2M12 18v2M4 12h2M18 12h2M6.300 6.300l1.400 1.400M16.300 16.300l1.400 1.400M17.700 6.300l-1.400 1.400M7.700 16.300l-1.400 1.400M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7', plan: 'M5 19c5 0 3-7 7-7s2-7 7-7M5 19h.01M19 5h.01', health: 'M4 12h3.500l2-5 4 10 2.200-5H20', nutrition: 'M12 20c5-2 7-5.500 7-9.500C19 8 17 6 15 6c-1.300 0-2.300.600-3 1.500C11.300 6.600 10.300 6 9 6c-2 0-4 2-4 4.500C5 14.500 7 18 12 20zM12 7.500C12 5.500 13 4 15 3.500', visits: 'M5 6.500h14V19H5zM5 10.500h14M9 4v4M15 4v4', flake: 'M12 4v16M5 8l14 8M19 8L5 16', spark: 'M12 4v5M12 15v5M4 12h5M15 12h5' };
export const icon = k => s('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' }, s('path', { d: PATHS[k] }));
export const num = v => (typeof v === 'number' ? v.toLocaleString(getLang() === 'es' ? 'es-MX' : 'en-US', { maximumFractionDigits: 4 }) : tx(v));

export const head = (label, title, extra) => h('header', { class: 'head' }, h('div', { class: 'head-t' }, label && h('p', { class: 'label' }, label), h('h1', { tabindex: '-1' }, title)), extra);
export const card = (cls, ...kids) => h('section', { class: 'card ' + (cls || '') }, kids);
export const title = (text, extra) => h('div', { class: 'between' }, h('h2', {}, text), extra && h('span', { class: 'label num' }, extra));
/* One line that opens a sheet, or a block that opens in place: secondary things stay one touch away. */
export const link = (text, sub, onclick, key) => h('li', {}, h('button', { type: 'button', class: 'line', 'data-k': key, onclick }, PATHS[key] && icon(key), h('span', { class: 'grow' }, h('span', { class: 'block' }, text), sub && h('span', { class: 'muted block' }, sub)), icon('right')));
export const fold = (text, extra, ...kids) => h('details', { class: 'card fold' }, h('summary', {}, h('span', {}, text), extra && h('small', { class: 'num' }, extra)), kids);
export const calmly = (what, more) => h('div', { class: 'quiet' }, h('img', { src: '/insider-key-prueba/img/symbol.png', alt: '', width: 503, height: 365 }), h('p', { class: 'lead2' }, what), more && h('p', { class: 'muted' }, more));
export const empty = (what, more) => h('div', { class: 'empty' }, h('p', {}, what), more && h('p', { class: 'muted small' }, more));
export const tile = (value, label, unit, sub) => h('div', { class: 'card tile' }, h('p', { class: 'mid num' }, value, unit && h('span', { class: 'unit' }, unit)), h('p', { class: 'label' }, label), sub && h('p', { class: 'small muted' }, sub));
export const cols = (...all) => { const c = all.map(x => x && [x].flat().filter(Boolean)).filter(x => x?.length); return h('div', { class: 'cols n' + c.length }, c.map(x => h('div', { class: 'stack rise' }, x))); };
export const chips = (items, picked, pick, label) => h('div', { class: 'chips slide', role: 'group', 'aria-label': label }, items.map(([k, text]) => h('button', { type: 'button', class: 'chip', 'data-k': label + k, 'aria-pressed': String(k === picked), onclick: () => pick(k) }, text)));

/* Replaces only its own content and gives the focus back to the same control. */
export function keepFocus(fn) { const k = document.activeElement?.dataset?.k; fn(); if (k) document.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }
export function live(cls, fn) { const n = h('div', { class: cls }), up = () => keepFocus(() => n.replaceChildren(...[fn(up)].flat(Infinity).filter(Boolean))); up(); return n; }

/* Gauges fill once per visit; later renders appear already filled. */
const drawn = new Set();
export function gauge(key, value, { ring, unit = '%', label, sub }) {
  const v = Math.max(0, Math.min(1, value || 0)), first = !drawn.has(key) && !calm(); drawn.add(key);
  const d = ring ? 'M50 5a45 45 0 110 90a45 45 0 110-90' : 'M20.302 79.698A42 42 0 1 1 79.698 79.698', id = 'g' + key;
  const line = s('path', { d, pathLength: 100, class: 'g-on', stroke: `url(#${id})` });
  line.style.strokeDasharray = '100 200'; line.style.strokeDashoffset = first ? 100 : 100 - v * 100; if (!v) line.style.opacity = 0;
  /* The light at the end of the line walks with it. */
  const tip = !ring && v > 0 && s('g', {}, s('circle', { r: 6.2, class: 'halo' }), s('circle', { r: 3.4, class: 'tip' })), at = x => { if (!tip) return; const a = (135 + 270 * x) * Math.PI / 180; tip.setAttribute('transform', `translate(${50 + 42 * Math.cos(a)} ${50 + 42 * Math.sin(a)})`); }; at(first ? 0 : v);
  const n = h('span', { class: 'num' }, first ? 0 : Math.round(v * 100));
  if (first) { const t0 = performance.now(), dur = 1300, step = now => { const p = Math.min(1, Math.max(0, now - t0) / dur), e = 1 - (1 - p) ** 3; n.textContent = Math.round(v * 100 * e); line.style.strokeDashoffset = 100 - v * 100 * e; at(v * e); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  return h('div', { class: ring ? 'gauge ring' : 'gauge arc', role: 'img', 'aria-label': `${Math.round(v * 100)}% ${label || ''}` },
    s('svg', { viewBox: ring ? '0 0 100 100' : '0 0 100 82' }, s('defs', {}, s('linearGradient', { id, x1: 0, y1: 1, x2: 1, y2: 0 }, s('stop', { offset: 0, 'stop-color': '#8cc2e6' }), s('stop', { offset: 1, 'stop-color': '#f2f7fa' }))), s('path', { d, class: 'g-off' }), line, tip),
    h('div', { class: 'g-in' }, h('p', { class: ring ? 'mid' : 'big' }, n, h('span', { class: 'unit' }, unit)), !ring && label && h('p', {}, label), !ring && sub && h('p', { class: 'muted' }, sub)));
}

export function spark(values, w = 48, hgt = 24) {
  const v = values.filter(x => typeof x === 'number'); if (v.length < 2) return null;
  const lo = Math.min(...v), span = Math.max(...v) - lo || 1, p = v.map((x, i) => [4 + i * (w - 8) / (v.length - 1), v.every(y => y === v[0]) ? hgt / 2 : hgt - 4 - (x - lo) / span * (hgt - 8)]);
  return s('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'spark', 'aria-hidden': 'true' }, s('path', { d: 'M' + p.map(q => q.map(n => n.toFixed(1)).join(' ')).join('L') }), s('circle', { cx: p.at(-1)[0], cy: p.at(-1)[1], r: 2.6 }));
}

export const langSwitch = (pick, prefix = "") => h('div', { class: 'langs', role: 'group', 'aria-label': t('Language', 'Idioma') }, [['en', 'English'], ['es', 'Español']].map(([k, n]) => h('button', { type: 'button', class: 'chip', lang: k, 'data-k': prefix + 'lang' + k, 'aria-pressed': String(getLang() === k), onclick: () => pick(k) }, n)));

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
