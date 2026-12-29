/* What each screen receives. Nothing here is stored: it is computed from patients and records on every request.
   Rows of the lists are records with the patient's name: {...fields, id, patient_id, patient, kind, status, version, updated_at, data}.
     myView      {patient, records:{kind:[]}, visible_sections[], today}
     patientList {patients:[...], team:[{id,name,role}] for roles that edit patients}
     fullPatient {patient, records:{kind:[]}, access, can}
     today       {today, counts:{}, alerts[], appointments[], tasks:[{id,type,text{en,es},patient_id,patient,due}]}
     board       {columns:[{state, patients:[as in the list]}]}
     schedule    {from, to, appointments[]}
     lab         {studies[], flagged[]}          flagged also brings patients' own review flags, {patient_id, patient, text}
     peptides    {peptides[]}    rewards {rewards[], totals:{total, delivered, pending, by_level{}}}
     reports     {month, figures:{...}, patients[] (never for marketing)}
     studio      {patients:[{id,name,state,since,due,days_left,diagnosis,studies:{received,total},has_draft}]} */
import { getPatient, allPatients, recordsOf, recordsOfKinds } from './db.mjs';
import { CAN, attends, can, isHidden, patientScope, reaches, visibleData } from './permissions.mjs';
import { STATES } from './schema.mjs';
import { addBusinessDays, businessDaysBetween, daysBetween, fold, loc } from './util.mjs';
import { alertsFor } from './alerts.mjs';

/* Patient side. view-as calls this same function, so both answers are always equal. */
const own = r => ({ id: r.id, kind: r.kind, status: r.status, version: r.version, data: visibleData('patient', r.kind, r.data), created_at: r.created_at, updated_at: r.updated_at, published_at: r.published_at });
export function myView(db, patientId, today) {
  const p = getPatient(db, patientId), scope = patientScope(p), records = {};
  for (const r of recordsOf(db, p.id)) if (r.status === 'published' && scope.kinds.includes(r.kind)) (records[r.kind] ||= []).push(own(r));
  const { id, name, preferred, state, doctor, guide, email, phone, birth } = p;
  return { patient: { id, name, preferred, state, doctor, guide, email, phone, birth }, records, visible_sections: scope.sections, today };
}

/* Team side: only patients that this person reaches, only kinds that the role reads, without hidden fields. */
export const teamRecord = (role, r) => ({ ...r, data: visibleData(role, r.kind, r.data) });
export function snapshot({ db, user }, kinds) {
  const people = new Map(allPatients(db).filter(p => reaches(user, p)).map(p => [p.id, { patient: p, of: Object.fromEntries(kinds.map(k => [k, []])) }]));
  const readable = kinds.filter(k => can(user.role, k));
  if (readable.length) for (const r of recordsOfKinds(db, readable)) people.get(r.patient_id)?.of[r.kind].push(teamRecord(user.role, r));
  return [...people.values()].sort((a, b) => a.patient.name.localeCompare(b.patient.name));
}
const row = (r, patient) => ({ ...r.data, id: r.id, patient_id: r.patient_id, patient: patient.name, kind: r.kind, status: r.status, version: r.version, updated_at: r.updated_at, data: r.data });
const rows = (snap, kind, keep = () => true) => snap.flatMap(x => x.of[kind].filter(r => keep(r.data, r)).map(r => row(r, x.patient)));
const byDate = (a, b) => ((a.date || '') + (a.time || '')).localeCompare((b.date || '') + (b.time || ''));
const open = a => !['done', 'cancelled'].includes(a.state || 'to_confirm');

const PLAN_ORDER = ['active', 'closing', 'paused', 'proposed', 'finished', 'cancelled'];
const planRank = r => (PLAN_ORDER.indexOf(r.data.state) + 9) % 9;
export const currentPlan = plans => [...plans].sort((a, b) => planRank(a) - planRank(b) || (b.data.start || '').localeCompare(a.data.start || ''))[0];
/* Sessions done over sessions of the current plan; without treatments, the progress that the clinic reported ("45%", 45 or 0.45). */
export function sessionsOf(of) {
  const plan = currentPlan(of.plan)?.data, list = of.treatment.map(r => r.data).filter(d => !plan || !d.plan || d.plan === plan.key);
  const total = list.reduce((n, d) => n + (d.sessions || 0), 0), done = list.reduce((n, d) => n + Math.min(d.done || 0, d.sessions || 0), 0);
  return { done, total, known: list.some(d => typeof d.done === 'number') };
}
export function progressOf(of) {
  const { done, total, known } = sessionsOf(of); if (total && known) return done / total;
  const told = currentPlan(of.plan)?.data.progress_reported, n = typeof told === 'number' ? told : /^\s*\d+([.,]\d+)?\s*%?\s*$/.test(told || '') ? parseFloat(told.replace(',', '.')) : NaN;
  return Number.isNaN(n) || n > 100 ? null : n > 1 || /%/.test(String(told)) ? n / 100 : n;
}

const LIST_KINDS = ['plan', 'treatment', 'appointment', 'study', 'session', 'peptide', 'payment', 'checkin'];
function accounts(db) { return new Map(db.prepare("SELECT patient_id, user, active, must_change, last_login FROM users WHERE role='patient'").all().map(u => [u.patient_id, u])); }
function listRows(ctx, snap) {
  const { db, user, today } = ctx, access = accounts(db), alerts = Map.groupBy(alertsFor(ctx, snap), a => a.patient_id);
  return snap.map(x => {
    const { patient: p, of } = x, plan = currentPlan(of.plan)?.data, next = of.appointment.map(r => r.data).filter(a => open(a) && a.date >= today).sort(byDate)[0], u = access.get(p.id);
    return { id: p.id, name: p.name, state: p.state, paused: !!p.paused, doctor: p.doctor || null, guide: p.guide || null,
      plan: plan ? { key: plan.key, start: plan.start, end: plan.end, state: plan.state, ends_label: plan.ends_label } : null, progress: can(user.role, 'treatment') ? progressOf(of) : null,
      next: next ? { treatment: next.treatment, date: next.date, time: next.time, state: next.state || 'to_confirm' } : null,
      alerts: alerts.get(p.id)?.length || 0, studies: of.study.length, flags: (isHidden(user.role, 'patient', 'review_flags') ? 0 : p.review_flags?.length || 0) + of.study.filter(r => r.data.review_flag).length, has_access: !!u?.active, last_login: u?.last_login || null };
  });
}
export function patientList(ctx, { q = '', state = '' }) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const snap = snapshot(ctx, LIST_KINDS).filter(({ patient: p }) => (!state || p.state === state) && words.every(w => fold([p.name, p.preferred, ...['email', 'phone'].filter(k => !isHidden(ctx.user.role, 'patient', k)).map(k => p[k]), p.doctor, p.guide, ...(p.tags || [])].join(' ')).includes(w)));
  const team = can(ctx.user.role, 'patient', 'W') ? ctx.db.prepare("SELECT id, name, role FROM users WHERE role<>'patient' AND active=1 ORDER BY name").all() : undefined;
  return { patients: listRows(ctx, snap), team };
}
export function fullPatient({ db, user }, patient) {
  const records = Object.fromEntries(Object.keys(CAN[user.role]).filter(k => k !== 'patient').map(k => [k, []]));
  for (const r of recordsOf(db, patient.id)) records[r.kind]?.push(teamRecord(user.role, r));
  const u = accounts(db).get(patient.id);
  return { patient: visibleData(user.role, 'patient', patient), records, access: u ? { user: u.user, active: !!u.active, must_change: !!u.must_change, last_login: u.last_login } : null, can: CAN[user.role] };
}
export const board = ctx => { const all = listRows(ctx, snapshot(ctx, LIST_KINDS)); return { columns: STATES.map(state => ({ state, patients: all.filter(p => p.state === state) })) }; };
export const schedule = (ctx, from, to) => ({ from, to, appointments: rows(snapshot(ctx, ['appointment']), 'appointment', d => d.date >= from && d.date <= to).sort(byDate) });
export function lab(ctx) {
  const snap = snapshot(ctx, ['study']), studies = rows(snap, 'study').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return { studies, flagged: [...studies.filter(s => s.review_flag).map(s => ({ ...s, text: s.review_flag })), ...snap.flatMap(({ patient: p }) => (p.review_flags || []).map(text => ({ patient_id: p.id, patient: p.name, text })))] };
}
export const peptides = ctx => ({ peptides: rows(snapshot(ctx, ['peptide']), 'peptide').sort((a, b) => (a.next_delivery || '9').localeCompare(b.next_delivery || '9')) });

/* Marketing does not read reward records, so it gets the totals only. */
const levels = list => { const by_level = {}; for (const r of list) if (r.data.level) by_level[r.data.level] = (by_level[r.data.level] || 0) + 1; const delivered = list.filter(r => r.data.delivered).length; return { total: list.length, delivered, pending: list.length - delivered, by_level }; };
export const rewards = ctx => ({ rewards: rows(snapshot(ctx, ['reward']), 'reward'), totals: levels(recordsOfKinds(ctx.db, ['reward'])) });
export function reports(ctx) {
  const { db, user, today } = ctx, month = today.slice(0, 7), people = allPatients(db), of = k => recordsOfKinds(db, [k]), active = people.filter(p => ['active', 'closing', 'renewing'].includes(p.state));
  const by_state = Object.fromEntries(STATES.map(s => [s, people.filter(p => p.state === s).length]));
  const treatments = of('treatment').map(r => r.data), visits = of('appointment').map(r => r.data).filter(a => a.date.startsWith(month));
  const figures = { patients: people.length, active: active.length, paused: people.filter(p => p.paused).length, with_access: [...accounts(db).values()].filter(u => u.active).length, by_state,
    sessions_done: treatments.reduce((n, d) => n + (d.done || 0), 0), sessions_total: treatments.reduce((n, d) => n + (d.sessions || 0), 0), sessions_month: of('session').filter(r => r.status === 'published' && (r.data.date || '').startsWith(month)).length,
    visits_month: visits.length, visits_done_month: visits.filter(a => a.state === 'done').length, visits_cancelled_month: visits.filter(a => a.state === 'cancelled').length, rewards: levels(of('reward')) };
  if (can(user.role, 'payment')) {
    const pay = of('payment').filter(r => r.status === 'published').map(r => r.data), sum = keep => pay.filter(keep).reduce((n, d) => n + (d.amount_cents || 0), 0), late = d => d.state !== 'paid' && (d.state === 'overdue' || (d.due && d.due < today));
    figures.payments = { paid_month_cents: sum(d => d.state === 'paid' && (d.paid_on || '').startsWith(month)), overdue_cents: sum(late), upcoming_cents: sum(d => d.state !== 'paid' && !late(d)) };
  }
  if (!can(user.role, 'patient')) return { month, figures };
  return { month, figures, patients: listRows(ctx, snapshot(ctx, LIST_KINDS)).map(({ id, name, state, paused, plan, progress, last_login }) => ({ id, name, state, paused, plan, progress, last_login })) };
}

/* The clinic gives itself 3 business days to present a plan, counted from the day the patient entered "plan in progress". */
export const PLAN_DAYS = 3;
export const planDue = p => addBusinessDays(p.state_since, PLAN_DAYS);
export function studio(ctx) {
  const list = snapshot(ctx, ['study', 'diagnosis', 'plan']).filter(x => ['in_studies', 'plan_in_progress'].includes(x.patient.state)).map(({ patient: p, of }) => {
    const building = p.state === 'plan_in_progress', due = building ? planDue(p) : null, d = of.diagnosis.at(-1)?.data;
    return { id: p.id, name: p.name, state: p.state, doctor: p.doctor || null, since: p.state_since, due, days_left: due ? businessDaysBetween(ctx.today, due) : null, diagnosis: d ? { key: d.key, type: d.type, date: d.date } : null,
      studies: { received: of.study.filter(r => ['received', 'reviewed'].includes(r.data.state)).length, total: of.study.length }, has_draft: of.plan.some(r => r.status === 'draft') };
  });
  return { patients: list.sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.name.localeCompare(b.name)) };
}

export function todayView(ctx) {
  const { user, today } = ctx, reads = k => can(user.role, k), snap = snapshot(ctx, [...LIST_KINDS, 'message', 'reaction', 'diagnosis', 'finding', 'goal', 'indicator', 'supplement', 'nutrition']), alerts = alertsFor(ctx, snap);
  const appointments = rows(snap, 'appointment', a => a.date === today && a.state !== 'cancelled').sort(byDate), tasks = [], counts = { patients: snap.length, alerts: alerts.length, alerts_high: alerts.filter(a => a.urgency === 'high').length };
  const add = (id, type, x, en, es, due = null) => tasks.push({ id, type, text: { en, es }, patient_id: x.patient.id, patient: x.patient.name, due });
  for (const x of snap) {
    const p = x.patient, last = x.of.message.filter(r => r.status === 'published').at(-1);
    if (last?.data.from === 'patient') add('message.' + last.id, last.data.medical ? 'message_medical' : 'message', x, last.data.medical ? 'Medical question waiting for an answer' : 'Message waiting for an answer', last.data.medical ? 'Pregunta médica por contestar' : 'Mensaje por contestar');
    for (const r of x.of.reaction) if (daysBetween(r.created_at, today) <= 7) add('reaction.' + r.id, 'reaction', x, `Reported a reaction${r.data.peptide ? ': ' + r.data.peptide : ''}`, `Reportó una reacción${r.data.peptide ? ': ' + r.data.peptide : ''}`);
    if (attends(user.role, 'study', 'W')) for (const r of x.of.study) if (r.data.state === 'received') add('study.' + r.id, 'study', x, `Study to review: ${loc(r.data.name)}`, `Estudio por revisar: ${loc(r.data.name, 'es')}`);
    if (attends(user.role, 'plan', 'W') && p.state === 'plan_in_progress') add('plan.' + p.id, 'plan', x, 'Plan to build', 'Plan por armar', planDue(p));
    const drafts = Object.entries(x.of).filter(([k]) => attends(user.role, k, 'P')).reduce((n, [, l]) => n + l.filter(r => r.status === 'draft').length, 0);
    if (drafts) add('drafts.' + p.id, 'drafts', x, drafts === 1 ? '1 draft to publish' : `${drafts} drafts to publish`, drafts === 1 ? '1 borrador por publicar' : `${drafts} borradores por publicar`);
  }
  const of = t => tasks.filter(x => x.type.startsWith(t)).length;
  if (reads('plan')) counts.active = snap.filter(x => ['active', 'closing', 'renewing'].includes(x.patient.state)).length;
  if (reads('appointment')) { counts.visits_today = appointments.length; counts.to_confirm = rows(snap, 'appointment', a => a.date >= today && (a.state || 'to_confirm') === 'to_confirm').length; }
  if (reads('message')) counts.messages = of('message');
  if (reads('study')) counts.studies_waiting = rows(snap, 'study', s => ['requested', 'waiting'].includes(s.state)).length;
  if (reads('plan')) counts.plans_to_build = snap.filter(x => x.patient.state === 'plan_in_progress').length;
  if (reads('payment')) counts.payments_due = alerts.filter(a => a.type === 'payment_due').length;
  return { today, counts, alerts, appointments, tasks };
}
