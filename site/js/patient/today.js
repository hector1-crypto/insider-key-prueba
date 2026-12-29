import { h, t, tx, bar, toast, wave } from '/insider-key-prueba/js/core.js';
import { S, recs, now, sees, plan, progress, upcoming, onDay, marked, mark, itemOf, between, why } from './state.js';
import { head, card, title, empty, tile, cols, gauge, icon } from './ui.js';
import { longDate, moment, MOMENTS, visitState } from './words.js';

const hello = () => { const hour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', hour: 'numeric', hourCycle: 'h23' }).format(new Date()); return hour < 12 ? t('good morning', 'buenos días') : hour < 19 ? t('good afternoon', 'buenas tardes') : t('good evening', 'buenas noches'); };
export const firstName = () => tx(S.my.patient.preferred) || tx(S.my.patient.name).split(' ')[0];

/* Before the plan exists: where the person is, without inventing a percentage. */
const STEPS = [['Your diagnosis', 'Tu diagnóstico', 'in_diagnosis'], ['Your studies', 'Tus estudios', 'in_studies'], ['Your plan', 'Tu plan', 'plan_in_progress plan_presented deciding'], ['Your Longevity Journey', 'Tu Longevity Journey', 'active closing renewing']];
function path() {
  const at = Math.max(0, STEPS.findIndex(x => x[2].split(' ').includes(S.my.patient.state))), last = at === 3;
  return card('path', h('p', { class: 'label num' }, t(`step ${at + 1} of 4`, `paso ${at + 1} de 4`)), h('p', { class: 'mid' }, t(...STEPS[at])),
    h('p', { class: 'muted' }, last ? t('Your team is preparing the treatments of your plan. You will see them here as soon as they are ready.', 'Tu equipo está preparando los tratamientos de tu plan. Los verás aquí en cuanto estén listos.') : t('Your team is working on this. The next step opens here on its own.', 'Tu equipo está trabajando en esto. El siguiente paso se abre aquí solo.')),
    h('ol', {}, STEPS.map((x, i) => h('li', { class: i < at ? 'past' : i === at ? 'at' : null, 'aria-current': i === at ? 'step' : null }, bar(i <= at ? 1 : 0), h('span', { class: 'small' }, t(...x))))));
}

export function nextVisit() {
  const a = upcoming()[0];
  if (!a) return card('', title(t('next visit', 'próxima cita')), h('p', { class: 'muted' }, t('You have no visits scheduled. Your Insider Guide will write to you to choose a day.', 'No tienes citas agendadas. Tu Insider Guide te escribe para elegir el día.')));
  const days = between(now(), a.date), when = days === 0 ? t('today', 'hoy') : days === 1 ? t('tomorrow', 'mañana') : t(`in ${days} days`, `en ${days} días`);
  return h('button', { type: 'button', class: 'card go', onclick: () => S.go('visits', a.date) }, h('span', { class: 'grow' }, h('span', { class: 'label' }, t('next visit', 'próxima cita') + ' · ' + when), h('span', { class: 'lead' }, tx(a.treatment)), h('span', { class: 'muted' }, longDate(a.date), a.time && ' · ' + a.time, ' · ' + visitState(a.state || 'to_confirm'))), icon('right'));
}

function routine() {
  const items = recs('supplement').filter(x => (!x.start || x.start <= now()) && (!x.end || x.end >= now()) && onDay(x.days, now())).sort((a, b) => MOMENTS.indexOf(a.time) - MOMENTS.indexOf(b.time));
  if (!items.length) return card('', title(t("today's routine", 'tu rutina de hoy')), empty(t('Your routine will appear here', 'Tu rutina aparecerá aquí'), t('Supplements, skincare and habits, once your team adds them.', 'Suplementos, skincare y hábitos, cuando tu equipo los agregue.')));
  const done = new Set(items.filter(x => marked(itemOf(x))).map(x => x.id)), count = h('span', { class: 'label num', 'aria-live': 'polite' }), say = () => { count.textContent = t(`${done.size} of ${items.length} done`, `${done.size} de ${items.length} listos`); };
  say();
  return card('', h('div', { class: 'between' }, h('h2', {}, t("today's routine", 'tu rutina de hoy')), count), h('ul', { class: 'rows' }, items.map(x => {
    const b = h('button', { type: 'button', class: 'tick', 'data-k': 'r' + x.id, 'aria-pressed': String(done.has(x.id)), onclick: async () => {
      const on = !done.has(x.id), show = v => { v ? done.add(x.id) : done.delete(x.id); b.setAttribute('aria-pressed', String(v)); say(); };
      show(on); b.disabled = true;
      try { await mark(itemOf(x), on); if (on) wave(b); } catch (e) { show(!on); toast(why(e)); }
      b.disabled = false; b.focus({ preventScroll: true });
    } }, h('span', { class: 'round' }, icon('check')), h('span', { class: 'grow' }, h('span', { class: 'lead' }, tx(x.name)), h('span', { class: 'muted' }, [tx(x.dose), x.time && moment(x.time)].filter(Boolean).join(' · '))));
    return h('li', {}, b);
  })));
}

export default function today() {
  const p = plan(), go = progress(), hi = hello() + ', ';
  const top = h('header', { class: 'head' }, h('div', { class: 'head-t' }, h('p', { class: 'label' }, longDate(now()).toLowerCase()), h('h1', { tabindex: '-1' }, hi, h('button', { type: 'button', class: 'name', 'aria-label': firstName() + ' · ' + t('open my profile', 'abrir mi perfil'), onclick: () => S.go('me') }, firstName()))));
  const main = go && sees('plan') ? gauge('today', go.value, { label: t('of your Longevity Journey', 'de tu Longevity Journey'), sub: p?.state === 'proposed' ? t('your plan is ready to start', 'tu plan está listo para empezar') : t('one step at a time', 'un paso a la vez') }) : path();
  const facts = [];
  if (go?.total && sees('plan')) facts.push(tile(go.done, t(`of ${go.total} sessions`, `de ${go.total} sesiones`)));
  if (p?.start && p.end && sees('plan')) { const all = between(p.start, p.end) + 1, n = between(p.start, now()) + 1; facts.push(n < 1 ? tile(1 - n, t('days to start', 'días para empezar')) : tile(Math.min(n, all), t(`day of ${all}`, `día de ${all}`))); }
  const visits = upcoming(); if (visits.length) facts.push(tile(visits.length, visits.length === 1 ? t('visit ahead', 'cita próxima') : t('visits ahead', 'citas próximas')));
  const watch = h('div', { class: 'watch' }, icon('watch'), h('div', {}, h('p', {}, t('Connect your watch or ring', 'Conecta tu reloj o anillo')), h('p', { class: 'muted small' }, t('Coming soon: your sleep, heart rhythm and rest will live here.', 'Próximamente: aquí verás tu sueño, tu ritmo y tu descanso.'))));
  return [top, cols([main, facts.length > 0 && h('div', { class: 'tiles' }, facts)], [nextVisit(), sees('routine') && routine(), watch])];
}
