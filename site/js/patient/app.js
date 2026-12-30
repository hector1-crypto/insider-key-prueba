/* Patient portal: loads what the server allows, draws one page at a time and keeps the bottom navigation. */
import { h, $, t, tx, api, setLang } from '/insider-key-prueba/js/core.js';
import { S, load, sees } from './state.js';
import { keepFocus, card, langSwitch, icon, calm } from './ui.js';
import { signOut, write, changeLanguage } from './me.js';
import today, { firstName } from './today.js';
import plan from './plan.js';
import health from './health.js';
import nutrition from './nutrition.js';
import visits from './visits.js';
import me from './me.js';
import { hello } from '/insider-key-prueba/js/welcome.js';
import { aurora } from '/insider-key-prueba/js/aurora.js';

const PAGES = { today: [today, 'Today', 'Hoy'], plan: [plan, 'Plan', 'Plan'], health: [health, 'Health', 'Salud'], nutrition: [nutrition, 'Nutrition', 'Nutrición'], visits: [visits, 'Visits', 'Citas'], me: [me, 'Me', 'Yo'] };
const page = $('#page'), nav = $('#nav');
let read = 0, shown = '';

const allowed = k => k in PAGES && (k === 'me' || sees(k));
S.go = (to, arg) => { if (!allowed(to)) return; S.arg = arg; if (location.hash === '#' + to) turn(); else location.hash = to; };

function slide() { const b = $('[aria-current]', nav), pill = $('.pill', nav); if (!pill) return; pill.hidden = !b; if (b) { pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`; } }
function bottom() {
  const keys = Object.keys(PAGES).filter(k => k !== 'me' && sees(k)), sign = keys + t('en', 'es');
  if (shown !== sign) {
    shown = sign;
    nav.setAttribute('aria-label', t('Sections', 'Secciones'));
    const languages = langSwitch(changeLanguage, 'side');
    nav.replaceChildren(
      h('img', { class: 'side-logo', src: '/insider-key-prueba/img/insiders.png', alt: 'INSIDERS', width: 2048, height: 581 }),
      h('i', { class: 'pill', 'aria-hidden': 'true' }),
      ...[...keys, 'me'].map(k => h('a', { href: '#' + k, 'data-k': 'nav' + k }, icon(k), t(PAGES[k][1], PAGES[k][2]))),
      h('button', { type: 'button', class: 'guide', onclick: () => write('Insider Guide') }, icon('chat'), 'Insider Guide'),
      languages);
  }
  nav.querySelectorAll('a').forEach(a => { if (a.hash === '#' + S.page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  nav.hidden = false; slide();
}
/* still = the same page with new data: no entrance animation and the focus stays. */
S.render = (still = true) => {
  const arg = S.arg; S.arg = null; page.classList.toggle('still', still); page.dataset.page = document.body.dataset.tone = S.page; aurora.tone(S.page);
  const kids = () => [S.page !== 'me' && h('button', { type: 'button', class: 'who', 'data-k': 'who', 'aria-label': firstName() + ' · ' + t('open my profile', 'abrir mi perfil'), onclick: () => S.go('me') }, h('span', { 'aria-hidden': 'true' }, firstName()[0]?.toUpperCase())), ...PAGES[S.page][0](S.render, arg)];
  const y = scrollY; keepFocus(() => page.replaceChildren(...kids().filter(Boolean))); if (still) scrollTo(0, y);
  const navKey = document.activeElement?.closest('#nav') && document.activeElement.dataset.k;
  document.title = t(PAGES[S.page][1], PAGES[S.page][2]) + ' · INSIDER KEY'; bottom();
  if (navKey) nav.querySelector(`[data-k="${CSS.escape(navKey)}"]`)?.focus({ preventScroll: true });
};
/* The page that leaves slides out towards its side of the menu while the next one arrives in pieces. */
function turn(first) {
  const k = location.hash.slice(1), old = S.page; S.page = allowed(k) ? k : allowed('today') ? 'today' : 'me';
  const moved = !first && old !== S.page, draw = () => { S.render(false); scrollTo(0, 0); if (moved) $('h1', page)?.focus({ preventScroll: true }); };
  if (moved) aurora.veil(Object.keys(PAGES).indexOf(S.page) < Object.keys(PAGES).indexOf(old));
  if (!moved || calm() || document.hidden || !document.startViewTransition) return draw();
  const order = Object.keys(PAGES); document.documentElement.dataset.way = order.indexOf(S.page) > order.indexOf(old) ? 'next' : 'back';
  document.documentElement.style.setProperty('--from-y', scrollY + 'px');
  const v = document.startViewTransition(draw); for (const p of [v.ready, v.finished, v.updateCallbackDone]) p.catch(() => {});
}
/* A soft light follows the pointer over the glass. */
if (matchMedia('(hover: hover)').matches && !calm()) page.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.card'); if (!c) return; const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.x}px`); c.style.setProperty('--my', `${e.clientY - r.y}px`);
}, { passive: true });

function closed(heading, text, again) {
  nav.hidden = true; page.replaceChildren(h('div', { class: 'gate-in rise' }, h('img', { class: 'gate-logo', src: '/insider-key-prueba/img/insiders.png', alt: 'INSIDERS', width: 2048, height: 581 }), card('stack', h('h1', { tabindex: '-1' }, heading), h('p', { class: 'muted' }, text), again && h('button', { type: 'button', class: 'btn', onclick: start }, t('Try again', 'Intentar otra vez')), h('button', { type: 'button', class: 'btn2', onclick: signOut }, t('Sign out', 'Cerrar sesión'))), langSwitch(l => { setLang(l); api('PATCH', '/me', { lang: l }).catch(() => {}); start(); })));
  page.classList.add('gate');
}

aurora.surge(1);
async function start() {
  try {
    S.me = await api('GET', '/me');
    if (S.me.must_change) return location.replace('/insider-key-prueba/');
    if (S.me.role !== 'patient') return location.replace('/insider-key-prueba/team.html');
    if (S.me.lang) setLang(S.me.lang);
    hello.name(S.me.name, t('to your Longevity Journey', 'a tu Longevity Journey')); await load(); read = Date.now(); hello.name(firstName(), t('to your Longevity Journey', 'a tu Longevity Journey'), true);
    await hello.open(); aurora.surge(1); page.classList.remove('gate'); turn(true);
  } catch (e) {
    if (e.status === 401) return;
    if (e.code === 'must_change') return location.replace('/insider-key-prueba/');
    if (e.code === 'membership_ended') closed(t('your access has ended', 'tu acceso terminó'), t('Your Longevity Journey with this plan is complete. To see your information again, write to your Insider Guide.', 'Tu Longevity Journey con este plan terminó. Para volver a ver tu información, escríbele a tu Insider Guide.'));
    else if (e.status === 403) closed(t('almost ready', 'ya casi'), t('Your team is preparing your space. Your Insider Guide will tell you when it opens.', 'Tu equipo está preparando tu espacio. Tu Insider Guide te avisa cuando se abra.'));
    else closed(t('we could not open your portal', 'no pudimos abrir tu portal'), e.status ? tx(e.message) : t('Check your connection and try again.', 'Revisa tu conexión e intenta otra vez.'), true);
  }
  hello.close();
}

addEventListener('hashchange', () => S.my && turn());
addEventListener('resize', slide);
new ResizeObserver(slide).observe(nav);
/* Coming back after a while brings fresh data, unless the person is writing. */
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !S.my || nav.hidden || Date.now() - read < 60000 || $('dialog')) return;
  read = Date.now(); try { await load(); if (allowed(S.page) && !$('dialog')) S.render(); else if (!allowed(S.page)) turn(); } catch (e) { if (e.status === 403) { S.my = null; start(); } }
});
start();
