/* Forms made from the schema: controls, unsaved-change guard, version conflicts, publish and archive. */
import { h, t, tx, api, fmtDate, money } from '../core.js';
import { KINDS, OPT, opt } from './schema.js';
import { app, can, sheet, ask, sure, say, errText, small, visibility, stamp } from './ui.js';

const lab = f => t(...f[2]);
const blank = v => v === '' || v === null || v === undefined || (Array.isArray(v) && !v.length);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
let uid = 0;

/* Two inputs, English and Spanish. A plain string counts for both and stays a plain string while both are equal. */
function bilingual(v, long, ro, list) {
  const o = v && typeof v === 'object' ? v : { en: v ?? '', es: v ?? '' };
  const one = (l, name) => { const i = h(long ? 'textarea' : 'input', { value: o[l] ?? '', lang: l, rows: long ? 3 : null, readonly: ro, 'aria-label': name, list }); return [h('span', { class: 'lang' }, h('b', { 'aria-hidden': 'true' }, l.toUpperCase()), i), i]; };
  const [a, en] = one('en', t('English', 'Inglés')), [b, es] = one('es', t('Spanish', 'Español'));
  return { node: h('div', { class: 'two' }, a, b), get: () => { const e = en.value.trim(), s = es.value.trim(); return !e && !s ? null : !s ? e : !e ? s : e === s ? e : { en: e, es: s }; } };
}
function repeat(values, make, noun, ro) {
  const rows = []; const box = h('div', { class: 'stack' });
  const add = (v, focus) => {
    const c = make(v), row = { c };
    row.node = h('div', { class: 'item' }, c.node, ro ? null : h('div', { class: 'item-tools' }, h('button', { type: 'button', class: 'mini', 'aria-label': t('Move up', 'Subir'), onclick: () => { const i = rows.indexOf(row); if (i > 0) { rows.splice(i, 1); rows.splice(i - 1, 0, row); box.insertBefore(row.node, rows[i].node); touch(row.node); } } }, '↑'), h('button', { type: 'button', class: 'mini', 'aria-label': t('Remove', 'Quitar'), onclick: () => { const p = row.node.closest('form'); rows.splice(rows.indexOf(row), 1); row.node.remove(); p?.dispatchEvent(new Event('input')); } }, '×')));
    rows.push(row); box.append(row.node); if (focus) { touch(row.node); row.node.querySelector('input,textarea,select')?.focus(); }
  };
  const touch = n => n.closest('form')?.dispatchEvent(new Event('input'));
  (values || []).forEach(v => add(v));
  const more = ro ? null : h('button', { type: 'button', class: 'btn2 sm', onclick: () => add(undefined, true) }, t('Add ' + noun[0], 'Agregar ' + noun[1]));
  return { check: () => rows.map(r => r.c.check?.()).find(Boolean) || '', node: h('div', { class: 'stack' }, box, more ? h('div', {}, more) : rows.length ? null : h('p', { class: 'muted' }, t('Nothing written yet', 'Aún no hay nada escrito'))), get: () => rows.map(r => r.c.get()).filter(v => !blank(v) && !(typeof v === 'object' && !Array.isArray(v) && !Object.values(v).some(x => !blank(x)))) };
}
const input = (type, v, a) => { const i = h('input', { type, value: v ?? '', ...a }); return { node: i, get: () => i.value.trim() || null }; };
const splitTags = s => s.split(',').map(x => x.trim()).filter(Boolean);

function control([name, type, , o = {}], v, ctx, ro) {
  if (o.ro) ro = true;
  const rd = { readonly: ro };
  switch (type) {
    case 'loc': case 'loclong': { let id; const extra = []; if (o.suggest && !ro) { id = 'dl' + ++uid; extra.push(h('datalist', { id }, (ctx.records?.[o.suggest] || []).filter(r => r.status !== 'archived').map(r => h('option', { value: tx(r.data.name) })))); } const c = bilingual(v, type === 'loclong', ro, id); c.node.append(...extra); return c; }
    case 'long': { const i = h('textarea', { rows: 3, value: tx(v), ...rd }); return { node: i, get: () => (i.value.trim() === tx(v) ? v ?? null : i.value.trim() || null) }; }
    /* The clinic's old sheets may bring an hour in words: it stays as text instead of being lost. */
    case 'date': case 'time': return v && type === 'time' && !/^\d\d:\d\d$/.test(tx(v)) ? control([name, 'text', null, {}], v, ctx, ro) : input(type, v, rd);
    case 'email': case 'tel': return input(type, v, rd);
    case 'url': { const c = input('url', v, { ...rd, placeholder: 'https://' }); return { ...c, check: () => (!c.get() || /^https:\/\/\S+$/.test(c.get()) ? '' : t('The link must start with https://', 'El enlace debe empezar con https://')) }; }
    case 'int': case 'num': { const c = input('number', v, { ...rd, step: type === 'int' ? '1' : 'any', min: type === 'int' ? '0' : null, inputmode: 'decimal' }); return { node: c.node, get: () => (c.get() === null ? null : Number(c.get())), check: () => (c.node.validity.badInput || c.node.validity.stepMismatch || c.node.validity.rangeUnderflow ? t('Write a valid number', 'Escribe un número válido') : '') }; }
    case 'numtext': { const old = tx(v), c = input('text', old, rd); return { node: c.node, get: () => { const x = c.get(); if (x !== null && x === String(old)) return v; return x !== null && /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : x; } }; }
    case 'money': { const c = input('number', v === null || v === undefined ? '' : v / 100, { ...rd, step: '0.01', min: '0', inputmode: 'decimal' }); return { node: c.node, get: () => (c.get() === null ? null : Math.round(Number(c.get()) * 100)), check: () => (c.node.validity.valid ? '' : t('Write a valid amount', 'Escribe un monto válido')) }; }
    case 'bool': { const i = h('input', { type: 'checkbox', checked: !!v, disabled: ro }); return { node: h('span', { class: 'switch' }, i, h('i', { 'aria-hidden': 'true' })), get: () => (i.checked ? v || true : v === undefined || v === null ? null : false) }; }
    case 'select': { const keys = Object.keys(OPT[o.set]); const i = h('select', { disabled: ro }, h('option', { value: '' }, o.none ? t(...o.none) : t('Not set', 'Sin definir')), keys.map(k => h('option', { value: k }, opt(o.set, k))), v && !keys.includes(v) ? h('option', { value: v }, v) : null); i.value = v ?? ''; return { node: i, get: () => i.value || null }; }
    case 'tags': { const old = (v || []).map(tx).join(', '), i = h('input', { type: 'text', value: old, ...rd, placeholder: t('separate with commas', 'separa con comas') }); return { node: i, get: () => (i.value === old ? v ?? null : splitTags(i.value)) }; }
    case 'lines': { const old = (v || []).map(x => tx(x?.text ?? x)).join('\n'), i = h('textarea', { rows: 4, value: old, ...rd }); return { node: i, get: () => (i.value === old ? v ?? null : i.value.split('\n').map(x => x.trim()).filter(Boolean)) }; }
    case 'days': {
      const keys = Object.keys(OPT.days), own = Array.isArray(v) ? v : [];
      /* Days may arrive as names or as numbers 0 (Sunday) to 6: the answer keeps the way they came. */
      const numeric = own.some(d => typeof d === 'number'), key = d => (numeric ? keys[(d + 6) % 7] : String(d).slice(0, 3).toLowerCase()), on = new Set(own.map(key));
      const node = h('div', { class: 'chips', role: 'group' }, keys.map(k => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on.has(k)), disabled: ro, onclick: e => { on.has(k) ? on.delete(k) : on.add(k); e.currentTarget.setAttribute('aria-pressed', String(on.has(k))); node.dispatchEvent(new Event('input', { bubbles: true })); } }, opt('days', k))));
      return { node, get: () => { const now = keys.filter(k => on.has(k)); return now.length === own.length && own.every(d => on.has(key(d))) ? v ?? null : numeric ? now.map(k => (keys.indexOf(k) + 1) % 7) : now; } };
    }
    case 'loclist': return repeat(v, x => bilingual(x, false, ro), o.item, ro);
    case 'list': return repeat(v, x => { const cs = o.fields.map(f => [f, control(f, x?.[f[0]], ctx, ro)]); return { node: h('div', { class: 'grid2' }, cs.map(([f, c]) => fieldBox(f, c))), get: () => clean({ ...x }, cs), check: () => cs.map(([, c]) => c.check?.()).find(Boolean) || '' }; }, o.item, ro);
    case 'ref': {
      const recs = (ctx.records?.[o.kind] || []).filter(r => r.status !== 'archived' || r.id === v), i = h('select', { disabled: ro }, h('option', { value: '' }, t('Not linked', 'Sin ligar')), recs.map(r => h('option', { value: r.id }, tx(r.data.name)))); i.value = v ?? '';
      return { node: i, get: () => (i.value ? recs.find(r => String(r.id) === i.value)?.id ?? i.value : null), copy: () => ({ [o.copy]: recs.find(r => String(r.id) === i.value)?.data.name }) };
    }
    default: { const i = h('input', { type: 'text', value: tx(v), ...rd }); return { node: i, get: () => (i.value.trim() === tx(v) ? v ?? null : i.value.trim() || null) }; }
  }
}
function clean(base, cs) { const out = { ...base }; for (const [[name], c] of cs) { const v = c.get(); if (blank(v)) delete out[name]; else out[name] = v; } return out; }
const WIDE = new Set(['loc', 'loclong', 'long', 'list', 'loclist', 'days', 'url', 'tags', 'lines']);
function fieldBox(f, c) {
  const group = ['loc', 'loclong', 'list', 'loclist', 'days'].includes(f[1]), err = h('small', { class: 'err', hidden: true }), hint = f[3]?.hint ? h('small', {}, t(...f[3].hint)) : null, name = h('span', {}, lab(f), f[3]?.req ? ' *' : '');
  c.err = err; c.box = h(group ? 'fieldset' : 'label', { class: 'field ' + (WIDE.has(f[1]) ? 'wide' : '') + (f[1] === 'bool' ? ' boolean' : '') }, group ? h('legend', {}, name) : name, c.node, hint, err);
  return c.box;
}
/* Returns {node, get, changed, valid}. */
export function build(fields, data, ctx = {}, ro = false) {
  const base = { ...data }, cs = fields.map(f => [f, control(f, data?.[f[0]], ctx, ro)]);
  const node = h('div', { class: 'grid2' }, cs.map(([f, c]) => fieldBox(f, c)));
  const get = () => { const out = clean(base, cs); for (const [f, c] of cs) if (f[1] === 'ref' && c.copy && blank(out[f[3].copy])) { const x = c.copy()[f[3].copy]; if (x) out[f[3].copy] = x; } return out; };
  let start = JSON.stringify(clean(base, cs));
  return {
    node, get, changed: () => JSON.stringify(clean(base, cs)) !== start, reset: () => { start = JSON.stringify(clean(base, cs)); },
    valid() { let first; for (const [f, c] of cs) { const msg = f[3]?.req && blank(c.get()) && !blankable(f, c) ? t('This is required', 'Este dato es obligatorio') : c.check?.() || ''; c.err.textContent = msg; c.err.hidden = !msg; c.box.classList.toggle('bad', !!msg); if (msg && !first) first = c.box; } first?.querySelector('input,select,textarea')?.focus(); return !first; },
  };
}
const blankable = (f, c) => f[1] === 'bool' && c.get() !== undefined;

/* One dirty form at a time: the router and the browser ask it before leaving. */
let guardNow = null;
export const pending = () => !!guardNow?.changed();
export async function mayLeave() { return !pending() || (await sure(t('Leave without saving?', '¿Salir sin guardar?'), t('There are changes that have not been saved.', 'Hay cambios que no se han guardado.'), t('Leave without saving', 'Salir sin guardar'))); }
export const closeForms = () => { guardNow = null; for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
addEventListener('beforeunload', e => { if (pending()) { e.preventDefault(); e.returnValue = ''; } });

/* A form in a sheet. save(data) must return true when it is done. */
export function formSheet(title, fields, data, { ctx, ro, sub, top, buttons, onclose, focus }) {
  const f = build(fields, data, ctx, ro), msg = h('p', { class: 'err', role: 'alert', hidden: true }), dirty = h('span', { class: 'muted', hidden: true }, t('Unsaved changes', 'Cambios sin guardar'));
  const form = h('form', { class: 'stack', novalidate: true, onsubmit: e => { e.preventDefault(); form.querySelector('.foot .btn')?.click(); } }, top, f.node, msg, h('div', { class: 'foot' }, dirty, h('span', { class: 'grow' })));
  const mine = { changed: () => !ro && f.changed() }; const prev = guardNow; guardNow = mine;
  form.addEventListener('input', () => { dirty.hidden = !mine.changed(); });
  const box = sheet(title, form, { sub, guard: () => mayLeave() });
  box.el.addEventListener('close', () => { if (guardNow === mine) guardNow = prev; onclose?.(); });
  const fail = e => { msg.textContent = typeof e === 'string' ? e : errText(e); msg.hidden = false; msg.scrollIntoView({ block: 'nearest' }); };
  const act = fn => async ev => { msg.hidden = true; const all = [...form.querySelectorAll('.foot button')]; all.forEach(b => (b.disabled = true)); try { await fn(ev); } catch (e) { fail(e); } finally { all.forEach(b => (b.disabled = false)); } };
  form.querySelector('.foot').append(...buttons({ f, box, act, fail, done: () => { f.reset(); box.close(true); } }).filter(Boolean));
  if (focus !== false && !ro && matchMedia('(min-width:700px)').matches) f.node.querySelector('input:not([readonly]),select,textarea')?.focus();
  return box;
}

export const editable = r => can(r.kind, 'P') || (can(r.kind, 'W') && (r.status === 'draft' || KINDS[r.kind].internal));
const readable = (f, v) => (blank(v) ? '—' : f[1] === 'money' ? money(v) : f[1] === 'date' ? fmtDate(v) : f[1] === 'select' ? opt(f[3].set, v) : f[1] === 'bool' ? t(v ? 'Yes' : 'No', v ? 'Sí' : 'No') : Array.isArray(v) ? v.map(x => (x && typeof x === 'object' && !('en' in x) && !('es' in x) ? Object.values(x).map(tx).join(' · ') : tx(x))).join('; ') : v && typeof v === 'object' ? [v.en, v.es].filter(Boolean).join(' / ') : String(v));

/* 409: someone saved first. Both versions are shown side by side and the person decides. */
export async function resolveConflict(fields, mine, theirs) {
  const diff = fields;
  const table = h('div', { class: 'diff' }, diff.map(f => h('div', {}, h('strong', {}, lab(f)), h('p', {}, h('span', { class: 'label' }, t('yours', 'lo tuyo')), readable(f, mine[f[0]])), h('p', {}, h('span', { class: 'label' }, t('saved by the other person', 'lo guardado por la otra persona')), readable(f, theirs[f[0]])))));
  return ask(t('Someone saved this before you', 'Alguien guardó esto antes que tú'), [t('Nothing was lost yet. Choose which version stays; the other one is kept in the history.', 'Todavía no se perdió nada. Elige qué versión se queda; la otra queda en el historial.'), table], [[null, t('Keep editing', 'Seguir editando')], ['theirs', t('Use the saved version', 'Usar la versión guardada')], ['mine', t('Save mine', 'Guardar la mía'), true]]);
}
const findRecord = async (pid, id) => Object.values((await api('GET', '/patients/' + encodeURIComponent(pid))).records).flat().find(r => r.id === id);

/* Returns the saved record, or null when the person goes back to the form. */
async function patchRecord(rec, data, fields) {
  let version = rec.version; const body = changes(rec.data, data); if (!Object.keys(body).length) return rec;
  for (;;) {
    try { return unwrap(await api('PATCH', '/records/' + rec.id, { data: body, version })); }
    catch (e) {
      if (e.status !== 409) throw e;
      const now = await findRecord(rec.patient_id, rec.id); if (!now) throw e;
      const touched = fields.filter(f => f[0] in body && !same(rec.data[f[0]], now.data[f[0]]) && !same(data[f[0]], now.data[f[0]]));
      const pick = touched.length ? await resolveConflict(touched, data, now.data) : 'mine';
      if (pick === 'theirs') return { ...now, theirs: true }; if (pick !== 'mine') return null;
      version = now.version;
    }
  }
}
export const unwrap = r => r.record || r;
/* The server merges: only what changed travels, and null empties a field. */
export const changes = (before, after) => Object.fromEntries([...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => !same(before[k], after[k])).map(k => [k, after[k] ?? null]));
export const publish = r => api('POST', `/records/${r.id}/publish`, { version: r.version });
export const archive = r => api('POST', `/records/${r.id}/archive`, { version: r.version });

export async function history(rec) {
  const k = KINDS[rec.kind], box = h('div', { class: 'stack' }, h('p', { class: 'muted' }, t('Loading', 'Cargando')));
  sheet(t('History', 'Historial') + ' · ' + t(...k.one), box);
  try {
    const list = await api('GET', `/records/${rec.id}/versions`), all = (list.versions || list || []).slice().sort((a, b) => (b.version || 0) - (a.version || 0));
    box.replaceChildren(...(all.length ? all.map(v => { const d = v.data || {}; return h('details', { class: 'card' }, h('summary', {}, t('Version ', 'Versión ') + v.version, h('span', { class: 'muted' }, ' · ' + [stamp(v.updated_at || v.at || v.created_at), v.updated_by_name || v.by_name || v.by].filter(Boolean).join(' · '))), h('dl', { class: 'facts' }, k.fields.filter(f => !blank(d[f[0]])).map(f => [h('dt', {}, lab(f)), h('dd', {}, readable(f, d[f[0]]))]))); }) : [h('p', { class: 'muted' }, t('This is the first version. Earlier ones appear here after a change.', 'Esta es la primera versión. Las anteriores aparecen aquí después de un cambio.'))]));
  } catch (e) { box.replaceChildren(h('p', { class: 'err' }, errText(e))); }
}

/* Create, edit or read one record. ctx = {patient, records}; after() refreshes the page behind. */
export function editRecord({ kind, rec, defaults, ctx, after }) {
  const k = KINDS[kind], ro = rec ? !editable(rec) || k.patient : !can(kind, 'W'), pub = can(kind, 'P') && !k.internal && kind !== 'plan', pid = ctx.patient.id;
  const data = rec ? rec.data : { ...defaults }, fields = k.fields.filter(f => !(f[0] === 'unit_cents' && app.me.role === 'practitioner') && !(rec === undefined && f[3]?.ro));
  const note = !rec ? null : ro && !k.patient && can(kind, 'W') ? t('Already published. Only someone who can publish may change it.', 'Ya está publicado. Solo quien puede publicar lo cambia.') : kind === 'plan' && rec.status === 'draft' && can(kind, 'P') ? t('The plan is published from Longevity Journey Studio, where its rules are checked.', 'El plan se publica desde Longevity Journey Studio, donde se revisan sus reglas.') : rec.status === 'published' && !ro ? t('The patient already sees this. Saving changes what they see.', 'El paciente ya ve esto. Al guardar cambia lo que ve.') : null;
  const link = rec?.data.link || rec?.data.source_link, file = rec?.data.file_id;
  const end = (text, done) => { done(); say(text); after?.(); };
  formSheet((rec ? '' : t('New: ', 'Nuevo: ')) + t(...k.one), fields, data, {
    ctx, ro, sub: rec ? [visibility(rec, k.internal), h('span', { class: 'muted' }, t('version ', 'versión ') + rec.version + (rec.updated_at ? ' · ' + stamp(rec.updated_at) : ''))] : [h('span', { class: 'muted' }, ctx.patient.name)],
    top: [note ? h('p', { class: 'notice' }, note) : null, link || file ? h('div', { class: 'chips' }, link ? originalLink(link) : null, file ? fileLink(rec.data) : null) : null],
    buttons: ({ f, act, done }) => rec ? [
      small(t('History', 'Historial'), () => history(rec)),
      !ro ? small(t('Archive', 'Archivar'), act(async () => { if (!(await sure(t('Archive this?', '¿Archivar esto?'), t('Nothing is deleted. It leaves the active list and the patient stops seeing it.', 'No se borra nada. Sale de la lista activa y el paciente deja de verlo.'), t('Archive', 'Archivar')))) return; await archive(rec); end(t('Archived', 'Archivado'), done); })) : null,
      !ro ? h('button', { type: 'button', class: pub && rec.status === 'draft' ? 'btn2' : 'btn', onclick: act(async () => { if (!f.valid()) return; const r = await patchRecord(rec, f.get(), fields); if (r) end(r.theirs ? t('The saved version stays', 'Se queda la versión guardada') : t('Saved', 'Guardado'), done); }) }, t('Save changes', 'Guardar cambios')) : null,
      !ro && pub && rec.status === 'draft' ? h('button', { type: 'button', class: 'btn', onclick: act(async () => { if (!f.valid()) return; const r = f.changed() ? await patchRecord(rec, f.get(), fields) : rec; if (!r) return; await publish(r); end(t('Published: the patient sees it now', 'Publicado: el paciente ya lo ve'), done); }) }, t('Publish', 'Publicar')) : null,
    ] : [
      h('button', { type: 'button', class: pub ? 'btn2' : 'btn', onclick: act(async () => { if (!f.valid()) return; await create(pid, kind, f.get(), 'draft'); end(k.internal ? t('Saved', 'Guardado') : t('Draft saved', 'Borrador guardado'), done); }) }, k.internal ? t('Save', 'Guardar') : t('Save draft', 'Guardar borrador')),
      pub ? h('button', { type: 'button', class: 'btn', onclick: act(async () => { if (!f.valid()) return; await create(pid, kind, f.get(), 'published'); end(t('Published: the patient sees it now', 'Publicado: el paciente ya lo ve'), done); }) }, t('Save and publish', 'Guardar y publicar')) : null,
    ],
  });
}
export const create = (pid, kind, data, status) => api('POST', `/patients/${encodeURIComponent(pid)}/records`, { kind, data, status });
export const originalLink = url => (/^https:\/\//.test(url || '') ? h('a', { class: 'btn2 sm', href: url, target: '_blank', rel: 'noopener noreferrer' }, t('Open original', 'Abrir original')) : null);
export const fileLink = d => h('a', { class: 'btn2 sm', href: '/api/files/' + encodeURIComponent(d.file_id), target: '_blank', rel: 'noopener' }, d.file_name || t('Uploaded file', 'Archivo subido'));
