/* Alerts are computed from the records each time. The id says what and when, so marking one as done hides only that one:
   a visit confirmed as "seen" 7 days before comes back at 48 and 24 hours if it is still not confirmed.
   Only published records count (studies and check-ins are internal work, so any status counts). */
import { can } from './permissions.mjs';
import { addDays, businessDaysBetween, dayOf, daysBetween, loc } from './util.mjs';
import { currentPlan, planDue, sessionsOf } from './views.mjs';

/* Type -> record kind that a role must read to receive it. */
export const ALERT_KIND = { confirm_visit: 'appointment', patient_declined: 'appointment', session_missing: 'session', plan_overdue: 'plan', plan_ending: 'plan', plan_delayed: 'plan', phase_start: 'plan', milestone: 'treatment', peptide_delivery: 'peptide', study_late: 'study', payment_due: 'payment', checkin_pending: 'checkin' };
const LATE_STUDY = 14, DELAY = 5, RANK = { high: 0, mid: 1, low: 2 };

export function computeAlerts(x, today) {
  const { patient: p, of } = x, out = [], pub = k => of[k].filter(r => r.status === 'published');
  const add = (type, key, urgency, due, en, es) => out.push({ id: [type, key, due].join('.'), type, urgency, patient_id: p.id, patient: p.name, text: { en, es }, due });
  const days = n => [n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`, n === 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} días`];

  for (const { id, data: a } of pub('appointment')) {
    const n = daysBetween(today, a.date), state = a.state || 'to_confirm', [en, es] = days(n);
    if (state === 'to_confirm' && n >= 0 && n <= 7) add('confirm_visit', `${id}.${n <= 1 ? '24h' : n === 2 ? '48h' : '7d'}`, n <= 1 ? 'high' : n === 2 ? 'mid' : 'low', a.date, `Confirm visit ${en}: ${loc(a.treatment)}`, `Confirmar cita ${es}: ${loc(a.treatment, 'es')}`);
    if (state === 'change_requested') add('patient_declined', id, 'high', a.date, `Cannot come and asks for another day: ${loc(a.treatment)}`, `No puede asistir y pide otro día: ${loc(a.treatment, 'es')}`);
    if (['to_confirm', 'confirmed', 'done'].includes(state) && n < 0 && n >= -14 && !of.session.some(s => s.data.date === a.date)) add('session_missing', id, 'mid', a.date, `Session not registered: ${loc(a.treatment)}`, `Sesión sin registrar: ${loc(a.treatment, 'es')}`);
  }
  for (const { id, data: s } of of.study) {
    const n = s.date && ['requested', 'waiting'].includes(s.state) ? daysBetween(s.date, today) : 0;
    if (n > LATE_STUDY) add('study_late', id, n > 2 * LATE_STUDY ? 'high' : 'mid', addDays(s.date, LATE_STUDY), `Study without results for ${n} days: ${loc(s.name)}`, `Estudio sin resultados desde hace ${n} días: ${loc(s.name, 'es')}`);
  }
  for (const { id, data: y } of pub('payment')) {
    const n = y.due ? daysBetween(today, y.due) : null; if (y.state === 'paid' || n === null || n > 7) continue;
    add('payment_due', id + (n < 0 ? '.late' : ''), n < 0 ? 'high' : 'mid', y.due, n < 0 ? 'Payment overdue' : `Payment due ${days(n)[0]}`, n < 0 ? 'Pago vencido' : `Pago por vencer ${days(n)[1]}`);
  }
  if (p.state === 'plan_in_progress' && !p.paused) {
    const due = planDue(p), late = businessDaysBetween(due, today);
    if (late > 0) add('plan_overdue', p.id, 'high', due, `Plan not presented: ${late} business ${late === 1 ? 'day' : 'days'} late`, `Plan sin presentar: ${late} ${late === 1 ? 'día hábil' : 'días hábiles'} de atraso`);
  }
  if (p.paused || !['active', 'closing', 'renewing'].includes(p.state)) return out;

  for (const { id, data: y } of pub('peptide')) {
    const n = y.next_delivery && !(y.end && y.end < today) ? daysBetween(today, y.next_delivery) : null; if (n === null || n > 14) continue;
    add('peptide_delivery', `${id}.${n < 0 ? 'late' : n <= 7 ? '7d' : '14d'}`, n < 0 ? 'high' : n <= 7 ? 'mid' : 'low', y.next_delivery, n < 0 ? `Peptide delivery is late: ${loc(y.name)}` : `Peptide delivery ${days(n)[0]}: ${loc(y.name)}`, n < 0 ? `Entrega de péptido atrasada: ${loc(y.name, 'es')}` : `Entrega de péptido ${days(n)[1]}: ${loc(y.name, 'es')}`);
  }
  const plan = currentPlan(pub('plan'));
  if (plan && ['active', 'closing'].includes(plan.data.state)) {
    const d = plan.data, left = d.end ? daysBetween(today, d.end) : null, { done, total, known } = sessionsOf({ plan: [plan], treatment: pub('treatment') });
    if (left !== null && left >= 0 && left <= 7) add('plan_ending', plan.id, 'mid', d.end, `${d.key} ends ${days(left)[0]}`, `${d.key} termina ${days(left)[1]}`);
    for (const f of d.phases || []) if (f.start && daysBetween(today, f.start) >= 0 && daysBetween(today, f.start) <= 3) { const [en, es] = days(daysBetween(today, f.start)); add('phase_start', plan.id, 'low', f.start, `Phase starts ${en}: ${loc(f.name)}`, `Empieza fase ${es}: ${loc(f.name, 'es')}`); }
    if (total && known) {
      const reached = [100, 75, 50, 25].find(m => (done / total) * 100 >= m);
      if (reached) add('milestone', `${plan.id}.${reached}`, 'low', null, `Reached ${reached}% of the sessions`, `Llegó al ${reached}% de las sesiones`);
      if (d.start && d.end && d.end > d.start && today > d.start && today <= d.end) {
        const span = daysBetween(d.start, d.end), behind = Math.floor(daysBetween(d.start, today) - (done / total) * span);
        if (behind >= DELAY) add('plan_delayed', `${plan.id}.${today.slice(0, 7)}`, 'mid', null, `Sessions are about ${behind} days behind the plan`, `Las sesiones van unos ${behind} días atrás del plan`);
      }
    }
  }
  const last = of.checkin.reduce((d, r) => (r.created_at > d ? r.created_at : d), ''), since = last ? dayOf(last) : p.state_since;
  if (daysBetween(since, today) > 7) add('checkin_pending', p.id, 'low', addDays(since, 7), 'Weekly check-in pending', 'Seguimiento semanal pendiente');
  return out;
}

export const ALERT_KINDS = [...new Set(Object.values(ALERT_KIND))];
export function alertsFor({ db, user, today }, snap) {
  const done = new Set(db.prepare('SELECT id FROM alerts_done').all().map(r => r.id));
  return snap.flatMap(x => computeAlerts(x, today)).filter(a => can(user.role, ALERT_KIND[a.type]) && !done.has(a.id)).sort((a, b) => RANK[a.urgency] - RANK[b.urgency] || (a.due || '9').localeCompare(b.due || '9') || a.patient.localeCompare(b.patient));
}
