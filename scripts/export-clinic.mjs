/* Makes the clinic's encrypted file for the GitHub Pages version, from the private database. Both results stay in private/.
     node scripts/export-clinic.mjs */
import { createCipheriv, createHash, pbkdf2Sync, randomBytes, randomInt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'private'), keyFile = join(dir, 'CLAVE-del-archivo.txt'), out = join(dir, 'INSIDER-KEY-clinica.ikey');
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', pass = existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join('')).join('-');
const db = new DatabaseSync(join(dir, 'insider.db'), { readOnly: true }), tables = { sessions: [], attempts: [] };
for (const t of ['patients', 'users', 'records', 'record_versions', 'files', 'alerts_done', 'audit']) tables[t] = db.prepare(`SELECT * FROM ${t}`).all();
db.close();

/* The browser cannot run scrypt here, so each temporary password is stored again with the steps of demo/node.mjs. */
const sha = b => createHash('sha256').update(b).digest(), rows = f => readFileSync(join(dir, f), 'utf8').replace(/^\ufeff/, '').trim().split(/\r?\n/).slice(1).map(l => [...l.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1].replaceAll('""', '"')));
const temporary = new Map([...rows('accounts-team.csv'), ...rows('accounts-patients.csv')].map(r => [r[1], r[2]])); let changed = 0;
for (const u of tables.users) {
  const p = temporary.get(u.user); if (!p) throw new Error('There is an account without a temporary password in the lists.');
  if (!u.must_change) { changed++; u.must_change = 1; }
  const salt = randomBytes(16); let v = sha(Buffer.concat([salt, Buffer.from(p.normalize('NFKC'))])); for (let i = 0; i < 3000; i++) v = sha(Buffer.concat([v, salt]));
  u.password = `scrypt$32768$${salt.toString('hex')}$${v.toString('hex')}`;
}
const bytes = tables.files.map(f => readFileSync(join(dir, 'files', f.stored))), head = Buffer.from(JSON.stringify({ tables, files: tables.files.map((f, i) => ({ path: 'files/' + f.stored, size: bytes[i].length })) })), size = Buffer.alloc(4); size.writeUInt32BE(head.length);
const salt = randomBytes(16), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', pbkdf2Sync(pass.replace(/[^A-Z0-9]/g, ''), salt, 600000, 32, 'sha256'), iv), body = Buffer.concat([c.update(Buffer.concat([size, head, ...bytes])), c.final(), c.getAuthTag()]);
writeFileSync(out, Buffer.concat([Buffer.from('IKC1'), salt, iv, body]), { mode: 0o600 }); writeFileSync(keyFile, pass + '\n', { mode: 0o600 });
console.log(`${tables.patients.length} patients, ${tables.users.length} accounts, ${bytes.length} files, ${(body.length / 1048576).toFixed(1)} MB. ${changed} accounts go back to their temporary password.`);
