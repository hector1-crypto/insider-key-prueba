import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE, TODAY, clinic } from './helpers.mjs';

async function two() {
  const c = await clinic(), a = c.patient('Invented Alma', { state_note: 'HIDDENstate', review_flags: ['HIDDENflag'], tags: ['HIDDENtag'], paused_reason: 'HIDDENreason' }), b = c.patient('Other Bruno');
  c.user('alma', 'patient', { patient_id: a.id }); c.user('bruno', 'patient', { patient_id: b.id }); c.user('doc', 'physician'); return { c, a, b, alma: await c.as('alma'), bruno: await c.as('bruno'), dr: await c.as('doc') };
}

test('a patient sees only their own published records, never internal kinds or fields', async () => {
  const { c, a, b, alma, dr } = await two();
  for (const kind of Object.keys(SAMPLE)) {
    const mark = kind === 'log' ? {} : kind === 'history' ? { sections: [{ title: 'x', text: `HIDDENdraft` }] } : {};
    c.record(a, kind, mark, 'draft'); c.record(b, kind); if (['note', 'checkin', 'history'].includes(kind)) c.record(a, kind, mark); else c.record(a, kind);
  }
  c.record(a, 'goal', { text: 'HIDDENdraft' }, 'draft'); c.record(a, 'note', { text: 'HIDDENnote' }); c.record(a, 'study', { link: 'https://example.com/HIDDENlink', review_flag: 'HIDDENreview' }); c.record(a, 'plan', { key: 'Plan 2', source_link: 'https://example.com/HIDDENsource' });
  c.record(a, 'diagnosis', { note: 'HIDDENdiagnosis' }); c.record(a, 'treatment', { notes: 'HIDDENtreatment' }); c.record(a, 'session', { notes: 'HIDDENsession' });
  const gone = c.record(a, 'goal', { text: 'HIDDENarchived' }); await dr('POST', `/records/${gone.id}/archive`, {});
  const my = await alma('GET', '/my'); assert.equal(my.status, 200); assert.ok(!my.text.includes('HIDDEN'), my.text.match(/HIDDEN\w+/)?.[0]);
  assert.ok(!my.text.includes(b.id) && !my.text.includes('Bruno') && !/created_by|updated_by|published_by|review_flags|state_note|assigned/.test(my.text));
  const kinds = Object.keys(my.body.records); for (const k of ['note', 'checkin', 'history']) assert.ok(!kinds.includes(k)); assert.equal(kinds.length, Object.keys(SAMPLE).length - 3);
  assert.ok(Object.values(my.body.records).flat().every(r => r.status === 'published')); assert.equal(my.body.today, TODAY);
  const own = c.db.prepare('SELECT id FROM records WHERE patient_id=?').all(a.id).map(r => r.id);
  for (const id of own.slice(0, 5)) for (const [m, p] of [['GET', `/records/${id}/versions`], ['PATCH', '/records/' + id], ['POST', `/records/${id}/publish`], ['POST', `/records/${id}/archive`]]) assert.equal((await alma(m, p, m === 'GET' ? undefined : {})).status, 403);
  for (const p of ['/patients', '/patients/' + a.id, '/patients/' + b.id, `/patients/${a.id}/view-as`, '/today', '/alerts', '/users', '/audit']) assert.equal((await alma('GET', p)).status, 403, p);
  assert.equal((await alma('POST', `/patients/${a.id}/records`, { kind: 'goal', data: { text: 'x' } })).status, 403);
});

test('view-as is exactly what the patient receives, in every state', async () => {
  const { c, a, alma, dr } = await two(); for (const kind of Object.keys(SAMPLE)) { c.record(a, kind); c.record(a, kind, {}, 'draft'); }
  const FIRST = ['appointment', 'message', 'payment'], expect = { candidate: 'no_access', in_diagnosis: 3, in_studies: 3, plan_in_progress: 3, plan_presented: 5, deciding: 5, active: 9, closing: 9, renewing: 9, member: 'membership_ended' };
  for (const [state, want] of Object.entries(expect)) {
    c.db.prepare("UPDATE patients SET data=json_set(data,'$.state',?) WHERE id=?").run(state, a.id);
    const my = await alma('GET', '/my'), seen = await dr('GET', `/patients/${a.id}/view-as`); assert.deepEqual([my.status, my.body], [seen.status, seen.body], state);
    if (typeof want === 'string') { assert.deepEqual([my.status, my.body.error], [403, want]); assert.equal((await alma('POST', '/my/message', { text: 'x' })).status, 403); } else assert.equal(my.body.visible_sections.length, want, state);
    if (want === 3) { assert.deepEqual(Object.keys(my.body.records).sort(), FIRST); assert.equal((await alma('POST', '/my/log', { date: TODAY, item: 'x', done: true })).status, 403); }
    if (want === 5) assert.ok(my.body.records.plan && !my.body.records.peptide && !my.body.records.nutrition);
  }
});

test('visits: confirm and ask for a change, only one\'s own, published and open', async () => {
  const { c, a, b, alma, dr } = await two(), visit = c.record(a, 'appointment', { state: 'to_confirm', date: '2026-06-12' }), draft = c.record(a, 'appointment', { date: '2026-06-12' }, 'draft'), past = c.record(a, 'appointment', { date: '2026-06-01' }), other = c.record(b, 'appointment', { date: '2026-06-12' }), goal = c.record(a, 'goal');
  assert.equal((await alma('POST', '/my/appointments/' + visit.id, { action: 'confirm' })).body.state, 'confirmed');
  assert.equal((await alma('POST', '/my/appointments/' + visit.id, { action: 'request_change', note: 'Friday' })).status, 200);
  const now = (await dr('GET', '/patients/' + a.id)).body.records.appointment.find(x => x.id === visit.id); assert.deepEqual([now.data.state, now.data.change_note, now.version, now.status], ['change_requested', 'Friday', 3, 'published']);
  for (const x of [draft, other, goal, { id: 'nothing' }]) assert.equal((await alma('POST', '/my/appointments/' + x.id, { action: 'confirm' })).status, 404);
  assert.equal((await alma('POST', '/my/appointments/' + past.id, { action: 'confirm' })).status, 409); assert.equal((await alma('POST', '/my/appointments/' + visit.id, { action: 'cancel' })).status, 400);
});

test('log, reaction and message are stored as the patient\'s own', async () => {
  const { c, a, alma, bruno, dr } = await two();
  const one = await alma('POST', '/my/log', { date: TODAY, item: 'vitamin', done: true }), again = await alma('POST', '/my/log', { date: TODAY, item: 'vitamin', done: false }); assert.equal(one.body.id, again.body.id);
  assert.equal((await alma('POST', '/my/log', { date: '2025-01-01', item: 'x', done: true })).status, 400); assert.equal((await alma('POST', '/my/log', { date: TODAY, item: 'x', done: 'yes' })).status, 400);
  await alma('POST', '/my/reaction', { text: 'Redness', peptide: 'P' }); await alma('POST', '/my/message', { text: 'Question', medical: true }); assert.equal((await alma('POST', '/my/message', { text: 'x', from: 'team' })).status, 400);
  const r = (await dr('GET', '/patients/' + a.id)).body.records; assert.equal(r.log.length, 1); assert.equal(r.log[0].data.done, false); assert.equal(r.reaction[0].data.text, 'Redness'); assert.deepEqual(r.message[0].data, { from: 'patient', text: 'Question', medical: true });
  assert.equal((await dr('PATCH', '/records/' + r.message[0].id, { version: 1, data: { text: 'changed' } })).status, 403); assert.equal((await dr('POST', `/patients/${a.id}/records`, { kind: 'message', data: { from: 'patient', text: 'fake' } })).body.data.from, 'team');
  assert.deepEqual((await bruno('GET', '/my')).body.records, {}); const tasks = (await dr('GET', '/today')).body.tasks.map(t => t.type); assert.ok(tasks.includes('reaction') && !tasks.includes('message'));
  await Promise.all(Array.from({ length: 29 }, () => alma('POST', '/my/message', { text: 'x' }))); assert.equal((await alma('POST', '/my/message', { text: 'x' })).status, 429);
});

test('access: created once, reset and disabled', async () => {
  const c = await clinic(); c.user('guide', 'insider_guide'); const guide = await c.as('guide'), p = c.patient('Íngrid Ñandú Invented'), url = `/patients/${p.id}/access`;
  const made = (await guide('POST', url, { action: 'create' })).body; assert.equal(made.user, 'ingrid.nandu'); const pat = await c.login(made.user, made.temporary_password); assert.deepEqual(pat.body, { role: 'patient', must_change: true });
  assert.equal((await guide('POST', url, { action: 'create' })).status, 409); assert.ok(!(await guide('GET', '/patients/' + p.id)).text.includes(made.temporary_password));
  const reset = (await guide('POST', url, { action: 'reset' })).body; assert.equal((await c.login(made.user, made.temporary_password)).status, 401); assert.equal((await c.login(made.user, reset.temporary_password)).status, 200);
  assert.deepEqual((await guide('POST', url, { action: 'disable' })).body, { user: made.user }); assert.equal((await c.login(made.user, reset.temporary_password)).status, 401);
  assert.equal((await guide('GET', '/patients/' + p.id)).body.access.active, false);
});

test('changing the same mark or visit again and again has a limit', async () => {
  const { c, a, alma } = await two(), visit = c.record(a, 'appointment', { date: '2026-06-12' });
  for (let i = 0; i < 30; i++) assert.equal((await alma('POST', '/my/appointments/' + visit.id, { action: 'request_change', note: String(i) })).status, 200);
  assert.equal((await alma('POST', '/my/appointments/' + visit.id, { action: 'request_change', note: 'x' })).status, 429); assert.equal((await alma('POST', '/my/appointments/' + visit.id, { action: 'confirm' })).status, 200);
  for (let i = 0; i < 300; i++) assert.equal((await alma('POST', '/my/log', { date: TODAY, item: 'x', done: !(i % 2) })).status, 200);
  assert.equal((await alma('POST', '/my/log', { date: TODAY, item: 'x', done: true })).status, 429);
  c.clock.at = new Date(c.clock.at.getTime() + 61 * 6e4); assert.equal((await alma('POST', '/my/log', { date: TODAY, item: 'x', done: true })).status, 200);
});
