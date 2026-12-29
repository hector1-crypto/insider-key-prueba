/* Errors, ids and calendar math shared by every server module. */
import { randomBytes, randomInt } from '../node.mjs';

export class HttpError extends Error {
  constructor(status, code, en, es, extra) { super(en); Object.assign(this, { status, code, body: { error: code, message: { en, es }, ...extra } }); }
}
export const fail = {
  bad: (en, es, code = 'invalid', extra) => new HttpError(400, code, en, es, extra),
  auth: () => new HttpError(401, 'signed_out', 'Sign in to continue.', 'Inicia sesión para continuar.'),
  forbidden: (code = 'forbidden', en = 'You do not have permission to do this.', es = 'No tienes permiso para hacer esto.') => new HttpError(403, code, en, es),
  missing: () => new HttpError(404, 'not_found', 'Not found.', 'No se encontró.'),
  conflict: (code, en, es) => new HttpError(409, code, en, es),
};
export const newId = () => randomBytes(12).toString('hex');
const EASY = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newPassword = (n = 14) => Array.from({ length: n }, () => EASY[randomInt(EASY.length)]).join('');

/* Calendar days are YYYY-MM-DD strings in the clinic's time zone; math is done in UTC so days never shift. */
const DAY = 864e5;
const zone = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayOf = when => zone.format(new Date(when));
const utc = d => Date.parse(d.slice(0, 10) + 'T00:00:00Z');
export const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(utc(d)) && new Date(utc(d)).toISOString().startsWith(d);
export const addDays = (d, n) => new Date(utc(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
const isWeekday = d => ![0, 6].includes(new Date(utc(d)).getUTCDay());
export function addBusinessDays(d, n) { while (n > 0) { d = addDays(d, 1); if (isWeekday(d)) n--; } return d; }
/* Monday to Friday between two days; negative when b is before a. Holidays are not known here. */
export function businessDaysBetween(a, b) {
  if (b < a) return -businessDaysBetween(b, a);
  let n = 0; while (a < b) { a = addDays(a, 1); if (isWeekday(a)) n++; } return n;
}
/* Searches ignore accents and capitals. */
export const fold = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const loc = (v, l = 'en') => (v && typeof v === 'object' ? v[l] || v.en || v.es || '' : v ?? '');
