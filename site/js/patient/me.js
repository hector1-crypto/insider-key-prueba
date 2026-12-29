import { h, t, tx, fmtDate, money, api, leave, setLang, modal } from '/insider-key-prueba/js/core.js';
import { S, recs, sees, now, send, upcoming, dayOf } from './state.js';
import { head, card, fold, icon, langSwitch, ask, area, urgent, fileLink, link } from './ui.js';
import { payState, shortDate } from './words.js';
import { remind } from './visits.js';

const initials = n => n.replace(/^(dra?|lic|mtra?)\.?\s+/i, '').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const person = (name, role) => h('li', { class: 'row' }, h('span', { class: 'face', 'aria-hidden': 'true' }, name ? initials(name) : '–'), h('div', {}, h('p', { class: 'lead' }, name || t('To be assigned', 'Por asignar')), h('p', { class: 'muted' }, role)));

export const write = (heading, preset) => ask(heading, t('Your team reads and answers here.', 'Tu equipo lee y responde aquí.'), [area('text', t('Your message', 'Tu mensaje'), preset), h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'medical' }), h('span', {}, t('It is about my health', 'Es sobre mi salud'))), urgent()], t('Send', 'Enviar'), f => send('message', { text: f.text, medical: !!f.medical }), t('Message sent', 'Mensaje enviado'));

function messages() {
  const l = recs('message').sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '')).slice(-12);
  const box = h('ol', { class: 'chat', tabindex: l.length > 3 ? '0' : null, 'aria-label': t('Messages', 'Mensajes') }, l.map(m => h('li', { class: m.from === 'patient' ? 'mine' : null }, h('p', { class: 'label' }, [m.from === 'patient' ? t('you', 'tú') : t('your team', 'tu equipo'), m.created_at && shortDate(dayOf(m.created_at))].filter(Boolean).join(' · ')), h('p', {}, tx(m.text)))));
  requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  return [l.length ? box : h('p', { class: 'muted' }, t('Write whatever you want to ask. The answer stays here.', 'Escribe lo que quieras preguntar. La respuesta se queda aquí.')), h('button', { type: 'button', class: 'btn', onclick: () => write(t('Ask my team', 'Preguntar a mi equipo')) }, t('Write a question', 'Escribir una pregunta'))];
}

const LEVELS = ['Balance', 'Revitalize', 'Prosperity', 'Vitality'];
function rewards() {
  const l = recs('reward'), at = Math.max(-1, ...l.map(x => LEVELS.indexOf(x.level)));
  return l.length ? [h('ol', { class: 'levels' }, LEVELS.map((x, i) => h('li', { class: i <= at ? 'on' : null, 'aria-current': i === at ? 'step' : null }, x))), h('ul', { class: 'rows' }, l.map(x => h('li', { class: 'supp' }, h('p', { class: 'lead' }, tx(x.benefit) || x.level), h('p', { class: 'muted' }, [tx(x.milestone), x.delivered ? t('delivered', 'entregado') : t('ready for you', 'listo para ti'), x.expires && t('until ', 'hasta ') + shortDate(x.expires)].filter(Boolean).join(' · ')), x.coupon && !x.delivered && h('p', {}, h('span', { class: 'chip num' }, x.coupon)))))]
    : h('p', { class: 'muted' }, t('Your benefits will appear here as you advance in your Longevity Journey.', 'Tus beneficios aparecerán aquí conforme avances en tu Longevity Journey.'));
}

function pharmacy() {
  const l = [...recs('peptide').filter(x => !x.end || x.end >= now()), ...recs('supplement').filter(x => x.type !== 'habit' && (!x.end || x.end >= now()))];
  return [l.length ? h('ul', { class: 'rows scroll' }, l.map(x => h('li', { class: 'row' }, h('div', { class: 'grow' }, h('p', {}, tx(x.name)), h('p', { class: 'muted small' }, x.next_delivery ? t('next delivery ', 'próxima entrega ') + shortDate(x.next_delivery) : tx(x.dose) || tx(x.scheme)))))) : h('p', { class: 'muted' }, t('What your team indicates will be listed here.', 'Aquí aparecerá lo que tu equipo te indique.')),
    l.length > 0 && h('button', { type: 'button', class: 'btn2', onclick: () => write(t('Ask for a refill', 'Pedir resurtido'), t('Which product do you need?', '¿Qué producto necesitas?')) }, t('Ask for a refill', 'Pedir resurtido'))];
}

function papers() {
  const docs = recs('study').filter(x => x.file_id), pays = recs('payment').sort((a, b) => (a.due || a.paid_on || '').localeCompare(b.due || b.paid_on || ''));
  return [docs.length ? h('ul', { class: 'rows scroll' }, docs.map(x => h('li', { class: 'row' }, h('div', { class: 'grow' }, h('p', {}, tx(x.name)), x.date && h('p', { class: 'muted small' }, fmtDate(x.date))), fileLink(x)))) : h('p', { class: 'muted' }, t('Your documents will be here when your team shares them.', 'Tus documentos estarán aquí cuando tu equipo los comparta.')),
    pays.length ? h('ul', { class: 'rows' }, pays.map(x => { const state = x.state !== 'paid' && x.due && x.due < now() ? 'overdue' : x.state; return h('li', { class: 'row' }, h('div', { class: 'grow' }, h('p', { class: 'num' }, money(x.amount_cents)), h('p', { class: 'muted small' }, [x.n && t(`payment ${x.n}`, `pago ${x.n}`), state === 'paid' ? x.paid_on && fmtDate(x.paid_on) : x.due && t('for ', 'para el ') + fmtDate(x.due), tx(x.method)].filter(Boolean).join(' · '))), h('span', { class: 'chip still' }, payState(state || 'scheduled'))); })) : h('p', { class: 'muted' }, t('No payments to show.', 'Sin pagos por mostrar.'))];
}

export const changeLanguage = async l => { setLang(l); S.render(); await api('PATCH', '/me', { lang: l }).catch(() => {}); };

function settings() {
  const next = upcoming()[0], again = h('div', { class: 'field' }, h('label', {}, h('span', {}, t('Repeat the new password', 'Repite la contraseña nueva')), h('input', { type: 'password', name: 'again', required: true, autocomplete: 'new-password' })));
  const field = (name, label, auto, min) => h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'password', name, required: true, minlength: min, autocomplete: auto }));
  return card('stack preferences', langSwitch(changeLanguage),
    h('div', { class: 'actions' }, next && h('button', { type: 'button', class: 'btn2', onclick: () => remind(next) }, t('Remind me of my visit', 'Recordarme mi cita')), !globalThis.IK_PAGES && h('button', { type: 'button', class: 'btn2', onclick: () => ask(t('Change my password', 'Cambiar mi contraseña'), t('At least 10 characters. Your other devices will be signed out.', 'Mínimo 10 caracteres. Se cerrará la sesión en tus otros dispositivos.'), [field('current', t('Current password', 'Contraseña actual'), 'current-password'), field('next', t('New password', 'Contraseña nueva'), 'new-password', 10), again], t('Save', 'Guardar'), f => { if (f.next !== f.again) throw Object.assign(new Error(t('The two passwords are not the same.', 'Las dos contraseñas no son iguales.')), { status: 400 }); return api('POST', '/password', { current: f.current, next: f.next }); }, t('Password changed', 'Contraseña cambiada')) }, t('Change password', 'Cambiar contraseña'))));
}
export const signOut = () => leave();

export default function me() {
  const p = S.my.patient, said = recs('message').length, docs = recs('study').filter(x => x.file_id).length, pays = recs('payment').length, wins = recs('reward').length, open = (name, fn) => () => { const d = modal(name, fn()); const c = d.querySelector('.chat'); if (c) c.scrollTop = c.scrollHeight; };
  const row = (name, sub, fn, key) => link(name, sub, open(name, fn), key);
  const name = tx(p.preferred) || tx(p.name);
  const level = Math.max(-1, ...recs('reward').map(x => LEVELS.indexOf(x.level)));
  const team = fold(h('span', { class: 'row' }, icon('me'), t('My team', 'Mi equipo')), null, h('ul', { class: 'rows' },
    person(tx(p.doctor), t('your doctor', 'tu doctor')), person(tx(p.guide), t('walks with you', 'te acompaña'))));
  team.open = true;
  const group = (label, ...items) => h('div', { class: 'stack' }, h('p', { class: 'muted' }, label), ...items);
  return [head(t('your profile', 'tu perfil'), t('Me', 'Yo')),
    h('div', { class: 'profile rise' },
      h('div', { class: 'row' }, h('span', { class: 'face' }, initials(name)), h('p', { class: 'mid' }, name)),
      sees('rewards') && h('button', { class: 'card stack', type: 'button', onclick: open('Longevity Rewards', rewards) },
        h('span', { class: 'label' }, 'Longevity Rewards'),
        level >= 0 && h('span', { class: 'mid' }, LEVELS[level]),
        h('span', {}, wins ? t(`${wins} benefits`, `${wins} beneficios`) : t('Your benefits, as you advance', 'Tus beneficios, conforme avances')),
        level >= 0 && h('ol', { class: 'levels' }, LEVELS.map((x,i) => h('li', { class: i <= level ? 'on' : '', 'aria-current': i === level ? 'step' : null }, x))))),
    h('div', { class: 'pair rise' },
      group(t('My INSIDERS', 'Mi INSIDERS'), card('account', team, h('ul', { class: 'rows' },
        sees('rewards') && row('Longevity Rewards', wins ? t(`${wins} benefits`, `${wins} beneficios`) : t('Your benefits, as you advance', 'Tus beneficios, conforme avances'), rewards, 'mrew'),
        sees('rewards') && row(t('Pharmacy', 'Farmacia'), t('What your team indicates', 'Lo que tu equipo te indique'), pharmacy, 'mpha'),
        row(t('Documents and payments', 'Documentos y pagos'), docs || pays ? t(`${docs} documents · ${pays} payments`, `${docs} documentos · ${pays} pagos`) : t('Nothing shared yet', 'Aún no hay nada compartido'), papers, 'mdoc')))),
      group(t('Support', 'Soporte'), card('', h('ul', { class: 'rows' },
        row(t('Questions for my team', 'Preguntas para mi equipo'), said ? t(`${said} messages`, `${said} mensajes`) : t('Write whatever you want to ask', 'Escribe lo que quieras preguntar'), messages, 'mmsg')))),
      group(t('Preferences', 'Preferencias'), settings())),
    h('button', { type: 'button', class: 'btn2 logout', onclick: signOut }, t('Sign out', 'Cerrar sesión'))];
}
