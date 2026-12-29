import { h, t, tx, bar, toast, wave } from '/insider-key-prueba/js/core.js';
import { S, recs, now, sees, plan, progress, upcoming, dueToday, treatments, marked, mark, itemOf, between, why } from './state.js';
import { card, cols, gauge, icon, link, live, chips } from './ui.js';
import { write } from './me.js';
import { longDate, moment, MOMENTS, visitState } from './words.js';

const hello = () => { const hour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', hour: 'numeric', hourCycle: 'h23' }).format(new Date()); return hour < 12 ? t('good morning', 'buenos días') : hour < 19 ? t('good afternoon', 'buenas tardes') : t('good evening', 'buenas noches'); };
export const firstName = () => tx(S.my.patient.preferred) || tx(S.my.patient.name).split(' ')[0];

/* Before the plan exists: where the person is, without inventing a percentage. */
const STEPS = [['Your diagnosis', 'Tu diagnóstico', 'in_diagnosis'], ['Your studies', 'Tus estudios', 'in_studies'], ['Your plan', 'Tu plan', 'plan_in_progress plan_presented deciding'], ['Your Longevity Journey', 'Tu Longevity Journey', 'active closing renewing']];
function path() {
  const at = Math.max(0, STEPS.findIndex(x => x[2].split(' ').includes(S.my.patient.state))), last = at === 3;
  return card('path', h('p', { class: 'label num' }, t(`step ${at + 1} of 4`, `paso ${at + 1} de 4`)), h('p', { class: 'mid' }, t(...STEPS[at])),
    h('p', { class: 'muted' }, last ? treatments().length || recs('supplement').length ? t('Your plan is ready to read. Your team will confirm your dates and progress.', 'Tu plan ya está listo para leer. Tu equipo confirmará tus fechas y tu avance.') : t('Your team is preparing the treatments of your plan. You will see them here as soon as they are ready.', 'Tu equipo está preparando los tratamientos de tu plan. Los verás aquí en cuanto estén listos.') : t('Your team is working on this. The next step opens here on its own.', 'Tu equipo está trabajando en esto. El siguiente paso se abre aquí solo.')),
    h('ol', {}, STEPS.map((x, i) => h('li', { class: i < at ? 'past' : i === at ? 'at' : null, 'aria-current': i === at ? 'step' : null }, bar(i <= at ? 1 : 0), h('span', { class: 'small' }, t(...x))))));
}

export function nextVisit() {
  const a = upcoming()[0];
  if (!a) return null;
  const days = between(now(), a.date), when = days === 0 ? t('today', 'hoy') : days === 1 ? t('tomorrow', 'mañana') : t(`in ${days} days`, `en ${days} días`);
  return h('button', { type: 'button', class: 'card go stack', onclick: () => S.go('visits', a.date) }, h('span', { class: 'grow' }, h('span', { class: 'label' }, t('next visit', 'próxima cita') + ' · ' + when), h('span', { class: 'lead' }, tx(a.treatment)), h('span', { class: 'muted' }, longDate(a.date), a.with && ' · ' + t('with ', 'con ') + tx(a.with), a.time && ' · ' + a.time, ' · ' + visitState(a.state || 'to_confirm'))), h('span', { class: 'btn' }, t('See my visits', 'Ver mis citas')));
}

function routine() {
  const items = recs('supplement').filter(dueToday).sort((a, b) => MOMENTS.indexOf(a.time) - MOMENTS.indexOf(b.time));
  if (!items.length) return null;
  const done = new Set(items.filter(x => marked(itemOf(x))).map(x => x.id)), count = h('span', { class: 'label num', 'aria-live': 'polite' }), say = () => { count.textContent = t(`${done.size} of ${items.length} done`, `${done.size} de ${items.length} listos`); };
  say();
  const moments = [...new Set(items.map(x => x.time || 'any'))];
  let picked = moments[0];
  function row(x) {
    const b = h('button', {
      type: 'button', class: 'tick', 'data-k': 'r' + x.id, 'aria-label': tx(x.name) + ' · ' + tx(x.dose),
      'aria-pressed': String(done.has(x.id)), onclick: async () => {
        const on = !done.has(x.id), show = v => {
          v ? done.add(x.id) : done.delete(x.id);
          b.setAttribute('aria-pressed', String(v)); say();
        };
        show(on); b.disabled = true;
        try { await mark(itemOf(x), on); if (on) wave(b); } catch (e) { show(!on); toast(why(e)); }
        b.disabled = false; b.focus({ preventScroll: true });
      }
    }, h('span', { class: 'round' }, icon('check')));
    return h('li', { class: 'task' }, b, h('details', { class: 'fold' },
      h('summary', {}, h('span', {}, h('span', { class: 'lead block' }, tx(x.name)), h('span', { class: 'muted block' }, tx(x.dose) || moment(x.time)))),
      h('p', {}, [x.time && moment(x.time), tx(x.why), x.end && t('until ', 'hasta ') + longDate(x.end)].filter(Boolean).join(' · ') || tx(x.name))));
  }
  const tabs = moments.map(k => [k, [icon(k === 'night' || k === 'morning' ? k : 'today'), k === 'any' ? t('Today', 'Hoy') : moment(k)]]);
  const lists = moments.map(k => h('ul', { class: 'rows' }, items.filter(x => (x.time || 'any') === k).map(row)));
  return card('routine stack', h('div', { class: 'between' }, h('h2', {}, t("Today's plan", 'Tu plan del día')), count),
    live('stack', up => {
      lists.forEach((list, i) => { list.hidden = moments[i] !== picked; });
      return [chips(tabs, picked, k => { picked = k; up(); }, t('Time', 'Momento')), ...lists];
    }));
}

export default function today() {
  const p = plan(), go = progress(), hi = hello() + ', ';
  const top = h('header', { class: 'head' }, h('div', { class: 'head-t' }, h('p', { class: 'label' }, longDate(now()).toLowerCase()), h('h1', { tabindex: '-1' }, hi, h('button', { type: 'button', class: 'name', 'aria-label': firstName() + ' · ' + t('open my profile', 'abrir mi perfil'), onclick: () => S.go('me') }, firstName()))));
  const facts = [];
  if (go?.total && sees('plan')) facts.push(t(`${go.done} of ${go.total} sessions`, `${go.done} de ${go.total} sesiones`));
  if (p?.start && p.end && sees('plan')) { const all = between(p.start, p.end) + 1, n = between(p.start, now()) + 1; facts.push(n < 1 ? t(`${1 - n} days to start`, `faltan ${1 - n} días para empezar`) : t(`day ${Math.min(n, all)} of ${all}`, `día ${Math.min(n, all)} de ${all}`)); }
  const phase = p?.phases?.find(x => x.start <= now() && (!x.end || x.end >= now()));
  const main = go && sees('plan') ? card('journey',
    gauge('today', go.value, { label: t('your progress', 'tu avance'), sub: facts.at(-1) || t('one step at a time', 'un paso a la vez') }),
    h('div', { class: 'stack' }, h('p', { class: 'label' }, t('your Longevity Journey', 'tu Longevity Journey')),
      h('p', { class: 'mid' }, tx(phase?.name) || (phase ? t('Phase ', 'Fase ') + (p.phases.indexOf(phase) + 1) : tx(p?.name))),
      facts.length > 1 && h('p', { class: 'muted' }, facts[0]),
      tx(phase?.focus) && h('p', { class: 'lead' }, tx(phase.focus)),
      h('button', { class: 'link', type: 'button', onclick: () => S.go('plan') }, t('See my plan', 'Ver mi plan')))) : path();
  const visit = nextVisit(), home = recs('supplement').length, more = [!go && sees('plan') && (home > 0 || treatments().length > 0) && link(t('See my plan', 'Ver mi plan'), home ? t('Treatments, supplements and habits', 'Tratamientos, suplementos y hábitos') : t('Treatments and phases', 'Tratamientos y fases'), () => S.go('plan'), 'tplan'), !visit && sees('visits') && link(t('No visits scheduled', 'Sin citas agendadas'), t('Your Insider Guide will write to you to choose a day', 'Tu Insider Guide te escribe para elegir el día'), () => S.go('visits'), 'tvisits'), link(t('Ask my team', 'Preguntar a mi equipo'), t('They read and answer here', 'Leen y responden aquí'), () => write(t('Ask my team', 'Preguntar a mi equipo')), 'task')];
  return [top, cols([main], [visit, sees('routine') && routine(), card('quick', h('ul', { class: 'rows' }, more))])];
}
