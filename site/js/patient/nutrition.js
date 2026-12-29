import { h, t, tx, fmtDate } from '/insider-key-prueba/js/core.js';
import { recs, now, list } from './state.js';
import { head, card, title, empty, tile, cols, live, num, calmly } from './ui.js';
import { goalText, openIndicator, scale } from './health.js';
import { shortDate } from './words.js';

const FEW = 6;
const some = (label, items, extra) => { let open = false; return live('card stack', up => [title(label, extra), items.length ? h('div', { class: 'chips' }, (open ? items : items.slice(0, FEW)).map(x => h('span', { class: 'chip' }, x)), items.length > FEW && h('button', { type: 'button', class: 'chip', 'data-k': label, 'aria-expanded': String(open), onclick: () => { open = !open; up(); } }, open ? t('show less', 'ver menos') : t(`+${items.length - FEW} more`, `+${items.length - FEW} más`))) : h('p', { class: 'muted' }, t('Your team is preparing this list.', 'Tu equipo está preparando esta lista.'))]); };

/* Body tiles only read what a study measured. */
const plain = x => [x.name?.en, x.name?.es, typeof x.name === 'string' ? x.name : ''].join(' ').toLowerCase();
const BODY = [[/muscle|m[uú]scul/, 'muscle', 'músculo'], [/body fat|fat percent|% ?fat|grasa/, 'body fat', 'grasa corporal'], [/water|agua/, 'water', 'agua']];

export default function nutrition() {
  const n = recs('nutrition').sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0], measured = recs('indicator').filter(x => x.study === 'body' && x.value !== null && x.value !== undefined && x.value !== '');
  const body = BODY.map(([re, en, es]) => [measured.find(x => re.test(plain(x)) && !/visceral/.test(plain(x))), t(en, es)]), any = body.some(x => x[0]);
  const tiles = h('div', { class: 'tiles' }, body.map(([x, label]) => { if (!x) return tile('–', label, '', t('to measure', 'por medir')); const goal = goalText(x), b = tile(num(x.value), label, x.unit, goal ? t('goal ', 'meta ') + goal : t('goal pending', 'meta pendiente')); const track = scale(x, true); if (track) b.querySelector('.mid').after(track); return h('button', { type: 'button', class: 'plain', onclick: () => openIndicator(x) }, b); }));
  const goal = tx(n?.goal), top = head(t('nutrition', 'nutrición'), t('your way of eating', 'tu forma de comer'));
  if (!n) return [top, calmly(t('Your team is preparing your nutrition plan', 'Tu equipo está preparando tu plan de nutrición'), t('Your meals by hour, what to avoid and what to prefer will be here.', 'Aquí estarán tus comidas por hora, qué evitar y qué preferir.')), any && cols([tiles])];
  const meals = [...(n.meals || [])].sort((a, b) => tx(a.time).localeCompare(tx(b.time))), until = n.avoid_until && (n.avoid_until >= now() ? t('until ', 'hasta ') : t('was until ', 'era hasta ')) + shortDate(n.avoid_until);
  let picked = 0;
  const menu = live('card stack', up => [
    title(t("Today's meals", 'Tus comidas de hoy')),
    meals.length ? h('div', { class: 'meals' }, meals.map((m, i) =>
      h('button', { type: 'button', 'data-k': 'meal' + i, 'aria-pressed': String(picked === i), onclick: () => { picked = i; up(); } },
        h('span', { class: 'num block' }, tx(m.time) || '–'), tx(m.name)))) :
      empty(t('Your team is preparing your meals', 'Tu equipo está preparando tus comidas')),
    meals.length > 0 && h('div', { class: 'meal-detail fade', 'aria-live': 'polite' },
      h('h2', {}, tx(meals[picked].name)), list(meals[picked].text).map(x => h('p', {}, x)))
  ]);
  return [top, h('div', { class: 'stack rise sections' },
    (goal || any) && card('nutrition-goal', goal && h('p', { class: 'label' }, t('your goal', 'tu objetivo')),
      goal && h('p', { class: 'mid' }, goal), any && tiles),
    menu,
    h('div', { class: 'pair' }, some(t('avoid', 'evita'), list(n.avoid), until), some(t('prefer', 'prefiere'), list(n.prefer))),
    (tx(n.hydration) || list(n.notes).length > 0 || n.next_visit) && h('div', { class: 'tiles' },
      tx(n.hydration) && card('', h('p', { class: 'label' }, t('hydration', 'hidratación')), h('p', { class: 'lead' }, tx(n.hydration))),
      list(n.notes).length > 0 && card('', h('p', { class: 'label' }, t('notes from your team', 'notas de tu equipo')), list(n.notes).map(x => h('p', {}, x))),
      n.next_visit && card('', h('p', { class: 'label' }, t('next nutrition visit', 'próxima cita de nutrición')), h('p', { class: 'lead' }, fmtDate(n.next_visit)))) )];
}
