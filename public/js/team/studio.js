/* Longevity Journey Studio: results on one side, the plan on the other, rules checked while it is built. */
import { h, t, tx, api, fmtDate, money, today } from '../core.js';
import { KINDS, opt } from './schema.js';
import { app, can, has, load, run, say, small, chip, dot, empty, pageHead, avatar, patientState, patientLink, flagBox, patientSelect, short, plural, sheet, addDays, daysTo, state, errText, go } from './ui.js';
import { publish, originalLink, fileLink, editable } from './forms.js';
import { getFile, live, currentPlan, section, findingRow, indicatorRow, planRow, treatments, supplementRow, nutritionRow, peptideRow } from './patient.js';

const honest = () => h('p', { class: 'notice' }, h('strong', {}, t('No AI assistant is connected. ', 'No hay ningún asistente de IA conectado. ')), t('Nothing here is written or suggested by a machine: the team writes the plan and a physician publishes it.', 'Nada de lo que ves aquí lo escribe o sugiere una máquina: el equipo escribe el plan y un médico lo publica.'));

export async function studioPage(main, id) {
  if (id) return buildPage(main, id);
  main.append(pageHead(t('plans to build', 'planes por armar'), 'Longevity Journey Studio'), honest()); const box = h('div', { class: 'stack' }); main.append(box);
  await load(box, () => Promise.all([api('GET', '/studio'), api('GET', '/patients')]), ([d, all]) => {
    const l = d.patients || [], left = p => (p.days_left === null || p.days_left === undefined ? dot(t('waiting for studies', 'en espera de estudios')) : p.days_left < 0 ? dot(plural(-p.days_left, ['business day late', 'día hábil de atraso'], ['business days late', 'días hábiles de atraso']), 'priority') : dot(p.days_left === 0 ? t('due today', 'vence hoy') : plural(p.days_left, ['business day left', 'día hábil restante'], ['business days left', 'días hábiles restantes']), p.days_left < 2 ? 'important' : 'optimal'));
    box.append(l.length ? h('section', { class: 'card' }, h('ul', { class: 'list' }, l.map(p => h('li', {}, h('a', { class: 'item-main', href: '#/studio/' + p.id }, avatar(p.name), h('span', { class: 'grow' }, h('span', { class: 'item-title' }, p.name), h('span', { class: 'muted block' }, [p.diagnosis ? `${p.diagnosis.key} ${opt('dtype', p.diagnosis.type)}` : t('diagnosis pending', 'diagnóstico pendiente'), t(`studies ${p.studies.received} of ${p.studies.total}`, `estudios ${p.studies.received} de ${p.studies.total}`), p.due && t('due ', 'vence ') + short(p.due)].filter(Boolean).join(' · '))), h('span', { class: 'item-side' }, left(p), p.has_draft ? chip(t('Draft', 'Borrador'), 'draft') : null)))))) : empty(t('No plans are waiting to be built.', 'No hay planes por armar.')),
      h('section', { class: 'card stack' }, h('h2', {}, t('Another patient', 'Otro paciente')), patientSelect(all.patients, x => go('#/studio/' + x), t('Open any file in the Studio', 'Abre cualquier expediente en el Studio'))));
  });
}

/* Rules that stop publication and advice that does not. */
export function rules(file, plan) {
  const d = plan?.data || {}, tr = plan ? live(file, 'treatment').filter(r => !r.data.plan || r.data.plan === d.key) : [], areas = [...new Set(tr.map(r => r.data.area).filter(Boolean))], span = d.start && d.end ? daysTo(d.start, d.end) : null, months = [3, 4].includes(d.months);
  const must = [
    [!!plan, t('There is a plan with its key', 'Hay un plan con su clave')],
    [areas.length >= 2, t('At least two areas', 'Al menos dos áreas'), areas.length ? areas.map(a => opt('area', a)).join(', ') : t('no treatments yet', 'aún sin tratamientos')],
    [months, t('Lasts 3 or 4 months', 'Dura 3 o 4 meses'), d.months ? plural(d.months, ['month', 'mes'], ['months', 'meses']) : t('months pending', 'meses pendientes')],
    [span !== null && span > 0 && (!months || Math.abs(span - d.months * 30.4) <= 10), t('Start and end agree with the months', 'Inicio y fin coinciden con los meses'), span === null ? t('dates pending', 'fechas pendientes') : `${fmtDate(d.start)} – ${fmtDate(d.end)}`],
    [d.amount_cents > 0, t('Amount written', 'Monto escrito'), d.amount_cents > 0 ? money(d.amount_cents) : t('amount pending', 'monto pendiente')],
  ];
  const ph = d.phases || [], inside = ph.length && ph.every((p, i) => p.start && p.end && p.start <= p.end && (!d.start || p.start >= d.start) && (!d.end || p.end <= d.end) && (!i || p.start >= (ph[i - 1].end || ''))), price = tr.every(r => r.data.unit_cents > 0 && r.data.sessions > 0) ? tr.reduce((n, r) => n + r.data.unit_cents * r.data.sessions, 0) : null;
  const advice = [
    [live(file, 'diagnosis').length > 0, t('Diagnosis written', 'Diagnóstico escrito')], [live(file, 'finding').length > 0 && live(file, 'finding').every(r => r.data.attends), t('Each finding says what part of the plan answers it', 'Cada hallazgo dice qué parte del plan lo atiende')], [live(file, 'goal').length > 0, t('Goals written', 'Objetivos escritos')],
    [!!inside, t('Phases with dates in order, inside the plan', 'Fases con fechas en orden, dentro del plan')], [tr.length > 0 && tr.every(r => r.data.sessions > 0), t('Every treatment has its number of sessions', 'Cada tratamiento tiene su número de sesiones')],
    [!live(file, 'study').some(r => ['requested', 'waiting'].includes(r.data.state)), t('No study is still awaited', 'No falta ningún estudio')], [!(file.patient.review_flags || []).length && !live(file, 'study').some(r => r.data.review_flag), t('No review flags open', 'Sin avisos de revisión abiertos')],
  ];
  if (price !== null && tr.length && d.amount_cents > 0) advice.push([price === d.amount_cents, t('Prices per session add up to the amount', 'Los precios por sesión suman el monto'), `${money(price)} / ${money(d.amount_cents)}`]);
  return { must, advice, ok: must.every(x => x[0]) };
}
const PLAN_KINDS = ['diagnosis', 'finding', 'goal', 'treatment', 'supplement', 'peptide', 'nutrition', 'plan'];
const nameOf = r => tx(r.data.name ?? r.data.title ?? r.data.text ?? r.data.goal) || r.data.key || t(...KINDS[r.kind].one);

async function buildPage(main, id) {
  await load(main, () => getFile(id), file => {
    const left = h('aside', { class: 'stack bench', 'aria-label': t('Results of the patient', 'Resultados del paciente') }), right = h('div', { class: 'stack' }), top = h('div', { class: 'stack' });
    const draw = () => { const p = file.patient; top.replaceChildren(h('a', { class: 'back', href: '#/studio' }, '‹ Longevity Journey Studio'), h('header', { class: 'file-head' }, avatar(p.name), h('div', { class: 'grow' }, h('h1', { tabindex: '-1' }, p.name), patientState(p)), h('a', { class: 'btn2 sm', href: patientLink(p.id) }, t('Open file', 'Ver expediente'))), honest()); left.replaceChildren(...bench(file)); right.replaceChildren(...steps(file)); };
    file.reload = async () => { const y = scrollY; try { Object.assign(file, await getFile(id)); } catch (e) { return say(errText(e)); } draw(); scrollTo(0, y); };
    draw(); main.append(top, h('div', { class: 'studio' }, left, right));
  });
}
function bench(file) {
  const p = file.patient, ind = live(file, 'indicator'), order = { priority: 0, important: 1, improve: 2, undefined: 3, null: 3, optimal: 4 }, off = ind.filter(r => r.data.status !== 'optimal').sort((a, b) => order[a.data.status] - order[b.data.status]), st = live(file, 'study'), hist = live(file, 'history').at(-1)?.data.sections || [], notes = live(file, 'note');
  const cell = (title, ...kids) => h('section', { class: 'card stack' }, h('h2', {}, title), kids), li = (a, b, c) => h('li', {}, h('div', { class: 'item-main' }, h('span', { class: 'grow' }, a, b ? h('span', { class: 'muted block' }, b) : null), c ? h('span', { class: 'item-side' }, c) : null));
  return [(p.review_flags || []).length ? flagBox(p.review_flags) : null,
    cell(t('Studies', 'Estudios'), st.length ? h('ul', { class: 'list' }, st.map(r => h('li', {}, h('div', { class: 'item-main' }, h('span', { class: 'grow' }, tx(r.data.name), h('span', { class: 'muted block' }, [opt('stype', r.data.type), r.data.date && short(r.data.date)].filter(Boolean).join(' · '))), state('sstate', r.data.state)), !r.data.review_flag && !r.data.link && !r.data.file_id ? null : h('div', { class: 'item-below' }, r.data.review_flag ? flagBox([r.data.review_flag]) : null, r.data.link || r.data.file_id ? h('div', { class: 'chips' }, originalLink(r.data.link), r.data.file_id ? fileLink(r.data) : null) : null)))) : h('p', { class: 'muted' }, t('No studies yet.', 'Aún no hay estudios.'))),
    cell(t('Indicators outside the optimal', 'Indicadores fuera de lo óptimo'), off.length ? h('ul', { class: 'list dense' }, off.map(r => { const [a, b, c] = indicatorRow(r); return li(a, b, c.slice(1)); })) : h('p', { class: 'muted' }, ind.length ? t('All the indicators are optimal.', 'Todos los indicadores están óptimos.') : t('Results pending.', 'Resultados pendientes.')), ind.length ? h('p', { class: 'muted' }, t(`${ind.length - off.length} of ${ind.length} optimal`, `${ind.length - off.length} de ${ind.length} óptimos`)) : null),
    cell(t('Functional medical history', 'Historia clínica funcional'), hist.length ? hist.map(x => h('details', {}, h('summary', {}, tx(x.title)), h('p', { class: 'muted prewrap' }, tx(x.text)))) : h('p', { class: 'muted' }, t('Pending.', 'Pendiente.'))),
    notes.length ? cell(t('Internal notes', 'Notas internas'), h('ul', { class: 'list' }, notes.map(r => li(tx(r.data.text))))) : null].filter(Boolean);
}
/* Three even phases from the dates of the plan, only when there are none. */
async function splitPhases(b, file, plan) {
  await run(b, async () => { const { start, end } = plan.data, n = daysTo(start, end) + 1, cut = i => addDays(start, Math.round((n * i) / 3)); await api('PATCH', '/records/' + plan.id, { version: plan.version, data: { phases: [0, 1, 2].map(i => ({ name: { en: 'Phase ' + (i + 1), es: 'Fase ' + (i + 1) }, start: cut(i), end: i === 2 ? end : addDays(cut(i + 1), -1) })) } }); say(t('Phases created. Write the name and focus of each one.', 'Fases creadas. Escribe el nombre y el enfoque de cada una.')); await file.reload(); });
}
function steps(file) {
  const plan = currentPlan(file), key = plan?.data.key, out = []; let n = 0; const step = node => { if (node) out.push(h('div', { class: 'step' }, h('span', { class: 'step-n num', 'aria-hidden': 'true' }, String(++n).padStart(2, '0')), node)); };
  step(section(file, 'diagnosis', { row: r => [`${r.data.key || ''} · ${opt('dtype', r.data.type)}`, tx(r.data.conclusion)], defaults: () => ({ key: 'D' + (live(file, 'diagnosis').length + 1), date: today() }) }));
  step(section(file, 'finding', { row: findingRow, defaults: () => ({ diagnosis: live(file, 'diagnosis').at(-1)?.data.key }) })); step(section(file, 'goal', { row: r => [tx(r.data.text), [tx(r.data.target), tx(r.data.remeasure)].filter(Boolean).join(' · ')] }));
  step(section(file, 'plan', { title: t('Plan and phases', 'Plan y fases'), row: planRow, defaults: () => ({ key: 'Plan ' + (live(file, 'plan').length + 1), state: 'proposed', months: 3 }), extra: plan && editable(plan) && !plan.data.phases?.length && plan.data.start && plan.data.end > plan.data.start ? small(t('Split into 3 phases', 'Dividir en 3 fases'), e => splitPhases(e.currentTarget, file, plan)) : null }));
  step(treatments(file, () => ({ plan: key }))); step(section(file, 'supplement', { row: supplementRow, defaults: () => ({ start: plan?.data.start, end: plan?.data.end }) })); step(section(file, 'peptide', { row: peptideRow(file, false), defaults: () => ({ start: plan?.data.start, end: plan?.data.end }) })); step(section(file, 'nutrition', { row: nutritionRow }));
  step(review(file, plan)); return out;
}
const check = ([ok, text, sub], soft) => h('li', { class: ok ? 'ok' : soft ? 'soft' : 'no' }, h('span', { class: 'mark', 'aria-hidden': 'true' }), h('span', { class: 'grow' }, text, sub ? h('span', { class: 'muted block' }, sub) : null), h('span', { class: 'muted' }, ok ? t('Ready', 'Listo') : soft ? t('To check', 'Por revisar') : t('Missing', 'Falta')));
function review(file, plan) {
  const r = rules(file, plan), pub = can('plan', 'P'), drafts = PLAN_KINDS.flatMap(k => live(file, k).filter(x => x.status === 'draft' && can(k, 'P') && (!plan || (k === 'plan' ? x.id === plan.id : k === 'treatment' ? !x.data.plan || x.data.plan === plan.data.key : true))));
  return h('section', { class: 'card stack' }, h('h2', {}, t('Check and publish', 'Revisar y publicar')), h('h3', {}, t('Required', 'Obligatorio')), h('ul', { class: 'checks' }, r.must.map(x => check(x))), h('h3', {}, t('Recommended', 'Recomendado')), h('ul', { class: 'checks' }, r.advice.map(x => check(x, true))),
    pub ? [h('p', { class: 'muted' }, drafts.length ? plural(drafts.length, ['draft is ready to be published', 'borrador listo para publicarse'], ['drafts are ready to be published', 'borradores listos para publicarse']) : t('There are no drafts: everything here is already published.', 'No hay borradores: todo lo de aquí ya está publicado.')), h('div', {}, h('button', { type: 'button', class: 'btn', disabled: !r.ok || !drafts.length, onclick: () => publishAll(file, drafts) }, t('Review and publish', 'Revisar y publicar'))), r.ok ? null : h('p', { class: 'muted' }, t('Complete the required points to publish.', 'Completa los puntos obligatorios para publicar.'))]
      : h('p', { class: 'notice' }, t('Your role follows the plan here. A physician writes and publishes it.', 'Tu rol da seguimiento al plan aquí. Un médico lo escribe y lo publica.')),
    plan?.status === 'published' && can('patient', 'W') && ['in_studies', 'plan_in_progress'].includes(file.patient.state) ? h('div', { class: 'stack tight' }, h('p', { class: 'muted' }, t('The plan is published, but the patient does not see it until the state changes.', 'El plan está publicado, pero el paciente no lo ve hasta cambiar el estado.')), h('div', {}, h('button', { type: 'button', class: 'btn2', onclick: e => run(e.currentTarget, async () => { await api('PATCH', '/patients/' + file.patient.id, { state: 'plan_presented' }); say(t('State: plan presented', 'Estado: plan presentado')); await file.reload(); }) }, t('Mark as plan presented', 'Marcar como plan presentado')))) : null);
}
function publishAll(file, drafts) {
  const pick = new Map(drafts.map(r => [r.id, h('input', { type: 'checkbox', checked: true })])), msg = h('div', { class: 'stack', role: 'status' });
  const btn = h('button', { type: 'button', class: 'btn', onclick: () => run(btn, async () => {
    const chosen = drafts.filter(r => pick.get(r.id).checked), bad = []; let done = 0; if (!chosen.length) return msg.replaceChildren(h('p', { class: 'err' }, t('Choose at least one.', 'Elige al menos uno.')));
    /* The plan goes last, so the patient never opens a plan without its content. */
    for (const r of chosen) { if (r.kind === 'plan' && bad.length) { bad.push([r, t('not published because something before it failed', 'no se publicó porque algo anterior falló')]); continue; } try { await publish(r); done++; msg.replaceChildren(h('p', { class: 'muted' }, `${done} / ${chosen.length}`)); } catch (e) { bad.push([r, errText(e)]); } }
    await file.reload(); if (!bad.length) { box.close(true); const early = ['in_diagnosis', 'in_studies', 'plan_in_progress', 'candidate'].includes(file.patient.state); return say(early ? t('Published. The patient sees it when the Insider Guide marks the plan as presented.', 'Publicado. El paciente lo ve cuando la Insider Guide marque el plan como presentado.') : t('Published: the patient sees it now', 'Publicado: el paciente ya lo ve')); }
    btn.hidden = true; msg.replaceChildren(h('p', { class: 'err' }, t(`${done} published, ${bad.length} not:`, `${done} publicados, ${bad.length} no:`)), h('ul', {}, bad.map(([r, e]) => h('li', {}, `${nameOf(r)}: ${e}`))));
  }) }, t('Publish the chosen ones', 'Publicar lo elegido'));
  const box = sheet(t('Publish as physician', 'Publicar como médico'), [h('p', { class: 'muted' }, t(`You sign this publication as ${app.me.name}. Read each item before publishing.`, `Firmas esta publicación como ${app.me.name}. Lee cada elemento antes de publicar.`)), h('ul', { class: 'list' }, drafts.map(r => h('li', {}, h('label', { class: 'item-main pickline' }, pick.get(r.id), h('span', { class: 'grow' }, nameOf(r), h('span', { class: 'muted block' }, t(...KINDS[r.kind].one))))))), msg, h('div', { class: 'foot' }, h('span', { class: 'grow' }), btn)]);
}
