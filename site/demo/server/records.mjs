/* What each person may do with patients and records. Every function checks permission before it answers. */
import { addRecord, audit, changeRecord, createPatient, createUser, getPatient, getRecord, recordsOf, transaction, updatePatient, userName, versionsOf } from './db.mjs';
import { can, isHidden, need, patientScope, reaches, visibleData } from './permissions.mjs';
import { teamRecord } from './views.mjs';
import { resetPassword, endSessions } from './auth.mjs';
import { HttpError, addDays, fail } from './util.mjs';

/* A patient or record outside a person's reach answers the same as one that does not exist. */
export function teamPatient({ db, user }, id, letter = 'R') {
  need(can(user.role, 'patient', 'R'));
  const p = getPatient(db, id); if (!p || !reaches(user, p)) throw fail.missing();
  need(can(user.role, 'patient', letter)); return p;
}
export function teamRecordById(ctx, id, letter = 'R') {
  need(can(ctx.user.role, 'patient', 'R'));
  const r = getRecord(ctx.db, id), p = r && getPatient(ctx.db, r.patient_id);
  if (!r || !reaches(ctx.user, p) || !can(ctx.user.role, r.kind)) throw fail.missing();
  need(can(ctx.user.role, r.kind, letter)); return r;
}
const log = (ctx, action, patient, detail) => audit(ctx.db, action, { by: ctx.user.id, patient, detail, at: ctx.now() });

/* A field that the role cannot read cannot be written blindly either. */
const profile = (ctx, p) => visibleData(ctx.user.role, 'patient', p), writable = (ctx, input) => need(!Object.keys(input).some(k => isHidden(ctx.user.role, 'patient', k)));
export function newPatient(ctx, input) {
  need(can(ctx.user.role, 'patient', 'W')); writable(ctx, input);
  return transaction(ctx.db, () => { const p = createPatient(ctx.db, input, { at: ctx.now() }); log(ctx, 'patient_created', p.id); return profile(ctx, p); });
}
export function editPatient(ctx, id, input) {
  const p = teamPatient(ctx, id, 'W'); writable(ctx, input);
  return transaction(ctx.db, () => {
    const next = updatePatient(ctx.db, p, input, { at: ctx.now() });
    if (next.name !== p.name) ctx.db.prepare('UPDATE users SET name=? WHERE patient_id=?').run(next.name, p.id);
    log(ctx, 'patient_edited', p.id, Object.keys(input).join(', ')); return profile(ctx, next);
  });
}
/* The author of a message is never taken from the request. */
const author = (kind, data) => (kind === 'message' && data && typeof data === 'object' ? { ...data, from: 'team' } : data);
export function newRecord(ctx, patientId, { kind, data, status = 'draft' }) {
  const p = teamPatient(ctx, patientId);
  need(can(ctx.user.role, kind, 'W')); if (status !== 'draft') need(can(ctx.user.role, kind, 'P'));
  return transaction(ctx.db, () => {
    const r = addRecord(ctx.db, { patient_id: p.id, kind, data: author(kind, data), status, by: ctx.user.id, at: ctx.now() });
    log(ctx, status === 'published' ? 'record_published' : 'record_created', p.id, `${kind} ${r.id}`); return teamRecord(ctx.user.role, r);
  });
}
/* What the patient already sees may only be changed or withdrawn by someone who can publish it. */
function changeable(ctx, id, letter = 'W') {
  const r = teamRecordById(ctx, id, letter);
  if (r.status === 'published' && !can(ctx.user.role, r.kind, 'P')) throw fail.forbidden('published', 'This is already published. Only someone who can publish it may change it.', 'Esto ya está publicado. Solo quien puede publicarlo lo puede cambiar.');
  return r;
}
export function editRecord(ctx, id, { data, version }) {
  const r = changeable(ctx, id);
  if (!Number.isInteger(version)) throw fail.bad('Send the version you were editing.', 'Falta la versión que estabas editando.', 'invalid', { field: 'version' });
  if (!data) throw fail.bad('Send the data to change.', 'Faltan los datos por cambiar.', 'invalid', { field: 'data' });
  if (r.kind === 'message' && r.data.from === 'patient') throw fail.forbidden('patient_message', 'The words of the patient cannot be changed.', 'Las palabras del paciente no se pueden cambiar.');
  return transaction(ctx.db, () => {
    const next = changeRecord(ctx.db, id, { data: author(r.kind, data), version, by: ctx.user.id, at: ctx.now() });
    log(ctx, 'record_edited', r.patient_id, `${r.kind} ${id} v${next.version}`); return teamRecord(ctx.user.role, next);
  });
}
export function setStatus(ctx, id, status, version) {
  const r = changeable(ctx, id, status === 'published' ? 'P' : 'W');
  if (status === r.status && status === 'published') return teamRecord(ctx.user.role, r);
  return transaction(ctx.db, () => {
    const next = changeRecord(ctx.db, id, { status, version, by: ctx.user.id, at: ctx.now() });
    log(ctx, `record_${status}`, r.patient_id, `${r.kind} ${id}`); return teamRecord(ctx.user.role, next);
  });
}
export function versions(ctx, id) {
  const r = teamRecordById(ctx, id), names = new Map(ctx.db.prepare('SELECT id, name FROM users').all().map(u => [u.id, u.name]));
  log(ctx, 'history_viewed', r.patient_id, `${r.kind} ${id}`);
  return { versions: [r, ...versionsOf(ctx.db, id)].map(v => ({ version: v.version, status: v.status, data: visibleData(ctx.user.role, r.kind, v.data), updated_at: v.updated_at, updated_by_name: names.get(v.updated_by) || null })) };
}

/* Patient's account. The temporary password is only in this answer. */
export function access(ctx, patientId, action) {
  const p = teamPatient(ctx, patientId), { db } = ctx, u = db.prepare('SELECT id, user, active FROM users WHERE patient_id=?').get(p.id);
  if (action === 'create' && u) throw fail.conflict('has_access', 'This patient already has an account.', 'Este paciente ya tiene cuenta.');
  if (action !== 'create' && !u) throw fail.missing();
  return transaction(db, () => {
    log(ctx, 'access_' + action, p.id);
    if (action === 'create') { const c = createUser(db, { user: userName(db, p.name), name: p.name, role: 'patient', patient_id: p.id, at: ctx.now() }); return { user: c.user, temporary_password: c.temporary_password }; }
    if (action === 'reset') return { user: u.user, temporary_password: resetPassword(db, u.id) };
    db.prepare('UPDATE users SET active=0 WHERE id=?').run(u.id); endSessions(db, u.id); return { user: u.user };
  });
}

/* Patient side */
function mine(ctx, kind) { const p = getPatient(ctx.db, ctx.user.patient_id); if (!patientScope(p).kinds.includes(kind)) throw fail.forbidden(); return p; }
/* Counted in the audit, so changing the same mark or visit again and again also counts: every change is kept forever. */
function calmly(ctx, action, max) {
  const hour = new Date(ctx.now().getTime() - 36e5).toISOString();
  if (ctx.db.prepare('SELECT count(*) AS n FROM audit WHERE user_id=? AND action=? AND at>?').get(ctx.user.id, action, hour).n >= max) throw new HttpError(429, 'too_many', 'That is a lot in a short time. Try again later.', 'Son muchos en poco tiempo. Intenta más tarde.');
}
function own(ctx, p, kind, data) {
  if (kind !== 'log') calmly(ctx, 'patient_' + kind, 30);
  return transaction(ctx.db, () => { const r = addRecord(ctx.db, { patient_id: p.id, kind, data, status: 'published', by: ctx.user.id, at: ctx.now() }); log(ctx, 'patient_' + kind, p.id, r.id); return { ok: true, id: r.id }; });
}
export function myLog(ctx, { date, item, done }) {
  const p = mine(ctx, 'log');
  if (date > addDays(ctx.today, 1) || date < addDays(ctx.today, -31)) throw fail.bad('You can only mark recent days.', 'Solo puedes marcar días recientes.', 'invalid', { field: 'date' });
  calmly(ctx, 'patient_log', 300);
  const r = recordsOf(ctx.db, p.id).find(x => x.kind === 'log' && x.data.date === date && x.data.item === item);
  if (!r) return own(ctx, p, 'log', { date, item, done });
  if (r.data.done !== done) transaction(ctx.db, () => { changeRecord(ctx.db, r.id, { data: { done }, by: ctx.user.id, at: ctx.now() }); log(ctx, 'patient_log', p.id, r.id); });
  return { ok: true, id: r.id };
}
export const myReaction = (ctx, data) => own(ctx, mine(ctx, 'reaction'), 'reaction', data);
export const myMessage = (ctx, { text, medical = false }) => own(ctx, mine(ctx, 'message'), 'message', { from: 'patient', text, medical });
export function myAppointment(ctx, id, { action, note }) {
  const p = mine(ctx, 'appointment'), r = getRecord(ctx.db, id);
  if (!r || r.patient_id !== p.id || r.kind !== 'appointment' || r.status !== 'published') throw fail.missing();
  if (r.data.date < ctx.today || ['done', 'cancelled'].includes(r.data.state)) throw fail.conflict('visit_closed', 'This visit can no longer change. Write to your Insider Guide.', 'Esta cita ya no se puede cambiar. Escribe a tu Insider Guide.');
  calmly(ctx, 'visit_' + action, 30);
  return transaction(ctx.db, () => {
    changeRecord(ctx.db, id, { data: action === 'confirm' ? { state: 'confirmed', change_note: null } : { state: 'change_requested', change_note: note || null }, by: ctx.user.id, at: ctx.now() });
    log(ctx, 'visit_' + action, p.id, id); return { ok: true, state: action === 'confirm' ? 'confirmed' : 'change_requested' };
  });
}
