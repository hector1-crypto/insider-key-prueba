/* Makes one encrypted package per account for the GitHub Pages version, in private/vault/. Each one only holds what that account may see,
   opens only with that account's user and password, and its file name says nothing about whose it is. Accounts that are off get none.
     node scripts/export-vaults.mjs           The result is published only when scripts/build-pages.mjs runs with --vaults. */
import { createCipheriv, createHash, hkdfSync, pbkdf2Sync, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { gzipSync } from 'node:zlib';
import { createApp } from '../server/index.mjs';
import { CAN, FULL_FILE, can, may, patientScope, reaches, sees, visibleData } from '../server/permissions.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'private'), out = join(dir, 'vault'), BLOCK = 65536;
const TABLES = ['patients', 'users', 'records', 'record_versions', 'files', 'alerts_done', 'audit'];
const db = new DatabaseSync(join(dir, 'insider.db'), { readOnly: true }), all = Object.fromEntries(TABLES.map(t => [t, db.prepare(`SELECT * FROM ${t}`).all().map(r => ({ ...r }))])); db.close();
const empty = () => ({ patients: [], users: [], records: [], record_versions: [], files: [], alerts_done: [], audit: [], sessions: [], attempts: [] });
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const sha = b => createHash('sha256').update(b).digest(), rows = f => readFileSync(join(dir, f), 'utf8').replace(/^\ufeff/, '').trim().split(/\r?\n/).slice(1).map(l => [...l.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1].replaceAll('""', '"')));
const passwords = new Map([...rows('accounts-team.csv'), ...rows('accounts-patients.csv')].map(r => [r[1], r[2]]));
/* The browser has no scrypt: same steps as demo/node.mjs. */
function hash(p) { const salt = randomBytes(16); let v = sha(Buffer.concat([salt, Buffer.from(p.normalize('NFKC'))])); for (let i = 0; i < 3000; i++) v = sha(Buffer.concat([v, salt])); return `scrypt$32768$${salt.toString('hex')}$${v.toString('hex')}`; }
const NONE = 'scrypt$32768$00$00';

/* What only feeds the totals of the reports, without names or details. */
const TOTALS = { treatment: ['sessions', 'done'], appointment: ['date', 'state'], session: ['date'], reward: ['level', 'delivered'] };
function tablesFor(u) {
  const t = empty(), others = keep => all.users.filter(x => x.id !== u.id && keep(x)).map(x => ({ ...x, password: NONE }));
  t.users.push({ ...u, must_change: 0 });
  if (u.role === 'patient') {
    const row = all.patients.find(p => p.id === u.patient_id), p = JSON.parse(row.data); let kinds = []; try { kinds = patientScope(p).kinds; } catch { /* their space is not open */ }
    t.patients.push({ ...row, data: JSON.stringify(pick(p, ['name', 'preferred', 'state', 'doctor', 'guide', 'email', 'phone', 'birth'])) });
    t.records = all.records.filter(r => r.patient_id === row.id && r.status === 'published' && kinds.includes(r.kind)).map(r => ({ ...r, data: JSON.stringify(visibleData('patient', r.kind, JSON.parse(r.data))), created_by: null, updated_by: null, published_by: null }));
    return t;
  }
  if (FULL_FILE.includes(u.role)) {
    for (const k of ['patients', 'records', 'record_versions', 'files', 'alerts_done']) t[k] = all[k];
    t.users.push(...others(() => true)); if (may(u.role, 'audit')) t.audit = all.audit; return t;
  }
  const near = new Set(all.patients.filter(r => reaches(u, { id: r.id, ...JSON.parse(r.data) })).map(r => r.id)), reports = sees(u.role, 'reports'), nick = new Map(all.patients.map((p, i) => [p.id, near.has(p.id) ? p.id : 'p' + i]));
  const hide = (kind, data) => JSON.stringify(visibleData(u.role, kind, JSON.parse(data)));
  for (const p of all.patients) if (near.has(p.id)) t.patients.push({ ...p, data: hide('patient', p.data) }); else if (reports) t.patients.push({ ...p, id: nick.get(p.id), data: JSON.stringify({ name: '-', ...pick(JSON.parse(p.data), ['state', 'paused']) }) });
  for (const r of all.records) {
    if (near.has(r.patient_id) && can(u.role, r.kind)) t.records.push({ ...r, data: hide(r.kind, r.data) });
    else if (reports && TOTALS[r.kind]) t.records.push({ id: randomBytes(12).toString('hex'), patient_id: 'total', kind: r.kind, status: r.status, data: JSON.stringify(pick(JSON.parse(r.data), TOTALS[r.kind])), version: 1, created_by: null, created_at: '2026-01-01', updated_by: null, updated_at: '2026-01-01', published_by: null, published_at: null }); /* belongs to nobody */
  }
  t.record_versions = all.record_versions.flatMap(v => { const r = all.records.find(x => x.id === v.record_id); return near.has(r.patient_id) && can(u.role, r.kind) ? [{ ...v, data: hide(r.kind, v.data) }] : []; });
  t.users.push(...others(x => (x.role === 'patient' ? near.has(x.patient_id) : sees(u.role, 'settings') || can(u.role, 'patient', 'W'))));
  if (reports) all.users.forEach((x, i) => { if (x.role === 'patient' && !near.has(x.patient_id)) t.users.push({ ...x, id: 'u' + i, user: 'u' + i, name: '-', patient_id: nick.get(x.patient_id), password: NONE }); });
  return t;
}

/* Every screen must answer the same from the package as from the whole database. */
async function answers(tables, u) {
  const app = createApp({ dbPath: ':memory:', filesDir: dir, publicDir: dir }), token = randomBytes(32).toString('base64url'); app.db.exec('PRAGMA foreign_keys=OFF');
  for (const [t, list] of Object.entries(tables)) for (const r of list) { const k = Object.keys(r); app.db.prepare(`INSERT INTO ${t}(${k}) VALUES(${k.map(() => '?')})`).run(...Object.values(t === 'users' && r.id === u.id ? { ...r, must_change: 0 } : r)); }
  app.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'), u.id, Date.now() + 1e7);
  const port = await app.listen(), got = {}, get = async p => { const r = await fetch(`http://127.0.0.1:${port}/api${p}`, { headers: { cookie: 'ik=' + token } }); got[p] = r.status + ' ' + (await r.text()); };
  for (const p of ['/me', '/my', '/patients', '/today', '/board', '/lab', '/studio', '/peptides', '/rewards', '/reports', '/schedule', '/schedule?from=2026-01-01&to=2027-01-30', '/alerts', '/users', '/audit']) await get(p);
  if (u.role !== 'patient') for (const p of all.patients) { await get('/patients/' + p.id); await get(`/patients/${p.id}/view-as`); }
  app.server.closeAllConnections(); await new Promise(r => app.server.close(r)); return got;
}
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), problems = [], made = [], ids = new Set(), full = { ...empty(), ...all };
for (const u of all.users.filter(x => x.active)) {
  const pass = passwords.get(u.user); if (!pass || pass.length < 14) throw new Error('An account has no strong password in the lists.');
  const tables = tablesFor(u), a = await answers(full, u), b = await answers(tables, u);
  for (const p in a) if (a[p] !== b[p] && p !== '/audit') problems.push(`${u.role} ${p.replace(/[\w-]{20,}/, ':id')}: ${a[p].slice(0, 4)}/${b[p].slice(0, 4)}`);
  const text = plain(JSON.stringify(tables)), near = u.role === 'patient' ? new Set([u.patient_id]) : new Set(all.patients.filter(r => reaches(u, { id: r.id, ...JSON.parse(r.data) })).map(r => r.id));
  for (const p of all.patients) if (!near.has(p.id) && (text.includes(plain(JSON.parse(p.data).name)) || text.includes(p.id))) problems.push(u.role + ': someone else inside');
  if (u.role === 'patient' && (tables.records.some(r => r.status !== 'published') || tables.users.length !== 1 || tables.audit.length)) problems.push('patient: too much inside');
  if (u.role !== 'patient' && !FULL_FILE.includes(u.role) && tables.records.some(r => !can(u.role, r.kind) && Object.keys(JSON.parse(r.data)).some(k => !TOTALS[r.kind]?.includes(k)))) problems.push(u.role + ': detail it may not see');
  if (u.role !== 'patient' && tables.records.some(r => !can(u.role, r.kind) && tables.patients.some(p => p.id === r.patient_id))) problems.push(u.role + ': a total that leads to a patient');
  tables.users[0].password = hash(pass);
  if (tables.users.slice(1).some(x => x.password !== NONE)) problems.push(u.role + ': another password inside');
  /* user + password -> one secret -> the key and the file name. Must match demo/boot.js. */
  const secret = pbkdf2Sync(pass.normalize('NFKC'), 'insider-key|' + u.user, 1000000, 32, 'sha256'), part = (name, n) => Buffer.from(hkdfSync('sha256', secret, Buffer.alloc(0), name, n)), id = part('file', 16).toString('hex'), iv = randomBytes(12);
  const zip = gzipSync(JSON.stringify(tables), { level: 9 }), padded = Buffer.alloc(Math.ceil((zip.length + 4) / BLOCK) * BLOCK); padded.writeUInt32BE(zip.length); zip.copy(padded, 4); /* its length, the compressed data and zeros up to a full block, so the size hardly tells who has more history */
  const c = createCipheriv('aes-256-gcm', part('key', 32), iv), body = Buffer.concat([Buffer.from('IKV2'), iv, c.update(padded), c.final(), c.getAuthTag()]);
  if (ids.has(id)) throw new Error('Two packages with the same name.'); ids.add(id); made.push([id, body, u.role, tables]);
}
if (problems.length) { console.error([...new Set(problems)].join('\n')); process.exit(1); }
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { mode: 0o700 }); for (const [id, body] of made) writeFileSync(join(out, id + '.bin'), body, { mode: 0o600 });
const seen = new Set(); for (const [, body, role, t] of made) if (!seen.has(role)) { seen.add(role); console.log(role.padEnd(19), 'patients', t.patients.length, 'records', t.records.length, Math.round(body.length / 1024) + ' KB'); }
console.log(`${made.length} packages of ${all.users.length} accounts. Same answers as the whole database, nothing extra inside.`);
