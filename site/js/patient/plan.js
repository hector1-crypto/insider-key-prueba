import { h, t, tx, bar, fmtDate, modal } from '/insider-key-prueba/js/core.js';
import { counted, dueOn } from '/insider-key-prueba/js/routine.js';
import { S, recs, sees, diagnoses, upcoming, now, add, dow, plan, treatments, progress, marked, mark, itemOf, between, nameOf, act, list, send } from './state.js';
import { head, card, title, empty, cols, gauge, icon, fold, calmly, ask, area, urgent, num } from './ui.js';
import { areaName, planState, shortDate, moment, MOMENTS } from './words.js';

const collapsed = new Set();
const AREAS = ['aesthetic', 'regenerative', 'dermocosmetic', 'biohacking', 'other'];
const span = (a, b, said) => (a && b ? `${shortDate(a)} – ${shortDate(b)}` : [a && t('since ', 'desde el ') + shortDate(a), b ? t('until ', 'hasta el ') + shortDate(b) : said].filter(Boolean).join(' · ') || t('dates pending', 'fechas pendientes'));

function phases(p) {
  const items = p.phases || [];
  if (!items.length) return null;
  const current = items.findIndex(x => x.start && x.start <= now() && (!x.end || x.end >= now()));
  return h('section', { class: 'stack phases' }, title(t('Plan phases', 'Fases del plan')),
    h('ol', { class: 'phase-list' }, items.map((x, i) => {
      const here = i === current;
      return h('li', { class: 'card phase-body', 'aria-current': here ? 'step' : null },
        h('p', { class: 'label' }, t('Phase ', 'Fase ') + (i + 1), here && t(' · You are here', ' · Estás aquí')),
        tx(x.name) && h('h3', {}, tx(x.name)),
        (x.start || x.end) && h('p', { class: 'muted' }, span(x.start, x.end)),
        here && x.end && bar((between(x.start, now()) + 1) / (between(x.start, x.end) + 1)),
        tx(x.focus) && h('p', {}, tx(x.focus)));
    })));
}

const sessions = n => (n === 1 ? t('1 session', '1 sesión') : t(`${n} sessions`, `${n} sesiones`));
function treatment(x, showVisit = true) {
  const known = counted([x]), total = +x.sessions || 0, done = Math.min(+x.done || 0, total), next = showVisit && upcoming().filter(a => tx(a.treatment) === tx(x.name))[0];
  return h('li', {}, h('button', { type: 'button', class: 'line', onclick: () => modal(tx(x.name),
    h('p', { class: 'label num' }, areaName(x.area) + ' · ' + (total ? known ? t(`${done} of ${total} sessions`, `${done} de ${total} sesiones`) : sessions(total) + ' · ' + t('progress to confirm', 'avance por confirmar') : t('sessions pending', 'sesiones por definir'))),
    known && total > 0 && total <= 24 && h('div', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => h('i', { class: i < done ? 'on' : null }))),
    fact(t('before', 'antes'), x.before, t('No special preparation noted.', 'Sin preparación especial anotada.')), fact(t('after', 'después'), x.after, t('Your team will tell you at your visit.', 'Tu equipo te lo dice en tu cita.')),
    x.with && fact(t('with', 'con'), x.with), next && h('button', { type: 'button', class: 'btn', onclick: e => { e.target.closest('dialog').close(); S.go('visits', next.date); } }, t('See my visit of ', 'Ver mi cita del ') + shortDate(next.date))) },
    h('span', { class: 'grow' }, tx(x.name),
      x.month != null && h('span', { class: 'muted block' }, typeof x.month === 'number' ? t('Month ', 'Mes ') + x.month : tx(x.month)),
      next && h('span', { class: 'muted block' }, fmtDate(next.date))),
    h('span', { class: 'num muted' }, total ? (known ? `${done}/${total}` : sessions(total)) : t('to define', 'por definir')), icon('right')));
}
export const fact = (label, text, none) => h('div', {}, h('p', { class: 'label' }, label), ...(list(text).length ? list(text) : [none]).filter(Boolean).map(x => h('p', {}, x)));

function areas() {
  const all = treatments(), used = AREAS.map(a => [a, all.filter(x => (AREAS.includes(x.area) ? x.area : 'other') === a)]).filter(x => x[1].length);
  if (!used.length) return card('', title(t('your treatments', 'tus tratamientos')), empty(t('Your team is preparing your treatments', 'Tu equipo está preparando tus tratamientos'), t('Each one will show its sessions, what to do before and after.', 'Cada uno mostrará sus sesiones, qué hacer antes y después.')));
  return h('section', { class: 'stack' }, title(t('your treatments', 'tus tratamientos')), h('ul', { class: 'areas' }, used.map(([a, l]) => {
    const total = l.reduce((n, x) => n + (+x.sessions || 0), 0), done = l.reduce((n, x) => n + Math.min(+x.done || 0, +x.sessions || 0), 0), box = h('ul', { class: 'inner', id: 'area-' + a, hidden: collapsed.has(a) }, l.map(x => treatment(x)));
    const b = h('button', { type: 'button', class: 'area', 'data-k': 'a' + a, 'aria-expanded': String(!box.hidden), 'aria-controls': 'area-' + a, onclick: () => { box.hidden = !box.hidden; box.hidden ? collapsed.add(a) : collapsed.delete(a); b.setAttribute('aria-expanded', String(!box.hidden)); } },
      h('span', { class: 'between' }, h('span', {}, h('i', { class: 'lamp', 'aria-hidden': 'true' }), areaName(a)), h('span', { class: 'num' }, counted(l) ? done + '/' + total : total ? sessions(total) : '')), counted(l) && bar(total ? done / total : 0));
    return h('li', { class: 'card', 'data-area': a }, b, box);
  })));
}

function peptide(x) {
  const both = typeof x.indicated === 'number' && typeof x.applied === 'number', left = both ? Math.max(0, x.indicated - x.applied) : null, mine = recs('log').filter(l => l.done && l.item === itemOf(x)).length, today = marked(itemOf(x)), react = recs('reaction').filter(r => r.peptide === nameOf(x)).at(-1);
  const due = today || dueOn({ ...x, dose: x.scheme }, plan(), now()), facts = [[t('indicated', 'indicados'), x.indicated], [t('applied', 'aplicados'), x.applied], [t('delivered', 'entregados'), x.delivered], [t('pending', 'pendientes'), left]].filter(([, v]) => v !== null && v !== undefined && v !== '');
  const kind = { syringe: t('syringe', 'jeringa'), vial: t('vial', 'vial') }[x.presentation];
  return card('peptide-card', title(tx(x.name), kind),
    (x.start || x.end) && h('p', { class: 'muted' }, span(x.start, x.end)), tx(x.scheme) && h('p', { class: 'muted' }, tx(x.scheme)),
    facts.length > 0 && h('dl', { class: 'four' }, facts.map(([k, v]) => h('div', {}, h('dt', { class: 'label' }, k), h('dd', { class: (typeof v === 'number' ? 'mid' : 'small') + ' num' }, num(v))))),
    !due && h('p', { class: 'lead' }, x.end && x.end < now() ? t('Its dates have ended. Ask your team before you apply more.', 'Sus fechas ya terminaron. Pregunta a tu equipo antes de aplicar más.') : x.start && x.start > now() ? t('Starts on ', 'Empieza el ') + shortDate(x.start) : t('Not for today. Your team will tell you which day to apply it.', 'No es para hoy. Tu equipo te dirá qué día aplicarlo.')),
    x.next_delivery && h('p', { class: 'muted' }, t('next delivery: ', 'próxima entrega: ') + fmtDate(x.next_delivery)),
    mine > 0 && h('p', { class: 'muted' }, t(`${mine} marked by you`, `${mine} marcadas por ti`) + (today ? ' · ' + t('today is marked', 'la de hoy ya está') : '') + '. ' + t('Your team updates the count.', 'Tu equipo actualiza la cuenta.')),
    react && h('p', { class: 'muted small' }, t('Reaction reported. Your team can see it.', 'Reacción reportada. Tu equipo ya la puede ver.')),
    h('div', { class: 'actions' },
      due && h('button', { type: 'button', class: today ? 'btn2' : 'btn', 'data-k': 'm' + x.id, onclick: e => act(e.currentTarget, () => mark(itemOf(x), !today), today ? t('Mark removed', 'Marca quitada') : t('Application marked', 'Aplicación marcada')) }, today ? t('Undo mark', 'Quitar marca') : t('Mark application', 'Marcar aplicación')),
      h('button', { type: 'button', class: 'btn2', onclick: () => modal(tx(x.name) + ' · ' + t('how to', 'cómo se aplica'), ...(list(x.how_to).length ? list(x.how_to).flatMap(y => y.split('\n')).filter(Boolean).map(y => h('p', {}, y)) : [h('p', {}, t('Your team has not written the steps yet. Ask them before you apply it.', 'Tu equipo aún no escribe los pasos. Pregúntales antes de aplicarlo.'))]), urgent()) }, t('How to', 'Cómo se aplica')),
      h('button', { type: 'button', class: 'btn2', onclick: () => ask(t('Report a reaction', 'Reportar una reacción'), tx(x.name), [area('text', t('What did you feel, and since when?', '¿Qué sentiste y desde cuándo?')), urgent()], t('Send to my team', 'Enviar a mi equipo'), f => send('reaction', { text: f.text, peptide: nameOf(x) }), t('Your team has it', 'Tu equipo ya lo tiene')) }, t('I had a reaction', 'Tuve una reacción'))));
}

function daily(type, name) {
  const l = recs('supplement').filter(x => (x.type || 'supplement') === type && (!x.end || x.end >= now())).sort((a, b) => MOMENTS.indexOf(a.time) - MOMENTS.indexOf(b.time));
  if (!l.length) return null;
  const skin = type === 'skincare', week = Array.from({ length: 7 }, (_, i) => add(now(), i - dow(now())));
  const schedule = x => {
    const due = week.filter(d => dueOn(x, plan(), d));
    if (!due.length) return null;
    return h('span', { class: 'schedule-dots', role: 'img', 'aria-label': due.map(d => fmtDate(d, { weekday: 'long' })).join(', ') },
      week.map(d => h('span', { 'aria-hidden': 'true', class: d === now() ? 'current' : '' },
        fmtDate(d, { weekday: 'short' }).slice(0, 2), h('i', { class: due.includes(d) ? 'due' : '' }))));
  };
  const box = fold(name, l.length, h('ul', { class: skin ? 'products' : 'rows' }, l.map(x => h('li', { class: 'supp daily' },
    h('div', {}, h('p', { class: 'lead' }, tx(x.name)),
      h('p', { class: 'muted' }, [tx(x.dose), x.time && moment(x.time), x.start && t('from ', 'desde ') + fmtDate(x.start), x.end && t('until ', 'hasta ') + fmtDate(x.end)].filter(Boolean).join(' · ')),
      tx(x.why) && h('p', { class: 'small muted' }, tx(x.why))), !skin && schedule(x)))));
  box.open = true;
  return box;
}

/* Only the plans returned for this account. Reading a past plan never changes
   the current phase, the routine, or the visit used by Today. */
function otherPlans(current) {
  const others = recs('plan').filter(p => p.id !== current.id && p.state !== 'cancelled');
  if (!others.length) return null;
  const items = recs('treatment');
  return h('section', { class: 'stack other-plans' }, title(t('Other plans', 'Otros planes'), others.length),
    others.map(p => {
      const linked = items.filter(x => x.plan && x.plan === p.key);
      const heading = [...new Set([p.key, tx(p.name), planState(p.state)].filter(Boolean))].join(' · ');
      return fold(heading, null, h('div', { class: 'stack' },
        h('p', { class: 'muted' }, span(p.start, p.end, tx(p.ends_label))),
        p.months != null && fact(t('Months', 'Meses'), String(p.months)),
        p.progress_reported != null && fact(t('Progress noted by your clinic', 'Avance anotado por tu clínica'), String(p.progress_reported)),
        p.objectives?.length > 0 && fact(t('Objectives', 'Objetivos'), p.objectives),
        p.phases?.length > 0 && h('ol', { class: 'rows' }, p.phases.map((x, i) =>
          h('li', { class: 'supp' }, h('h3', {}, [t('Phase ', 'Fase ') + (i + 1), tx(x.name)].filter(Boolean).join(' · ')),
            h('p', { class: 'muted' }, span(x.start, x.end)), tx(x.focus) && h('p', {}, tx(x.focus))))),
        linked.length > 0 && h('div', {}, title(t('Treatments', 'Tratamientos')),
          h('ul', { class: 'rows' }, linked.map(x => treatment(x, false))))));
    }));
}

function overview(p, go) {
  if (!p && !go) return null;
  const dates = p && span(p.start, p.end, tx(p.ends_label));
  const objectives = p?.objectives || [];
  return card('plan-overview',
    go && gauge('plan', go.value, { label: t('your progress', 'tu avance'), sub: 'Longevity Journey' }),
    h('div', { class: 'stack' },
      h('div', { class: 'chips' },
        p && h('span', { class: 'chip' }, planState(p.state)),
        p?.months != null && h('span', { class: 'chip' }, t(`${p.months} months`, `${p.months} meses`)),
        go?.total ? h('span', { class: 'chip' }, t(`${go.done} of ${go.total} sessions`, `${go.done} de ${go.total} sesiones`)) : null),
      p && h('h2', {}, tx(p.name) || p.key),
      dates && h('p', { class: 'muted' }, dates),
      go && !go.total && h('p', { class: 'muted' }, t('Progress noted by your clinic', 'Avance anotado por tu clínica')),
      !go && treatments().some(x => +x.sessions) && h('p', { class: 'muted' }, t('Your team will confirm how many sessions you have done.', 'Tu equipo confirmará cuántas sesiones llevas.')),
      !go && tx(p?.progress_reported) && h('p', { class: 'muted' }, t('Progress noted by your clinic: ', 'Avance anotado por tu clínica: ') + tx(p.progress_reported)),
      objectives.length > 0 && h('div', { class: 'objectives' },
        h('h3', {}, t('What we want to achieve', 'Lo que queremos lograr')),
        h('ul', { class: 'prep' }, objectives.map(x => h('li', {}, tx(x)))))));
}

function healthContext() {
  if (!sees('health')) return null;
  const goals = recs('goal'), findings = recs('finding'), summary = tx(diagnoses()[0]?.conclusion);
  if (!goals.length && !findings.length && !summary) return null;
  const goalsBox = goals.length && fold(t('Health goals', 'Metas de salud'), goals.length,
    h('ul', { class: 'rows' }, goals.map(x => h('li', { class: 'supp goal-row' },
      h('h3', {}, tx(x.text)),
      tx(x.target) && h('p', {}, t('Goal: ', 'Meta: ') + tx(x.target)),
      tx(x.remeasure) && h('p', { class: 'muted' }, t('Measure again: ', 'Volver a medir: ') +
        (/^\d{4}-\d{2}-\d{2}$/.test(tx(x.remeasure)) ? fmtDate(tx(x.remeasure)) : tx(x.remeasure)))))));
  if (goalsBox) goalsBox.open = goals.length <= 10;
  return h('div', { class: 'stack' },
    summary && card('', title(t('Your diagnosis', 'Tu diagnóstico')), h('p', {}, summary)),
    goalsBox || null,
    findings.length > 0 && h('div', { class: 'stack' }, title(t('Findings and care', 'Hallazgos y cuidados'), findings.length),
      h('div', { class: 'finding-list' }, findings.map(x => {
        const box = fold(tx(x.title), null, tx(x.text) && h('p', {}, tx(x.text)),
          tx(x.attends) && fact(t('What your plan does', 'Qué hace tu plan'), x.attends));
        box.classList.add('finding-row');
        return box;
      }))),
    h('button', { type: 'button', class: 'btn2', onclick: () => S.go('health') }, t('See Health', 'Ver Salud')));
}

function followUp() {
  const visits = sees('visits') ? upcoming() : [];
  const n = sees('nutrition') && recs('nutrition').sort((a,b) => (b.created_at || '').localeCompare(a.created_at || ''))[0];
  if (!visits.length && !n) return null;
  return h('div', { class: 'pair' },
    visits.length > 0 && card('stack', title(t('Upcoming visits', 'Próximas citas'), visits.length),
      h('ul', { class: 'rows' }, visits.map(a => h('li', { class: 'plan-visit' },
        h('button', { type: 'button', class: 'line', onclick: () => S.go('visits', a.date) },
          h('span', { class: 'grow' }, tx(a.treatment), h('span', { class: 'muted block' }, [fmtDate(a.date), a.time].filter(Boolean).join(' · '))), icon('right')))))),
    n && card('stack plan-nutrition', title(t('Nutrition', 'Nutrición')),
      tx(n.goal) && h('p', {}, tx(n.goal)),
      tx(n.hydration) && fact(t('Hydration', 'Hidratación'), n.hydration),
      n.next_visit && fact(t('Nutrition visit', 'Cita de nutrición'), fmtDate(n.next_visit)),
      h('button', { type: 'button', class: 'btn2', onclick: () => S.go('nutrition') }, t('See nutrition plan', 'Ver plan de nutrición'))));
}

export default function planPage() {
  const p = plan(), go = progress(), peps = sees('peptides') ? recs('peptide') : [];
  const home = sees('routine') && recs('supplement').length > 0;
  const top = head(p ? [p.key, planState(p.state)].filter(Boolean).join(' · ') : t('your plan', 'tu plan'), t('your Longevity Journey', 'tu Longevity Journey'));
  const emptyPlan = !p && !go && !peps.length && !home && !treatments().length;
  const caution = home && ['paused', 'finished'].includes(p?.state) && h('p', { class: 'muted aside' },
    p.state === 'paused' ? t('Your plan is paused. Ask your team before you continue any of this.', 'Tu plan está en pausa. Pregunta a tu equipo antes de seguir con esto.') :
      t('This is from your finished plan. Ask your team before you continue any of this.', 'Esto es de tu plan terminado. Pregunta a tu equipo antes de seguir con esto.'));
  return [top, cols([
    emptyPlan && calmly(t('Your team is preparing your plan', 'Tu equipo está preparando tu plan'), t('When your doctor presents it, you will see here its phases, treatments and dates.', 'Cuando tu doctor te lo presente, verás aquí sus fases, tratamientos y fechas.')),
    overview(p, go), p && phases(p), !emptyPlan && areas(), followUp(),
    !emptyPlan && !peps.length && !home && sees('routine') && h('p', { class: 'muted aside' }, t('Your care at home will appear here when your doctor indicates it.', 'Tu cuidado en casa aparecerá aquí cuando tu doctor lo indique.')),
    caution,
    peps.length > 0 && h('div', { class: 'stack' }, title(t('Peptides', 'Péptidos'), peps.length),
      h('div', { class: 'peptide-list' }, peps.map(peptide))),
    home && daily('supplement', t('Supplements', 'Suplementos')),
    home && daily('skincare', 'Skincare'), home && daily('habit', t('Habits', 'Hábitos')),
    p && otherPlans(p), healthContext()
  ])];
}
