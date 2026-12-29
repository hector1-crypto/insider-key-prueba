import test from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clinic } from './helpers.mjs';
import { createApp } from '../server/index.mjs';

/* fetch cleans the path before sending, so these go through a socket as they are. */
const raw = (port, target, method = 'GET') => new Promise((ok, no) => { let out = ''; const s = connect(port, '127.0.0.1', () => s.write(`${method} ${target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`)); s.on('data', d => { out += d; }).on('end', () => ok({ status: +out.split(' ')[1], out })).on('error', no); });

test('static files: only public, never dotfiles, folders or the way up', async () => {
  const c = await clinic();
  for (const p of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/package.json', '/css/../../package.json', '/css/..%2f..%2fserver/index.mjs', '/css%2f..%2f..%2fpackage.json', '/..%5cpackage.json', '/..\\package.json', '//etc/passwd', '/%00', '/css/base.css%00.txt', '/.gitignore', '/.git/config', '/css', '/css/', '/server/index.mjs', '/private/demo.db', '/docs/CONTRACT.md', '/%', '/nothing.js', 'http://evil.example/../package.json']) { const r = await raw(c.port, p); assert.ok([400, 404].includes(r.status), p + ' ' + r.status); assert.ok(!/insider-key-prueba|createApp/.test(r.out), p); }
  const css = await c.call(null, 'GET', '/css/base.css'); assert.equal(css.status, 200); assert.match(css.headers.get('content-type'), /^text\/css/); assert.match((await c.call(null, 'GET', '/js/core.js')).headers.get('content-type'), /^text\/javascript/);
  assert.equal((await c.call(null, 'GET', '/css/base.css', undefined, { 'If-None-Match': css.headers.get('etag') })).status, 304); assert.equal((await c.call(null, 'POST', '/css/base.css')).status, 404); assert.equal((await raw(c.port, '/css/base.css', 'HEAD')).out.split('\r\n\r\n')[1], '');
  const pub = fileURLToPath(new URL('../public/', import.meta.url)); for (const [path, file] of [['/', 'index.html'], ['/app', 'app.html'], ['/team', 'team.html']]) if (existsSync(pub + file)) assert.equal((await c.call(null, 'GET', path)).text, readFileSync(pub + file, 'utf8'));
});

test('dotfiles, unknown types and links that leave the folder are not served', async t => {
  const c = await clinic(), dir = join(c.dir, 'public'); mkdirSync(join(dir, '.hidden'), { recursive: true });
  for (const f of ['ok.txt', '.secret.txt', '.hidden/a.txt', 'data.db', '../outside.txt']) writeFileSync(join(dir, f), 'content'); symlinkSync(join(c.dir, 'outside.txt'), join(dir, 'link.txt'));
  const app = createApp({ dbPath: join(c.dir, 'other.db'), publicDir: dir }), port = await app.listen(0); t.after(() => app.close());
  for (const [p, want] of [['/ok.txt', 200], ['/.secret.txt', 404], ['/%2esecret.txt', 404], ['/.hidden/a.txt', 404], ['/data.db', 404], ['/link.txt', 404], ['/..%2foutside.txt', 404]]) assert.equal((await raw(port, p)).status, want, p);
});

test('security headers everywhere', async () => {
  const c = await clinic();
  for (const p of ['/', '/css/base.css', '/nothing', '/api/me', '/healthz']) {
    const { headers: h } = await c.call(null, 'GET', p), csp = h.get('content-security-policy'); assert.match(csp, /default-src 'self'/); assert.match(csp, /script-src 'self';/); assert.match(csp, /frame-ancestors 'none'/); assert.equal(h.get('x-content-type-options'), 'nosniff'); assert.equal(h.get('referrer-policy'), 'no-referrer'); assert.equal(h.get('strict-transport-security'), null);
    assert.match((await c.call(null, 'GET', p, undefined, { 'X-Forwarded-Proto': 'https' })).headers.get('strict-transport-security'), /max-age/); if (p.startsWith('/api')) assert.equal(h.get('cache-control'), 'no-store');
  }
  assert.deepEqual((await c.call(null, 'GET', '/healthz')).body, { ok: true }); assert.equal((await c.call(null, 'POST', '/api/login', { user: 'x', password: 'x', extra: 1 })).status, 400);
  const bad = await fetch(c.base + '/api/login', { method: 'POST', headers: { Origin: c.base, 'X-IK': '1', 'Content-Type': 'application/json' }, body: '{oops' }); assert.equal(bad.status, 400);
});

test('demo seed: complete, private and usable', async t => {
  const c = await clinic(), db = join(c.dir, 'demo/demo.db'), accounts = join(c.dir, 'demo-accounts.txt'), script = fileURLToPath(new URL('../scripts/seed-demo.mjs', import.meta.url));
  const out = execFileSync(process.execPath, [script, '--db', db, '--accounts', accounts], { encoding: 'utf8' }); assert.equal(out, `Accounts: ${accounts}\n`); assert.equal(statSync(accounts).mode & 0o777, 0o600);
  const app = createApp({ dbPath: db }), port = await app.listen(0), base = `http://127.0.0.1:${port}`; t.after(() => app.close());
  const list = readFileSync(accounts, 'utf8').split('\n').slice(2).filter(Boolean).map(l => l.split(/\s+/)); assert.equal(list.length, 19);
  const enter = async user => { const [, u, password] = list.find(l => l[1] === user), r = await fetch(base + '/api/login', { method: 'POST', headers: { Origin: base, 'X-IK': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ user: u, password }) }); assert.deepEqual((await r.json()).must_change, false); const cookie = r.headers.get('set-cookie').split(';')[0]; return p => fetch(base + '/api' + p, { headers: { Cookie: cookie } }).then(x => x.json()); };
  const boss = await enter('demo.management'); const { patients } = await boss('/patients'); assert.equal(patients.length, 10); assert.equal(patients.find(p => p.name.startsWith('Renata')).progress, 16 / 38);
  for (const user of ['renata.solmarina', 'bruno.valdelirio', 'ofelia.montenube']) { const my = await (await enter(user))('/my'); assert.equal(my.visible_sections.length, 9); assert.equal(Object.keys(my.records).length, 17, user); }
  const types = new Set((await boss('/alerts')).alerts.map(a => a.type)); for (const x of ['confirm_visit', 'plan_overdue', 'study_late', 'payment_due', 'peptide_delivery', 'patient_declined', 'milestone']) assert.ok(types.has(x), x);
  for (const p of ['/today', '/board', '/lab', '/studio', '/schedule', '/peptides', '/rewards', '/reports', '/audit']) assert.ok(!(await boss(p)).error, p);
});
