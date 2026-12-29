/* Browser stand-in for node:sqlite, only for the public demo on GitHub Pages. It understands the few SQL shapes that server/ uses and
   throws on anything else, so a new query is noticed by the tests (npm run test:demo) instead of failing in silence. Rows are never edited in place. */
const NAME = '[a-z_]+';
export class DatabaseSync {
  static state = null; static changed = null;
  constructor() { this.t = {}; this.cols = {}; this.saved = null; this.open = true; }
  get isTransaction() { return !!this.saved; }
  close() { this.open = false; }
  load(state) { for (const [k, rows] of Object.entries(state)) this.t[k] = rows; }
  dump() { return this.t; }
  exec(sql) {
    if (sql === 'BEGIN IMMEDIATE') { this.saved = Object.fromEntries(Object.entries(this.t).map(([k, v]) => [k, v.slice()])); return; }
    if (sql === 'COMMIT') { this.saved = null; DatabaseSync.changed?.(this); return; }
    if (sql === 'ROLLBACK') { this.t = this.saved; this.saved = null; return; }
    if (/^(DELETE|UPDATE|INSERT) /.test(sql)) { this.prepare(sql).run(); return; }
    for (const [, name, body] of sql.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)\(([\s\S]*?)\);/g)) {
      let depth = 0, part = ''; const parts = [];
      for (const c of body) { if (c === '(') depth++; if (c === ')') depth--; if (c === ',' && !depth) { parts.push(part); part = ''; } else part += c; }
      this.cols[name] = [...parts, part].map(p => p.trim()).filter(p => !/^PRIMARY KEY/.test(p)).map(p => ({ name: p.split(' ')[0], auto: /INTEGER PRIMARY KEY/.test(p), unique: /UNIQUE|PRIMARY KEY/.test(p), def: /DEFAULT '?([^' ,]+)'?/.exec(p)?.[1], int: /^\w+ INTEGER/.test(p) }));
      this.t[name] ||= [];
    }
    if (DatabaseSync.state) { this.load(DatabaseSync.state); DatabaseSync.state = null; }
  }
  prepare(sql) { const run = compile(this, sql.trim().replace(/\s+/g, ' ')); return { run: (...a) => run(a), get: (...a) => run(a)[0], all: (...a) => run(a) }; }
}
const same = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined;
const OPS = { '=': (a, b) => same(a, b) && a === b, '<>': (a, b) => same(a, b) && a !== b, '<': (a, b) => same(a, b) && a < b, '>': (a, b) => same(a, b) && a > b };
/* `next` hands out the ? values in order. */
function value(text, next) { text = text.trim(); if (text === '?') return next(); if (/^'.*'$/.test(text)) return text.slice(1, -1); if (/^-?\d+$/.test(text)) return Number(text); throw new Error('Demo database: value not supported: ' + text); }
function where(text, next) {
  if (!text) return () => true;
  const any = text.split(' OR ').map(part => part.split(' AND ').map(c => {
    let m = new RegExp(`^(${NAME}) IN \\((.*)\\)$`).exec(c); if (m) { const set = m[2].split(',').map(v => value(v, next)); return r => set.includes(r[m[1]]); }
    m = new RegExp(`^(${NAME})(=|<>|<|>)(.+)$`).exec(c); if (!m) throw new Error('Demo database: condition not supported: ' + c);
    const v = value(m[3], next); return r => OPS[m[2]](r[m[1]], v);
  }));
  return r => any.some(all => all.every(f => f(r)));
}
const by = keys => (a, b) => { for (const { k, dir } of keys) { if (a[k] !== b[k]) return (a[k] === null ? -1 : b[k] === null ? 1 : a[k] < b[k] ? -1 : 1) * dir; } return 0; };
function compile(db, sql) {
  const changed = () => { if (!db.saved) DatabaseSync.changed?.(db); }, pull = args => { let i = 0; return () => { if (i >= args.length) throw new Error('Demo database: missing value'); return args[i++] ?? null; }; };
  let m;
  if (sql === 'SELECT 1') return () => [{ 1: 1 }];
  if (sql.startsWith('SELECT users.*, sessions.token')) return ([token, at]) => { const s = db.t.sessions.find(x => x.token === token && x.expires > at), u = s && db.t.users.find(x => x.id === s.user_id && x.active === 1); return u ? [{ ...u, token }] : []; };
  if (sql.startsWith('SELECT a.id, a.at, a.action')) return ([before]) => db.t.audit.filter(a => a.id < before).sort((a, b) => b.id - a.id).slice(0, 200).map(a => ({ id: a.id, at: a.at, action: a.action, detail: a.detail, patient_id: a.patient_id, user: db.t.users.find(u => u.id === a.user_id)?.name ?? null, patient: JSON.parse(db.t.patients.find(p => p.id === a.patient_id)?.data ?? '{}').name ?? null }));
  if ((m = /^SELECT (.+?) FROM (\w+)(?: WHERE (.+?))?(?: ORDER BY (.+?))?(?: LIMIT (\d+))?$/.exec(sql)) && db.cols[m[2]]) return args => {
    let rows = db.t[m[2]].filter(where(m[3], pull(args)));
    if (/^count\(\*\)( AS)? n$/.test(m[1])) return [{ n: rows.length }];
    if (m[4]) rows = rows.sort(by(m[4].split(',').map(x => x.trim()).filter(x => x !== 'rowid').map(x => ({ k: x.split(' ')[0], dir: / DESC$/.test(x) ? -1 : 1 }))));
    if (m[5]) rows = rows.slice(0, Number(m[5]));
    if (m[1] === '*') return rows.map(r => ({ ...r })); if (m[1] === '1') return rows.map(() => ({ 1: 1 }));
    const pick = m[1].split(',').map(x => x.trim()); for (const p of pick) if (!db.cols[m[2]].some(c => c.name === p)) throw new Error('Demo database: column not supported: ' + p);
    return rows.map(r => Object.fromEntries(pick.map(p => [p, r[p]])));
  };
  if ((m = /^INSERT (OR IGNORE )?INTO (\w+)(?:\(([^)]+)\))? VALUES ?\((.+)\)$/.exec(sql))) return args => {
    const cols = db.cols[m[2]], names = m[3] ? m[3].split(',').map(x => x.trim()) : cols.map(c => c.name), next = pull(args), row = {}, values = m[4].split(',').map(v => value(v, next));
    for (const c of cols) { const i = names.indexOf(c.name); row[c.name] = i >= 0 ? values[i] : c.auto ? db.t[m[2]].reduce((n, r) => Math.max(n, r.id), 0) + 1 : c.def === undefined ? null : c.int ? Number(c.def) : c.def; }
    for (const c of cols) if (c.unique && row[c.name] !== null && db.t[m[2]].some(r => r[c.name] === row[c.name])) { if (m[1]) return { changes: 0 }; throw new Error(`UNIQUE constraint failed: ${m[2]}.${c.name}`); }
    db.t[m[2]].push(row); changed(); return { changes: 1, lastInsertRowid: row.id };
  };
  if ((m = /^UPDATE (\w+) SET data=json_set\(data, ?'\$\.(\w+)', ?(.+?)\) WHERE (.+)$/.exec(sql))) return args => { const next = pull(args), v = value(m[3], next), ok = where(m[4], next); db.t[m[1]] = db.t[m[1]].map(r => (ok(r) ? { ...r, data: JSON.stringify({ ...JSON.parse(r.data), [m[2]]: v }) } : r)); changed(); return { changes: 1 }; };
  if ((m = /^UPDATE (\w+) SET (.+?)(?: WHERE (.+))?$/.exec(sql))) return args => {
    if (m[1] === 'audit') throw new Error('the audit is kept');
    const next = pull(args), set = m[2].split(',').map(x => { const [k, v] = x.trim().split('='); return v === k + '+1' ? [k, r => r[k] + 1] : (val => [k, () => val])(value(v, next)); }), ok = where(m[3], next); let changes = 0;
    db.t[m[1]] = db.t[m[1]].map(r => { if (!ok(r)) return r; changes++; return { ...r, ...Object.fromEntries(set.map(([k, f]) => [k, f(r)])) }; }); changed(); return { changes };
  };
  if ((m = /^DELETE FROM (\w+)(?: WHERE (.+))?$/.exec(sql))) return args => {
    if (['records', 'record_versions', 'audit'].includes(m[1])) throw new Error('kept, not deleted');
    const ok = where(m[2], pull(args)), before = db.t[m[1]].length; db.t[m[1]] = db.t[m[1]].filter(r => !ok(r)); const changes = before - db.t[m[1]].length; if (changes) changed(); return { changes };
  };
  throw new Error('Demo database: query not supported: ' + sql);
}
