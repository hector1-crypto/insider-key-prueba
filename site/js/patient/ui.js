/* Drawing pieces shared by the patient pages. */
import { h, s, t, tx, getLang, modal, toast } from '/insider-key-prueba/js/core.js';
import { S, load, why } from './state.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const PATHS = { right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', check: 'M5 12.500l4.500 4.500L19 7.500', watch: 'M8 7h8a2 2 0 012 2v6a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 012-2zM9 7l.6-4h4.800L15 7M9 17l.6 4h4.800l.6-4M12 10v2.500l1.500 1', flake: 'M12 4v16M5 8l14 8M19 8L5 16', spark: 'M12 4v5M12 15v5M4 12h5M15 12h5' };
export const icon = k => s('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' }, s('path', { d: PATHS[k] }));
export const num = v => (typeof v === 'number' ? v.toLocaleString(getLang() === 'es' ? 'es-MX' : 'en-US', { maximumFractionDigits: 2 }) : tx(v));

export const head = (label, title, extra) => h('header', { class: 'head' }, h('div', { class: 'head-t' }, label && h('p', { class: 'label' }, label), h('h1', { tabindex: '-1' }, title)), extra);
export const card = (cls, ...kids) => h('section', { class: 'card ' + (cls || '') }, kids);
export const title = (text, extra) => h('div', { class: 'between' }, h('h2', {}, text), extra && h('span', { class: 'label num' }, extra));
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
  const d = ring ? 'M50 5a45 45 0 110 90a45 45 0 110-90' : 'M14.600 78.300A46 46 0 1185.400 78.300', id = 'g' + key;
  const line = s('path', { d, pathLength: 100, class: 'g-on', stroke: `url(#${id})` });
  line.style.strokeDasharray = '100 200'; line.style.strokeDashoffset = first ? 100 : 100 - v * 100; if (!v) line.style.opacity = 0;
  const n = h('span', { class: 'num' }, first ? 0 : Math.round(v * 100));
  if (first) { const t0 = performance.now(), dur = 1300, step = now => { const p = Math.min(1, Math.max(0, now - t0) / dur), e = 1 - (1 - p) ** 3; n.textContent = Math.round(v * 100 * e); line.style.strokeDashoffset = 100 - v * 100 * e; if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  return h('div', { class: ring ? 'gauge ring' : 'gauge arc', role: 'img', 'aria-label': `${Math.round(v * 100)}% ${label || ''}` },
    s('svg', { viewBox: ring ? '0 0 100 100' : '0 0 100 82' }, s('defs', {}, s('linearGradient', { id, x1: 0, y1: 1, x2: 1, y2: 0 }, s('stop', { offset: 0, 'stop-color': '#8cc2e6' }), s('stop', { offset: 1, 'stop-color': '#f2f7fa' }))), s('path', { d, class: 'g-off' }), line),
    h('div', { class: 'g-in' }, h('p', { class: ring ? 'mid' : 'big' }, n, h('span', { class: 'unit' }, unit)), !ring && label && h('p', {}, label), !ring && sub && h('p', { class: 'muted' }, sub)));
}

export function spark(values, w = 48, hgt = 24) {
  const v = values.filter(x => typeof x === 'number'); if (v.length < 2) return null;
  const lo = Math.min(...v), span = Math.max(...v) - lo || 1, p = v.map((x, i) => [4 + i * (w - 8) / (v.length - 1), v.every(y => y === v[0]) ? hgt / 2 : hgt - 4 - (x - lo) / span * (hgt - 8)]);
  return s('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'spark', 'aria-hidden': 'true' }, s('path', { d: 'M' + p.map(q => q.map(n => n.toFixed(1)).join(' ')).join('L') }), s('circle', { cx: p.at(-1)[0], cy: p.at(-1)[1], r: 2.6 }));
}

export const langSwitch = pick => h('div', { class: 'langs', role: 'group', 'aria-label': t('Language', 'Idioma') }, [['en', 'English'], ['es', 'Español']].map(([k, n]) => h('button', { type: 'button', class: 'chip', lang: k, 'data-k': 'lang' + k, 'aria-pressed': String(getLang() === k), onclick: () => pick(k) }, n)));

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
