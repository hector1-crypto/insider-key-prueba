/* Names of the clinic's fixed values, English first. */
import { t, tx, fmtDate } from '/insider-key-prueba/js/core.js';
const pick = map => k => (map[k] ? t(...map[k]) : tx(k));
export const diagnosisName = pick({ basic: ['Basic Diagnosis', 'Diagnóstico Básico'], origin: ['Origin Diagnosis', 'Diagnóstico Origen'], origin_gastro: ['Origin Gastro Diagnosis', 'Diagnóstico Origen Gastro'], super_human: ['Super Human Diagnosis', 'Diagnóstico Super Human'] });
export const areaName = pick({ aesthetic: ['aesthetic medicine', 'medicina estética'], regenerative: ['regenerative & functional', 'regenerativa y funcional'], dermocosmetic: ['dermocosmetic', 'cosmeatría'], biohacking: ['biohacking', 'biohacking'], other: ['other care', 'otros cuidados'] });
export const planState = pick({ proposed: ['proposed', 'propuesto'], active: ['in progress', 'en curso'], paused: ['paused', 'en pausa'], closing: ['last stretch', 'último tramo'], finished: ['finished', 'terminado'] });
export const system = pick({ hormonal: ['hormones', 'hormonas'], thyroid: ['thyroid', 'tiroides'], metabolic: ['metabolism', 'metabolismo'], inflammation: ['inflammation', 'inflamación'], nutrients: ['nutrients', 'nutrientes'], liver: ['liver', 'hígado'], lipids: ['lipids', 'lípidos'], blood: ['blood', 'sangre'], body: ['body', 'cuerpo'], skin: ['skin', 'piel'], age: ['age', 'edad'], other: ['general', 'general'] });
export const studyTab = pick({ labs: ['Labs', 'Laboratorio'], gut: ['Gut', 'Intestino'], body: ['Body', 'Cuerpo'], skin: ['Skin', 'Piel'], epigenetic: ['Epigenetic', 'Epigenético'], age: ['Biological age', 'Edad biológica'] });
export const studyState = pick({ requested: ['requested', 'solicitado'], waiting: ['on its way', 'en camino'], received: ['received', 'recibido'], reviewed: ['reviewed by your team', 'revisado por tu equipo'] });
export const visitState = pick({ to_confirm: ['to confirm', 'por confirmar'], confirmed: ['confirmed', 'confirmada'], change_requested: ['change requested', 'cambio solicitado'], done: ['done', 'realizada'], cancelled: ['cancelled', 'cancelada'] });
export const payState = pick({ paid: ['paid', 'pagado'], due: ['due', 'por pagar'], overdue: ['pending', 'pendiente'], scheduled: ['scheduled', 'programado'] });
export const moment = pick({ morning: ['morning', 'mañana'], noon: ['midday', 'mediodía'], evening: ['afternoon', 'tarde'], night: ['night', 'noche'] });
export const MOMENTS = ['morning', 'noon', 'evening', 'night'];
export const shortDate = d => fmtDate(d, { day: 'numeric', month: 'short' });
export const longDate = d => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' });
