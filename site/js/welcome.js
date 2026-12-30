/* The way in. While the data loads, points of light circle the symbol. After a sign-in they fly together, write the person's name and a wave of light opens the app.
   hello.name(name, place) after /me, then `await hello.open()` before the first page is drawn. Timers decide the steps, so a hidden tab never gets stuck. */
import { h, $, t } from '/insider-key-prueba/js/core.js';

const FLAG = 'ik-welcome', box = $('#hello'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, sleep = ms => new Promise(r => setTimeout(r, ms));
export const arriving = () => { try { sessionStorage.setItem(FLAG, '1'); } catch {} };
let full = false; try { full = sessionStorage.getItem(FLAG) === '1'; sessionStorage.removeItem(FLAG); } catch {}

const began = performance.now(), title = h('p', { class: 'hello-name' }), over = h('p', { class: 'hello-over' }), under = h('p', { class: 'hello-under' });
let skip = () => {}, gone = false, dots = [], step = 'orbit', at = began, paint = null;
const skipped = new Promise(r => { skip = r; }), pause = ms => Promise.race([sleep(ms), skipped]);

function stage() {
  const cv = h('canvas', { 'aria-hidden': 'true' }), c = cv.getContext('2d'); box.prepend(cv); if (!c) return;
  const n = innerWidth < 700 ? 1700 : 3000, size = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; c.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener('resize', size);
  /* Three rings with the proportions of the symbol. */
  dots = Array.from({ length: n }, (_, i) => ({ ring: i % 3, a: Math.random() * 6.283, v: (.25 + Math.random() * .5) * (i % 3 === 1 ? -1 : 1), off: (Math.random() + Math.random() - 1) * 20, s: .3 + Math.random() ** 3 * 1.1, glow: .25 + Math.random() * .75, late: Math.random() }));
  const ease = x => 1 - (1 - x) ** 4, clamp = x => Math.max(0, Math.min(1, x));
  const orbit = (p, now) => { const r = [118, 152, 190][p.ring] * Math.min(1, innerWidth / 440) + p.off, a = p.a + p.v * now / 1000, grow = ease(clamp((now - began) / 1300 - p.late * .25)); return [innerWidth / 2 + Math.cos(a) * r * 1.42 * (3 - 2 * grow), innerHeight / 2 + Math.sin(a) * r * (3 - 2 * grow), p.glow * grow * (.55 + .45 * Math.sin(a * 2 + p.late * 6))]; };
  paint = now => {
    if (gone) return; c.clearRect(0, 0, innerWidth, innerHeight); c.globalCompositeOperation = 'lighter'; const time = now - at;
    for (const p of dots) {
      let x, y, o, s = p.s;
      if (step === 'orbit') [x, y, o] = orbit(p, now);
      else {
        const k = clamp((time - p.wait) / 1050), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, [ox, oy, oo] = p.from, bend = Math.sin(k * Math.PI) * p.curve;
        x = ox + (p.x - ox) * e + bend; y = oy + (p.y - oy) * e - bend * .6; o = oo + ((p.spare ? .12 : .95) - oo) * e; s = p.s + (p.spare ? 0 : .72 - p.s) * e;
        if (!p.spare && time > 1500) o *= step === 'out' ? .6 : Math.max(0, 1 - (time - 1500) / 600);
        if (step === 'out') { const q = clamp((now - p.leave) / 800), f = q * q * 260; x += (x - innerWidth / 2) / innerWidth * f * 4; y += (y - innerHeight / 2) / innerHeight * f * 3 - f * .3 * p.late; o *= 1 - q; }
      }
      if (o < .01) continue; c.fillStyle = `rgba(${p.ring ? '241,241,241' : '185,185,185'},${o})`; c.fillRect(x - s, y - s, s * 2, s * 2);
    }
    requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
  dots.start = now => dots.map(p => orbit(p, now));
}

/* Reads where the letters are and gives a place to every point of light. */
function gather() {
  const r = title.getBoundingClientRect(), css = getComputedStyle(title), cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); if (!c || !dots.length || !r.width) return;
  cv.width = Math.ceil(r.width); cv.height = Math.ceil(r.height); c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`; if ('letterSpacing' in c) c.letterSpacing = css.letterSpacing;
  c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.fillText(title.textContent, cv.width / 2, cv.height / 2);
  const px = c.getImageData(0, 0, cv.width, cv.height).data, spots = []; for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) if (px[(y * cv.width + x) * 4 + 3] > 110) spots.push([x + r.left, y + r.top]);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  const now = performance.now(), from = dots.start(now), use = Math.min(spots.length, Math.floor(dots.length * .88));
  dots.forEach((p, i) => { p.from = from[i]; p.spare = i >= use; [p.x, p.y] = p.spare ? [Math.random() * innerWidth, Math.random() * innerHeight] : spots[i]; p.wait = p.spare ? 0 : (p.x - r.left) / r.width * 420 + p.late * 160; p.curve = (p.late - .5) * 170; });
  at = now; step = 'write';
}

let person = '';
export const hello = {
  /* "Dra. Olivia Montealba" -> "Dra. Olivia"; an account named after its role keeps the whole name. */
  name(name, place, whole = false) {
    const w = String(name || '').trim().split(/\s+/); person = whole ? w.join(' ') : w.slice(0, /\.$/.test(w[0]) ? 2 : 1).join(' ');
    over.textContent = t('welcome', 'te damos la bienvenida'); title.textContent = person; under.textContent = place;
  },
  async open() {
    if (!box || gone) return;
    if (!full || !person) { await sleep(Math.max(0, 450 - (performance.now() - began))); return this.close(); }
    box.append(over, title, under); box.classList.add('named'); box.style.removeProperty('--fs'); const room = innerWidth - 40, wide = title.getBoundingClientRect().width; if (wide > room) box.style.setProperty('--fs', Math.floor(parseFloat(getComputedStyle(title).fontSize) * room / wide) + 'px');
    if (calm) { box.classList.add('write', 'read'); await pause(1500); return this.close(); }
    await pause(Math.max(0, 1250 - (performance.now() - began))); box.classList.add('write'); gather();
    await pause(1250); box.classList.add('read'); await pause(1750);
    step = 'out'; const now = performance.now(); for (const p of dots) p.leave = now; this.close();
  },
  close() { if (!box || gone) return; box.classList.add('open'); box.setAttribute('aria-hidden', 'true'); setTimeout(() => { gone = true; box.remove(); }, calm ? 50 : 1000); },
};
if (box) {
  if (full && !calm) stage();
  if (full) { box.classList.add('full'); box.addEventListener('pointerdown', () => skip()); addEventListener('keydown', () => skip(), { once: true }); }
}
