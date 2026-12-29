/* scrypt with a random salt per user. Format: scrypt$N$salt$hash */
import { randomBytes, scrypt, scryptSync, timingSafeEqual } from '../node.mjs';
const N = 32768, opts = n => ({ N: n, r: 8, p: 1, maxmem: 256 * n * 8 });
export function hashPassword(password) { const salt = randomBytes(16); return `scrypt$${N}$${salt.toString('hex')}$${scryptSync(password.normalize('NFKC'), salt, 32, opts(N)).toString('hex')}`; }
export function verifyPassword(password, stored) {
  const [, n, salt, hash] = stored.split('$');
  return new Promise((ok, no) => scrypt(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 32, opts(+n), (e, k) => (e ? no(e) : ok(timingSafeEqual(k, Buffer.from(hash, 'hex'))))));
}
/* An unknown user costs the same time as a wrong password. */
export const NOBODY = hashPassword(randomBytes(16).toString('hex'));
