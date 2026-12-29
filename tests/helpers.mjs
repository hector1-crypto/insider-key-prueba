/* A temporary clinic for each suite: own database, own port, own clock. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { createApp } from '../server/index.mjs';
import { addRecord, createPatient, createUser } from '../server/db.mjs';

export const PASS = 'demo-password-1';
export const NOW = '2026-06-10T18:00:00Z', TODAY = '2026-06-10';
export const ROLES = ['physician', 'clinical_assistant', 'insider_guide', 'practitioner', 'nutritionist', 'front_desk', 'marketing', 'admin_finance', 'management'];
/* The smallest valid data of each kind. */
export const SAMPLE = {
  diagnosis: { key: 'D1', type: 'basic' }, finding: { title: 'Finding' }, goal: { text: 'Goal' }, study: { name: 'Study', type: 'labs' }, indicator: { name: 'Indicator' }, history: { sections: [{ title: 'A', text: 'B' }] },
  plan: { key: 'Plan 1', amount_cents: 100 }, treatment: { name: 'Treatment', area: 'other', unit_cents: 500 }, supplement: { name: 'Supplement' }, nutrition: { goal: 'Goal' }, appointment: { treatment: 'Visit', date: TODAY }, session: { treatment: 'Visit', date: TODAY },
  peptide: { name: 'Peptide' }, payment: { n: 1, amount_cents: 1000 }, message: { from: 'team', text: 'Hello' }, checkin: { text: 'Fine' }, note: { text: 'Note' }, reward: { level: 'Balance' }, log: { date: TODAY, item: 'x', done: true }, reaction: { text: 'Redness' },
};
export async function clinic() {
  const dir = mkdtempSync(join(tmpdir(), 'ik-test-')), clock = { at: new Date(NOW) }, app = createApp({ dbPath: join(dir, 'test.db'), now: () => clock.at }), port = await app.listen(0), base = `http://127.0.0.1:${port}`;
  after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); });
  const { db } = app, users = {};
  const user = (name, role = 'physician', extra = {}) => (users[name] = createUser(db, { user: name, name, role, password: PASS, must_change: false, ...extra }));
  const patient = (name, extra = {}) => createPatient(db, { name, state: 'active', ...extra }, { at: clock.at });
  const record = (p, kind, data = {}, status = 'published', extra = {}) => addRecord(db, { patient_id: p.id, kind, data: { ...SAMPLE[kind], ...data }, status, at: clock.at, ...extra });
  async function call(cookie, method, path, body, headers = {}) {
    const raw = body instanceof Uint8Array, r = await fetch(base + path, { method, redirect: 'manual', headers: { Origin: base, 'X-IK': '1', ...(cookie ? { Cookie: cookie } : {}), ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: raw ? body : body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
    return { status: r.status, body: json, text, headers: r.headers };
  }
  const login = (name, password = PASS, headers) => call(null, 'POST', '/api/login', { user: name, password }, headers);
  async function as(name) { const r = await login(name), cookie = r.headers.get('set-cookie')?.split(';')[0]; if (r.status !== 200) throw new Error('login failed: ' + r.text); const f = (method, path, body, headers) => call(cookie, method, '/api' + path, body, headers); f.cookie = cookie; return f; }
  return { app, db, dir, port, base, clock, users, user, patient, record, call, login, as };
}
