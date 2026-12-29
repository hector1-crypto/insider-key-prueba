/* Patient View: a phone-size drawing of exactly what GET view-as answers. It never adds data of its own. */
import { h, t, tx, api, fmtDate, money, today, bar, status } from '../core.js';
import { dueOn, counted } from '../routine.js';
import { opt, OPT } from './schema.js';
import { ring, spark, state, tile, pillsSmall, dots } from './ui.js';

const TABS = [['today', ['Today', 'Hoy']], ['plan', ['Plan', 'Plan']], ['health', ['Health', 'Salud']], ['nutrition', ['Nutrition', 'Nutrición']], ['visits', ['Visits', 'Citas']], ['me', ['Me', 'Yo']]];
const card = (label, ...kids) => h('section', { class: 'card stack tight' }, label ? h('p', { class: 'label' }, label) : null, kids);
const none = text => h('p', { class: 'muted' }, text);

export async function patientView(box, file) {
  const note = h('p', { class: 'muted' }, t('This is what the patient receives right now: only published records and only the sections their state allows.', 'Esto es lo que el paciente recibe en este momento: solo registros publicados y solo las secciones que su estado permite.'));
  const phone = h('div', { class: 'phone', role: 'region', 'aria-label': t('Patient View', 'Vista del paciente') }, h('p', { class: 'muted pad' }, t('Loading', 'Cargando')));
  box.append(note, phone);
  let my; try { my = await api('GET', `/patients/${encodeURIComponent(file.patient.id)}/view-as`); }
  catch (e) { phone.replaceChildren(h('div', { class: 'phone-page stack' }, e.status === 403 && ['no_access', 'membership_ended'].includes(e.code) ? card(t('the patient reads', 'el paciente lee'), h('p', {}, e.message)) : h('p', { class: 'err' }, e.message))); return; }
  const see = new Set(my.visible_sections || []), tabs = TABS.filter(([k]) => see.has(k)), page = h('div', { class: 'phone-page stack' }); let now = tabs[0]?.[0] || 'today';
  const draw = () => { page.replaceChildren(h('div', { class: 'stack rise' }, PAGES[now](my, see))); page.scrollTop = 0; };
  phone.replaceChildren(page, pillsSmall(tabs.map(([k, l]) => [k, t(...l)]), now, k => { now = k; draw(); }, t('Sections of the app', 'Secciones de la aplicación'))); draw();
}
const rec = (my, k) => my.records[k] || [];
const clock = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit' }).format(new Date());
const nextVisit = my => rec(my, 'appointment').filter(r => (r.data.date > today() || (r.data.date === today() && !(r.data.time && r.data.time < clock()))) && !['done', 'cancelled'].includes(r.data.state)).sort((a, b) => (a.data.date + (a.data.time || '')).localeCompare(b.data.date + (b.data.time || '')))[0];
const visitCard = r => card(t('next visit', 'próxima cita'), r ? [h('div', { class: 'row' }, tile(r.data.date), h('div', { class: 'grow' }, h('strong', {}, tx(r.data.treatment)), h('p', { class: 'muted' }, dots(r.data.time, tx(r.data.with))))), state('astate', r.data.state), r.data.prep ? h('p', { class: 'muted' }, tx(r.data.prep)) : null] : none(t('Nothing scheduled', 'Nada agendado')));
/* The same choices as the patient's app (js/patient/state.js): which plan, which diagnosis, what is taken today and which marks count. */
const RANK = ['active', 'closing', 'paused', 'proposed', 'finished'], rank = p => (RANK.indexOf(p.state) + 9) % 9;
const planOf = my => rec(my, 'plan').map(r => r.data).filter(p => p.state !== 'cancelled').sort((a, b) => rank(a) - rank(b) || (b.start || '').localeCompare(a.start || ''))[0];
const plainName = v => (v && typeof v === 'object' ? v.en || v.es : v) || '', newest = l => [...l].sort((a, b) => (b.date || b.key || '').localeCompare(a.date || a.key || ''))[0];
const sessions = my => { const p = planOf(my), l = rec(my, 'treatment').map(r => r.data).filter(d => !p || !d.plan || d.plan === p.key); return [l.reduce((n, d) => n + Math.min(d.done || 0, d.sessions || 0), 0), l.reduce((n, d) => n + (d.sessions || 0), 0), l]; };

const PAGES = {
  today(my, see) {
    const p = my.patient, hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Mexico_City' }).format(new Date())), hello = hour < 12 ? t('good morning', 'buenos días') : hour < 19 ? t('good afternoon', 'buenas tardes') : t('good evening', 'buenas noches');
    const routine = rec(my, 'supplement').filter(({ data: d }) => dueOn(d, planOf(my), my.today || today())), did = new Set(rec(my, 'log').filter(r => r.data.date === today() && r.data.done).map(r => r.data.item)), isDone = r => did.has(plainName(r.data.name) + ' · ' + (r.data.time || 'application'));
    return [h('div', {}, h('p', { class: 'label' }, fmtDate(my.today || today(), { weekday: 'long', day: 'numeric', month: 'long' })), h('h1', {}, `${hello}, ${p.preferred || p.name.split(' ')[0]}`)), visitCard(nextVisit(my)),
      see.has('routine') ? card(t("today's routine", 'rutina de hoy') + ` · ${routine.filter(isDone).length} ${t('of', 'de')} ${routine.length}`, routine.length ? routine.map(r => h('div', { class: 'row line' }, h('span', { class: 'check' + (isDone(r) ? ' on' : ''), 'aria-hidden': 'true' }), h('span', { class: 'grow' }, tx(r.data.name), h('span', { class: 'muted block' }, dots(tx(r.data.dose), opt('time', r.data.time)))), isDone(r) ? h('span', { class: 'sr' }, t('done', 'hecho')) : null)) : none(t('No routine yet', 'Aún sin rutina'))) : null];
  },
  plan(my, see) {
    const [d, n, l] = sessions(my), plan = planOf(my), areas = Object.keys(OPT.area).filter(a => l.some(x => x.area === a));
    return [h('div', {}, h('p', { class: 'label' }, plan ? (plan.start || plan.end ? `${fmtDate(plan.start)} – ${fmtDate(plan.end)}` : tx(plan.ends_label) || t('dates pending', 'fechas pendientes')) : t('plan pending', 'plan pendiente')), h('h1', {}, t('your Longevity Journey', 'tu Longevity Journey'))), h('section', { class: 'card row' }, ring(n && counted(l) ? d / n : 0, t('Progress', 'Avance')), h('p', {}, n && !counted(l) ? t(`${n} sessions · progress to confirm`, `${n} sesiones · avance por confirmar`) : n ? t(`${d} of ${n} sessions`, `${d} de ${n} sesiones`) : t('sessions pending', 'sesiones pendientes'))),
      plan?.phases?.length ? card(t('phases', 'fases'), plan.phases.map((p, i) => h('div', {}, h('strong', {}, `${i + 1}. ${tx(p.name)}`), h('p', { class: 'muted' }, tx(p.focus))))) : null,
      areas.length ? card(t('areas', 'áreas'), areas.map((a, i) => { const x = l.filter(y => y.area === a), s = x.reduce((k, y) => k + (y.sessions || 0), 0), e = x.reduce((k, y) => k + Math.min(y.done || 0, y.sessions || 0), 0); return h('div', { class: 'stack tight' }, h('div', { class: 'between' }, h('span', {}, String(i + 1).padStart(2, '0') + ' ' + opt('area', a)), h('span', { class: 'num' }, s ? (counted(x) ? `${e}/${s}` : s) : '—')), bar(s ? e / s : 0)); })) : null,
      see.has('peptides') ? rec(my, 'peptide').map(({ data: p }) => card(t('peptides', 'péptidos'), h('strong', {}, tx(p.name)), h('p', { class: 'muted' }, dots([p.applied, p.indicated].every(x => typeof x === 'number') && t(`${p.applied} of ${p.indicated} applied`, `${p.applied} de ${p.indicated} aplicadas`), tx(p.scheme))))) : null];
  },
  health(my) {
    const di = newest(rec(my, 'diagnosis').map(r => r.data)), ind = rec(my, 'indicator').map(r => r.data), f = rec(my, 'finding').map(r => r.data), n = k => ind.filter(d => d.status === k).length;
    return [h('div', {}, h('p', { class: 'label' }, t('your diagnosis', 'tu diagnóstico')), h('h1', {}, di ? opt('dtype', di.type) : t('pending', 'pendiente'))), di?.conclusion ? card('', h('p', {}, tx(di.conclusion))) : null, h('div', { class: 'tiles' }, ['optimal', 'improve', 'important', 'priority'].filter(k => k !== 'important' || n(k)).map(k => h('div', { class: 'card mini-card' }, h('span', { class: 'mid num' }, n(k)), status(k)))),
      f.length ? card(`${t('most important', 'lo más importante')} · ${f.length}`, f.map(x => h('div', {}, status(x.color), h('strong', { class: 'block' }, tx(x.title)), h('p', { class: 'muted' }, tx(x.text))))) : null, ind.length ? card(t('indicators', 'indicadores'), ind.map(d => h('div', { class: 'row line' }, h('span', { class: 'grow' }, tx(d.name), h('span', { class: 'block' }, status(d.status))), h('span', { class: 'num' }, `${tx(d.value) === '' ? '—' : tx(d.value)} ${d.unit || ''}`), spark(d.series)))) : card('', none(t('Results pending', 'Resultados pendientes'))), rec(my, 'study').length ? card(t('original studies', 'estudios originales'), rec(my, 'study').map(r => h('div', { class: 'between' }, tx(r.data.name), h('span', { class: 'muted' }, r.data.file_id ? t('file', 'archivo') : opt('sstate', r.data.state))))) : null];
  },
  nutrition(my) {
    const d = rec(my, 'nutrition').at(-1)?.data; if (!d) return [h('h1', {}, t('Nutrition', 'Nutrición')), card('', none(t('Your nutrition plan is pending', 'Tu plan de nutrición está pendiente')))];
    const chips = l => h('div', { class: 'chips tight' }, l.map(x => h('span', { class: 'tag' }, tx(x))));
    return [h('div', {}, h('p', { class: 'label' }, t('your goal', 'tu objetivo')), h('h1', {}, tx(d.goal))), card(t("today's meals", 'comidas de hoy'), d.meals?.length ? d.meals.map(m => h('div', { class: 'row line' }, h('span', { class: 'num muted' }, tx(m.time)), h('span', { class: 'grow' }, h('strong', {}, tx(m.name)), h('span', { class: 'muted block' }, tx(m.text))))) : none(t('Pending', 'Pendiente'))), d.avoid?.length ? card(t('avoid', 'evitar') + (d.avoid_until ? t(' until ', ' hasta ') + fmtDate(d.avoid_until) : ''), chips(d.avoid)) : null, d.prefer?.length ? card(t('prefer', 'preferir'), chips(d.prefer)) : null, d.hydration ? card(t('hydration', 'hidratación'), h('p', {}, tx(d.hydration))) : null];
  },
  visits(my) {
    const l = rec(my, 'appointment').slice().sort((a, b) => a.data.date.localeCompare(b.data.date));
    return [h('div', {}, h('p', { class: 'label' }, t('calendar', 'calendario')), h('h1', {}, fmtDate(my.today || today(), { month: 'long' }))), visitCard(nextVisit(my)), l.length ? card(t('all your visits', 'todas tus citas'), l.map(r => h('div', { class: 'row line' }, tile(r.data.date, 'tiny'), h('span', { class: 'grow' }, tx(r.data.treatment)), state('astate', r.data.state)))) : null];
  },
  me(my, see) {
    const p = my.patient, says = rec(my, 'message').slice(-4), pays = rec(my, 'payment'), wins = rec(my, 'reward').map(r => r.data);
    return [h('div', {}, h('p', { class: 'label' }, t('your profile', 'tu perfil')), h('h1', {}, tx(p.preferred) || p.name)), card(t('who accompanies you', 'quién te acompaña'), h('p', {}, p.doctor || t('To be assigned', 'Por asignar')), h('p', {}, p.guide || t('To be assigned', 'Por asignar'), h('span', { class: 'muted' }, ' · Insider Guide'))),
      card(t('messages', 'mensajes'), says.length ? says.map(r => h('p', {}, h('span', { class: 'label' }, opt('from', r.data.from), ': '), tx(r.data.text))) : none(t('No messages yet', 'Aún sin mensajes'))),
      see.has('rewards') ? card('Longevity Rewards', wins.length ? wins.map(d => h('p', {}, dots(d.level, tx(d.benefit), d.delivered ? t('delivered', 'entregado') : t('ready', 'listo')))) : none(t('No rewards yet', 'Aún sin recompensas'))) : null,
      pays.length ? card(t('payments', 'pagos'), pays.map(r => h('div', { class: 'between' }, h('span', {}, money(r.data.amount_cents)), state('paystate', r.data.state)))) : null];
  },
};
