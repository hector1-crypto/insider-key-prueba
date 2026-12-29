/* Daily operation: today, board, lab inbox, schedule, alerts, peptides, rewards, reports and settings. */
import { h, t, tx, api, fmtDate, money, today, wave, bar, countUp } from '../core.js';
import { KINDS, OPT, opt } from './schema.js';
import { app, can, has, load, run, say, sure, small, chip, dot, state, empty, head, pageHead, avatar, patientState, patientLink, flagBox, ring, progress, pills, showPassword, short, stamp, plural, addDays, urgency, URGENCY, patientSelect, sheet, tile, visibility, errText, dots, firstName, wholeName, fold, flagLine, someOf } from './ui.js';
import { editRecord, editable, formSheet, originalLink, fileLink } from './forms.js';
import { getFile, visitActions, four, deliver } from './patient.js';

const who = r => (can('patient', 'R') ? h('a', { href: patientLink(r.patient_id) }, r.patient) : h('span', {}, r.patient));
const ctxOf = r => ({ patient: { id: r.patient_id, name: r.patient }, records: {} });
const tiles = list => h('div', { class: 'stats' }, list.filter(Boolean).map(([l, v, href]) => h(href ? 'a' : 'div', { class: 'stat', href }, countUp(h('b', { class: 'num' }, v ?? '—'), v), h('span', { class: 'label' }, l))));
/* Chooses a patient, then runs next(file). */
function withPatient(title, next) {
  const box = h('div', { class: 'stack' }), d = sheet(title, box, { cls: 'center' });
  load(box, () => api('GET', '/patients'), r => box.append(r.patients.length ? patientSelect(r.patients, async id => { try { const f = await getFile(id); d.close(true); next(f); } catch (e) { say(errText(e)); } }) : empty(t('There are no patients yet.', 'Aún no hay pacientes.'))));
}

/* ---------- today ---------- */
const TASK_TAB = { message: 'followup', message_medical: 'followup', reaction: 'peptides', study: 'documents', drafts: 'overview' };
export async function todayPage(main) {
  await load(main, () => api('GET', '/today'), d => {
    const c = d.counts || {}, hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Mexico_City' }).format(new Date())), hello = hour < 12 ? t('Good morning', 'Buenos días') : hour < 19 ? t('Good afternoon', 'Buenas tardes') : t('Good evening', 'Buenas noches');
    const visits = d.appointments || [], ok = visits.filter(a => ['confirmed', 'done'].includes(a.state)).length, link = (k, x) => (has(k) ? x : null);
    const figures = [['to_confirm', t('visits to confirm', 'citas por confirmar'), link('schedule', '#/schedule')], ['alerts', t('alerts', 'avisos'), link('alerts', '#/alerts')], ['studies_waiting', t('studies awaited', 'estudios en espera'), link('lab', '#/lab')], ['plans_to_build', t('plans to build', 'planes por armar'), link('studio', '#/studio')], ['payments_due', t('payments due', 'pagos por vencer')]].filter(([k]) => c[k]).map(([k, l, href]) => [l, c[k], href]);
    /* One line per patient: the first thing to do and how many more there are. */
    const people = [...(d.tasks || []).reduce((m, x) => m.set(x.patient_id, [...(m.get(x.patient_id) || []), x]), new Map()).values()];
    const task = l => { const x = l[0]; return h('li', {}, h('a', { class: 'item-main', href: x.type === 'plan' && has('studio') ? '#/studio/' + x.patient_id : patientLink(x.patient_id, TASK_TAB[x.type]) }, avatar(x.patient), h('span', { class: 'grow' }, h('span', { class: 'item-title' }, x.patient), h('span', { class: 'muted block' }, tx(x.text))), x.due ? h('span', { class: 'muted num' }, short(x.due)) : null, l.length > 1 ? h('span', { class: 'muted num' }, t(`+${l.length - 1} more`, `+${l.length - 1} más`)) : null)); };
    main.append(pageHead(fmtDate(d.today || today(), { weekday: 'long', day: 'numeric', month: 'long' }), `${hello}, ${wholeName(app.me) ? app.me.name : firstName(app.me.name)}`), figures.length ? tiles(figures) : '',
      h('div', { class: 'cols' }, h('div', { class: 'stack' },
        can('appointment', 'R') ? h('section', { class: 'card stack' }, head(t('Visits today', 'Citas de hoy'), visits.length ? h('span', { class: 'muted num' }, t(`${ok} of ${visits.length} confirmed`, `${ok} de ${visits.length} confirmadas`)) : null), visits.length ? h('ul', { class: 'list' }, visits.map(a => h('li', {}, h('div', { class: 'item-main' }, h('span', { class: 'num when' }, a.time || '--:--'), h('span', { class: 'grow' }, who(a), h('span', { class: 'muted block' }, dots(tx(a.treatment), tx(a.with)))), state('astate', a.state || 'to_confirm'))))) : h('p', { class: 'muted' }, t('No visits today.', 'Hoy no hay citas.'))) : null,
        h('section', { class: 'card stack' }, head(t('To do', 'Pendientes'), people.length ? h('span', { class: 'muted num' }, plural(people.length, ['patient', 'paciente'], ['patients', 'pacientes'])) : null), people.length ? someOf(people, task, { few: 6 }) : h('p', { class: 'muted' }, t('Nothing pending.', 'Nada pendiente.')))),
      h('section', { class: 'card stack' }, head(t('Alerts', 'Avisos'), has('alerts') && d.alerts?.length ? h('a', { class: 'linkish', href: '#/alerts' }, t('See all', 'Ver todos')) : null), d.alerts?.length ? h('ul', { class: 'list' }, d.alerts.slice(0, 4).map(a => alertRow(a, () => {}))) : h('p', { class: 'muted' }, t('No alerts. All in order.', 'Sin avisos. Todo en orden.')))));
  });
}

/* ---------- alerts ---------- */
function alertRow(a, gone) {
  const li = h('li', {}, h('div', { class: 'item-main' }, h('span', { class: 'grow' }, who(a), h('span', { class: 'muted block' }, tx(a.text)), h('span', { class: 'chips tight muted' }, urgency(a.urgency), a.due ? short(a.due) : null)),
    h('button', { type: 'button', class: 'btn2 sm', 'aria-label': `${t('Mark as attended', 'Marcar como atendido')}: ${tx(a.text)}, ${a.patient}`, onclick: e => { const b = e.currentTarget; run(b, async () => { await api('POST', `/alerts/${encodeURIComponent(a.id)}/done`); wave(b); say(t('Attended', 'Atendido')); app.alertCount?.(); setTimeout(() => { li.remove(); gone(a); }, 700); }); } }, t('Mark done', 'Marcar listo'))));
  return li;
}
export async function alertsPage(main) {
  await load(main, () => api('GET', '/alerts'), d => {
    let list = d.alerts || [], now = 'all'; const box = h('div', { class: 'stack' }); app.alertCount?.(list.length);
    const gone = a => { list = list.filter(x => x.id !== a.id); draw(); };
    const draw = () => { const groups = ['high', 'mid', 'low'].filter(u => now === 'all' || now === u).map(u => [u, list.filter(a => a.urgency === u)]).filter(([, l]) => l.length); box.replaceChildren(...(groups.length ? groups.map(([u, l]) => h('section', { class: 'card stack' }, head(t(...URGENCY[u]), h('span', { class: 'muted num' }, l.length)), h('ul', { class: 'list' }, l.map(a => alertRow(a, gone))))) : [empty(t('No alerts. All in order.', 'Sin avisos. Todo en orden.'))])); };
    main.append(pageHead('', t('Alerts', 'Avisos')), pills([['all', t('All', 'Todos'), list.length], ...['high', 'mid', 'low'].map(u => [u, t(...URGENCY[u]), list.filter(a => a.urgency === u).length])], now, k => { now = k; draw(); }, t('Urgency', 'Urgencia')), box); draw();
  });
}

/* ---------- control board ---------- */
export async function boardPage(main) {
  await load(main, () => api('GET', '/board'), d => {
    const cols = d.columns || [], all = cols.flatMap(c => c.patients); let hide = true; const box = h('div', { class: 'board', tabindex: '0', role: 'region', 'aria-label': t('Patients by state', 'Pacientes por estado') });
    const move = (p, sel) => run(sel, async () => { const to = sel.value; sel.value = p.state; if (!(await sure(t('Change the state?', '¿Cambiar el estado?'), `${p.name}: ${opt('patstate', p.state)} → ${opt('patstate', to)}. ` + t('It also changes which sections the patient can open.', 'También cambia qué secciones puede abrir el paciente.'), t('Change', 'Cambiar')))) return; await api('PATCH', '/patients/' + encodeURIComponent(p.id), { state: to }); say(t('State changed', 'Estado cambiado')); main.replaceChildren(); await boardPage(main); });
    const card = p => { const sel = can('patient', 'W') ? h('select', { class: 'mini-select', 'aria-label': `${t('State of', 'Estado de')} ${p.name}`, onchange: () => move(p, sel) }, Object.keys(OPT.patstate).map(k => h('option', { value: k }, opt('patstate', k)))) : null; if (sel) sel.value = p.state;
      const line = dots(p.plan?.key, typeof p.progress === 'number' && Math.round(p.progress * 100) + '%', p.paused && t('paused', 'en pausa'), p.flags && t(`${p.flags} to review`, `${p.flags} por revisar`), p.alerts && plural(p.alerts, ['alert', 'aviso'], ['alerts', 'avisos']));
      return h('li', { class: 'card tight-card' }, h('a', { class: 'board-name', href: patientLink(p.id) }, h('strong', {}, p.name), line ? h('span', { class: 'muted block' }, line) : null), sel); };
    const draw = () => box.replaceChildren(...cols.filter(c => !hide || c.patients.length).map(c => h('section', { class: 'column' }, h('div', { class: 'between' }, h('h2', {}, opt('patstate', c.state)), h('span', { class: 'muted num' }, c.patients.length)), h('ul', { class: 'stack' }, c.patients.map(card), c.patients.length ? null : h('li', { class: 'muted' }, t('Nobody here', 'Nadie aquí'))))));
    const flip = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => { hide = !hide; flip.setAttribute('aria-pressed', String(!hide)); draw(); } }, t('Show empty states', 'Mostrar estados vacíos'));
    main.append(pageHead(plural(all.length, ['patient', 'paciente'], ['patients', 'pacientes']), t('Control Board', 'Tablero de control'), flip), all.length ? box : empty(t('There are no patients yet.', 'Aún no hay pacientes.'))); draw();
  });
}

/* ---------- lab inbox ---------- */
const openNow = new Set();
export async function labPage(main) {
  await load(main, () => api('GET', '/lab'), d => {
    const studies = d.studies || [], flagged = d.flagged || [], again = () => { main.replaceChildren(); return labPage(main); }; let now = studies.some(s => s.state === 'received') ? 'received' : 'all';
    const box = h('div', { class: 'stack' });
    const set = (r, to) => e => run(e.currentTarget, async () => { await api('PATCH', '/records/' + r.id, { version: r.version, data: { state: to } }); say(to === 'reviewed' ? t('Marked as reviewed', 'Marcado como revisado') : t('Marked as received', 'Marcado como recibido')); await again(); });
    const row = r => h('li', {}, h('div', { class: 'item-main' }, h('span', { class: 'grow' }, h('span', { class: 'item-title' }, tx(r.name)), h('span', { class: 'muted block' }, dots(tx(r.name) === opt('stype', r.type) ? '' : opt('stype', r.type), r.date && fmtDate(r.date), now === 'all' && opt('sstate', r.state), r.status === 'published' && t('published', 'publicado'), !r.link && !r.file_id && t('no document yet', 'aún sin documento'))), flagLine(r.review_flag)),
      h('span', { class: 'item-side' }, originalLink(r.link), r.file_id ? fileLink(r) : null, editable(r) && ['requested', 'waiting'].includes(r.state) ? small(t('Received', 'Recibido'), set(r, 'received')) : null, editable(r) && r.state === 'received' ? small(t('Reviewed', 'Revisado'), set(r, 'reviewed')) : null, small(can('study', 'W') && editable(r) ? t('Edit', 'Editar') : t('Open', 'Abrir'), () => editRecord({ kind: 'study', rec: r, ctx: ctxOf(r), after: again })))));
    /* Closed by patient: the rows of a person are made only when that person is opened. */
    const person = l => { const d = h('details', { class: 'fold person', ontoggle: () => { if (d.open && d.childElementCount < 2) { openNow.add(l[0].patient_id); d.append(h('ul', { class: 'list' }, l.map(row))); } else if (!d.open) openNow.delete(l[0].patient_id); } }, h('summary', {}, avatar(l[0].patient), h('span', { class: 'grow' }, l[0].patient), h('small', { class: 'num' }, plural(l.length, ['study', 'estudio'], ['studies', 'estudios'])))); if (openNow.has(l[0].patient_id)) d.open = true; return h('li', {}, d); };
    const draw = () => { const l = studies.filter(r => now === 'all' || (r.state || 'requested') === now), by = [...l.reduce((m, r) => m.set(r.patient_id, [...(m.get(r.patient_id) || []), r]), new Map()).values()].sort((a, b) => a[0].patient.localeCompare(b[0].patient)); box.replaceChildren(h('section', { class: 'card' }, by.length ? h('ul', { class: 'list' }, by.map(person)) : h('p', { class: 'muted' }, t('No studies in this state.', 'No hay estudios en este estado.')))); };
    main.append(pageHead(plural(new Set(studies.map(r => r.patient_id)).size, ['patient', 'paciente'], ['patients', 'pacientes']), t('Studies', 'Estudios'), can('study', 'W') ? h('button', { type: 'button', class: 'btn', onclick: () => withPatient(t('New study', 'Nuevo estudio'), f => editRecord({ kind: 'study', defaults: { state: 'requested', date: today() }, ctx: f, after: again })) }, t('Request a study', 'Solicitar estudio')) : null),
      pills([['all', t('All', 'Todos'), studies.length], ...Object.keys(OPT.sstate).map(k => [k, opt('sstate', k), studies.filter(r => (r.state || 'requested') === k).length])], now, k => { now = k; draw(); }, t('State', 'Estado')), box, flagged.length ? fold(t('Notes to review', 'Notas por revisar'), flagged.length, h('ul', { class: 'list' }, flagged.map(f => h('li', { class: 'pad' }, who(f), h('p', { class: 'muted' }, f.name ? tx(f.name) + '. ' : '', tx(f.text)))))) : ''); draw();
  });
}

/* ---------- schedule ---------- */
const monday = d => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
export async function schedulePage(main, from) {
  let start = monday(/^\d{4}-\d\d-\d\d$/.test(from || '') ? from : today()); const box = h('div'), label = h('h1', { tabindex: '-1' }), again = () => draw(0);
  const draw = step => { const end = addDays(start, 6); label.textContent = `${short(start)} – ${short(end)}`; history.replaceState(null, '', '#/schedule/' + start);
    return load(box, () => api('GET', `/schedule?from=${start}&to=${end}`), d => { const l = d.appointments || [], days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
      box.append(h('div', { class: 'week ' + (step ? (step > 0 ? 'from-right' : 'from-left') : '') }, days.map(day => { const v = l.filter(a => a.date === day); return h('section', { class: 'day' + (day === today() ? ' today' : '') + (v.length ? '' : ' free'), 'aria-label': fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' }) }, h('header', {}, h('span', { class: 'label' }, fmtDate(day, { weekday: 'short' })), h('b', { class: 'num' }, fmtDate(day, { day: 'numeric' }))), h('div', { class: 'stack' }, v.length ? v.map(a => visit(a)) : null)); })), l.length ? '' : h('p', { class: 'muted calm-note' }, t('There are no visits this week.', 'No hay citas esta semana.'))); }); };
  const visit = a => h('button', { type: 'button', class: `card visit s-${a.state || 'to_confirm'}`, onclick: () => openVisit(a) }, h('b', { class: 'num' }, a.time || '--:--'), h('strong', {}, a.patient), h('span', { class: 'muted' }, tx(a.treatment)), state('astate', a.state || 'to_confirm'));
  const openVisit = a => { const d = sheet(tx(a.treatment), [h('div', { class: 'card row lift' }, tile(a.date), h('div', {}, who(a), h('p', { class: 'muted' }, dots(fmtDate(a.date, { weekday: 'long', day: 'numeric', month: 'long' }), a.time, a.minutes && a.minutes + ' min', tx(a.with))))), a.prep ? h('p', {}, h('span', { class: 'label' }, t('how to prepare: ', 'cómo prepararse: ')), tx(a.prep)) : null, a.change_note ? h('p', { class: 'notice' }, h('strong', {}, t('The patient asked: ', 'El paciente pidió: ')), tx(a.change_note)) : null, h('div', { class: 'card stack' }, state('astate', a.state || 'to_confirm'), visitActions(a, null, async () => { d.close(true); await again(); }) || h('p', { class: 'muted' }, t('Your role reads this visit but does not change it.', 'Tu rol lee esta cita pero no la cambia.'))), h('div', { class: 'chips' }, small(t('All the details', 'Todos los datos'), async () => { d.close(true); let f = ctxOf(a); try { f = await getFile(a.patient_id); } catch { /* the sheet still opens without suggestions */ } editRecord({ kind: 'appointment', rec: a, ctx: f, after: again }); }))], { sub: visibility(a), cls: 'center' }); d.el.addEventListener('click', e => { if (e.target.closest('a')) d.close(true); }); };
  const step = n => () => { start = n ? addDays(start, n * 7) : monday(today()); draw(n); };
  main.append(h('header', { class: 'page-head' }, h('div', {}, h('p', { class: 'label' }, t('schedule', 'agenda')), label), h('div', { class: 'chips' }, h('button', { type: 'button', class: 'btn2 sm', 'aria-label': t('Previous week', 'Semana anterior'), onclick: step(-1) }, '‹'), small(t('This week', 'Esta semana'), step(0)), h('button', { type: 'button', class: 'btn2 sm', 'aria-label': t('Next week', 'Semana siguiente'), onclick: step(1) }, '›'), can('appointment', 'W') ? h('button', { type: 'button', class: 'btn', onclick: () => withPatient(t('New visit', 'Nueva cita'), f => editRecord({ kind: 'appointment', defaults: { state: 'to_confirm', date: start > today() ? start : today() }, ctx: f, after: again })) }, t('New visit', 'Nueva cita')) : null)), box);
  await draw(0);
}

/* ---------- peptides ---------- */
export async function peptidesPage(main) {
  await load(main, () => api('GET', '/peptides'), d => {
    const l = d.peptides || [], again = () => { main.replaceChildren(); return peptidesPage(main); }, soon = l.filter(r => r.next_delivery && r.next_delivery <= addDays(today(), 14));
    const row = r => h('li', {}, h('div', { class: 'item-main' }, h('span', { class: 'grow' }, h('span', { class: 'item-title' }, tx(r.name)), h('span', { class: 'muted block' }, who(r), ' · ', dots(opt('presentation', r.presentation), tx(r.scheme)))), h('span', { class: 'item-side' }, r.next_delivery ? dot(t('delivery ', 'entrega ') + short(r.next_delivery), r.next_delivery < today() ? 'priority' : r.next_delivery <= addDays(today(), 7) ? 'important' : '') : h('span', { class: 'muted' }, t('no delivery date', 'sin fecha de entrega')), visibility(r))), h('div', { class: 'item-below' }, four(r.data), h('div', { class: 'chips' }, editable(r) ? small(t('Deliver', 'Entregar'), () => deliver(r, again)) : null, small(editable(r) ? t('Edit', 'Editar') : t('Open', 'Abrir'), () => editRecord({ kind: 'peptide', rec: r, ctx: ctxOf(r), after: again })))));
    main.append(pageHead(t(`${soon.length} deliveries in 14 days`, `${soon.length} entregas en 14 días`), t('Peptides', 'Péptidos'), can('peptide', 'W') ? h('button', { type: 'button', class: 'btn', onclick: () => withPatient(t('New peptide', 'Nuevo péptido'), f => editRecord({ kind: 'peptide', ctx: f, after: again })) }, t('Add peptide', 'Agregar péptido')) : null), l.length ? h('section', { class: 'card' }, h('ul', { class: 'list' }, l.map(row))) : empty(t('No peptides indicated.', 'No hay péptidos indicados.')));
  });
}

/* ---------- rewards ---------- */
export async function rewardsPage(main) {
  await load(main, () => api('GET', '/rewards'), d => {
    const l = d.rewards || [], x = d.totals || {}, again = () => { main.replaceChildren(); return rewardsPage(main); };
    const row = r => h('li', {}, h('button', { type: 'button', class: 'item-main', onclick: () => editRecord({ kind: 'reward', rec: r, ctx: ctxOf(r), after: again }) }, h('span', { class: 'grow' }, h('span', { class: 'item-title' }, r.patient), h('span', { class: 'muted block' }, dots(r.level, tx(r.milestone), tx(r.benefit), r.expires && t('expires ', 'vence ') + short(r.expires)))), h('span', { class: 'item-side' }, r.delivered ? dot(t('Delivered', 'Entregado'), 'optimal') : dot(t('To deliver', 'Por entregar'), 'improve'), visibility(r))));
    main.append(pageHead(t('levels and benefits', 'niveles y beneficios'), 'Longevity Rewards', can('reward', 'W') && has('patients') ? h('button', { type: 'button', class: 'btn', onclick: () => withPatient(t('New reward', 'Nueva recompensa'), f => editRecord({ kind: 'reward', ctx: f, after: again })) }, t('Add reward', 'Agregar recompensa')) : null),
      tiles([[t('total', 'total'), x.total], [t('delivered', 'entregadas'), x.delivered], [t('to deliver', 'por entregar'), x.pending], ...Object.keys(OPT.level).map(k => [k, x.by_level?.[k] || 0])]),
      can('reward', 'R') ? (l.length ? h('section', { class: 'card' }, h('ul', { class: 'list' }, l.map(row))) : empty(t('No rewards yet.', 'Aún no hay recompensas.'))) : h('p', { class: 'notice' }, t('Your role sees totals only, without patient names.', 'Tu rol solo ve totales, sin nombres de pacientes.')));
  });
}

/* ---------- reports ---------- */
export async function reportsPage(main) {
  await load(main, () => api('GET', '/reports'), d => {
    const f = d.figures || {}, states = Object.entries(f.by_state || {}).filter(([, n]) => n), top = Math.max(1, ...states.map(([, n]) => n)), p = f.payments;
    main.append(pageHead(fmtDate((d.month || today().slice(0, 7)) + '-01', { month: 'long', year: 'numeric' }), t('Reports', 'Reportes')), tiles([[t('patients', 'pacientes'), f.patients], [t('active', 'activos'), f.active], [t('paused', 'en pausa'), f.paused], [t('with access', 'con acceso'), f.with_access], [t('visits this month', 'citas del mes'), f.visits_month], [t('visits done', 'citas realizadas'), f.visits_done_month], [t('visits cancelled', 'citas canceladas'), f.visits_cancelled_month], [t('sessions this month', 'sesiones del mes'), f.sessions_month]]),
      p ? tiles([[t('paid this month', 'pagado este mes'), money(p.paid_month_cents)], [t('upcoming', 'por venir'), money(p.upcoming_cents)], [t('overdue', 'vencido'), money(p.overdue_cents)]]) : null || '',
      h('div', { class: 'cols' }, h('section', { class: 'card stack' }, h('h2', {}, t('Patients by state', 'Pacientes por estado')), states.length ? h('ul', { class: 'bars' }, states.map(([k, n]) => h('li', {}, h('span', {}, opt('patstate', k)), bar(n / top), h('b', { class: 'num' }, n)))) : h('p', { class: 'muted' }, t('No figures yet.', 'Aún no hay cifras.'))), h('section', { class: 'card row' }, ring(f.sessions_total ? f.sessions_done / f.sessions_total : 0, t('Sessions done', 'Sesiones realizadas')), h('div', {}, h('h2', {}, t('Sessions of all plans', 'Sesiones de todos los planes')), h('p', { class: 'muted' }, f.sessions_total ? t(`${f.sessions_done} of ${f.sessions_total}`, `${f.sessions_done} de ${f.sessions_total}`) : t('No sessions planned yet', 'Aún no hay sesiones planeadas'))))),
      d.patients ? h('section', { class: 'card table report' }, h('div', { class: 'tr th', 'aria-hidden': 'true' }, [t('Patient', 'Paciente'), t('Plan', 'Plan'), t('Sessions', 'Sesiones'), t('Last entry', 'Última entrada')].map(x => h('span', { class: 'label' }, x))), d.patients.map(x => h('a', { class: 'tr', href: patientLink(x.id) }, h('span', { class: 'who' }, h('strong', {}, x.name), patientState(x)), h('span', { class: 'muted' }, x.plan ? dots(x.plan.key, x.plan.end ? t('until ', 'hasta ') + short(x.plan.end) : tx(x.plan.ends_label)) : t('No plan yet', 'Aún sin plan')), h('span', {}, progress(x.progress)), h('span', { class: 'muted' }, x.last_login ? stamp(x.last_login) : t('never', 'nunca'))))) : h('p', { class: 'notice' }, t('Your role sees figures only, without patient names.', 'Tu rol solo ve cifras, sin nombres de pacientes.')));
  });
}

/* ---------- settings ---------- */
export async function settingsPage(main, tab) {
  const audit = ['insider_guide', 'management'].includes(app.me.role), box = h('div', { class: 'stack' }), show = k => { history.replaceState(null, '', '#/settings/' + k); return (k === 'audit' ? auditBox : usersBox)(box); }, now = tab === 'audit' && audit ? 'audit' : 'users';
  main.append(pageHead('', t('Settings', 'Ajustes')), audit ? pills([['users', t('Users', 'Usuarios')], ['audit', t('Audit', 'Auditoría')]], now, show, t('Settings', 'Ajustes')) : '', box); await show(now);
}
/* The same rule as the server: accounts that open every file belong to management. */
const FULL_FILE = ['physician', 'clinical_assistant', 'insider_guide', 'management'], manages = () => ['admin_finance', 'management'].includes(app.me.role);
const roles = () => Object.keys(OPT.role).filter(r => r !== 'patient' && (!FULL_FILE.includes(r) || app.me.role === 'management'));
async function usersBox(box) {
  await load(box, () => api('GET', '/users'), d => {
    const l = d.users || [], again = () => usersBox(box);
    const patch = (u, body, text) => e => run(e.currentTarget || e, async () => { await api('PATCH', '/users/' + u.id, body); say(text); await again(); });
    const row = u => { const mine = u.id === app.me.id, locked = mine || !manages() || u.role === 'patient' || (FULL_FILE.includes(u.role) && app.me.role !== 'management'), sel = locked ? h('span', { class: 'muted' }, opt('role', u.role)) : h('select', { class: 'mini-select', 'aria-label': `${t('Role of', 'Rol de')} ${u.name}`, onchange: async () => { const to = sel.value; sel.value = u.role; if (await sure(t('Change the role?', '¿Cambiar el rol?'), `${u.name}: ${opt('role', u.role)} → ${opt('role', to)}`, t('Change', 'Cambiar'))) patch(u, { role: to }, t('Role changed', 'Rol cambiado'))(sel); } }, roles().map(r => h('option', { value: r }, opt('role', r)))); if (!locked) sel.value = u.role;
      return h('li', {}, h('div', { class: 'item-main wrap' }, avatar(u.name), h('span', { class: 'grow' }, h('span', { class: 'item-title' }, u.name, mine ? h('span', { class: 'muted' }, t(' (you)', ' (tú)')) : null), h('span', { class: 'muted block' }, dots(u.user, u.last_login ? t('last entry ', 'última entrada ') + stamp(u.last_login) : t('never entered', 'nunca ha entrado')))), sel, dot(u.active ? t('Active', 'Activo') : t('Disabled', 'Desactivado'), u.active ? 'optimal' : ''), locked ? null : small(t('Reset password', 'Restablecer contraseña'), async e => { const b = e.currentTarget; if (await sure(t('Reset the password?', '¿Restablecer la contraseña?'), `${u.name}. ` + t('The current one stops working and a temporary one is shown once.', 'La actual deja de funcionar y se muestra una temporal una sola vez.'), t('Reset', 'Restablecer'))) run(b, async () => { const r = await api('PATCH', '/users/' + u.id, { reset_password: true }); await again(); showPassword(r.user, r.temporary_password); }); }), locked ? null : u.active ? small(t('Disable', 'Desactivar'), async e => { const b = e.currentTarget; if (await sure(t('Disable this account?', '¿Desactivar esta cuenta?'), `${u.name}. ` + t('The person leaves immediately. Their work stays.', 'La persona sale de inmediato. Su trabajo se conserva.'), t('Disable', 'Desactivar'))) patch(u, { active: false }, t('Account disabled', 'Cuenta desactivada'))(b); }) : small(t('Enable', 'Activar'), patch(u, { active: true }, t('Account enabled', 'Cuenta activada'))))); };
    box.append(h('section', { class: 'card stack' }, head(t('Users of the team', 'Usuarios del equipo'), manages() && h('button', { type: 'button', class: 'btn2 sm', onclick: () => newUser(again) }, '+ ' + t('New user', 'Nuevo usuario'))), l.length ? h('ul', { class: 'list' }, l.map(row)) : h('p', { class: 'muted' }, t('No users yet.', 'Aún no hay usuarios.'))));
  });
}
function newUser(after) {
  const role = h('select', { required: true }, h('option', { value: '' }, t('Choose a role', 'Elige un rol')), roles().map(r => h('option', { value: r }, opt('role', r)))), F = [['name', 'text', ['Full name', 'Nombre completo'], { req: true }], ['user', 'text', ['User to sign in', 'Usuario para entrar'], { req: true, hint: ['For example name.lastname, without spaces', 'Por ejemplo nombre.apellido, sin espacios'] }]];
  formSheet(t('New user', 'Nuevo usuario'), F, {}, { top: h('label', { class: 'field' }, t('Role', 'Rol'), role), buttons: ({ f, act, fail, done }) => [h('button', { type: 'button', class: 'btn', onclick: act(async () => { if (!f.valid()) return; if (!role.value) return fail(t('Choose a role.', 'Elige un rol.')); const v = f.get(), r = await api('POST', '/users', { ...v, role: role.value }); done(); await after(); showPassword((r.user?.user ?? r.user) || v.user, r.temporary_password); }) }, t('Create user', 'Crear usuario'))] });
}
const ACTION = { login: ['Signed in', 'Entró'], login_failed: ['Failed sign-in', 'Intento fallido de entrar'], logout: ['Signed out', 'Salió'], password_changed: ['Changed the password', 'Cambió la contraseña'], patient_viewed: ['Opened a file', 'Abrió un expediente'], viewed_as_patient: ['Opened the Patient View', 'Abrió la vista del paciente'], patient_created: ['Created a patient', 'Creó un paciente'], patient_edited: ['Changed the profile', 'Cambió el perfil'], record_created: ['Created a draft', 'Creó un borrador'], record_edited: ['Changed', 'Cambió'], record_published: ['Published', 'Publicó'], record_archived: ['Archived', 'Archivó'], history_viewed: ['Opened the history', 'Abrió el historial'], access_create: ['Created access', 'Creó el acceso'], access_reset: ['Reset access', 'Restableció el acceso'], access_disable: ['Disabled access', 'Desactivó el acceso'], alert_done: ['Attended an alert', 'Atendió un aviso'], file_uploaded: ['Uploaded a file', 'Subió un archivo'], file_downloaded: ['Opened a document', 'Abrió un documento'], user_created: ['Created a user', 'Creó un usuario'], user_changed: ['Changed a user', 'Cambió un usuario'], patient_log: ['Marked the routine', 'Marcó su rutina'], patient_message: ['Sent a message', 'Envió un mensaje'], patient_reaction: ['Reported a reaction', 'Reportó una reacción'], visit_confirm: ['Confirmed a visit', 'Confirmó una cita'], visit_request_change: ['Asked to change a visit', 'Pidió cambiar una cita'] };
/* The detail brings internal ids: only the kind of record, the version and plain words are shown. */
const detail = x => { const [k, , v] = String(x.detail || '').split(' '); return KINDS[k] ? dots(t(...KINDS[k].one), v && t('version ', 'versión ') + v.slice(1)) : /^[0-9a-f]{24}$|^\w+\.[0-9a-f]{24}/.test(x.detail || '') ? '' : x.detail || ''; };
async function auditBox(box) {
  await load(box, () => api('GET', '/audit'), d => {
    const l = d.entries || [], q = h('input', { type: 'search', 'aria-label': t('Search in the audit', 'Buscar en la auditoría'), placeholder: t('Search by person, action or patient', 'Buscar por persona, acción o paciente') }), list = h('div', { class: 'table audit' });
    const draw = () => { const w = q.value.trim().toLowerCase(), r = l.filter(x => !w || [x.user, x.patient, ...(ACTION[x.action] || [x.action]), detail(x)].join(' ').toLowerCase().includes(w)).slice(0, 300); list.replaceChildren(...(r.length ? r.map(x => h('div', { class: 'tr' }, h('span', { class: 'muted num' }, stamp(x.at)), h('strong', {}, x.name || x.user || t('unknown', 'desconocido')), h('span', {}, ACTION[x.action] ? t(...ACTION[x.action]) : String(x.action).replace(/[._]/g, ' ')), h('span', { class: 'muted' }, dots(x.patient, detail(x))))) : [h('p', { class: 'muted pad' }, t('Nothing found.', 'No se encontró nada.'))])); };
    q.oninput = draw; box.append(h('section', { class: 'card stack' }, h('div', { class: 'field' }, q), list)); draw();
  });
}
