import { h, s, t, tx, fmtDate, status, STATUS, modal, countUp } from '/insider-key-prueba/js/core.js';
import { S, recs, diagnoses, list } from './state.js';
import { calm, head, card, empty, icon, live, chips, num, fileLink, fold, calmly, sectionLabel, tens } from './ui.js';
import { diagnosisName, studyTab, studyState, system, said, shortDate } from './words.js';
import { fact } from './plan.js';

const SYSTEMS = ['hormonal', 'thyroid', 'metabolic', 'lipids', 'inflammation', 'nutrients', 'liver', 'blood', 'body', 'skin', 'age', 'other'];
const ORDER = ['priority', 'important', 'improve', 'optimal', 'review'];
const STUDY = { labs: 'labs', gut: 'gut', inbody: 'body', skin: 'skin', epigenetic: 'epigenetic', epigenetic_report: 'epigenetic', biological_age: 'age' };

let activeTier = null, activeCat = 'all', activeFinding = -1, showAllInd = false, pageLimit = 24, healthPid = null;

const topicOf = x => (SYSTEMS.includes(x.system) ? x.system : 'other');
const level = x => (STATUS[x.status] ? x.status : 'review');
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const shown = v => (typeof v === 'number' ? num(v) : tens(said(v)));

/* Extracts a leading numeric measurement when value is e.g. 10.8 or "10.8 kg (198 %)", never for qualitative words. */
export function numericValue(v) {
  if (isNum(v)) return v;
  if (typeof v !== 'string') v = tx(v);
  const m = String(v || '').trim().match(/^([-+]?\d+(?:[.,]\d+)?)(?:\s*(?:[a-zA-Z/%²³µμ]+\b|\())?/);
  if (!m || /^[a-zA-Z]/.test(String(v || '').trim())) return null;
  const parsed = parseFloat(m[1].replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

/* Compact headline value+unit for cards (e.g. "10.8 kg (198 %)" -> val "10.8", unit "kg"); full string remains in modal. */
export function compactReading(x) {
  if (isNum(x.value)) return { val: num(x.value), unit: x.unit ? said(x.unit) : '' };
  const str = String(said(x.value) || '').trim();
  const m = str.match(/^([-+]?\d+(?:[.,]\d+)?)\s*([a-zA-Z/%²³µμ]+)?\s*\(.+\)$/);
  if (m) return { val: m[1], unit: x.unit ? said(x.unit) : (m[2] || '') };
  return { val: tens(str) || '–', unit: x.unit ? said(x.unit) : '' };
}

/* Parses unambiguous single numeric range from optimal_min/max or optimal/lab_range string. */
export function parseBounds(x, extraTarget = '') {
  if (isNum(x.optimal_min) || isNum(x.optimal_max)) return { lo: isNum(x.optimal_min) ? x.optimal_min : null, hi: isNum(x.optimal_max) ? x.optimal_max : null };
  const raw = String(tx(x.optimal) || said(x.lab_range) || extraTarget || '').trim();
  if (!raw || /folicular|l[uú]tea|ovulat|menopaus|embaraz|trimestre|;/i.test(raw)) return { lo: null, hi: null };
  const clean = raw.replace(/^(?:[oó]ptimo|optimal|meta|goal|rango|range)\s*:?\s*/i, '').replace(/↑|↓/g, '').trim();
  const arrow = clean.match(/→\s*(.+)$/);
  const target = arrow ? arrow[1].trim() : clean;
  const betweenM = target.match(/^(\d+(?:[.,]\d+)?)\s*(?:–|—|-|a|to)\s*(\d+(?:[.,]\d+)?)(?:\s*[a-zA-Z/%²³µμ/]+)?$/i);
  if (betweenM) return { lo: parseFloat(betweenM[1].replace(',', '.')), hi: parseFloat(betweenM[2].replace(',', '.')) };
  const upperM = target.match(/^(?:<|≤|<=|hasta|up to|menor(?:es)? (?:a|de))\s*(\d+(?:[.,]\d+)?)(?:\s*[a-zA-Z/%²³µμ/]+)?$/i);
  if (upperM) return { lo: null, hi: parseFloat(upperM[1].replace(',', '.')) };
  const lowerM = target.match(/^(?:>|≥|>=|mayor(?:es)? (?:a|de))\s*(\d+(?:[.,]\d+)?)(?:\s*[a-zA-Z/%²³µμ/]+)?$/i)
    || target.match(/^(\d+(?:[.,]\d+)?)\s*(?:[a-zA-Z/%²³µμ/]+)?\s*(?:o m[aá]s|or more)$/i);
  if (lowerM) return { lo: parseFloat(lowerM[1].replace(',', '.')), hi: null };
  const exactM = target.match(/^(\d+(?:[.,]\d+)?)\s*(?:kg|%|g|mg\/dL)$/i);
  if (exactM && arrow) {
    const tVal = parseFloat(exactM[1].replace(',', '.'));
    return { lo: tVal * 0.96, hi: tVal * 1.04 };
  }
  return { lo: null, hi: null };
}

/* Earlier values plus the current one, oldest first. */
export function points(x) {
  const l = [...(x.series || [])].filter(p => isNum(p.value)).sort((a, b) => (a.date || a.key || '').localeCompare(b.date || b.key || '')), end = l.at(-1);
  const cur = numericValue(x.value);
  if (isNum(cur) && !(end && (x.date ? l.some(p => p.date === x.date) : end.value === cur))) l.push({ key: t('now', 'hoy'), date: x.date, value: cur });
  return l;
}

export const goalText = x => {
  if (tx(x.optimal)) return tx(x.optimal);
  if (isNum(x.optimal_min) && isNum(x.optimal_max)) return `${num(x.optimal_min)}–${num(x.optimal_max)}${x.unit ? ' ' + said(x.unit) : ''}`;
  if (isNum(x.optimal_min)) return `≥ ${num(x.optimal_min)}${x.unit ? ' ' + said(x.unit) : ''}`;
  if (isNum(x.optimal_max)) return `≤ ${num(x.optimal_max)}${x.unit ? ' ' + said(x.unit) : ''}`;
  if (said(x.lab_range)) return said(x.lab_range).replace(/^[oó]ptimo\s+/i, '');
  return '';
};

/* The same text with the name of what it is: only the plan sets a goal; the rest is an optimal value or a laboratory range. */
export const aimText = (x, goal) => {
  const own = tx(goal?.target).split('→').at(-1).trim(), text = tens(own || goalText(x)); if (!text) return '';
  if (!own && !/^([<>≤≥~]|\d|menos|menor|m[aá]s|mayor|less|more|under|over|up to|hasta)/i.test(text)) return text;
  return (own ? t('goal ', 'meta ') : tx(x.optimal) || isNum(x.optimal_min) || isNum(x.optimal_max) ? t('optimal ', 'óptimo ') : t('range ', 'rango ')) + text;
};

/* The band next to that text: with a goal of the plan, the band is that goal and never the laboratory range. */
export const aimScale = (x, goal) => {
  if (!tx(goal?.target)) return scale(x, true);
  const to = tx(goal.target).split('→').at(-1).replace(/\s+(al d[ií]a|by day|on day)\s+\d+.*$/i, '').trim();
  return scale({ value: x.value, optimal: '→ ' + to.replace(/^menos de/i, '<').replace(/^m[aá]s de/i, '>').replace(/^([\d.,]+)\s*o menos$/i, '< $1') }, true);
};

function move(x) {
  const l = points(x); if (l.length < 2) return null;
  const [a, b] = l.slice(-2).map(p => p.value), { lo, hi } = parseBounds(x);
  const off = v => (isNum(lo) && v < lo ? lo - v : isNum(hi) && v > hi ? v - hi : 0);
  return { a, b, k: !isNum(lo) && !isNum(hi) ? (a === b ? 'same' : 'changed') : off(b) < off(a) ? 'closer' : off(b) > off(a) ? 'away' : 'same' };
}
const MOVE = { closer: ['closer to your range', 'más cerca de tu rango'], away: ['needs attention', 'necesita atención'], same: ['steady', 'estable'], changed: ['changed', 'cambió'] };

export function scale(x, compact = false, extraTarget = '') {
  const val = numericValue(x.value);
  const { lo, hi } = parseBounds(x, extraTarget);
  if (!isNum(val) || (!isNum(lo) && !isNum(hi))) return null;
  const a = isNum(lo) ? lo : Math.min(0, val);
  const b = isNum(hi) ? hi : Math.max(val, lo * 1.5 || 1);
  const pad = (Math.abs(b - a) || Math.abs(b) || 1) * 0.45;
  const min = Math.min(isNum(lo) ? a - pad : a, val - pad / 3);
  const max = Math.max(isNum(hi) ? b + pad : b, val + pad / 3);
  const span = max - min || 1;
  const pos = v => Math.max(3, Math.min(97, ((v - min) / span) * 100));
  const zone = h('i', { class: 'zone' }), dot = h('i', { class: 'here' });
  const from = isNum(lo) ? pos(lo) : 0, to = isNum(hi) ? pos(hi) : 100;
  zone.style.left = from + '%';
  zone.style.width = Math.max(4, to - from) + '%';
  dot.style.left = pos(val) + '%';
  const track = h('span', { class: 'scale', 'aria-hidden': 'true' }, zone, dot);
  if (compact) return track;
  return h('div', {}, track, h('p', { class: 'small muted' }, t('The light band is your target range. The dot is your result.', 'La franja clara es tu rango objetivo. El punto es tu resultado.')));
}

function curve(x) {
  const l = points(x);
  if (l.length < 2) return h('p', { class: 'muted' }, t('This is your baseline measurement. Future check-ups will show the trend.', 'Esta es tu medición base. Los siguientes controles mostrarán tu evolución.'));
  const v = l.map(p => p.value), lo = Math.min(...v), sp = Math.max(...v) - lo || 1;
  const p = v.map((y, i) => [30 + i * 260 / (v.length - 1), 74 - (y - lo) / sp * 44]);
  return h('figure', {}, s('svg', { viewBox: '0 0 320 108', class: 'curve', role: 'img', 'aria-label': l.map(q => `${q.date ? fmtDate(q.date) : q.key || ''}: ${num(q.value)}`).join(', ') },
    s('path', { d: 'M' + p.map(q => q.join(' ')).join('L') }),
    p.map((q, i) => [
      s('circle', { cx: q[0], cy: q[1], r: 4 }),
      s('text', { x: q[0], y: q[1] - 11, 'text-anchor': 'middle' }, num(v[i])),
      s('text', { x: q[0], y: 102, 'text-anchor': 'middle', class: 'when' }, l[i].date ? fmtDate(l[i].date, { month: 'short', year: '2-digit', timeZone: 'UTC' }) : l[i].key || '')
    ])));
}

export function openIndicator(x) {
  const study = recs('study').find(y => y.file_id && STUDY[y.type] === x.study), goal = goalText(x);
  modal(tx(x.name),
    h('div', { class: 'between' },
      h('p', { class: 'big num modal-val' }, x.value === null || x.value === undefined || x.value === '' ? '–' : shown(x.value), x.unit && h('span', { class: 'unit' }, said(x.unit))),
      STATUS[x.status] && status(x.status)),
    h('p', { class: 'muted' }, [
      tx(x.optimal) && t('optimal ', 'óptimo ') + tens(tx(x.optimal)),
      said(x.lab_range) && (!tx(x.optimal) ? tens(said(x.lab_range)) : t('reference ', 'referencia ') + tens(said(x.lab_range))),
      x.date && fmtDate(x.date)
    ].filter(Boolean).join(' · ')),
    scale(x),
    tx(x.explain)
      ? fact(t('what it means', 'qué significa'), x.explain)
      : h('p', { class: 'muted' }, t('Your doctor will explain what this result means for you.', 'Tu doctor te explicará qué significa este resultado para ti.')),
    h('div', {}, h('p', { class: 'label' }, t('evolution', 'evolución')), curve(x)),
    list(x.plan_link).length > 0 && fact(t('what your plan does', 'qué hace tu plan'), x.plan_link),
    study && fileLink(study, t('See original study', 'Ver estudio original')));
}

function openStudiesModal() {
  const l = recs('study').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  modal(t('Original studies', 'Estudios originales'),
    l.length
      ? h('ul', { class: 'rows' }, l.map(x => h('li', { class: 'row' },
          h('div', { class: 'grow' },
            h('p', { class: 'lead' }, tx(x.name)),
            h('p', { class: 'muted small' }, [x.date && fmtDate(x.date), x.state && studyState(x.state)].filter(Boolean).join(' · '))),
          fileLink(x) || h('span', { class: 'small muted' }, t('file pending', 'archivo pendiente')))))
      : empty(t('Your original studies will appear here', 'Aquí aparecerán tus estudios originales'), t('Your team uploads each PDF after reviewing it.', 'Tu equipo sube cada archivo después de revisarlo.')));
}

function openAllFindingsModal(l) {
  modal(t('Clinical findings', 'Hallazgos clínicos'),
    h('ul', { class: 'rows' }, l.map((x, idx) => h('li', { class: 'supp stack tight-stack' },
      h('div', { class: 'between' },
        h('p', { class: 'lead' }, `${String(idx + 1).padStart(2, '0')} · ${tx(x.title)}`),
        x.color && status(x.color)),
      tx(x.text) && h('p', { class: 'muted' }, tx(x.text)),
      tx(x.attends) && h('p', { class: 'small' }, h('strong', {}, t('Plan action: ', 'Qué hace tu plan: ')), tx(x.attends)),
      x.indicators?.length > 0 && h('div', { class: 'chips' }, x.indicators.map(i => h('span', { class: 'chip still' }, tx(i))))))));
}

/* Top 3 findings by clinical priority; at most ONE explanation unfolded at a time. */
function topFindings() {
  const l = recs('finding').sort((a, b) => (ORDER.indexOf(a.color) + 9) % 9 - (ORDER.indexOf(b.color) + 9) % 9);
  if (!l.length) return null;
  const top3 = l.slice(0, 3);
  if (activeFinding >= top3.length) activeFinding = -1;

  return live('findings stack', up => {
    const picked = activeFinding >= 0 ? top3[activeFinding] : null;
    return [
      sectionLabel(
        t('most important', 'lo más importante'),
        l.length > 3 && h('button', { type: 'button', class: 'link inline-link', onclick: () => openAllFindingsModal(l) },
          t(`See all ${l.length} findings`, `Ver los ${l.length} hallazgos`))),
      h('div', { class: 'subjects top3-subjects' }, top3.map((item, i) => h('button', {
        type: 'button', class: 'chip subject-pill', 'data-k': 'finding-' + i,
        'aria-expanded': String(activeFinding === i),
        onclick: () => { activeFinding = activeFinding === i ? -1 : i; up(); }
      },
        h('span', { class: 'index num' }, String(i + 1).padStart(2, '0')),
        h('span', { class: 'subject-text' }, tx(item.title))))),
      picked && card('finding-open stack fade',
        h('div', { class: 'between' },
          h('p', { class: 'lead2' }, tx(picked.title)),
          picked.color && status(picked.color)),
        tx(picked.text) && h('p', { class: 'muted' }, tx(picked.text)),
        tx(picked.attends) && fact(t('what your plan does', 'qué hace tu plan'), picked.attends),
        picked.indicators?.length > 0 && h('div', { class: 'chips' }, picked.indicators.map(i => h('span', { class: 'chip still' }, tx(i)))))
    ];
  });
}

function biomarkerCard(x) {
  const { val, unit } = compactReading(x);
  const rangeStr = tens(goalText(x));
  const hasOptWord = /^[oó]ptimo|optimal/i.test(rangeStr);
  const rangeLabel = rangeStr
    ? (hasOptWord ? rangeStr : (tx(x.optimal) || isNum(x.optimal_min) || isNum(x.optimal_max) || /^[<>≤≥]/.test(rangeStr) ? t('optimal ', 'óptimo ') + rangeStr : t('range ', 'rango ') + rangeStr))
    : '';
  const track = scale(x, true);

  return h('li', {}, h('button', { type: 'button', class: 'card ind ' + level(x), onclick: () => openIndicator(x) },
    h('span', { class: 'between ind-head' }, h('span', { class: 'ind-name' }, tx(x.name)), icon('right')),
    STATUS[x.status] ? h('span', { class: 'ind-tier' }, t(...STATUS[x.status])) : h('span', { class: 'ind-tier muted' }, t('recorded', 'registrado')),
    h('span', { class: 'ind-mid' },
      h('span', { class: 'ind-val num' }, val, unit && h('span', { class: unit.length > 10 ? 'ind-unit block small' : 'ind-unit' }, (unit.length > 10 ? '' : ' ') + unit)),
      track || h('span', {})),
    h('span', { class: 'ind-foot muted small' },
      h('span', {}, x.date ? shortDate(x.date) : ''),
      h('span', { class: 'ind-range' }, rangeLabel))));
}

/* Horizontal categories + compact biomarker grid (initially showing priority/urgent items + "See all indicators"). */
function biomarkerSection(all) {
  if (!all.length) return null;

  const catOf = x => {
    if (x.study && x.study !== 'labs') return 'study:' + x.study;
    return 'sys:' + topicOf(x);
  };
  const catChoices = [['all', t('All', 'Todos')]];
  for (const sys of SYSTEMS) {
    if (sys === 'body' || sys === 'skin' || sys === 'age') continue;
    if (all.some(x => (x.study || 'labs') === 'labs' && topicOf(x) === sys)) {
      catChoices.push(['sys:' + sys, system(sys)]);
    }
  }
  for (const st of ['body', 'gut', 'skin', 'epigenetic', 'age']) {
    if (all.some(x => x.study === st)) {
      catChoices.push(['study:' + st, st === 'body' ? t('Body · InBody', 'Cuerpo · InBody') : studyTab(st)]);
    }
  }
  if (!catChoices.some(([k]) => k === activeCat)) activeCat = 'all';

  return live('stack indicators', up => {
    const byCat = activeCat === 'all' ? all : all.filter(x => catOf(x) === activeCat);
    const byTier = !activeTier
      ? byCat
      : activeTier === 'urgent'
        ? byCat.filter(x => x.status === 'priority' || x.status === 'important')
        : byCat.filter(x => level(x) === activeTier);

    const sorted = [...byTier].sort((a, b) => ORDER.indexOf(level(a)) - ORDER.indexOf(level(b)));
    const urgentOnly = sorted.filter(x => x.status === 'priority' || x.status === 'important');

    const initialPriorityMode = !showAllInd && activeCat === 'all' && !activeTier;
    const baseSet = initialPriorityMode && urgentOnly.length > 0 ? urgentOnly : sorted;
    const cap = initialPriorityMode ? 8 : pageLimit;
    const visible = baseSet.slice(0, cap);
    const hiddenCount = sorted.length - visible.length;

    return [
      sectionLabel(
        t('your indicators', 'tus indicadores'),
        activeTier && h('button', {
          type: 'button', class: 'link inline-link',
          onclick: () => { activeTier = null; showAllInd = false; up(); }
        }, t('Clear filter', 'Quitar filtro'))),
      catChoices.length > 2 && chips(catChoices, activeCat, k => {
        activeCat = k; pageLimit = 24; up();
      }, t('Categories', 'Categorías'), 'cat-scroll'),
      visible.length > 0
        ? h('ul', { class: 'results' }, visible.map(biomarkerCard))
        : card('', empty(t('No indicators in this filter', 'Sin indicadores en este filtro'))),
      (hiddenCount > 0 || showAllInd) && h('div', { class: 'center-btn-row' },
        hiddenCount > 0 && h('button', {
          type: 'button', class: 'btn2', 'data-k': 'ind-more',
          onclick: () => {
            if (initialPriorityMode) { showAllInd = true; pageLimit = 24; }
            else pageLimit += 24;
            up();
          }
        }, initialPriorityMode
          ? t(`See all indicators (${sorted.length})`, `Ver todos los indicadores (${sorted.length})`)
          : t(`Show more (${hiddenCount} left)`, `Mostrar más (${hiddenCount} restantes)`)),
        showAllInd && h('button', {
          type: 'button', class: 'link small-link', 'data-k': 'ind-less',
          onclick: () => { showAllInd = false; pageLimit = 24; up(); }
        }, t('Show priority only', 'Ver solo prioritarios')))
    ];
  });
}

function bottomDisclosures(all) {
  const goals = recs('goal');
  const diags = diagnoses();
  const moves = all.map(x => [x, move(x)]).filter(x => x[1]);

  const goalsFold = goals.length > 0 && fold(
    h('span', { class: 'fold-heading' },
      h('span', { class: 'label block' }, t('what comes next', 'lo que sigue')),
      h('span', { class: 'lead2 block' }, t('Clinical goals & next measurements', 'Metas clínicas y qué medimos después'))),
    goals.length,
    h('ul', { class: 'rows' }, goals.map(g => h('li', { class: 'supp' },
      h('p', { class: 'lead' }, tx(g.text)),
      (tx(g.target) || tx(g.remeasure)) && h('p', { class: 'muted small' }, [
        tx(g.target) && t('Goal: ', 'Meta: ') + tx(g.target),
        tx(g.remeasure) && t('Next measurement: ', 'Próxima medición: ') + (/^\d{4}-\d{2}-\d{2}$/.test(tx(g.remeasure)) ? fmtDate(tx(g.remeasure)) : tx(g.remeasure))
      ].filter(Boolean).join(' · '))))));

  const rank = ['away', 'closer', 'changed', 'same'];
  const evoFold = moves.length > 0 && fold(
    t('Evolution vs previous measurement', 'Evolución frente a medición anterior'),
    moves.length,
    h('ul', { class: 'rows' }, moves.sort((a, b) => rank.indexOf(a[1].k) - rank.indexOf(b[1].k)).map(([x, m]) => h('li', {},
      h('button', { type: 'button', class: 'line', onclick: () => openIndicator(x) },
        h('span', { class: 'grow' }, tx(x.name), h('span', { class: 'muted small block' }, t(...MOVE[m.k]))),
        h('span', { class: 'num' }, `${num(m.a)} → ${num(m.b)}`, x.unit && h('span', { class: 'muted small' }, ' ' + said(x.unit))),
        icon('right'))))));

  const withConclusion = diags.filter(d => tx(d.conclusion));
  const diagFold = withConclusion.length > 0 && fold(
    t('Complete medical synthesis', 'Síntesis médica completa'),
    withConclusion.length > 1 ? withConclusion.length : null,
    h('div', { class: 'stack' }, withConclusion.map(d => h('div', { class: 'stack tight-stack' },
      h('p', { class: 'label' }, [d.key, diagnosisName(d.type), d.date && fmtDate(d.date)].filter(Boolean).join(' · ')),
      h('p', {}, tx(d.conclusion))))));

  if (!goalsFold && !evoFold && !diagFold) return null;
  return h('div', { class: 'stack health-folds' }, goalsFold, evoFold, diagFold);
}

export default function health(redraw) {
  if (healthPid !== S.my?.patient?.id) { healthPid = S.my?.patient?.id; activeTier = null; activeCat = 'all'; activeFinding = -1; showAllInd = false; pageLimit = 24; }
  const d = diagnoses()[0], all = recs('indicator');
  const urgentCount = all.filter(x => x.status === 'priority' || x.status === 'important').length;
  const improveCount = all.filter(x => x.status === 'improve').length;
  const optimalCount = all.filter(x => x.status === 'optimal').length;
  const hasRated = urgentCount + improveCount + optimalCount > 0;
  const ratedTotal = Math.max(1, urgentCount + improveCount + optimalCount);

  const subHead = d
    ? [t('your diagnosis', 'tu diagnóstico'), diagnosisName(d.type), d.date && fmtDate(d.date, { month: 'long', year: 'numeric' })].filter(Boolean).join(' · ')
    : t('your diagnosis', 'tu diagnóstico');

  const top = head(
    subHead,
    t('Health', 'Salud'),
    h('button', { type: 'button', class: 'btn2 studies-btn', onclick: openStudiesModal }, t('Original studies', 'Estudios originales')));

  const dialItems = [
    ['urgent', 'priority', urgentCount, t('priority', 'prioritario')],
    ['improve', 'improve', improveCount, t('to improve', 'por mejorar')],
    ['optimal', 'optimal', optimalCount, t('optimal', 'óptimo')],
  ];

  const dials = hasRated && h('div', { class: 'counts' }, dialItems.map(([tierKey, cls, count, lbl]) => h('button', {
    type: 'button',
    class: 'count ' + cls + (activeTier === tierKey ? ' is-picked' : ''),
    'data-k': 'dial-' + tierKey,
    'aria-pressed': String(activeTier === tierKey),
    'aria-label': `${count} ${lbl}`,
    onclick: () => {
      activeTier = activeTier === tierKey ? null : tierKey;
      showAllInd = !!activeTier;
      pageLimit = 24;
      redraw();
      document.querySelector('.indicators')?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    }
  },
    h('span', { class: 'dial' },
      s('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' },
        s('circle', { cx: 50, cy: 50, r: 47 }),
        s('circle', { cx: 50, cy: 50, r: 47, pathLength: 100, 'stroke-dasharray': `${100 * count / ratedTotal} 100` })),
      countUp(h('span', { class: 'mid num' }, count), count)),
    h('span', { class: 'label' }, lbl))));

  const found = topFindings();
  const grid = biomarkerSection(all);
  const bottom = bottomDisclosures(all);

  if (!all.length && !found && !bottom) {
    return [top, calmly(
      t('Your team is preparing your results', 'Tu equipo está preparando tus resultados'),
      t('Each indicator will show its value, optimal range and clinical explanation.', 'Cada indicador mostrará su valor, rango óptimo y explicación clínica.'))];
  }

  return [top, h('div', { class: 'stack rise sections health-sections' },
    dials,
    !hasRated && all.length > 0 && h('p', { class: 'muted small center-note' },
      t(`${all.length} results recorded from your studies.`, `${all.length} resultados registrados de tus estudios.`)),
    found,
    grid,
    bottom)];
}
