import { h, s, t, tx, fmtDate, status, STATUS, modal } from '/insider-key-prueba/js/core.js';
import { recs, diagnoses } from './state.js';
import { calm, head, card, title, empty, cols, icon, live, chips, spark, num, fileLink } from './ui.js';
import { diagnosisName, studyTab, studyState, system } from './words.js';
import { fact } from './plan.js';

let filter = 'all', tab = null, at = 0, more = false;
const ORDER = ['priority', 'important', 'improve', 'optimal', 'review'], TABS = ['labs', 'gut', 'body', 'skin', 'epigenetic', 'age'];
const STUDY = { labs: 'labs', gut: 'gut', inbody: 'body', skin: 'skin', epigenetic: 'epigenetic', epigenetic_report: 'epigenetic', biological_age: 'age' };
const level = x => (STATUS[x.status] ? x.status : 'review');
const levelName = k => (k === 'review' ? t('Pending review', 'Por revisar') : t(...STATUS[k]));
const isNum = v => typeof v === 'number' && Number.isFinite(v);

/* Earlier values plus the current one, oldest first. */
export function points(x) {
  const l = [...(x.series || [])].filter(p => isNum(p.value)).sort((a, b) => (a.date || a.key || '').localeCompare(b.date || b.key || '')), end = l.at(-1);
  if (isNum(x.value) && !(end && (x.date ? l.some(p => p.date === x.date) : end.value === x.value))) l.push({ key: t('now', 'hoy'), date: x.date, value: x.value });
  return l;
}
export const goalText = x => tx(x.optimal) || (isNum(x.optimal_min) && isNum(x.optimal_max) ? `${num(x.optimal_min)} – ${num(x.optimal_max)}` : isNum(x.optimal_min) ? `≥ ${num(x.optimal_min)}` : isNum(x.optimal_max) ? `≤ ${num(x.optimal_max)}` : '');
/* Closer or farther only when an optimal range exists; otherwise it just says it changed. */
function move(x) {
  const l = points(x); if (l.length < 2) return null;
  const [a, b] = l.slice(-2).map(p => p.value), lo = x.optimal_min, hi = x.optimal_max, off = v => (isNum(lo) && v < lo ? lo - v : isNum(hi) && v > hi ? v - hi : 0);
  return { a, b, k: !isNum(lo) && !isNum(hi) ? (a === b ? 'same' : 'changed') : off(b) < off(a) ? 'closer' : off(b) > off(a) ? 'away' : 'same' };
}
const MOVE = { closer: ['closer to your range', 'más cerca de tu rango'], away: ['needs attention', 'necesita atención'], same: ['steady', 'estable'], changed: ['changed', 'cambió'] };

function scale(x) {
  const lo = x.optimal_min, hi = x.optimal_max; if (!isNum(x.value) || (!isNum(lo) && !isNum(hi))) return null;
  const a = isNum(lo) ? lo : Math.min(0, x.value), b = isNum(hi) ? hi : Math.max(x.value, lo * 1.5), pad = (b - a || Math.abs(b) || 1) * .45, min = Math.min(isNum(lo) ? a - pad : a, x.value - pad / 3), max = Math.max(isNum(hi) ? b + pad : b, x.value + pad / 3), pos = v => Math.max(0, Math.min(100, (v - min) / (max - min) * 100));
  const zone = h('i', { class: 'zone' }), dot = h('i', { class: 'here' }), from = isNum(lo) ? pos(lo) : 0; zone.style.left = from + '%'; zone.style.width = (isNum(hi) ? pos(hi) : 100) - from + '%'; dot.style.left = pos(x.value) + '%';
  return h('div', {}, h('div', { class: 'scale', 'aria-hidden': 'true' }, zone, dot), h('p', { class: 'small muted' }, t('The light band is your optimal range. The dot is you.', 'La franja clara es tu rango óptimo. El punto eres tú.')));
}
function curve(x) {
  const l = points(x); if (l.length < 2) return h('p', {}, t('This is your starting point. The next measurement will show the change.', 'Este es tu punto de partida. La próxima medición mostrará el cambio.'));
  const v = l.map(p => p.value), lo = Math.min(...v), sp = Math.max(...v) - lo || 1, p = v.map((y, i) => [30 + i * 260 / (v.length - 1), 74 - (y - lo) / sp * 44]);
  return h('figure', {}, s('svg', { viewBox: '0 0 320 108', class: 'curve', role: 'img', 'aria-label': l.map(q => `${q.date ? fmtDate(q.date) : q.key || ''}: ${num(q.value)}`).join(', ') }, s('path', { d: 'M' + p.map(q => q.join(' ')).join('L') }),
    p.map((q, i) => [s('circle', { cx: q[0], cy: q[1], r: 4 }), s('text', { x: q[0], y: q[1] - 11, 'text-anchor': 'middle' }, num(v[i])), s('text', { x: q[0], y: 102, 'text-anchor': 'middle', class: 'when' }, l[i].date ? fmtDate(l[i].date, { month: 'short', year: '2-digit', timeZone: 'UTC' }) : l[i].key || '')])));
}
export function openIndicator(x) {
  const study = recs('study').find(y => y.file_id && STUDY[y.type] === x.study), goal = goalText(x);
  modal(tx(x.name), h('div', { class: 'between' }, h('p', { class: 'big num' }, x.value === null || x.value === undefined || x.value === '' ? '–' : num(x.value), x.unit && h('span', { class: 'unit' }, tx(x.unit))), status(x.status)),
    h('p', { class: 'muted' }, [goal ? t('optimal ', 'óptimo ') + goal : t('optimal range pending', 'rango óptimo pendiente'), tx(x.lab_range) && t('laboratory ', 'laboratorio ') + tx(x.lab_range), x.date && fmtDate(x.date)].filter(Boolean).join(' · ')), scale(x),
    fact(t('what it is', 'qué es'), x.explain, t('Your team is preparing this explanation.', 'Tu equipo está preparando esta explicación.')), h('div', {}, h('p', { class: 'label' }, t('evolution', 'evolución')), curve(x)),
    fact(t('what your plan does', 'qué hace tu plan'), x.plan_link, t('Your doctor will add how your plan helps with this.', 'Tu doctora agregará cómo te ayuda tu plan con esto.')), study && fileLink(study, t('See original study', 'Ver estudio original')));
}

function studies() {
  const l = recs('study').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  modal(t('original studies', 'estudios originales'), l.length ? h('ul', { class: 'rows' }, l.map(x => h('li', { class: 'row' }, h('div', { class: 'grow' }, h('p', { class: 'lead' }, tx(x.name)), h('p', { class: 'muted' }, [x.date && fmtDate(x.date), x.state && studyState(x.state)].filter(Boolean).join(' · '))), fileLink(x) || h('span', { class: 'small muted' }, t('file pending', 'archivo pendiente'))))) : empty(t('Your studies will be here', 'Aquí estarán tus estudios'), t('Your team uploads each one after reviewing it.', 'Tu equipo sube cada uno después de revisarlo.')));
}

function findings() {
  const l = recs('finding').sort((a, b) => (ORDER.indexOf(a.color) + 9) % 9 - (ORDER.indexOf(b.color) + 9) % 9); if (!l.length) return card('', title(t('most important', 'lo más importante')), empty(t('Your team is preparing this', 'Tu equipo lo está preparando'), t('Here you will read the findings that matter most, in plain words.', 'Aquí leerás los hallazgos que más importan, en palabras simples.')));
  return live('card stack', up => { at = Math.min(at, l.length - 1); const x = l[at], step = n => () => { at = (at + n + l.length) % l.length; up(); }; return [
    h('div', { class: 'between mid-row' }, h('h2', {}, t('most important', 'lo más importante'), h('span', { class: 'label num' }, t(` · ${at + 1} of ${l.length}`, ` · ${at + 1} de ${l.length}`))), l.length > 1 && h('div', { class: 'arrows' }, h('button', { type: 'button', class: 'arrow', 'data-k': 'fprev', 'aria-label': t('Previous finding', 'Hallazgo anterior'), onclick: step(-1) }, icon('left')), h('button', { type: 'button', class: 'arrow', 'data-k': 'fnext', 'aria-label': t('Next finding', 'Hallazgo siguiente'), onclick: step(1) }, icon('right')))),
    h('div', { class: 'stack fade', 'aria-live': 'polite' }, x.color && status(x.color), h('p', { class: 'lead2' }, tx(x.title)), tx(x.text) && h('p', { class: 'muted' }, tx(x.text)), tx(x.attends) && fact(t('what your plan does', 'qué hace tu plan'), x.attends), x.indicators?.length > 0 && h('div', { class: 'chips' }, x.indicators.map(i => h('span', { class: 'chip' }, tx(i)))))]; });
}

function evolution(all) {
  const l = all.map(x => [x, move(x)]).filter(x => x[1]), has = diagnoses().length > 1 || l.length;
  if (!has) return card('', title(t('your evolution', 'tu evolución')), h('p', { class: 'muted' }, t('Your first diagnosis is your starting point. With the next one you will see here what changed.', 'Tu primer diagnóstico es tu punto de partida. Con el siguiente verás aquí qué cambió.')));
  if (!l.length) return card('', title(t('your evolution', 'tu evolución')), h('p', { class: 'muted' }, t('Your team is preparing the comparison with your previous diagnosis.', 'Tu equipo está preparando la comparación con tu diagnóstico anterior.')));
  const count = k => l.filter(x => x[1].k === k).length, rank = ['away', 'closer', 'changed', 'same'];
  return card('', title(t('your evolution', 'tu evolución'), diagnoses().length > 1 ? t('vs previous diagnosis', 'vs diagnóstico anterior') : t('vs previous measurement', 'vs medición anterior')), h('dl', { class: 'four' }, ['closer', 'same', 'away', 'changed'].filter(k => k !== 'changed' || count(k)).map(k => h('div', {}, h('dt', { class: 'label' }, t(...MOVE[k])), h('dd', { class: 'mid num' }, count(k))))),
    h('ul', { class: 'rows' }, l.sort((a, b) => rank.indexOf(a[1].k) - rank.indexOf(b[1].k)).slice(0, 5).map(([x, m]) => h('li', {}, h('button', { type: 'button', class: 'line', onclick: () => openIndicator(x) }, h('span', { class: 'grow' }, tx(x.name), h('span', { class: 'muted small block' }, t(...MOVE[m.k]))), h('span', { class: 'num' }, `${num(m.a)} → ${num(m.b)}`, x.unit && h('span', { class: 'muted small' }, ' ' + tx(x.unit))))))));
}

const row = x => h('li', {}, h('button', { type: 'button', class: 'ind', onclick: () => openIndicator(x) },
  h('span', { class: 'grow' }, h('span', { class: 'block' }, tx(x.name)), h('span', { class: 'st small muted ' + level(x) }, levelName(level(x)).toLowerCase() + (x.system ? ' · ' + system(x.system) : ''))),
  h('span', { class: 'val num' }, h('span', { class: 'block' }, x.value === undefined || x.value === null || x.value === '' ? '–' : num(x.value), x.unit && h('span', { class: 'small muted' }, ' ' + tx(x.unit))), h('span', { class: 'small muted block' }, goalText(x) ? t('optimal ', 'óptimo ') + goalText(x) : t('range pending', 'rango pendiente'))), h('span', { class: 'tiny' }, spark(points(x).map(p => p.value)))));

function details(all) {
  const files = recs('study').filter(x => STUDY[x.type]), tabs = TABS.filter(k => all.some(x => (x.study || 'labs') === k) || files.some(x => STUDY[x.type] === k));
  if (!tabs.length) return null;
  if (!tabs.includes(tab)) tab = tabs[0];
  return live('card stack', up => {
    const mine = all.filter(x => (x.study || 'labs') === tab), kinds = ORDER.filter(k => mine.some(x => level(x) === k)), use = filter === 'all' || kinds.includes(filter) ? filter : 'all', shown = mine.filter(x => use === 'all' || level(x) === use).sort((a, b) => ORDER.indexOf(level(a)) - ORDER.indexOf(level(b))), cut = more ? shown : shown.slice(0, 10), doc = files.filter(x => STUDY[x.type] === tab);
    return [title(t('your indicators', 'tus indicadores'), mine.length || null), chips(tabs.map(k => [k, studyTab(k)]), tab, k => { tab = k; more = false; up(); }, t('Studies', 'Estudios')),
      kinds.length > 1 && chips([['all', t('all', 'todos')], ...kinds.map(k => [k, `${levelName(k).toLowerCase()} ${mine.filter(x => level(x) === k).length}`])], use, k => { filter = k; more = false; up(); }, t('Status', 'Estado')),
      mine.length ? h('ul', { class: 'rows' }, cut.map(row)) : empty(t('Your team is preparing these results', 'Tu equipo está preparando estos resultados'), doc.length ? [tx(doc[0].name), doc[0].state && studyState(doc[0].state)].filter(Boolean).join(' · ') : ''),
      !mine.length && fileLink(doc.find(x => x.file_id), t('See original study', 'Ver estudio original')),
      shown.length > 10 && h('button', { type: 'button', class: 'btn2', 'data-k': 'more', onclick: () => { more = !more; up(); } }, more ? t('Show less', 'Ver menos') : t(`Show all ${shown.length}`, `Ver los ${shown.length}`))];
  });
}

export default function health(redraw) {
  const d = diagnoses()[0], all = recs('indicator'), n = k => all.filter(x => level(x) === k).length;
  const top = head(d ? [d.key, d.date && fmtDate(d.date)].filter(Boolean).join(' · ') : t('your diagnosis', 'tu diagnóstico'), d ? diagnosisName(d.type) : t('Health', 'Salud'), h('button', { type: 'button', class: 'btn2', onclick: studies }, t('Original studies', 'Estudios originales')));
  const tiles = all.length > 0 && h('div', { class: 'tiles' }, ['optimal', 'improve', 'important', 'priority'].filter(k => k !== 'important' || n(k)).map(k => h('button', { type: 'button', class: 'card tile', 'aria-label': `${n(k)} ${levelName(k)}`, onclick: () => { const of = all.find(x => level(x) === k); if (!of) return; filter = k; tab = of.study || 'labs'; more = false; redraw(); document.querySelector('.details')?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); } }, h('span', { class: 'mid num' }, n(k)), h('span', { class: 'st small ' + k }, levelName(k).toLowerCase()))));
  const goals = recs('goal'), waiting = n('review');
  const sum = tx(d?.conclusion) && card('', h('p', { class: 'label' }, t('in short', 'en resumen')), h('p', {}, tx(d.conclusion)));
  const aims = goals.length > 0 && card('', title(t('your goals', 'tus metas')), h('ul', { class: 'rows' }, goals.map(g => h('li', { class: 'supp' }, h('p', {}, tx(g.text)), h('p', { class: 'muted small' }, [tx(g.target) && t('goal: ', 'meta: ') + tx(g.target), tx(g.remeasure) && t('measured again: ', 'se vuelve a medir: ') + (/^\d{4}-/.test(tx(g.remeasure)) ? fmtDate(tx(g.remeasure)) : tx(g.remeasure))].filter(Boolean).join(' · '))))));
  const list = details(all), box = list ? h('div', { class: 'details' }, list) : card('', title(t('your indicators', 'tus indicadores')), empty(t('Your team is preparing your results', 'Tu equipo está preparando tus resultados'), t('Each indicator will come with its value, its optimal range and what it means.', 'Cada indicador vendrá con su valor, su rango óptimo y qué significa.')));
  return [top, cols([tiles, waiting > 0 && h('p', { class: 'muted small' }, waiting === 1 ? t("1 result is waiting for your team's review.", '1 resultado espera la revisión de tu equipo.') : t(`${waiting} results are waiting for your team's review.`, `${waiting} resultados esperan la revisión de tu equipo.`)), sum, findings()], [box], [evolution(all), aims])];
}
