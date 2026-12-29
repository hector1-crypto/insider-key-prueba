/* Recreates private/demo.db with an invented clinic: every person, number and text here is fiction.
     node scripts/seed-demo.mjs [--db private/demo.db] [--accounts private/demo-accounts.txt]
   Passwords are random on every run and are only written to the accounts file (mode 600). */
import { chmodSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { addRecord, audit, createPatient, createUser, openDb, transaction, userName } from '../server/db.mjs';
import { saveFile } from '../server/files.mjs';
import { addDays, dayOf, newPassword } from '../server/util.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { values: opt } = parseArgs({ options: { db: { type: 'string', default: join(root, 'private/demo.db') }, accounts: { type: 'string', default: join(root, 'private/demo-accounts.txt') } } });
const path = resolve(opt.db), filesDir = join(dirname(path), 'files');
/* Only the uploads that the previous demo listed are removed; other files in the folder are not touched. */
if (existsSync(path)) {
  const old = new DatabaseSync(path);
  try { for (const f of old.prepare('SELECT stored FROM files').all()) if (/^[0-9a-f]{48}$/.test(f.stored)) rmSync(join(filesDir, f.stored), { force: true }); } catch {}
  old.close();
}
for (const end of ['', '-wal', '-shm']) rmSync(path + end, { force: true });

const db = openDb(path), today = dayOf(new Date()), L = (en, es) => ({ en, es });
const day = n => { let d = addDays(today, n); if (new Date(d + 'T00:00:00Z').getUTCDay() === 0) d = addDays(d, n < 0 ? -1 : 1); return d; };
const at = n => new Date(Math.min(Date.now(), Date.parse(addDays(today, n) + 'T17:00:00Z')));
const accounts = [];
const account = (user, name, role, patient_id) => { const password = newPassword(), u = createUser(db, { user, name, role, patient_id, password, must_change: false }); accounts.push([role, user, password, name]); return u.id; };

/* Library: [name, area, sessions, unit price in cents, minutes, before, after] */
const T = {
  drip: [L('Vitamin drip', 'Suero de vitaminas'), 'regenerative', 10, 320000, 60, L('Eat something light and drink two glasses of water.', 'Come algo ligero y toma dos vasos de agua.'), L('Keep drinking water during the day.', 'Sigue tomando agua durante el día.')],
  chamber: [L('Hyperbaric chamber', 'Cámara hiperbárica'), 'biohacking', 12, 180000, 75, L('Wear cotton clothes. No perfume or cream.', 'Usa ropa de algodón. Sin perfume ni crema.'), L('Rest for a few minutes before you leave.', 'Descansa unos minutos antes de salir.')],
  light: [L('Red light therapy', 'Terapia de luz roja'), 'biohacking', 8, 90000, 30, L('Arrive with clean skin.', 'Llega con la piel limpia.'), L('You can go back to your day right away.', 'Puedes seguir con tu día de inmediato.')],
  laser: [L('Facial laser', 'Láser facial'), 'aesthetic', 4, 450000, 50, L('Avoid the sun for 5 days before.', 'Evita el sol 5 días antes.'), L('Use sunscreen every 3 hours for a week.', 'Usa protector solar cada 3 horas durante una semana.')],
  peel: [L('Gentle peel', 'Peeling suave'), 'dermocosmetic', 4, 210000, 40, L('Stop retinol 3 days before.', 'Suspende el retinol 3 días antes.'), L('Do not exfoliate for a week.', 'No exfolies durante una semana.')],
  body: [L('Body contouring', 'Contorno corporal'), 'aesthetic', 8, 260000, 45, L('Drink one liter of water that day.', 'Toma un litro de agua ese día.'), L('Walk for 20 minutes in the evening.', 'Camina 20 minutos por la tarde.')],
  cold: [L('Cold immersion', 'Inmersión en frío'), 'biohacking', 6, 70000, 20, L('Bring a swimsuit and a towel.', 'Trae traje de baño y toalla.'), L('Let your body warm up on its own.', 'Deja que tu cuerpo se caliente solo.')],
  plasma: [L('Plasma for joints', 'Plasma para articulaciones'), 'regenerative', 4, 520000, 45, L('Tell us if you take any medicine.', 'Avísanos si tomas algún medicamento.'), L('Avoid heavy exercise for 48 hours.', 'Evita ejercicio fuerte por 48 horas.')],
};
/* [name, system, study, unit, optimal from, optimal to, lab range, value at start, value now, status, explain, plan] */
const I = {
  d: [L('Vitamin D', 'Vitamina D'), 'nutrients', 'labs', 'ng/mL', 50, 80, '30 - 100', 24, 41, 'improve', L('It supports your bones, mood and defenses.', 'Apoya tus huesos, tu ánimo y tus defensas.'), L('The daily supplement answers this.', 'El suplemento diario atiende esto.')],
  crp: [L('C-reactive protein', 'Proteína C reactiva'), 'inflammation', 'labs', 'mg/L', 0, 1, '0 - 5', 3.8, 1.6, 'improve', L('It shows how much inflammation there is in the body.', 'Muestra cuánta inflamación hay en el cuerpo.'), L('The hyperbaric chamber and your meals answer this.', 'La cámara hiperbárica y tus comidas atienden esto.')],
  glucose: [L('Fasting glucose', 'Glucosa en ayuno'), 'metabolic', 'labs', 'mg/dL', 75, 90, '70 - 100', 104, 92, 'improve', L('It is the sugar in your blood before breakfast.', 'Es el azúcar en tu sangre antes de desayunar.'), L('Your nutrition plan answers this.', 'Tu plan de nutrición atiende esto.')],
  tsh: [L('TSH', 'TSH'), 'thyroid', 'labs', 'uIU/mL', 1, 2, '0.4 - 4.5', 2.9, 1.8, 'optimal', L('It tells how your thyroid is working.', 'Indica cómo trabaja tu tiroides.'), null],
  ldl: [L('LDL cholesterol', 'Colesterol LDL'), 'lipids', 'labs', 'mg/dL', 60, 100, '0 - 130', 156, 138, 'important', L('In excess it can build up in your arteries.', 'En exceso se puede acumular en tus arterias.'), L('Meals and movement answer this.', 'Las comidas y el movimiento atienden esto.')],
  ferritin: [L('Ferritin', 'Ferritina'), 'blood', 'labs', 'ng/mL', 50, 120, '13 - 150', 18, 27, 'priority', L('It is the iron your body keeps in reserve.', 'Es el hierro que tu cuerpo guarda de reserva.'), L('The vitamin drip answers this.', 'El suero de vitaminas atiende esto.')],
  alt: [L('ALT', 'ALT'), 'liver', 'labs', 'U/L', 5, 25, '5 - 40', 31, 22, 'optimal', L('It tells how your liver feels.', 'Indica cómo está tu hígado.'), null],
  cortisol: [L('Morning cortisol', 'Cortisol matutino'), 'hormonal', 'labs', 'ug/dL', 10, 15, '6 - 23', 21, 17.4, 'improve', L('It is the hormone that wakes you up and also rises with stress.', 'Es la hormona que te despierta y también sube con el estrés.'), L('Your night routine answers this.', 'Tu rutina de noche atiende esto.')],
  fat: [L('Body fat', 'Grasa corporal'), 'body', 'body', '%', 21, 28, null, 34.2, 30.6, 'improve', L('Percentage of your weight that is fat.', 'Porcentaje de tu peso que es grasa.'), L('Meals and body contouring answer this.', 'Las comidas y el contorno corporal atienden esto.')],
  muscle: [L('Muscle mass', 'Masa muscular'), 'body', 'body', 'kg', 24, 29, null, 22.1, 23.4, 'improve', L('It protects your joints and your metabolism.', 'Protege tus articulaciones y tu metabolismo.'), null],
  collagen: [L('Skin firmness', 'Firmeza de la piel'), 'skin', 'skin', '/100', 70, 100, null, 52, 63, 'improve', L('Measured with the skin scanner.', 'Medida con el escáner de piel.'), L('Laser and skincare answer this.', 'El láser y el skincare atienden esto.')],
  age: [L('Biological age', 'Edad biológica'), 'age', 'age', L('years', 'años').en, 30, 45, null, 51.4, 48.2, 'improve', L('An estimate of the age of your cells.', 'Una estimación de la edad de tus células.'), L('It is the sum of the whole plan.', 'Es la suma de todo el plan.')],
  gut: [L('Gut diversity', 'Diversidad intestinal'), 'other', 'gut', '/10', 7, 10, null, 4.6, 5.9, 'important', L('A varied gut helps you absorb nutrients better.', 'Un intestino variado te ayuda a absorber mejor los nutrientes.'), L('Your nutrition plan answers this.', 'Tu plan de nutrición atiende esto.')],
  methyl: [L('Methylation balance', 'Balance de metilación'), 'other', 'epigenetic', '%', 60, 80, null, 44, 55, 'improve', L('It shows how some of your genes are being expressed.', 'Muestra cómo se están expresando algunos de tus genes.'), null],
};

const team = {}, dr = 'Dra. Olivia Montealba', guide = 'Sara Puertolindo', withs = ['Iker Vallenube', 'Dra. Olivia Montealba'];
transaction(db, () => {
  for (const [role, user, name] of [['physician', 'demo.physician', dr], ['clinical_assistant', 'demo.assistant', 'Paula Riofresco'], ['insider_guide', 'demo.guide', guide], ['practitioner', 'demo.practitioner', withs[0]], ['nutritionist', 'demo.nutritionist', 'Lia Campoclaro'],
    ['front_desk', 'demo.frontdesk', 'Nadia Solpuente'], ['marketing', 'demo.marketing', 'Gael Marbrisa'], ['admin_finance', 'demo.finance', 'Irene Altoviento'], ['management', 'demo.management', 'Martín Cieloserra']]) team[role] = account(user, name, role);
});
const both = [team.practitioner, team.nutritionist];
function person(name, preferred, state, since, extra = {}) {
  const p = createPatient(db, { name, preferred, state, doctor: dr, guide, email: `${userName(db, name)}@example.com`, phone: '55 0000 0000', birth: '1979-05-14', ...extra }, { at: at(-Math.max(since, 1)), since: addDays(today, -since) });
  account(userName(db, name), name, 'patient', p.id); return p;
}
const adder = p => (kind, data, by = 'physician', { status = 'published', when = 0, ...rest } = {}) => addRecord(db, { patient_id: p.id, kind, data, status, by: team[by] || by, at: at(when), ...rest });
const userOf = p => db.prepare('SELECT id FROM users WHERE patient_id=?').get(p.id).id;
/* A small valid PDF that says it is a demo. */
function pdf(title) {
  const text = `BT /F1 22 Tf 60 720 Td (${title}) Tj 0 -34 Td /F1 13 Tf (INSIDER KEY demo file. Invented data, no clinical value.) Tj ET`;
  const parts = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${text.length}>>stream\n${text}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let out = '%PDF-1.4\n'; const pos = parts.map((x, i) => { const p = out.length; out += `${i + 1} 0 obj${x}endobj\n`; return p; }), start = out.length;
  return Buffer.from(out + `xref\n0 6\n0000000000 65535 f \n${pos.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`, 'latin1');
}
function study(p, name, type, state, when, { file, ...extra } = {}) {
  const f = file && saveFile({ db, filesDir, at: at(when), by: team.clinical_assistant }, p.id, { name: `${name.en}.pdf` }, pdf(name.en));
  return adder(p)('study', { name, type, state, date: addDays(today, when), ...f, ...extra }, 'physician', { when: Math.min(when + 1, 0), status: ['requested', 'waiting', 'received', 'reviewed'].includes(state) ? 'published' : 'draft' });
}
const indicator = (put, key, start, factor = 1) => {
  const [name, system, st, unit, min, max, lab_range, first, now, status, explain, plan_link] = I[key], r = v => Math.round(v * factor * 10) / 10, series = [first, first + (now - first) * 0.45, now].map((v, i) => ({ key: ['D1', 'M3', 'M6'][i], date: addDays(start, [-20, 70, 150][i]), value: r(v) })).filter(x => x.date <= today);
  const value = series.at(-1).value, s = value >= min && value <= max ? 'optimal' : status === 'optimal' ? 'improve' : status;
  put('indicator', { name, system, study: st, unit, optimal_min: min, optimal_max: max, optimal: `${min} - ${max}`, lab_range, value, status: s, date: series.at(-1).date, explain, plan_link, series });
};

/* A patient with something in every section. `take` is [treatment, sessions done]. */
function complete(p, { dtype, elapsed, months, take, marks, factor = 1, planState = 'active', level }) {
  const put = adder(p), start = addDays(today, -elapsed), end = addDays(start, months * 30), me = userOf(p), cut = Math.round((months * 30) / 3);
  put('diagnosis', { key: 'D1', type: dtype, date: addDays(start, -20), conclusion: L('Your body responds well. There is mild inflammation and low reserves that can improve in the coming months.', 'Tu cuerpo responde bien. Hay inflamación leve y reservas bajas que pueden mejorar en los próximos meses.'), note: L('Reviewed together during the consultation.', 'Revisado juntos en la consulta.') }, 'physician', { when: -elapsed });
  for (const [title, text, attends, color, indicators] of [
    [L('Mild inflammation', 'Inflamación leve'), L('Your body has been working harder than it should.', 'Tu cuerpo ha trabajado más de lo debido.'), L('Hyperbaric chamber and nutrition', 'Cámara hiperbárica y nutrición'), 'improve', ['C-reactive protein']],
    [L('Low iron reserves', 'Reservas de hierro bajas'), L('It may explain why you get tired in the afternoon.', 'Puede explicar por qué te cansas en la tarde.'), L('Vitamin drip', 'Suero de vitaminas'), 'priority', ['Ferritin']],
    [L('Gut with little variety', 'Intestino con poca variedad'), L('You absorb less than you eat.', 'Absorbes menos de lo que comes.'), L('Nutrition plan', 'Plan de nutrición'), 'important', ['Gut diversity']],
  ]) put('finding', { title, text, attends, color, indicators, diagnosis: 'D1' }, 'physician', { when: -elapsed });
  put('goal', { text: L('Wake up with energy', 'Despertar con energía'), target: L('5 good mornings a week', '5 buenas mañanas a la semana'), remeasure: L('Month 3', 'Mes 3') }, 'physician', { when: -elapsed });
  put('goal', { text: L('Lower inflammation', 'Bajar la inflamación'), target: L('C-reactive protein below 1', 'Proteína C reactiva menor a 1'), remeasure: L('Month 6', 'Mes 6') }, 'physician', { when: -elapsed });
  for (const k of marks) indicator(put, k, start, factor);
  study(p, L('Full laboratory', 'Laboratorio completo'), 'labs', 'reviewed', -elapsed - 18, { file: true, source_label: 'Demo lab', link: 'https://example.com/demo/labs' });
  study(p, L('InBody', 'InBody'), 'inbody', 'reviewed', -elapsed - 19);
  study(p, L('Epigenetic test', 'Prueba epigenética'), 'epigenetic', 'received', -9, { file: true, review_flag: 'Demo: confirm the date with the lab' });
  study(p, L('Gut test', 'Prueba de intestino'), 'gut', 'waiting', -22);
  put('history', { sections: [{ title: L('Family', 'Familia'), text: L('Invented history: a grandmother with high blood pressure.', 'Historia inventada: una abuela con presión alta.') }, { title: L('Sleep', 'Sueño'), text: L('Sleeps 6 hours and wakes up once.', 'Duerme 6 horas y despierta una vez.') }, { title: L('Movement', 'Movimiento'), text: L('Walks three times a week.', 'Camina tres veces por semana.') }] }, 'clinical_assistant', { status: 'draft', when: -elapsed });

  const amount = take.reduce((n, [k]) => n + T[k][2] * T[k][3], 0);
  put('plan', { key: 'Plan 1', name: L('Restore and strengthen', 'Restaurar y fortalecer'), state: planState, start, end, months, amount_cents: amount, source_link: 'https://example.com/demo/plan', objectives: [L('Lower inflammation', 'Bajar la inflamación'), L('Recover energy and sleep', 'Recuperar energía y sueño'), L('Care for skin and muscle', 'Cuidar piel y músculo')],
    phases: [[L('Restore', 'Restaurar'), L('Calm inflammation and fill reserves.', 'Calmar la inflamación y llenar reservas.')], [L('Strengthen', 'Fortalecer'), L('Build muscle and steady energy.', 'Ganar músculo y energía estable.')], [L('Maintain', 'Mantener'), L('Keep the results with simple habits.', 'Conservar los resultados con hábitos simples.')]].map(([name, focus], i) => ({ name, focus, start: addDays(start, cut * i), end: i === 2 ? end : addDays(start, cut * (i + 1) - 1) })) }, 'physician', { when: -elapsed });
  const treatments = take.map(([k, done]) => { const [name, area, sessions, unit_cents, , before, after] = T[k]; return { k, done, r: put('treatment', { name, area, plan: 'Plan 1', sessions, done, unit_cents, before, after, with: withs[0] }, 'physician', { when: -elapsed }) }; });
  const made = treatments.flatMap(t => Array.from({ length: t.done }, (_, i) => ({ t, i }))).sort((a, b) => a.i / a.t.done - b.i / b.t.done);
  made.forEach(({ t }, n) => {
    const back = Math.max(3, Math.round(elapsed - 4 - ((elapsed - 8) * n) / Math.max(1, made.length - 1))), date = day(-back), [treatment, , , , minutes] = T[t.k];
    put('session', { treatment_id: t.r.id, treatment, date, by: withs[0], notes: L('Went well, no discomfort.', 'Todo bien, sin molestias.') }, 'practitioner', { when: -back, count: false });
    if (back < 45) put('appointment', { treatment, date, time: '11:00', minutes, with: withs[0], state: 'done' }, 'insider_guide', { when: -back - 7 });
  });
  const ahead = take.map(([k]) => k);
  [[0, '12:30', 'confirmed'], [1, '10:00', 'to_confirm'], [4, '16:00', 'to_confirm'], [9, '11:30', 'confirmed'], [16, '09:30', 'to_confirm'], [25, '13:00', 'to_confirm']].forEach(([n, time, state], i) => {
    const [treatment, , , , minutes, prep] = T[ahead[i % ahead.length]]; put('appointment', { treatment, date: day(n), time, minutes, with: withs[i % 2], prep, state }, 'insider_guide', { when: -6 });
  });

  for (const [name, type, dose, time, days, why] of [
    [L('Vitamin D3', 'Vitamina D3'), 'supplement', L('1 capsule with food', '1 cápsula con comida'), 'morning', [], L('To raise your vitamin D.', 'Para subir tu vitamina D.')],
    [L('Omega 3', 'Omega 3'), 'supplement', L('2 capsules', '2 cápsulas'), 'noon', [], L('It helps lower inflammation.', 'Ayuda a bajar la inflamación.')],
    [L('Sunscreen', 'Protector solar'), 'skincare', L('Two fingers on face and neck', 'Dos dedos en cara y cuello'), 'morning', [], L('It protects the results of your skin.', 'Protege los resultados de tu piel.')],
    [L('Night cream', 'Crema de noche'), 'skincare', L('A thin layer', 'Una capa delgada'), 'night', ['mon', 'wed', 'fri'], L('It supports skin firmness.', 'Apoya la firmeza de la piel.')],
    [L('20 minute walk', 'Caminata de 20 minutos'), 'habit', L('At an easy pace', 'A paso tranquilo'), 'evening', ['mon', 'tue', 'wed', 'thu', 'fri'], L('Steady movement helps your glucose.', 'El movimiento constante ayuda a tu glucosa.')],
    [L('Magnesium', 'Magnesio'), 'supplement', L('1 capsule before bed', '1 cápsula antes de dormir'), 'night', [], L('It helps you rest.', 'Te ayuda a descansar.')],
  ]) { const r = put('supplement', { name, type, dose, time, days, why, start }, 'physician', { when: -elapsed }); for (const n of [-3, -2, -1, 0]) if (!days.length && (n || time === 'morning')) put('log', { date: addDays(today, n), item: r.id, done: true }, me, { when: n }); }
  put('nutrition', { goal: L('Steady energy with real food', 'Energía estable con comida real'), meals: [['08:00', L('Breakfast', 'Desayuno'), L('Two eggs with spinach, avocado and papaya.', 'Dos huevos con espinaca, aguacate y papaya.')], ['11:30', L('Snack', 'Colación'), L('Natural yogurt with walnuts.', 'Yogur natural con nueces.')], ['14:30', L('Lunch', 'Comida'), L('Grilled fish, rice and a large salad.', 'Pescado a la plancha, arroz y ensalada grande.')], ['20:00', L('Dinner', 'Cena'), L('Vegetable soup with chicken.', 'Sopa de verduras con pollo.')]].map(([time, name, text]) => ({ time, name, text })),
    avoid: [L('Alcohol', 'Alcohol'), L('Sugary drinks', 'Bebidas azucaradas'), L('Fried food', 'Comida frita')], avoid_until: addDays(today, 21), prefer: [L('Leafy greens', 'Hojas verdes'), L('Blue fish', 'Pescado azul'), L('Berries', 'Frutos rojos')], hydration: L('2 liters of water a day', '2 litros de agua al día'), notes: L('Eat dinner two hours before bed.', 'Cena dos horas antes de dormir.'), next_visit: day(12) }, 'nutritionist', { when: -20 });
  put('peptide', { name: L('Peptide Aurora (demo)', 'Péptido Aurora (demo)'), presentation: 'syringe', scheme: L('Two per week, as your physician explained', 'Dos por semana, como te explicó tu médico'), start: addDays(start, 10), end, indicated: 24, applied: 11, delivered: 12, next_delivery: day(5), how_to: L('Keep it in the refrigerator. Bring your questions to the clinic.', 'Guárdalo en el refrigerador. Trae tus dudas a la clínica.') }, 'physician', { when: -elapsed + 10 });
  put('peptide', { name: L('Peptide Brisa (demo)', 'Péptido Brisa (demo)'), presentation: 'vial', scheme: L('Once a week', 'Una vez por semana'), start: addDays(start, 30), end, indicated: 12, applied: 4, delivered: 4, next_delivery: day(13), how_to: L('It is applied only at the clinic.', 'Se aplica solo en la clínica.') }, 'physician', { when: -elapsed + 30 });
  const part = Math.round(amount / 4);
  for (let n = 1; n <= 4; n++) { const due = addDays(start, (n - 1) * 45), paid = due < addDays(today, -5); put('payment', { n, amount_cents: n === 4 ? amount - part * 3 : part, due, ...(paid ? { state: 'paid', paid_on: due, method: L('Transfer', 'Transferencia') } : { state: due <= addDays(today, 7) ? 'due' : 'scheduled' }) }, 'insider_guide', { when: -elapsed }); }
  put('message', { from: 'team', text: L('Welcome to your Longevity Journey. Write to me here whenever you need.', 'Te damos la bienvenida a tu Longevity Journey. Escríbeme aquí cuando lo necesites.') }, 'insider_guide', { when: -elapsed });
  put('message', { from: 'patient', text: 'Can I exercise the same day as the chamber? / ¿Puedo hacer ejercicio el mismo día de la cámara?', medical: true }, me, { when: -1 });
  put('reaction', { text: 'Slight redness for one hour. / Un poco de rojez por una hora.', peptide: 'Peptide Aurora (demo)' }, me, { when: -2 });
  put('checkin', { week: 'demo 1', text: L('Sleeping better, more energy in the morning.', 'Duerme mejor, con más energía en la mañana.'), mood: L('Good', 'Bien') }, 'insider_guide', { status: 'draft', when: -5 });
  put('note', { text: L('Prefers visits in the morning. Invented note.', 'Prefiere citas en la mañana. Nota inventada.') }, 'insider_guide', { status: 'draft', when: -10 });
  put('reward', { level, milestone: L('First 10 sessions', 'Primeras 10 sesiones'), benefit: L('One red light session', 'Una sesión de luz roja'), delivered: true, coupon: 'DEMO-10', expires: addDays(today, 60) }, 'insider_guide', { when: -15 });
  put('reward', { level, milestone: L('Half of the plan', 'Mitad del plan'), benefit: L('Facial at the clinic', 'Facial en la clínica'), delivered: false, expires: addDays(today, 120) }, 'insider_guide', { when: -3 });
  put('goal', { text: L('Draft: walk 8,000 steps', 'Borrador: caminar 8,000 pasos') }, 'clinical_assistant', { status: 'draft' });
}

transaction(db, () => {
  complete(person('Renata Solmarina', 'Renata', 'active', 78, { assigned: both, tags: ['demo'], review_flags: [L('Demo: two dates do not match', 'Demo: dos fechas no coinciden')] }),
    { dtype: 'origin', elapsed: 78, months: 6, take: [['drip', 5], ['chamber', 6], ['light', 4], ['laser', 1], ['plasma', 0]], marks: Object.keys(I), level: 'Revitalize' }); // 16 of 38 sessions
  complete(person('Bruno Valdelirio', 'Bruno', 'active', 40, { assigned: [team.practitioner], birth: '1971-11-02' }),
    { dtype: 'super_human', elapsed: 40, months: 8, take: [['cold', 2], ['chamber', 3], ['drip', 2], ['body', 1]], marks: ['d', 'crp', 'glucose', 'ldl', 'fat', 'muscle', 'age', 'cortisol', 'gut'], factor: 1.06, level: 'Balance' });
  complete(person('Ofelia Montenube', 'Ofe', 'closing', 6, { assigned: [team.nutritionist], birth: '1966-03-27' }),
    { dtype: 'origin_gastro', elapsed: 175, months: 6, take: [['drip', 9], ['peel', 4], ['light', 8], ['body', 6]], marks: ['d', 'crp', 'gut', 'ferritin', 'collagen', 'tsh', 'alt', 'methyl', 'age'], factor: 0.95, planState: 'closing', level: 'Prosperity' });

  /* Plan ready, waiting for the answer. */
  for (const [name, short, state, since] of [['Tadeo Rioclaro', 'Tadeo', 'deciding', 6], ['Jimena Albaverde', 'Jime', 'plan_presented', 1]]) {
    const p = person(name, short, state, since, { assigned: [team.practitioner] }), put = adder(p), start = day(10);
    put('diagnosis', { key: 'D1', type: 'basic', date: addDays(today, -15), conclusion: L('Good starting point, with low vitamin D and little rest.', 'Buen punto de partida, con vitamina D baja y poco descanso.') });
    put('finding', { title: L('Little rest', 'Poco descanso'), text: L('Your cortisol is high in the morning.', 'Tu cortisol está alto en la mañana.'), attends: L('Night routine', 'Rutina de noche'), color: 'improve', diagnosis: 'D1' });
    put('goal', { text: L('Sleep 7 hours', 'Dormir 7 horas'), target: L('Five nights a week', 'Cinco noches por semana') });
    for (const k of ['d', 'cortisol', 'glucose']) indicator(put, k, today, 1);
    study(p, L('Full laboratory', 'Laboratorio completo'), 'labs', 'reviewed', -14, { file: true });
    put('plan', { key: 'Plan 1', name: L('First steps', 'Primeros pasos'), state: 'proposed', start, end: addDays(start, 90), months: 3, amount_cents: 7400000, objectives: [L('Rest better', 'Descansar mejor'), L('Raise vitamin D', 'Subir la vitamina D')], phases: [{ name: L('Restore', 'Restaurar'), start, end: addDays(start, 90), focus: L('Sleep and reserves.', 'Sueño y reservas.') }] });
    for (const k of ['drip', 'light']) { const [n, area, sessions, unit_cents, , before, after] = T[k]; put('treatment', { name: n, area, plan: 'Plan 1', sessions, done: 0, unit_cents, before, after }); }
    put('appointment', { treatment: L('Plan consultation', 'Consulta del plan'), date: day(3), time: '17:00', minutes: 45, with: dr, state: state === 'deciding' ? 'change_requested' : 'to_confirm', ...(state === 'deciding' ? { change_note: 'Thursday is better for me. / Me queda mejor el jueves.' } : {}) }, 'insider_guide');
    put('message', { from: 'team', text: L('Your plan is ready. Look at it calmly and tell us your questions.', 'Tu plan está listo. Míralo con calma y cuéntanos tus dudas.') }, 'insider_guide', { when: -1 });
  }
  { /* The plan should already be presented. */
    const p = person('Ciro Lunamarga', 'Ciro', 'plan_in_progress', 9), put = adder(p);
    put('diagnosis', { key: 'D1', type: 'origin', date: addDays(today, -10), conclusion: L('Draft of the conclusion.', 'Borrador de la conclusión.') }, 'clinical_assistant', { status: 'draft' });
    study(p, L('Full laboratory', 'Laboratorio completo'), 'labs', 'received', -10, { file: true }); study(p, L('InBody', 'InBody'), 'inbody', 'received', -11);
    put('plan', { key: 'Plan 1', name: L('Plan being built', 'Plan en preparación'), state: 'proposed' }, 'physician', { status: 'draft' });
    put('appointment', { treatment: L('Plan presentation', 'Presentación del plan'), date: day(2), time: '12:00', minutes: 60, with: dr, state: 'to_confirm' }, 'insider_guide');
  }
  { /* One study is very late. */
    const p = person('Greta Piedraluz', 'Greta', 'in_studies', 34), put = adder(p);
    study(p, L('Epigenetic test', 'Prueba epigenética'), 'epigenetic', 'waiting', -32); study(p, L('Full laboratory', 'Laboratorio completo'), 'labs', 'received', -20, { file: true }); study(p, L('Skin scan', 'Escaneo de piel'), 'skin', 'requested', -5);
    put('appointment', { treatment: L('Follow-up call', 'Llamada de seguimiento'), date: day(6), time: '10:30', minutes: 20, with: guide, state: 'to_confirm' }, 'insider_guide');
    put('payment', { n: 1, amount_cents: 1850000, due: addDays(today, -4), state: 'overdue' }, 'insider_guide');
  }
  { const p = person('Elias Brisalta', 'Eli', 'in_diagnosis', 5, { paused: true, paused_reason: L('Traveling until next month (demo)', 'De viaje hasta el próximo mes (demo)') }), put = adder(p);
    put('appointment', { treatment: L('First consultation', 'Primera consulta'), date: day(20), time: '09:00', minutes: 90, with: dr, prep: L('Come fasting and bring your previous studies.', 'Ven en ayunas y trae tus estudios anteriores.'), state: 'confirmed' }, 'insider_guide'); }
  adder(person('Noelia Vientosuave', 'Noe', 'candidate', 2, { state_note: L('Asked for information (demo).', 'Pidió información (demo).') }))('note', { text: L('Call on Monday. Invented note.', 'Llamar el lunes. Nota inventada.') }, 'insider_guide', { status: 'draft' });
  { const p = person('Fabian Cieloancho', 'Fabian', 'member', 60), put = adder(p);
    put('plan', { key: 'Plan 1', name: L('Restore and strengthen', 'Restaurar y fortalecer'), state: 'finished', start: addDays(today, -240), end: addDays(today, -60), months: 6 }); put('treatment', { name: T.drip[0], area: 'regenerative', plan: 'Plan 1', sessions: 10, done: 10 });
    put('reward', { level: 'Vitality', milestone: L('Plan completed', 'Plan terminado'), benefit: L('Yearly check-up', 'Revisión anual'), delivered: true }, 'insider_guide'); }
  audit(db, 'demo_created');
});
db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); db.close();

const text = ['INSIDER KEY demo accounts. Invented people. Recreated with every "npm run demo".', '', ...accounts.map(([role, user, password, name]) => [role.padEnd(20), user.padEnd(24), password.padEnd(18), name].join('')), ''].join('\n');
writeFileSync(opt.accounts, text, { mode: 0o600 }); chmodSync(opt.accounts, 0o600);
console.log('Accounts: ' + opt.accounts);
