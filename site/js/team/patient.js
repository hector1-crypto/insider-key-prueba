/* Patients list and the patient file with its tabs. */
import { h, t, tx, api, fmtDate, money, today, bar, status, wave } from '../core.js';
import { KINDS, OPT, PATIENT_FIELDS, opt } from './schema.js';
import { app, can, load, run, say, sure, small, chip, dot, state, empty, head, pageHead, avatar, patientState, patientLink, visibility, flagBox, ring, spark, progress, pills, showPassword, short, stamp, plural, go, errText, tile, dots } from './ui.js';
import { editRecord, editable, formSheet, create, changes, unwrap, publish, originalLink, fileLink, resolveConflict } from './forms.js';
import { patientView } from './preview.js';

export const live = (file, kind) => (file.records[kind] || []).filter(r => r.status !== 'archived');
export const byDate = (a, b) => (a.data.date || '9999').localeCompare(b.data.date || '9999') || (a.data.time || '').localeCompare(b.data.time || '');
const sum = (a, f) => a.reduce((n, x) => n + (Number(f(x)) || 0), 0);
export const currentPlan = file => { const all = live(file, 'plan'), rank = ['active', 'closing', 'paused', 'proposed']; return all.sort((a, b) => (rank.indexOf(a.data.state) + 9) % 9 - (rank.indexOf(b.data.state) + 9) % 9 || (b.data.start || '').localeCompare(a.data.start || ''))[0]; };
export const getFile = async id => { const f = await api('GET', '/patients/' + encodeURIComponent(id)); f.records ||= {}; for (const [k, l] of Object.entries(f.records)) for (const r of l) { r.kind ||= k; r.patient_id ||= f.patient.id; r.data ||= {}; } return f; };
const canAccess = () => ['insider_guide', 'clinical_assistant', 'management'].includes(app.me.role);
const canViewAs = () => ['physician', 'insider_guide', 'management'].includes(app.me.role);

/* ---------- list ---------- */
export async function patientsPage(main) {
  const q = h('input', { type: 'search', placeholder: t('Search by name', 'Buscar por nombre'), 'aria-label': t('Search by name', 'Buscar por nombre') });
  const st = h('select', { 'aria-label': t('State', 'Estado') }, h('option', { value: '' }, t('All states', 'Todos los estados')), Object.keys(OPT.patstate).map(k => h('option', { value: k }, opt('patstate', k))));
  const flagged = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => { flagged.setAttribute('aria-pressed', String(flagged.getAttribute('aria-pressed') !== 'true')); draw(); } }, t('Needs review', 'Requiere revisión'));
  const total = h('p', { class: 'muted', role: 'status' }), box = h('div', { class: 'stack' });
  let all = [];
  const draw = () => {
    const list = flagged.getAttribute('aria-pressed') === 'true' ? all.filter(p => p.flags > 0) : all;
    total.textContent = plural(list.length, ['patient', 'paciente'], ['patients', 'pacientes']);
    box.replaceChildren(list.length ? h('div', { class: 'table card patients' }, h('div', { class: 'tr th', 'aria-hidden': 'true' }, [t('Patient', 'Paciente'), t('Longevity Journey', 'Longevity Journey'), t('Sessions', 'Sesiones'), t('Next visit', 'Próxima cita'), t('To attend', 'Por atender')].map(x => h('span', { class: 'label' }, x))), list.map(patientRow)) : empty(q.value || st.value || flagged.getAttribute('aria-pressed') === 'true' ? t('No patient matches this search.', 'Ningún paciente coincide con la búsqueda.') : t('There are no patients yet.', 'Aún no hay pacientes.')));
  };
  const ask = () => load(box, () => api('GET', `/patients?q=${encodeURIComponent(q.value.trim())}&state=${encodeURIComponent(st.value)}`), d => { all = d.patients || []; draw(); });
  let wait; q.oninput = () => { clearTimeout(wait); wait = setTimeout(ask, 250); }; st.onchange = ask;
  main.append(pageHead(t('people', 'personas'), t('Patients', 'Pacientes'), can('patient', 'W') ? h('button', { type: 'button', class: 'btn', onclick: newPatient }, t('New patient', 'Nuevo paciente')) : null), h('div', { class: 'filters' }, h('div', { class: 'field' }, q), h('div', { class: 'field' }, st), flagged, total), box);
  await ask();
}
function patientRow(p) {
  const plan = p.plan, marks = [p.alerts ? chip(plural(p.alerts, ['alert', 'aviso'], ['alerts', 'avisos'])) : null, p.studies ? chip(plural(p.studies, ['study', 'estudio'], ['studies', 'estudios'])) : null, p.flags ? chip(plural(p.flags, ['to review', 'por revisar'], ['to review', 'por revisar']), 'warn') : null].filter(Boolean);
  return h('a', { class: 'tr', href: patientLink(p.id) },
    h('span', { class: 'row' }, avatar(p.name), h('span', { class: 'who' }, h('strong', {}, p.name), patientState(p))),
    h('span', {}, plan ? [h('span', {}, plan.key || t('Plan', 'Plan')), h('span', { class: 'muted block' }, plan.end ? t('until ', 'hasta ') + short(plan.end) : tx(plan.ends_label) || t('end pending', 'término pendiente'))] : h('span', { class: 'muted' }, t('No plan yet', 'Aún sin plan'))),
    h('span', {}, progress(p.progress)),
    h('span', {}, p.next ? [h('span', {}, tx(p.next.treatment)), h('span', { class: 'muted block' }, [short(p.next.date), p.next.time].filter(Boolean).join(' · '))] : h('span', { class: 'muted' }, t('Nothing scheduled', 'Nada agendado'))),
    h('span', { class: 'chips tight' }, marks.length ? marks : h('span', { class: 'muted' }, t('Nothing pending', 'Nada pendiente'))));
}
function newPatient() {
  formSheet(t('New patient', 'Nuevo paciente'), PATIENT_FIELDS.filter(f => !['paused', 'paused_reason', 'review_flags'].includes(f[0])), { state: 'in_diagnosis' }, {
    buttons: ({ f, act, done }) => [h('button', { type: 'button', class: 'btn', onclick: act(async () => { if (!f.valid()) return; const r = await api('POST', '/patients', f.get()); done(); say(t('Patient created', 'Paciente creado')); go(patientLink((r.patient || r).id)); }) }, t('Create patient', 'Crear paciente'))],
  });
}
export function editPatient(file, after) {
  const fields = PATIENT_FIELDS.filter(f => app.me.role !== 'admin_finance' || !['state_note', 'review_flags'].includes(f[0])), names = fields.map(f => f[0]), pick = p => Object.fromEntries(names.filter(n => p[n] !== undefined && p[n] !== null && !(n === 'paused' && !p[n])).map(n => [n, p[n]]));
  const start = pick(file.patient);
  formSheet(t('Patient profile', 'Perfil del paciente'), fields, start, {
    buttons: ({ f, act, done }) => [h('button', { type: 'button', class: 'btn', onclick: act(async () => {
      if (!f.valid()) return; const now = f.get(), body = {};
      for (const n of names) if (JSON.stringify(now[n] ?? null) !== JSON.stringify(start[n] ?? null)) body[n] = now[n] ?? (Array.isArray(start[n]) ? [] : n === 'paused' ? false : null);
      if (Object.keys(body).length) {
        /* The profile has no version number: what others changed meanwhile is compared before writing. */
        const fresh = pick((await getFile(file.patient.id)).patient), clash = fields.filter(x => x[0] in body && JSON.stringify(fresh[x[0]] ?? null) !== JSON.stringify(start[x[0]] ?? null));
        if (clash.length) { const c = await resolveConflict(clash, now, fresh); if (!c) return; if (c === 'theirs') clash.forEach(x => delete body[x[0]]); }
        if (Object.keys(body).length) await api('PATCH', '/patients/' + encodeURIComponent(file.patient.id), body);
      }
      done(); say(t('Saved', 'Guardado')); after();
    }) }, t('Save changes', 'Guardar cambios'))],
  });
}

/* ---------- file ---------- */
const TABS = [
  ['overview', ['Overview', 'Resumen'], null], ['diagnostics', ['Diagnostics', 'Diagnóstico'], ['diagnosis', 'finding', 'goal', 'indicator', 'history']], ['plan', ['Plan', 'Plan'], ['plan', 'treatment', 'supplement']], ['nutrition', ['Nutrition', 'Nutrición'], ['nutrition']],
  ['visits', ['Visits', 'Citas'], ['appointment', 'session']], ['peptides', ['Peptides', 'Péptidos'], ['peptide']], ['payments', ['Payments', 'Pagos'], ['payment']], ['followup', ['Follow-up', 'Seguimiento'], ['message', 'checkin', 'note', 'reward']], ['documents', ['Documents', 'Documentos'], ['study']], ['view', ['Patient View', 'Vista del paciente'], 'view'],
];
export async function patientPage(main, id, tab) {
  await load(main, () => getFile(id), file => {
    const tabs = TABS.filter(([, , k]) => k === null || (k === 'view' ? canViewAs() : k.some(x => can(x, 'R')))), draws = { overview, diagnostics, plan: planTab, nutrition, visits, peptides, payments, followup, documents, view: patientView };
    let now = tabs.some(x => x[0] === tab) ? tab : 'overview';
    const p = file.patient, top = h('div', { class: 'stack' }), box = h('div', { class: 'tab', role: 'tabpanel' });
    const show = () => { box.replaceChildren(); const inner = h('div', { class: 'stack rise' }); box.append(inner); draws[now](inner, file); };
    file.reload = async () => { const y = scrollY; try { Object.assign(file, await getFile(id)); } catch (e) { return say(errText(e)); } hd(); show(); scrollTo(0, y); };
    file.open = k => { box.previousElementSibling.querySelector(`[data-k=${k}]`)?.click(); };
    const hd = () => top.replaceChildren(h('a', { class: 'back', href: '#/patients' }, '‹ ' + t('Patients', 'Pacientes')), h('header', { class: 'file-head' }, avatar(file.patient.name), h('div', { class: 'grow' }, h('h1', { tabindex: '-1' }, file.patient.name), h('div', { class: 'chips tight' }, patientState(file.patient), h('span', { class: 'muted' }, [file.patient.doctor, file.patient.guide && t('guide ', 'guía ') + file.patient.guide].filter(Boolean).join(' · ')))), can('patient', 'W') ? small(t('Edit profile', 'Editar perfil'), () => editPatient(file, file.reload)) : null));
    hd(); main.append(top, pills(tabs.map(([k, l]) => [k, t(...l), badge(file, k)]), now, k => { now = k; history.replaceState(null, '', patientLink(p.id, k)); show(); }, t('Patient file', 'Expediente')), box); show();
    main.querySelector('.pills [aria-selected=true]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  });
}
const badge = (f, k) => (k === 'documents' ? live(f, 'study').filter(r => r.data.review_flag).length : k === 'followup' ? live(f, 'message').filter(r => r.data.from === 'patient' && r.data.medical).length : 0);

/* A list of records with add, open and quick publish. */
export function section(file, kind, { row, title, defaults, sort, filter, note, blankText, extra, add = true } = {}) {
  if (!can(kind, 'R') && !can(kind, 'W')) return null;
  const k = KINDS[kind], list = live(file, kind).filter(filter || (() => true)); if (sort) list.sort(sort);
  const drafts = k.internal || k.patient ? 0 : list.filter(r => r.status === 'draft').length;
  return h('section', { class: 'card stack' }, head(title || t(...k.many), drafts ? chip(plural(drafts, ['draft', 'borrador'], ['drafts', 'borradores']), 'draft') : null, extra, add && can(kind, 'W') && !k.patient ? small('+ ' + t('Add', 'Agregar'), () => editRecord({ kind, defaults: typeof defaults === 'function' ? defaults() : defaults, ctx: file, after: file.reload })) : null), note,
    list.length ? h('ul', { class: 'list' }, list.map(r => item(r, row, file))) : h('p', { class: 'muted pad' }, blankText || t('Nothing here yet.', 'Aún no hay nada aquí.')));
}
const nameOf = r => { const k = KINDS[r.kind], v = k.title && r.data[k.title]; return r.kind === 'payment' ? t('Payment ', 'Pago ') + (v ?? '') : tx(v) || t(...k.one); };
function item(r, row, file) {
  const k = KINDS[r.kind], [main, sub, side, below] = (row || (() => []))(r), open = () => editRecord({ kind: r.kind, rec: r, ctx: file, after: file.reload });
  return h('li', {}, h('button', { type: 'button', class: 'item-main', onclick: open }, h('span', { class: 'grow' }, h('span', { class: 'item-title' }, main || nameOf(r)), sub ? h('span', { class: 'muted block' }, sub) : null), h('span', { class: 'item-side' }, side, k.patient ? null : visibility(r, k.internal))), below ? h('div', { class: 'item-below' }, below) : null,
    r.kind === 'plan' ? (r.status === 'draft' && can('plan', 'P') && !location.hash.startsWith('#/studio') ? h('a', { class: 'btn2 sm quick', href: '#/studio/' + encodeURIComponent(file.patient.id) }, t('Check and publish in the Studio', 'Revisar y publicar en el Studio')) : null) : r.status === 'draft' && !k.internal && !k.patient && can(r.kind, 'P') ? h('button', { type: 'button', class: 'btn2 sm quick', 'aria-label': t('Publish ', 'Publicar ') + nameOf(r), onclick: e => run(e.currentTarget, async () => { await publish(r); say(t('Published: the patient sees it now', 'Publicado: el paciente ya lo ve')); await file.reload(); }) }, t('Publish', 'Publicar')) : null);
}
const facts = list => h('dl', { class: 'facts' }, list.filter(Boolean).map(([k, v]) => [h('dt', {}, k), h('dd', {}, v || t('pending', 'pendiente'))]));

function overview(box, file) {
  const p = file.patient, plan = currentPlan(file), tr = live(file, 'treatment').filter(r => !plan || !r.data.plan || r.data.plan === plan.data.key), all = sum(tr, r => r.data.sessions), done = sum(tr, r => Math.min(r.data.done || 0, r.data.sessions || r.data.done || 0));
  const next = live(file, 'appointment').filter(r => r.data.date >= today() && !['done', 'cancelled'].includes(r.data.state)).sort(byDate)[0], flags = p.review_flags || [], sflags = live(file, 'study').filter(r => r.data.review_flag);
  if (flags.length || sflags.length) box.append(flagBox([...flags, ...sflags.map(r => `${tx(r.data.name)}: ${tx(r.data.review_flag)}`)], t('Check this before using the file', 'Revisa esto antes de usar el expediente')));
  if (p.paused) box.append(h('p', { class: 'notice' }, h('strong', {}, t('Paused. ', 'En pausa. ')), tx(p.paused_reason) || t('No reason written.', 'Sin motivo escrito.')));
  box.append(h('div', { class: 'cols' }, h('div', { class: 'stack' },
    can('plan', 'R') ? h('section', { class: 'card row wrap' }, ring(all ? done / all : 0, t('Sessions done', 'Sesiones realizadas')), h('div', { class: 'grow stack tight' }, h('p', { class: 'label' }, 'Longevity Journey'), plan ? [h('h2', {}, dots(plan.data.key, tx(plan.data.name))), h('p', { class: 'muted' }, all ? t(`${done} of ${all} sessions`, `${done} de ${all} sesiones`) : t('Sessions pending', 'Sesiones pendientes')), h('p', { class: 'muted' }, plan.data.start || plan.data.end ? `${fmtDate(plan.data.start)} – ${fmtDate(plan.data.end)}` : tx(plan.data.ends_label) || t('Dates pending', 'Fechas pendientes')), h('div', { class: 'chips tight' }, state('pstate', plan.data.state), visibility(plan))] : h('p', { class: 'muted' }, t('There is no plan yet.', 'Aún no hay plan.'))), small(t('Open plan', 'Ver plan'), () => file.open('plan'))) : null,
    can('appointment', 'R') ? h('section', { class: 'card row wrap' }, next ? [tile(next.data.date), h('div', { class: 'grow' }, h('p', { class: 'label' }, t('next visit', 'próxima cita')), h('h2', {}, tx(next.data.treatment)), h('p', { class: 'muted' }, dots(next.data.time, next.data.with))), state('astate', next.data.state)] : h('div', { class: 'grow' }, h('p', { class: 'label' }, t('next visit', 'próxima cita')), h('p', { class: 'muted' }, t('Nothing scheduled', 'Nada agendado'))), small(t('Open visits', 'Ver citas'), () => file.open('visits'))) : null,
    section(file, 'goal', { row: r => [tx(r.data.text), dots(tx(r.data.target), tx(r.data.remeasure))] }), section(file, 'note', { row: r => [tx(r.data.text), stamp(r.created_at)] })),
  h('div', { class: 'stack' }, h('section', { class: 'card stack' }, h('h2', {}, t('Profile', 'Perfil')), facts([[t('Prefers', 'Prefiere'), p.preferred], [t('Date of birth', 'Nacimiento'), p.birth && fmtDate(p.birth)], [t('Physician', 'Médico'), p.doctor], ['Insider Guide', p.guide], app.me.role === 'practitioner' || app.me.role === 'nutritionist' ? null : [t('Email', 'Correo'), p.email], app.me.role === 'practitioner' || app.me.role === 'nutritionist' ? null : [t('Phone', 'Teléfono'), p.phone], [t('State note', 'Nota del estado'), tx(p.state_note) || '—'], p.created_at ? [t('In the platform since', 'En la plataforma desde'), fmtDate(String(p.created_at))] : null]), p.tags?.length ? h('div', { class: 'chips tight' }, p.tags.map(x => chip(tx(x)))) : null), assignBox(file), accessBox(file))));
}

function assignBox(file) {
  const box = h('section', { class: 'card stack' }); if (!can('patient', 'W')) return null;
  (app.team ? Promise.resolve() : api('GET', '/patients?q=' + encodeURIComponent(file.patient.name)).then(r => { app.team = r.team || []; })).then(() => fill(box, file, app.team.filter(u => ['practitioner', 'nutritionist'].includes(u.role))), () => box.remove()); return box;
}
function fill(box, file, list) {
  const on = new Set(file.patient.assigned || []);
  box.append(h('h2', {}, t('Assigned specialists', 'Especialistas asignados')), h('p', { class: 'muted' }, list.length ? t('Only the ones marked can open this file.', 'Solo las personas marcadas pueden abrir este expediente.') : t('There are no practitioners or nutritionists in the team yet.', 'Aún no hay terapeutas ni nutriólogas en el equipo.')), h('div', { class: 'chips' }, list.map(u => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on.has(u.id)), onclick: e => run(e.currentTarget, async () => { const next = new Set(on); next.has(u.id) ? next.delete(u.id) : next.add(u.id); await api('PATCH', '/patients/' + encodeURIComponent(file.patient.id), { assigned: [...next] }); await file.reload(); }) }, `${u.name} · ${opt('role', u.role)}`))));
}
function accessBox(file) {
  const a = file.access, act = (action, title, text, yes) => async e => { const b = e.currentTarget; if (title && !(await sure(title, text, yes))) return; run(b, async () => { const r = await api('POST', `/patients/${encodeURIComponent(file.patient.id)}/access`, { action }); await file.reload(); if (r.temporary_password) showPassword(r.user, r.temporary_password); else say(t('Access disabled', 'Acceso desactivado')); }); };
  const reset = () => act('reset', t('Reset access?', '¿Restablecer el acceso?'), t('The current password stops working and a temporary one is created.', 'La contraseña actual deja de funcionar y se crea una temporal.'), t('Reset', 'Restablecer'));
  return h('section', { class: 'card stack' }, h('div', { class: 'between' }, h('h2', {}, t('Access to the app', 'Acceso a la aplicación')), dot(a ? (a.active ? t('Active', 'Activo') : t('Disabled', 'Desactivado')) : t('No access yet', 'Aún sin acceso'), a?.active ? 'optimal' : '')),
    a ? facts([[t('User', 'Usuario'), a.user], [t('Password', 'Contraseña'), a.must_change ? t('temporary, not changed yet', 'temporal, aún no la cambia') : t('chosen by the patient', 'elegida por el paciente')], [t('Last entry', 'Última entrada'), a.last_login ? stamp(a.last_login) : t('never', 'nunca')]]) : h('p', { class: 'muted' }, t('The patient cannot sign in yet.', 'El paciente todavía no puede entrar.')),
    canAccess() ? h('div', { class: 'chips' }, !a ? h('button', { type: 'button', class: 'btn', onclick: act('create') }, t('Create access', 'Crear acceso')) : [h('button', { type: 'button', class: 'btn2 sm', onclick: reset() }, a.active ? t('Reset password', 'Restablecer contraseña') : t('Enable with a new password', 'Activar con contraseña nueva')), a.active ? h('button', { type: 'button', class: 'btn2 sm', onclick: act('disable', t('Disable access?', '¿Desactivar el acceso?'), t('The patient leaves the app immediately. The file stays complete.', 'El paciente sale de la aplicación de inmediato. El expediente queda completo.'), t('Disable', 'Desactivar')) }, t('Disable', 'Desactivar')) : null]) : null);
}

export const findingRow = r => [tx(r.data.title), dots(tx(r.data.text), r.data.attends && t('Plan: ', 'Plan: ') + tx(r.data.attends)), r.data.color ? status(r.data.color) : null];
export function indicators(file) {
  if (!can('indicator', 'R')) return null;
  const list = live(file, 'indicator'), groups = Object.keys(OPT.istudy).filter(k => list.some(r => r.data.study === k)), wrap = h('div', { class: 'stack' }); let now = 'all';
  const n = k => list.filter(r => (r.data.status || null) === k).length;
  const draw = () => wrap.replaceChildren(section(file, 'indicator', { filter: r => now === 'all' || r.data.study === now, defaults: () => ({ date: today(), ...(now === 'all' ? {} : { study: now }) }), blankText: t('No indicators yet.', 'Aún no hay indicadores.'), row: indicatorRow }));
  draw();
  return h('div', { class: 'stack' }, list.length ? h('div', { class: 'tiles four' }, [['optimal', n('optimal')], ['improve', n('improve')], ['important', n('important')], ['priority', n('priority')], [null, n(null)]].map(([k, v]) => h('div', { class: 'card mini-card' }, status(k), h('span', { class: 'mid num' }, v)))) : null, groups.length > 1 ? pills([['all', t('All', 'Todos')], ...groups.map(k => [k, opt('istudy', k)])], 'all', k => { now = k; draw(); }, t('Filter by study', 'Filtrar por estudio')) : null, wrap);
}
export const indicatorRow = r => { const d = r.data, series = [...(d.series || [])].sort((a, b) => (a.date || a.key || '').localeCompare(b.date || b.key || '')); return [tx(d.name), dots(d.system && opt('system', d.system), (d.optimal || d.optimal_min !== undefined || d.optimal_max !== undefined) && t('optimal ', 'óptimo ') + (tx(d.optimal) || [d.optimal_min, d.optimal_max].filter(x => x !== undefined).join('–')), d.date && short(d.date)), [spark(series), h('span', { class: 'value num' }, d.value ?? '—', d.unit ? h('small', {}, ' ' + d.unit) : null), status(d.status)]]; };
function diagnostics(box, file) {
  const flags = file.patient.review_flags || []; if (flags.length) box.append(flagBox(flags));
  box.append(...[section(file, 'diagnosis', { row: r => [dots(r.data.key, opt('dtype', r.data.type)), dots(r.data.date && fmtDate(r.data.date), tx(r.data.conclusion))], defaults: () => ({ key: 'D' + (live(file, 'diagnosis').length + 1), date: today() }) }), section(file, 'finding', { row: findingRow }), indicators(file), section(file, 'goal', { row: r => [tx(r.data.text), dots(tx(r.data.target), tx(r.data.remeasure))] }), section(file, 'history', { row: r => [t(...KINDS.history.one), (r.data.sections || []).map(s => tx(s.title)).filter(Boolean).join(' · ')] })].filter(Boolean));
}
export function phaseTrack(d) {
  if (!d.phases?.length) return null; const now = today();
  return h('ol', { class: 'phases' }, d.phases.map((p, i) => { const on = p.start <= now && now <= (p.end || '9999'); return h('li', { class: on ? 'on' : '' }, h('span', { class: 'label' }, `${t('phase', 'fase')} ${i + 1}${on ? ' · ' + t('now', 'ahora') : ''}`), h('strong', {}, tx(p.name) || '—'), h('span', { class: 'muted' }, p.start ? `${short(p.start)} – ${p.end ? short(p.end) : ''}` : t('dates pending', 'fechas pendientes')), p.focus ? h('span', { class: 'muted' }, tx(p.focus)) : null); }));
}
export const planRow = r => [dots(r.data.key, tx(r.data.name)), dots(r.data.start && `${fmtDate(r.data.start)} – ${r.data.end ? fmtDate(r.data.end) : tx(r.data.ends_label) || t('end pending', 'término pendiente')}`, !r.data.start && tx(r.data.ends_label), r.data.months && plural(r.data.months, ['month', 'mes'], ['months', 'meses']), r.data.amount_cents && money(r.data.amount_cents), r.data.progress_reported && t('reported: ', 'reportado: ') + tx(r.data.progress_reported)), state('pstate', r.data.state), r.data.phases?.length || r.data.objectives?.length ? [r.data.objectives?.length ? h('p', { class: 'muted' }, r.data.objectives.map(tx).join(' · ')) : null, phaseTrack(r.data)] : null];
export const supplementRow = r => [tx(r.data.name), dots(opt('suptype', r.data.type), tx(r.data.dose), opt('time', r.data.time), tx(r.data.why))];
export function treatments(file, defaults) {
  if (!can('treatment', 'R')) return null;
  const list = live(file, 'treatment'), areas = Object.keys(OPT.area).filter(a => list.some(r => (r.data.area || 'other') === a));
  const summary = areas.length ? h('ol', { class: 'areas' }, areas.map((a, i) => { const l = list.filter(r => (r.data.area || 'other') === a), n = sum(l, r => r.data.sessions), d = sum(l, r => Math.min(r.data.done || 0, r.data.sessions ?? Infinity)); return h('li', {}, h('span', { class: 'label num' }, String(i + 1).padStart(2, '0')), h('span', { class: 'grow' }, opt('area', a)), h('span', { class: 'num' }, n ? `${d}/${n}` : '—'), bar(n ? d / n : 0)); })) : null;
  return section(file, 'treatment', { note: summary, defaults, sort: (a, b) => Object.keys(OPT.area).indexOf(a.data.area) - Object.keys(OPT.area).indexOf(b.data.area) || (a.data.month || 0) - (b.data.month || 0), row: r => [tx(r.data.name), dots(opt('area', r.data.area), r.data.plan, r.data.month && t('month ', 'mes ') + r.data.month, tx(r.data.with), r.data.unit_cents && money(r.data.unit_cents)), h('span', { class: 'num' }, `${r.data.done || 0}/${r.data.sessions ?? '—'}`)] });
}
function planTab(box, file) {
  const key = currentPlan(file)?.data.key;
  box.append(...[can('plan', 'W') ? h('div', { class: 'chips' }, h('a', { class: 'btn2 sm', href: '#/studio/' + encodeURIComponent(file.patient.id) }, t('Build in Longevity Journey Studio', 'Armar en Longevity Journey Studio'))) : null, section(file, 'plan', { title: 'Longevity Journey', row: planRow, defaults: () => ({ key: 'Plan ' + (live(file, 'plan').length + 1), state: 'proposed' }) }), treatments(file, () => ({ plan: key })), section(file, 'supplement', { row: supplementRow })].filter(Boolean));
}
export const nutritionRow = r => { const d = r.data; return [tx(d.goal) || t('Nutrition plan', 'Plan de nutrición'), dots(d.meals?.length && plural(d.meals.length, ['meal', 'comida'], ['meals', 'comidas']), tx(d.hydration), d.next_visit && t('next visit ', 'próxima cita ') + short(d.next_visit)), null, [d.meals?.length ? h('ul', { class: 'meals' }, d.meals.map(m => h('li', {}, h('span', { class: 'num muted' }, tx(m.time) || '--:--'), h('span', {}, h('strong', {}, tx(m.name)), h('span', { class: 'muted block' }, tx(m.text)))))) : null, d.avoid?.length ? h('p', {}, h('span', { class: 'label' }, t('avoid', 'evitar'), d.avoid_until ? t(' until ', ' hasta ') + short(d.avoid_until) : '', ': '), d.avoid.map(tx).join(', ')) : null, d.prefer?.length ? h('p', {}, h('span', { class: 'label' }, t('prefer: ', 'preferir: ')), d.prefer.map(tx).join(', ')) : null]]; };
function nutrition(box, file) { box.append(section(file, 'nutrition', { row: nutritionRow, blankText: t('No nutrition plan yet.', 'Aún no hay plan de nutrición.') })); }

export const appointmentRow = r => [tx(r.data.treatment), dots(fmtDate(r.data.date), r.data.time, r.data.minutes && r.data.minutes + ' min', r.data.with, r.data.change_note && t('asked: ', 'pidió: ') + tx(r.data.change_note)), state('astate', r.data.state)];
function visits(box, file) {
  const rows = r => { const x = appointmentRow(r); x[3] = visitActions(r, file, file.reload); return x; };
  const upcoming = r => !['done', 'cancelled'].includes(r.data.state) && (r.data.date || '9') >= today();
  box.append(...[section(file, 'appointment', { title: t('Upcoming visits', 'Próximas citas'), row: rows, sort: byDate, filter: r => upcoming(r), defaults: { state: 'to_confirm' } }), section(file, 'appointment', { title: t('Earlier visits', 'Citas anteriores'), row: rows, sort: (a, b) => byDate(b, a), filter: r => !upcoming(r), add: false, blankText: t('No earlier visits.', 'No hay citas anteriores.') }), section(file, 'session', { title: t('Sessions registered', 'Sesiones registradas'), sort: (a, b) => byDate(b, a), row: r => [tx(r.data.treatment) || tx(live(file, 'treatment').find(x => x.id === r.data.treatment_id)?.data.name), dots(fmtDate(r.data.date), r.data.by, tx(r.data.notes))], defaults: () => ({ date: today(), by: app.me.name }) })].filter(Boolean));
}
/* Confirm, move, cancel and register: used by the file and by the schedule. */
export function visitActions(r, file, after) {
  const open = !['done', 'cancelled'].includes(r.data.state), out = [], w = editable(r);
  const patch = async (btn, data, text) => run(btn, async () => { const x = unwrap(await api('PATCH', '/records/' + r.id, { version: r.version, data })); if (r.status === 'draft') await publish({ ...r, ...x }); wave(btn); say(text); await new Promise(z => setTimeout(z, 420)); await after(); });
  if (w && open && r.data.state !== 'confirmed') out.push(small(t('Confirm', 'Confirmar'), e => patch(e.currentTarget, { state: 'confirmed' }, t('Visit confirmed', 'Cita confirmada'))));
  if (w && open) out.push(small(t('Move', 'Mover'), () => moveVisit(r, after)), small(t('Cancel visit', 'Cancelar cita'), async e => { const b = e.currentTarget; if (await sure(t('Cancel this visit?', '¿Cancelar esta cita?'), `${tx(r.data.treatment)} · ${fmtDate(r.data.date)}`, t('Cancel visit', 'Cancelar cita'))) patch(b, { state: 'cancelled' }, t('Visit cancelled', 'Cita cancelada')); }));
  if (can('session', 'P') && open && r.data.date <= today()) out.push(small(t('Register session', 'Registrar sesión'), () => registerSession(r, file, after)));
  return out.length ? h('div', { class: 'chips' }, out) : null;
}
function moveVisit(r, after) {
  const F = KINDS.appointment.fields.filter(f => ['date', 'time', 'minutes', 'with'].includes(f[0]));
  formSheet(t('Move visit', 'Mover cita'), F, r.data, { sub: h('span', { class: 'muted' }, tx(r.data.treatment)), buttons: ({ f, act, done }) => [h('button', { type: 'button', class: 'btn', onclick: act(async () => {
    if (!f.valid()) return; const got = f.get(), data = changes(r.data, { ...got, state: 'to_confirm' }); let version = r.version;
    for (;;) { try { await api('PATCH', '/records/' + r.id, { version, data }); break; } catch (e) { if (e.status !== 409) throw e; const now = live(await getFile(r.patient_id), 'appointment').find(x => x.id === r.id); if (!now) throw e; const c = await resolveConflict(KINDS.appointment.fields.filter(x => x[0] in data), { ...r.data, ...data }, now.data); if (!c) return; if (c === 'theirs') break; version = now.version; } }
    done(); say(t('Visit moved. It must be confirmed again.', 'Cita movida. Hay que confirmarla de nuevo.')); await after();
  }) }, t('Save the new time', 'Guardar el nuevo horario'))] });
}
export async function registerSession(r, file, after) {
  try {
    file ||= await getFile(r.patient_id); const name = tx(r.data.treatment).toLowerCase(), tr = live(file, 'treatment').find(x => [x.data.name?.en, x.data.name?.es, x.data.name].some(n => typeof n === 'string' && n.toLowerCase() === name));
    formSheet(t('Register session', 'Registrar sesión'), KINDS.session.fields, { treatment_id: tr?.id, treatment: r.data.treatment, date: r.data.date, by: r.data.with || app.me.name }, { ctx: file, sub: h('span', { class: 'muted' }, file.patient.name), top: h('p', { class: 'notice' }, tr ? t('One session is added to the progress of the treatment.', 'Se suma una sesión al avance del tratamiento.') : t('Link it to a treatment of the plan so it counts in the progress.', 'Lígala a un tratamiento del plan para que cuente en el avance.')), buttons: ({ f, act, done }) => [h('button', { type: 'button', class: 'btn', onclick: act(async () => {
      if (!f.valid()) return; await create(file.patient.id, 'session', f.get(), 'published'); let marked = false;
      const now = live(await getFile(file.patient.id), 'appointment').find(x => x.id === r.id); if (now?.data.state === 'done') marked = true; else if (now && editable(now)) { await api('PATCH', '/records/' + now.id, { version: now.version, data: { state: 'done' } }); marked = true; }
      done(); say(marked ? t('Session registered and visit marked as done', 'Sesión registrada y cita marcada como realizada') : t('Session registered. The Insider Guide closes the visit.', 'Sesión registrada. La Insider Guide cierra la cita.')); await after();
    }) }, t('Register session', 'Registrar sesión'))] });
  } catch (e) { say(errText(e)); }
}

/* Amounts may be written in words by the clinic; words are shown but never counted. */
const n0 = v => (typeof v === 'number' ? v : 0), counts = d => typeof d.indicated === 'number' && typeof (d.delivered ?? 0) === 'number';
export const pending = d => Math.max(0, n0(d.indicated) - n0(d.delivered));
export const four = d => h('div', { class: 'four' }, [[t('indicated', 'indicadas'), d.indicated], [t('applied', 'aplicadas'), d.applied], [t('delivered', 'entregadas'), d.delivered], [t('pending', 'pendientes'), counts(d) ? pending(d) : null]].map(([l, v]) => h('div', {}, h('b', { class: typeof v === 'number' || !v ? 'num' : 'words' }, tx(v) === '' ? '—' : tx(v)), h('span', { class: 'label' }, l))));
export function deliver(r, after) {
  const left = pending(r.data);
  formSheet(t('Deliver ', 'Entregar ') + tx(r.data.name), [['amount', 'int', ['How many are delivered now', 'Cuántas se entregan ahora'], { req: true }], ['next', 'date', ['Next delivery', 'Próxima entrega']]], { amount: left || null, next: r.data.next_delivery }, { top: [four(r.data), h('p', { class: 'muted' }, left ? t(`${left} are still pending to deliver.`, `Faltan ${left} por entregar.`) : t('Everything indicated was already delivered.', 'Ya se entregó todo lo indicado.'))], buttons: ({ f, act, fail, done }) => [h('button', { type: 'button', class: 'btn', onclick: act(async () => {
    if (!f.valid()) return; const v = f.get(); if (!(v.amount > 0)) return fail(t('Write a number greater than zero.', 'Escribe un número mayor que cero.'));
    if (v.amount > left && !(await sure(t('More than indicated', 'Más de lo indicado'), t(`Only ${left} are pending. Do you want to register ${v.amount}?`, `Solo faltan ${left}. ¿Quieres registrar ${v.amount}?`), t('Register', 'Registrar')))) return;
    const send = async rec => { const data = { delivered: n0(rec.data.delivered) + v.amount, next_delivery: v.next ?? null }; await api('PATCH', '/records/' + rec.id, { version: rec.version, data }); };
    /* A delivery is a sum, so a newer version is read again and the amount is added to it. */
    try { await send(r); } catch (e) { if (e.status !== 409) throw e; const now = live(await getFile(r.patient_id), 'peptide').find(x => x.id === r.id); if (!now) throw e; await send(now); }
    done(); say(t('Delivery registered', 'Entrega registrada')); await after();
  }) }, t('Register delivery', 'Registrar entrega'))] });
}
export const peptideRow = (file, act = true) => r => [tx(r.data.name), dots(opt('presentation', r.data.presentation), tx(r.data.scheme), r.data.next_delivery && t('next delivery ', 'próxima entrega ') + short(r.data.next_delivery)), null, [four(r.data), act && editable(r) ? small(t('Deliver', 'Entregar'), () => deliver(r, file.reload)) : null]];
function peptides(box, file) { box.append(...[section(file, 'peptide', { row: peptideRow(file), blankText: t('No peptides indicated.', 'No hay péptidos indicados.') }), can('peptide', 'R') ? section(file, 'reaction', { row: r => [tx(r.data.text), dots(tx(r.data.peptide), stamp(r.created_at))], blankText: t('No reactions reported.', 'No hay reacciones reportadas.') }) : null].filter(Boolean)); }
function payments(box, file) {
  const l = live(file, 'payment'), n = f => sum(l.filter(f), r => r.data.amount_cents);
  box.append(...[h('p', { class: 'notice' }, t('Charges are made in Odoo. Here the team only follows the calendar of payments.', 'Los cobros se hacen en Odoo. Aquí el equipo solo da seguimiento al calendario de pagos.')), l.length ? h('div', { class: 'tiles' }, [[t('paid', 'pagado'), n(r => r.data.state === 'paid')], [t('to pay', 'por pagar'), n(r => r.data.state !== 'paid')], [t('overdue', 'vencido'), n(r => r.data.state === 'overdue')]].map(([k, v]) => h('div', { class: 'card mini-card' }, h('span', { class: 'label' }, k), h('span', { class: 'mid num' }, money(v))))) : null, section(file, 'payment', { sort: (a, b) => (a.data.n || 0) - (b.data.n || 0), row: r => [t('Payment ', 'Pago ') + (r.data.n ?? ''), dots(r.data.state === 'paid' && r.data.paid_on ? t('paid on ', 'pagado el ') + fmtDate(r.data.paid_on) : t('due ', 'vence ') + fmtDate(r.data.due), r.data.method), [h('span', { class: 'value num' }, r.data.amount_cents === undefined ? '—' : money(r.data.amount_cents)), state('paystate', r.data.state)]], defaults: () => ({ n: l.length + 1, state: 'scheduled' }) })].filter(Boolean));
}
function followup(box, file) {
  if (can('message', 'R')) {
    const list = live(file, 'message').sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))), text = h('textarea', { rows: 2, 'aria-label': t('Write to the patient', 'Escribe al paciente'), placeholder: t('Write to the patient', 'Escribe al paciente') });
    const send = h('button', { type: 'button', class: 'btn', onclick: () => text.value.trim() && run(send, async () => { await create(file.patient.id, 'message', { from: 'team', text: text.value.trim() }, 'published'); wave(send); say(t('Sent', 'Enviado')); await file.reload(); }) }, t('Send', 'Enviar'));
    box.append(h('section', { class: 'card stack' }, h('h2', {}, t('Messages', 'Mensajes')), list.length ? h('ol', { class: 'chat' }, list.map(r => h('li', { class: r.data.from === 'patient' ? 'in' : 'out' }, h('p', {}, tx(r.data.text)), h('span', { class: 'label' }, dots(opt('from', r.data.from), r.data.medical && t('medical question', 'pregunta médica'), stamp(r.created_at), r.status === 'draft' && t('draft, not sent', 'borrador, sin enviar'))), r.data.from !== 'patient' && editable(r) ? h('button', { type: 'button', class: 'linkish', onclick: () => editRecord({ kind: 'message', rec: r, ctx: file, after: file.reload }) }, t('Edit', 'Editar')) : null))) : h('p', { class: 'muted' }, t('No messages yet.', 'Aún no hay mensajes.')), can('message', 'P') ? h('div', { class: 'compose field' }, text, send) : null));
  }
  box.append(...[section(file, 'checkin', { row: r => [tx(r.data.text), dots(r.data.week && t('week ', 'semana ') + r.data.week, r.data.mood, stamp(r.created_at))] }), section(file, 'note', { row: r => [tx(r.data.text), stamp(r.created_at)] }), section(file, 'reward', { row: r => [dots(r.data.level, tx(r.data.milestone)), dots(tx(r.data.benefit), r.data.coupon, r.data.expires && t('expires ', 'vence ') + short(r.data.expires)), r.data.delivered ? dot(t('Delivered', 'Entregado'), 'optimal') : dot(t('To deliver', 'Por entregar'), 'improve')] }), live(file, 'log').length ? h('section', { class: 'card stack' }, h('h2', {}, t('Routine marks by the patient', 'Marcas de rutina del paciente')), h('p', { class: 'muted' }, plural(live(file, 'log').filter(r => r.data.done).length, ['mark', 'marca'], ['marks', 'marcas']), ' · ', t('last on ', 'última el '), fmtDate(live(file, 'log').map(r => r.data.date).filter(Boolean).sort().at(-1)))) : null].filter(Boolean));
}

/* ---------- studies and files ---------- */
export function upload(file, rec, after) {
  const input = h('input', { type: 'file', accept: '.pdf,.png,.jpg,.jpeg,.docx,.pptx', class: 'sr', 'aria-hidden': 'true', tabindex: '-1' }), b = small(rec ? (rec.data.file_id ? t('Replace file', 'Cambiar archivo') : t('Upload file', 'Subir archivo')) : t('Upload new study', 'Subir estudio nuevo'), () => input.click());
  input.onchange = () => { const f = input.files[0]; input.value = ''; if (!f) return; if (f.size > 25 * 1024 * 1024) return say(t('The file is larger than 25 MB.', 'El archivo pesa más de 25 MB.')); if (!/\.(pdf|png|jpe?g|docx|pptx)$/i.test(f.name)) return say(t('Only PDF, PNG, JPEG, DOCX or PPTX.', 'Solo PDF, PNG, JPEG, DOCX o PPTX.'));
    const old = b.textContent; b.textContent = t('Uploading', 'Subiendo'); run(b, async () => { const r = await api('POST', `/patients/${encodeURIComponent(file.patient.id)}/files?name=${encodeURIComponent(f.name)}&type=${encodeURIComponent(f.type)}`, f); const got = { file_id: r.file_id, file_name: r.file_name || f.name };
      if (rec) { await api('PATCH', '/records/' + rec.id, { version: rec.version, data: { ...got, state: ['received', 'reviewed'].includes(rec.data.state) ? rec.data.state : 'received' } }); say(t('File uploaded', 'Archivo subido')); await after(); }
      else editRecord({ kind: 'study', defaults: { ...got, name: f.name.replace(/\.\w+$/, ''), state: 'received', date: today() }, ctx: file, after });
    }).finally(() => { b.textContent = old; }); };
  return h('span', {}, b, input);
}
export const studyRow = file => r => { const d = r.data; return [tx(d.name), dots(opt('stype', d.type), d.date && fmtDate(d.date), tx(d.source_label)), state('sstate', d.state), [d.review_flag ? flagBox([d.review_flag]) : null, h('div', { class: 'chips' }, originalLink(d.link), d.file_id ? fileLink(d) : null, !d.link && !d.file_id ? h('span', { class: 'muted' }, t('No file or link yet', 'Aún sin archivo ni enlace')) : null, editable(r) ? upload(file, r, file.reload) : null)]]; };
function documents(box, file) {
  const flags = file.patient.review_flags || []; if (flags.length) box.append(flagBox(flags));
  box.append(section(file, 'study', { title: t('Studies and documents', 'Estudios y documentos'), sort: (a, b) => (b.data.date || '').localeCompare(a.data.date || ''), row: studyRow(file), extra: can('study', 'W') ? upload(file, null, file.reload) : null, blankText: t('No studies yet.', 'Aún no hay estudios.') }));
}
