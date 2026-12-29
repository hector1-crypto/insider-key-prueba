/* The web layer: security headers, bodies with limits, the same-origin check, static files and errors. */
import { createReadStream, realpathSync, statSync } from '../node.mjs';
import { extname, join, sep } from '../node.mjs';
import { pipeline } from '../node.mjs';
import { HttpError, fail } from './util.mjs';

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
const PAGES = { '/': '/index.html', '/app': '/app.html', '/team': '/team.html' };
const MAX_JSON = 1024 * 1024;

/* Set TRUST_PROXY=1 only when a proxy in front adds X-Forwarded-For; otherwise anybody could invent an address and skip the lockout. */
export const clientIp = req => (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress || '';
export const isHttps = req => !!req.socket.encrypted || req.headers['x-forwarded-proto']?.split(',')[0].trim() === 'https';

export function secureHeaders(req, res) {
  res.setHeader('Content-Security-Policy', CSP); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); res.setHeader('Cross-Origin-Resource-Policy', 'same-origin'); res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}
/* A write must come from our own pages: the header forces a browser preflight and Origin must be this host. */
export function sameOrigin(req) {
  let host = null; try { host = new URL(req.headers.origin).host; } catch {}
  if (req.headers['x-ik'] !== '1' || !host || host !== req.headers.host) throw fail.forbidden('bad_origin', 'This request did not come from INSIDER KEY.', 'Esta solicitud no viene de INSIDER KEY.');
}
const tooBig = max => new HttpError(413, 'too_large', `The limit is ${Math.round(max / 1048576)} MB.`, `El límite es de ${Math.round(max / 1048576)} MB.`);
export async function readBody(req, max) {
  const parts = []; let size = 0;
  if (Number(req.headers['content-length']) > max) throw tooBig(max);
  /* Past the limit it keeps reading without storing, so the answer arrives; four times the limit is no longer a mistake. */
  for await (const part of req) { size += part.length; if (size <= max) parts.push(part); else if (size > 4 * max) break; }
  if (size > max) throw tooBig(max);
  return Buffer.concat(parts);
}
export async function readJson(req) {
  const raw = await readBody(req, MAX_JSON); if (!raw.length) return {};
  const wrong = () => fail.bad('The request is not valid JSON.', 'La solicitud no es JSON válido.', 'bad_json');
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw wrong();
  let out; try { out = JSON.parse(raw.toString('utf8')); } catch { throw wrong(); }
  if (out === null || typeof out !== 'object' || Array.isArray(out)) throw wrong();
  return out;
}
export function sendJson(res, status, body, headers = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-store', ...headers }).end(res.req.method === 'HEAD' ? undefined : text);
}
export function sendStream(res, { stream, headers }) {
  stream.once('error', () => res.destroy()); res.writeHead(200, { 'Cache-Control': 'no-store', ...headers }); pipeline(stream, res, () => {});
}
export async function sendError(req, res, e) {
  if (res.headersSent) return res.destroy();
  if (!(e instanceof HttpError)) { console.error(e); e = new HttpError(500, 'server_error', 'Something went wrong. Try again.', 'Algo falló. Intenta de nuevo.'); }
  /* Answering while an upload is still arriving resets the connection and the browser never reads the reason: let it finish (5 seconds at most), answer and close. */
  const unread = !req.complete;
  if (unread) { await new Promise(ok => { const end = setTimeout(ok, 5000); for (const x of ['end', 'close', 'error']) req.once(x, () => { clearTimeout(end); ok(); }); req.resume(); }); if (res.destroyed) return; }
  sendJson(res, e.status, e.body, unread ? { Connection: 'close' } : {});
}

/* Serves public/ only. Dotfiles, backslashes and links that leave the folder do not exist. */
export function sendStatic(root, req, res, path) {
  const gone = () => { const text = 'Not found / No se encontró'; res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end(req.method === 'HEAD' ? undefined : text); };
  if (!['GET', 'HEAD'].includes(req.method)) return gone();
  try { path = decodeURIComponent(path); } catch { return gone(); }
  path = Object.hasOwn(PAGES, path) ? PAGES[path] : path;
  const type = TYPES[extname(path).toLowerCase()];
  if (!type || /[\\\0]/.test(path) || path.split('/').some(p => p.startsWith('.'))) return gone();
  let file, info; try { file = realpathSync(join(root, path)); info = statSync(file); } catch { return gone(); }
  if (!file.startsWith(realpathSync(root) + sep) || !info.isFile()) return gone();
  const etag = `"${info.size.toString(16)}-${Math.round(info.mtimeMs).toString(16)}"`, headers = { 'Content-Type': type, 'Cache-Control': 'no-cache', ETag: etag };
  if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
  res.writeHead(200, { ...headers, 'Content-Length': info.size });
  if (req.method === 'HEAD') return res.end();
  pipeline(createReadStream(file), res, () => {});
}
