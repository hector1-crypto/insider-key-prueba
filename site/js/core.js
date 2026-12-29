/* Shared helpers. Never use innerHTML with data: h() only creates nodes and text. */
const SVG = 'http://www.w3.org/2000/svg';
function put(n, kids) { for (const k of [kids].flat(Infinity)) if (k !== null && k !== undefined && k !== false) n.append(k instanceof Node ? k : String(k)); return n; }
function make(n, a) { for (const [k, v] of Object.entries(a || {})) { if (v === null || v === undefined || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'value' || k === 'checked') n[k] = v; else n.setAttribute(k, v === true ? '' : v); } return n; }
export const h = (t, a, ...kids) => put(make(document.createElement(t), a), kids);
export const s = (t, a, ...kids) => put(make(document.createElementNS(SVG, t), a), kids);
export const $ = (q, r = document) => r.querySelector(q);

/* English first, Spanish second. Every visible string is an inline pair: t('Today', 'Hoy'). Data fields may be {en, es}. */
let lang = 'en'; try { lang = localStorage.getItem('ik-lang') === 'es' ? 'es' : 'en'; } catch {}
document.documentElement.lang = lang;
export const getLang = () => lang;
export function setLang(l) { lang = l === 'es' ? 'es' : 'en'; try { localStorage.setItem('ik-lang', lang); } catch {} document.documentElement.lang = lang; }
export const t = (en, es) => (lang === 'es' ? es ?? en : en);
export const tx = v => (v && typeof v === 'object' ? v[lang] || v.en || v.es || '' : v ?? '');
const loc = () => (lang === 'es' ? 'es-MX' : 'en-US');
/* Dates travel as YYYY-MM-DD and are read as UTC so they never shift a day. */
export const fmtDate = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (/^\d{4}-\d\d-\d\d/.test(d || '') ? new Intl.DateTimeFormat(loc(), { timeZone: 'UTC', ...o }).format(new Date(d.slice(0, 10) + 'T00:00:00Z')) : t('date pending', 'fecha pendiente'));
export const money = cents => new Intl.NumberFormat(loc(), { style: 'currency', currency: 'MXN' }).format((cents || 0) / 100);
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());

/* Throws Error with .status and .code. The X-IK header is the CSRF check. */
export async function api(method, path, body) {
  const file = body instanceof Blob;
  const r = await fetch('/api' + path, { method, credentials: 'same-origin', headers: { 'X-IK': '1', ...(body && !file ? { 'Content-Type': 'application/json' } : {}) }, body: file ? body : body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && !path.startsWith('/login')) location.href = '/insider-key-prueba/'; const e = new Error(tx(j.message) || t('Something went wrong. Try again.', 'Algo falló. Intenta de nuevo.')); e.status = r.status; e.code = j.error; throw e; }
  return j;
}
export function toast(text) { $('.toast')?.remove(); const n = h('div', { class: 'toast', role: 'status' }, text); document.body.append(n); setTimeout(() => n.remove(), 3200); }
/* Light dome from the pressed button across its card. */
export function wave(btn) { const c = btn.closest('.card'); if (!c) return; const a = btn.getBoundingClientRect(), b = c.getBoundingClientRect(), w = h('div', { class: 'wave', 'aria-hidden': 'true' }); w.style.setProperty('--wx', a.x + a.width / 2 - b.x + 'px'); w.style.setProperty('--wy', a.y + a.height / 2 - b.y + 'px'); c.append(w); c.classList.add('lit'); setTimeout(() => { w.remove(); c.classList.remove('lit'); }, 2400); }
export function modal(title, ...kids) { const d = h('dialog', { 'aria-label': title }, h('div', { class: 'between' }, h('h2', {}, title), h('button', { class: 'chip', type: 'button', onclick: () => d.close() }, t('Close', 'Cerrar'))), h('div', { class: 'stack', style: 'margin-top:16px' }, kids)); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d; }
export const bar = v => { const i = h('i'); i.style.transform = 'scaleX(0)'; requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transform = `scaleX(${Math.max(0, Math.min(1, v || 0))})`; })); return h('div', { class: 'bar', 'aria-hidden': 'true' }, i); };
/* A figure counts up once when it appears; the final value is there from the start for screen readers and reduced motion. */
export function countUp(n, v) {
  if (typeof v !== 'number' || v < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return n;
  const t0 = performance.now(), step = now => { const p = Math.min(1, Math.max(0, now - t0) / 800); n.textContent = Math.round(v * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
  n.setAttribute('aria-label', v); requestAnimationFrame(step); return n;
}
export const STATUS = { optimal: ['Optimal', 'Óptimo'], improve: ['To improve', 'Por mejorar'], important: ['Important', 'Importante'], priority: ['Priority', 'Prioritario'] };
export const status = k => h('span', { class: 'st ' + (STATUS[k] ? k : '') }, STATUS[k] ? t(...STATUS[k]) : t('Pending review', 'Por revisar'));

/* Signing out always leaves: it does not wait for a slow answer or for another tab, and the key of this tab is gone first. */
export async function leave() {
  const told = api('POST', '/logout').catch(() => {});
  await Promise.race([told, new Promise(ok => setTimeout(ok, 1200))]);
  if (globalThis.IK_PAGES) try { sessionStorage.removeItem('ik-vault'); sessionStorage.removeItem('ik-session'); } catch { /* nothing kept */ }
  location.replace('/insider-key-prueba/');
}
/* Going back after signing out never shows the page that was open. */
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
