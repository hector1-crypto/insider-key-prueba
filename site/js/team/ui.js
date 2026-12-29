/* Shared pieces of the staff platform: state, permissions, sheets, loading and small graphics. */
import { h, s, $, t, tx, fmtDate, toast, bar } from '../core.js';
import { opt } from './schema.js';

export const app = { me: null };
export const can = (kind, p) => (app.me?.can?.[kind] || '').includes(p);
export const has = section => (app.me?.menu || []).includes(section);
export const go = hash => { location.hash = hash; };
export const patientLink = (id, tab) => `#/patients/${encodeURIComponent(id)}${tab ? '/' + tab : ''}`;
export const short = d => fmtDate(d, { day: 'numeric', month: 'short' });
export const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const daysTo = (a, b) => Math.round((new Date(b.slice(0, 10) + 'T00:00:00Z') - new Date(a.slice(0, 10) + 'T00:00:00Z')) / 864e5);
export const stamp = v => { const d = new Date(typeof v === 'string' && /^\d{4}-\d\d-\d\d \d/.test(v) ? v.replace(' ', 'T') + 'Z' : v); return !v || isNaN(d) ? '' : new Intl.DateTimeFormat(t('en-US', 'es-MX'), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Mexico_City' }).format(d); };
export const plural = (n, one, many) => `${n} ${n === 1 ? t(...one) : t(...many)}`;
export const errText = e => (e instanceof TypeError ? t('No connection with the server. Check it and try again.', 'No hay conexión con el servidor. Revísala e intenta de nuevo.') : e.message);

/* A dialog sits above the page, so the message moves inside it when one is open. */
export function say(text) { toast(text); const open = [...document.querySelectorAll('dialog[open]')].pop(); if (open) open.append($('.toast')); }

export const empty = (text, ...action) => h('div', { class: 'empty stack' }, h('p', {}, text), action);
export const head = (title, ...right) => h('div', { class: 'sec-head' }, h('h2', {}, title), h('div', { class: 'chips' }, right));
export const pageHead = (label, title, ...right) => h('header', { class: 'page-head' }, h('div', {}, label ? h('p', { class: 'label' }, label) : null, h('h1', { tabindex: '-1' }, title)), h('div', { class: 'chips' }, right));
export const small = (text, onclick, cls = '') => h('button', { type: 'button', class: 'btn2 sm ' + cls, onclick }, text);
export const chip = (text, cls = '') => h('span', { class: 'tag ' + cls }, text);
export const dot = (text, cls = '') => h('span', { class: 'st ' + cls }, text);
/* Fields may be numbers, text or {en, es}. */
export const dots = (...a) => a.map(tx).filter(Boolean).join(' · ');
const TITLE = /^(dra?|lic|ing|mtr[oa])\.?$/i;
export const firstName = n => { const w = String(n || '').split(/\s+/); return w.slice(0, TITLE.test(w[0]) ? 2 : 1).join(' '); };
export const initials = n => String(n || '').split(/\s+/).filter(w => w && !TITLE.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·';
/* Accounts named after their role (or numbered, like "Doctor Insiders 1") are called by their whole name. */
export const ROLE_NAMES = { clinical_assistant: 'Clinical Assistant', insider_guide: 'Insider Guide', admin_finance: 'Administration & Finance', front_desk: 'Front Desk' };
export const wholeName = m => m.name === opt('role', m.role) || m.name === ROLE_NAMES[m.role] || /\d$/.test(m.name);
const PEOPLE = ['#6cc4ff', '#5fdccb', '#a99cff', '#86e0a0', '#ffb08f', '#8fa8ff', '#f0a6d8'];
export const avatar = n => { const e = h('span', { class: 'avatar', 'aria-hidden': 'true' }, initials(n)); e.style.setProperty('--p', PEOPLE[[...String(n || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % PEOPLE.length]); return e; };
export const patientState = p => h('span', { class: 'chips tight' }, chip(opt('patstate', p.state), 'solid'), p.paused ? chip(t('Paused', 'En pausa'), 'warn') : null);
const TONE = { active: 'optimal', paused: 'important', to_confirm: 'improve', confirmed: 'optimal', change_requested: 'important', done: 'optimal', paid: 'optimal', overdue: 'priority', due: 'improve', received: 'improve', reviewed: 'optimal', high: 'priority', mid: 'important', low: 'improve' };
export const state = (set, v) => dot(opt(set, v) || t('pending', 'pendiente'), TONE[v] || '');
export const URGENCY = { high: ['Urgent', 'Urgente'], mid: ['This week', 'Esta semana'], low: ['When possible', 'Cuando se pueda'] };
export const urgency = u => dot(URGENCY[u] ? t(...URGENCY[u]) : t('Notice', 'Aviso'), TONE[u] || '');

/* Draft, published and archived always carry the word, not only a color. */
export function visibility(rec, internal) {
  if (rec.status === 'archived') return chip(t('Archived', 'Archivado'), 'off');
  if (internal) return chip(t('Team only', 'Solo equipo'), 'off');
  return rec.status === 'published' ? chip(t('Published', 'Publicado'), 'pub') : chip(t('Draft', 'Borrador'), 'draft');
}
/* Closed, it only says how many things there are. */
export const fold = (title, extra, ...kids) => h('details', { class: 'card fold' }, h('summary', {}, h('span', {}, title), extra ? h('small', { class: 'num' }, extra) : null), kids);
export const flagBox = (texts, title) => { const f = fold(title || t('Needs review', 'Requiere revisión'), texts.length, h('ul', {}, texts.map(x => h('li', {}, oneLang(x?.text ?? x))))); f.classList.add('flag'); return f; };
/* Notes written as "English / Español" show only the language in use. */
const oneLang = x => { const s = tx(x), p = String(s ?? '').split(' / '); return p.length === 2 ? t(p[0], p[1]) : s; };
export const flagLine = text => (text ? h('p', { class: 'st important flagline' }, h('span', {}, oneLang(text))) : null);
/* The first ones, and the rest with one touch. keep remembers the choice when the page is drawn again. */
export function someOf(list, row, { few = 8, cls = 'list', keep = {}, key = 'all' } = {}) {
  const box = h('div', { class: 'stack' }), draw = () => box.replaceChildren(...[h('ul', { class: cls }, (keep[key] ? list : list.slice(0, few)).map(row)), list.length > few ? h('button', { type: 'button', class: 'btn2 sm more', onclick: () => { keep[key] = !keep[key]; draw(); $('.more', box)?.focus({ preventScroll: true }); } }, keep[key] ? t('Show less', 'Ver menos') : t(`Show all ${list.length}`, `Ver los ${list.length}`)) : null].filter(Boolean));
  draw(); return box;
}

/* Loading, error with retry, then content. Late answers from a page already left are dropped. */
export async function load(box, ask, draw) {
  box.replaceChildren(h('div', { class: 'skeleton stack', role: 'status' }, h('span', { class: 'sr' }, t('Loading', 'Cargando')), h('i'), h('i'), h('i')));
  const ticket = (box.ticket = {});
  try { const data = await ask(); if (box.ticket !== ticket) return; box.replaceChildren(); await draw(data, box); }
  catch (e) {
    if (box.ticket !== ticket) return;
    if (!e.status && !(e instanceof TypeError && /fetch|network|load failed/i.test(e.message))) console.error(e);
    const text = e.status === 403 ? t('Your role does not open this section.', 'Tu rol no abre esta sección.') : e.status ? e.message : /fetch|load failed|network/i.test(e.message) ? errText(e) : t('This page could not be drawn. Reload it.', 'No se pudo mostrar esta página. Vuelve a cargarla.');
    box.replaceChildren(h('div', { class: 'empty stack', role: 'alert' }, h('p', { class: 'err' }, text), h('div', {}, small(t('Try again', 'Intentar de nuevo'), () => load(box, ask, draw)))));
  }
}

/* Chrome may close several dialogs with one Escape, or skip the question: the key is taken first and only acts on the top one. */
function onEscape(d, fn) {
  const key = e => { if (e.key === 'Escape' && [...document.querySelectorAll('dialog[open]')].pop() === d) { e.preventDefault(); e.stopImmediatePropagation(); fn(); } };
  addEventListener('keydown', key, true); d.addEventListener('close', () => removeEventListener('keydown', key, true));
}
/* Side sheet. guard() returns false when it may not close yet. */
export function sheet(title, body, { guard, cls = '', sub } = {}) {
  const d = h('dialog', { class: 'sheet ' + cls, 'aria-label': title });
  const api = { el: d, guard, async close(force) { if (!force && api.guard && !(await api.guard())) return false; d.close(); return true; } };
  const headBox = h('div', { class: 'sheet-head' }, h('div', {}, h('h2', {}, title), sub ? h('div', { class: 'chips tight' }, sub) : null), h('button', { class: 'btn2 sm', type: 'button', onclick: () => api.close() }, t('Close', 'Cerrar')));
  d.append(headBox, h('div', { class: 'sheet-body stack' }, body));
  d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); api.close(); });
  onEscape(d, () => api.close()); d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); return api;
}
/* Resolves with the value of the chosen button, or null. choices: [[value, label, main?]] */
export function ask(title, text, choices) {
  return new Promise(res => {
    let out = null;
    const d = h('dialog', { 'aria-label': title, class: 'ask' }, h('h2', {}, title), h('div', { class: 'stack' }, [text].flat().map(x => (x instanceof Node ? x : h('p', { class: 'muted' }, x)))), h('div', { class: 'chips end' }, choices.map(([v, l, main]) => h('button', { type: 'button', class: main ? 'btn' : 'btn2', onclick: () => { out = v; d.close(); } }, l))));
    onEscape(d, () => d.close()); d.addEventListener('close', () => { d.remove(); res(out); }); document.body.append(d); d.showModal();
  });
}
export const sure = (title, text, yes) => ask(title, text, [[false, t('Go back', 'Regresar')], [true, yes, true]]);
/* Runs an action once with the button locked; errors are always said. */
export async function run(btn, fn) { if (btn) btn.disabled = true; try { return await fn(); } catch (e) { say(errText(e)); return undefined; } finally { if (btn) btn.disabled = false; } }

const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export function count(node, to, done = v => String(v)) {
  if (still() || !to) { node.textContent = done(to); return node; }
  const t0 = performance.now(); node.textContent = done(0);
  const step = now => { const k = Math.min(1, (now - t0) / 900); node.textContent = done(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); return node;
}
export function ring(v, label) {
  const p = Math.max(0, Math.min(1, v || 0)), c = 2 * Math.PI * 42;
  const arc = s('circle', { cx: 50, cy: 50, r: 42, class: 'arc', 'stroke-dasharray': `${c} ${c}`, 'stroke-dashoffset': c });
  requestAnimationFrame(() => requestAnimationFrame(() => arc.setAttribute('stroke-dashoffset', c * (1 - p))));
  if (!p) arc.setAttribute('visibility', 'hidden');
  return h('div', { class: 'ring', role: 'img', 'aria-label': `${label || ''} ${Math.round(p * 100)}%` }, s('svg', { viewBox: '0 0 100 100' }, s('circle', { cx: 50, cy: 50, r: 42, class: 'track' }), arc), count(h('span', { class: 'num' }), Math.round(p * 100), n => n + '%'));
}
export function spark(series) {
  const v = (series || []).map(x => Number(x.value ?? x)).filter(Number.isFinite);
  if (v.length < 2) return null;
  const lo = Math.min(...v), hi = Math.max(...v), pt = v.map((y, i) => [3 + (i * 58) / (v.length - 1), 21 - ((y - lo) / (hi - lo || 1)) * 18]);
  return s('svg', { class: 'spark', viewBox: '0 0 64 24', role: 'img', 'aria-label': t('Trend: ', 'Tendencia: ') + v.join(', ') }, s('polyline', { points: pt.map(p => p.join()).join(' ') }), s('circle', { cx: pt.at(-1)[0], cy: pt.at(-1)[1], r: 2.4 }));
}
export const progress = v => (v === null || v === undefined ? h('span', { class: 'muted' }, t('no sessions yet', 'sin sesiones aún')) : h('span', { class: 'prog' }, bar(v), h('span', { class: 'num' }, Math.round(v * 100) + '%')));

/* Pills with a light that slides to the chosen one. items: [[key, label, count?]] */
export function pills(items, current, pick, label) {
  const glide = h('i', { class: 'glide', 'aria-hidden': 'true' });
  const box = h('div', { class: 'pills', role: 'tablist', 'aria-label': label }, glide, items.map(([k, l, n]) => h('button', { type: 'button', role: 'tab', 'data-k': k, 'aria-selected': String(k === current), tabindex: k === current ? '0' : '-1', onclick: () => { set(k); pick(k); } }, l, n ? h('small', { class: 'num' }, n) : null)));
  const move = () => { const b = box.querySelector('[aria-selected=true]'); if (!b || !b.offsetWidth) return; glide.style.width = b.offsetWidth + 'px'; glide.style.height = b.offsetHeight + 'px'; glide.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`; box.classList.add('ready'); };
  const set = k => { for (const b of box.querySelectorAll('button')) { const on = b.dataset.k === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) box.scrollTo({ left: b.offsetLeft - 40, behavior: 'smooth' }); } move(); };
  box.addEventListener('keydown', e => { const all = [...box.querySelectorAll('button')], i = all.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && i >= 0) { e.preventDefault(); const b = all[(i + d + all.length) % all.length]; b.focus(); b.click(); } });
  let seen = false; new ResizeObserver(() => { move(); if (!seen) { seen = true; const b = box.querySelector('[aria-selected=true]'); if (b && b.offsetLeft + b.offsetWidth > box.clientWidth - 24) box.scrollLeft = b.offsetLeft - 40; } }).observe(box); return box;
}
export const pillsSmall = (...a) => { const p = pills(...a); p.classList.add('phone-nav'); return p; };
export const tile = (d, cls = '') => h('span', { class: 'tile ' + cls }, h('small', {}, fmtDate(d, { month: 'short' })), h('b', { class: 'num' }, fmtDate(d, { day: 'numeric' })));
/* Opens a small list to choose a patient. */
export function patientSelect(list, onpick, label) {
  const sel = h('select', { onchange: () => sel.value && onpick(sel.value) }, h('option', { value: '' }, t('Choose a patient', 'Elige un paciente')), list.map(p => h('option', { value: p.id }, p.name)));
  return h('label', { class: 'field' }, label || t('Patient', 'Paciente'), sel);
}
/* The temporary password is shown once and never stored in the page. */
export function showPassword(user, pass) {
  const code = h('code', { class: 'secret' }, pass);
  const copy = h('button', { type: 'button', class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(pass); copy.textContent = t('Copied', 'Copiada'); } catch { getSelection().selectAllChildren(code); copy.textContent = t('Selected: press copy on your keyboard', 'Seleccionada: cópiala con el teclado'); } } }, t('Copy password', 'Copiar contraseña'));
  const box = sheet(t('Temporary password', 'Contraseña temporal'), [h('p', {}, t('User', 'Usuario'), ': ', h('strong', {}, user)), code, h('p', { class: 'muted' }, t('It is shown only this time. The person must change it when signing in. Give it in person or by a safe channel.', 'Solo se muestra esta vez. La persona debe cambiarla al entrar. Entrégala en persona o por un medio seguro.')), h('div', {}, copy)], { cls: 'center' });
  box.el.addEventListener('close', () => { code.textContent = ''; });
}
