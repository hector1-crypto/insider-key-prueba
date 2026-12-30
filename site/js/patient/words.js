/* Names of the clinic's fixed values, English first. */
import { t, tx, fmtDate, getLang, today } from '/insider-key-prueba/js/core.js';
const pick = map => k => (map[k] ? t(...map[k]) : tx(k));
export const diagnosisName = pick({ basic: ['Basic Diagnosis', 'Diagnóstico Básico'], origin: ['Origin Diagnosis', 'Diagnóstico Origen'], origin_gastro: ['Origin Gastro Diagnosis', 'Diagnóstico Origen Gastro'], super_human: ['Super Human Diagnosis', 'Diagnóstico Super Human'] });
export const areaName = pick({ aesthetic: ['aesthetic medicine', 'medicina estética'], regenerative: ['regenerative & functional', 'regenerativa y funcional'], dermocosmetic: ['dermocosmetic', 'cosmeatría'], biohacking: ['biohacking', 'biohacking'], other: ['other care', 'otros cuidados'] });
export const planState = pick({ proposed: ['proposed', 'propuesto'], active: ['in progress', 'en curso'], paused: ['paused', 'en pausa'], closing: ['last stretch', 'último tramo'], finished: ['finished', 'terminado'] });
/* A plan that is already set but has not reached its first day. */
export const planStage = p => (p?.state === 'active' && p.start > today() ? t('about to start', 'por empezar') : planState(p?.state));
export const system = pick({ hormonal: ['hormones', 'hormonas'], thyroid: ['thyroid', 'tiroides'], metabolic: ['metabolism', 'metabolismo'], inflammation: ['inflammation', 'inflamación'], nutrients: ['nutrients', 'nutrientes'], liver: ['liver', 'hígado'], lipids: ['lipids', 'lípidos'], blood: ['blood', 'sangre'], body: ['body', 'cuerpo'], skin: ['skin', 'piel'], age: ['age', 'edad'], other: ['general', 'general'] });
export const studyTab = pick({ labs: ['Labs', 'Laboratorio'], gut: ['Gut', 'Intestino'], body: ['Body', 'Cuerpo'], skin: ['Skin', 'Piel'], epigenetic: ['Epigenetic', 'Epigenético'], age: ['Biological age', 'Edad biológica'] });
export const studyState = pick({ requested: ['requested', 'solicitado'], waiting: ['on its way', 'en camino'], received: ['received', 'recibido'], reviewed: ['reviewed by your team', 'revisado por tu equipo'] });
/* Results written with words in the study, for whoever reads in English. */
const SAID = [[/no detect(able|ado|ada)s?/gi, 'not detected'], [/límite de detección/gi, 'detection limit'], [/negativ[oa]s?/gi, 'negative'], [/positiv[oa]s?/gi, 'positive'], [/casi ausentes/gi, 'almost absent'], [/los (\d+) ausentes/gi, 'all $1 absent'], [/ausentes?/gi, 'absent'], [/presentes?/gi, 'present'], [/no se observaron/gi, 'none seen'], [/no reactivo/gi, 'non-reactive'], [/escas[oa]s?/gi, 'few'], [/amarillo/gi, 'yellow'], [/transparente/gi, 'clear'], [/uratos amorfos moderados/gi, 'moderate amorphous urates'], [/fosfatos amorfos moderados/gi, 'moderate amorphous phosphates'],
  [/menor(es)? o igual(es)? (a|que)/gi, '≤'], [/mayor(es)? o igual(es)? (a|que)/gi, '≥'], [/(menor(es)?|menos) (a|de|que)/gi, '<'], [/(mayor(es)?|más) (a|de|que)/gi, '>'], [/hasta/gi, 'up to'], [/\(alto\)/gi, '(high)'], [/\(bajo\)/gi, '(low)'], [/^tipo /i, 'type '], [/normal en todas las partes del cuerpo/gi, 'normal in every part of the body'], [/de lo esperado/gi, 'of what is expected'], [/mujeres|mujer/gi, 'women'], [/hombres|hombre/gi, 'men'], [/óptimo/gi, 'optimal'], [/^de (\d+)$/i, 'of $1'], [/dentro de rango/gi, 'within range'], [/riesgo bajo/gi, 'low risk'], [/alto riesgo/gi, 'high risk'], [/riesgo (medio|intermedio)/gi, 'medium risk'], [/o más/gi, 'or more'], [/fase folicular/gi, 'follicular phase'], [/ovulatoria/gi, 'ovulatory'], [/lútea/gi, 'luteal'], [/posmenopausia/gi, 'after menopause'], [/años/gi, 'years'], [/\/campo/gi, '/field'], [/hemoglobina/gi, 'hemoglobin'], [/hematocrito/gi, 'hematocrit'], [/ ó /g, ' or '], [/ y /g, ' and ']];
export const said = v => { const s = typeof v === 'string' ? v : tx(v); if (getLang() === 'es' || !s) return s; const o = SAID.reduce((a, [f, w]) => a.replace(f, w), s); return /^[A-ZÁÉÍÓÚÑ]/.test(s) ? o.charAt(0).toUpperCase() + o.slice(1) : o; };
export const visitState = pick({ to_confirm: ['to confirm', 'por confirmar'], confirmed: ['confirmed', 'confirmada'], change_requested: ['change requested', 'cambio solicitado'], done: ['done', 'realizada'], cancelled: ['cancelled', 'cancelada'] });
export const payState = pick({ paid: ['paid', 'pagado'], due: ['due', 'por pagar'], overdue: ['pending', 'pendiente'], scheduled: ['scheduled', 'programado'] });
export const moment = pick({ morning: ['morning', 'mañana'], noon: ['midday', 'mediodía'], evening: ['afternoon', 'tarde'], night: ['night', 'noche'] });
export const MOMENTS = ['morning', 'noon', 'evening', 'night'];
export const shortDate = d => fmtDate(d, { day: 'numeric', month: 'short' });
export const longDate = d => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' });

/* When the plan ends, in the clinic's words: without its notes in parentheses, without repeating the state, and in the past once it is over. */
export const ending = p => {
  let s = tx(p?.ends_label).replace(/\s*\([^)]*\)/g, '').trim(); if (!s || s.toLowerCase() === planState(p.state)) return '';
  if (p.state === 'finished') s = s.replace(/^termina\b/i, 'Terminó').replace(/^ends\b/i, 'Ended');
  return s[0].toLowerCase() + s.slice(1);
};
/* What a number of sessions means when nobody has written which ones are done. */
export const sessionsAre = (n, state) => state === 'finished' ? (n === 1 ? t('session in your plan', 'sesión de tu plan') : t('sessions in your plan', 'sesiones de tu plan')) : n === 1 ? t('planned session', 'sesión planeada') : t('planned sessions', 'sesiones planeadas');
export const sessionsNote = (ses, state) => [
  ses.open > 0 && (ses.open === 1 ? t('One more treatment has no number of sessions yet.', 'Otro tratamiento aún no tiene número de sesiones.') : t(`${ses.open} more treatments have no number of sessions yet.`, `Otros ${ses.open} tratamientos aún no tienen número de sesiones.`)),
  ses.done === null && (state === 'proposed' ? t('They are scheduled once you confirm your plan.', 'Se agendan cuando confirmes tu plan.') : t('Your team will confirm which ones are done.', 'Tu equipo confirmará cuáles ya están hechas.')),
].filter(Boolean).join(' ');
