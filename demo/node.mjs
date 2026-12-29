/* Browser stand-ins for the few node: functions that server/ uses. For GitHub Pages: the data lives in this browser, so passwords decide which screens open; whoever controls the device controls its data. */
const enc = new TextEncoder(), dec = new TextDecoder(), HEX = [...Array(256)].map((_, i) => i.toString(16).padStart(2, '0'));
export class Buffer extends Uint8Array {
  static from(v, how) { if (how === 'hex') return new Buffer(v.match(/../g)?.map(x => parseInt(x, 16)) || []); if (typeof v === 'string') return new Buffer(enc.encode(v)); return new Buffer(v); }
  static concat(list) { const out = new Buffer(list.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of list) { out.set(b, i); i += b.length; } return out; }
  static byteLength(t) { return enc.encode(t).length; }
  toString(how = 'utf8') {
    if (how === 'hex') return Array.from(this, b => HEX[b]).join('');
    if (how === 'latin1') { let t = ''; for (let i = 0; i < this.length; i += 8192) t += String.fromCharCode(...Array.from(this.subarray(i, i + 8192))); return t; }
    if (how === 'base64url') return btoa(this.toString('latin1')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return dec.decode(this);
  }
  includes(v) { return typeof v === 'string' ? this.toString('latin1').includes(v) : super.includes(v); }
}
globalThis.Buffer ??= Buffer; globalThis.process ??= { env: {}, argv: [] };

/* crypto */
export const randomBytes = n => crypto.getRandomValues(new Buffer(n));
export const randomInt = max => { const lim = Math.floor(2 ** 32 / max) * max; for (;;) { const [n] = crypto.getRandomValues(new Uint32Array(1)); if (n < lim) return n % max; } };
const primes = (n, root) => { const out = []; for (let k = 2; out.length < n; k++) { let ok = true; for (let d = 2; d * d <= k; d++) if (k % d === 0) ok = false; if (ok) out.push(((k ** (1 / root)) % 1) * 2 ** 32 | 0); } return out; };
const K = primes(64, 3), H = primes(8, 2), rot = (x, n) => (x >>> n) | (x << (32 - n));
export function sha256(bytes) {
  const size = ((bytes.length + 8 >> 6) + 1) * 64, m = new Uint8Array(size), view = new DataView(m.buffer), h = H.slice(), w = new Int32Array(64);
  m.set(bytes); m[bytes.length] = 128; view.setUint32(size - 4, bytes.length * 8); view.setUint32(size - 8, Math.floor(bytes.length / 2 ** 29));
  for (let p = 0; p < size; p += 64) {
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? view.getInt32(p + i * 4) : (w[i - 16] + (rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    let [a, b, c, d, e, f, g, x] = h;
    for (let i = 0; i < 64; i++) { const t = (x + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, u = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; x = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0; }
    [a, b, c, d, e, f, g, x].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  const out = new Buffer(32), o = new DataView(out.buffer); h.forEach((v, i) => o.setInt32(i * 4, v)); return out;
}
export const createHash = () => { const parts = []; return { update(v) { parts.push(Buffer.from(v)); return this; }, digest: how => sha256(Buffer.concat(parts)).toString(how) }; };
/* Same steps as scripts/export-clinic.mjs. */
export const scryptSync = (password, salt) => { let v = sha256(Buffer.concat([Buffer.from(salt), Buffer.from(password)])); for (let i = 0; i < 3000; i++) v = sha256(Buffer.concat([v, Buffer.from(salt)])); return v; };
export const scrypt = (password, salt, n, o, done) => done(null, scryptSync(password, salt));
export const timingSafeEqual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/* files: new ones wait in `disk` until boot.js keeps them; the others are read from the browser's storage when they are opened */
export const disk = new Map();
export const writeFileSync = (path, bytes) => { disk.set(path, Buffer.from(bytes)); };
export const statSync = () => ({ size: 0 });
export const createReadStream = path => ({ path, once() { return this; } });
export const unlinkSync = path => { disk.delete(path); };
export const mkdirSync = () => {}, chmodSync = () => {}, closeSync = () => {}, openSync = () => 0, existsSync = () => false, realpathSync = x => x;
export const pipeline = async (stream, res) => { const b = disk.get(stream.path) || await disk.stored(stream.path); if (b) res.end(b); else res.destroy(); };

/* path, url, util, http */
export const join = (...p) => p.join('/').replace(/\/+/g, '/'), dirname = p => p.split('/').slice(0, -1).join('/') || '.', resolve = p => p, extname = p => /\.[^./]*$/.exec(p)?.[0] || '', sep = '/';
export const fileURLToPath = u => new URL(u).pathname, parseArgs = () => ({ values: {} });
export const createServer = (options, handler) => ({ handler, once() {}, close(done) { done?.(); }, closeAllConnections() {} });
