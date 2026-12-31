/* Northern lights of the patient portal, drawn live. One small WebGL picture feeds the background, the main cards, the welcome and the veil that crosses the screen between sections.
   aurora.tone(name) changes the colors; aurora.surge(power) makes the lights flare; aurora.veil(way) sends them across the page. */
const SKY = { gate: ['#4dffa6', '#22cfd0', '#7d5cff'], today: ['#4be0ff', '#2f7dff', '#5a4dff'], plan: ['#cf74ff', '#ff5fae', '#6a3dff'], health: ['#3dffb2', '#16c7bd', '#1f74e6'], nutrition: ['#e2ff62', '#ffc53d', '#ff7f3a'], visits: ['#ffa070', '#ff5f80', '#8a5cff'], me: ['#aaa2ff', '#6480ff', '#d27aff'] };
const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FRAG = `precision highp float; uniform vec2 r; uniform float t, s, w; uniform vec3 a, b, c;
float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
void main(){
  vec2 u = gl_FragCoord.xy / r; float wide = u.x * clamp(r.x / r.y, .7, 2.2); vec3 light = vec3(0);
  for (int i = 0; i < 4; i++) {
    float k = float(i), x = wide * (1. + k * .22) + k * 3.7 + t * .06 * (mod(k, 2.) * 2. - 1.);
    float base = .2 + k * .12 + .15 * sin(x * 2.1 + t * .42 + k * 2.) + .06 * sin(x * 4.6 - t * .75) + .22 * (noise(vec2(x * 1.9, t * .24 + k)) - .5);
    float bend = x + .32 * noise(vec2(x * 2.4, t * .36 + k * 4.)), rays = .32 + .75 * noise(vec2(bend * 6.5 - t * .5, t * .55 + k * 9.)); rays *= .74 + .32 * noise(vec2(bend * 17. + t * .6, t * .9));
    float tall = (.16 + .36 * noise(vec2(bend * 3.2, t * .34 + k))) * (1. + s * .5), up = u.y - base, glow = smoothstep(-.15, .13, up) * exp(-max(up, 0.) / tall * 2.1);
    float place = .16 + .84 * smoothstep(.24, .86, noise(vec2(x * 1.25 - t * .16, k * 5. + t * .15)) + s * .24), high = clamp(up / tall / 1.1, 0., 1.);
    vec3 hue = mix(mix(a, b, smoothstep(0., .5, high)), c, smoothstep(.4, 1., high));
    light += hue * glow * rays * place * (1.55 - k * .2) * (.82 + .18 * sin(t * .8 + k * 1.9 + x));
  }
  light *= 1. + s * .9; light += mix(b, a, u.y) * exp(-pow((u.x - w) * 3.6, 2.)) * s * .42 * (.4 + .6 * noise(vec2(u.x * 26., t * .8)));
  float peak = max(max(light.r, light.g), max(light.b, .0001)); light *= (1. - exp(-peak * 1.3)) / peak; light = max(vec3(0), mix(vec3(dot(light, vec3(.3, .59, .11))), light, 1.22));
  vec2 g = u * r / 9.; float star = step(.985, hash(floor(g))) * smoothstep(.22, 0., length(fract(g) - .5)) * (.35 + .65 * abs(sin(t * .7 + hash(floor(g) + 7.) * 40.)));
  gl_FragColor = vec4(vec3(.012, .022, .05) + b * .05 * u.y + light + star * .3 * u.y, 1); }`;

const cv = document.createElement('canvas'), back = document.createElement('canvas'), veil = document.createElement('canvas');
back.className = 'aurora'; veil.className = 'aurora-veil'; veil.hidden = true; for (const x of [back, veil]) x.setAttribute('aria-hidden', 'true');
let gl = null, at = {}, now = SKY.gate.map(rgb), goal = now, power = 0, sweep = .5, way = 1, last = 0, crossing = 0, live = false;

function build() {
  gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return false;
  const p = gl.createProgram(); for (const [kind, code] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0, 1); }'], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  for (const n of ['r', 't', 's', 'w', 'a', 'b', 'c']) at[n] = gl.getUniformLocation(p, n); return true;
}
/* Fills a canvas with the middle of the picture, keeping its proportions. */
function copy(to, W, H) {
  if (!W || !H) return; const w = Math.round(Math.min(720, W)), h = Math.round(w * H / W); if (to.width !== w || to.height !== h) { to.width = w; to.height = h; }
  const k = Math.min(cv.width / w, cv.height / h), sw = w * k, sh = h * k; to.getContext('2d').drawImage(cv, (cv.width - sw) / 2, (cv.height - sh) / 2, sw, sh, 0, 0, w, h);
}
function paint() {
  const W = innerWidth, H = innerHeight, k = Math.min(1, 860 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k); if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
  /* The clock is the same in every page, so the lights go on where the sign-in left them. */
  gl.uniform2f(at.r, w, h); gl.uniform1f(at.t, Date.now() / 1000 % 5000); gl.uniform1f(at.s, power); gl.uniform1f(at.w, sweep); ['a', 'b', 'c'].forEach((n, i) => gl.uniform3fv(at[n], now[i])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  copy(back, W, H); if (!veil.hidden) copy(veil, W, H);
  const hello = document.getElementById('hello'); if (hello) { let c = hello.querySelector('.aurora-in'); if (!c) hello.prepend(c = inner()); copy(c, W, H); }
  for (const card of document.querySelectorAll('#page .card.light')) { let c = card.querySelector(':scope>.aurora-in'); if (!c) card.append(c = inner()); copy(c, card.clientWidth, card.clientHeight); }
}
const inner = () => { const c = document.createElement('canvas'); c.className = 'aurora-in'; c.setAttribute('aria-hidden', 'true'); return c; };
function frame(n) {
  if (!live) return; requestAnimationFrame(frame);
  const gap = n - last; if (gap < (power > .06 || crossing ? 15 : 31)) return; last = n; const d = Math.min(gap, 100) / 1000, mix = 1 - Math.exp(-d * 3.2);
  now = now.map((x, i) => x.map((v, j) => v + (goal[i][j] - v) * mix)); power *= Math.exp(-d * 1.5); if (power < .004) power = 0; sweep += way * d * 1.25;
  if (crossing && n - crossing > 1250) { crossing = 0; veil.hidden = true; veil.classList.remove('go'); }
  paint();
}
export const aurora = {
  tone(name) { goal = (SKY[name] || SKY.gate).map(rgb); if (still && live) { now = goal; requestAnimationFrame(paint); } },
  surge(p = 1) { if (still) return; power = Math.min(1.5, Math.max(power, p)); if (p >= .8) { way = 1; sweep = -.2; } },
  veil(back = false) { if (still || !live) return; power = 1.15; way = back ? -1 : 1; sweep = back ? 1.2 : -.2; veil.hidden = false; veil.classList.remove('go'); void veil.offsetWidth; veil.classList.add('go'); crossing = performance.now(); },
};
document.body.append(back, veil);
if (build()) {
  live = true; document.body.classList.add('has-aurora');
  cv.addEventListener('webglcontextlost', () => { live = false; document.body.classList.remove('has-aurora'); });
  if (still) { paint(); addEventListener('resize', paint); new MutationObserver(m => { if (m.some(x => [...x.addedNodes].some(y => y.className !== 'aurora-in'))) paint(); }).observe(document.getElementById('page') || document.body, { childList: true }); } else requestAnimationFrame(frame);
}
