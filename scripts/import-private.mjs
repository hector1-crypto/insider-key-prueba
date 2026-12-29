/* Loads private/patients.json into private/insider.db and makes one account per person.
   Everything stays in private/, which git ignores. Usage: node scripts/import-private.mjs [--fresh]
   --fresh keeps the previous database as a dated backup and starts a new one with the same temporary passwords.
   Nobody is recorded as the approver: imported records have no author, and clinical content arrives as draft. */
import { existsSync, readFileSync, renameSync, writeFileSync, chmodSync } from 'node:fs';
import { saveFile } from '../server/files.mjs';
import { openDb, transaction, createUser, createPatient, addRecord, audit } from '../server/db.mjs';

const dir = new URL('../private/', import.meta.url), path = f => decodeURIComponent(new URL(f, dir).pathname);
const DB = path('insider.db'), source = JSON.parse(readFileSync(path('patients.json'), 'utf8'));
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
/* Every record is tried in an empty database first, so a wrong field never leaves the accounts half moved. */
{ const trial = openDb(':memory:'), wrong = []; for (const p of source.patients) { const { id } = createPatient(trial, { name: p.name, state: p.state }); for (const r of p.records) try { addRecord(trial, { patient_id: id, kind: r.kind, data: r.data, status: r.status, count: false }); } catch (e) { wrong.push(`${p.key} ${r.kind}: ${e.message} ${JSON.stringify(r.data).slice(0, 160)}`); } } trial.close?.(); if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); } }
const known = {};
for (const f of ['accounts-team.csv', 'accounts-patients.csv']) if (existsSync(path(f))) for (const line of readFileSync(path(f), 'utf8').split('\n').slice(1)) { const c = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1]); if (c[2]) known[c[1]] = c[2]; }
if (existsSync(DB)) {
  if (!process.argv.includes('--fresh')) { console.error('private/insider.db already exists. Use --fresh to keep it as a backup and start again.'); process.exit(1); }
  for (const f of ['insider.db', 'insider.db-wal', 'insider.db-shm', 'accounts-team.csv', 'accounts-patients.csv']) if (existsSync(path(f))) renameSync(path(f), path(`backup-${stamp}-${f}`));
}
const account = u => { const out = createUser(db, { ...u, password: known[u.user] }); return { ...out, temporary_password: out.temporary_password || known[u.user] }; };
const db = openDb(DB), team = [], people = [], count = {}; let files = 0;
transaction(db, () => {
  for (const u of source.team) team.push(account(u));
  const guides = Object.fromEntries(team.map(u => [u.role, u.name]));
  for (const p of source.patients) {
    const { id } = createPatient(db, { name: p.name, birth: p.birth, email: p.email, phone: p.phone, state: p.state, state_note: p.state_note, doctor: p.doctor, guide: p.guide_label || guides.insider_guide, tags: p.tags, review_flags: p.review_flags, paused: Boolean(p.paused), paused_reason: p.paused });
    for (const r of p.records) {
      if (r.file) { r.data.file_id = saveFile({ db, filesDir: path('files'), at: new Date(), by: null }, id, { name: r.upload_name }, readFileSync(path(r.file))).file_id; files++; }
      try { addRecord(db, { patient_id: id, kind: r.kind, data: r.data, status: r.status, count: false }); } catch (e) { throw new Error(`${p.key} ${r.kind}: ${e.message} ${JSON.stringify(r.data).slice(0, 200)}`); }
      count[`${r.kind} ${r.status}`] = (count[`${r.kind} ${r.status}`] || 0) + 1;
    }
    const u = account({ user: p.user, name: p.name, role: 'patient', patient_id: id });
    const hold = p.review_flags.some(f => f.startsWith('Minor'));
    if (hold) db.prepare('UPDATE users SET active=0 WHERE id=?').run(u.id);
    people.push({ ...u, state: p.state, hold });
  }
  audit(db, 'import', { detail: `${people.length} patients` });
});
const cell = v => `"${String(v ?? '').replaceAll('"', '""')}"`;
const save = (f, rows) => { writeFileSync(path(f), '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n') + '\n', { mode: 0o600 }); chmodSync(path(f), 0o600); };
save('accounts-team.csv', [['Role', 'User', 'Temporary password'], ...team.map(u => [u.role, u.user, u.temporary_password])]);
save('accounts-patients.csv', [['Patient', 'User', 'Temporary password', 'State', 'Access'], ...people.map(u => [u.name, u.user, u.temporary_password, u.state, u.hold ? 'off: minor, needs a responsible adult' : 'on'])]);
console.log(`${team.length} team accounts, ${people.length} patients with account, ${files} files`); console.table(count);
