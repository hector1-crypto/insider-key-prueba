/* What the server allows this patient to see, plus dates. Pages only read from here. */
import { api, t, tx, toast, wave } from '/insider-key-prueba/js/core.js';
import { dueOn, counted } from '/insider-key-prueba/js/routine.js';

export const S = { me: null, my: null, page: 'today', render: null, go: null };
/* A record keeps its own fields first: an indicator has a clinical `status` of its own. */
export const recs = kind => (S.my.records?.[kind] || []).map(r => (r.data ? { created_at: r.created_at, ...r.data, id: r.id } : r));
export const load = async () => { S.my = await api('GET', '/my'); };
export const now = () => S.my.today;
export const list = v => (Array.isArray(v) ? v : tx(v) ? [v] : []).map(tx).filter(Boolean);
export const sees = page => S.my.visible_sections.includes(page);

const day = d => new Date(d + 'T00:00:00Z');
export const add = (d, n) => new Date(+day(d) + n * 864e5).toISOString().slice(0, 10);
export const between = (a, b) => Math.round((day(b) - day(a)) / 864e5);
export const dow = d => (day(d).getUTCDay() + 6) % 7; // Monday = 0
/* Timestamps are stored in UTC; the clinic lives in Mexico City. */
export const dayOf = at => (at ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date(at)) : '');
export const byDate = (a, b) => ((a.date || '') + (a.time || '')).localeCompare((b.date || '') + (b.time || ''));

export const plan = () => {
  const rank = ['active', 'closing', 'paused', 'proposed', 'finished'], all = recs('plan').filter(p => p.state !== 'cancelled');
  return all.sort((a, b) => (rank.indexOf(a.state) + 9) % 9 - (rank.indexOf(b.state) + 9) % 9 || (b.start || '').localeCompare(a.start || ''))[0] || null;
};
/* A plan told in weeks and percentage. Before its first day, the pages show how that first day will be. */
export const inWeeks = () => plan()?.layout === 'weeks';
export const planDay = () => { const p = plan(); return p?.layout === 'weeks' && p.start > now() ? p.start : now(); };
export function weeks(p = plan()) {
  if (!p?.start || !p.end) return null;
  const total = Math.max(1, Math.ceil((between(p.start, p.end) + 1) / 7)), at = Math.max(0, Math.min(total, Math.ceil((between(p.start, now()) + 1) / 7)));
  return { at, total, value: at / total };
}
export const dueToday = x => dueOn(x, plan(), now());
export const treatments = () => { const p = plan(); return recs('treatment').filter(x => !p || !x.plan || x.plan === p.key); };
/* Sessions of the current plan. `done` stays null until the clinic writes how many are done. */
export function sessions() {
  const l = treatments(), total = l.reduce((n, x) => n + (+x.sessions || 0), 0);
  return total ? { total, open: l.filter(x => !+x.sessions).length, done: counted(l) ? l.reduce((n, x) => n + Math.min(+x.done || 0, +x.sessions || 0), 0) : null } : null;
}
export function progress() {
  const list = treatments(), total = list.reduce((n, x) => n + (+x.sessions || 0), 0), done = list.reduce((n, x) => n + Math.min(+x.done || 0, +x.sessions || 0), 0);
  if (total && counted(list)) return { done, total, value: done / total };
  /* Without a list of sessions, the clinic's own figure is used when it is a number. */
  const said = plan()?.progress_reported, share = typeof said === 'number' ? said : /^\s*\d+([.,]\d+)?\s*%?\s*$/.test(said || '') ? parseFloat(said.replace(',', '.')) : null;
  return share === null || share > 100 ? null : { value: share > 1 || /%/.test(said) ? share / 100 : share };
}
export const diagnoses = () => recs('diagnosis').sort((a, b) => (b.date || b.key || '').localeCompare(a.date || a.key || ''));
const open = a => a.state !== 'done' && a.state !== 'cancelled';
/* A visit of today stops being the next one when its hour has passed at the clinic. */
const clock = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit' }).format(new Date());
export const over = a => a.date < now() || (a.date === now() && !!a.time && a.time < clock());
export const upcoming = () => recs('appointment').filter(a => open(a) && !over(a)).sort(byDate);
export const past = () => recs('appointment').filter(a => !open(a) || over(a)).sort((a, b) => byDate(b, a));

/* The team reads this text next to the mark, so it is the plain name and not an id. */
const plain = v => (v && typeof v === 'object' ? v.en || v.es : v) || '';
export const itemOf = x => plain(x.name) + ' · ' + (x.time || 'application');
export const nameOf = x => plain(x.name);

/* Routine marks: the last one for a day and item wins. */
export const marked = (item, d = now()) => { const l = recs('log').filter(x => x.item === item && x.date === d).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '')); return !!l.at(-1)?.done; };
export async function mark(item, done) {
  await api('POST', '/my/log', { date: now(), item, done });
  const logs = S.my.records.log ||= [];
  S.my.records.log = [...logs.filter(r => { const x = r.data || r; return x.item !== item || x.date !== now(); }), { data: { date: now(), item, done } }];
}
export const why = e => (e.status ? e.message : t('There is no connection. Nothing was sent; try again.', 'No hay conexión. No se envió nada; intenta de nuevo.'));
/* An open dialog covers the page, so the notice goes inside it. */
export function say(text) { toast(text); const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d) d.append(document.querySelector('.toast')); }
/* Press, send, wave of light, then the new content. */
export async function act(btn, run, ok) {
  btn.disabled = true;
  try { await run(); wave(btn); say(ok); await Promise.all([load(), new Promise(r => setTimeout(r, 900))]); document.querySelectorAll('dialog').forEach(d => d.close()); S.render(); }
  catch (e) { btn.disabled = false; say(why(e)); }
}
export const pending = () => t('your team is preparing this', 'tu equipo lo está preparando');
export const send = (path, body) => api('POST', '/my/' + path, body);
