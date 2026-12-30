import { h, t, tx, fmtDate, modal } from '/insider-key-prueba/js/core.js';
import { S, recs, now, dow, list, inWeeks } from './state.js';
import { head, card, empty, live, num, calmly, fold, icon, sectionLabel, weekDaysOf, briefText, glide, counter } from './ui.js';
import { aimText, aimScale, openIndicator, scale, compactReading } from './health.js';
import { shortDate, moment } from './words.js';

const plain = x => [x.name?.en, x.name?.es, typeof x.name === 'string' ? x.name : ''].filter(Boolean).join(' ').toLowerCase();

/* Up to 4 relevant body composition indicators when available in published records. */
const BODY_SLOTS = [
  [/^(peso|weight)\b/i, ['weight', 'peso'], /peso|weight/i],
  [/porcentaje de grasa|body fat percentage|^grasa corporal$|^body fat$/i, ['body fat', 'grasa corporal'], /grasa corporal|porcentaje de grasa|body fat|fat percentage/i],
  [/tronco|trunk|visceral|cintura|waist/i, null, /tronco|trunk|visceral|cintura|waist/i],
  [/m[uú]scul|muscle/i, ['muscle', 'músculo'], /m[uú]scul|muscle/i],
  [/agua|water/i, ['water', 'agua'], /agua|water/i],
];

/* A goal goes next to a measurement only when it is about that same measurement: same body part, and the
   value it starts from ("0.94 → 0.90") is the value measured. */
const PARTS = [/cintura|waist|\bicc\b|\bwhr\b/i, /visceral/i, /tronco|trunk/i];
function belongs(goal, item, re) {
  const text = [goal.text?.en, goal.text?.es, goal.text].filter(x => typeof x === 'string').join(' '), name = plain(item), part = PARTS.find(p => p.test(name));
  if (!(part || re).test(text) || PARTS.some(p => p !== part && p.test(text) && !p.test(name))) return false;
  const from = tx(goal.target).includes('→') ? tx(goal.target).split('→')[0].replace(',', '.').match(/\d+(?:\.\d+)?/) : null, value = Number(String(item.value).replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0]);
  return !from || !value || Math.abs(from[0] - value) <= Math.max(.011, value * .02);
}

/* One measurement that every page reads in the same way. */
export const bodyTiles = (all, goals) => matchBodyTiles(all.filter(x => x.study === 'body' && x.value !== null && x.value !== undefined && x.value !== ''), goals);
function matchBodyTiles(measured, goals) {
  const used = new Set(), out = [];
  for (const [re, fixedLabel, goalRe] of BODY_SLOTS) {
    if (out.length >= 4) break;
    const item = measured.find(x => !used.has(x.id || tx(x.name)) && re.test(plain(x)));
    if (!item) continue;
    used.add(item.id || tx(item.name));
    const g = goals.find(q => belongs(q, item, goalRe));
    const label = fixedLabel ? t(...fixedLabel) : tx(item.name).toLowerCase();
    out.push({ item, label, goal: g });
  }
  return out;
}

/* Splits a food item like "Alcohol: máximo 1 copa por semana" into a short pill label + full detail. */
function splitFoodEntry(str) {
  const clean = String(str || '').trim();
  const colonIdx = clean.indexOf(':');
  if (colonIdx > 2 && colonIdx < 42) {
    return { short: clean.slice(0, colonIdx).trim(), detail: clean.slice(colonIdx + 1).trim(), full: clean };
  }
  if (clean.length <= 42) return { short: clean, detail: '', full: clean };
  const cut = clean.slice(0, 38).replace(/\s+\S*$/, '').trim();
  return { short: cut + '…', detail: clean, full: clean };
}

/* Parses explicit daily protein or energy targets ONLY when written in the patient's nutrition goal/notes. */
function extractDailyMetrics(n) {
  const source = [tx(n?.goal), ...list(n?.notes)].filter(Boolean).join(' · ');
  const protM = source.match(/(\d+\s*(?:a|–|—|-|to)\s*\d+|\d+)\s*g\s+(?:de\s+)?prote[ií]na/i)
    || source.match(/prote[ií]na\s*:?\s*(\d+\s*(?:a|–|—|-|to)\s*\d+|\d+)\s*g/i);
  const kcalM = source.match(/([\d,]+\s*(?:a|–|—|-|to)\s*[\d,]+|[\d,]{3,5})\s*kcal/i);
  return {
    protein: protM ? protM[1].replace(/\s*(?:a|to)\s*/i, '–').replace(/\s+/g, '') : '',
    kcal: kcalM ? kcalM[1].replace(/\s*(?:a|to)\s*/i, '–').replace(/\s+/g, '') : '',
  };
}

const WORKOUT_RE = /\b(fuerza|entreno|entrenamiento|caminata|correr|p[aá]del|golf|tenis|yoga|pilates|cardio|ejercicio|bicicleta|nataci[oó]n|descanso\s+(?:activo|total)|walk|run|strength|workout|gym|training|active\s+rest)\b/i;

function trainingSection(habits, no) {
  const workouts = habits.filter(h => (Array.isArray(h.days) && h.days.length > 0) || WORKOUT_RE.test([tx(h.name), tx(h.dose)].join(' ')));
  if (!workouts.length) return null;

  const dayNamesEs = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
  const dayNamesEn = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const fullDayEs = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const fullDayEn = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const todayIdx = dow(now());
  let pickedDay = todayIdx;

  const byDay = Array.from({ length: 7 }, (_, d) => workouts.filter(w => {
    const { days, explicit } = weekDaysOf(w);
    return explicit ? days.includes(d) : (!w.days?.length && !/cada\s+\d+\s+d[ií]as/i.test(tx(w.dose) || '') && workouts.length === 1);
  }));
  if (!byDay.some(x => x.length)) return !inWeeks() ? null : h('section', { class: 'stack' }, sectionLabel(`${no} · ` + t('your weekly training', 'tu semana de entrenamiento')),
    card('training-card', h('ul', { class: 'rows' }, workouts.map(x => h('li', { class: 'supp' }, h('p', { class: 'lead' }, tx(x.name)), h('p', { class: 'muted small' }, tx(x.dose)), tx(x.why) && h('p', { class: 'muted small' }, tx(x.why)))))));

  return live('stack training-block', up => {
    const shortLabels = t('en', 'es') === 'es' ? dayNamesEs : dayNamesEn;
    const fullLabels = t('en', 'es') === 'es' ? fullDayEs : fullDayEn;
    const activeItems = byDay[pickedDay];

    return [
      sectionLabel(`${no} · ` + t('your weekly training', 'tu semana de entrenamiento')),
      card('training-card stack',
        glide(h('div', { class: 'training-week', role: 'group', 'aria-label': t('Weekly training', 'Entrenamiento semanal') },
          shortLabels.map((lbl, idx) => {
            const dayItems = byDay[idx];
            const activity = dayItems[0] ? tx(dayItems[0].name) : t('Rest', 'Descanso');
            const isToday = idx === todayIdx;
            return h('button', {
              type: 'button', class: 'train-day', 'data-k': 'tr-' + idx,
              'aria-pressed': String(pickedDay === idx),
              onclick: () => { pickedDay = idx; up(); }
            },
              h('span', { class: 'train-dow' }, isToday ? `${lbl} · ${t('today', 'hoy')}` : lbl),
              h('span', { class: 'train-act' }, briefText(activity, 18)),
              dayItems.length > 0 && h('i', { class: 'train-dot', 'aria-hidden': 'true' }));
          })), 'training'),
        h('div', { class: 'training-detail between' },
          h('p', {},
            h('strong', {}, fullLabels[pickedDay]),
            ' · ',
            activeItems.length
              ? activeItems.map(x => tx(x.name)).join(' + ')
              : t('Recovery / free day', 'Día libre o recuperación')),
          activeItems.length > 0 && h('p', { class: 'muted small' },
            activeItems.map(x => [tx(x.dose), tx(x.why)].filter(Boolean).join(' · ')).filter(Boolean).join(' · '))))
    ];
  });
}

export default function nutrition() {
  const n = recs('nutrition').sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0];
  const measured = recs('indicator').filter(x => x.study === 'body' && x.value !== null && x.value !== undefined && x.value !== '');
  const goals = recs('goal');
  const allSupps = recs('supplement').filter(x => !x.end || x.end >= now());
  const habits = allSupps.filter(x => x.type === 'habit');
  const nutritionalSupps = allSupps.filter(x => (x.type || 'supplement') === 'supplement');

  const top = head(t('nutrition & movement', 'nutrición y movimiento'), t('your personal nutrition journey', 'tu nutrición personal'));
  const bodyCards = matchBodyTiles(measured, goals);

  if (!n && !bodyCards.length && !habits.length) {
    return [top, calmly(
      t('Your team is preparing your nutrition plan', 'Tu equipo está preparando tu plan de nutrición'),
      t('Your goal, meals, food map and body composition will appear here.', 'Aquí aparecerán tu meta, horarios de comida, mapa de alimentos e indicadores corporales.'))];
  }

  /* 00. META PRINCIPAL + 4 INDICADORES CORPORALES */
  const latestBodyDate = measured.map(x => x.date).filter(Boolean).sort().at(-1);
  const remeasureNote = bodyCards.map(b => tx(b.goal?.remeasure)).find(Boolean);
  const goalHero = (tx(n?.goal) || bodyCards.length > 0) && card('nutrition-hero light stack',
    h('div', { class: 'between hero-meta-row' },
      h('p', { class: 'label' }, [t('your goal', 'tu meta'), remeasureNote].filter(Boolean).join(' · ')),
      latestBodyDate && h('span', { class: 'muted small' }, `InBody · ${shortDate(latestBodyDate)}`)),
    tx(n?.goal) && h('h2', { class: 'nutrition-headline' }, tx(n.goal)),
    bodyCards.length > 0 && h('div', { class: 'body-grid n' + bodyCards.length }, bodyCards.map(({ item, label, goal }) => {
      const { val, unit } = compactReading(item);
      const targetStr = aimText(item, goal);
      const track = aimScale(item, goal);
      const prev = item.series?.length >= 2 ? item.series[0]?.value : null;
      const curNum = typeof item.value === 'number' ? item.value : null;
      const deltaStr = typeof prev === 'number' && typeof curNum === 'number' && prev !== curNum
        ? `${curNum > prev ? '+' : ''}${num(Math.round((curNum - prev) * 10) / 10)} ${unit}`
        : (item.date ? shortDate(item.date) : '');

      return h('button', { type: 'button', class: 'body-tile', onclick: () => openIndicator(item) },
        h('span', { class: 'label' }, label),
        h('span', { class: 'body-val num' }, val, unit && h('span', { class: 'body-unit' }, ' ' + unit)),
        track || h('span', { class: 'scale-spacer' }),
        h('span', { class: 'body-foot small' },
          h('span', { class: 'muted' }, deltaStr),
          targetStr && h('strong', {}, targetStr)));
    })));

  /* 01. HORARIOS DE COMIDA EN TARJETAS HORIZONTALES (solo detalle de la comida seleccionada) */
  const meals = [...(n?.meals || [])].sort((a, b) => tx(a.time).localeCompare(tx(b.time)));
  const no = counter(), mealNo = (meals.length > 0 || inWeeks()) && no();
  let pickedMeal = 0;
  const mealsSection = !meals.length ? inWeeks() && h('section', { class: 'stack' }, sectionLabel(`${mealNo} · ` + t("today's meals", 'tus comidas de hoy'), t('by your nutritionist', 'por tu nutriólogo')),
    card('', empty(t('Your meals and times are set with nutrition', 'Tus comidas y horarios se definen con nutrición'), t('Meanwhile, use your food map.', 'Mientras tanto, guíate con tu mapa de alimentos.')))) : live('stack', up => {
    const active = meals[pickedMeal] || meals[0];
    const parts = list(active.text).flatMap(x => x.split(/\n|;\s+/)).map(x => x.trim()).filter(Boolean);
    return [
      sectionLabel(`${mealNo} · ` + t("today's meals", 'tus comidas de hoy'), t('by your nutritionist', 'por tu nutriólogo')),
      card('meals-card stack',
        glide(h('div', { class: 'meals-strip', role: 'group', 'aria-label': t('Meals', 'Comidas') }, meals.map((m, i) => h('button', {
          type: 'button', class: 'meal-btn', 'data-k': 'meal-' + i,
          'aria-pressed': String(pickedMeal === i),
          onclick: () => { pickedMeal = i; up(); }
        },
          h('span', { class: 'meal-time num' }, tx(m.time) || `0${i + 1}`),
          h('span', { class: 'meal-title' }, tx(m.name))))), 'meals'),
        h('div', { class: 'meal-detail stack fade', 'aria-live': 'polite' },
          h('h3', { class: 'meal-detail-title' }, tx(active.name)),
          parts.every(p => /^[^:]{3,90}:\s/.test(p))
            ? h('ul', { class: 'rows' }, parts.map(p => h('li', { class: 'supp' }, h('p', { class: 'lead' }, p.slice(0, p.indexOf(':'))), h('p', { class: 'muted small' }, p.slice(p.indexOf(':') + 1).trim().replace(/^./, c => c.toUpperCase())))))
            : parts.length > 1
            ? h('div', { class: 'chips' }, parts.map(p => h('span', { class: 'chip meal-pill' }, p)))
            : h('p', {}, tx(active.text))))
    ];
  });

  /* 02. MAPA DE ALIMENTOS POR CATEGORÍAS (mostrar únicamente la categoría seleccionada) */
  const rawAvoid = list(n?.avoid);
  const additives = rawAvoid.filter(x => /^aditivos\s*:/i.test(x));
  const mainAvoid = additives.length ? rawAvoid.filter(x => !/^aditivos\s*:/i.test(x)) : rawAvoid;
  const rawPrefer = list(n?.prefer);
  const untilLabel = n?.avoid_until
    ? (n.avoid_until >= now() ? t('until ', 'hasta ') : t('was until ', 'era hasta ')) + shortDate(n.avoid_until)
    : t('in your current plan', 'en tu plan actual');

  const foodCategories = [
    mainAvoid.length > 0 && ['avoid', t('Avoid', 'Evitar'), untilLabel, mainAvoid.map(splitFoodEntry)],
    additives.length > 0 && ['additives', t('Additives', 'Aditivos'), t('check labels', 'revisa la etiqueta'), additives.map(x => splitFoodEntry(x.replace(/^aditivos\s*:\s*/i, '')))],
    rawPrefer.length > 0 && ['prefer', t('Prefer', 'Favorecer'), t('prioritize daily', 'prioriza en tu día'), rawPrefer.map(splitFoodEntry)],
  ].filter(Boolean);

  const foodNo = foodCategories.length > 0 && no();
  let pickedCat = foodCategories[0]?.[0] || 'avoid', pickedFood = 0;
  const foodMapSection = foodCategories.length > 0 && live('stack', up => {
    const curCat = foodCategories.find(([k]) => k === pickedCat) || foodCategories[0];
    const entries = curCat[3];
    if (pickedFood >= entries.length) pickedFood = 0;
    const selectedEntry = entries[pickedFood];

    return [
      sectionLabel(`${foodNo} · ` + t('your food map', 'tu mapa de alimentos')),
      card('food-map-card stack',
        glide(h('div', { class: 'food-cats', role: 'group', 'aria-label': t('Food categories', 'Categorías de alimentos') },
          foodCategories.map(([key, name, sub, arr], idx) => h('button', {
            type: 'button',
            class: 'food-cat-btn' + (idx === 0 ? ' is-primary' : '') + (curCat[0] === key ? ' is-selected' : ''),
            'data-k': 'fcat-' + key,
            'aria-pressed': String(curCat[0] === key),
            onclick: () => { pickedCat = key; pickedFood = 0; up(); }
          },
            h('span', { class: 'food-cat-num num' }, String(arr.length)),
            h('span', { class: 'food-cat-copy' },
              h('strong', { class: 'block' }, name),
              h('span', { class: 'muted small block' }, sub))))), 'foodcats'),
        h('div', { class: 'chips food-pills' }, entries.map((entry, idx) => h('button', {
          type: 'button', class: 'chip food-pill', 'data-k': 'fp-' + curCat[0] + '-' + idx,
          'aria-pressed': String(pickedFood === idx),
          onclick: () => { pickedFood = idx; up(); }
        }, h('i', { class: 'pill-dot', 'aria-hidden': 'true' }), entry.short))),
        selectedEntry && h('div', { class: 'food-explain between' },
          h('strong', {}, selectedEntry.short.replace(/…$/, '')),
          h('span', { class: 'muted' }, selectedEntry.detail || selectedEntry.full)))
    ];
  });

  /* 03. PROTEÍNA, ENERGÍA, AGUA Y SUPLEMENTACIÓN + REGLAS */
  const { protein, kcal } = extractDailyMetrics(n);
  const dailyTiles = [
    protein && card('daily-tile stack',
      h('p', { class: 'label' }, t('protein', 'proteína')),
      h('p', { class: 'daily-num num' }, protein, h('span', { class: 'body-unit' }, ' g')),
      h('p', { class: 'muted small' }, t('daily target', 'meta diaria'))),
    kcal && card('daily-tile stack',
      h('p', { class: 'label' }, t('energy', 'energía')),
      h('p', { class: 'daily-num num' }, kcal, h('span', { class: 'body-unit' }, ' kcal')),
      h('p', { class: 'muted small' }, t('daily intake', 'ingesta diaria'))),
    tx(n?.hydration) && card('daily-tile stack',
      h('p', { class: 'label' }, t('water', 'agua')),
      h('p', { class: tx(n.hydration).length > 18 ? 'lead2' : 'daily-num num' }, briefText(n.hydration, 44)),
      tx(n.hydration).length > 44 ? h('p', { class: 'muted small' }, tx(n.hydration)) : h('p', { class: 'muted small' }, t('daily hydration', 'hidratación diaria'))),
    nutritionalSupps.length > 0 && h('button', {
      type: 'button', class: 'card daily-tile stack text-left',
      onclick: () => nutritionalSupps.length === 1
        ? modal(tx(nutritionalSupps[0].name), tx(nutritionalSupps[0].dose) && h('p', {}, tx(nutritionalSupps[0].dose)), tx(nutritionalSupps[0].why) && h('p', { class: 'muted' }, tx(nutritionalSupps[0].why)))
        : S.go('plan')
    },
      h('p', { class: 'label' }, t('supplementation', 'suplementación')),
      h('p', { class: 'daily-num num' }, nutritionalSupps.length === 1 ? briefText(nutritionalSupps[0].name, 22) : String(nutritionalSupps.length)),
      h('p', { class: 'muted small' }, nutritionalSupps.length === 1
        ? (briefText(nutritionalSupps[0].dose, 36) || t('daily supplement', 'suplemento diario'))
        : t('active supplements · see in Plan', 'suplementos activos · ver en Plan'))),
  ].filter(Boolean);

  const noteRules = list(n?.notes).flatMap(x => x.split(/\.\s+(?=[A-ZÁÉÍÓÚÑ0-9])/)).map(x => x.trim().replace(/\.$/, '')).filter(Boolean);
  const dailySection = (dailyTiles.length > 0 || noteRules.length > 0) && h('section', { class: 'stack' },
    sectionLabel(`${no()} · ` + (inWeeks() ? t('reminders', 'recordatorios') : t('every day', 'todos los días'))),
    dailyTiles.length > 0 && h('div', { class: 'daily-grid n' + dailyTiles.length }, dailyTiles),
    noteRules.length > 0 && card('rules-card stack',
      h('p', { class: 'label' }, t('guidelines from your team', 'reglas y notas de tu equipo')),
      h('div', { class: 'chips' }, noteRules.map(rule => h('span', { class: 'chip still rule-chip' }, rule)))));

  /* 04. ENTRENAMIENTO SEMANAL */
  const training = trainingSection(habits, no());

  /* 05. MEDIDAS, HÁBITOS Y RESTRICCIONES EN TARJETAS CERRADAS */
  const restHabits = habits.filter(h => !WORKOUT_RE.test([tx(h.name), tx(h.dose)].join(' ')) && !h.days?.length);
  const shownHabits = restHabits.length > 0 ? restHabits : habits;

  const measuresFold = measured.length > 0 && fold(
    h('span', { class: 'fold-heading' },
      h('span', { class: 'label block' }, t('measurements', 'medidas')),
      h('span', { class: 'lead block' }, t('Your measurements', 'Tus medidas')),
      h('span', { class: 'muted small block' }, t(`${measured.length} indicators`, `${measured.length} medidas`))),
    null,
    h('ul', { class: 'rows' }, measured.map(m => {
      const { val, unit } = compactReading(m);
      return h('li', {}, h('button', { type: 'button', class: 'line', onclick: () => openIndicator(m) },
        h('span', { class: 'grow' }, tx(m.name), m.date && h('span', { class: 'muted small block' }, shortDate(m.date))),
        h('span', { class: 'num' }, val, unit && ` ${unit}`),
        icon('right')));
    })));

  const habitsFold = shownHabits.length > 0 && fold(
    h('span', { class: 'fold-heading' },
      h('span', { class: 'label block' }, t('habits', 'hábitos')),
      h('span', { class: 'lead block' }, t('Rest & daily habits', 'Descanso y hábitos')),
      h('span', { class: 'muted small block' }, t(`${shownHabits.length} habits`, `${shownHabits.length} hábitos`))),
    null,
    h('ul', { class: 'rows' }, shownHabits.map(x => h('li', { class: 'supp' },
      h('p', { class: 'lead' }, tx(x.name)),
      (tx(x.dose) || x.time) && h('p', { class: 'muted small' }, [tx(x.dose), x.time && moment(x.time)].filter(Boolean).join(' · ')),
      tx(x.why) && h('p', { class: 'muted small' }, tx(x.why))))));

  const hasRestrictionsBox = rawAvoid.length > 0 || rawPrefer.length > 0 || n?.next_visit;
  const restrictionsFold = hasRestrictionsBox && fold(
    h('span', { class: 'fold-heading' },
      h('span', { class: 'label block' }, t('summary', 'restricciones')),
      h('span', { class: 'lead block' }, n?.next_visit ? t('Restrictions & next visit', 'Restricciones y cita') : t('Complete food list', 'Lista completa del plan')),
      h('span', { class: 'muted small block' }, [
        rawAvoid.length && t(`${rawAvoid.length} to avoid`, `${rawAvoid.length} a evitar`),
        n?.next_visit && shortDate(n.next_visit)
      ].filter(Boolean).join(' · '))),
    null,
    h('div', { class: 'stack' },
      n?.next_visit && h('p', {}, h('strong', {}, t('Next nutrition visit: ', 'Próxima cita de nutrición: ')), fmtDate(n.next_visit)),
      rawAvoid.length > 0 && h('div', { class: 'stack tight-stack' },
        h('p', { class: 'label' }, t('Avoid', 'Evitar') + (n?.avoid_until ? ` · ${untilLabel}` : '')),
        h('ul', { class: 'prep' }, rawAvoid.map(x => h('li', {}, x)))),
      rawPrefer.length > 0 && h('div', { class: 'stack tight-stack' },
        h('p', { class: 'label' }, t('Prefer', 'Preferir')),
        h('ul', { class: 'prep' }, rawPrefer.map(x => h('li', {}, x))))));

  const bottomFolds = [measuresFold, habitsFold, restrictionsFold].filter(Boolean);

  return [top, h('div', { class: 'stack rise sections nutrition-sections' },
    goalHero,
    mealsSection,
    foodMapSection,
    dailySection,
    training,
    bottomFolds.length > 0 && h('div', { class: 'bottom-folds n' + bottomFolds.length }, bottomFolds))];
}
