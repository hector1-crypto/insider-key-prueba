import { h, t, tx, bar, toast, wave, modal } from '/insider-key-prueba/js/core.js';
import { S, recs, now, inWeeks, planDay, weeks, sees, plan, progress, sessions, upcoming, treatments, marked, mark, itemOf, between, dow, why, list, nameOf, send } from './state.js';
import { card, cols, gauge, icon, link, live, chips, weekDaysOf, briefText, ask, area, urgent } from './ui.js';
import { dueOn } from '/insider-key-prueba/js/routine.js';
import { openIndicator, compactReading, scale, numericValue, aimText, aimScale } from './health.js';
import { bodyTiles } from './nutrition.js';
import { openTreatmentModal } from './plan.js';
import { write } from './me.js';
import { longDate, shortDate, moment, visitState, planStage, ending, sessionsAre, sessionsNote } from './words.js';

const hello = () => {
  const hour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
  return hour < 12 ? t('good morning', 'buenos días') : hour < 19 ? t('good afternoon', 'buenas tardes') : t('good evening', 'buenas noches');
};
export const firstName = () => tx(S.my.patient.preferred) || tx(S.my.patient.name).split(' ')[0];

/* Current phase index only when dates determine it with certainty. */
export function currentPhaseIndex(p) {
  const items = p?.phases || [];
  if (!items.length) return -1;
  const byPhase = items.findIndex(x => x.start && x.start <= now() && (!x.end || x.end >= now()));
  if (byPhase >= 0) return byPhase;
  if (p?.start && p?.end && p.start <= now() && p.end >= now()) {
    const total = Math.max(1, between(p.start, p.end) + 1), at = Math.max(0, between(p.start, now()));
    return Math.min(items.length - 1, Math.floor((at / total) * items.length));
  }
  return -1;
}

/* Before the plan exists: where the person is, without inventing a percentage. */
const STEPS = [
  ['Your diagnosis', 'Tu diagnóstico', 'in_diagnosis'],
  ['Your studies', 'Tus estudios', 'in_studies'],
  ['Your plan', 'Tu plan', 'plan_in_progress plan_presented deciding'],
  ['Your Longevity Journey', 'Tu Longevity Journey', 'active closing renewing']
];
function path() {
  const at = Math.max(0, STEPS.findIndex(x => x[2].split(' ').includes(S.my.patient.state))), last = at === 3;
  return card('path',
    h('p', { class: 'label num' }, t(`step ${at + 1} of 4`, `paso ${at + 1} de 4`)),
    h('p', { class: 'mid' }, t(...STEPS[at])),
    h('p', { class: 'muted' }, last
      ? treatments().length || recs('supplement').length
        ? t('Your plan is ready to read. Your team will confirm your dates and progress.', 'Tu plan ya está listo para leer. Tu equipo confirmará tus fechas y tu avance.')
        : t('Your team is preparing the treatments of your plan.', 'Tu equipo está preparando los tratamientos de tu plan.')
      : t('Your team is working on this. The next step opens here on its own.', 'Tu equipo está trabajando en esto. El siguiente paso se abre aquí solo.')),
    h('ol', {}, STEPS.map((x, i) => h('li', { class: i < at ? 'past' : i === at ? 'at' : null, 'aria-current': i === at ? 'step' : null }, bar(i <= at ? 1 : 0), h('span', { class: 'small' }, t(...x))))));
}

/* Four real figures under the plan: the last body measurement, or the results the team is watching, or the treatments of the plan. */
const figure = (label, value, unit, foot, track, onclick, key) => h('button', { type: 'button', class: 'card fig', 'data-k': key, onclick }, h('span', { class: 'label' }, label), h('span', { class: 'fig-val num' + (String(value).length > 9 ? ' words' : '') }, value, unit && h('span', { class: 'unit' }, ' ' + unit)), track, h('span', { class: 'fig-foot' }, foot));
function figures() {
  const all = sees('health') ? recs('indicator') : [], body = bodyTiles(all, recs('goal'));
  const block = (text, kids) => h('section', { class: 'stack figs-block' }, h('p', { class: 'label sec' }, text), h('div', { class: 'figs n' + kids.length }, kids));
  if (body.length > 1) {
    const last = body.map(x => x.item.date).filter(Boolean).sort().at(-1);
    return block(t('02 · your body', '02 · tu cuerpo') + (last ? t(' · measured ', ' · medido el ') + shortDate(last) : ''), body.map(({ item, label, goal }, i) => {
      const { val, unit } = compactReading(item);
      return figure(label, val, unit, aimText(item, goal) || t('see detail', 'ver detalle'), aimScale(item, goal), () => openIndicator(item), 'fig' + i);
    }));
  }
  const watch = all.filter(x => ['priority', 'important'].includes(x.status) && numericValue(x.value) !== null && scale(x, true)).sort((a, b) => (a.status === 'priority' ? 0 : 1) - (b.status === 'priority' ? 0 : 1)).slice(0, 4);
  if (watch.length > 1) return block(t('02 · what your team is watching', '02 · lo que cuida tu equipo'), watch.map((x, i) => {
    const { val, unit } = compactReading(x);
    return figure(tx(x.name), val, unit, aimText(x) || t('see detail', 'ver detalle'), scale(x, true), () => openIndicator(x), 'fig' + i);
  }));
  const care = sees('plan') ? treatments().filter(x => +x.sessions).slice(0, 4) : [];
  if (care.length) return block(t('02 · your treatments', '02 · tus tratamientos'), care.map((x, i) => {
    const known = typeof x.done === 'number', total = +x.sessions;
    return figure(tx(x.name), known ? `${Math.min(x.done, total)}/${total}` : String(total), '', known ? t('sessions done', 'sesiones hechas') : sessionsAre(total, plan()?.state), null, () => openTreatmentModal(x), 'fig' + i);
  }));
  return null;
}

export function nextVisit(stepLabel = '02') {
  const all = upcoming(), a = all[0];
  if (!a) return null;
  const sameDay = all.filter(x => x.date === a.date && (!a.time || !x.time || x.time === a.time));
  const heading = sameDay.length > 1
    ? `${tx(a.treatment)} + ${sameDay.length === 2 ? tx(sameDay[1].treatment) : `${sameDay.length - 1}`}`
    : tx(a.treatment);
  const days = between(now(), a.date), when = days === 0 ? t('today', 'hoy') : days === 1 ? t('tomorrow', 'mañana') : t(`in ${days} days`, `en ${days} días`);
  return h('button', { type: 'button', class: 'card go stack', onclick: () => S.go('visits', a.date) },
    h('span', { class: 'grow' },
      h('span', { class: 'label' }, `${stepLabel} · ${t('next visit', 'próxima visita')} · ${when}`),
      h('span', { class: 'lead' }, heading),
      h('span', { class: 'muted' }, [longDate(a.date), a.with && t('with ', 'con ') + tx(a.with), a.time, visitState(a.state || 'to_confirm')].filter(Boolean).join(' · '))),
    h('span', { class: 'btn' }, t('see my visits', 'ver mis visitas')));
}

/* Maps any item to one of the 3 canonical Today tabs: morning, afternoon (noon/evening), night. */
function bucketOf(x) {
  if (x.time === 'night') return 'night';
  if (x.time === 'noon' || x.time === 'evening') return 'afternoon';
  if (x.time === 'morning') return 'morning';
  const raw = [tx(x.dose), tx(x.scheme), tx(x.name)].join(' ').toLowerCase();
  if (/dormir|noche|cena|acostar|bed|night|dinner/.test(raw)) return 'night';
  if (/tarde|comida|mediod[ií]a|lunch|noon|afternoon|evening/.test(raw)) return 'afternoon';
  return 'morning';
}

/* Safe check for an active plan whose start date was not entered: allows full-plan daily/weekday items, excludes sub-window courses (e.g. days 15-24). */
function safePlanWideToday(x, p, d) {
  if (!p || !['active', 'closing'].includes(p.state)) return false;
  if ((x.start && x.start > d) || (x.end && x.end < d) || (p.end && p.end < d && !x.end)) return false;
  const { days } = weekDaysOf(x);
  if (!days.includes(dow(d))) return false;
  const raw = [x.name?.es, x.name?.en, typeof x.name === 'string' ? x.name : '', x.dose?.es, x.dose?.en, typeof x.dose === 'string' ? x.dose : '', x.scheme?.es, x.scheme?.en, typeof x.scheme === 'string' ? x.scheme : ''].filter(Boolean).join(' · ');
  if (/(?:fases?|phases?|ciclos?|cycles?)\s+\d/i.test(raw)) return false;
  const win = raw.match(/(?:d[ií]as?|days?)\s+(\d+)\s*(?:al?|to|–|-)\s*(\d+)/i);
  if (win) {
    const lo = +win[1], hi = +win[2], spanDays = (p.months || 0) * 30;
    return lo === 1 && spanDays > 0 && hi >= spanDays - 5;
  }
  const wWin = raw.match(/(?:semanas?|weeks?)\s+(\d+)\s*(?:a|al?|to|–|-)\s*(\d+)/i);
  if (wWin) {
    const lo = +wWin[1], hi = +wWin[2], spanWeeks = Math.round((p.months || 0) * 4);
    return lo === 1 && spanWeeks > 0 && hi >= spanWeeks;
  }
  if (/(?:^|[^\p{L}])(?:d[ií]as?|semanas?|mes(?:es)?|days?|weeks?|months?)\s+\d/iu.test(raw)) return false;
  return true;
}

function openTaskDetail(entry) {
  if (entry.group) {
    modal(entry.title,
      h('p', { class: 'muted' }, t('Products indicated by your team:', 'Productos indicados por tu equipo:')),
      h('ul', { class: 'rows' }, entry.group.map(x => h('li', { class: 'supp' },
        h('p', { class: 'lead' }, tx(x.name)),
        (tx(x.dose) || tx(x.why)) && h('p', { class: 'muted small' }, [tx(x.dose), tx(x.why)].filter(Boolean).join(' · '))))),
      h('button', { type: 'button', class: 'btn2', onclick: e => { e.currentTarget.closest('dialog')?.close(); S.go('plan'); } }, t('See skincare in Plan', 'Ver skincare en Plan')));
    return;
  }
  const x = entry.raw;
  if (entry.isPeptide) {
    modal(tx(x.name),
      tx(x.scheme) && h('div', {}, h('p', { class: 'label' }, t('indication', 'indicación')), h('p', {}, tx(x.scheme))),
      list(x.how_to).length > 0 && h('div', {}, h('p', { class: 'label' }, t('how to apply', 'cómo se aplica')), ...list(x.how_to).flatMap(y => y.split('\n')).filter(Boolean).map(y => h('p', {}, y))),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn2', onclick: e => { e.currentTarget.closest('dialog')?.close(); ask(t('Report a reaction', 'Reportar una reacción'), tx(x.name), [area('text', t('What did you feel, and since when?', '¿Qué sentiste y desde cuándo?')), urgent()], t('Send to my team', 'Enviar a mi equipo'), f => send('reaction', { text: f.text, peptide: nameOf(x) }), t('Your team has it', 'Tu equipo ya lo tiene')); } }, t('I had a reaction', 'Tuve una reacción')),
        h('button', { type: 'button', class: 'btn2', onclick: e => { e.currentTarget.closest('dialog')?.close(); S.go('plan'); } }, t('See in Plan', 'Ver en Plan'))),
      urgent());
    return;
  }
  modal(tx(x.name),
    (tx(x.dose) || x.time) && h('div', {}, h('p', { class: 'label' }, t('indication', 'indicación')), h('p', {}, [tx(x.dose), x.time && moment(x.time)].filter(Boolean).join(' · '))),
    tx(x.why) && h('div', {}, h('p', { class: 'label' }, t('why it is in your plan', 'para qué está en tu plan')), h('p', {}, tx(x.why))),
    (x.start || x.end) && h('p', { class: 'muted small' }, [x.start && t('from ', 'desde ') + longDate(x.start), x.end && t('until ', 'hasta ') + longDate(x.end)].filter(Boolean).join(' · ')));
}

function collectTodayEntries() {
  const p = plan(), d = planDay();
  const supps = sees('routine') ? recs('supplement') : [];
  const peps = sees('peptides') ? recs('peptide') : [];
  let dueSupps = supps.filter(x => dueOn(x, p, d));
  let duePeps = peps.filter(x => dueOn({ ...x, dose: x.scheme }, p, d));
  if (!dueSupps.length && !duePeps.length && p && !p.start && ['active', 'closing'].includes(p.state)) {
    dueSupps = supps.filter(x => safePlanWideToday(x, p, d));
    duePeps = peps.filter(x => safePlanWideToday({ ...x, dose: x.scheme }, p, d));
  }
  const untimedSkin = dueSupps.filter(x => x.type === 'skincare' && !x.time);
  const restSupps = untimedSkin.length >= 3 ? dueSupps.filter(x => !(x.type === 'skincare' && !x.time)) : dueSupps;
  const entries = [
    ...duePeps.map(x => ({
      id: 'pep-' + x.id,
      logKey: itemOf(x),
      bucket: bucketOf(x),
      title: tx(x.name),
      sub: briefText(x.scheme, 54) || t('As indicated', 'Según indicación'),
      raw: x,
      isPeptide: true,
    })),
    ...(untimedSkin.length >= 3 ? [{
      id: 'skin-group',
      logKey: 'Skincare · morning',
      bucket: 'morning',
      title: t('Skincare routine', 'Rutina de skincare'),
      sub: t(`${untimedSkin.length} products`, `${untimedSkin.length} productos`),
      group: untimedSkin,
    }] : []),
    ...restSupps.map(x => ({
      id: 'sup-' + x.id,
      logKey: itemOf(x),
      bucket: bucketOf(x),
      title: tx(x.name),
      sub: briefText(x.dose, 54) || (x.time ? moment(x.time) : briefText(x.why, 48)),
      raw: x,
    })),
  ];
  return entries;
}

const BUCKETS = [
  ['morning', 'morning', ['Morning', 'Mañana']],
  ['afternoon', 'afternoon', ['Afternoon', 'Tarde']],
  ['night', 'night', ['Night', 'Noche']],
];
const MAX_VISIBLE = 4;

function routine() {
  const entries = collectTodayEntries();
  if (!entries.length) return null;
  const soon = planDay() > now(), done = new Set(soon ? [] : entries.filter(x => marked(x.logKey)).map(x => x.id));
  const count = h('span', { class: 'label num routine-count', 'aria-live': 'polite' });
  const updateCount = () => { count.textContent = soon ? shortDate(planDay()) : t(`${done.size} of ${entries.length}`, `${done.size} de ${entries.length}`); };
  updateCount();

  const available = BUCKETS.filter(([k]) => entries.some(e => e.bucket === k));
  const hour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
  const byClock = hour < 12 ? 'morning' : hour < 19 ? 'afternoon' : 'night';
  let picked = available.some(([k]) => k === byClock) ? byClock : (available[0]?.[0] || 'morning');
  let showAll = false;

  return card('routine stack',
    h('div', { class: 'between' }, h('h2', {}, soon ? t('Your first day', 'Tu primer día') : t("Today's plan", 'Tu plan del día')), count),
    live('stack', up => {
      const tabs = BUCKETS.map(([k, ic, lbl]) => [k, [icon(ic), t(...lbl)]]);
      const listForTab = entries.filter(e => e.bucket === picked);
      const visible = showAll || listForTab.length <= MAX_VISIBLE ? listForTab : listForTab.slice(0, MAX_VISIBLE);
      const tabName = t(...BUCKETS.find(([k]) => k === picked)[2]).toLowerCase();
      const allTabDone = listForTab.length > 0 && listForTab.every(e => done.has(e.id));

      const row = e => {
        const isDone = done.has(e.id);
        const tick = h('button', {
          type: 'button', class: 'tick', 'data-k': 'tk-' + e.id,
          'aria-label': `${e.title} · ${isDone ? t('marked done', 'marcado como realizado') : t('mark as done', 'marcar como realizado')}`,
          'aria-pressed': String(isDone),
          onclick: async ev => {
            ev.stopPropagation();
            const on = !done.has(e.id);
            on ? done.add(e.id) : done.delete(e.id);
            tick.setAttribute('aria-pressed', String(on));
            updateCount();
            tick.disabled = true;
            try { await mark(e.logKey, on); if (on) wave(tick); }
            catch (err) { on ? done.delete(e.id) : done.add(e.id); tick.setAttribute('aria-pressed', String(!on)); updateCount(); toast(why(err)); }
            tick.disabled = false;
            up();
          }
        }, h('span', { class: 'round' }, icon('check')));

        const openBtn = h('button', {
          type: 'button', class: 'task-body', 'data-k': 'tb-' + e.id,
          onclick: () => openTaskDetail(e)
        },
          h('span', { class: 'grow' },
            h('span', { class: 'lead block task-title' }, e.title),
            e.sub && h('span', { class: 'muted block task-sub' }, e.sub)),
          icon('right'));

        return h('li', { class: 'task' }, soon ? h('span', { class: 'tick', 'aria-hidden': 'true' }, h('span', { class: 'round' })) : tick, openBtn);
      };

      return [
        chips(tabs, picked, k => { picked = k; showAll = false; up(); }, t('Time of day', 'Momento del día'), 'routine-tabs'),
        listForTab.length
          ? h('ul', { class: 'rows task-list' }, visible.map(row))
          : h('p', { class: 'muted small routine-empty' }, t('Nothing scheduled for this time.', 'Sin actividades programadas en este horario.')),
        listForTab.length > MAX_VISIBLE && h('button', {
          type: 'button', class: 'link small-link', 'data-k': 'routine-more',
          onclick: () => { showAll = !showAll; up(); }
        }, showAll ? t('Show less', 'Ver menos') : t(`See all (${listForTab.length})`, `Ver todas (${listForTab.length})`)),
        !soon && listForTab.length > 0 && h('button', {
          type: 'button', class: 'btn2 mark-all', 'data-k': 'mark-all-' + picked,
          onclick: async ev => {
            const btn = ev.currentTarget, target = !allTabDone;
            const todo = listForTab.filter(e => done.has(e.id) !== target);
            if (!todo.length) return;
            btn.disabled = true;
            try {
              for (const e of todo) {
                await mark(e.logKey, target);
                target ? done.add(e.id) : done.delete(e.id);
              }
              updateCount();
              if (target) wave(btn);
            } catch (err) { toast(why(err)); }
            btn.disabled = false;
            up();
          }
        }, allTabDone ? t(`Unmark: ${tabName}`, `Desmarcar: ${tabName}`) : t(`Mark all: ${tabName}`, `Marcar todo: ${tabName}`))
      ];
    }));
}

export default function today() {
  const p = plan(), go = progress(), hi = hello() + ', ';
  const top = h('header', { class: 'head' },
    h('div', { class: 'head-t' },
      h('p', { class: 'label' }, longDate(now()).toLowerCase()),
      h('h1', { tabindex: '-1' }, hi, h('button', {
        type: 'button', class: 'name',
        'aria-label': firstName() + ' · ' + t('open my profile', 'abrir mi perfil'),
        onclick: () => S.go('me')
      }, firstName()))));

  const phIdx = currentPhaseIndex(p), phaseObj = phIdx >= 0 ? p.phases[phIdx] : null, wk = inWeeks() ? weeks(p) : null, ses = sees('plan') && !wk ? sessions() : null, early = wk?.at === 0 ? p.phases?.[0] : null;
  let weekText = '';
  if (p?.start && p.end) {
    const allDays = Math.max(1, between(p.start, p.end) + 1), day = between(p.start, now()) + 1, all = Math.ceil(allDays / 7);
    weekText = day === 0 ? t('starts tomorrow', 'empieza mañana') : day < 1 ? t(`starts in ${1 - day} days`, `empieza en ${1 - day} días`) : day > allDays ? '' : t(`week ${Math.ceil(day / 7)} of ${all}`, `semana ${Math.ceil(day / 7)} de ${all}`);
  }
  const share = ses && ses.done !== null ? Math.round(100 * ses.done / ses.total) : null;
  const ownName = tx(phaseObj ? phaseObj.name : p?.name).replace(/^(fase|phase)\s+\S+\s*·?\s*/i, '').trim(), subtitle = wk || /^longevity journey$/i.test(ownName) ? '' : ownName;
  const heading = early ? t('Phase 1', 'Fase 1') : phaseObj ? t(`Phase ${phIdx + 1}`, `Fase ${phIdx + 1}`) : p ? (p.key || planStage(p)) : '';
  const meta = p && [planStage(p), weekText || ending(p) || (p.end && t('until ', 'hasta el ') + shortDate(p.end))].filter(Boolean).join(' · ');
  const aim = tx((phaseObj || early)?.focus) || tx(p?.objectives?.[0]);
  const ring = wk ? gauge('today', wk.value, { label: t('01 · your progress', '01 · tu avance'), sub: wk.at ? t(`week ${wk.at} of ${wk.total}`, `semana ${wk.at} de ${wk.total}`) : t(`of ${wk.total} weeks`, `de ${wk.total} semanas`) })
    : ses
    ? gauge('today', share === null ? 0 : share / 100, { big: share === null ? ses.total : ses.done, unit: '', parts: { done: ses.done || 0, total: ses.total }, label: t('01 · your sessions', '01 · tus sesiones'),
        sub: share === null ? sessionsAre(ses.total, p?.state) : t(`of ${ses.total} sessions`, `de ${ses.total} ${ses.total === 1 ? 'sesión' : 'sesiones'}`),
        said: share === null ? `${ses.total} ${sessionsAre(ses.total, p?.state)}` : t(`${ses.done} of ${ses.total} sessions done`, `${ses.done} de ${ses.total} sesiones hechas`) })
    : go ? gauge('today', go.value, { label: t('01 · your progress', '01 · tu avance'), sub: weekText }) : null;

  const main = (go || p) && sees('plan')
    ? card('journey light' + (ring ? '' : ' no-ring'), ring,
      h('div', { class: 'stack journey-copy' },
        h('p', { class: 'label' }, (ring ? '' : '01 · ') + t('your longevity journey', 'tu longevity journey')),
        heading && h('p', { class: 'journey-phase' }, heading),
        subtitle && h('p', { class: 'lead' }, subtitle),
        meta && h('p', { class: 'small muted' }, meta),
        aim && h('p', { class: 'journey-focus' }, aim),
        share !== null && h('p', { class: 'journey-share' }, h('strong', { class: 'num' }, share + ' %'), t(' of your sessions', ' de tus sesiones')),
        ses && sessionsNote(ses, p?.state) && h('p', { class: 'journey-share' }, sessionsNote(ses, p?.state)),
        h('button', { class: 'btn', type: 'button', onclick: () => S.go('plan') }, t('see the whole plan', 'ver todo el plan'))))
    : path();

  const bodyRow = figures();
  const visit = nextVisit(bodyRow ? '03' : '02');
  const dailyPlan = sees('routine') || sees('peptides') ? routine() : null;
  const fallbackLinks = !visit && !dailyPlan && card('quick', h('ul', { class: 'rows' },
    sees('visits') && link(t('No visits scheduled', 'Sin citas agendadas'), t('See calendar or request a time', 'Ver calendario o pedir horario'), () => S.go('visits'), 'visits'),
    link(t('Ask my team', 'Preguntar a mi equipo'), t('They read and answer here', 'Leen y responden aquí'), () => write(t('Ask my team', 'Preguntar a mi equipo')), 'chat')));

  return [top, cols([main, bodyRow], [visit, dailyPlan, fallbackLinks])];
}
