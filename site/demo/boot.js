/* Runs the whole platform inside the browser for GitHub Pages, which only serves files: the real server code works in this page.
   Each account has its own encrypted package (scripts/export-vaults.mjs). The user and the password make the key that opens it, here; neither is sent anywhere.
   What the person changes stays in this browser, encrypted with the same key. The key lives in this tab until it is closed or the person signs out. */
const BASE = new URL('../', import.meta.url), real = window.fetch.bind(window), enc = new TextEncoder(), dec = new TextDecoder();
globalThis.IK_PAGES = true;
const session = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k) || ''; if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch { return ''; } };

/* ---- storage, everything encrypted: 'data:<id>', 'rev:<id>' (grows with every change), 'base:<id>' (the package it came from), 'file:<id>:<path>' ---- */
const done = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const opening = (() => { const r = indexedDB.open('insider-key-2', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); return done(r); })();
opening.catch(() => {}); indexedDB.deleteDatabase('insider-key'); /* the first version kept its data without encryption */
const get = async k => done((await opening).transaction('kv').objectStore('kv').get(k));
const change = async work => { const db = await opening; return new Promise((ok, no) => { const x = db.transaction('kv', 'readwrite'); work(x.objectStore('kv')); x.oncomplete = () => ok(); x.onerror = x.onabort = () => no(x.error); }); };
/* One request at a time among all the tabs, so two tabs never overwrite each other. */
const alone = work => (navigator.locks ? navigator.locks.request('insider-key', work) : work());

/* ---- "IKV2" + iv(12) + AES-GCM of: length(4) + gzip + zeros. Same steps as scripts/export-vaults.mjs. ---- */
const HEX = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''), bytesOf = hex => new Uint8Array(hex.match(/../g).map(x => parseInt(x, 16)));
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function secretOf(user, password) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const secret = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('insider-key|' + user), iterations: 1000000 }, base, 256), 'HKDF', false, ['deriveBits']);
  const part = (name, bits) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: enc.encode(name) }, secret, bits); return { id: HEX(await part('file', 128)), raw: HEX(await part('key', 256)) };
}
const seal = async (key, bytes) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, body: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes) }; };
const unseal = (key, { iv, body }) => crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, body);

const unzip = async b => { const v = new Uint8Array(b); return new Uint8Array(await new Response(new Blob([v.subarray(4, 4 + new DataView(v.buffer, v.byteOffset).getUint32(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };

/* ---- answers that do not reach the server code ---- */
const say = (status, error, en, es) => new Response(JSON.stringify({ error, message: { en, es } }), { status, headers: { 'Content-Type': 'application/json' } });
const signedOut = () => say(401, 'signed_out', 'Sign in to continue.', 'Inicia sesión para continuar.');
/* Accounts are made outside this page, so a change here would not reach any other device. */
const ACCOUNTS = /^\/api\/(password$|users(\/|$)|patients\/[^/]+\/access$)/;

let open = null; /* { id, key, app, rev } */
const code = Promise.all([import('./sqlite.mjs'), import('./node.mjs'), import('./server/index.mjs')]); code.catch(() => {});
let dirty = false;
async function use(id, key) {
  const [{ DatabaseSync }, node, { createApp }] = await code, rev = await get('rev:' + id); if (!rev) return false;
  if (open?.id === id && open.rev === rev) return true;
  const tables = JSON.parse(dec.decode(await unseal(key, await get('data:' + id))));
  if (open?.id !== id) { DatabaseSync.state = tables; open = { id, key, app: createApp({ dbPath: ':memory:', filesDir: 'files', publicDir: '' }) }; DatabaseSync.changed = () => { dirty = true; }; node.disk.stored = async p => { const f = await get(`file:${id}:${p}`); return f && new Uint8Array(await unseal(key, f)); }; }
  else open.app.db.load(tables);
  open.rev = rev; return true;
}
/* The package for this user and password; null when there is none, which is also the answer to a wrong password. */
async function enter({ user = '', password = '' }) {
  const { id, raw } = await secretOf(String(user).trim().toLowerCase(), String(password).trim()), r = await real(new URL(`vault/${id}.bin`, BASE), { cache: 'no-cache' });
  if (r.status === 404) return null; if (!r.ok) throw new Error('vault ' + r.status);
  const all = new Uint8Array(await r.arrayBuffer()), key = await aes(bytesOf(raw)), base = 'z' + HEX(all.subarray(4, 16));
  if (await get('base:' + id) !== base) { /* first time here, or the clinic published a new package: what was here is set aside, never erased */
    const plain = await unzip(await unseal(key, { iv: all.subarray(4, 16), body: all.subarray(16) })), old = await get('data:' + id), was = await get('base:' + id), rev = (await get('rev:' + id) || 0) + 1, data = await seal(key, plain);
    await change(s => { if (old) s.put(old, `old:${id}:${was}`); s.put(data, 'data:' + id); s.put(base, 'base:' + id); s.put(rev, 'rev:' + id); });
  }
  return { id, raw, key };
}
async function serve(method, url, headers, bytes) {
  const path = url.split('?')[0]; let vault = null;
  if (path === '/api/login') {
    const sent = JSON.parse(dec.decode(bytes)); vault = await enter(sent); if (!vault) return say(401, 'bad_login', 'The user or the password is not correct.', 'El usuario o la contraseña no son correctos.');
    bytes = enc.encode(JSON.stringify({ user: String(sent.user).trim(), password: String(sent.password).trim() }));
  } else { const [id, raw] = session('ik-vault').split('.'); if (!raw) return signedOut(); vault = { id, raw, key: await aes(bytesOf(raw)) }; }
  if (method !== 'GET' && ACCOUNTS.test(path)) return say(403, 'not_here', 'In this version the accounts and passwords come from the clinic list and cannot be changed here.', 'En esta versión las cuentas y contraseñas salen de la lista de la clínica y no se cambian aquí.');
  if (!(await use(vault.id, vault.key))) { session('ik-vault', ''); return signedOut(); }
  const node = (await code)[1]; dirty = false;
  const answer = await new Promise(ok => {
    const out = {}, res = { headersSent: false, setHeader(k, v) { out[k] = v; }, writeHead(status, x = {}) { this.status = status; Object.assign(out, x); this.headersSent = true; return this; }, destroy() { ok(new Response(null, { status: 500 })); },
      end(body) { const c = out['Set-Cookie']; if (c) session('ik-session', /^ik=([^;]*)/.exec(c)[1]); ok(new Response(body ?? null, { status: this.status, headers: { 'Content-Type': out['Content-Type'] || 'text/plain' } })); return this; } };
    const token = path === '/api/login' ? '' : session('ik-session'), req = { method, url, complete: true, resume() {}, destroy() {}, socket: { remoteAddress: 'browser' }, headers: { ...headers, host: location.host, origin: location.origin, 'content-length': String(bytes.length), cookie: token ? 'ik=' + token : '' }, async *[Symbol.asyncIterator]() { if (bytes.length) yield node.Buffer.from(bytes); } };
    res.req = req; open.app.server.handler(req, res);
  });
  if (dirty || node.disk.size) {
    const data = await seal(open.key, enc.encode(JSON.stringify(open.app.db.dump()))), files = []; for (const [k, v] of node.disk) files.push([`file:${open.id}:${k}`, await seal(open.key, v)]);
    await change(s => { for (const [k, v] of files) s.put(v, k); s.put(data, 'data:' + open.id); s.put(++open.rev, 'rev:' + open.id); }); node.disk.clear();
  }
  if (path === '/api/login' && answer.ok) { session('ik-vault', vault.id + '.' + vault.raw); navigator.storage?.persist?.().catch(() => {}); }
  if (path === '/api/logout') { session('ik-vault', ''); session('ik-session', ''); open = null; }
  return answer;
}

window.fetch = async (input, options = {}) => {
  if (typeof input !== 'string' || !input.startsWith('/api/')) return real(input, options);
  const headers = {}; for (const [k, v] of Object.entries(options.headers || {})) headers[k.toLowerCase()] = v;
  const body = options.body === undefined ? new Uint8Array() : options.body instanceof Blob ? new Uint8Array(await options.body.arrayBuffer()) : enc.encode(options.body);
  try { return await alone(() => serve((options.method || 'GET').toUpperCase(), input, headers, body)); } catch (e) { open = null; console.error(e); throw e; }
};
/* Attached studies open from this browser's storage. */
document.addEventListener('click', async e => {
  const a = e.target.closest?.('a[href^="/api/files/"]'); if (!a) return; e.preventDefault();
  const w = window.open('', '_blank'), r = await fetch(a.getAttribute('href')), url = URL.createObjectURL(await r.blob()); if (w) w.location = url; else location.href = url;
}, true);
