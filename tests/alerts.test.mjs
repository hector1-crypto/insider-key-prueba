import test from 'node:test';
import assert from 'node:assert/strict';
import { TODAY, clinic } from './helpers.mjs';
import { computeAlerts } from '../server/alerts.mjs';
import { addBusinessDays, addDays, businessDaysBetween, dayOf, daysBetween } from '../server/util.mjs';

const KINDS = ['appointment', 'session', 'study', 'payment', 'plan', 'treatment', 'peptide', 'checkin'];
/* 2026-06-10 is a Wednesday. */
const run = (records, patient = {}, today = TODAY) => computeAlerts({ patient: { id: 'p', name: 'Invented', state: 'active', state_since: today, ...patient }, of: Object.fromEntries(KINDS.map(k => [k, (records[k] || []).map((data, i) => ({ id: k + i, status: 'published', created_at: today + 'T12:00:00Z', data, ...data.$ }))])) }, today);
const only = (type, ...a) => run(...a).filter(x => x.type === type).map(x => x.urgency), d = n => addDays(TODAY, n);

test('calendar math', () => {
  assert.equal(addBusinessDays('2026-06-10', 3), '2026-06-15'); assert.equal(addBusinessDays('2026-06-12', 1), '2026-06-15'); assert.equal(businessDaysBetween('2026-06-12', '2026-06-15'), 1); assert.equal(businessDaysBetween('2026-06-15', '2026-06-12'), -1); assert.equal(businessDaysBetween('2026-06-13', '2026-06-14'), 0);
  assert.equal(daysBetween('2026-02-28', '2026-03-01'), 1); assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(dayOf('2026-06-11T05:59:00Z'), '2026-06-10'); assert.equal(dayOf('2026-06-11T06:01:00Z'), '2026-06-11');
});
test('visits: 7 days, 48 h, 24 h, change asked', () => {
  const at = (n, state = 'to_confirm') => only('confirm_visit', { appointment: [{ treatment: 'V', date: d(n), state }] });
  assert.deepEqual([8, 7, 3, 2, 1, 0, -1].map(n => at(n)[0]), [undefined, 'low', 'low', 'mid', 'high', 'high', undefined]); assert.deepEqual(at(1, 'confirmed'), []); assert.deepEqual(at(1, undefined), ['high']);
  assert.deepEqual(only('patient_declined', { appointment: [{ treatment: 'V', date: d(3), state: 'change_requested' }] }), ['high']);
  const id = n => run({ appointment: [{ treatment: 'V', date: '2026-06-17' }] }, {}, d(n))[0].id; assert.notEqual(id(0), id(5)); assert.notEqual(id(5), id(6)); assert.equal(id(0), id(1));
  assert.deepEqual(only('confirm_visit', { appointment: [{ treatment: 'V', date: d(1), $: { status: 'draft' } }] }), []);
});
test('session not registered', () => {
  const v = n => ({ treatment: 'V', date: d(n), state: 'confirmed' }); assert.deepEqual(only('session_missing', { appointment: [v(-1)] }), ['mid']); assert.deepEqual(only('session_missing', { appointment: [v(-1)], session: [{ date: d(-1) }] }), []);
  assert.deepEqual(only('session_missing', { appointment: [v(-15), v(0), { ...v(-1), state: 'cancelled' }] }), []);
});
test('plan not presented after 3 business days', () => {
  const at = since => only('plan_overdue', {}, { state: 'plan_in_progress', state_since: since }); assert.deepEqual(at('2026-06-05'), []); assert.deepEqual(at('2026-06-04'), ['high']); assert.deepEqual(only('plan_overdue', {}, { state: 'active', state_since: '2026-01-01' }), []); assert.deepEqual(only('plan_overdue', {}, { state: 'plan_in_progress', state_since: '2026-01-01', paused: true }), []);
});
test('plan ending, phase start, milestone and delay', () => {
  const plan = extra => ({ plan: [{ key: 'Plan 1', state: 'active', ...extra }] });
  assert.deepEqual([8, 7, 0, -1].map(n => only('plan_ending', plan({ end: d(n) })).length), [0, 1, 1, 0]); assert.deepEqual([4, 3, 0, -1].map(n => only('phase_start', plan({ phases: [{ name: 'F', start: d(n) }] })).length), [0, 1, 1, 0]);
  const half = (done, start = d(-50), end = d(50)) => ({ ...plan({ start, end }), treatment: [{ name: 'T', sessions: 20, done }] });
  assert.deepEqual([10, 9, 8].map(n => only('plan_delayed', half(n)).length), [0, 1, 1]); assert.match(run(half(5)).find(a => a.type === 'plan_delayed').text.en, /25 days/); assert.deepEqual(only('plan_delayed', half(0, d(-4), d(96))), []); assert.deepEqual(only('plan_delayed', half(0, d(-5), d(95))), ['mid']);
  assert.deepEqual([4, 5, 10, 20].map(n => run(half(n)).find(a => a.type === 'milestone')?.id), [undefined, 'milestone.plan0.25.', 'milestone.plan0.50.', 'milestone.plan0.100.']);
});
test('peptides, studies, payments and check-ins', () => {
  assert.deepEqual([15, 14, 8, 7, 0, -1].map(n => only('peptide_delivery', { peptide: [{ name: 'P', next_delivery: d(n) }] })[0]), [undefined, 'low', 'low', 'mid', 'mid', 'high']);
  assert.deepEqual([14, 15, 28, 29].map(n => only('study_late', { study: [{ name: 'S', state: 'waiting', date: d(-n) }] })[0]), [undefined, 'mid', 'mid', 'high']); assert.deepEqual(only('study_late', { study: [{ name: 'S', state: 'received', date: d(-90) }, { name: 'S', state: 'waiting' }] }), []);
  assert.deepEqual([8, 7, 0, -1].map(n => only('payment_due', { payment: [{ due: d(n), state: 'scheduled' }] })[0]), [undefined, 'mid', 'mid', 'high']); assert.deepEqual(only('payment_due', { payment: [{ due: d(-9), state: 'paid' }] }), []);
  assert.deepEqual([7, 8].map(n => only('checkin_pending', {}, { state_since: d(-n) }).length), [0, 1]); assert.deepEqual(only('checkin_pending', { checkin: [{ text: 'x' }] }, { state_since: d(-90) }), []);
});
test('each role gets its own alerts, and done hides only that one', async () => {
  const c = await clinic(); c.user('doc', 'physician'); c.user('fin', 'admin_finance'); c.user('nut', 'nutritionist'); c.user('mkt', 'marketing'); const p = c.patient('Invented One', { assigned: [c.users.nut.id] });
  c.record(p, 'appointment', { date: d(1), state: 'to_confirm' }); c.record(p, 'payment', { due: d(2), state: 'due' }); c.record(p, 'peptide', { next_delivery: d(3) });
  const [dr, fin, nut, mkt] = await Promise.all(['doc', 'fin', 'nut', 'mkt'].map(c.as)), types = r => r.body.alerts.map(a => a.type).sort();
  assert.deepEqual(types(await dr('GET', '/alerts')), ['confirm_visit', 'payment_due', 'peptide_delivery']); assert.deepEqual(types(await fin('GET', '/today')), ['payment_due', 'peptide_delivery']); assert.deepEqual(types(await nut('GET', '/alerts')), ['confirm_visit']);
  const all = (await dr('GET', '/alerts')).body.alerts, visit = all.find(a => a.type === 'confirm_visit'); assert.deepEqual(Object.keys(visit), ['id', 'type', 'urgency', 'patient_id', 'patient', 'text', 'due']); assert.equal(all[0].urgency, 'high');
  assert.equal((await fin('POST', `/alerts/${visit.id}/done`)).status, 404); assert.equal((await mkt('POST', `/alerts/${visit.id}/done`)).status, 403); assert.equal((await dr('POST', `/alerts/${visit.id}/done`)).status, 200); assert.deepEqual(types(await dr('GET', '/alerts')), ['payment_due', 'peptide_delivery']); assert.equal((await dr('POST', '/alerts/nothing/done')).status, 404);
  assert.equal((await dr('GET', '/patients')).body.patients[0].alerts, 2);
});
test('studio counts business days to present the plan', async () => {
  const c = await clinic(); c.user('doc', 'physician'); const { createPatient } = await import('../server/db.mjs');
  for (const since of ['2026-06-09', '2026-06-02']) createPatient(c.db, { name: 'Since ' + since, state: 'plan_in_progress' }, { since }); c.patient('Active');
  assert.deepEqual((await (await c.as('doc'))('GET', '/studio')).body.patients.map(p => [p.due, p.days_left]), [['2026-06-05', -3], ['2026-06-12', 2]]);
});
