/* One schema for every record kind: forms, read views and conflict lists are generated from it.
   Field: [name, type, [en, es], options]. Types: text, long, loc, loclong, date, time, int, num, money, select, bool, url, tags, loclist, days, ref, list. */
import { t } from '../core.js';

export const OPT = {
  dtype: { basic: ['Basic', 'Básico'], origin: ['Origin', 'Origin'], origin_gastro: ['Origin Gastro', 'Origin Gastro'], super_human: ['Super Human', 'Super Human'] },
  color: { improve: ['To improve', 'Por mejorar'], important: ['Important', 'Importante'], priority: ['Priority', 'Prioritario'] },
  status: { optimal: ['Optimal', 'Óptimo'], improve: ['To improve', 'Por mejorar'], important: ['Important', 'Importante'], priority: ['Priority', 'Prioritario'] },
  stype: { inbody: ['InBody', 'InBody'], gut: ['Gut', 'Intestino'], epigenetic: ['Epigenetic', 'Epigenético'], epigenetic_report: ['Epigenetic report', 'Reporte epigenético'], biological_age: ['Biological age', 'Edad biológica'], labs: ['Labs', 'Laboratorio'], skin: ['Skin', 'Piel'], history: ['Medical history', 'Historia clínica'], plan: ['Plan', 'Plan'], sleep: ['Sleep', 'Sueño'], other: ['Other', 'Otro'] },
  sstate: { requested: ['Requested', 'Solicitado'], waiting: ['Waiting for results', 'En espera de resultados'], received: ['Received', 'Recibido'], reviewed: ['Reviewed', 'Revisado'] },
  system: { hormonal: ['Hormonal', 'Hormonal'], thyroid: ['Thyroid', 'Tiroides'], metabolic: ['Metabolic', 'Metabólico'], inflammation: ['Inflammation', 'Inflamación'], nutrients: ['Nutrients', 'Nutrientes'], liver: ['Liver', 'Hígado'], lipids: ['Lipids', 'Lípidos'], blood: ['Blood', 'Sangre'], body: ['Body', 'Cuerpo'], skin: ['Skin', 'Piel'], age: ['Age', 'Edad'], other: ['Other', 'Otro'] },
  istudy: { labs: ['Labs', 'Laboratorio'], gut: ['Gut', 'Intestino'], body: ['Body', 'Cuerpo'], skin: ['Skin', 'Piel'], epigenetic: ['Epigenetic', 'Epigenético'], age: ['Biological age', 'Edad biológica'] },
  pstate: { proposed: ['Proposed', 'Propuesto'], active: ['Active', 'Activo'], paused: ['Paused', 'En pausa'], closing: ['Closing', 'En cierre'], finished: ['Finished', 'Terminado'], cancelled: ['Cancelled', 'Cancelado'] },
  area: { regenerative: ['Regenerative & functional', 'Regenerativa y funcional'], aesthetic: ['Aesthetic', 'Estética'], dermocosmetic: ['Dermocosmetic', 'Dermocosmética'], biohacking: ['Biohacking', 'Biohacking'], other: ['Other', 'Otro'] },
  suptype: { supplement: ['Supplement', 'Suplemento'], skincare: ['Skincare', 'Cuidado de la piel'], habit: ['Habit', 'Hábito'] },
  time: { morning: ['Morning', 'Mañana'], noon: ['Noon', 'Mediodía'], evening: ['Evening', 'Tarde'], night: ['Night', 'Noche'] },
  days: { mon: ['Mon', 'Lun'], tue: ['Tue', 'Mar'], wed: ['Wed', 'Mié'], thu: ['Thu', 'Jue'], fri: ['Fri', 'Vie'], sat: ['Sat', 'Sáb'], sun: ['Sun', 'Dom'] },
  presentation: { syringe: ['Syringe', 'Jeringa'], vial: ['Vial', 'Vial'] },
  astate: { to_confirm: ['To confirm', 'Por confirmar'], confirmed: ['Confirmed', 'Confirmada'], change_requested: ['Change requested', 'Pidió cambio'], done: ['Done', 'Realizada'], cancelled: ['Cancelled', 'Cancelada'] },
  paystate: { scheduled: ['Scheduled', 'Programado'], due: ['Due', 'Por pagar'], overdue: ['Overdue', 'Vencido'], paid: ['Paid', 'Pagado'] },
  from: { team: ['Team', 'Equipo'], patient: ['Patient', 'Paciente'] },
  level: { Balance: ['Balance', 'Balance'], Revitalize: ['Revitalize', 'Revitalize'], Prosperity: ['Prosperity', 'Prosperity'], Vitality: ['Vitality', 'Vitality'] },
  patstate: { candidate: ['Candidate', 'Candidato'], in_diagnosis: ['In diagnosis', 'En diagnóstico'], in_studies: ['In studies', 'En estudios'], plan_in_progress: ['Plan in progress', 'Plan en preparación'], plan_presented: ['Plan presented', 'Plan presentado'], deciding: ['Deciding', 'Decidiendo'], active: ['Active', 'Activo'], closing: ['Closing', 'En cierre'], renewing: ['Renewing', 'Renovando'], member: ['Member', 'Miembro'] },
  role: { physician: ['Physician', 'Médico'], clinical_assistant: ['Clinical Assistant', 'Asistente clínica'], insider_guide: ['Insider Guide', 'Insider Guide'], practitioner: ['Practitioner', 'Terapeuta'], nutritionist: ['Nutritionist', 'Nutrióloga'], front_desk: ['Front desk', 'Recepción'], marketing: ['Marketing', 'Marketing'], admin_finance: ['Administration & finance', 'Administración y finanzas'], management: ['Management', 'Dirección'], patient: ['Patient', 'Paciente'] },
};
export const opt = (set, v) => (OPT[set]?.[v] ? t(...OPT[set][v]) : v || '');

const R = { req: true };
export const KINDS = {
  diagnosis: { one: ['Diagnosis', 'Diagnóstico'], many: ['Diagnosis', 'Diagnóstico'], title: 'key', fields: [
    ['key', 'text', ['Key', 'Clave'], { ...R, hint: ['For example D1', 'Por ejemplo D1'] }], ['type', 'select', ['Type', 'Tipo'], { ...R, set: 'dtype' }], ['date', 'date', ['Date', 'Fecha']],
    ['conclusion', 'loclong', ['Conclusion', 'Conclusión']], ['note', 'loclong', ['Note (team only)', 'Nota (solo equipo)']]] },
  finding: { one: ['Finding', 'Hallazgo'], many: ['Findings', 'Hallazgos'], title: 'title', fields: [
    ['title', 'loc', ['Title', 'Título'], R], ['color', 'select', ['Level', 'Nivel'], { set: 'color' }], ['diagnosis', 'text', ['Diagnosis key', 'Clave del diagnóstico']],
    ['text', 'loclong', ['What it means', 'Qué significa']], ['attends', 'loclong', ['What part of the plan answers it', 'Qué parte del plan lo atiende']], ['indicators', 'tags', ['Related indicators', 'Indicadores relacionados']]] },
  goal: { one: ['Goal', 'Objetivo'], many: ['Goals', 'Objetivos'], title: 'text', fields: [
    ['text', 'loc', ['Goal', 'Objetivo'], R], ['target', 'loc', ['Target', 'Meta']], ['remeasure', 'loc', ['When it is measured again', 'Cuándo se vuelve a medir']]] },
  study: { one: ['Study', 'Estudio'], many: ['Studies', 'Estudios'], title: 'name', fields: [
    ['name', 'loc', ['Name', 'Nombre'], R], ['type', 'select', ['Type', 'Tipo'], { ...R, set: 'stype' }], ['state', 'select', ['State', 'Estado'], { set: 'sstate' }], ['date', 'date', ['Date', 'Fecha']],
    ['link', 'url', ['Link to the original (team only)', 'Enlace al original (solo equipo)']], ['source_label', 'text', ['Source', 'Origen']], ['review_flag', 'long', ['Needs review because (team only)', 'Requiere revisión porque (solo equipo)']]] },
  indicator: { one: ['Indicator', 'Indicador'], many: ['Indicators', 'Indicadores'], title: 'name', fields: [
    ['name', 'loc', ['Name', 'Nombre'], R], ['value', 'numtext', ['Value', 'Valor']], ['unit', 'text', ['Unit', 'Unidad']], ['status', 'select', ['Status', 'Estado'], { set: 'status', none: ['Pending review', 'Por revisar'] }],
    ['system', 'select', ['System', 'Sistema'], { set: 'system' }], ['study', 'select', ['Study', 'Estudio'], { set: 'istudy' }], ['date', 'date', ['Date', 'Fecha']],
    ['lab_range', 'text', ['Laboratory range', 'Rango del laboratorio']], ['optimal', 'text', ['Optimal range', 'Rango óptimo']], ['optimal_min', 'num', ['Optimal from', 'Óptimo desde']], ['optimal_max', 'num', ['Optimal to', 'Óptimo hasta']],
    ['explain', 'loclong', ['Explanation', 'Explicación']], ['plan_link', 'loclong', ['How the plan helps', 'Cómo ayuda el plan']],
    ['series', 'list', ['Earlier values', 'Valores anteriores'], { item: ['value', 'valor'], fields: [['key', 'text', ['Label', 'Etiqueta']], ['date', 'date', ['Date', 'Fecha']], ['value', 'numtext', ['Value', 'Valor']]] }]] },
  plan: { one: ['Plan', 'Plan'], many: ['Plan', 'Plan'], title: 'key', fields: [
    ['key', 'text', ['Key', 'Clave'], { ...R, hint: ['For example Plan 1', 'Por ejemplo Plan 1'] }], ['name', 'loc', ['Name', 'Nombre']], ['state', 'select', ['State', 'Estado'], { set: 'pstate' }], ['months', 'int', ['Months', 'Meses']],
    ['start', 'date', ['Start', 'Inicio']], ['end', 'date', ['End', 'Fin']], ['amount_cents', 'money', ['Amount (MXN)', 'Monto (MXN)']],
    ['objectives', 'loclist', ['Objectives', 'Objetivos'], { item: ['objective', 'objetivo'] }],
    ['phases', 'list', ['Phases', 'Fases'], { item: ['phase', 'fase'], fields: [['name', 'loc', ['Name', 'Nombre']], ['start', 'date', ['Start', 'Inicio']], ['end', 'date', ['End', 'Fin']], ['focus', 'loclong', ['Focus', 'Enfoque']]] }],
    ['ends_label', 'text', ['End as written in the clinic sheet', 'Término como está en la hoja de la clínica']], ['progress_reported', 'numtext', ['Progress reported by the clinic', 'Avance reportado por la clínica']], ['source_link', 'url', ['Link to the source (team only)', 'Enlace a la fuente (solo equipo)']]] },
  treatment: { one: ['Treatment', 'Tratamiento'], many: ['Treatments', 'Tratamientos'], title: 'name', fields: [
    ['name', 'loc', ['Name', 'Nombre'], R], ['area', 'select', ['Area', 'Área'], { ...R, set: 'area' }], ['plan', 'text', ['Plan key', 'Clave del plan']], ['month', 'numtext', ['Month', 'Mes']],
    ['sessions', 'int', ['Sessions', 'Sesiones']], ['done', 'int', ['Sessions done', 'Sesiones realizadas']], ['unit_cents', 'money', ['Price per session (MXN)', 'Precio por sesión (MXN)']], ['with', 'text', ['With', 'Con']],
    ['before', 'loclong', ['Before the visit', 'Antes de la visita']], ['after', 'loclong', ['After the visit', 'Después de la visita']], ['notes', 'loclong', ['Notes (team only)', 'Notas (solo equipo)']]] },
  supplement: { one: ['Supplement or habit', 'Suplemento o hábito'], many: ['Supplements, skincare and habits', 'Suplementos, piel y hábitos'], title: 'name', fields: [
    ['name', 'loc', ['Name', 'Nombre'], R], ['type', 'select', ['Type', 'Tipo'], { set: 'suptype' }], ['dose', 'loc', ['Dose', 'Dosis']], ['time', 'select', ['Time of day', 'Momento del día'], { set: 'time' }],
    ['days', 'days', ['Days', 'Días']], ['why', 'loclong', ['Why', 'Para qué']], ['start', 'date', ['Start', 'Inicio']], ['end', 'date', ['End', 'Fin']]] },
  peptide: { one: ['Peptide', 'Péptido'], many: ['Peptides', 'Péptidos'], title: 'name', fields: [
    ['name', 'loc', ['Name', 'Nombre'], R], ['presentation', 'select', ['Presentation', 'Presentación'], { set: 'presentation' }], ['scheme', 'loc', ['Scheme', 'Esquema']], ['start', 'date', ['Start', 'Inicio']], ['end', 'date', ['End', 'Fin']],
    ['indicated', 'numtext', ['Indicated', 'Indicadas']], ['applied', 'numtext', ['Applied', 'Aplicadas']], ['delivered', 'numtext', ['Delivered', 'Entregadas']], ['next_delivery', 'date', ['Next delivery', 'Próxima entrega']], ['how_to', 'loclong', ['How to use it', 'Cómo se usa']]] },
  nutrition: { one: ['Nutrition plan', 'Plan de nutrición'], many: ['Nutrition', 'Nutrición'], title: 'goal', fields: [
    ['goal', 'loc', ['Goal', 'Objetivo']], ['meals', 'list', ['Meals', 'Comidas'], { item: ['meal', 'comida'], fields: [['time', 'time', ['Time', 'Hora']], ['name', 'loc', ['Name', 'Nombre']], ['text', 'loclong', ['What to eat', 'Qué comer']]] }],
    ['avoid', 'loclist', ['Avoid', 'Evitar'], { item: ['food', 'alimento'] }], ['avoid_until', 'date', ['Avoid until', 'Evitar hasta']], ['prefer', 'loclist', ['Prefer', 'Preferir'], { item: ['food', 'alimento'] }],
    ['hydration', 'loc', ['Hydration', 'Hidratación']], ['notes', 'loclong', ['Notes', 'Notas']], ['next_visit', 'date', ['Next nutrition visit', 'Próxima cita de nutrición']]] },
  appointment: { one: ['Visit', 'Cita'], many: ['Visits', 'Citas'], title: 'treatment', fields: [
    ['treatment', 'loc', ['Treatment', 'Tratamiento'], { ...R, suggest: 'treatment' }], ['date', 'date', ['Date', 'Fecha'], R], ['time', 'time', ['Time', 'Hora']], ['minutes', 'int', ['Minutes', 'Minutos']], ['with', 'text', ['With', 'Con']], ['state', 'select', ['State', 'Estado'], { set: 'astate' }],
    ['prep', 'loclong', ['How to prepare', 'Cómo prepararse']], ['change_note', 'long', ['Change note', 'Nota del cambio']]] },
  session: { one: ['Session', 'Sesión'], many: ['Sessions', 'Sesiones'], title: 'treatment', fields: [
    ['treatment_id', 'ref', ['Treatment in the plan', 'Tratamiento del plan'], { kind: 'treatment', copy: 'treatment' }], ['treatment', 'loc', ['Treatment name', 'Nombre del tratamiento']], ['date', 'date', ['Date', 'Fecha'], R], ['by', 'text', ['Done by', 'Realizó']], ['notes', 'loclong', ['Notes (team only)', 'Notas (solo equipo)']]] },
  payment: { one: ['Payment', 'Pago'], many: ['Payments', 'Pagos'], title: 'n', fields: [
    ['n', 'int', ['Number', 'Número']], ['amount_cents', 'money', ['Amount (MXN)', 'Monto (MXN)']], ['due', 'date', ['Due', 'Vence']], ['paid_on', 'date', ['Paid on', 'Pagado el']], ['state', 'select', ['State', 'Estado'], { set: 'paystate' }], ['method', 'text', ['Method', 'Forma de pago']]] },
  message: { one: ['Message', 'Mensaje'], many: ['Messages', 'Mensajes'], title: 'text', fields: [['from', 'select', ['From', 'De'], { set: 'from', ro: true }], ['text', 'loclong', ['Message', 'Mensaje'], R], ['medical', 'bool', ['Medical question', 'Pregunta médica']]] },
  checkin: { one: ['Check-in', 'Seguimiento'], many: ['Check-ins', 'Seguimientos'], title: 'text', internal: true, fields: [['week', 'numtext', ['Week', 'Semana']], ['mood', 'numtext', ['Mood', 'Ánimo']], ['text', 'long', ['What the patient said', 'Qué dijo el paciente'], R]] },
  note: { one: ['Internal note', 'Nota interna'], many: ['Internal notes', 'Notas internas'], title: 'text', internal: true, fields: [['text', 'long', ['Note', 'Nota'], R]] },
  history: { one: ['Medical history', 'Historia clínica'], many: ['Functional medical history', 'Historia clínica funcional'], title: null, internal: true, fields: [
    ['sections', 'list', ['Sections', 'Secciones'], { item: ['section', 'sección'], fields: [['title', 'loc', ['Title', 'Título']], ['text', 'loclong', ['Text', 'Texto']]] }]] },
  reward: { one: ['Reward', 'Recompensa'], many: ['Longevity Rewards', 'Longevity Rewards'], title: 'level', fields: [
    ['level', 'select', ['Level', 'Nivel'], { set: 'level' }], ['milestone', 'loc', ['Milestone', 'Logro']], ['benefit', 'loc', ['Benefit', 'Beneficio']], ['delivered', 'bool', ['Delivered', 'Entregado']], ['coupon', 'text', ['Coupon', 'Cupón']], ['expires', 'date', ['Expires', 'Vence']]] },
  log: { one: ['Routine mark', 'Marca de rutina'], many: ['Routine marks', 'Marcas de rutina'], title: 'item', patient: true, fields: [['date', 'date', ['Date', 'Fecha']], ['item', 'text', ['Item', 'Elemento']], ['done', 'bool', ['Done', 'Hecho']]] },
  reaction: { one: ['Reaction', 'Reacción'], many: ['Reactions reported', 'Reacciones reportadas'], title: 'text', patient: true, fields: [['peptide', 'text', ['Peptide', 'Péptido']], ['text', 'long', ['What happened', 'Qué pasó']]] },
};
export const PATIENT_FIELDS = [
  ['name', 'text', ['Full name', 'Nombre completo'], R], ['preferred', 'text', ['Preferred name', 'Cómo le gusta que le digan']], ['state', 'select', ['State', 'Estado'], { set: 'patstate', req: true }], ['birth', 'date', ['Date of birth', 'Fecha de nacimiento']],
  ['doctor', 'text', ['Physician', 'Médico']], ['guide', 'text', ['Insider Guide', 'Insider Guide']], ['email', 'email', ['Email', 'Correo']], ['phone', 'tel', ['Phone', 'Teléfono']],
  ['tags', 'tags', ['Tags', 'Etiquetas']], ['state_note', 'long', ['Note about the state (team only)', 'Nota sobre el estado (solo equipo)']], ['review_flags', 'lines', ['Needs review (team only, one per line)', 'Requiere revisión (solo equipo, uno por línea)']],
  ['paused', 'bool', ['Paused', 'En pausa']], ['paused_reason', 'text', ['Reason for the pause (team only)', 'Motivo de la pausa (solo equipo)']],
];
