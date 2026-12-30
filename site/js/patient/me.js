import { h, t, tx, fmtDate, money, api, leave, setLang, getLang, modal } from '/insider-key-prueba/js/core.js';
import { S, recs, sees, now, send, upcoming, diagnoses, dayOf } from './state.js';
import { head, card, empty, icon, langSwitch, ask, area, urgent, fileLink, link, live } from './ui.js';
import { payState, shortDate, planState, diagnosisName, studyState } from './words.js';
import { remind } from './visits.js';
import { fact } from './plan.js';

let teamOpen = false, mePid = null;

const initials = n => String(n || '').replace(/^(dra?|lic|mtra?)\.?\s+/i, '').trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase() || 'P';
const person = (name, role) => h('li', { class: 'row team-member' },
  h('span', { class: 'face', 'aria-hidden': 'true' }, name ? initials(name) : '–'),
  h('div', {},
    h('p', { class: 'lead' }, name || t('To be assigned', 'Por asignar')),
    h('p', { class: 'muted small' }, role)));

export const write = (heading, preset, medicalPreset = false) => ask(
  heading,
  t('Your team reads and answers here.', 'Tu equipo lee y responde aquí.'),
  [
    area('text', t('Your message', 'Tu mensaje'), preset),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'medical', checked: medicalPreset }), h('span', {}, t('It is about my health', 'Es sobre mi salud'))),
    urgent()
  ],
  t('Send', 'Enviar'),
  f => send('message', { text: f.text, medical: !!f.medical }),
  t('Message sent', 'Mensaje enviado'));

function messagesModal() {
  const l = recs('message').sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '')).slice(-16);
  const box = h('ol', { class: 'chat', tabindex: l.length > 3 ? '0' : null, 'aria-label': t('Messages', 'Mensajes') },
    l.map(m => h('li', { class: m.from === 'patient' ? 'mine' : null },
      h('p', { class: 'label' }, [m.from === 'patient' ? t('you', 'tú') : t('your team', 'tu equipo'), m.created_at && shortDate(dayOf(m.created_at))].filter(Boolean).join(' · ')),
      h('p', {}, tx(m.text)))));
  requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  return [
    l.length ? box : h('p', { class: 'muted' }, t('Write whatever you want to ask. Your Insider Guide answers here.', 'Escribe lo que quieras preguntar. Tu Insider Guide te responde aquí.')),
    h('button', { type: 'button', class: 'btn', onclick: () => write(t('Contact Insider Guide', 'Contactar a Insider Guide')) }, t('Write a message', 'Escribir mensaje'))
  ];
}

const LEVELS = ['Balance', 'Revitalize', 'Prosperity', 'Vitality'];
function rewardsModal() {
  const l = recs('reward'), at = Math.max(-1, ...l.map(x => LEVELS.indexOf(x.level)));
  return l.length
    ? [
        h('ol', { class: 'levels' }, LEVELS.map((x, i) => h('li', { class: i <= at ? 'on' : null, 'aria-current': i === at ? 'step' : null }, x))),
        h('ul', { class: 'rows' }, l.map(x => h('li', { class: 'supp' },
          h('div', { class: 'between' },
            h('p', { class: 'lead' }, tx(x.benefit) || x.level),
            h('span', { class: 'dot-state ' + (x.delivered ? 'done' : 'active') }, x.delivered ? t('delivered', 'entregado') : t('ready', 'disponible'))),
          h('p', { class: 'muted small' }, [tx(x.milestone), x.expires && t('until ', 'hasta ') + shortDate(x.expires)].filter(Boolean).join(' · ')),
          x.coupon && !x.delivered && h('p', {}, h('span', { class: 'chip still num' }, x.coupon)))))
      ]
    : [h('p', { class: 'muted' }, t('Your benefits will appear here as you advance in your Longevity Journey.', 'Tus beneficios aparecerán aquí conforme avances en tu Longevity Journey.'))];
}

function journeysModal() {
  const plans = recs('plan').filter(p => p.state !== 'cancelled');
  if (!plans.length) return [empty(t('Your Longevity Journey is being prepared', 'Tu Longevity Journey está en preparación'))];
  const treats = recs('treatment');
  return [
    h('ul', { class: 'rows' }, plans.map(p => {
      const linked = treats.filter(x => x.plan === p.key);
      return h('li', { class: 'supp stack tight-stack' },
        h('div', { class: 'between' },
          h('p', { class: 'lead' }, [p.key, tx(p.name)].filter(Boolean).join(' · ')),
          h('span', { class: 'chip still' }, planState(p.state))),
        h('p', { class: 'muted small' }, [
          p.start && shortDate(p.start),
          p.end ? shortDate(p.end) : tx(p.ends_label),
          p.months && t(`${p.months} months`, `${p.months} meses`),
          linked.length && t(`${linked.length} treatments`, `${linked.length} tratamientos`),
        ].filter(Boolean).join(' · ')),
        p.objectives?.length > 0 && h('ul', { class: 'prep small muted' }, p.objectives.map(o => h('li', {}, tx(o)))));
    })),
    sees('plan') && h('button', { type: 'button', class: 'btn', onclick: e => { e.currentTarget.closest('dialog')?.close(); S.go('plan'); } }, t('Open active Longevity Journey', 'Abrir Longevity Journey actual'))
  ];
}

function paymentsModal() {
  const pays = recs('payment').sort((a, b) => (a.due || a.paid_on || '').localeCompare(b.due || b.paid_on || ''));
  if (!pays.length) return [empty(t('No payments registered yet', 'Aún no hay pagos registrados'), t('Your billing statements will appear here when shared by administration.', 'Tus estados de pago aparecerán aquí cuando administración los comparta.'))];
  return [h('ul', { class: 'rows' }, pays.map(x => {
    const state = x.state !== 'paid' && x.due && x.due < now() ? 'overdue' : x.state;
    return h('li', { class: 'row' },
      h('div', { class: 'grow' },
        h('p', { class: 'num lead' }, money(x.amount_cents)),
        h('p', { class: 'muted small' }, [x.n && t(`payment ${x.n}`, `pago ${x.n}`), state === 'paid' ? x.paid_on && fmtDate(x.paid_on) : x.due && t('due ', 'vence ') + fmtDate(x.due), tx(x.method)].filter(Boolean).join(' · '))),
      h('span', { class: 'dot-state ' + (state === 'paid' ? 'done' : 'wait') }, payState(state || 'scheduled')));
  }))];
}

function documentsModal() {
  const docs = recs('study').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (!docs.length) return [empty(t('No documents shared yet', 'Aún no hay documentos compartidos'), t('Your original studies and files will appear here.', 'Tus estudios originales y documentos aparecerán aquí.'))];
  return [h('ul', { class: 'rows scroll' }, docs.map(x => h('li', { class: 'row' },
    h('div', { class: 'grow' },
      h('p', { class: 'lead' }, tx(x.name)),
      h('p', { class: 'muted small' }, [x.date && fmtDate(x.date), x.state && studyState(x.state)].filter(Boolean).join(' · '))),
    fileLink(x) || h('span', { class: 'muted small' }, t('pending file', 'archivo pendiente')))))];
}

function pharmacyModal() {
  const l = [...recs('peptide').filter(x => !x.end || x.end >= now()), ...recs('supplement').filter(x => x.type !== 'habit' && (!x.end || x.end >= now()))];
  return [
    l.length
      ? h('ul', { class: 'rows scroll' }, l.map(x => h('li', { class: 'row' },
          h('div', { class: 'grow' },
            h('p', {}, tx(x.name)),
            h('p', { class: 'muted small' }, x.next_delivery ? t('next delivery ', 'próxima entrega ') + shortDate(x.next_delivery) : tx(x.dose) || tx(x.scheme))))))
      : h('p', { class: 'muted' }, t('What your team indicates will be listed here.', 'Aquí aparecerá lo que tu equipo te indique.')),
    l.length > 0 && h('button', { type: 'button', class: 'btn2', onclick: () => write(t('Ask for a refill', 'Pedir resurtido'), t('Which product do you need?', '¿Qué producto necesitas?')) }, t('Ask for a refill', 'Pedir resurtido'))
  ];
}

function personalInfoModal() {
  const p = S.my.patient;
  const rows = [
    [t('Full name', 'Nombre completo'), tx(p.name)],
    tx(p.preferred) && [t('Preferred name', 'Nombre preferido'), tx(p.preferred)],
    p.birth && [t('Date of birth', 'Fecha de nacimiento'), fmtDate(p.birth)],
    p.email && [t('Email', 'Correo electrónico'), p.email],
    p.phone && [t('Phone', 'Teléfono'), p.phone],
    p.doctor && [t('Physician', 'Médico asignado'), tx(p.doctor)],
    p.guide && ['Insider Guide', tx(p.guide)],
  ].filter(Boolean);
  return [
    h('dl', { class: 'stack info-list' }, rows.map(([k, v]) => h('div', { class: 'info-row' },
      h('dt', { class: 'label' }, k),
      h('dd', {}, v)))),
    h('p', { class: 'muted small' }, t('To update your contact details, write to your Insider Guide.', 'Para actualizar tus datos de contacto, escríbele a tu Insider Guide.'))
  ];
}

function medicalHistoryModal() {
  const diags = diagnoses();
  const studies = recs('study');
  const doneTreatments = recs('treatment').filter(x => (+x.done || 0) > 0);
  if (!diags.length && !studies.length && !doneTreatments.length) {
    return [empty(t('Your medical summary is being prepared', 'Tu historial médico está en preparación'), t('Published diagnoses, studies and completed treatments appear here.', 'Aquí aparecen tus diagnósticos publicados, estudios y tratamientos realizados.'))];
  }
  return [
    diags.length > 0 && h('div', { class: 'stack tight-stack' },
      h('p', { class: 'label' }, t('Clinical diagnoses', 'Diagnósticos clínicos')),
      ...diags.map(d => h('div', { class: 'supp stack tight-stack' },
        h('p', { class: 'lead' }, [d.key, diagnosisName(d.type), d.date && fmtDate(d.date)].filter(Boolean).join(' · ')),
        tx(d.conclusion) && h('p', { class: 'muted small' }, tx(d.conclusion))))),
    doneTreatments.length > 0 && h('div', { class: 'stack tight-stack' },
      h('p', { class: 'label' }, t('Recorded clinic treatments', 'Tratamientos registrados en clínica')),
      h('ul', { class: 'rows' }, doneTreatments.map(x => h('li', { class: 'row' },
        h('span', { class: 'grow' }, tx(x.name), x.plan && h('span', { class: 'muted small' }, ` · ${x.plan}`)),
        h('span', { class: 'num muted small' }, `${x.done}${x.sessions ? '/' + x.sessions : ''}`))))),
    studies.length > 0 && fact(t('Studies on file', 'Estudios en expediente'), studies.map(s => [tx(s.name), s.date && shortDate(s.date)].filter(Boolean).join(' · ')))
  ];
}

function goalsModal() {
  const goals = recs('goal');
  const p = recs('plan').find(x => x.state === 'active' || x.state === 'closing') || recs('plan')[0];
  const objs = p?.objectives || [];
  if (!goals.length && !objs.length) {
    return [empty(t('Your clinical goals will appear here', 'Aquí aparecerán tus metas clínicas'))];
  }
  return [
    goals.length > 0 && h('div', { class: 'stack tight-stack' },
      h('p', { class: 'label' }, t('Clinical targets', 'Metas clínicas')),
      h('ul', { class: 'rows' }, goals.map(g => h('li', { class: 'supp' },
        h('p', { class: 'lead' }, tx(g.text)),
        (tx(g.target) || tx(g.remeasure)) && h('p', { class: 'muted small' }, [tx(g.target), tx(g.remeasure)].filter(Boolean).join(' · ')))))),
    objs.length > 0 && h('div', { class: 'stack tight-stack' },
      h('p', { class: 'label' }, t('Longevity Journey objectives', 'Objetivos de tu Longevity Journey')),
      h('ul', { class: 'prep' }, objs.map(o => h('li', {}, tx(o)))))
  ];
}

function remindersModal() {
  const next = upcoming()[0];
  return [
    next
      ? h('div', { class: 'stack' },
          h('p', { class: 'lead' }, tx(next.treatment)),
          h('p', { class: 'muted' }, [ fmtDate(next.date), next.time, tx(next.with) ].filter(Boolean).join(' · ')),
          h('button', { type: 'button', class: 'btn', onclick: () => remind(next) }, t('Download calendar reminder (.ics)', 'Descargar recordatorio para mi calendario')))
      : h('p', { class: 'muted' }, t('When your next visit is scheduled, you can add a 24-hour reminder to your calendar from here.', 'Cuando tengas tu próxima visita agendada, podrás descargar desde aquí un recordatorio para tu calendario.'))
  ];
}

export const changeLanguage = async l => { setLang(l); S.render(); await api('PATCH', '/me', { lang: l }).catch(() => {}); };

function languageModal() {
  return [
    h('p', { class: 'muted' }, t('Choose your display language for INSIDER KEY.', 'Elige el idioma en el que prefieres ver INSIDER KEY.')),
    langSwitch(l => { document.querySelectorAll('dialog').forEach(d => d.close()); changeLanguage(l); }, 'modal-')
  ];
}

function securityModal() {
  const field = (name, label, auto, min) => h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'password', name, required: true, minlength: min, autocomplete: auto }));
  return [
    h('p', { class: 'muted' }, t('Your health records are encrypted and visible only to your account and your assigned clinical team.', 'Tu información médica está protegida y solo es visible para tu cuenta y tu equipo clínico asignado.')),
    !globalThis.IK_PAGES && h('button', {
      type: 'button', class: 'btn2',
      onclick: e => {
        e.currentTarget.closest('dialog')?.close();
        ask(
          t('Change my password', 'Cambiar mi contraseña'),
          t('At least 10 characters. Your other devices will be signed out.', 'Mínimo 10 caracteres. Se cerrará la sesión en tus otros dispositivos.'),
          [
            field('current', t('Current password', 'Contraseña actual'), 'current-password'),
            field('next', t('New password', 'Contraseña nueva'), 'new-password', 10),
            field('again', t('Repeat the new password', 'Repite la contraseña nueva'), 'new-password', 10)
          ],
          t('Save', 'Guardar'),
          f => {
            if (f.next !== f.again) throw Object.assign(new Error(t('The two passwords are not the same.', 'Las dos contraseñas no son iguales.')), { status: 400 });
            return api('POST', '/password', { current: f.current, next: f.next });
          },
          t('Password changed', 'Contraseña cambiada'));
      }
    }, t('Change password', 'Cambiar contraseña'))
  ];
}

function helpModal() {
  return [
    h('p', { class: 'muted' }, t('Your Insider Guide coordinates appointments, deliveries and questions with your physician and nutritionist.', 'Tu Insider Guide coordina tus citas, entregas y dudas con tu médico y tu nutriólogo.')),
    urgent(),
    h('button', { type: 'button', class: 'btn', onclick: e => { e.currentTarget.closest('dialog')?.close(); write(t('Medical question for my team', 'Pregunta médica para mi equipo'), '', true); } }, t('Send a clinical question', 'Enviar pregunta médica'))
  ];
}

export const signOut = () => leave();

export default function me() {
  if (mePid !== S.my?.patient?.id) { mePid = S.my?.patient?.id; teamOpen = false; }
  const p = S.my.patient;
  const openSheet = (heading, fn) => () => {
    const d = modal(heading, ...[fn()].flat().filter(Boolean));
    const c = d.querySelector('.chat'); if (c) c.scrollTop = c.scrollHeight;
  };
  const menuRow = (name, fn, key, sub = '') => link(name, sub, openSheet(name, fn), key);

  const displayName = tx(p.name) || tx(p.preferred);
  const rewardList = sees('rewards') ? recs('reward') : [];
  const hasRewards = rewardList.length > 0;
  const levelIdx = hasRewards ? Math.max(0, ...rewardList.map(x => LEVELS.indexOf(x.level))) : -1;
  const nextLevel = levelIdx >= 0 && levelIdx < LEVELS.length - 1 ? LEVELS[levelIdx + 1] : null;
  const hasPharmacy = recs('peptide').length + recs('supplement').filter(x => x.type !== 'habit').length > 0;

  const teamSection = live('team-inline', up => [
    h('button', {
      type: 'button', class: 'line team-toggle' + (teamOpen ? ' is-open' : ''), 'data-k': 'mteam',
      'aria-expanded': String(teamOpen),
      onclick: () => { teamOpen = !teamOpen; up(); }
    },
      icon('mteam'),
      h('span', { class: 'grow' }, t('My team', 'Mi equipo')),
      icon('down')),
    teamOpen && h('ul', { class: 'team-members rows' },
      person(tx(p.doctor), t('your physician', 'tu médico')),
      person(tx(p.guide), t('your Insider Guide', 'tu Insider Guide')))
  ]);

  const menuGroup = (heading, items) => h('section', { class: 'stack me-group' },
    h('p', { class: 'me-group-title muted' }, heading),
    card('me-card', items));

  return [
    head(t('your profile', 'tu perfil'), t('Me', 'Yo')),
    h('div', { class: 'profile-hero rise' + (hasRewards ? ' with-rewards' : '') },
      h('div', { class: 'profile-id' },
        h('span', { class: 'face profile-avatar' }, initials(tx(p.preferred) || displayName)),
        h('div', { class: 'stack tight-stack' },
          h('p', { class: 'profile-name' }, displayName),
          h('p', { class: 'muted small' }, 'INSIDER KEY'),
          h('button', { type: 'button', class: 'link profile-link', onclick: openSheet(t('Personal information', 'Información personal'), personalInfoModal) },
            t('See personal information', 'Ver información personal')))),
      hasRewards && h('button', {
        type: 'button', class: 'card rewards-hero light stack text-left',
        onclick: openSheet('Longevity Rewards', rewardsModal)
      },
        h('span', { class: 'between full-w' },
          h('span', { class: 'label' }, 'longevity rewards'),
          h('span', { class: 'muted small' }, t(`${rewardList.length} benefits`, `${rewardList.length} beneficios`))),
        h('span', { class: 'rewards-level' }, LEVELS[levelIdx]),
        h('span', { class: 'muted small' }, t('Your Insider benefits', 'Tus beneficios Insider')),
        h('span', { class: 'rewards-track', 'aria-hidden': 'true' },
          h('i', { style: `width:${Math.round(((levelIdx + 1) / LEVELS.length) * 100)}%` })),
        nextLevel && h('span', { class: 'between full-w small muted' },
          h('span', {}, t('Next level', 'Siguiente nivel')),
          h('strong', { class: 'ink-text' }, nextLevel)))),

    h('div', { class: 'me-grid rise' },
      menuGroup(t('My INSIDERS', 'Mi INSIDERS'), h('div', {},
        teamSection,
        h('ul', { class: 'rows me-rows-after-team' },
          menuRow(t('My Longevity Journeys', 'Mis Longevity Journeys'), journeysModal, 'mjourney'),
          menuRow(t('Payments & billing', 'Pagos y facturación'), paymentsModal, 'mpay'),
          hasRewards && menuRow(t('Rewards & benefits', 'Rewards y beneficios'), rewardsModal, 'mrew'),
          hasPharmacy && menuRow(t('Pharmacy & refills', 'Farmacia y resurtidos'), pharmacyModal, 'mpha'),
          menuRow(t('My documents', 'Mis documentos'), documentsModal, 'mdoc')))),

      menuGroup(t('My health profile', 'Mi perfil de salud'), h('ul', { class: 'rows' },
        menuRow(t('Personal information', 'Información personal'), personalInfoModal, 'mperson'),
        menuRow(t('Medical history', 'Historial médico'), medicalHistoryModal, 'mhist'),
        menuRow(t('My goals', 'Mis metas'), goalsModal, 'mgoal'))),

      menuGroup(t('Preferences', 'Preferencias'), h('ul', { class: 'rows' },
        menuRow(t('Visit reminders', 'Recordatorios y calendario'), remindersModal, 'mrem'),
        menuRow(t('Privacy & security', 'Privacidad y seguridad'), securityModal, 'msec'),
        menuRow(t('Language', 'Idioma'), languageModal, 'mlang', getLang() === 'es' ? 'Español' : 'English'))),

      menuGroup(t('Support', 'Soporte'), h('ul', { class: 'rows' },
        menuRow(t('Contact Insider Guide', 'Contactar a Insider Guide'), messagesModal, 'mmsg'),
        menuRow(t('Help & clinical questions', 'Centro de ayuda'), helpModal, 'mhelp')))),

    h('button', { type: 'button', class: 'btn2 logout', onclick: signOut }, t('Sign out', 'Cerrar sesión'))
  ];
}
