import { h, t, tx, fmtDate, modal } from '/insider-key-prueba/js/core.js';
import { S, recs, now, add, between, dow, byDate, upcoming, past, over, plan, act, list, send } from './state.js';
import { head, card, icon, live, ask, area, calm, glide } from './ui.js';
import { visitState, shortDate, longDate } from './words.js';
import { currentPhaseIndex } from './today.js';

const FEW = 5;
let picked = null, stop = null, celebrated = '', visitsPid = null;
const dots = d => recs('appointment').filter(a => a.date === d && a.state !== 'cancelled').length + recs('session').filter(x => x.date === d).length;
const festive = d => (/-12-2[456]$/.test(d) ? 'snow' : /-(12-31|01-01)$/.test(d) ? 'gold' : '');

function celebrate(box, kind) {
  stop?.(); stop = null; if (!kind || calm()) return;
  const c = h('canvas', { class: 'sky', 'aria-hidden': 'true' }), r = box.getBoundingClientRect(), g = c.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height, bits = [], t0 = performance.now(), life = kind === 'snow' ? 6500 : 2600;
  if (!W || !H) return;
  let on = true, last = t0, burst = 0;
  c.width = W * k; c.height = H * k; g.scale(k, k); box.append(c); stop = () => { on = false; c.remove(); };
  const frame = n => {
    if (!on || !c.isConnected) return; const f = Math.min(3, (n - last) / 16.7), age = n - t0; last = n; g.clearRect(0, 0, W, H);
    if (kind === 'snow' && age < life - 2500 && Math.random() < .5 * f) bits.push({ x: Math.random() * W, y: -6, vx: 0, vy: .8 + Math.random() * 1.3, r: 1 + Math.random() * 2, s: Math.random() * 6 });
    if (kind === 'gold' && burst < 4 && age > burst * 380) { burst++; const x = W * (.15 + Math.random() * .7), y = H * (.15 + Math.random() * .4); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, v = .8 + Math.random() * 1.6; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.3, s: 0 }); } }
    g.globalAlpha = Math.max(0, Math.min(1, (life - age) / 900)); g.fillStyle = kind === 'snow' ? '#f1f1f1' : '#c7c7c7';
    for (const b of bits) { b.x += (b.vx + (kind === 'snow' ? Math.sin(n / 700 + b.s) * .35 : 0)) * f; b.y += b.vy * f; if (kind === 'gold') b.vy += .022 * f; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.fill(); }
    if (age < life) requestAnimationFrame(frame); else stop?.();
  }; requestAnimationFrame(frame);
}

function calendar(changed, week) {
  const shortNames = Array.from({ length: 7 }, (_, i) => fmtDate(add('2024-01-01', i), { weekday: 'short' }).replace('.', '').slice(0, 3));
  const calNames = Array.from({ length: 7 }, (_, i) => fmtDate(add('2024-01-01', i), { weekday: 'short' }).replace('.', '').slice(0, 2));
  const box = h('div', { class: 'cal stack' });

  function showWeek() {
    const start = add(picked, -dow(picked));
    week.replaceChildren(...shortNames.map((name, i) => {
      const d = add(start, i), n = dots(d);
      return h('button', {
        type: 'button', 'data-k': 'week' + i, 'aria-pressed': String(picked === d),
        'aria-label': longDate(d) + (n ? ' · ' + t('Visit', 'Visita') : ''),
        onclick: () => {
          picked = d; draw(); changed(); celebrate(box, festive(d));
          week.children[i]?.focus({ preventScroll: true });
        }
      },
        h('span', { class: 'week-dow' }, name.toLowerCase()),
        h('span', { class: 'block num week-day-num' }, String(+d.slice(8))),
        n > 0 && h('i', { class: 'lamp', 'aria-hidden': 'true' }));
    }));
    glide(week, 'week');
  }

  const draw = () => {
    showWeek();
    const first = picked.slice(0, 8) + '01';
    const days = Array.from({ length: between(first, add(first.slice(0, 8) + '28', 4).slice(0, 8) + '01') }, (_, i) => add(first, i));
    const shift = dow(first);
    const tile = h('i', { class: 'tile-on', 'aria-hidden': 'true' });
    const place = () => {
      const i = days.indexOf(picked) + shift, x = i % 7, y = Math.floor(i / 7);
      tile.style.transform = `translate(${x * 100}%,${y * 100}%)`;
      box.dataset.sky = festive(picked);
    };
    const pick = d => {
      picked = d; place();
      grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === 'd' + d)));
      say(); showWeek(); changed(); celebrate(box, festive(d));
    };
    const cells = days.map(d => {
      const n = dots(d);
      return h('button', {
        type: 'button', 'data-k': 'd' + d, class: d === now() ? 'now' : null,
        'aria-pressed': String(d === picked),
        'aria-label': longDate(d) + (d === now() ? ', ' + t('today', 'hoy') : '') + (n ? ', ' + (n === 1 ? t('1 visit', '1 visita') : t(`${n} visits`, `${n} visitas`)) : ''),
        onclick: () => pick(d)
      },
        h('span', { class: 'num' }, String(+d.slice(8))),
        h('span', { class: 'pips' },
          festive(d) === 'snow' && /25$/.test(d) ? icon('flake') : /12-31$/.test(d) ? icon('spark') : null,
          n > 0 && h('i')));
    });
    if (shift) cells[0].style.gridColumnStart = shift + 1;
    const grid = h('div', { class: 'days' }, tile, cells);
    const label = h('h2', { class: 'cal-month', 'aria-live': 'polite' });
    const say = () => {
      const m = fmtDate(picked, { month: 'long', year: 'numeric' });
      label.textContent = m.charAt(0).toUpperCase() + m.slice(1).replace(' de ', ' ');
    };
    const jump = n => {
      const m = add(picked.slice(0, 8) + (n > 0 ? '28' : '01'), n > 0 ? 4 : -1);
      picked = m.slice(0, 7) === now().slice(0, 7) ? now() : m.slice(0, 8) + '01';
      draw(); changed(); celebrate(box, festive(picked));
    };
    const key = document.activeElement?.dataset?.k;
    say();
    box.replaceChildren(
      h('div', { class: 'between mid-row' }, label,
        h('div', { class: 'arrows' },
          h('button', { type: 'button', class: 'arrow', 'data-k': 'cprev', 'aria-label': t('Previous month', 'Mes anterior'), onclick: () => jump(-1) }, icon('left')),
          h('button', { type: 'button', class: 'arrow', 'data-k': 'cnext', 'aria-label': t('Next month', 'Mes siguiente'), onclick: () => jump(1) }, icon('right')))),
      h('div', { class: 'names', 'aria-hidden': 'true' }, calNames.map(x => h('span', {}, x.charAt(0).toUpperCase() + x.slice(1)))),
      grid,
      h('div', { class: 'cal-legend between' },
        h('span', { class: 'legend-items muted small' },
          h('span', { class: 'legend-dot visit-dot' }, t('visit', 'visita')),
          h('span', { class: 'legend-dot today-dot' }, t('today', 'hoy'))),
        picked !== now() && h('button', {
          type: 'button', class: 'link small-link', 'data-k': 'back',
          onclick: () => { picked = now(); draw(); changed(); celebrate(box, festive(picked)); }
        }, t('Go to today', 'Ir a hoy'))));
    place();
    if (key) box.querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true });
  };
  draw();
  if (festive(picked) && celebrated !== picked) { celebrated = picked; setTimeout(() => box.isConnected && celebrate(box, festive(picked)), 500); }
  return box;
}

const when = a => [longDate(a.date), a.time, a.minutes && `${a.minutes} min`, a.with && t('with ', 'con ') + tx(a.with)].filter(Boolean).join(' · ');

const askChange = a => ask(
  t('Ask to change this visit', 'Pedir un cambio de cita'),
  `${tx(a.treatment)} · ${when(a)}`,
  [
    area('note', t('Which days and times work for you?', '¿Qué días y horas te acomodan?'), t('For example: Tuesday or Thursday after 4 pm', 'Por ejemplo: martes o jueves después de las 4 pm'), 1000),
    h('p', { class: 'small muted' }, t('Your visit stays as it is until your Insider Guide confirms the new time.', 'Tu cita sigue igual hasta que tu Insider Guide confirme el nuevo horario.'))
  ],
  t('Send request', 'Enviar solicitud'),
  f => send('appointments/' + encodeURIComponent(a.id), { action: 'request_change', note: f.note }),
  t('Request sent', 'Solicitud enviada'));

const askNew = () => ask(
  t('Need another time?', '¿Necesitas otro horario?'),
  t('Your Insider Guide will answer you here.', 'Tu Insider Guide te responde aquí.'),
  [area('text', t('What do you need and which days work for you?', '¿Qué necesitas y qué días te acomodan?'))],
  t('Send', 'Enviar'),
  f => send('message', { text: f.text, medical: false }),
  t('Message sent', 'Mensaje enviado'));

export function remind(a) {
  const esc = x => String(x).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), d = a.date.replaceAll('-', ''), clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`, at = a.time ? a.time.split(':').reduce((x, y) => x * 60 + +y, 0) : null, end = at === null ? 0 : at + (+a.minutes || 60);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//INSIDERS//INSIDER KEY//EN', 'BEGIN:VEVENT', `UID:${a.id}@insider-key`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, ...(at === null ? [`DTSTART;VALUE=DATE:${d}`] : [`DTSTART;TZID=America/Mexico_City:${d}T${clock(at)}`, `DTEND;TZID=America/Mexico_City:${add(a.date, Math.floor(end / 1440)).replaceAll('-', '')}T${clock(end % 1440)}`]), `SUMMARY:INSIDERS · ${esc(tx(a.treatment))}`, ...(list(a.prep).length ? [`DESCRIPTION:${esc(list(a.prep).join('\n'))}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:INSIDERS', 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' })), link = h('a', { href: url, download: `insiders-${a.date}.ics` });
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function visitModalBody(a) {
  const prep = list(a.prep).flatMap(x => x.split('\n')).map(x => x.trim()).filter(Boolean);
  const can = !over(a) && ['to_confirm', 'confirmed', undefined, null, ''].includes(a.state);
  return h('div', { class: 'stack' },
    h('p', { class: 'lead2' }, tx(a.treatment)),
    h('p', { class: 'muted' }, when(a)),
    h('p', {}, h('span', { class: 'chip still' }, visitState(a.state || 'to_confirm'))),
    a.state === 'change_requested' && h('p', { class: 'muted' }, tx(a.change_note) ? `${t('you asked: ', 'pediste: ')}${tx(a.change_note)}` : t('Your Insider Guide will write to you with a new time.', 'Tu Insider Guide te escribe con un nuevo horario.')),
    prep.length > 0 && h('div', {}, h('p', { class: 'label' }, t('how to prepare', 'cómo prepararte')), h('ul', { class: 'prep' }, prep.map(x => h('li', {}, x)))),
    can && h('div', { class: 'actions' },
      a.state !== 'confirmed' && h('button', { type: 'button', class: 'btn', 'data-k': 'okm' + a.id, onclick: e => act(e.currentTarget, () => send('appointments/' + encodeURIComponent(a.id), { action: 'confirm' }), t('Visit confirmed', 'Cita confirmada')) }, t('Confirm', 'Confirmar')),
      h('button', { type: 'button', class: 'btn2', onclick: () => askChange(a) }, t('Ask to change', 'Pedir cambio')),
      h('button', { type: 'button', class: 'btn2', onclick: () => remind(a) }, t('Add to my calendar', 'Agregar a mi calendario'))));
}

const openDetail = a => modal(t('Your visit', 'Tu visita'), visitModalBody(a));

function featuredNextVisit() {
  const all = upcoming(), a = all[0];
  if (!a) {
    return card('stack next-visit-card',
      h('p', { class: 'label' }, t('02 · next visit', '02 · próxima visita')),
      h('p', { class: 'lead2' }, t('No upcoming visits scheduled', 'Sin próximas visitas agendadas')),
      h('p', { class: 'muted' }, t('Write to your Insider Guide to request a day and time.', 'Escríbele a tu Insider Guide para elegir día y horario.')),
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn2', onclick: askNew }, t('Request a visit', 'Solicitar horario'))));
  }

  const sameDay = all.filter(x => x.date === a.date && (!a.time || !x.time || x.time === a.time));
  const heading = sameDay.length > 1
    ? `${tx(a.treatment)} + ${sameDay.length === 2 ? tx(sameDay[1].treatment) : `${sameDay.length - 1}`}`
    : tx(a.treatment);
  const days = between(now(), a.date);
  const rel = days === 0 ? t('today', 'hoy') : days === 1 ? t('tomorrow', 'mañana') : t(`in ${days} days`, `en ${days} días`);
  const prep = list(a.prep).flatMap(x => x.split('\n')).map(x => x.trim()).filter(Boolean);
  const can = !over(a) && ['to_confirm', 'confirmed', undefined, null, ''].includes(a.state);

  return card('stack next-visit-card light',
    h('div', { class: 'stack tight-stack' },
      h('p', { class: 'label' }, `02 · ${t('next visit', 'próxima visita')} · ${rel}`),
      h('h2', { class: 'next-visit-title' }, heading),
      h('p', { class: 'muted' }, when(a))),
    a.state === 'change_requested'
      ? h('p', { class: 'muted small' }, tx(a.change_note) ? `${t('Change requested: ', 'Cambio solicitado: ')}${tx(a.change_note)}` : t('Your Insider Guide will confirm your new schedule.', 'Tu Insider Guide confirmará tu nuevo horario.'))
      : prep.length > 0
        ? h('p', { class: 'muted small' }, prep[0])
        : h('p', { class: 'muted small' }, a.state === 'confirmed'
            ? t('Your visit is confirmed.', 'Tu visita está confirmada.')
            : t('Your Insider Guide confirms the hour and sends prior instructions.', 'Tu Insider Guide confirma la hora y te envía las indicaciones previas.')),
    can && h('div', { class: 'actions visit-main-actions' },
      a.state !== 'confirmed'
        ? h('button', {
            type: 'button', class: 'btn', 'data-k': 'ok' + a.id,
            onclick: e => act(e.currentTarget, async () => {
              for (const item of sameDay.filter(x => x.state !== 'confirmed')) {
                await send('appointments/' + encodeURIComponent(item.id), { action: 'confirm' });
              }
            }, t('Visit confirmed', 'Cita confirmada'))
          }, t('confirm', 'confirmar'))
        : h('button', { type: 'button', class: 'btn', onclick: () => remind(a) }, t('add to calendar', 'agregar a calendario')),
      h('button', { type: 'button', class: 'btn2', onclick: () => askChange(a) }, t('ask to change', 'pedir cambio'))),
    h('div', { class: 'between visit-foot-links' },
      a.state !== 'confirmed' && h('button', { type: 'button', class: 'link small-link', onclick: () => remind(a) }, t('Add to my calendar', 'Agregar a mi calendario')),
      h('button', { type: 'button', class: 'link small-link', onclick: askNew }, t('Need another time? Write to Insider Guide', '¿Necesitas otro horario? Escríbele a tu Insider Guide'))));
}

function dayLine() {
  const appts = recs('appointment').filter(a => a.date === picked && a.state !== 'cancelled').sort(byDate);
  const sess = recs('session').filter(x => x.date === picked && !appts.some(a => tx(a.treatment) === tx(x.treatment)));
  const isToday = picked === now();
  const prefix = isToday ? t('Today', 'Hoy') : longDate(picked);

  if (!appts.length && !sess.length) {
    const next = upcoming()[0];
    return h('p', { class: 'day-summary muted' },
      `${prefix} · ${t('no visits this day.', 'sin visitas este día.')}`,
      next && ` ${t('Your next visit is on ', 'Tu próxima visita es el ')}${longDate(next.date)}.`);
  }
  return h('div', { class: 'day-summary-list' },
    ...appts.map(a => h('button', { type: 'button', class: 'day-hit', onclick: () => openDetail(a) },
      h('strong', {}, prefix),
      a.time && ` · ${a.time}`,
      ` · ${tx(a.treatment)}`,
      h('span', { class: 'dot-state ' + (a.state === 'done' ? 'done' : a.state === 'confirmed' ? 'active' : 'wait') }, visitState(a.state || 'to_confirm')))),
    ...sess.map(s => h('p', { class: 'day-summary' }, `${prefix} · ${tx(s.treatment)} · `, h('span', { class: 'dot-state done' }, visitState('done')))));
}

function visitRow(a, isPastList = false) {
  const st = a.state || (isPastList ? 'done' : 'to_confirm');
  let tone = 'wait';
  if (st === 'done') tone = 'done';
  else if (st === 'confirmed' || !isPastList && st === 'to_confirm') tone = st === 'confirmed' ? 'active' : 'wait';

  const word = over(a) && !['done', 'cancelled'].includes(st)
    ? t('past', 'pasada')
    : (st === 'done' ? t('done', 'hecho') : visitState(st));

  const content = [
    h('span', { class: 'visit-date num' },
      h('span', { class: 'block visit-day-num' }, fmtDate(a.date, { day: 'numeric' })),
      h('span', { class: 'visit-mon' }, fmtDate(a.date, { month: 'short' }).replace('.', ''))),
    h('span', { class: 'grow' },
      h('span', { class: 'block visit-row-title' }, tx(a.treatment)),
      (a.time || a.with) && h('span', { class: 'muted small block' }, [a.time, a.with && t('with ', 'con ') + tx(a.with)].filter(Boolean).join(' · '))),
    h('span', { class: 'dot-state ' + tone }, word),
  ];

  if (a.isSessionOnly) return h('div', { class: 'line static-line' }, ...content);
  return h('button', { type: 'button', class: 'line', onclick: () => openDetail(a) }, ...content);
}

export default function visits(redraw, arg) {
  if (visitsPid !== S.my?.patient?.id) { visitsPid = S.my?.patient?.id; picked = null; }
  if (arg) picked = arg;
  picked ||= now();

  const p = plan(), phIdx = currentPhaseIndex(p);
  let headerSub = longDate(now()).toLowerCase();
  if (phIdx >= 0 && p?.start && p?.end) {
    const allW = Math.max(1, Math.ceil((between(p.start, p.end) + 1) / 7));
    const curW = Math.max(1, Math.min(allW, Math.ceil((between(p.start, now()) + 1) / 7)));
    headerSub = t(`phase ${phIdx + 1} · week ${curW} of ${allW}`, `fase ${phIdx + 1} · semana ${curW} de ${allW}`);
  }

  const dayBox = h('div', { class: 'agenda-strip', 'aria-live': 'polite' }, dayLine());
  const week = h('div', { class: 'week-strip' });

  const pastAppts = past();
  const extraSessions = recs('session')
    .filter(s => !pastAppts.some(a => a.date === s.date && tx(a.treatment) === tx(s.treatment)))
    .map(s => ({ id: s.id, treatment: s.treatment, date: s.date, with: s.by, state: 'done', isSessionOnly: true }));
  const completedAll = [...pastAppts, ...extraSessions].sort((a, b) => byDate(b, a));

  function compactList(items, label, key, isPastList = false) {
    if (!items.length) return null;
    let open = false;
    return live('card stack visits-list-card', up => [
      h('p', { class: 'label' }, label),
      h('ul', { class: 'rows' }, (open ? items : items.slice(0, FEW)).map(a => h('li', {}, visitRow(a, isPastList)))),
      items.length > FEW && h('button', {
        type: 'button', class: 'btn2 small-pill', 'data-k': key, 'aria-expanded': String(open),
        onclick: () => { open = !open; up(); }
      }, open ? t('Show less', 'Ver menos') : t(`See all (${items.length})`, `Ver todas (${items.length})`))
    ]);
  }

  return [
    head(headerSub, t('visits', 'visitas')),
    h('div', { class: 'stack sections rise visits-sections' },
      week,
      dayBox,
      h('div', { class: 'pair schedule' },
        card('stack cal-card', calendar(() => dayBox.replaceChildren(dayLine()), week)),
        featuredNextVisit()),
      h('div', { class: 'pair' },
        compactList(upcoming(), t('03 · upcoming', '03 · próximas'), 'future', false),
        compactList(completedAll, (upcoming().length ? '04 · ' : '03 · ') + t('completed', 'realizadas'), 'past', true)))
  ];
}
