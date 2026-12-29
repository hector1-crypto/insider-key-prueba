/* INSIDER KEY server. No dependencies.
     node server/index.mjs --db private/insider.db [--port 4173]
   Environment: PORT, HOST (default 127.0.0.1), TRUST_PROXY=1 when a proxy in front adds X-Forwarded-For.
   Tests: createApp({ dbPath, filesDir, now }) -> { server, db, listen(port), close() } */
import { createServer } from '../node.mjs';
import { dirname, join, resolve } from '../node.mjs';
import { existsSync, realpathSync } from '../node.mjs';
import { fileURLToPath } from '../node.mjs';
import { parseArgs } from '../node.mjs';
import { audit, createUser, getPatient, openDb, recordsOf, transaction } from './db.mjs';
import { CAN, FULL_FILE, MENU, TEAM, can, may, need, patientScope, reaches, sees } from './permissions.mjs';
import { changePassword, endSessions, login, logout, resetPassword, sessionUser } from './auth.mjs';
import { clientIp, isHttps, readBody, readJson, sameOrigin, secureHeaders, sendError, sendJson, sendStatic, sendStream } from './http.mjs';
import { MAX_FILE, openFile, saveFile } from './files.mjs';
import { access, editPatient, editRecord, myAppointment, myLog, myMessage, myReaction, newPatient, newRecord, setStatus, teamPatient, versions } from './records.mjs';
import { board, fullPatient, lab, myView, patientList, peptides, reports, rewards, schedule, studio, todayView, snapshot } from './views.mjs';
import { ALERT_KINDS, alertsFor } from './alerts.mjs';
import { STATES, cleanBody, type } from './schema.mjs';
import { addDays, dayOf, daysBetween, fail, isDate } from './util.mjs';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const { str, bool, date, int, oneOf } = type;
/* Passwords are not trimmed. */
const secret = v => { if (typeof v !== 'string' || v.length > 200) throw new TypeError('must be text up to 200 characters'); return v; };
const group = v => { if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new TypeError('must be a group of fields'); return v; };

/* Who may enter each route. Finer checks (patient, record, letter) live next to the data. */
const GUARD = {
  open: () => true,
  any: u => !!u,
  patient: u => u.role === 'patient',
  team: u => TEAM.includes(u.role),
  ...Object.fromEntries(['today', 'board', 'lab', 'studio', 'schedule', 'alerts', 'peptides', 'rewards', 'reports', 'settings'].map(s => [s, u => sees(u.role, s)])),
};
const me = u => ({ id: u.id, user: u.user, name: u.name, role: u.role, must_change: u.must_change, menu: MENU[u.role], can: CAN[u.role], patient_id: u.patient_id, lang: u.lang });
const record = (c, action, patient, detail) => audit(c.db, action, { by: c.user.id, patient, detail, at: c.now() });
const visibleAlerts = c => alertsFor(c, snapshot(c, ALERT_KINDS));
const teamUser = u => ({ id: u.id, user: u.user, name: u.name, role: u.role, active: !!u.active, must_change: !!u.must_change, last_login: u.last_login });

/* [method, path, guard, handler, body fields]. `early` routes also work while the password must change. */
const ROUTES = [
  ['POST', '/login', 'open', (c, b) => login(c, b), { 'user*': str(200), 'password*': secret }],
  ['POST', '/logout', 'open', c => logout(c), {}],
  ['POST', '/password', 'any', (c, b) => changePassword(c, b), { 'current*': secret, 'next*': secret }],
  ['GET', '/me', 'any', c => me(c.user)],
  ['PATCH', '/me', 'any', (c, { lang }) => { c.db.prepare('UPDATE users SET lang=? WHERE id=?').run(lang, c.user.id); return me({ ...c.user, lang }); }, { 'lang*': oneOf('en', 'es') }],

  ['GET', '/my', 'patient', c => myView(c.db, c.user.patient_id, c.today)],
  ['POST', '/my/log', 'patient', myLog, { 'date*': date, 'item*': str(200), 'done*': bool }],
  ['POST', '/my/reaction', 'patient', myReaction, { 'text*': str(2000), peptide: str(300) }],
  ['POST', '/my/message', 'patient', myMessage, { 'text*': str(4000), medical: bool }],
  ['POST', '/my/appointments/:id', 'patient', (c, b) => myAppointment(c, c.id, b), { 'action*': oneOf('confirm', 'request_change'), note: str(1000) }],

  ['GET', '/patients', 'team', c => { need(can(c.user.role, 'patient')); const { q, state } = c.query; if (state && !STATES.includes(state)) throw fail.bad('Unknown state.', 'Estado desconocido.'); return patientList(c, { q: (q || '').slice(0, 200), state }); }],
  ['POST', '/patients', 'team', newPatient, null],
  ['GET', '/patients/:id', 'team', c => { const p = teamPatient(c, c.id); record(c, 'patient_viewed', p.id); return fullPatient(c, p); }],
  ['PATCH', '/patients/:id', 'team', (c, b) => editPatient(c, c.id, b), null],
  ['GET', '/patients/:id/view-as', 'team', c => { need(may(c.user.role, 'view_as')); const p = teamPatient(c, c.id); record(c, 'viewed_as_patient', p.id); return myView(c.db, p.id, c.today); }],
  ['POST', '/patients/:id/access', 'team', (c, b) => { need(may(c.user.role, 'access')); return access(c, c.id, b.action); }, { 'action*': oneOf('create', 'reset', 'disable') }],
  ['POST', '/patients/:id/records', 'team', (c, b) => newRecord(c, c.id, b), { 'kind*': str(40), 'data*': group, status: oneOf('draft', 'published') }],
  ['POST', '/patients/:id/files', 'team', async c => { const p = teamPatient(c, c.id); need(can(c.user.role, 'study', 'W')); return saveFile({ db: c.db, filesDir: c.filesDir, at: c.now(), by: c.user.id }, p.id, c.query, await readBody(c.req, MAX_FILE)); }, 'raw'],
  ['PATCH', '/records/:id', 'team', (c, b) => editRecord(c, c.id, b), { 'data*': group, 'version*': int(1, 1e9) }],
  ['POST', '/records/:id/publish', 'team', (c, b) => setStatus(c, c.id, 'published', b.version), { version: int(1, 1e9) }],
  ['POST', '/records/:id/archive', 'team', (c, b) => setStatus(c, c.id, 'archived', b.version), { version: int(1, 1e9) }],
  ['GET', '/records/:id/versions', 'team', c => versions(c, c.id)],
  ['GET', '/files/:id', 'any', download],

  ['GET', '/today', 'today', todayView],
  ['GET', '/board', 'board', board],
  ['GET', '/lab', 'lab', lab],
  ['GET', '/studio', 'studio', studio],
  ['GET', '/peptides', 'peptides', peptides],
  ['GET', '/rewards', 'rewards', rewards],
  ['GET', '/reports', 'reports', reports],
  ['GET', '/schedule', 'schedule', c => {
    const from = c.query.from || c.today, to = c.query.to || (isDate(from) ? addDays(from, 30) : '');
    if (!isDate(from) || !isDate(to) || to < from || daysBetween(from, to) > 400) throw fail.bad('Choose valid dates.', 'Elige fechas válidas.');
    return schedule(c, from, to);
  }],
  ['GET', '/alerts', 'alerts', c => ({ alerts: visibleAlerts(c) })],
  ['POST', '/alerts/:id/done', 'today', c => {
    const a = visibleAlerts(c).find(x => x.id === c.id); if (!a) throw fail.missing();
    c.db.prepare('INSERT OR IGNORE INTO alerts_done VALUES(?,?,?)').run(a.id, c.user.id, c.now().toISOString()); record(c, 'alert_done', a.patient_id, a.id); return { ok: true };
  }, {}],

  ['GET', '/users', 'settings', c => ({ users: c.db.prepare("SELECT * FROM users WHERE role<>'patient' ORDER BY active DESC, name").all().map(teamUser) })],
  ['POST', '/users', 'settings', (c, b) => { grant(c, b.role); return transaction(c.db, () => { const u = createUser(c.db, { ...b, at: c.now() }); record(c, 'user_created', null, `${u.user} ${u.role}`); return u; }); }, { 'user*': str(80), 'name*': str(160), 'role*': oneOf(...TEAM) }],
  ['PATCH', '/users/:id', 'settings', editUser, { role: oneOf(...TEAM), active: bool, reset_password: bool }],
  ['GET', '/audit', 'settings', c => {
    need(may(c.user.role, 'audit')); const before = Number(c.query.before) || Number.MAX_SAFE_INTEGER;
    return { entries: c.db.prepare("SELECT a.id, a.at, a.action, a.detail, a.patient_id, u.name AS user, json_extract(p.data,'$.name') AS patient FROM audit a LEFT JOIN users u ON u.id=a.user_id LEFT JOIN patients p ON p.id=a.patient_id WHERE a.id<? ORDER BY a.id DESC LIMIT 200").all(before) };
  }],
].map(([method, path, guard, run, body]) => {
  if (!GUARD[guard]) throw new Error('Route without a guard: ' + path);
  return { method, match: new RegExp('^' + path.replace(':id', '([\\w.-]{1,120})') + '$'), guard, run, body, early: ['/login', '/logout', '/password', '/me'].includes(path) };
});

function grant(c, role) { need(may(c.user.role, 'manage_users')); if (FULL_FILE.includes(role) && c.user.role !== 'management') throw fail.forbidden('only_management', 'Only management can do this.', 'Solo Dirección puede hacer esto.'); }
function editUser(c, { role, active, reset_password }) {
  const u = c.db.prepare("SELECT * FROM users WHERE id=? AND role<>'patient'").get(c.id); if (!u) throw fail.missing();
  if (u.id === c.user.id) throw fail.forbidden('own_account', 'You cannot change your own role or access.', 'No puedes cambiar tu propio rol ni tu acceso.');
  grant(c, u.role); grant(c, role);
  return transaction(c.db, () => {
    c.db.prepare('UPDATE users SET role=?, active=? WHERE id=?').run(role ?? u.role, Number(active ?? u.active), u.id);
    const temporary_password = reset_password ? resetPassword(c.db, u.id) : undefined;
    if (active === false || (role && role !== u.role)) endSessions(c.db, u.id);
    if (active === false) c.db.prepare('UPDATE users SET active=0 WHERE id=?').run(u.id);
    record(c, 'user_changed', null, [u.user, role && role !== u.role && `${u.role} -> ${role}`, active !== undefined && (active ? 'active' : 'disabled'), reset_password && 'new password'].filter(Boolean).join(', '));
    return { ...teamUser(c.db.prepare('SELECT * FROM users WHERE id=?').get(u.id)), temporary_password };
  });
}
/* A patient only opens the file of a published study of their own; the team needs the patient and permission to read studies. */
function download(c) {
  const f = c.db.prepare('SELECT * FROM files WHERE id=?').get(c.id), p = f && getPatient(c.db, f.patient_id), { user } = c;
  const allowed = f && (user.role === 'patient'
    ? f.patient_id === user.patient_id && patientScope(p).kinds.includes('study') && recordsOf(c.db, p.id).some(r => r.kind === 'study' && r.status === 'published' && r.data.file_id === f.id)
    : can(user.role, 'study') && reaches(user, p));
  if (!allowed) throw fail.missing();
  const out = openFile(c.filesDir, f); record(c, 'file_downloaded', p.id, f.id); return out;
}

async function handleApi(app, req, res, url) {
  const path = url.pathname.slice(4), now = app.now(), write = !['GET', 'HEAD'].includes(req.method), method = req.method === 'HEAD' ? 'GET' : req.method;
  if (write) sameOrigin(req);
  const route = ROUTES.find(r => r.method === method && r.match.test(path)), user = sessionUser(app.db, req.headers.cookie, now);
  if (!user && route?.guard !== 'open') throw fail.auth();
  if (user?.must_change && !route?.early) throw fail.forbidden('must_change', 'First choose your own password.', 'Primero elige tu propia contraseña.');
  if (!route) throw fail.missing();
  if (!GUARD[route.guard](user)) throw fail.forbidden();
  const c = { ...app, req, user, id: route.match.exec(path)[1], query: Object.fromEntries(url.searchParams), ip: clientIp(req), secure: isHttps(req), today: dayOf(now) };
  let body; if (write && route.body !== 'raw') { body = await readJson(req); if (route.body) body = cleanBody(route.body, body); }
  const out = await route.run(c, body);
  if (out.stream) return sendStream(res, out);
  sendJson(res, 200, out.headers ? out.body : out, out.headers);
}

export function createApp({ dbPath, filesDir = join(dirname(dbPath), 'files'), now = () => new Date(), publicDir = PUBLIC }) {
  const app = { db: openDb(dbPath), filesDir, now };
  const server = createServer({ requestTimeout: 120000, headersTimeout: 15000 }, async (req, res) => {
    try {
      secureHeaders(req, res);
      const url = new URL(req.url.replace(/^\/+/, '/'), 'http://localhost');
      if (url.pathname === '/healthz') { app.db.prepare('SELECT 1').get(); return sendJson(res, 200, { ok: true }); }
      if (/^\/api(\/|$)/.test(url.pathname)) return await handleApi(app, req, res, url);
      sendStatic(publicDir, req, res, url.pathname);
    } catch (e) { sendError(req, res, e instanceof TypeError && e.code === 'ERR_INVALID_URL' ? fail.missing() : e); }
  });
  return {
    ...app, server,
    listen: (port = 0, host = '127.0.0.1') => new Promise((ok, no) => { server.once('error', no); server.listen(port, host, () => ok(server.address().port)); }),
    close: () => new Promise(ok => { server.close(() => { app.db.close(); ok(); }); server.closeAllConnections(); }),
  };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { db: { type: 'string', default: 'private/insider.db' }, port: { type: 'string', default: process.env.PORT || '4173' } } });
  const app = createApp({ dbPath: resolve(values.db) }), host = process.env.HOST || '127.0.0.1';
  const port = await app.listen(Number(values.port), host);
  console.log(`INSIDER KEY on http://${host}:${port}`);
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => app.close().then(() => process.exit(0)));
}
