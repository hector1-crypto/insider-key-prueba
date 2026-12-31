/* Builds the platform for GitHub Pages into site/.
     node scripts/build-pages.mjs [--base /insider-key-prueba/] [--vaults]
   --vaults also copies the encrypted packages of private/vault/ (scripts/export-vaults.mjs). Without it nobody can sign in. */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'site');
const { base: BASE, vaults } = parseArgs({ options: { base: { type: 'string', default: '/insider-key-prueba/' }, vaults: { type: 'boolean' } } }).values;
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
rmSync(out, { recursive: true, force: true }); cpSync(join(root, 'public'), out, { recursive: true }); mkdirSync(join(out, 'demo/server'), { recursive: true });

/* Pages lives in a folder of the domain, so the absolute addresses get that folder in front. */
for (const f of walk(out).filter(f => /\.(js|css|html)$/.test(f))) {
  let s = readFileSync(f, 'utf8').replace(/(["'`(])\/(?=(?:js|css|img)\/|login\.js)/g, `$1${BASE}`).replace(/(['"`])\/(app|team)\1/g, `$1${BASE}$2.html$1`).replace(/(location\.(?:href = |replace\())'\/'/g, `$1'${BASE}'`);
  if (f.endsWith('.html')) s = s.replace('<link rel="icon"', `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'">\n<link rel="icon"`).replace('<script type="module"', `<link rel="stylesheet" href="${BASE}demo/demo.css">\n<script type="module" src="${BASE}demo/boot.js"></script>\n<script type="module"`);
  if (!f.endsWith('.css') && /["'`]\/(?!api\b|["'`]|[a-z-]+["'`/]|\$|>|\.)[a-z]/.test(s) && !f.includes('/js/')) throw new Error('Address without the base folder: ' + f);
  writeFileSync(f, s);
}
/* The same server files, with node: replaced by the browser stand-ins. */
for (const f of readdirSync(join(root, 'server')).filter(f => f.endsWith('.mjs'))) {
  const s = readFileSync(join(root, 'server', f), 'utf8').replace("'node:sqlite'", "'../sqlite.mjs'").replace(/'node:[a-z:]+'/g, "'../node.mjs'");
  writeFileSync(join(out, 'demo/server', f), s);
}
for (const f of ['sqlite.mjs', 'node.mjs', 'boot.js', 'demo.css']) cpSync(join(root, 'demo', f), join(out, 'demo', f));

/* macOS leaves copies such as "name 2.bin" next to the real files: those are never published. */
const copy = f => / \d+\.\w+$/.test(f);
for (const f of walk(out).filter(copy)) rmSync(f);
if (vaults) for (const f of readdirSync(join(root, 'private/vault')).filter(f => !copy(f))) {
  const b = readFileSync(join(root, 'private/vault', f)); if (!/^[0-9a-f]{32}\.bin$/.test(f) || b.subarray(0, 4).toString() !== 'IKV2' || (b.length - 32) % 65536) throw new Error('Not an encrypted package: ' + f);
  mkdirSync(join(out, 'vault'), { recursive: true }); writeFileSync(join(out, 'vault', f), b);
}
writeFileSync(join(out, '.nojekyll'), '');

/* Last lock: no data files except the encrypted packages, and if the real list is on this computer, none of its names, users, emails or phones may appear in what is published. */
const extra = walk(out).filter(f => !/\.(m?js|css|html|png|woff2)$|\.nojekyll$|\/vault\/[0-9a-f]{32}\.bin$/.test(f)); if (extra.length) { rmSync(out, { recursive: true, force: true }); throw new Error('Unexpected file: ' + extra[0]); }
const lists = ['patients.json', 'patients-fuera.json'].map(f => join(root, 'private', f)).filter(f => existsSync(f));
if (lists.length) {
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), words = new Set();
  for (const p of lists.flatMap(f => JSON.parse(readFileSync(f, 'utf8')).patients)) for (const w of [p.name, p.user, p.email, p.phone]) if (w && w.length > 5) words.add(plain(w));
  for (const f of walk(out).filter(f => /\.(m?js|css|html|json)$/.test(f))) { const s = plain(readFileSync(f, 'utf8')); for (const w of words) if (s.includes(w)) { rmSync(out, { recursive: true, force: true }); throw new Error('A real person appears in ' + f + '. Nothing was built.'); } }
  console.log(`Checked against ${words.size} real names, users, emails and phones: none appears.`);
}
console.log(`site/ is ready: ${walk(out).length} files`);
