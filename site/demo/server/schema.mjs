/* Every record kind and patient field that may be stored, with its type and size limit. Unknown kinds and fields are rejected.
   A validator receives the value and returns the clean value, or throws a short reason. */
import { fail, isDate } from './util.mjs';

const no = why => { throw new TypeError(why); };
const str = (max = 200) => v => { if (typeof v !== 'string') no('must be text'); v = v.trim(); if (v.length > max) no(`is longer than ${max} characters`); if (/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(v)) no('has characters that are not allowed'); return v; };
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
/* Text in one language, or {en, es}. */
const txt = (max = 4000) => v => {
  if (!plain(v)) return str(max)(v);
  const out = {}; for (const k of Object.keys(v)) { if (k !== 'en' && k !== 'es') no('only accepts en and es'); if (!empty(v[k])) { const s = str(max)(v[k]); if (s) out[k] = s; } }
  return Object.keys(out).length ? out : null;
};
const num = (min = -1e9, max = 1e9) => v => (typeof v === 'number' && v >= min && v <= max ? v : no(`must be a number between ${min} and ${max}`));
const int = (min = 0, max = 1e5) => v => (Number.isInteger(v) && v >= min && v <= max ? v : no(`must be a whole number between ${min} and ${max}`));
const cents = int(0, 1e11);
const bool = v => (typeof v === 'boolean' ? v : no('must be true or false'));
const date = v => (typeof v === 'string' && isDate(v) ? v : no('must be a date like 2026-01-31'));
const time = v => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : no('must be a time like 09:30'));
const url = v => { v = str(2000)(v); let u; try { u = new URL(v); } catch { no('must be a link'); } return u.protocol === 'https:' && !u.username && !u.password ? v : no('must be a link that starts with https'); };
const oneOf = (...set) => v => (set.includes(v) ? v : no('must be one of: ' + set.join(', ')));
const any = (...types) => v => { let last; for (const f of types) try { return f(v); } catch (e) { last = e; } throw last; };
const list = (type, max = 60) => v => { if (!Array.isArray(v)) no('must be a list'); if (v.length > max) no(`has more than ${max} items`); return v.filter(x => !empty(x)).map(type).filter(x => x !== null); };
const obj = fields => v => { if (!plain(v)) no('must be a group of fields'); return clean(fields, v); };
const empty = v => v === null || v === undefined || v === '';

const LEVEL = ['improve', 'important', 'priority'];
export const STATES = ['candidate', 'in_diagnosis', 'in_studies', 'plan_in_progress', 'plan_presented', 'deciding', 'active', 'closing', 'renewing', 'member'];

/* A name that ends in * is required. */
export const KINDS = {
  diagnosis: { 'key*': str(20), 'type*': oneOf('basic', 'origin', 'origin_gastro', 'super_human'), date, conclusion: txt(20000), note: txt() },
  finding: { 'title*': txt(300), text: txt(), diagnosis: str(20), indicators: list(txt(200)), attends: txt(), color: oneOf(...LEVEL) },
  goal: { 'text*': txt(1000), target: txt(500), remeasure: txt(500) },
  study: { 'name*': txt(300), 'type*': oneOf('inbody', 'gut', 'epigenetic', 'epigenetic_report', 'biological_age', 'labs', 'skin', 'history', 'plan', 'sleep', 'other'), date, state: oneOf('requested', 'waiting', 'received', 'reviewed'), link: url, file_id: str(40), file_name: str(200), source_label: txt(300), review_flag: str(1000) },
  indicator: { 'name*': txt(200), value: any(num(), str(200)), unit: str(40), system: oneOf('hormonal', 'thyroid', 'metabolic', 'inflammation', 'nutrients', 'liver', 'lipids', 'blood', 'body', 'skin', 'age', 'other'), study: oneOf('labs', 'epigenetic', 'gut', 'body', 'skin', 'age'), lab_range: txt(200), optimal: txt(200), optimal_min: num(), optimal_max: num(), status: oneOf('optimal', ...LEVEL), date, explain: txt(), plan_link: txt(), series: list(obj({ key: str(60), date, value: any(num(), str(60)) })) },
  history: { sections: list(obj({ title: txt(300), text: txt(20000) }), 80) },
  plan: { 'key*': str(40), name: txt(200), start: date, end: date, state: oneOf('proposed', 'active', 'paused', 'closing', 'finished', 'cancelled'), months: num(0, 120), objectives: list(txt(1000)), phases: list(obj({ name: txt(200), start: date, end: date, focus: txt() }), 24), ends_label: txt(300), source_link: url, amount_cents: cents, progress_reported: any(num(0, 100), str(200)), layout: oneOf('weeks'), checks: list(obj({ name: txt(200), when: txt(200), phase: int(1, 24) }), 24) },
  treatment: { 'name*': txt(300), 'area*': oneOf('aesthetic', 'regenerative', 'dermocosmetic', 'biohacking', 'other'), plan: str(40), sessions: int(0, 1000), done: int(0, 1000), unit_cents: cents, before: txt(), after: txt(), with: txt(200), notes: txt(), month: any(int(0, 120), str(40)) },
  supplement: { 'name*': txt(300), type: oneOf('supplement', 'skincare', 'habit'), dose: txt(300), time: oneOf('morning', 'noon', 'evening', 'night'), days: list(oneOf('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'), 7), why: txt(), start: date, end: date },
  nutrition: { goal: txt(1000), meals: list(obj({ time: any(time, txt(100)), name: txt(200), text: txt() }), 24), avoid: list(txt(500)), avoid_until: date, prefer: list(txt(500)), hydration: txt(500), notes: txt(), next_visit: date },
  appointment: { 'treatment*': txt(300), 'date*': date, time, minutes: int(0, 1440), with: txt(200), prep: txt(), state: oneOf('to_confirm', 'confirmed', 'change_requested', 'done', 'cancelled'), change_note: txt(1000) },
  session: { treatment_id: str(40), treatment: txt(300), date, by: txt(200), notes: txt() },
  peptide: { 'name*': txt(300), presentation: oneOf('syringe', 'vial'), scheme: txt(1000), start: date, end: date, indicated: any(num(0, 1e5), txt(200)), applied: any(num(0, 1e5), txt(200)), delivered: any(num(0, 1e5), txt(200)), next_delivery: date, how_to: txt() },
  payment: { n: int(0, 1000), amount_cents: cents, due: date, paid_on: date, state: oneOf('paid', 'due', 'overdue', 'scheduled'), method: txt(100) },
  message: { from: oneOf('patient', 'team'), 'text*': txt(4000), medical: bool },
  checkin: { week: any(int(0, 1000), str(40)), text: txt(), mood: any(int(0, 100), txt(200)) },
  note: { 'text*': txt(10000) },
  reward: { level: oneOf('Balance', 'Revitalize', 'Prosperity', 'Vitality'), milestone: txt(500), benefit: txt(1000), delivered: any(bool, date), coupon: str(100), expires: date },
  log: { 'date*': date, 'item*': str(200), 'done*': bool },
  reaction: { 'text*': str(2000), peptide: str(300) },
};
const PATIENT = {
  'name*': str(160), preferred: str(80), state: oneOf(...STATES), state_note: txt(2000), doctor: str(120), guide: str(120),
  email: v => { v = str(200)(v); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : no('must be an email address'); }, phone: str(60), birth: date,
  tags: list(str(60), 30), assigned: list(str(40), 30), review_flags: list(txt(1000), 60), paused: bool, paused_reason: txt(1000),
};

/* Merges `input` over `before`. An empty value (null or "") removes the field. Lists are replaced whole. */
function clean(fields, input, before = {}, path = '') {
  const types = {}, required = [], out = { ...before };
  for (const [k, f] of Object.entries(fields)) { const name = k.replace('*', ''); types[name] = f; if (k !== name) required.push(name); }
  for (const [k, v] of Object.entries(input)) {
    if (!Object.hasOwn(types, k)) throw Object.assign(new TypeError('is not a known field'), { field: path + k });
    let value = null;
    if (!empty(v)) try { value = types[k](v); } catch (e) { e.field = path + k + (e.field ? '.' + e.field : ''); throw e; }
    if (empty(value)) delete out[k]; else out[k] = value;
  }
  for (const k of required) if (empty(out[k])) throw Object.assign(new TypeError('is required'), { field: k });
  return out;
}
function check(fields, input, before) {
  if (!plain(input)) throw fail.bad('The data must be a group of fields.', 'Los datos deben ser un grupo de campos.');
  try { return clean(fields, input, before); } catch (e) {
    if (!(e instanceof TypeError)) throw e;
    throw fail.bad(`Check the field "${e.field}": it ${e.message}.`, `Revisa el campo "${e.field}": falta o no tiene un valor válido.`, 'invalid', { field: e.field });
  }
}
export function cleanRecord(kind, input, before) {
  if (!Object.hasOwn(KINDS, kind)) throw fail.bad('Unknown kind of record.', 'Tipo de registro desconocido.', 'unknown_kind');
  return check(KINDS[kind], input, before);
}
export const cleanPatient = (input, before) => check(PATIENT, input, before);
/* For the small request bodies of each route. */
export const cleanBody = (fields, input) => check(fields, input);
export const type = { str, txt, bool, date, int, oneOf };
