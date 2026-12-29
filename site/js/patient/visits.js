import { h, t, tx, fmtDate, modal } from '/insider-key-prueba/js/core.js';
import { recs, now, add, between, dow, byDate, upcoming, past, over, act, list, send } from './state.js';
import { head, card, icon, live, link, ask, area, calm } from './ui.js';
import { visitState, shortDate, longDate } from './words.js';

const FEW = 5;
let picked = null, month = innerWidth >= 720, stop = null, celebrated = '';
const dots = d => recs('appointment').filter(a => a.date === d && a.state !== 'cancelled').length + recs('session').filter(x => x.date === d).length;
const festive = d => (/-12-2[456]$/.test(d) ? 'snow' : /-(12-31|01-01)$/.test(d) ? 'gold' : '');

/* A short snowfall or a few gold sparks over the calendar card, then it cleans itself. */
function celebrate(box, kind) {
  stop?.(); stop = null; if (!kind || calm()) return;
  const c = h('canvas', { class: 'sky', 'aria-hidden': 'true' }), r = box.getBoundingClientRect(), g = c.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height, bits = [], t0 = performance.now(), life = kind === 'snow' ? 6500 : 2600; let on = true, last = t0, burst = 0;
  c.width = W * k; c.height = H * k; g.scale(k, k); box.append(c); stop = () => { on = false; c.remove(); };
  const frame = n => {
    if (!on || !c.isConnected) return; const f = Math.min(3, (n - last) / 16.7), age = n - t0; last = n; g.clearRect(0, 0, W, H);
    if (kind === 'snow' && age < life - 2500 && Math.random() < .5 * f) bits.push({ x: Math.random() * W, y: -6, vx: 0, vy: .8 + Math.random() * 1.3, r: 1 + Math.random() * 2, s: Math.random() * 6 });
    if (kind === 'gold' && burst < 4 && age > burst * 380) { burst++; const x = W * (.15 + Math.random() * .7), y = H * (.15 + Math.random() * .4); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, v = .8 + Math.random() * 1.6; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.3, s: 0 }); } }
    g.globalAlpha = Math.max(0, Math.min(1, (life - age) / 900)); g.fillStyle = kind === 'snow' ? '#eaf3f8' : '#8ad4ff';
    for (const b of bits) { b.x += (b.vx + (kind === 'snow' ? Math.sin(n / 700 + b.s) * .35 : 0)) * f; b.y += b.vy * f; if (kind === 'gold') b.vy += .022 * f; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.fill(); }
    if (age < life) requestAnimationFrame(frame); else stop?.();
  }; requestAnimationFrame(frame);
}

function calendar(changed, week) {
  const names = Array.from({ length: 7 }, (_, i) => fmtDate(add('2024-01-01', i), { weekday: 'short' }).slice(0, 3)), box = h('div', { class: 'cal stack' });
  function showWeek() {
    const start = add(picked, -dow(picked));
    week.replaceChildren(...names.map((name, i) => {
      const d = add(start, i);
      return h('button', { type: 'button', 'data-k': 'week' + i, 'aria-pressed': String(picked === d),
        'aria-label': longDate(d) + (dots(d) ? ' · ' + t('Visit', 'Cita') : ''),
        onclick: () => {
          picked = d; draw(); changed(); celebrate(box, festive(d));
          week.children[i].focus({ preventScroll: true });
        } }, name, h('span', { class: 'block num' }, String(+d.slice(8))), dots(d) > 0 && h('i', { class: 'lamp' }));
    }));
  }
  const draw = () => {
    showWeek();
    const first = month ? picked.slice(0, 8) + '01' : add(picked, -dow(picked)), days = month ? Array.from({ length: between(first, add(first.slice(0, 8) + '28', 4).slice(0, 8) + '01') }, (_, i) => add(first, i)) : Array.from({ length: 7 }, (_, i) => add(first, i)), shift = month ? dow(first) : 0;
    const tile = h('i', { class: 'tile-on', 'aria-hidden': 'true' }), place = () => { const i = days.indexOf(picked) + shift, x = i % 7, y = Math.floor(i / 7); tile.style.transform = `translate(${x * 100}%,${y * 100}%)`; box.style.setProperty('--gx', (x + .5) / 7 * 100 + '%'); box.style.setProperty('--gy', month ? 30 + y * 12 + '%' : '70%'); box.dataset.sky = festive(picked); };
    const pick = d => { picked = d; place(); grid.querySelectorAll('button').forEach(b => { const on = b.dataset.k === 'd' + d; b.setAttribute('aria-pressed', String(on)); }); say(); showWeek(); changed(); celebrate(box, festive(d)); };
    const cells = days.map(d => { const n = dots(d), b = h('button', { type: 'button', 'data-k': 'd' + d, class: d === now() ? 'now' : null, 'aria-pressed': String(d === picked), 'aria-label': longDate(d) + (d === now() ? ', ' + t('today', 'hoy') : '') + (n ? ', ' + (n === 1 ? t('1 visit', '1 cita') : t(`${n} visits`, `${n} citas`)) : ''), onclick: () => pick(d) }, h('span', { class: 'num' }, String(+d.slice(8))), h('span', { class: 'pips' }, festive(d) === 'snow' && /25$/.test(d) ? icon('flake') : /12-31$/.test(d) ? icon('spark') : null, Array.from({ length: Math.min(3, n) }, () => h('i'))));
      return b; });
    if (shift) cells[0].style.gridColumnStart = shift + 1;
    const grid = h('div', { class: 'days' }, tile, cells), label = h('h2', { 'aria-live': 'polite' }), say = () => { label.textContent = fmtDate(picked, { month: 'long', year: 'numeric' }); };
    const jump = n => { if (month) { const m = add(picked.slice(0, 8) + (n > 0 ? '28' : '01'), n > 0 ? 4 : -1); picked = m.slice(0, 7) === now().slice(0, 7) ? now() : m.slice(0, 8) + '01'; } else picked = add(picked, 7 * n); draw(); changed(); celebrate(box, festive(picked)); };
    const key = document.activeElement?.dataset?.k; say();
    box.replaceChildren(h('div', { class: 'between mid-row' }, label, h('div', { class: 'arrows' }, h('button', { type: 'button', class: 'arrow', 'data-k': 'cprev', 'aria-label': month ? t('Previous month', 'Mes anterior') : t('Previous week', 'Semana anterior'), onclick: () => jump(-1) }, icon('left')), h('button', { type: 'button', class: 'arrow', 'data-k': 'cnext', 'aria-label': month ? t('Next month', 'Mes siguiente') : t('Next week', 'Semana siguiente'), onclick: () => jump(1) }, icon('right')))),
      h('div', { class: 'names', 'aria-hidden': 'true' }, names.map(x => h('span', {}, x))), grid,
      h('div', { class: 'chips' }, h('button', { type: 'button', class: 'chip', 'data-k': 'view', onclick: () => { month = !month; draw(); } }, month ? t('See the week', 'Ver la semana') : t('See the month', 'Ver el mes')), picked !== now() && h('button', { type: 'button', class: 'chip', 'data-k': 'back', onclick: () => { picked = now(); draw(); changed(); celebrate(box, festive(picked)); } }, t('Go to today', 'Ir a hoy'))));
    place(); if (key) box.querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true });
  };
  draw(); if (festive(picked) && celebrated !== picked) { celebrated = picked; setTimeout(() => box.isConnected && celebrate(box, festive(picked)), 500); }
  return box;
}

const when = a => [longDate(a.date), a.time, a.minutes && `${a.minutes} min`].filter(Boolean).join(' · ');
const askChange = a => ask(t('Ask to change this visit', 'Pedir un cambio de cita'), `${tx(a.treatment)} · ${when(a)}`, [area('note', t('Which days and times work for you?', '¿Qué días y horas te acomodan?'), t('For example: Tuesday or Thursday after 4 pm', 'Por ejemplo: martes o jueves después de las 4 pm'), 1000), h('p', { class: 'small muted' }, t('Your visit stays as it is until your Insider Guide confirms the new time.', 'Tu cita sigue igual hasta que tu Insider Guide confirme el nuevo horario.'))], t('Send request', 'Enviar solicitud'), f => send('appointments/' + encodeURIComponent(a.id), { action: 'request_change', note: f.note }), t('Request sent', 'Solicitud enviada'));
const askNew = () => ask(t('Need another time?', '¿Necesitas otro horario?'), t('Your Insider Guide will answer you here.', 'Tu Insider Guide te responde aquí.'), [area('text', t('What do you need and which days work for you?', '¿Qué necesitas y qué días te acomodan?'))], t('Send', 'Enviar'), f => send('message', { text: f.text, medical: false }), t('Message sent', 'Mensaje enviado'));

function visit(a, label) {
  const prep = list(a.prep).flatMap(x => x.split('\n')).map(x => x.trim()).filter(Boolean), can = !over(a) && ['to_confirm', 'confirmed', undefined, null, ''].includes(a.state);
  return card('stack', h('div', {}, h('p', { class: 'label' }, label), h('p', { class: 'lead2' }, tx(a.treatment)), h('p', { class: 'muted' }, when(a)), a.with && h('p', { class: 'muted' }, t('with ', 'con ') + tx(a.with))), h('p', {}, h('span', { class: 'chip still' }, visitState(a.state || 'to_confirm'))),
    a.state === 'change_requested' && h('p', { class: 'muted' }, tx(a.change_note) ? `${t('you asked: ', 'pediste: ')}${tx(a.change_note)}` : t('Your Insider Guide will write to you with a new time.', 'Tu Insider Guide te escribe con un nuevo horario.')),
    can && h('div', {}, h('p', { class: 'label' }, t('how to prepare', 'cómo prepararte')), prep.length ? h('ul', { class: 'prep' }, prep.map(x => h('li', {}, x))) : h('p', { class: 'muted' }, t('No special preparation noted.', 'Sin preparación especial anotada.'))),
    can && h('div', { class: 'actions' }, a.state !== 'confirmed' && h('button', { type: 'button', class: 'btn', 'data-k': 'ok' + a.id, onclick: e => act(e.currentTarget, () => send('appointments/' + encodeURIComponent(a.id), { action: 'confirm' }), t('Visit confirmed', 'Cita confirmada')) }, t('Confirm', 'Confirmar')), h('button', { type: 'button', class: 'btn2', onclick: () => askChange(a) }, t('Ask to change', 'Pedir cambio')), h('button', { type: 'button', class: 'btn2', onclick: () => remind(a) }, t('Add to my calendar', 'Agregar a mi calendario'))));
}

/* Real reminder: a calendar file with an alarm the day before. The clinic's time is Mexico City. */
export function remind(a) {
  const esc = x => String(x).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), d = a.date.replaceAll('-', ''), clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`, at = a.time ? a.time.split(':').reduce((x, y) => x * 60 + +y, 0) : null, end = at === null ? 0 : at + (+a.minutes || 60);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//INSIDERS//INSIDER KEY//EN', 'BEGIN:VEVENT', `UID:${a.id}@insider-key`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, ...(at === null ? [`DTSTART;VALUE=DATE:${d}`] : [`DTSTART;TZID=America/Mexico_City:${d}T${clock(at)}`, `DTEND;TZID=America/Mexico_City:${add(a.date, Math.floor(end / 1440)).replaceAll('-', '')}T${clock(end % 1440)}`]), `SUMMARY:INSIDERS · ${esc(tx(a.treatment))}`, ...(list(a.prep).length ? [`DESCRIPTION:${esc(list(a.prep).join('\n'))}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:INSIDERS', 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' })), link = h('a', { href: url, download: `insiders-${a.date}.ics` }); document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const detail = a => modal(t('Your visit', 'Tu cita'), visit(a, visitState(a.state || 'to_confirm')));

/* What happens on the chosen day: visits, plus sessions registered without a visit. */
function agenda() {
  const l = recs('appointment').filter(a => a.date === picked).sort(byDate), s = recs('session').filter(x => x.date === picked && !l.some(a => tx(a.treatment) === tx(x.treatment)));
  return [h('p', { class: 'label' }, longDate(picked)), l.length + s.length ? h('ul', { class: 'agenda rise' }, l.map(a => h('li', {}, h('span', { class: 'num' }, a.time || '–'), line(a))), s.map(x => h('li', {}, h('span', {}, '–'), h('span', { class: 'line' }, h('span', {}, h('span', { class: 'block' }, tx(x.treatment)), h('span', { class: 'muted' }, visitState('done'))))))) : h('p', {}, t('Nothing scheduled this day', 'Nada agendado este día'))];
}
const line = (a, date) => h('button', { type: 'button', class: 'line', onclick: () => detail(a) },
  date && h('span', { class: 'visit-date' }, h('span', { class: 'block lead2' }, fmtDate(a.date, { day: 'numeric' })), fmtDate(a.date, { month: 'short' })),
  h('span', { class: 'grow' }, h('span', { class: 'block' }, tx(a.treatment)),
    date && h('span', { class: 'muted' }, [shortDate(a.date), a.time, tx(a.with)].filter(Boolean).join(' · '))),
  h('span', { class: 'st' }, over(a) && !['done', 'cancelled'].includes(a.state) ? t('already passed', 'ya pasó') : visitState(a.state || 'to_confirm')), icon('right'));

export default function visits(redraw, arg) {
  if (arg) picked = arg;
  picked ||= now();
  const next = upcoming()[0], day = h('div', { class: 'agenda-box', 'aria-live': 'polite' }, agenda());
  const week = h('div', { class: 'week-strip' });
  function visitsList(items, label, key) {
    if (!items.length) return null;
    let open = false;
    return live('card stack', up => [
      h('h2', { class: 'label' }, label + ' · ' + items.length),
      h('ul', { class: 'rows' }, (open ? items : items.slice(0, FEW)).map(a => h('li', {}, line(a, true)))),
      items.length > FEW && h('button', { type: 'button', class: 'btn2', 'data-k': key, 'aria-expanded': String(open), onclick: () => { open = !open; up(); } },
        open ? t('Show less', 'Ver menos') : t(`Show all ${items.length}`, `Ver las ${items.length}`))
    ]);
  }
  return [head(longDate(now()), t('Visits', 'Citas')),
    h('div', { class: 'stack sections rise' }, week, day,
      h('div', { class: 'pair schedule' },
        card('stack', calendar(() => day.replaceChildren(...agenda()), week)),
        h('div', { class: 'stack' }, next && visit(next, t('next visit', 'próxima cita')),
          card('', h('ul', { class: 'rows' }, link(t('Need another time?', '¿Necesitas otro horario?'), t('Write to your Insider Guide', 'Escríbele a tu Insider Guide'), askNew, 'vask'))))),
      h('div', { class: 'pair' }, visitsList(upcoming(), t('Upcoming', 'Próximas'), 'future'), visitsList(past(), t('Past visits', 'Citas pasadas'), 'past')))];
}
