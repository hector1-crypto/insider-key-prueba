/* One sign-in for everybody. The server decides where each role goes. */
import { h, $, t, api, getLang, setLang } from '/insider-key-prueba/js/core.js';
import { langSwitch } from '/insider-key-prueba/js/patient/ui.js';
import { arriving } from '/insider-key-prueba/js/welcome.js';
import { aurora } from '/insider-key-prueba/js/aurora.js';

let step = 'in', typed = '', role = '', picked = false;
const keep = {};
const home = () => location.replace(role === 'patient' ? '/insider-key-prueba/app.html' : '/insider-key-prueba/team.html');
/* After a real sign-in the next page greets the person by name. */
const enterApp = () => { arriving(); aurora.surge(1.5); document.body.classList.add('entering'); $('.gate-in')?.classList.add('leaving'); setTimeout(home, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1150); };

function secret(name, label, auto, note) {
  const input = h('input', { type: 'password', name, autocomplete: auto, required: true, value: keep[name] || '', maxlength: 200, 'aria-describedby': note ? name + '-note' : null, oninput: () => { keep[name] = input.value; } });
  const eye = h('button', { type: 'button', class: 'show', 'aria-pressed': 'false', 'aria-label': t('Show password', 'Mostrar contraseña'), onclick: () => {
    const on = input.type === 'password'; input.type = on ? 'text' : 'password';
    eye.textContent = on ? t('Hide', 'Ocultar') : t('Show', 'Mostrar'); eye.setAttribute('aria-pressed', on); eye.setAttribute('aria-label', on ? t('Hide password', 'Ocultar contraseña') : t('Show password', 'Mostrar contraseña'));
  } }, t('Show', 'Mostrar'));
  return h('div', { class: 'field' }, h('label', {}, h('span', {}, label), h('div', { class: 'secret' }, input, eye)), note && h('p', { class: 'muted', id: name + '-note' }, note));
}

function draw(problem = '') {
  const fresh = step === 'new', err = h('p', { class: 'err', role: 'alert' }, problem);
  const send = h('button', { class: 'btn', type: 'submit' }, fresh ? t('Save and enter', 'Guardar y entrar') : t('Sign in', 'Entrar'));
  const form = h('form', { class: 'card stack', novalidate: true, onsubmit: async e => {
    e.preventDefault(); err.textContent = '';
    const f = Object.fromEntries(new FormData(form)), blank = [...form.elements].find(x => x.required && !x.value.trim());
    if (blank) { err.textContent = fresh ? t('Fill in every field.', 'Llena todos los campos.') : t('Write your user and your password.', 'Escribe tu usuario y tu contraseña.'); blank.focus(); return; }
    send.disabled = true;
    try { await (fresh ? change(f) : enter(f)); }
    catch (x) { err.textContent = x.status === 429 ? t('Too many attempts. For your safety, wait 15 minutes and try again.', 'Demasiados intentos. Por tu seguridad, espera 15 minutos y vuelve a intentar.') : x.status || x.plain ? x.message : t('There is no connection. Check your internet and try again.', 'No hay conexión. Revisa tu internet e intenta de nuevo.'); }
    send.disabled = false;
  } },
    h('div', {}, h('h1', {}, fresh ? t('create your password', 'crea tu contraseña') : t('Welcome', 'Te damos la bienvenida')),
      h('p', { class: 'muted' }, fresh ? t('Your first password was temporary. Choose one that only you know.', 'Tu primera contraseña era temporal. Elige una que solo tú conozcas.') : t('Sign in with the account your clinic gave you.', 'Entra con la cuenta que te dio tu clínica.'))),
    fresh ? [!typed && secret('current', t('Temporary password', 'Contraseña temporal'), 'current-password'),
      secret('next', t('New password', 'Contraseña nueva'), 'new-password', t('At least 10 characters.', 'Mínimo 10 caracteres.')), secret('again', t('Repeat the new password', 'Repite la contraseña nueva'), 'new-password')]
      : [h('label', { class: 'field' }, h('span', {}, t('User', 'Usuario')), h('input', { name: 'user', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, maxlength: 120, value: keep.user || '', oninput: e => { keep.user = e.target.value; } })),
        secret('password', t('Password', 'Contraseña'), 'current-password')],
    err, send, !fresh && h('p', { class: 'muted small' }, t('Forgot your password? Ask your Insider Guide.', '¿Olvidaste tu contraseña? Pregúntale a tu Insider Guide.')),
    fresh && h('button', { type: 'button', class: 'link', onclick: async () => { await api('POST', '/logout').catch(() => {}); step = 'in'; typed = ''; for (const k in keep) delete keep[k]; draw(); } }, t('Use another account', 'Usar otra cuenta')));
  $('#gate').replaceChildren(h('div', { class: 'gate-in rise' }, h('div', { class: 'gate-mark' }, h('div', { class: 'hello-mark' }, h('img', { src: '/insider-key-prueba/img/symbol.png', alt: '', width: 503, height: 365 })), h('img', { class: 'gate-logo', src: '/insider-key-prueba/img/insiders.png', alt: 'INSIDERS', width: 2048, height: 581 })), form,
    langSwitch(l => { picked = true; setLang(l); draw(err.textContent && t('Check your details and try again.', 'Revisa tus datos e intenta de nuevo.')); })));
}

async function enter(f) {
  const r = await api('POST', '/login', { user: f.user.trim(), password: f.password });
  role = r.role;
  if (r.must_change) { typed = f.password; step = 'new'; draw(); $('input').focus(); return; }
  if (picked) await api('PATCH', '/me', { lang: getLang() }).catch(() => {});
  enterApp();
}
async function change(f) {
  const plain = m => { throw Object.assign(new Error(m), { plain: true }); };
  if (f.next.length < 10) plain(t('Use at least 10 characters.', 'Usa mínimo 10 caracteres.'));
  if (f.next !== f.again) plain(t('The two passwords are not the same.', 'Las dos contraseñas no son iguales.'));
  await api('POST', '/password', { current: typed || f.current, next: f.next });
  if (picked) await api('PATCH', '/me', { lang: getLang() }).catch(() => {});
  enterApp();
}

/* The lights answer every letter. */
$('#gate').addEventListener('input', () => aurora.surge(.5));
aurora.surge(1);

/* Plain fetch on purpose: api() sends a 401 back here and would reload forever. */
const me = await fetch('/api/me', { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (me) { role = me.role; if (me.must_change) { step = 'new'; draw(); } else home(); } else draw();
