/* Runs the whole platform inside the browser for GitHub Pages, which only serves files: the real server code works in this page.
   Nothing about patients is published. The person opens the clinic's encrypted file once; it is read here, kept in this browser (IndexedDB) and never sent anywhere. */
import { h, t, setLang } from '../js/core.js';
import { langSwitch } from '../js/patient/ui.js';
const BASE = new URL('../', import.meta.url), real = window.fetch.bind(window), gate = document.getElementById('gate');
const session = v => { try { if (v === undefined) return sessionStorage.getItem('ik-session'); sessionStorage.setItem('ik-session', v); } catch { return null; } };

/* ---- storage: 'tables', 'rev' (grows with every change), 'key' and one entry per attached file ---- */
const done = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let idb = null; /* No await at the top of this file: the next script must find window.fetch already replaced. */
const opening = (() => { const r = indexedDB.open('insider-key', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); return done(r); })().catch(() => null);
const get = k => done(idb.transaction('kv').objectStore('kv').get(k));
const change = work => new Promise((ok, no) => { const x = idb.transaction('kv', 'readwrite'); work(x.objectStore('kv')); x.oncomplete = () => ok(); x.onerror = x.onabort = () => no(x.error); });
/* One request at a time among all the tabs, so two tabs never overwrite each other. */
const alone = work => (navigator.locks ? navigator.locks.request('insider-key', work) : work());

/* ---- the clinic file: "IKC1" + salt(16) + iv(12) + AES-GCM( length(4) + JSON + files ) ---- */
const clean = p => p.toUpperCase().replace(/[^A-Z0-9]/g, '');
async function keyOf(pass, salt) { const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(clean(pass)), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function openClinic(file, pass) {
  const all = new Uint8Array(await file.arrayBuffer()); if (new TextDecoder().decode(all.subarray(0, 4)) !== 'IKC1') throw Object.assign(new Error('file'), { why: 'file' });
  const salt = all.slice(4, 20), key = await keyOf(pass, salt); let plain;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(20, 32) }, key, all.subarray(32)); } catch { throw Object.assign(new Error('key'), { why: 'key' }); }
  const size = new DataView(plain).getUint32(0), head = JSON.parse(new TextDecoder().decode(new Uint8Array(plain, 4, size))); let at = 4 + size;
  await alone(() => change(s => { s.clear(); for (const f of head.files) { s.put(new Uint8Array(plain.slice(at, at + f.size)), 'file:' + f.path); at += f.size; } s.put({ key, salt }, 'key'); s.put(head.tables, 'tables'); s.put(1, 'rev'); }));
  session(''); navigator.storage?.persist?.().catch(() => {});
}
async function saveClinic() {
  const [tables, { key, salt }] = await Promise.all([get('tables'), get('key')]), files = [], parts = [];
  for (const f of tables.files) { const b = await get('file:files/' + f.stored); if (b) { files.push({ path: 'files/' + f.stored, size: b.length }); parts.push(b); } }
  const head = new TextEncoder().encode(JSON.stringify({ tables: { ...tables, sessions: [], attempts: [] }, files })), size = new Uint8Array(4); new DataView(size.buffer).setUint32(0, head.length);
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await new Blob([size, head, ...parts]).arrayBuffer());
  const url = URL.createObjectURL(new Blob(['IKC1', salt, iv, body])), a = h('a', { href: url, download: `INSIDER-KEY-${new Date().toISOString().slice(0, 10)}.ikey` }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---- the server, in this page ---- */
async function start() {
  const [{ DatabaseSync }, node, { createApp }] = await Promise.all([import('./sqlite.mjs'), import('./node.mjs'), import('./server/index.mjs')]);
  let rev = await get('rev'), dirty = false; DatabaseSync.state = await get('tables');
  node.disk.stored = path => get('file:' + path);
  const app = createApp({ dbPath: ':memory:', filesDir: 'files', publicDir: '' }); DatabaseSync.changed = () => { dirty = true; };
  return (method, url, headers, bytes) => alone(async () => {
    const now = await get('rev'); if (!now) { location.href = BASE.pathname; return new Response(null, { status: 503 }); }
    if (now !== rev) { app.db.load(await get('tables')); rev = now; } dirty = false;
    const answer = await new Promise(ok => {
      const out = {}, res = { headersSent: false, setHeader(k, v) { out[k] = v; }, writeHead(status, x = {}) { this.status = status; Object.assign(out, x); this.headersSent = true; return this; }, destroy() { ok(new Response(null, { status: 500 })); },
        end(body) { const c = out['Set-Cookie']; if (c) session(/^ik=([^;]*)/.exec(c)[1]); ok(new Response(body ?? null, { status: this.status, headers: { 'Content-Type': out['Content-Type'] || 'text/plain' } })); return this; } };
      const token = session(), req = { method, url, complete: true, resume() {}, destroy() {}, socket: { remoteAddress: 'browser' }, headers: { ...headers, host: location.host, origin: location.origin, 'content-length': String(bytes.length), cookie: token ? 'ik=' + token : '' }, async *[Symbol.asyncIterator]() { if (bytes.length) yield node.Buffer.from(bytes); } };
      res.req = req; app.server.handler(req, res);
    });
    if (dirty || node.disk.size) { await change(s => { for (const [k, v] of node.disk) s.put(new Uint8Array(v), 'file:' + k); s.put(app.db.dump(), 'tables'); s.put(++rev, 'rev'); }); node.disk.clear(); }
    return answer;
  });
}

/* ---- first visit: ask for the file ---- */
const page = (...kids) => gate.replaceChildren(h('div', { class: 'gate-in rise' }, h('img', { class: 'gate-logo', src: new URL('img/insiders.png', BASE).href, alt: 'INSIDERS', width: 2048, height: 581 }), ...kids));
function askFile() {
  return new Promise(ready => {
    let file = null, pass = '';
    const draw = () => {
      const err = h('p', { class: 'err', role: 'alert' }), name = h('span', {}, file ? file.name : t('Choose file', 'Elegir archivo'));
      const pick = h('input', { type: 'file', class: 'pick-in', onchange: () => { file = pick.files[0] || file; if (file) name.textContent = file.name; } });
      const key = h('input', { name: 'key', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: pass, maxlength: 60, oninput: () => { pass = key.value; } }), go = h('button', { type: 'submit', class: 'btn' }, t('Open', 'Abrir'));
      const form = h('form', { class: 'card stack', novalidate: true, onsubmit: async e => {
        e.preventDefault(); err.textContent = ''; if (!file) { err.textContent = t('Choose the clinic file.', 'Elige el archivo de la clínica.'); return pick.focus(); } if (!pass.trim()) { err.textContent = t('Write the key of the file.', 'Escribe la clave del archivo.'); return key.focus(); }
        go.disabled = true; go.textContent = t('Opening…', 'Abriendo…');
        try { await openClinic(file, pass); gate.replaceChildren(); ready(); }
        catch (x) { console.error(x); err.textContent = x.why === 'file' ? t('That is not the clinic file. It ends in .ikey', 'Ese no es el archivo de la clínica. Termina en .ikey') : x.why === 'key' ? t('The key does not open this file. Check it and try again.', 'La clave no abre este archivo. Revísala e intenta de nuevo.') : t('This browser could not keep the file. Free some space or leave private browsing.', 'Este navegador no pudo guardar el archivo. Libera espacio o sal del modo privado.'); go.disabled = false; go.textContent = t('Open', 'Abrir'); }
      } }, h('div', {}, h('h1', {}, t('open your clinic', 'abre tu clínica')), h('p', { class: 'muted' }, t('Only the first time on this device. The file stays here and is not uploaded.', 'Solo la primera vez en este dispositivo. El archivo se queda aquí y no se sube.'))),
        h('label', { class: 'field pick' }, h('span', {}, t('Clinic file', 'Archivo de la clínica')), pick, h('span', { class: 'btn2', 'aria-hidden': 'true' }, name)), h('label', { class: 'field' }, h('span', {}, t('Key of the file', 'Clave del archivo')), key), err, go);
      page(form, langSwitch(l => { setLang(l); draw(); }));
    }; draw();
  });
}
/* On the sign-in page: take a copy to another device, or leave this one empty. */
function tools() {
  const bar = h('div', { class: 'device' }), draw = () => bar.replaceChildren(
    h('button', { type: 'button', onclick: e => { const b = e.currentTarget; b.disabled = true; saveClinic().catch(console.error).finally(() => { b.disabled = false; }); } }, t('Save clinic file', 'Guardar archivo de la clínica')),
    h('button', { type: 'button', onclick: async () => { if (!confirm(t('Remove every patient from this browser? Changes you have not saved in a clinic file are lost.', '¿Quitar a todos los pacientes de este navegador? Se pierden los cambios que no hayas guardado en un archivo de la clínica.'))) return; await alone(() => change(s => s.clear())); session(''); location.reload(); } }, t('Remove from this device', 'Quitar de este dispositivo')));
  draw(); new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); document.body.append(bar);
}
const failed = () => document.body.append(h('p', { class: 'device-bad', role: 'alert' }, t('The page could not load. Leave private browsing or check your connection, and reload it.', 'La página no cargó. Sal del modo privado o revisa tu conexión, y recárgala.')));
const ready = (async () => {
  idb = await opening; if (!idb) throw new Error('no storage');
  if (!(await get('rev'))) { if (!gate) { location.replace(BASE.pathname); return new Promise(() => {}); } await askFile(); }
  const run = await start(); if (gate) tools(); return run;
})();
ready.catch(e => { console.error(e); failed(); });

window.fetch = async (input, options = {}) => {
  if (typeof input !== 'string' || !input.startsWith('/api/')) return real(input, options);
  const run = await ready, headers = {}; for (const [k, v] of Object.entries(options.headers || {})) headers[k.toLowerCase()] = v;
  const body = options.body === undefined ? new Uint8Array() : options.body instanceof Blob ? new Uint8Array(await options.body.arrayBuffer()) : new TextEncoder().encode(options.body);
  return run((options.method || 'GET').toUpperCase(), input, headers, body);
};
/* Attached studies open from this browser's storage. */
document.addEventListener('click', async e => {
  const a = e.target.closest?.('a[href^="/api/files/"]'); if (!a) return; e.preventDefault();
  const w = window.open('', '_blank'), r = await fetch(a.getAttribute('href')), url = URL.createObjectURL(await r.blob()); if (w) w.location = url; else location.href = url;
}, true);
