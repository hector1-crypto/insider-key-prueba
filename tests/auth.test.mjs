import test from 'node:test';
import assert from 'node:assert/strict';
import { PASS, clinic } from './helpers.mjs';

test('sign in: cookie, role, same answer for unknown user and wrong password', async () => {
  const c = await clinic(); c.user('ana'); const p = c.patient('Invented One'); c.user('one', 'patient', { patient_id: p.id });
  const ok = await c.login(' ANA '); assert.equal(ok.status, 200); assert.deepEqual(ok.body, { role: 'physician', must_change: false });
  assert.match(ok.headers.get('set-cookie'), /^ik=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=43200$/);
  assert.match((await c.login('one')).headers.get('set-cookie'), /Max-Age=2592000$/);
  assert.match((await c.login('ana', PASS, { 'X-Forwarded-Proto': 'https' })).headers.get('set-cookie'), /; Secure$/);
  const bad = await c.login('ana', 'nope'), none = await c.login('nobody', 'nope');
  assert.equal(bad.status, 401); assert.deepEqual([none.status, none.body], [bad.status, bad.body]); assert.ok(bad.body.message.en && bad.body.message.es);
  const stored = c.db.prepare('SELECT password FROM users').all().map(x => x.password); assert.ok(stored.every(x => x.startsWith('scrypt$')) && new Set(stored).size === 2);
  const token = ok.headers.get('set-cookie').slice(3, 46); assert.ok(!JSON.stringify(c.db.prepare('SELECT * FROM sessions').all()).includes(token), 'the token is not stored');
});

test('session: 12 hours for the team, 30 days for patients, logout and disabled users', async () => {
  const c = await clinic(); c.user('ana'); const p = c.patient('Invented One'); c.user('one', 'patient', { patient_id: p.id });
  const ana = await c.as('ana'), one = await c.as('one'); assert.equal((await ana('GET', '/me')).body.role, 'physician');
  c.clock.at = new Date(+c.clock.at + 11.9 * 36e5); assert.equal((await ana('GET', '/me')).status, 200);
  c.clock.at = new Date(+c.clock.at + 0.2 * 36e5); assert.equal((await ana('GET', '/me')).status, 401); assert.equal((await one('GET', '/me')).status, 200);
  c.clock.at = new Date(+c.clock.at + 29.6 * 864e5); assert.equal((await one('GET', '/me')).status, 401);
  const again = await c.as('ana'); await again('POST', '/logout'); assert.equal((await again('GET', '/me')).status, 401);
  const last = await c.as('ana'); c.db.prepare('UPDATE users SET active=0').run(); assert.equal((await last('GET', '/me')).status, 401); assert.equal((await c.login('ana')).status, 401);
});

test('lockout: 8 failures per user, even in parallel and with the right password afterwards', async () => {
  const c = await clinic(); c.user('ana'); c.user('bea');
  const tries = await Promise.all(Array.from({ length: 12 }, () => c.login('ana', 'nope')));
  assert.equal(tries.filter(r => r.status === 401).length, 8); assert.equal(tries.filter(r => r.status === 429).length, 4);
  assert.equal((await c.login('ana')).status, 429); assert.equal((await c.login('bea')).status, 200);
  c.clock.at = new Date(+c.clock.at + 16 * 6e4); assert.equal((await c.login('ana')).status, 200);
});

test('lockout: 30 failures per address', async () => {
  const c = await clinic(); c.user('bea');
  const tries = await Promise.all(Array.from({ length: 30 }, (_, i) => c.login('nobody' + i, 'nope', { 'X-Forwarded-For': '10.0.0.' + i }))); assert.ok(tries.every(r => r.status === 401));
  assert.equal((await c.login('bea')).status, 429);
});

test('writes need X-IK and the same Origin', async () => {
  const c = await clinic(); c.user('ana'); const ana = await c.as('ana');
  for (const headers of [{ 'X-IK': '' }, { Origin: 'https://evil.example' }, { Origin: 'null' }, { Origin: '' }, { Origin: 'http://127.0.0.1:1' }]) for (const path of ['/patients', '/login', '/logout'])
    assert.equal((await ana('POST', path, { name: 'X' }, headers)).body.error, 'bad_origin', JSON.stringify([headers, path]));
  assert.equal((await ana('PATCH', '/me', { lang: 'es' }, { 'X-IK': '0' })).status, 403); assert.equal((await ana('PATCH', '/me', { lang: 'es' })).body.lang, 'es');
  assert.equal(c.db.prepare('SELECT count(*) n FROM patients').get().n, 0);
});

test('must_change closes every other route until the password changes, and other sessions end', async () => {
  const c = await clinic(); c.user('ana', 'management', { must_change: true }); const a = await c.as('ana'), b = await c.as('ana');
  assert.equal((await a('GET', '/me')).body.must_change, true);
  for (const [m, p] of [['GET', '/patients'], ['GET', '/today'], ['GET', '/users'], ['POST', '/patients'], ['GET', '/my'], ['GET', '/files/x'], ['GET', '/nothing']]) assert.equal((await a(m, p, m === 'POST' ? { name: 'X' } : undefined)).body.error, 'must_change', p);
  assert.equal((await a('POST', '/password', { current: PASS, next: 'short' })).status, 400); assert.equal((await a('POST', '/password', { current: PASS, next: PASS })).status, 400);
  assert.equal((await a('POST', '/password', { current: 'wrong', next: 'a-new-password' })).body.error, 'bad_password');
  assert.equal((await a('POST', '/password', { current: PASS, next: 'a-new-password' })).status, 200);
  assert.equal((await a('GET', '/patients')).status, 200); assert.equal((await b('GET', '/me')).status, 401); assert.equal((await c.login('ana')).status, 401);
});

test('without a session everything is closed', async () => {
  const c = await clinic();
  for (const p of ['/me', '/my', '/patients', '/today', '/board', '/lab', '/studio', '/schedule', '/alerts', '/peptides', '/rewards', '/reports', '/users', '/audit', '/files/x', '/nothing']) assert.equal((await c.call(null, 'GET', '/api' + p)).status, 401, p);
});
