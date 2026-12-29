/* Rules about dates and sessions shared by the patient portal and the team's preview of it. */
const dow = d => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; // Monday = 0
const DAYS = [['mon', 'lun'], ['tue', 'mar'], ['wed', 'mie'], ['thu', 'jue'], ['fri', 'vie'], ['sat', 'sab'], ['sun', 'dom']];
/* days[] empty = every day. Accepts names in either language or 0-7 with Sunday as 0 or 7. */
export function onDay(days, d) {
  if (!days?.length) return true;
  return days.some(x => (typeof x === 'number' ? (x + 6) % 7 === dow(d) : DAYS[dow(d)].includes(String(x).toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 3))));
}

const said = v => (v && typeof v === 'object' ? v.es || v.en : v) || '';
/* What belongs to one day. Nobody is told to take something today when its dates are not known: without a start in the item or in the plan it
   stays in the list of the plan. An item written for a phase shows only while that phase runs; one written for "day 46 to 59", a week or a month
   needs its own dates. A paused or finished plan has no routine. */
export function dueOn(x, p, d) {
  if ((x.start && x.start > d) || (x.end && x.end < d) || !onDay(x.days, d) || (p && !['active', 'closing'].includes(p.state)) || (p?.end && p.end < d && !x.end)) return false;
  if (x.start && x.end) return true;
  if (!x.start && (!p?.start || p.start > d)) return false;
  const text = [x.name, x.dose].map(said).join(' · ');
  if (/(?:^|[^\p{L}])(?:d[ií]as?|semanas?|mes(?:es)?|days?|weeks?|months?)\s+\d/iu.test(text)) return false;
  const phase = text.match(/(?:fases?|phases?)\s+(\d(?:\s*(?:,|y|and|a|to|–|-)\s*\d)*)/i);
  if (!phase) return true;
  const at = (p?.phases || []).findIndex(f => f.start && f.start <= d && (!f.end || f.end >= d)) + 1, n = phase[1].match(/\d/g).map(Number);
  return at > 0 && (/\d\s*(?:a|to|–|-)\s*\d/i.test(phase[1]) ? at >= n[0] && at <= n.at(-1) : n.includes(at));
}
/* Sessions count only when the clinic has written how many are done; "nobody wrote it" is not zero. */
export const counted = list => list.some(x => typeof x.done === 'number');
