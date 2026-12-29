/* The only place that says who may do what. Everything that is not written here is denied. */
import { fail } from './util.mjs';

export const TEAM = ['physician', 'clinical_assistant', 'insider_guide', 'practitioner', 'nutritionist', 'front_desk', 'marketing', 'admin_finance', 'management'];
export const MENU = {
  physician: ['today', 'patients', 'board', 'lab', 'studio', 'schedule', 'alerts', 'peptides'],
  clinical_assistant: ['today', 'patients', 'lab', 'schedule', 'alerts', 'peptides'],
  insider_guide: ['today', 'patients', 'board', 'lab', 'studio', 'schedule', 'alerts', 'peptides', 'rewards', 'reports', 'settings'],
  practitioner: ['today', 'patients', 'schedule', 'alerts'],
  nutritionist: ['today', 'patients', 'schedule', 'alerts'],
  front_desk: [],
  marketing: ['rewards', 'reports'],
  admin_finance: ['today', 'peptides', 'rewards', 'reports', 'settings'],
  management: ['today', 'patients', 'board', 'lab', 'studio', 'schedule', 'alerts', 'peptides', 'rewards', 'reports', 'settings'],
  patient: [],
};
/* Columns: physician, clinical_assistant, insider_guide, practitioner, nutritionist, admin_finance, management. R read, W create and edit drafts, P publish. */
const COLUMNS = ['physician', 'clinical_assistant', 'insider_guide', 'practitioner', 'nutritionist', 'admin_finance', 'management'];
const clinical = 'RWP RW R - R - R', planned = 'RWP R R R R - R', internal = 'RW RW RW - RW - R';
const TABLE = {
  diagnosis: clinical, finding: clinical, goal: clinical, study: clinical, indicator: clinical, history: clinical,
  plan: planned, treatment: planned, supplement: planned,
  nutrition: 'RWP R R - RWP - R', appointment: 'R R RWP R R - R', session: 'RWP R RWP RWP - - R',
  peptide: 'RWP RW RWP - - R R', payment: 'R R RWP - - RWP R', message: 'RWP RWP RWP - - - R',
  checkin: internal, note: internal, reward: '- - RWP - - RWP R',
  /* Made by the patient, read only for the team. */
  log: 'R R R - R - R', reaction: 'R R R - - - R',
  /* The patient's profile. */
  patient: 'R RW RW R R RW R',
};
export const CAN = Object.fromEntries([...TEAM, 'patient'].map(role => [role, {}]));
for (const [kind, line] of Object.entries(TABLE)) line.split(' ').forEach((p, i) => { if (p !== '-') CAN[COLUMNS[i]][kind] = p; });

export const can = (role, kind, letter = 'R') => !!CAN[role] && Object.hasOwn(CAN[role], kind) && CAN[role][kind].includes(letter);
export const sees = (role, section) => !!MENU[role] && MENU[role].includes(section);
export function need(ok) { if (!ok) throw fail.forbidden(); }

/* Actions that are not about one record kind. */
export const ACTIONS = {
  view_as: ['physician', 'insider_guide', 'management'],
  access: ['insider_guide', 'clinical_assistant', 'management'],
  audit: ['insider_guide', 'management'],
  /* The Insider Guide sees the accounts; changing them stays with these two. */
  manage_users: ['admin_finance', 'management'],
};
export const may = (role, action) => ACTIONS[action].includes(role);

/* Accounts that open every patient's file: only management creates or changes them. */
export const FULL_FILE = ['physician', 'clinical_assistant', 'insider_guide', 'management'];

/* These two roles only reach the patients assigned to them. */
const ONLY_ASSIGNED = ['practitioner', 'nutritionist'];
/* The Insider Guide follows everything that the physician and the Clinical Assistant attend, even what only they can sign. */
export const attends = (role, kind, letter) => can(role, kind, letter) || (role === 'insider_guide' && (can('physician', kind, letter) || can('clinical_assistant', kind, letter)));
export const reaches = (user, patient) => can(user.role, 'patient') && (!ONLY_ASSIGNED.includes(user.role) || (patient.assigned || []).includes(user.id));

/* Fields that a role that reads the record still must not see. */
const CONTACT = ['email', 'phone'];
const HIDDEN = {
  practitioner: { treatment: ['unit_cents'], plan: ['amount_cents'], patient: CONTACT }, nutritionist: { patient: CONTACT }, admin_finance: { patient: ['state_note', 'review_flags'] },
  patient: { study: ['link', 'review_flag'], plan: ['source_link'], diagnosis: ['note'], treatment: ['notes'], session: ['notes'] },
};
export const isHidden = (role, kind, field) => !!HIDDEN[role]?.[kind]?.includes(field);
export function visibleData(role, kind, data) {
  const hide = HIDDEN[role]?.[kind]; if (!hide) return data;
  return Object.fromEntries(Object.entries(data).filter(([k]) => !hide.includes(k)));
}

/* What the patient sees in each state. `kinds` never includes note, checkin or history. */
const FIRST = ['today', 'visits', 'me'], FIRST_KINDS = ['appointment', 'message', 'payment'];
const DECIDING = [...FIRST, 'plan', 'health'], DECIDING_KINDS = [...FIRST_KINDS, 'diagnosis', 'finding', 'goal', 'study', 'indicator', 'plan', 'treatment'];
const first = { sections: FIRST, kinds: FIRST_KINDS }, deciding = { sections: DECIDING, kinds: DECIDING_KINDS };
const all = { sections: [...DECIDING, 'routine', 'nutrition', 'peptides', 'rewards'], kinds: [...DECIDING_KINDS, 'supplement', 'nutrition', 'session', 'peptide', 'reward', 'log', 'reaction'] };
const BY_STATE = { in_diagnosis: first, in_studies: first, plan_in_progress: first, plan_presented: deciding, deciding, active: all, closing: all, renewing: all };
export function patientScope(patient) {
  if (patient.state === 'member') throw fail.forbidden('membership_ended', 'Your Longevity Journey has ended. Contact your Insider Guide to continue.', 'Tu Longevity Journey terminó. Escribe a tu Insider Guide para continuar.');
  const scope = Object.hasOwn(BY_STATE, patient.state) && BY_STATE[patient.state];
  if (!scope) throw fail.forbidden('no_access', 'Your space is not open yet. Your Insider Guide will tell you when it is.', 'Tu espacio aún no está abierto. Tu Insider Guide te avisará.');
  return scope;
}
