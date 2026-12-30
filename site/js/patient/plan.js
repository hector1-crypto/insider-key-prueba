import { h, t, tx, bar, fmtDate, modal } from '/insider-key-prueba/js/core.js';
import { counted, dueOn } from '/insider-key-prueba/js/routine.js';
import { S, inWeeks, planDay, weeks, recs, sees, upcoming, past, now, dow, plan, treatments, progress, sessions, marked, mark, itemOf, between, nameOf, act, list, send } from './state.js';
import { head, card, title, empty, gauge, icon, fold, calmly, ask, area, urgent, num, live, sectionLabel, weekDaysOf, briefText, glide, counter } from './ui.js';
import { areaName, planStage, shortDate, longDate, moment, MOMENTS, ending, sessionsAre, sessionsNote } from './words.js';
import { currentPhaseIndex } from './today.js';

const AREAS = ['aesthetic', 'regenerative', 'biohacking', 'dermocosmetic', 'other'];
let selectedPhase = null, openArea = null, openHomeGroup = null, planPid = null, no = counter(1);

const span = (a, b, said) => (a && b
  ? `${shortDate(a)} – ${shortDate(b)}`
  : [a && t('since ', 'desde el ') + shortDate(a), b ? t('until ', 'hasta el ') + shortDate(b) : said].filter(Boolean).join(' · ') || t('dates pending', 'fechas pendientes'));

const sessionsLabel = n => (n === 1 ? t('1 session', '1 sesión') : t(`${n} sessions`, `${n} sesiones`));

export const fact = (label, text, none) => h('div', {},
  h('p', { class: 'label' }, label),
  ...(list(text).length ? list(text) : [none]).filter(Boolean).map(x => h('p', {}, x)));

/* A. RESUMEN PRINCIPAL */
function overview(p, go) {
  if (!p && !go) return null;
  const ses = sessions(), known = ses && ses.done !== null;
  const phIdx = currentPhaseIndex(p);
  const activePhase = phIdx >= 0 ? p?.phases?.[phIdx] : null;
  const startMonth = p?.start ? fmtDate(p.start, { month: 'short' }).replace('.', '') : '';
  const endMonth = p?.end ? fmtDate(p.end, { month: 'short' }).replace('.', '') : '';

  let weekStat = null;
  if (p?.start && p?.end) {
    const allWeeks = Math.max(1, Math.ceil((between(p.start, p.end) + 1) / 7));
    const curWeek = Math.max(1, Math.min(allWeeks, Math.ceil((between(p.start, now()) + 1) / 7)));
    if (inWeeks()) weekStat = [`${weeks(p).at}/${weeks(p).total}`, t('weeks', 'semanas')];
    else if (between(p.start, now()) >= 0) weekStat = [`${curWeek}/${allWeeks}`, t('weeks', 'semanas')];
  } else if (p?.months) {
    weekStat = [t(`${p.months} mo`, `${p.months} meses`), t('duration', 'duración')];
  }

  let closeText = '';
  if (p?.end) closeText = fmtDate(p.end, { month: 'short', year: 'numeric' });
  else closeText = ending(p).replace(/^(termina en |ends (in )?|terminó en |ended )/i, '').trim();

  const stats = [
    ses ? [known ? `${ses.done}/${ses.total}` : String(ses.total), known ? t('sessions', 'sesiones') : sessionsAre(ses.total, p?.state)] : null,
    weekStat,
    closeText ? [closeText[0].toUpperCase() + closeText.slice(1), /^(termin|end)/i.test(ending(p)) || p?.end ? t('closing', 'cierre') : t('status', 'estado')] : (p?.state ? [planStage(p), t('status', 'estado')] : null),
  ].filter(Boolean);

  let summaryLine = '';
  if (known) {
    const go = ses, pending = Math.max(0, go.total - go.done);
    summaryLine = pending === 0
      ? t('You have completed your clinic sessions in this plan.', 'Completaste tus sesiones en clínica de este plan.')
      : pending === 1
        ? t(`You have 1 clinic session remaining.`, `Te falta 1 sesión en clínica.`)
        : t(`You have ${pending} clinic sessions remaining.`, `Te faltan ${pending} sesiones en clínica.`);
    if (weekStat && p?.start && p?.end && between(p.start, now()) >= 0) {
      summaryLine = t(`Week ${weekStat[0].split('/')[0]} of ${weekStat[0].split('/')[1]}. `, `Vas en la semana ${weekStat[0].split('/')[0]} de ${weekStat[0].split('/')[1]}. `) + summaryLine;
    }
  }
  if (inWeeks()) { if (planDay() > now()) summaryLine = t('You start on ', 'Empiezas el ') + fmtDate(p.start, { day: 'numeric', month: 'long' }) + '. ' + summaryLine; }
  else if (ses) summaryLine = [summaryLine, sessionsNote(ses, p?.state)].filter(Boolean).join(' ');

  const objectives = p?.objectives || [];
  const hasHowItWorks = !!(tx(activePhase?.focus) || objectives.length || p?.phases?.length);

  const ring = known || (go && !ses)
    ? gauge('plan', known ? ses.done / ses.total : go.value, {
        label: t('your progress', 'tu avance'), sub: t('of your Longevity Journey', 'de tu Longevity Journey'), parts: known ? ses : null, startLabel: startMonth, endLabel: endMonth,
        said: known ? t(`${ses.done} of ${ses.total} sessions done`, `${ses.done} de ${ses.total} sesiones hechas`) : null })
    : ses ? gauge('plan', 0, { big: ses.total, unit: '', label: t('your plan', 'tu plan'), sub: sessionsAre(ses.total, p?.state), parts: { done: 0, total: ses.total }, said: `${ses.total} ${sessionsAre(ses.total, p?.state)}` })
    : null;
  return card('plan-hero light stack',
    ring || h('div', { class: 'hero-no-gauge stack' },
      h('p', { class: 'label' }, t('your plan', 'tu plan')),
      h('p', { class: 'journey-phase' }, p?.key || planStage(p))),
    summaryLine && h('p', { class: 'hero-summary' }, summaryLine),
    stats.length > 0 && h('dl', { class: 'hero-stats' }, stats.map(([val, lbl]) => h('div', {},
      h('dt', { class: 'label' }, lbl),
      h('dd', { class: 'num' }, val)))),
    hasHowItWorks && h('details', { class: 'how-fold' },
      h('summary', { class: 'chip how-btn' },
        h('span', {}, t('How this phase works', 'Cómo funciona esta fase')),
        icon('down')),
      h('div', { class: 'how-body stack' },
        activePhase && tx(activePhase.focus) && h('div', {},
          h('p', { class: 'label' }, tx(activePhase.name) || t(`Phase ${phIdx + 1}`, `Fase ${phIdx + 1}`)),
          h('p', {}, tx(activePhase.focus))),
        !activePhase && p?.phases?.length > 0 && tx(p.phases[0].focus) && h('div', {},
          h('p', { class: 'label' }, tx(p.phases[0].name) || t('Phase 1', 'Fase 1')),
          h('p', {}, tx(p.phases[0].focus))),
        objectives.length > 0 && h('div', {},
          h('p', { class: 'label' }, t('Plan objectives', 'Objetivos del plan')),
          h('ul', { class: 'prep' }, objectives.map(o => h('li', {}, tx(o))))))));
}

export function openTreatmentModal(x, showVisit = true) {
  const known = counted([x]), total = +x.sessions || 0, done = Math.min(+x.done || 0, total);
  const next = showVisit && upcoming().find(a => tx(a.treatment) === tx(x.name));
  modal(tx(x.name),
    h('p', { class: 'label num' }, areaName(x.area) + ' · ' + (total
      ? (known ? t(`${done} of ${total} sessions`, `${done} de ${total} sesiones`) : sessionsLabel(total) + ' · ' + t('progress to confirm', 'avance por confirmar'))
      : t('sessions pending', 'sesiones por definir'))),
    known && total > 0 && total <= 24 && h('div', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => h('i', { class: i < done ? 'on' : null }))),
    x.month != null && fact(t('schedule', 'programación'), typeof x.month === 'number' ? t('Month ', 'Mes ') + x.month : tx(x.month)),
    fact(t('before', 'antes'), x.before, t('No special preparation noted.', 'Sin preparación especial anotada.')),
    fact(t('after', 'después'), x.after, t('Your team will tell you at your visit.', 'Tu equipo te lo dice en tu cita.')),
    x.with && fact(t('with', 'con'), x.with),
    next && h('button', {
      type: 'button', class: 'btn',
      onclick: e => { e.currentTarget.closest('dialog')?.close(); S.go('visits', next.date); }
    }, t('See my visit of ', 'Ver mi cita del ') + shortDate(next.date)));
}

function treatmentRow(x, showVisit = true) {
  const known = counted([x]), total = +x.sessions || 0, done = Math.min(+x.done || 0, total);
  const next = showVisit && upcoming().find(a => tx(a.treatment) === tx(x.name));
  const lastDone = showVisit && past().find(a => a.state === 'done' && tx(a.treatment) === tx(x.name));
  const subParts = [];
  if (next) subParts.push(t('next: ', 'próxima: ') + shortDate(next.date));
  else if (lastDone) subParts.push(shortDate(lastDone.date));
  if (x.month != null) subParts.push(typeof x.month === 'number' ? t('Month ', 'Mes ') + x.month : tx(x.month));

  let dotTone = 'wait', stateWord = t('pending', 'pendiente');
  if (known && total > 0 && done >= total) { dotTone = 'done'; stateWord = t('done', 'hecho'); }
  else if (known && done > 0) { dotTone = 'active'; stateWord = `${done}/${total}`; }
  else if (total > 0) { dotTone = 'wait'; stateWord = known ? `0/${total}` : sessionsLabel(total); }

  return h('li', { class: 'treat-item' },
    h('button', { type: 'button', class: 'treat-btn', onclick: () => openTreatmentModal(x, showVisit) },
      h('span', { class: 'grow' },
        h('span', { class: 'block treat-name' }, tx(x.name), total > 0 && known && done < total ? ` · ${done} ${t('of', 'de')} ${total}` : ''),
        subParts.length > 0 && h('span', { class: 'muted small block' }, subParts.join(' · '))),
      h('span', { class: 'dot-state ' + dotTone }, stateWord)));
}

/* B. TU PLAN POR FASES + CATEGORÍAS DE TRATAMIENTOS */
function phasesAndAreas(p) {
  const phaseList = p?.phases || [];
  const allTreat = treatments();
  if (!phaseList.length && !allTreat.length) return null;

  const curIdx = currentPhaseIndex(p);
  if (selectedPhase === null || selectedPhase >= phaseList.length) {
    selectedPhase = curIdx >= 0 ? curIdx : 0;
  }

  /* Check if treatments actually have explicit phase links in `month` (never assign when relation does not exist). */
  const phaseTag = x => {
    const m = String(tx(x.month) || '').match(/(?:fases?|phases?)\s+(\d(?:\s*(?:,|y|and|a|to|–|-)\s*\d)*)/i);
    if (!m) return null;
    const nums = m[1].match(/\d/g)?.map(Number) || [];
    if (/\d\s*(?:a|to|–|-)\s*\d/i.test(m[1]) && nums.length >= 2) {
      const r = []; for (let k = nums[0]; k <= nums.at(-1); k++) r.push(k - 1); return r;
    }
    return nums.map(n => n - 1);
  };
  const allLinkedToPhases = phaseList.length > 0 && allTreat.length > 0 && allTreat.every(x => phaseTag(x) !== null);

  const title = `${no()} · ` + (phaseList.length ? t('your plan by phases', 'tu plan por fases') : t('your treatments', 'tus tratamientos'));
  return live('stack plan-phases-block', up => {
    const ph = phaseList[selectedPhase];
    const visibleTreat = allLinkedToPhases
      ? allTreat.filter(x => phaseTag(x)?.includes(selectedPhase))
      : allTreat;
    const used = AREAS.map(a => [a, visibleTreat.filter(x => (AREAS.includes(x.area) ? x.area : 'other') === a)]).filter(([, l]) => l.length);
    if (openArea && openArea !== 'none' && !used.some(([a]) => a === openArea) && !inWeeks()) openArea = null;
    /* One single area has nothing to compare with: it arrives open. */
    const opened = openArea ?? (used.length === 1 && !inWeeks() ? used[0][0] : null);

    const extra = inWeeks() ? extraAreas(p, selectedPhase + 1) : [], all = used.length + extra.length;
    const phaseMeta = ph && [
      tx(ph.name) || t(`Phase ${selectedPhase + 1}`, `Fase ${selectedPhase + 1}`),
      (ph.start || ph.end) && span(ph.start, ph.end),
      selectedPhase === curIdx && t('you are here', 'vas aquí'),
    ].filter(Boolean).join(' · ');

    return [
      sectionLabel(title),
      phaseList.length > 0 && glide(h('div', { class: 'phase-pills', role: 'group', 'aria-label': t('Phases', 'Fases') },
        phaseList.map((_, i) => h('button', {
          type: 'button', class: 'phase-pill', 'data-k': 'phase-tab-' + i,
          'aria-pressed': String(i === selectedPhase),
          onclick: () => { selectedPhase = i; openArea = null; up(); }
        }, t(`phase ${i + 1}`, `fase ${i + 1}`)))), 'phases'),
      ph && h('div', { class: 'phase-caption stack' },
        h('p', { class: 'phase-meta' }, icon('cal'), h('span', {}, phaseMeta)),
        tx(ph.focus) && h('p', { class: 'muted small phase-focus-line' }, tx(ph.focus))),
      used.length > 0
        ? h('ul', { class: 'area-grid n' + all }, [...used.map(([a, l], idx) => {
            const total = l.reduce((n, x) => n + (+x.sessions || 0), 0);
            const done = l.reduce((n, x) => n + Math.min(+x.done || 0, +x.sessions || 0), 0);
            const isOpen = opened === a;
            const hasCount = counted(l) && total > 0;
            const countText = hasCount ? `${done}/${total}` : total ? sessionsLabel(total) : `${l.length}`;
            return h('li', { class: 'card area-card' + (isOpen ? ' is-open' : ''), 'data-area': a },
              h('button', {
                type: 'button', class: 'area-head', 'data-k': 'area-' + a,
                'aria-expanded': String(isOpen),
                onclick: () => { openArea = isOpen ? 'none' : a; up(); }
              },
                h('span', { class: 'area-title-row' },
                  h('span', { class: 'area-idx num' }, String(idx + 1).padStart(2, '0')),
                  h('span', { class: 'area-title' }, areaName(a)),
                  h('span', { class: 'area-count num' }, countText),
                  icon('down')),
                hasCount && bar(done / total)),
              isOpen && h('ul', { class: 'area-body rows' }, l.map(x => treatmentRow(x))));
          }), ...extra.map((e, i) => extraCard(e, used.length + i, opened === e.key, () => { openArea = opened === e.key ? 'none' : e.key; up(); }))])
        : !phaseList.length && card('', empty(t('Your team is preparing your treatments', 'Tu equipo está preparando tus tratamientos')))
    ];
  });
}

/* What a phase has besides clinic sessions: daily habits and control studies. */
const MOVE_RE = /fuerza|caminata|strength|walk/i;
function extraAreas(p, n) {
  const habits = sees('routine') ? recs('supplement').filter(x => x.type === 'habit' && !MOVE_RE.test(tx(x.name))) : [], checks = (p?.checks || []).filter(x => x.phase === n);
  return [
    habits.length && { key: 'habits', name: 'biohacking', count: t('daily', 'diario'), rows: habits.map(x => [tx(x.name), tx(x.dose), t('habit', 'hábito')]) },
    checks.length && { key: 'checks', name: t('control studies', 'estudios de control'), count: `0/${checks.length}`, rows: checks.map(x => [tx(x.name), tx(x.when), t('upcoming', 'próximo')]) },
  ].filter(Boolean);
}
const extraCard = (e, i, isOpen, flip) => h('li', { class: 'card area-card' + (isOpen ? ' is-open' : '') },
  h('button', { type: 'button', class: 'area-head', 'data-k': 'area-' + e.key, 'aria-expanded': String(isOpen), onclick: flip },
    h('span', { class: 'area-title-row' }, h('span', { class: 'area-idx num' }, String(i + 1).padStart(2, '0')), h('span', { class: 'area-title' }, e.name), h('span', { class: 'area-count num' }, e.count), icon('down')), bar(0)),
  isOpen && h('ul', { class: 'area-body rows' }, e.rows.map(([a, b, c]) => h('li', { class: 'treat-item between' }, h('span', { class: 'grow' }, h('span', { class: 'block treat-name' }, a), b && h('span', { class: 'muted small block' }, b)), h('span', { class: 'dot-state wait' }, c)))));

/* Your peptides: amounts only when the team wrote them. */
function peptideCards() {
  const peps = sees('peptides') ? recs('peptide').filter(x => !x.end || x.end >= now()) : [];
  if (!inWeeks() || !peps.length) return null;
  return h('section', { class: 'stack' }, sectionLabel(`${no()} · ` + t('your peptides', 'tus péptidos')), h('div', { class: 'area-grid n' + peps.length }, peps.map(x => {
    const said = x.indicated == null ? '' : String(tx(x.indicated)), many = parseFloat(said) || null, given = typeof x.delivered === 'number' ? x.delivered : null;
    const all = x.start && x.end ? Math.ceil((between(x.start, x.end) + 1) / 7) : 0, gone = x.start ? Math.max(0, Math.min(all, Math.ceil((between(x.start, now()) + 1) / 7))) : 0;
    const unit = said.replace(/[\d.,\s]+/, '') || (x.presentation === 'vial' ? t('vials', 'viales') : x.presentation ? t('syringes', 'jeringas') : '');
    const facts = [many && [many, t('indicated', 'indicados')], many && given !== null && [given, t('delivered', 'entregados')], many && given !== null && [Math.max(0, many - given), t('to deliver', 'por entregar')], given === null && all && [all, t('weeks', 'semanas')]].filter(Boolean);
    const total = given !== null ? many : all, on = given !== null ? given : gone;
    return card('pep-card stack', h('div', { class: 'between' }, h('h3', {}, tx(x.name)), unit && h('span', { class: 'label' }, unit)),
      h('div', { class: 'pep-facts' }, facts.map(([v, l]) => h('span', {}, h('span', { class: 'pep-num num' }, num(v)), h('span', { class: 'muted small block' }, l)))),
      total > 0 && total <= 40 && h('div', { class: 'pep-bar', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => h('i', { class: i < on ? 'on' : null }))),
      h('p', { class: 'muted small' }, span(x.start, x.end)));
  })));
}

/* Medication and hormones: said even when there are none. */
function careFolds() {
  if (!inWeeks() || !sees('routine')) return null;
  const mine = recs('supplement').filter(x => !x.end || x.end >= now()), one = (kind, label, none, more) => { const l = mine.filter(x => classifyHomeItem(x) === kind);
    return fold(h('span', { class: 'fold-heading' }, h('span', { class: 'label block' }, label), h('span', { class: 'lead block' }, l.length ? l.map(x => tx(x.name)).join(' · ') : none)), null, l.length ? l.map(suppDetailBlock) : h('p', { class: 'muted' }, more)); };
  return h('div', { class: 'bottom-folds n2' },
    one('medication', t('medication', 'medicamento'), t('None in your plan', 'Ninguno en tu plan'), t('If you take any medication, tell your team.', 'Si tomas algún medicamento, avisa a tu equipo.')),
    one('hormone', t('hormones', 'hormonas'), t('None in your plan', 'Ninguna en tu plan'), t('Your hormones are reviewed in your control labs.', 'Tus hormonas se revisan en tus laboratorios de control.')));
}

/* Classifies supplement records into Medication, Hormone, Supplement, Habit (Skincare has section D). */
const MED_RE = /\b(trimetoprim|sulfametoxazol|esomeprazol|omeprazol|pantoprazol|amoxicilina|claritromicina|rifaximina|metronidazol|nitazoxanida|mounjaro|tirzepatida|semaglutida|ozempic|rybelsus|metformina|levotiroxina|rosuvastatina|atorvastatina)\b/i;
const HORM_RE = /\b(dhea(?:-s|\s+sr)?|progesterona|estradiol|testosterona|pregnenolona)\b/i;

function classifyHomeItem(x) {
  if (x.type === 'skincare') return 'skincare';
  if (x.type === 'habit') return 'habit';
  const rawName = [x.name?.es, x.name?.en, typeof x.name === 'string' ? x.name : ''].filter(Boolean).join(' ');
  if (MED_RE.test(rawName)) return 'medication';
  if (HORM_RE.test(rawName)) return 'hormone';
  return 'supplement';
}

/* C. TU SEMANA EN CASA */
const DAY_SHORT_ES = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const DAY_SHORT_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const HOME_LIMIT = 5;

function peptideDetailBlock(x) {
  const both = typeof x.indicated === 'number' && typeof x.applied === 'number';
  const left = both ? Math.max(0, x.indicated - x.applied) : null;
  const mine = recs('log').filter(l => l.done && l.item === itemOf(x)).length;
  const isMarked = marked(itemOf(x));
  const react = recs('reaction').filter(r => r.peptide === nameOf(x)).at(-1);
  const active = (!x.end || x.end >= now()) && (!x.start || x.start <= now());
  const facts = [
    [t('indicated', 'indicados'), x.indicated],
    [t('applied', 'aplicados'), x.applied],
    [t('delivered', 'entregados'), x.delivered],
    [t('pending', 'pendientes'), left],
  ].filter(([, v]) => v !== null && v !== undefined && v !== '');

  return h('div', { class: 'home-detail stack' },
    tx(x.scheme) && h('p', {}, tx(x.scheme)),
    (x.start || x.end) && h('p', { class: 'muted small' }, span(x.start, x.end)),
    facts.length > 0 && h('dl', { class: 'four compact-four' }, facts.map(([k, v]) => h('div', {},
      h('dt', { class: 'label' }, k),
      h('dd', { class: 'num' }, num(v))))),
    x.next_delivery && h('p', { class: 'muted small' }, t('Next delivery: ', 'Próxima entrega: ') + fmtDate(x.next_delivery)),
    list(x.how_to).length > 0 && h('div', { class: 'stack tight-stack' },
      h('p', { class: 'label' }, t('Instructions & precautions', 'Instrucciones y precauciones')),
      ...list(x.how_to).flatMap(y => y.split('\n')).filter(Boolean).map(y => h('p', { class: 'muted small' }, y))),
    mine > 0 && h('p', { class: 'muted small' }, t(`${mine} marked by you`, `${mine} marcadas por ti`) + (isMarked ? ' · ' + t('today is marked', 'hoy marcada') : '')),
    react && h('p', { class: 'muted small' }, t('Reaction reported. Your team can see it.', 'Reacción reportada. Tu equipo ya la puede ver.')),
    h('div', { class: 'actions compact-actions' },
      active && h('button', {
        type: 'button', class: isMarked ? 'btn2' : 'btn', 'data-k': 'pm-' + x.id,
        onclick: e => act(e.currentTarget, () => mark(itemOf(x), !isMarked), isMarked ? t('Mark removed', 'Marca quitada') : t('Application marked', 'Aplicación marcada'))
      }, isMarked ? t('Undo mark', 'Quitar marca') : t('Mark application', 'Marcar aplicación')),
      h('button', {
        type: 'button', class: 'btn2',
        onclick: () => modal(tx(x.name) + ' · ' + t('how to apply', 'cómo se aplica'),
          ...(list(x.how_to).length ? list(x.how_to).flatMap(y => y.split('\n')).filter(Boolean).map(y => h('p', {}, y)) : [h('p', {}, t('Ask your team before applying.', 'Pregunta a tu equipo antes de aplicarlo.'))]),
          urgent())
      }, t('How to apply', 'Cómo se aplica')),
      h('button', {
        type: 'button', class: 'btn2',
        onclick: () => ask(t('Report a reaction', 'Reportar una reacción'), tx(x.name),
          [area('text', t('What did you feel, and since when?', '¿Qué sentiste y desde cuándo?')), urgent()],
          t('Send to my team', 'Enviar a mi equipo'),
          f => send('reaction', { text: f.text, peptide: nameOf(x) }),
          t('Your team has it', 'Tu equipo ya lo tiene'))
      }, t('I had a reaction', 'Tuve una reacción'))));
}

function suppDetailBlock(x) {
  return h('div', { class: 'home-detail stack' },
    (tx(x.dose) || x.time) && h('p', {}, [tx(x.dose), x.time && moment(x.time)].filter(Boolean).join(' · ')),
    tx(x.why) && h('p', { class: 'muted' }, tx(x.why)),
    (x.start || x.end) && h('p', { class: 'muted small' }, [x.start && t('From ', 'Desde ') + fmtDate(x.start), x.end && t('until ', 'hasta ') + fmtDate(x.end)].filter(Boolean).join(' · ')));
}

function weekSection() {
  const peps = sees('peptides') ? recs('peptide').filter(x => !x.end || x.end >= now()) : [];
  const allSupps = sees('routine') ? recs('supplement').filter(x => !x.end || x.end >= now()).sort((a, b) => MOMENTS.indexOf(a.time) - MOMENTS.indexOf(b.time)) : [];
  const buckets = {
    peptide: peps,
    supplement: allSupps.filter(x => classifyHomeItem(x) === 'supplement'),
    medication: allSupps.filter(x => classifyHomeItem(x) === 'medication'),
    hormone: allSupps.filter(x => classifyHomeItem(x) === 'hormone'),
    habit: allSupps.filter(x => classifyHomeItem(x) === 'habit'),
  };
  const flat = inWeeks(), sooner = buckets.supplement.filter(x => dueOn({ ...x, days: [] }, plan(), planDay())), later = buckets.supplement.filter(x => !sooner.includes(x));
  const GROUPS = flat ? [['all', ''], later.length && ['later', t('Later in your plan', 'Más adelante en tu plan')]].filter(Boolean) : [
    ['peptide', t('Peptides', 'Péptidos')],
    ['supplement', t('Supplements', 'Suplementos')],
    ['medication', t('Medications', 'Medicamentos')],
    ['hormone', t('Hormones', 'Hormonas')],
    ['habit', t('Habits', 'Hábitos')],
  ].filter(([k]) => buckets[k].length > 0);

  if (flat) { buckets.all = [...peps, ...sooner, ...buckets.medication, ...buckets.hormone]; buckets.later = later; }
  if (!GROUPS.length) return null;
  if (!openHomeGroup || !GROUPS.some(([k]) => k === openHomeGroup)) openHomeGroup = GROUPS[0][0];

  const todayIdx = dow(now());
  const dayLabels = t('en', 'es') === 'es' ? DAY_SHORT_ES : DAY_SHORT_EN;
  const expandedItems = new Map();
  const expandedLists = new Set();

  const title = `${no()} · ` + t('your week at home', 'tu semana en casa');
  return live('stack home-week-block', up => [
    sectionLabel(title),
    ...GROUPS.map(([key, groupName]) => {
      const items = buckets[key];
      const isOpen = key === 'all' || openHomeGroup === key;
      const showAll = flat || expandedLists.has(key);
      const visible = showAll || items.length <= HOME_LIMIT ? items : items.slice(0, HOME_LIMIT);
      const activeItem = expandedItems.get(key) || null;

      return card('week-group' + (isOpen ? ' is-open' : ''),
        key !== 'all' && h('button', {
          type: 'button', class: 'week-group-head', 'data-k': 'wg-' + key,
          'aria-expanded': String(isOpen),
          onclick: () => { openHomeGroup = isOpen ? '__none__' : key; up(); }
        },
          h('span', { class: 'week-group-title' }, groupName),
          h('span', { class: 'week-group-count num muted' }, String(items.length)),
          icon('down')),
        isOpen && h('div', { class: 'week-table' },
          h('div', { class: 'week-head-row' },
            h('span', { class: 'label' }, t('what · dose & schedule', 'qué · dosis y horario')),
            h('span', { class: 'week-days-head', 'aria-hidden': 'true' },
              dayLabels.map((lbl, idx) => h('span', { class: idx === todayIdx ? 'is-today' : null }, lbl))),
            h('span', { class: 'week-chevron-spacer' })),
          h('ul', { class: 'week-rows' }, visible.map(x => {
            const id = x.id || tx(x.name);
            const rowOpen = activeItem === id;
            const { days } = weekDaysOf(x);
            const isPep = peps.includes(x), subLine = isPep
              ? briefText(x.scheme, 64)
              : briefText([tx(x.dose), x.time && moment(x.time)].filter(Boolean).join(' · '), 64);

            return h('li', { class: 'week-row' + (rowOpen ? ' is-open' : '') },
              h('button', {
                type: 'button', class: 'week-row-btn', 'data-k': 'wr-' + key + '-' + id,
                'aria-expanded': String(rowOpen),
                onclick: () => { expandedItems.set(key, rowOpen ? null : id); up(); }
              },
                h('span', { class: 'week-item-main' },
                  h('span', { class: 'week-item-name' }, tx(x.name)),
                  subLine && h('span', { class: 'week-item-sub muted' }, subLine)),
                h('span', {
                  class: 'week-dots', role: 'img',
                  'aria-label': days.length ? days.map(d => dayLabels[d]).join(', ') : t('as indicated', 'según indicación')
                }, dayLabels.map((_, idx) => h('span', { class: 'week-cell' + (idx === todayIdx ? ' is-today' : ''), 'aria-hidden': 'true' },
                  h('i', { class: days.includes(idx) ? 'on' : 'off' })))),
                icon('down')),
              rowOpen && (isPep ? peptideDetailBlock(x) : suppDetailBlock(x)));
          })),
          !flat && items.length > HOME_LIMIT && h('div', { class: 'week-more-wrap' },
            h('button', {
              type: 'button', class: 'btn2 small-pill', 'data-k': 'wm-' + key,
              onclick: () => { showAll ? expandedLists.delete(key) : expandedLists.add(key); up(); }
            }, showAll ? t('Show less', 'Ver menos') : t(`See all (${items.length})`, `Ver todos (${items.length})`)))));
    })
  ]);
}

/* D. SKINCARE */
function splitBrandName(fullName) {
  const str = String(fullName || '').trim();
  const m = str.match(/^([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9&.-]{1,18}(?:\s+[A-ZÁÉÍÓÚÑ]{2,14})?)\s+(.+)$/);
  if (m && /[a-záéíóúñ]/.test(m[2])) return { brand: m[1], title: m[2] };
  return { brand: '', title: str };
}

const vessel = n => (/ampou?l|serum|sérum|drop|gota|eye|ojo/i.test(n) ? 'vdrop' : /cream|cr[eè]m|b[aá]lsam|balm|mask|mascarilla/i.test(n) ? 'vjar' : 'vbottle');
function skincareSection() {
  if (!sees('routine')) return null;
  const items = recs('supplement').filter(x => x.type === 'skincare' && (!x.end || x.end >= now()));
  if (!items.length) return inWeeks() ? h('section', { class: 'stack' }, sectionLabel(`${no()} · ` + t('your skincare routine', 'tu rutina de skincare')), card('', empty(t('Your team will write your routine here', 'Tu equipo escribirá aquí tu rutina'), t('Morning and night, step by step.', 'Mañana y noche, paso a paso.')))) : null;

  const morning = items.filter(x => x.time === 'morning');
  const night = items.filter(x => x.time === 'night' || x.time === 'evening');
  const untimed = items.filter(x => !x.time || (x.time !== 'morning' && x.time !== 'night' && x.time !== 'evening'));

  const productCard = (x, idx) => {
    const { brand, title: prodTitle } = splitBrandName(tx(x.name));
    const brief = briefText(x.dose || x.why || '', 58);
    return h('button', {
      type: 'button', class: 'skin-card', 'data-k': 'skin-' + (x.id || idx),
      onclick: () => modal(tx(x.name),
        brand && fact(t('Brand', 'Marca'), brand),
        tx(x.dose) && fact(t('How to apply', 'Aplicación'), x.dose),
        x.time && fact(t('Time of day', 'Horario'), moment(x.time)),
        tx(x.why) && fact(t('Purpose', 'Función'), x.why),
        (x.start || x.end) && fact(t('Dates', 'Fechas'), span(x.start, x.end)))
    },
      h('span', { class: 'label num skin-step' }, t(`step ${idx + 1}`, `paso ${idx + 1}`)),
      h('span', { class: 'skin-thumb', 'aria-hidden': 'true' }, icon(vessel(tx(x.name)))),
      brand && h('span', { class: 'skin-brand' }, brand),
      h('span', { class: 'skin-name' }, prodTitle),
      brief && h('span', { class: 'skin-sub muted' }, brief));
  };

  return h('section', { class: 'stack skincare-block' },
    sectionLabel(`${no()} · ` + t('your skincare routine', 'tu rutina de skincare')),
    card('skincare-card stack',
      untimed.length === items.length && h('div', { class: 'between skin-top-note' },
        h('p', { class: 'muted small' }, t('Morning & night routine', 'Rutina de mañana y noche')),
        h('span', { class: 'muted small' }, t('order to confirm with your team', 'orden por confirmar con tu equipo'))),
      morning.length > 0 && h('div', { class: 'stack' },
        h('p', { class: 'skin-moment' }, icon('morning'), h('span', {}, t('Morning', 'Mañana'))),
        h('div', { class: 'skin-grid' }, morning.map(productCard))),
      night.length > 0 && h('div', { class: 'stack' },
        h('p', { class: 'skin-moment' }, icon('night'), h('span', {}, t('Night', 'Noche'))),
        h('div', { class: 'skin-grid' }, night.map(productCard))),
      untimed.length > 0 && h('div', { class: 'stack' },
        (morning.length > 0 || night.length > 0) && h('p', { class: 'skin-moment' }, h('span', {}, t('Daily care', 'Cuidado diario'))),
        h('div', { class: 'skin-grid' }, untimed.map(productCard)))));
}

/* E. PLANES ANTERIORES — single closed card at the end */
function previousPlans(current) {
  const others = recs('plan').filter(p => (!current || p.id !== current.id) && p.state !== 'cancelled');
  if (!others.length) return null;
  const allTreat = recs('treatment');
  return fold(t('My previous Longevity Journeys', 'Mis Longevity Journeys anteriores'), others.length,
    h('div', { class: 'stack prev-plans-list' }, others.map(p => {
      const linked = allTreat.filter(x => x.plan && x.plan === p.key);
      const heading = [...new Set([p.key, tx(p.name), planStage(p)].filter(Boolean))].join(' · ');
      return h('details', { class: 'prev-plan-item' },
        h('summary', {},
          h('span', { class: 'grow' },
            h('span', { class: 'block lead' }, heading),
            h('span', { class: 'muted small block' }, span(p.start, p.end, ending(p)))),
          icon('down')),
        h('div', { class: 'stack prev-plan-body' },
          p.months != null && fact(t('Duration', 'Duración'), t(`${p.months} months`, `${p.months} meses`)),
          p.progress_reported != null && fact(t('Progress noted by your clinic', 'Avance anotado por tu clínica'), String(p.progress_reported)),
          p.objectives?.length > 0 && fact(t('Objectives', 'Objetivos'), p.objectives),
          p.phases?.length > 0 && h('div', { class: 'stack tight-stack' },
            h('p', { class: 'label' }, t('Phases', 'Fases')),
            h('ul', { class: 'rows' }, p.phases.map((ph, i) => h('li', { class: 'supp' },
              h('p', { class: 'lead' }, [t(`Phase ${i + 1}`, `Fase ${i + 1}`), tx(ph.name)].filter(Boolean).join(' · ')),
              (ph.start || ph.end) && h('p', { class: 'muted small' }, span(ph.start, ph.end)),
              tx(ph.focus) && h('p', { class: 'muted small' }, tx(ph.focus)))))),
          linked.length > 0 && h('div', { class: 'stack tight-stack' },
            h('p', { class: 'label' }, t('Treatments', 'Tratamientos')),
            h('ul', { class: 'rows' }, linked.map(x => treatmentRow(x, false))))));
    })));
}

/* Discrete links to Health, Nutrition, Visits instead of duplicating full lists inside Plan. */
function relatedLinks() {
  const links = [
    sees('health') && (recs('indicator').length || recs('finding').length || recs('goal').length) && [t('Health & biomarkers', 'Diagnóstico y biomarcadores'), () => S.go('health')],
    sees('nutrition') && recs('nutrition').length > 0 && [t('Nutrition plan', 'Plan de nutrición'), () => S.go('nutrition')],
    sees('visits') && upcoming().length > 0 && [t('Upcoming visits', 'Próximas visitas'), () => S.go('visits')],
  ].filter(Boolean);
  if (!links.length) return null;
  return h('nav', { class: 'plan-links', 'aria-label': t('Related sections', 'Secciones relacionadas') },
    links.map(([label, fn]) => h('button', { type: 'button', class: 'chip discrete-link', onclick: fn }, label, icon('right'))));
}

export default function planPage() {
  if (planPid !== S.my?.patient?.id) { planPid = S.my?.patient?.id; selectedPhase = null; openArea = null; openHomeGroup = null; }
  no = counter(1);
  const p = plan(), go = progress();
  const peps = sees('peptides') ? recs('peptide') : [];
  const home = sees('routine') && recs('supplement').length > 0;
  const headerSub = p
    ? [p.key?.toLowerCase(), p.start || p.end ? span(p.start, p.end) : ending(p), planStage(p)].filter(Boolean).join(' · ')
    : t('your plan', 'tu plan');
  const top = head(headerSub, t('your Longevity Journey', 'tu Longevity Journey'));

  const emptyPlan = !p && !go && !peps.length && !home && !treatments().length;
  if (emptyPlan) {
    return [top, calmly(
      t('Your team is preparing your plan', 'Tu equipo está preparando tu plan'),
      t('When your doctor presents it, you will see here its phases, treatments and dates.', 'Cuando tu doctor te lo presente, verás aquí sus fases, tratamientos y fechas.'))];
  }

  /* Important clinical caution always remains visible when plan is paused or finished. */
  const caution = (home || peps.length > 0) && ['paused', 'finished'].includes(p?.state) && card('clinical-warning',
    h('p', { class: 'label' }, t('important clinical notice', 'aviso clínico importante')),
    h('p', {}, p.state === 'paused'
      ? t('Your plan is paused. Ask your team before continuing any home supplement or peptide.', 'Tu plan está en pausa. Pregunta a tu equipo antes de continuar con cualquier suplemento o péptido en casa.')
      : t('This belongs to your finished plan. Ask your team before continuing any home supplement or peptide.', 'Esto corresponde a tu plan terminado. Pregunta a tu equipo antes de continuar con cualquier suplemento o péptido en casa.')));

  return [top, h('div', { class: 'stack rise sections plan-sections' },
    caution,
    overview(p, go),
    phasesAndAreas(p),
    peptideCards(),
    weekSection(),
    careFolds(),
    skincareSection(),
    !peps.length && !home && sees('routine') && h('p', { class: 'muted aside' }, t('Your care at home will appear here when your doctor indicates it.', 'Tu cuidado en casa aparecerá aquí cuando tu doctor lo indique.')),
    previousPlans(p),
    relatedLinks())];
}
