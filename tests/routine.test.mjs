import test from 'node:test';
import assert from 'node:assert/strict';
import { dueOn, counted } from '../public/js/routine.js';

const d = '2026-12-29', plan = { state: 'active', start: '2026-10-01', end: '2027-02-01', phases: [{ start: '2026-10-01', end: '2026-11-30' }, { start: '2026-12-01', end: '2027-02-01' }] };
test('today only shows what is known to belong to today', () => {
  const yes = (x, p = plan) => assert.equal(dueOn(x, p, d), true, JSON.stringify(x)), no = (x, p = plan) => assert.equal(dueOn(x, p, d), false, JSON.stringify(x));
  yes({ name: 'Vitamin D', dose: '1 capsule' }); yes({ name: 'Zinc', dose: { es: 'Fase 2: 1 cápsula' } }); yes({ name: 'Zinc', dose: 'Fases 1 a 3: 1' }); yes({ name: 'A', dose: 'Del día 46 al 59', start: '2026-12-20', end: '2027-01-02' });
  no({ name: 'Zinc', dose: 'Fase 1: 1 cápsula' }); no({ name: 'A', dose: '1 cápsula cada 12 horas · Del día 46 al 59' }); no({ name: 'A', dose: 'Semana 3' });
  no({ name: 'Vitamin D' }, { state: 'active' }); no({ name: 'Vitamin D' }, null); yes({ name: 'Vitamin D', start: '2026-12-01' }, { state: 'active' });
  no({ name: 'Vitamin D' }, { ...plan, state: 'paused' }); no({ name: 'Vitamin D' }, { ...plan, state: 'finished' }); no({ name: 'Zinc', dose: 'Fase 2' }, { ...plan, phases: [{}, {}] });
  no({ name: 'Run', days: ['mon'] }); yes({ name: 'Run', days: ['tue'] });
});
test('sessions nobody recorded are not zero', () => { assert.equal(counted([{ sessions: 3 }]), false); assert.equal(counted([{ sessions: 3, done: 0 }]), true); });
