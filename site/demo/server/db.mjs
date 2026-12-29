/* Database and the helpers used by the server and by import scripts.

   import { openDb, createUser, createPatient, addRecord } from '../server/db.mjs';
   const db = openDb('private/insider.db');
   const patient = createPatient(db, { name: 'Invented Person', state: 'active', assigned: [user.id] }, { by, since });
     -> the patient {id, name, state, ...}. `since` (YYYY-MM-DD, default today) is the day the patient entered that state.
   createUser(db, { user, name, role, password, patient_id, must_change = true, lang = 'en' })
     -> {id, user, name, role, temporary_password}. Without `password` a random one is made; it is only returned here.
        Role `patient` needs `patient_id`. Fails with 409 `user_taken` when the name exists.
   addRecord(db, { patient_id, kind, data, status = 'draft', by, at }) -> the record.
     Same validation as the API: unknown fields throw an error with .status 400 and .body.field.
     A published session adds 1 to `done` of its treatment, so import sessions with `count: false` when `done` already includes them.
   transaction(db, () => { ... }) -> all or nothing; much faster for large imports.
   userName(db, 'Full Name') -> a free user name such as "invented.person".
   Permissions are not checked here: these helpers are for trusted scripts and for routes that already checked. */
import { DatabaseSync } from '../sqlite.mjs';
import { chmodSync, closeSync, mkdirSync, openSync } from '../node.mjs';
import { dirname } from '../node.mjs';
import { cleanPatient, cleanRecord } from './schema.mjs';
import { dayOf, fail, fold, newId, newPassword } from './util.mjs';
import { hashPassword } from './password.mjs';
import { TEAM } from './permissions.mjs';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS patients(id TEXT PRIMARY KEY, data TEXT NOT NULL, state_since TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, user TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL, patient_id TEXT UNIQUE REFERENCES patients(id), password TEXT NOT NULL,
  must_change INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, lang TEXT NOT NULL DEFAULT 'en', created_at TEXT NOT NULL, last_login TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, user TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, patient_id TEXT NOT NULL REFERENCES patients(id), kind TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('draft','published','archived')), data TEXT NOT NULL, version INTEGER NOT NULL,
  created_by TEXT, created_at TEXT NOT NULL, updated_by TEXT, updated_at TEXT NOT NULL, published_by TEXT, published_at TEXT);
CREATE INDEX IF NOT EXISTS records_patient ON records(patient_id, kind);
CREATE TABLE IF NOT EXISTS record_versions(record_id TEXT NOT NULL REFERENCES records(id), version INTEGER NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL, updated_by TEXT, updated_at TEXT NOT NULL, PRIMARY KEY(record_id, version));
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, patient_id TEXT NOT NULL REFERENCES patients(id), stored TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created_by TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS alerts_done(id TEXT PRIMARY KEY, by TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT NOT NULL, user_id TEXT, action TEXT NOT NULL, patient_id TEXT, detail TEXT);
CREATE INDEX IF NOT EXISTS audit_user ON audit(user_id, at);
CREATE TRIGGER IF NOT EXISTS keep_records BEFORE DELETE ON records BEGIN SELECT RAISE(ABORT, 'records are archived, not deleted'); END;
CREATE TRIGGER IF NOT EXISTS keep_versions BEFORE DELETE ON record_versions BEGIN SELECT RAISE(ABORT, 'versions are kept'); END;
CREATE TRIGGER IF NOT EXISTS keep_audit BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'the audit is kept'); END;
CREATE TRIGGER IF NOT EXISTS fixed_audit BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'the audit is kept'); END;`;

export function openDb(path) {
  if (path !== ':memory:') { mkdirSync(dirname(path), { recursive: true, mode: 0o700 }); closeSync(openSync(path, 'a', 0o600)); chmodSync(path, 0o600); }
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;' + SCHEMA);
  return db;
}
export function transaction(db, work) {
  if (db.isTransaction) return work();
  db.exec('BEGIN IMMEDIATE');
  try { const out = work(); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function audit(db, action, { by = null, patient = null, detail = null, at = new Date() } = {}) {
  db.prepare('INSERT INTO audit(at,user_id,action,patient_id,detail) VALUES(?,?,?,?,?)').run(new Date(at).toISOString(), by, action, patient, detail);
}

/* Users */
export function userName(db, name) {
  const base = fold(name).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 2).join('.').slice(0, 40) || 'patient';
  let out = base.length < 3 ? base + '.ik' : base; const stem = out;
  for (let n = 2; db.prepare('SELECT 1 FROM users WHERE user=?').get(out); n++) out = stem + n;
  return out;
}
export function createUser(db, { user, name, role, password, patient_id = null, must_change = true, lang = 'en', at = new Date() }) {
  user = String(user ?? '').trim().toLowerCase(); name = String(name ?? '').trim();
  if (!/^[a-z0-9][a-z0-9._@-]{2,79}$/.test(user)) throw fail.bad('The user name needs at least 3 letters or numbers, without spaces.', 'El usuario necesita al menos 3 letras o números, sin espacios.', 'invalid', { field: 'user' });
  if (!name || name.length > 160) throw fail.bad('Write the name.', 'Escribe el nombre.', 'invalid', { field: 'name' });
  if (role === 'patient' ? !patient_id : !TEAM.includes(role) || patient_id) throw fail.bad('That role is not valid.', 'Ese rol no es válido.', 'invalid', { field: 'role' });
  if (db.prepare('SELECT 1 FROM users WHERE user=?').get(user)) throw fail.conflict('user_taken', 'That user name is already in use.', 'Ese usuario ya está en uso.');
  const id = newId(), temporary_password = password ? undefined : newPassword();
  db.prepare('INSERT INTO users(id,user,name,role,patient_id,password,must_change,lang,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(id, user, name, role, patient_id, hashPassword(password || temporary_password), must_change ? 1 : 0, lang === 'es' ? 'es' : 'en', new Date(at).toISOString());
  return { id, user, name, role, temporary_password };
}

/* Patients */
const patientOf = r => r && { id: r.id, ...JSON.parse(r.data), state_since: r.state_since, created_at: r.created_at };
export const getPatient = (db, id) => patientOf(db.prepare('SELECT * FROM patients WHERE id=?').get(String(id ?? '')));
export const allPatients = db => db.prepare('SELECT * FROM patients').all().map(patientOf);
function checkAssigned(db, ids = []) {
  for (const id of ids) if (!db.prepare("SELECT 1 FROM users WHERE id=? AND role<>'patient'").get(id)) throw fail.bad('An assigned person is not on the team.', 'Una persona asignada no es del equipo.', 'invalid', { field: 'assigned' });
}
export function createPatient(db, input, { at = new Date(), since = dayOf(at) } = {}) {
  const data = cleanPatient({ state: 'candidate', ...input }); checkAssigned(db, data.assigned);
  const id = newId(), stamp = new Date(at).toISOString();
  db.prepare('INSERT INTO patients VALUES(?,?,?,?,?)').run(id, JSON.stringify(data), since, stamp, stamp);
  return getPatient(db, id);
}
export function updatePatient(db, patient, input, { at = new Date() } = {}) {
  const { id, state_since, created_at, ...before } = patient, data = cleanPatient(input, before);
  data.state ||= before.state; checkAssigned(db, data.assigned);
  db.prepare('UPDATE patients SET data=?, state_since=?, updated_at=? WHERE id=?').run(JSON.stringify(data), data.state === before.state ? state_since : dayOf(at), new Date(at).toISOString(), id);
  return getPatient(db, id);
}

/* Records */
const recordOf = r => r && { ...r, data: JSON.parse(r.data) };
export const getRecord = (db, id) => recordOf(db.prepare('SELECT * FROM records WHERE id=?').get(String(id ?? '')));
export const recordsOf = (db, patientId) => db.prepare("SELECT * FROM records WHERE patient_id=? AND status<>'archived' ORDER BY created_at, rowid").all(patientId).map(recordOf);
export const recordsOfKinds = (db, kinds) => db.prepare(`SELECT * FROM records WHERE status<>'archived' AND kind IN (${kinds.map(() => '?')}) ORDER BY created_at, rowid`).all(...kinds).map(recordOf);
export const versionsOf = (db, id) => db.prepare('SELECT * FROM record_versions WHERE record_id=? ORDER BY version DESC').all(id).map(recordOf);

/* Files and treatments that a record points to must belong to the same patient. */
function checkLinks(db, r, before = {}) {
  const wrong = field => fail.bad('The linked item was not found for this patient.', 'El elemento ligado no se encontró para este paciente.', 'invalid', { field });
  const { file_id, treatment_id } = r.data;
  if (file_id && file_id !== before.file_id && !db.prepare('SELECT 1 FROM files WHERE id=? AND patient_id=?').get(file_id, r.patient_id)) throw wrong('file_id');
  if (r.kind === 'session' && treatment_id && treatment_id !== before.treatment_id && !db.prepare("SELECT 1 FROM records WHERE id=? AND patient_id=? AND kind='treatment' AND status<>'archived'").get(treatment_id, r.patient_id)) throw wrong('treatment_id');
}
/* The sessions done of a treatment follow its published sessions. */
const counted = r => (r && r.kind === 'session' && r.status === 'published' ? r.data.treatment_id : null) || null;
function count(db, before, after, by, at) {
  const from = counted(before), to = counted(after); if (from === to) return;
  for (const [id, step] of [[from, -1], [to, 1]]) {
    const t = id && getRecord(db, id);
    if (t) write(db, t, { data: { ...t.data, done: Math.max(0, Math.min(1000, (t.data.done || 0) + step)) } }, by, at);
  }
}
/* The only place that changes a record: keeps the previous version first. */
function write(db, r, { data = r.data, status = r.status }, by, at) {
  const stamp = new Date(at).toISOString(), published = status === 'published' && r.status !== 'published';
  db.prepare('INSERT INTO record_versions VALUES(?,?,?,?,?,?)').run(r.id, r.version, r.status, JSON.stringify(r.data), r.updated_by, r.updated_at);
  db.prepare('UPDATE records SET data=?, status=?, version=version+1, updated_by=?, updated_at=?, published_by=?, published_at=? WHERE id=?')
    .run(JSON.stringify(data), status, by, stamp, published ? by : r.published_by, published ? stamp : r.published_at, r.id);
}
export function addRecord(db, { patient_id, kind, data, status = 'draft', by = null, at = new Date(), count: counts = true }) {
  if (!['draft', 'published'].includes(status)) throw fail.bad('The status must be draft or published.', 'El estado debe ser borrador o publicado.', 'invalid', { field: 'status' });
  const r = { id: newId(), patient_id, kind, status, data: cleanRecord(kind, data) }, stamp = new Date(at).toISOString(), pub = status === 'published';
  return transaction(db, () => {
    checkLinks(db, r);
    db.prepare('INSERT INTO records VALUES(?,?,?,?,?,1,?,?,?,?,?,?)').run(r.id, patient_id, kind, status, JSON.stringify(r.data), by, stamp, by, stamp, pub ? by : null, pub ? stamp : null);
    if (counts) count(db, null, r, by, at);
    return getRecord(db, r.id);
  });
}
/* change: {data} merged over the record, or {status}. `version` must match when it is given. */
export function changeRecord(db, id, { data, status, version, by = null, at = new Date() }) {
  return transaction(db, () => {
    const r = getRecord(db, id); if (!r) throw fail.missing();
    if (version !== undefined && version !== r.version) throw fail.conflict('version_conflict', 'Someone changed this while you were editing. Open it again to see the latest version.', 'Alguien cambió esto mientras lo editabas. Ábrelo de nuevo para ver la última versión.');
    if (r.status === 'archived') throw fail.conflict('archived', 'This is archived and can no longer change.', 'Esto está archivado y ya no se puede cambiar.');
    const next = { ...r, status: status || r.status, data: data ? cleanRecord(r.kind, data, r.data) : r.data };
    if (data) checkLinks(db, next, r.data);
    write(db, r, next, by, at); count(db, r, next, by, at);
    return getRecord(db, id);
  });
}
