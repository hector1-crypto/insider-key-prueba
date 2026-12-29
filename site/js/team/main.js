/* Shell of the staff platform: session, menu, router, language and the first password. */
import { hello } from '/insider-key-prueba/js/welcome.js';
import { h, s, $, t, api, leave, getLang, setLang } from '../core.js';
import { app, can, has, avatar, errText, empty, wholeName } from './ui.js';
import { opt } from './schema.js';
import { pending, mayLeave, closeForms } from './forms.js';
import { patientsPage, patientPage } from './patient.js';
import { todayPage, boardPage, labPage, schedulePage, alertsPage, peptidesPage, rewardsPage, reportsPage, settingsPage } from './ops.js';
import { studioPage } from './studio.js';

const MENU = {
  today: [['Today', 'Hoy'], todayPage, 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18'],
  patients: [['Patients', 'Pacientes'], patientsPage, 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16 4.5a3.5 3.5 0 0 1 0 6.200M17.500 14.300c2.200.7 3.500 2.800 3.500 5.700'],
  board: [['Control Board', 'Tablero'], boardPage, 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z'],
  lab: [['Studies', 'Estudios'], labPage, 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8'],
  studio: [['Longevity Journey Studio', 'Longevity Journey Studio'], studioPage, 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3'],
  schedule: [['Schedule', 'Agenda'], schedulePage, 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'],
  alerts: [['Alerts', 'Avisos'], alertsPage, 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4'],
  peptides: [['Peptides', 'Péptidos'], peptidesPage, 'M14 4l6 6M16.500 7.500L8 16H5v-3l8.500-8.500zM5 16l-2 5M11 9l3 3'],
  rewards: [['Longevity Rewards', 'Longevity Rewards'], rewardsPage, 'M12 3l2.600 5.600 6 .8-4.400 4.200 1.100 6L12 16.700 6.700 19.600l1.100-6L3.400 9.400l6-.8z'],
  reports: [['Reports', 'Reportes'], reportsPage, 'M4 20h16M6 16l4-5 3 3 5-7'],
  settings: [['Settings', 'Ajustes'], settingsPage, 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4'],
};
/* What is used every day stays in sight; the rest waits under More. */
const DAILY = ['today', 'patients', 'schedule', 'lab', 'alerts'], TABS = ['today', 'patients', 'schedule', 'alerts'];
const DOTS = 'M5 12h.01M12 12h.01M19 12h.01';
const icon = d => s('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' }, s('path', { d }));
let main, last = '';

function langSwitch() {
  const flip = l => async () => { if (l === getLang()) return; setLang(l); shell(); route(); api('PATCH', '/me', { lang: l }).catch(() => {}); };
  return h('div', { class: 'langs', role: 'group', 'aria-label': t('Language', 'Idioma') }, [['en', 'English'], ['es', 'Español']].map(([k, l]) => h('button', { type: 'button', lang: k, 'aria-pressed': String(getLang() === k), onclick: flip(k) }, l)));
}
const EXIT = 'M14 5H6v14h8M10 12h10M17 8.500l3.500 3.500-3.500 3.500';
const logout = b => { b.disabled = true; b.textContent = t('Signing out', 'Cerrando sesión'); leave(); };

function shell() {
  const m = app.me, menu = m.menu.filter(k => MENU[k]), brief = menu.length > 6, first = brief ? DAILY.filter(k => menu.includes(k)) : menu, rest = menu.filter(k => !first.includes(k)), low = (brief ? TABS : menu.slice(0, 4)).filter(k => menu.includes(k));
  const close = () => { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); };
  const badge = k => (k === 'alerts' ? h('small', { class: 'count num', hidden: true }) : null), entry = k => h('a', { href: '#/' + k, 'data-k': k, onclick: close }, icon(MENU[k][2]), h('span', { class: 'grow' }, t(...MENU[k][0])), badge(k));
  const burger = h('button', { type: 'button', class: 'burger', 'aria-expanded': 'false', 'aria-controls': 'side', onclick: () => { const on = document.body.classList.toggle('menu-open'); burger.setAttribute('aria-expanded', String(on)); if (on) $('#side a, #side button')?.focus(); } }, icon(DOTS), h('span', {}, t('Menu', 'Menú')));
  const others = rest.length ? h('details', { class: 'more-menu', ontoggle: () => mark(now) }, h('summary', {}, icon(DOTS), h('span', { class: 'grow' }, t('More', 'Más'))), rest.map(entry)) : null;
  main = h('main', { id: 'main', tabindex: '-1' });
  $('#app').replaceChildren(h('a', { class: 'skip', href: '#main', onclick: e => { e.preventDefault(); main.focus(); } }, t('Go to content', 'Ir al contenido')), h('div', { class: 'veil', onclick: close }),
    h('aside', { id: 'side', onkeydown: e => { if (e.key === 'Escape') { close(); burger.focus(); } } }, h('div', { class: 'brand' }, h('img', { src: '/insider-key-prueba/img/symbol.png', alt: '', width: 503, height: 365 }), h('img', { class: 'word', src: '/insider-key-prueba/img/insiders.png', alt: 'INSIDERS', width: 2048, height: 581 })),
      h('nav', { 'aria-label': t('Sections', 'Secciones') }, h('i', { class: 'glide', 'aria-hidden': 'true' }), first.map(entry), others),
      h('div', { class: 'me' }, h('div', { class: 'row' }, avatar(m.name), h('span', { class: 'grow' }, h('strong', { class: 'block' }, m.name), m.name === opt('role', m.role) ? null : h('span', { class: 'muted block' }, opt('role', m.role)))), langSwitch(), h('button', { type: 'button', class: 'btn2 sm out', onclick: e => logout(e.currentTarget) }, icon(EXIT), h('span', {}, t('Sign out', 'Cerrar sesión'))))), main,
    h('nav', { class: 'tabs', 'aria-label': t('Quick sections', 'Secciones rápidas') }, low.map(k => h('a', { href: '#/' + k, 'data-k': k, onclick: close }, icon(MENU[k][2]), h('span', {}, t(...MENU[k][0])), badge(k))), burger));
  document.body.classList.remove('menu-open'); if (has('alerts')) alertCount();
}
/* The number next to Alerts; it is silent when it cannot be read. */
async function alertCount(n) { const all = document.querySelectorAll('.count'); if (!all.length) return; try { n ??= (await api('GET', '/alerts')).alerts.length; } catch { n = 0; } for (const c of all) { c.textContent = n; c.hidden = !n; } }
app.alertCount = alertCount;

let now = '';
function mark(k) {
  now = k; const nav = $('#side nav'), g = $('.glide', nav); if (!g) return;
  for (const a of document.querySelectorAll('#side nav a, .tabs a')) a.dataset.k === k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  const a = nav.querySelector('[aria-current]'), more = $('.more-menu', nav); if (a && more?.contains(a) && !more.dataset.seen) { more.dataset.seen = '1'; more.open = true; }
  g.hidden = !a || !a.offsetHeight; if (!g.hidden) { g.style.transform = `translateY(${a.offsetTop}px)`; g.style.height = a.offsetHeight + 'px'; }
}
async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } }), menu = app.me.menu, [name = '', id, tab] = parts, key = name || menu[0];
  last = location.hash; closeForms(); document.body.dataset.tone = key;
  const box = h('div', { class: 'page rise' }); main.replaceChildren(box); scrollTo(0, 0); mark(key);
  if (!menu.length) return noMenu(box);
  /* Administration has no patient list but opens a file from an alert or a report. */
  const file = key === 'patients' && id, open = file ? can('patient', 'R') : menu.includes(key) && MENU[key];
  document.title = `${MENU[key] ? t(...MENU[key][0]) : 'INSIDER KEY'} · INSIDER KEY`;
  if (!open) return box.append(empty(MENU[key] ? t('Your role does not open this section.', 'Tu rol no abre esta sección.') : t('This page does not exist.', 'Esta página no existe.'), h('div', {}, h('a', { class: 'btn', href: '#/' + menu[0] }, t('Go to the start', 'Ir al inicio')))));
  try { await (file ? patientPage(box, id, tab) : MENU[key][1](box, id)); } catch (e) { console.error(e); box.append(h('p', { class: 'err', role: 'alert' }, errText(e))); }
}
function noMenu(box) {
  box.append(h('section', { class: 'card stack solo' }, h('p', { class: 'label' }, opt('role', app.me.role)), h('h1', {}, t('Charges are handled in Odoo', 'Los cobros se manejan en Odoo')), h('p', { class: 'muted' }, t('Your role has no clinical information here. To charge, register a payment or check a receipt, use Odoo.', 'Tu rol no tiene información clínica aquí. Para cobrar, registrar un pago o revisar un recibo, usa Odoo.')), h('p', { class: 'muted' }, t('If you need another section, ask management.', 'Si necesitas otra sección, pídela a dirección.'))));
}

function firstPassword() {
  const f = (name, label, auto) => h('label', { class: 'field' }, label, h('input', { type: 'password', name, autocomplete: auto, required: true, maxlength: 200 }));
  const err = h('p', { class: 'err', role: 'alert' }), go = h('button', { class: 'btn', type: 'submit' }, t('Save password', 'Guardar contraseña'));
  const form = h('form', { class: 'card stack solo', novalidate: true, onsubmit: async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(form)); err.textContent = '';
    if (!d.current) return (err.textContent = t('Write the temporary password.', 'Escribe la contraseña temporal.'));
    if (d.next.length < 10) return (err.textContent = t('Use at least 10 characters.', 'Usa al menos 10 caracteres.'));
    if (d.next !== d.again) return (err.textContent = t('The two new passwords are different.', 'Las dos contraseñas nuevas son distintas.'));
    go.disabled = true; try { await api('POST', '/password', { current: d.current, next: d.next }); await start(); } catch (x) { err.textContent = errText(x); go.disabled = false; }
  } }, h('p', { class: 'label' }, app.me.name), h('h1', {}, t('Create your password', 'Crea tu contraseña')), h('p', { class: 'muted' }, t('You entered with a temporary password. Choose your own to continue; at least 10 characters.', 'Entraste con una contraseña temporal. Elige la tuya para continuar; al menos 10 caracteres.')), h('input', { class: 'sr', name: 'user', autocomplete: 'username', value: app.me.user, tabindex: '-1', 'aria-hidden': 'true', readonly: true }), f('current', t('Temporary password', 'Contraseña temporal'), 'current-password'), f('next', t('New password', 'Contraseña nueva'), 'new-password'), f('again', t('Repeat the new password', 'Repite la contraseña nueva'), 'new-password'), err, go,
  h('div', { class: 'between' }, h('div', { class: 'langs' }, [['en', 'English'], ['es', 'Español']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(getLang() === k), onclick: () => { setLang(k); firstPassword(); } }, l))), h('button', { type: 'button', class: 'linkish', onclick: e => logout(e.currentTarget) }, t('Sign out', 'Cerrar sesión'))));
  $('#app').replaceChildren(h('main', { class: 'gate' }, form));
}

addEventListener('hashchange', async () => {
  if (!app.me || app.me.must_change || location.hash === last) return;
  if (pending()) { const to = location.hash; history.replaceState(null, '', last || '#/'); if (!(await mayLeave())) return; closeForms(); history.replaceState(null, '', to); }
  route();
});
const PLACE = { physician: ['to your practice', 'a tu consulta'], clinical_assistant: ['to your clinic day', 'a tu día en la clínica'], insider_guide: ['to your patients’ journeys', 'al camino de tus pacientes'] };
async function start() {
  try { app.me = await api('GET', '/me'); }
  catch (e) { if (e.status === 401) return; hello.close(); return $('#app').replaceChildren(h('main', { class: 'gate' }, h('div', { class: 'card stack solo', role: 'alert' }, h('p', { class: 'err' }, errText(e)), h('button', { type: 'button', class: 'btn', onclick: start }, t('Try again', 'Intentar de nuevo'))))); }
  if (app.me.role === 'patient') return location.replace('/insider-key-prueba/app.html');
  setLang(app.me.lang); if (app.me.must_change) { hello.close(); return firstPassword(); }
  hello.name(app.me.name, t(...(PLACE[app.me.role] || ['to your space', 'a tu espacio'])), wholeName(app.me)); await hello.open();
  shell(); if (!main.childElementCount) route();
}
start();
