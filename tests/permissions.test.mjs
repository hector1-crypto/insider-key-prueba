/* The tables are written again here on purpose, from docs/CONTRACT.md: a change in the server alone must fail. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, SAMPLE, clinic } from './helpers.mjs';

const COLS = ['physician', 'clinical_assistant', 'insider_guide', 'practitioner', 'nutritionist', 'admin_finance', 'management'];
const TABLE = `
diagnosis RWP RW R - R - R
finding RWP RW R - R - R
goal RWP RW R - R - R
study RWP RW R - R - R
indicator RWP RW R - R - R
history RWP RW R - R - R
plan RWP R R R R - R
treatment RWP R R R R - R
supplement RWP R R R R - R
nutrition RWP R R - RWP - R
appointment R R RWP R R - R
session RWP R RWP RWP - - R
peptide RWP RW RWP - - R R
payment R R RWP - - RWP R
message RWP RWP RWP - - - R
checkin RW RW RW - RW - R
note RW RW RW - RW - R
reward - - RWP - - RWP R
log R R R - R - R
reaction R R R - - - R`.trim().split('\n').map(l => l.split(' '));
const MENU = {
  today: 'physician clinical_assistant insider_guide practitioner nutritionist admin_finance management', patients: 'physician clinical_assistant insider_guide practitioner nutritionist management', board: 'physician insider_guide management', lab: 'physician clinical_assistant insider_guide management',
  studio: 'physician insider_guide management', schedule: 'physician clinical_assistant insider_guide practitioner nutritionist management', alerts: 'physician clinical_assistant insider_guide practitioner nutritionist management', peptides: 'physician clinical_assistant insider_guide admin_finance management',
  rewards: 'insider_guide marketing admin_finance management', reports: 'insider_guide marketing admin_finance management', settings: 'insider_guide admin_finance management',
};

test('record matrix: every role, every kind, every action', async t => {
  const c = await clinic(); for (const r of ROLES) c.user(r, r);
  /* One patient per role, so the roles can run at the same time. */
  await Promise.all(ROLES.map(role => t.test(role, async () => {
    const p = c.patient('Invented One', { assigned: [c.users.practitioner.id, c.users.nutritionist.id] });
    const drafts = Object.fromEntries(TABLE.map(([k]) => [k, c.record(p, k, {}, 'draft')])), published = Object.fromEntries(TABLE.map(([k]) => [k, c.record(p, k)]));
    const call = await c.as(role), me = (await call('GET', '/me')).body, file = await call('GET', '/patients/' + p.id), blocked = ['front_desk', 'marketing'].includes(role);
    assert.equal(file.status, blocked ? 403 : 200);
    for (const [kind, ...cells] of TABLE) {
      const can = blocked ? '-' : cells[COLS.indexOf(role)], R = can.includes('R'), W = can.includes('W'), P = can.includes('P'), at = `${role} ${kind} `;
      assert.equal(me.can[kind] ?? '-', can, at + 'me.can');
      if (!blocked) assert.equal(file.body.records[kind]?.length, R ? 2 : undefined, at + 'read');
      const denied = blocked ? 403 : R ? 403 : 404; // a kind that cannot be read answers like one that does not exist
      assert.equal((await call('GET', `/records/${drafts[kind].id}/versions`)).status, R ? 200 : denied, at + 'versions');
      const made = await call('POST', `/patients/${p.id}/records`, { kind, data: SAMPLE[kind] }); assert.equal(made.status, W ? 200 : 403, at + 'create ' + made.text);
      assert.equal((await call('POST', `/patients/${p.id}/records`, { kind, data: SAMPLE[kind], status: 'published' })).status, P ? 200 : 403, at + 'create published');
      const target = W ? made.body : drafts[kind], edit = await call('PATCH', '/records/' + target.id, { version: target.version, data: SAMPLE[kind] }); assert.equal(edit.status, W ? 200 : denied, at + 'edit');
      assert.equal((await call('PATCH', '/records/' + published[kind].id, { version: published[kind].version + 100, data: SAMPLE[kind] })).status, P ? 409 : denied, at + 'edit published');
      assert.equal((await call('POST', `/records/${target.id}/publish`, {})).status, P ? 200 : denied, at + 'publish');
      assert.equal((await call('POST', `/records/${target.id}/archive`, {})).status, W ? 200 : denied, at + 'archive');
      assert.equal((await call('POST', `/records/${published[kind].id}/archive`, { version: 999 })).status, P ? 409 : denied, at + 'archive published');
    }
  })));
});

test('menu and sections by role', async () => {
  const c = await clinic(); for (const r of ROLES) c.user(r, r); const p = c.patient('Invented One', { assigned: [c.users.practitioner.id, c.users.nutritionist.id] }); c.user('one', 'patient', { patient_id: p.id });
  for (const role of [...ROLES, 'patient']) {
    const call = await c.as(role === 'patient' ? 'one' : role), me = (await call('GET', '/me')).body, expected = Object.keys(MENU).filter(s => MENU[s].split(' ').includes(role));
    assert.deepEqual([...me.menu].sort(), expected.sort(), role);
    for (const s of Object.keys(MENU)) { const path = { settings: '/users', patients: '/patients' }[s] || '/' + s; const allowed = expected.includes(s) || (s === 'patients' && role === 'admin_finance'); assert.equal((await call('GET', path)).status, allowed ? 200 : 403, role + ' ' + path); }
    assert.equal((await call('GET', '/audit')).status, ['insider_guide', 'management'].includes(role) ? 200 : 403);
    assert.equal((await call('GET', `/patients/${p.id}/view-as`)).status, ['physician', 'insider_guide', 'management'].includes(role) ? 200 : 403);
    assert.equal((await call('POST', `/patients/${p.id}/access`, { action: 'create' })).status, ['insider_guide', 'clinical_assistant', 'management'].includes(role) ? 409 : 403, role + ' access');
    assert.equal((await call('POST', '/patients', { name: 'Invented Two' })).status, ['clinical_assistant', 'insider_guide', 'admin_finance', 'management'].includes(role) && role !== 'management' ? 200 : 403, role + ' create patient');
    assert.equal((await call('PATCH', '/patients/' + p.id, { preferred: 'Vi' })).status, ['clinical_assistant', 'insider_guide', 'admin_finance'].includes(role) ? 200 : 403, role + ' edit patient');
    if (role !== 'patient') assert.equal((await call('GET', '/my')).status, 403);
  }
});

test('practitioner and nutritionist only reach their own patients, everywhere', async () => {
  const c = await clinic(); c.user('prac', 'practitioner'); c.user('nut', 'nutritionist');
  const mine = c.patient('Assigned Person', { assigned: [c.users.prac.id, c.users.nut.id] }), other = c.patient('Hidden Person');
  const r = {}; for (const p of [mine, other]) { r[p.name] = c.record(p, 'appointment', { state: 'to_confirm' }); c.record(p, 'treatment', {}); c.record(p, 'plan', {}); }
  for (const who of ['prac', 'nut']) {
    const call = await c.as(who); assert.equal((await call('GET', '/patients/' + mine.id)).status, 200);
    for (const [m, path, b] of [['GET', '/patients/' + other.id], ['POST', `/patients/${other.id}/records`, { kind: 'session', data: {} }], ['GET', `/records/${r['Hidden Person'].id}/versions`]]) assert.deepEqual([(await call(m, path, b)).status, (await call(m, path, b)).body.error], [404, 'not_found']);
    for (const path of ['/patients', '/patients?q=hidden', '/today', '/schedule', '/alerts']) { const x = await call('GET', path); assert.equal(x.status, 200); assert.ok(!x.text.includes('Hidden Person') && !x.text.includes(other.id), path); if (path !== '/patients?q=hidden') assert.ok(x.text.includes('Assigned Person'), path); }
  }
  const prac = await c.as('prac'); for (const path of ['/patients', '/patients/' + mine.id, '/today', '/schedule']) assert.doesNotMatch((await prac('GET', path)).text, /unit_cents|amount_cents/);
  const t = (await prac('GET', '/patients/' + mine.id)).body.records.treatment[0]; assert.doesNotMatch((await prac('GET', `/records/${t.id}/versions`)).text, /unit_cents/);
});

test('marketing only gets figures', async () => {
  const c = await clinic(); c.user('mkt', 'marketing'); c.user('fin', 'admin_finance'); const p = c.patient('Secret Person'); c.record(p, 'reward', { coupon: 'SECRET' }); c.record(p, 'payment', { state: 'due' });
  const mkt = await c.as('mkt'), fin = await c.as('fin');
  for (const path of ['/reports', '/rewards']) { const r = await mkt('GET', path); assert.equal(r.status, 200); assert.ok(!/secret|patient_id|cents/i.test(r.text) && !r.text.includes(p.id), path); assert.match((await fin('GET', path)).text, /Secret Person/); }
  assert.equal((await mkt('GET', '/rewards')).body.totals.total, 1);
});

test('team accounts: who may grant what', async () => {
  const c = await clinic(); c.user('boss', 'management'); c.user('fin', 'admin_finance'); const boss = await c.as('boss'), fin = await c.as('fin');
  const made = await fin('POST', '/users', { user: 'new.person', name: 'New Person', role: 'nutritionist' }); assert.equal(made.status, 200); assert.ok(made.body.temporary_password.length >= 12);
  assert.equal((await c.login('new.person', made.body.temporary_password)).body.must_change, true); assert.ok(!(await fin('GET', '/users')).text.includes('password"'));
  assert.equal((await fin('POST', '/users', { user: 'new.person', name: 'Again', role: 'nutritionist' })).status, 409);
  assert.equal((await fin('POST', '/users', { user: 'boss2', name: 'Boss', role: 'management' })).status, 403); assert.equal((await fin('POST', '/users', { user: 'pat', name: 'Pat', role: 'patient' })).status, 400);
  assert.equal((await fin('PATCH', '/users/' + made.body.id, { role: 'management' })).status, 403); assert.equal((await fin('PATCH', '/users/' + c.users.boss.id, { active: false })).status, 403);
  for (const role of ['physician', 'clinical_assistant', 'insider_guide']) { assert.equal((await fin('POST', '/users', { user: 'x.' + role, name: 'X', role })).status, 403, role); assert.equal((await fin('PATCH', '/users/' + made.body.id, { role })).status, 403, role); }
  c.user('gui', 'insider_guide'); const gui = await c.as('gui'); assert.equal((await gui('GET', '/users')).status, 200); assert.equal((await gui('POST', '/users', { user: 'y', name: 'Y', role: 'nutritionist' })).status, 403); assert.equal((await gui('PATCH', '/users/' + made.body.id, { reset_password: true })).status, 403);
  for (const [who, id] of [[fin, c.users.fin.id], [boss, c.users.boss.id]]) { assert.equal((await who('PATCH', '/users/' + id, { role: 'physician' })).status, 403); assert.equal((await who('PATCH', '/users/' + id, { active: false })).status, 403); }
  assert.equal((await boss('PATCH', '/users/' + made.body.id, { role: 'physician' })).body.role, 'physician');
  assert.equal((await boss('PATCH', '/users/' + made.body.id, { active: false })).body.active, false); assert.equal((await c.login('new.person', made.body.temporary_password)).status, 401);
});

test('profile fields that a role does not need are not sent and cannot be written blindly', async () => {
  const c = await clinic(); for (const r of ['practitioner', 'nutritionist', 'admin_finance', 'insider_guide']) c.user(r, r);
  const p = c.patient('Invented One', { assigned: [c.users.practitioner.id, c.users.nutritionist.id], email: 'hidden@example.com', phone: '55 0000 9876', state_note: 'SECRETnote', review_flags: ['SECRETflag'] });
  for (const [role, secret, search] of [['practitioner', /hidden@|9876/, '9876'], ['nutritionist', /hidden@|9876/, '9876'], ['admin_finance', /SECRET/]]) {
    const call = await c.as(role); for (const path of ['/patients/' + p.id, '/patients', '/today']) assert.doesNotMatch((await call('GET', path)).text, secret, role + path);
    if (search) assert.equal((await call('GET', '/patients?q=' + search)).body.patients.length, 0, 'the search does not reveal it');
  }
  const fin = await c.as('admin_finance'), ok = await fin('PATCH', '/patients/' + p.id, { preferred: 'Vi' }); assert.equal(ok.status, 200); assert.doesNotMatch(ok.text, /SECRET/);
  for (const field of ['state_note', 'review_flags']) { assert.equal((await fin('PATCH', '/patients/' + p.id, { [field]: null })).status, 403); assert.equal((await fin('POST', '/patients', { name: 'Invented Two', [field]: null })).status, 403); }
  const seen = (await (await c.as('insider_guide'))('GET', '/patients/' + p.id)).body.patient; assert.deepEqual([seen.email, seen.state_note, seen.review_flags], ['hidden@example.com', 'SECRETnote', ['SECRETflag']]);
});

test('the Insider Guide sees everything that the physician and the Clinical Assistant see', async () => {
  const c = await clinic(), roles = ['physician', 'clinical_assistant', 'insider_guide']; for (const r of roles) c.user(r, r);
  const p = c.patient('Invented One', { state: 'plan_in_progress', review_flags: ['Check'] }); for (const kind of Object.keys(SAMPLE)) { c.record(p, kind); c.record(p, kind, {}, 'draft'); } c.record(p, 'study', { state: 'received' });
  const [dr, assistant, guide] = await Promise.all(roles.map(r => c.as(r)));
  for (const path of ['/patients/' + p.id, '/patients', '/today', '/board', '/lab', '/studio', '/schedule', '/peptides', '/alerts']) {
    const mine = await guide('GET', path); assert.equal(mine.status, 200, path); const { can: _, ...all } = mine.body;
    for (const other of [dr, assistant]) { const r = await other('GET', path); if (r.status === 403) continue; const { can: __, ...theirs } = r.body; contains(all, theirs, path); }
  }
  /* Drafts are counted together, so only the presence of the task is compared. */
  function contains(big, small, at) {
    if (Array.isArray(small)) for (const x of small) { const twin = x?.id ? big.find(y => y.id === x.id) : big[small.indexOf(x)]; assert.ok(twin !== undefined, `${at}: ${x?.id ?? x}`); if (x?.type !== 'drafts') contains(twin, x, at); }
    else if (small && typeof small === 'object') for (const k of Object.keys(small)) { assert.ok(k in big, `${at}.${k}`); contains(big[k], small[k], `${at}.${k}`); }
  }
});
