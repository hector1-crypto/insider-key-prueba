/* Sign in, sessions and lockout. The cookie holds a random token; the database only holds its hash. */
import { createHash, randomBytes } from '../node.mjs';
import { audit, transaction } from './db.mjs';
import { NOBODY, hashPassword, verifyPassword } from './password.mjs';
import { HttpError, fail, newPassword } from './util.mjs';

const HOUR = 36e5, WINDOW = 15 * 6e4, PER_USER = 8, PER_IP = 30;
const life = role => (role === 'patient' ? 30 * 24 : 12) * HOUR;
const digest = token => createHash('sha256').update(token).digest('hex');
const cookie = (value, seconds, secure) => `ik=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure ? '; Secure' : ''}`;
export const endSessions = (db, userId, except = '') => db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(userId, except);

export async function login({ db, now, ip, secure }, { user, password }) {
  const at = now().getTime(), name = user.trim().toLowerCase().slice(0, 120);
  db.prepare('DELETE FROM attempts WHERE at<?').run(at - WINDOW);
  const tries = column => db.prepare(`SELECT count(*) AS n FROM attempts WHERE ${column}=?`).get(column === 'ip' ? ip : name).n;
  if (tries('user') >= PER_USER || tries('ip') >= PER_IP) throw new HttpError(429, 'too_many', 'Too many attempts. Wait 15 minutes and try again.', 'Demasiados intentos. Espera 15 minutos y vuelve a intentar.');
  /* Counted before the slow check, so many requests at the same time cannot pass the limit. */
  const attempt = db.prepare('INSERT INTO attempts(user,ip,at) VALUES(?,?,?)').run(name, ip, at).lastInsertRowid;
  const u = db.prepare('SELECT * FROM users WHERE user=?').get(name), ok = await verifyPassword(password, u?.password || NOBODY);
  if (!u || !ok || !u.active) {
    audit(db, 'login_failed', { by: u?.id, detail: u ? null : 'unknown user', at });
    throw new HttpError(401, 'bad_login', 'The user or the password is not correct.', 'El usuario o la contraseña no son correctos.');
  }
  const token = randomBytes(32).toString('base64url');
  transaction(db, () => {
    db.prepare('DELETE FROM attempts WHERE id=? OR user=?').run(attempt, name);
    db.prepare('DELETE FROM sessions WHERE expires<?').run(at);
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), u.id, at + life(u.role));
    db.prepare('UPDATE users SET last_login=? WHERE id=?').run(new Date(at).toISOString(), u.id);
    audit(db, 'login', { by: u.id, at });
  });
  return { body: { role: u.role, must_change: !!u.must_change }, headers: { 'Set-Cookie': cookie(token, life(u.role) / 1000, secure) } };
}
export function sessionUser(db, header, at) {
  const token = /(?:^|;\s*)ik=([\w-]{43})(?:;|$)/.exec(header || '')?.[1]; if (!token) return null;
  const u = db.prepare('SELECT users.*, sessions.token FROM sessions JOIN users ON users.id=user_id WHERE sessions.token=? AND expires>? AND active=1').get(digest(token), at.getTime());
  return u ? { ...u, must_change: !!u.must_change } : null;
}
export function logout({ db, user, now, secure }) {
  if (user) { db.prepare('DELETE FROM sessions WHERE token=?').run(user.token); audit(db, 'logout', { by: user.id, at: now() }); }
  return { body: { ok: true }, headers: { 'Set-Cookie': cookie('', 0, secure) } };
}
export async function changePassword({ db, user, now }, { current, next }) {
  if (next.length < 10) throw fail.bad('Use at least 10 characters.', 'Usa mínimo 10 caracteres.', 'short_password');
  if (next === current) throw fail.bad('Choose a password different from the current one.', 'Elige una contraseña distinta a la actual.', 'same_password');
  /* The same limit as the sign in protects an open session from guesses. */
  const at = now().getTime(), key = 'password:' + user.id;
  db.prepare('DELETE FROM attempts WHERE at<?').run(at - WINDOW);
  if (db.prepare('SELECT count(*) AS n FROM attempts WHERE user=?').get(key).n >= PER_USER) throw new HttpError(429, 'too_many', 'Too many attempts. Wait 15 minutes and try again.', 'Demasiados intentos. Espera 15 minutos y vuelve a intentar.');
  db.prepare('INSERT INTO attempts(user,ip,at) VALUES(?,?,?)').run(key, '', at);
  if (!(await verifyPassword(current, user.password))) throw fail.bad('The current password is not correct.', 'La contraseña actual no es correcta.', 'bad_password');
  transaction(db, () => {
    db.prepare('DELETE FROM attempts WHERE user=?').run(key);
    db.prepare('UPDATE users SET password=?, must_change=0 WHERE id=?').run(hashPassword(next), user.id);
    endSessions(db, user.id, user.token); audit(db, 'password_changed', { by: user.id, at });
  });
  return { ok: true };
}
/* New temporary password: every open session of that person ends. */
export function resetPassword(db, userId) {
  const password = newPassword();
  db.prepare('UPDATE users SET password=?, must_change=1, active=1 WHERE id=?').run(hashPassword(password), userId); endSessions(db, userId);
  return password;
}
