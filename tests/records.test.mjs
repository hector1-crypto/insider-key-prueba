import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE, TODAY, clinic } from './helpers.mjs';
import { currentPlan, progressOf } from '../server/views.mjs';

async function setup() { const c = await clinic(); for (const [n, r] of [['doc', 'physician'], ['asst', 'clinical_assistant'], ['guide', 'insider_guide'], ['prac', 'practitioner']]) c.user(n, r); const p = c.patient('Invented One', { assigned: [c.users.prac.id] }); return { c, p, dr: await c.as('doc'), asst: await c.as('asst'), guide: await c.as('guide'), prac: await c.as('prac') }; }

test('version conflict, history and merge', async () => {
  const { c, p, dr, asst } = await setup(), url = `/patients/${p.id}/records`, made = (await asst('POST', url, { kind: 'goal', data: { text: { en: 'Sleep', es: 'Dormir' }, target: 'x' } })).body;
  assert.deepEqual([made.status, made.version], ['draft', 1]); const edit = await dr('PATCH', '/records/' + made.id, { version: 1, data: { target: null, remeasure: 'Month 3' } }); assert.deepEqual(edit.body.data, { text: { en: 'Sleep', es: 'Dormir' }, remeasure: 'Month 3' });
  const late = await asst('PATCH', '/records/' + made.id, { version: 1, data: { text: 'mine' } }); assert.deepEqual([late.status, late.body.error], [409, 'version_conflict']); assert.equal((await asst('PATCH', '/records/' + made.id, { data: { text: 'mine' } })).status, 400);
  assert.equal((await dr('POST', `/records/${made.id}/publish`, { version: 1 })).status, 409); const pub = (await dr('POST', `/records/${made.id}/publish`, { version: 2 })).body; assert.deepEqual([pub.status, pub.version, pub.published_by], ['published', 3, c.users.doc.id]);
  assert.equal((await asst('PATCH', '/records/' + made.id, { version: 3, data: { text: 'x' } })).body.error, 'published');
  const h = (await asst('GET', `/records/${made.id}/versions`)).body.versions; assert.deepEqual(h.map(v => [v.version, v.status, v.updated_by_name]), [[3, 'published', 'doc'], [2, 'draft', 'doc'], [1, 'draft', 'asst']]); assert.equal(h[2].data.target, 'x');
});

test('only a physician publishes clinical content; the guide does not', async () => {
  const { p, dr, asst, guide } = await setup();
  for (const kind of ['diagnosis', 'finding', 'indicator', 'plan', 'treatment', 'study']) { const made = await dr('POST', `/patients/${p.id}/records`, { kind, data: SAMPLE[kind] }); for (const who of [asst, guide]) assert.equal((await who('POST', `/records/${made.body.id}/publish`, {})).status, 403, kind); assert.equal((await dr('POST', `/records/${made.body.id}/publish`, {})).status, 200); }
});

test('nothing is deleted: archive keeps the record and its history', async () => {
  const { c, p, dr } = await setup(), r = c.record(p, 'goal'); assert.equal((await dr('DELETE', '/records/' + r.id)).status, 404); assert.equal((await dr('POST', `/records/${r.id}/archive`, {})).body.status, 'archived');
  assert.deepEqual((await dr('GET', '/patients/' + p.id)).body.records.goal, []); assert.equal(c.db.prepare('SELECT status FROM records WHERE id=?').get(r.id).status, 'archived'); assert.equal((await dr('GET', `/records/${r.id}/versions`)).body.versions.length, 2);
  for (const [path, body] of [[`/records/${r.id}/publish`, {}], [`/records/${r.id}/archive`, {}]]) assert.equal((await dr('POST', path, body)).status, 409);
  for (const table of ['records', 'record_versions', 'audit']) { if (table === 'audit') await dr('GET', '/patients/' + p.id); assert.throws(() => c.db.exec('DELETE FROM ' + table), /archived|kept/); }
});

test('validation rejects unknown kinds, unknown fields, wrong types and sizes', async () => {
  const { p, dr } = await setup(), send = (kind, data) => dr('POST', `/patients/${p.id}/records`, { kind, data });
  for (const [kind, data] of [['goal', { text: 'x', extra: 1 }], ['goal', {}], ['goal', { text: '' }], ['goal', { text: 'x'.repeat(1001) }], ['goal', { text: { en: 'x', fr: 'y' } }], ['goal', { text: ['x'] }], ['diagnosis', { key: 'D1', type: 'other' }], ['diagnosis', { key: 'D1', type: 'basic', date: '2026-02-30' }], ['study', { name: 'x', type: 'labs', link: 'javascript:alert(1)' }], ['study', { name: 'x', type: 'labs', link: 'http://example.com' }], ['study', { name: 'x', type: 'labs', file_id: 'nothing' }], ['treatment', { name: 'x', area: 'other', sessions: 1.5 }], ['treatment', { name: 'x', area: 'other', sessions: '3' }], ['treatment', { name: 'x', area: 'other', sessions: -1 }], ['plan', { key: 'P', phases: [{ name: 'x', other: 1 }] }], ['indicator', { name: 'x', status: 'great' }], ['goal', []], ['goal', 'text'], ['goal', { text: 'a\u0000b' }]]) assert.equal((await send(kind, data)).status, 400, JSON.stringify([kind, data]).slice(0, 90));
  assert.equal((await dr('POST', `/patients/${p.id}/records`, { kind: 'goal', data: { text: 'x' }, status: 'archived' })).status, 400); for (const kind of ['nothing', '__proto__', 'constructor', 'patient']) assert.equal((await send(kind, { text: 'x' })).status, 403);
  const ok = await send('indicator', { name: 'Vitamin D', value: 30.5, status: null, series: [{ key: 'D1', date: TODAY, value: 24 }] }); assert.equal(ok.status, 200); assert.ok(!('status' in ok.body.data));
  assert.equal((await dr('POST', `/patients/${p.id}/records`, { kind: 'goal', data: { text: 'x' } }, { 'Content-Type': 'text/plain' })).status, 400);
  assert.equal((await dr('POST', `/patients/${p.id}/records`, { kind: 'goal', data: { text: 'x'.repeat(1100000) } })).status, 413);
});

test('patient profile: validation, assigned people and search without accents', async () => {
  const { c, p, guide } = await setup();
  for (const body of [{ email: 'no' }, { state: 'other' }, { assigned: ['nobody'] }, { id: 'x' }, { created_at: 'x' }, { name: '' }]) assert.equal((await guide('PATCH', '/patients/' + p.id, body)).status, 400, JSON.stringify(body));
  c.patient('José Ñuñez Inventado'); assert.equal((await guide('GET', '/patients?q=nunez%20jose')).body.patients.length, 1); assert.equal((await guide('GET', '/patients?state=candidate')).body.patients.length, 0); assert.equal((await guide('GET', '/patients?state=zzz')).status, 400);
  const list = (await guide('GET', '/patients')).body; assert.deepEqual(Object.keys(list.patients[0]), ['id', 'name', 'state', 'paused', 'doctor', 'guide', 'plan', 'progress', 'next', 'alerts', 'studies', 'flags', 'has_access', 'last_login']); assert.equal(list.team.length, 4);
  await guide('PATCH', '/patients/' + p.id, { paused: true, paused_reason: 'Travel' }); assert.equal((await guide('GET', '/patients?q=invented%20one')).body.patients[0].paused, true);
});

test('a published session adds one to its treatment, once', async () => {
  const { c, p, dr, prac, guide } = await setup(), t = c.record(p, 'treatment', { sessions: 10, done: 3 }), other = c.record(c.patient('Other'), 'treatment'), url = `/patients/${p.id}/records`;
  const done = async () => (await dr('GET', '/patients/' + p.id)).body.records.treatment.find(x => x.id === t.id).data.done, data = { treatment_id: t.id, date: TODAY };
  const s = (await prac('POST', url, { kind: 'session', data, status: 'published' })).body; assert.equal(await done(), 4);
  const d = (await prac('POST', url, { kind: 'session', data })).body; assert.equal(await done(), 4); await prac('POST', `/records/${d.id}/publish`, {}); await prac('POST', `/records/${d.id}/publish`, {}); assert.equal(await done(), 5);
  await guide('PATCH', '/records/' + s.id, { version: 1, data: { notes: 'fine' } }); assert.equal(await done(), 5); await guide('POST', `/records/${s.id}/archive`, {}); assert.equal(await done(), 4);
  for (const id of [other.id, 'nothing', s.id]) assert.equal((await prac('POST', url, { kind: 'session', data: { treatment_id: id }, status: 'published' })).status, 400);
  assert.equal((await dr('GET', `/records/${t.id}/versions`)).body.versions.length, 4);
  await Promise.all(Array.from({ length: 5 }, () => prac('POST', url, { kind: 'session', data, status: 'published' }))); assert.equal(await done(), 9);
});

test('progress and current plan', () => {
  const plan = (key, state, extra) => ({ data: { key, state, ...extra } }), tr = (plan, sessions, done) => ({ data: { plan, sessions, done } });
  assert.equal(currentPlan([plan('A', 'finished'), plan('B', 'active'), plan('C', 'proposed')]).data.key, 'B'); assert.equal(currentPlan([]), undefined);
  assert.equal(progressOf({ plan: [plan('B', 'active')], treatment: [tr('B', 28, 12), tr(undefined, 10, 14), tr('A', 50, 50)] }), 22 / 38);
  for (const [told, want] of [['45%', 0.45], ['45', 0.45], [0.45, 0.45], [100, 1], ['1%', 0.01], ['week 3 of 8', null], [undefined, null]]) assert.equal(progressOf({ plan: [plan('B', 'active', { progress_reported: told })], treatment: [] }), want);
});

test('audit records who did what, without clinical content', async () => {
  const { c, p, dr } = await setup(); c.user('boss', 'management'); await dr('GET', '/patients/' + p.id); await dr('POST', `/patients/${p.id}/records`, { kind: 'note', data: { text: 'PRIVATEtext' } }); await c.login('typed-secret', 'x');
  const r = await (await c.as('boss'))('GET', '/audit'), actions = r.body.entries.map(e => e.action); for (const a of ['login', 'login_failed', 'patient_viewed', 'record_created']) assert.ok(actions.includes(a), a);
  assert.ok(!/PRIVATEtext|typed-secret/.test(r.text)); assert.equal(r.body.entries.find(e => e.action === 'patient_viewed').patient, 'Invented One');
});
