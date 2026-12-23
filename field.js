// A single WebGL particle field that reshapes itself for each section. No libraries.
{
const canvas = document.getElementById('field');
const gl = canvas.getContext('webgl', {antialias: false, alpha: false, powerPreference: 'low-power'});
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const sections = [...document.querySelectorAll('[data-shape]')];
const N = innerWidth < 800 ? 9000 : 20000;
const TAU = Math.PI * 2, R = Math.random;
const rnd = (a, b) => a + R() * (b - a);
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const pick = a => a[R() * a.length | 0];
const ball = r => { const u = rnd(-1, 1), t = R() * TAU, s = Math.sqrt(1 - u * u), k = r * Math.cbrt(R()); return [s * Math.cos(t) * k, u * k, s * Math.sin(t) * k]; };
const add = (a, b) => a.map((v, i) => v + b[i]);

// Each part is [share of particles, maker]. A maker returns {p: position, h: phase of the travelling pulse, c: colour}.
function build(parts) {
  const total = parts.reduce((s, p) => s + p[0], 0), out = new Float32Array(N * 7);
  const ends = []; let sum = 0; for (const p of parts) ends.push(sum += p[0] / total);
  for (let i = 0; i < N; i++) {
    const u = (i + .5) / N, {p, h = 0, c} = parts[ends.findIndex(e => u <= e)]?.[1]() ?? parts[0][1]();
    out.set([p[0], p[1], p[2], h, c[0], c[1], c[2]], i * 7);
  }
  // Shuffle so particles cross the screen between shapes instead of sliding in blocks.
  for (let i = N - 1; i > 0; i--) { const j = R() * (i + 1) | 0; for (let k = 0; k < 7; k++) { const t = out[i * 7 + k]; out[i * 7 + k] = out[j * 7 + k]; out[j * 7 + k] = t; } }
  return out;
}
const edgeBox = (cx, cy, cz, w, h, d) => () => {
  const a = R() * (w + h + d), s = () => R() < .5 ? -.5 : .5;
  const q = a < w ? [rnd(-.5, .5), s(), s()] : a < w + h ? [s(), rnd(-.5, .5), s()] : [s(), s(), rnd(-.5, .5)];
  return [cx + q[0] * w, cy + q[1] * h, cz + q[2] * d];
};
const jitter = (p, r) => add(p, ball(r));

const shapes = {
  net() {
    // A wide network whose last layer lines up with the left edge of the photo it is "generating".
    const L = [3, 5, 8, 10, 12], X = [-1.5, -.86, -.16, .58, 1.5], nodes = L.map((n, l) => Array.from({length: n}, (_, i) => {
      if (l == 4) return [1.5, .54 - i / (n - 1) * 1.08, 0];
      const a = i / n * TAU + l * .7, r = .17 + l * .07; return [X[l], Math.sin(a) * r, Math.cos(a) * r];
    }));
    const edges = []; for (let l = 0; l < 4; l++) for (const a of nodes[l]) for (let k = 0; k < (l == 3 ? 3 : 4); k++) edges.push([a, pick(nodes[l + 1]), l]);
    const w = hex('#dcebf2'), b = hex('#58b7ff'), o = hex('#ff9a5c');
    return build([[.34, () => { const l = R() * 4 | 0; return {p: jitter(pick(nodes[l]), .055), h: l / 4 * .8, c: w}; }],
      [.66, () => { const [a, z, l] = pick(edges), t = R(); return {p: jitter(lerp(a, z, t), .006), h: (l + t) / 4 * .8, c: l == 3 ? lerp(b, o, t) : b}; }]]);
  },
  people() {
    // Two people talking. Words travel both ways, and an idea forms above them.
    const a = hex('#ff9a5c'), b = hex('#4fb4ff'), w = hex('#fff3c4'), idea = Array.from({length: 9}, () => { const q = ball(1), n = Math.hypot(...q); return [q[0] / n * .3, .92 + q[1] / n * .3, q[2] / n * .3]; });
    const person = d => () => {
      const c = d < 0 ? a : b, q = ball(1), n = Math.hypot(...q), u = q.map(v => v / n);
      if (R() < .4) return {p: [d * .84 + u[0] * .22, .12 + u[1] * .28, u[2] * .23], h: 2, c};
      return {p: [d * .9 + u[0] * .46, -.88 + Math.abs(u[1]) * .62, u[2] * .28], h: 2, c};
    };
    const talk = d => () => { const t = R(), k = (R() * 5 | 0) - 2, x = d * (.58 - 1.16 * t); return {p: jitter([x, .05 + k * .07 * Math.sin(t * Math.PI) * 1.6, k * .05], .006), h: t * .8, c: lerp(d < 0 ? a : b, d < 0 ? b : a, t)}; };
    const rise = () => { const d = pick([-1, 1]), t = R(); return {p: jitter([d * .7 * (1 - t) * (1 - t), .46 + .3 * t + .08 * Math.sin(t * 3), 0], .008), h: t * .8, c: lerp(d < 0 ? a : b, w, t)}; };
    return build([[.3, person(-1)], [.3, person(1)], [.09, talk(-1)], [.09, talk(1)], [.06, rise], [.09, () => ({p: jitter(pick(idea), .035), h: .8, c: w})], [.07, () => ({p: jitter(lerp(pick(idea), pick(idea), R()), .004), h: .8, c: w})]]);
  },
  plc() {
    const mods = [-1.05, -.63, -.21, .21, .63, 1.05], g = hex('#3dff9a'), o = hex('#ffb02e'), s = hex('#7f96a3'), r = hex('#ff4b3e');
    const boxes = mods.map(x => edgeBox(x, .1, 0, .39, 1.3, .6));
    return build([[.44, () => ({p: jitter(pick(boxes)(), .004), h: 2, c: s})],
      [.05, () => ({p: jitter([rnd(-1.4, 1.4), pick([.2, .28]), -.33], .004), h: 2, c: s})],
      // LED grid on each module, blinking in its own rhythm
      [.24, () => { const m = R() * 6 | 0, i = R() * 2 | 0, j = R() * 8 | 0, id = (m * 31 + i * 17 + j * 7) % 23; return {p: jitter([mods[m] - .07 + i * .14, .6 - j * .075, .31], .013), h: id / 23, c: id == 4 ? r : id % 4 == 0 ? o : g}; }],
      // Terminal strip and wires with current moving along them
      [.07, () => ({p: jitter([pick(mods) - .13 + (R() * 5 | 0) * .065, -.2, .31], .012), h: 2, c: s})],
      [.2, () => { const m = R() * 6 | 0, k = R() * 5 | 0, t = R(), x = mods[m] - .13 + k * .065; return {p: jitter([x + (x * .22 + (k - 2) * .02) * t * t, -.2 - t * .85, .31 + .28 * Math.sin(t * 2.6)], .005), h: t * .8, c: m % 2 ? o : g}; }]]);
  },
  embed() {
    const c = [hex('#38d6e0'), hex('#c48bff'), hex('#ff8f6b'), hex('#e9f0f0')], grp = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3], near = [[-.65, .4, .1], [.65, .45, -.1], [-.15, -.65, .2], [.75, -.55, 0]];
    const off = [[-.3, .2, 0], [.25, .25, .1], [-.2, -.25, .2], [.3, -.15, -.2]], pos = grp.map((g, i) => add(near[g], g < 2 ? off[i % 4] : [i % 2 ? .3 : -.28, i % 2 ? .1 : -.08, 0]));
    return build([[.86, () => { const i = R() * 12 | 0; return {p: jitter(pos[i], .17), h: 10 + i, c: c[grp[i]]}; }], [.14, () => ({p: ball(1.5), h: 2, c: hex('#4a5658')})]]);
  },
  agents() {
    const cs = ['#ff6fae', '#ffc44d', '#6fe8c0', '#7aa8ff', '#d7f3ff'].map(hex), at = a => [Math.cos(a) * 1.05, Math.sin(a) * .95, Math.sin(a * 2) * .3];
    return build([[.42, () => { const i = R() * 5 | 0, q = ball(1), n = Math.hypot(...q); return {p: add(at(i / 5 * TAU + 1.57), q.map(v => v / n * .24)), h: i / 5, c: cs[i]}; }],
      [.24, () => { const t = R(); return {p: jitter(at(t * TAU + 1.57), .012), h: t, c: lerp(cs[t * 5 | 0], cs[((t * 5 | 0) + 1) % 5], t * 5 % 1)}; }],
      [.18, () => { const i = R() * 5 | 0, t = R(); return {p: jitter(at(i / 5 * TAU + 1.57).map(v => v * t), .006), h: i / 5 + (1 - t) * .15, c: cs[i]}; }],
      [.16, () => ({p: ball(.3), h: 2, c: hex('#ffffff')})]]);
  },
  bin() {
    const g = hex('#57d98a'), cs = ['#46b4ff', '#ffd23f', '#ff7a59', '#57d98a'].map(hex), rad = y => .55 + (y + .95) * .14;
    const lid = (a, r) => { const x = Math.cos(a) * r, z = Math.sin(a) * r * .8, k = -.95; return [-.7 + (x + .7) * Math.cos(k), .32 - (x + .7) * Math.sin(k), z]; };
    return build([[.3, () => { const a = (R() * 26 | 0) / 26 * TAU, y = rnd(-.95, .25); return {p: jitter([Math.cos(a) * rad(y), y, Math.sin(a) * rad(y) * .8], .006), h: 2, c: g}; }],
      [.16, () => { const a = R() * TAU, y = pick([-.95, .25, .19]); return {p: jitter([Math.cos(a) * rad(y), y, Math.sin(a) * rad(y) * .8], .008), h: 2, c: g}; }],
      [.16, () => ({p: lid(R() * TAU, .74 * (R() < .5 ? 1 : Math.sqrt(R()))), h: 2, c: g})],
      [.24, () => { const i = R() * 9 | 0, t = i / 9; return {p: jitter([.3 - .25 * t + Math.sin(i * 5) * .13, 1.25 - t * 1.5, Math.cos(i * 3) * .16], .085), h: t * .8, c: cs[i % 4]}; }],
      [.14, () => { const i = R() * 4 | 0; return {p: [rnd(-.5, .5), -.9 + i * .2 + rnd(0, .17), rnd(-.35, .35)], h: 2, c: cs[i]}; }]]);
  },
  apple() {
    const red = hex('#ff3b3b'), gr = hex('#b6e04a'), br = hex('#7a4a22'), w = hex('#ffffff');
    return build([[.8, () => {
      const v = Math.acos(rnd(-1, 1)), a = R() * TAU, r = .92 * Math.sin(v) * (1 + .1 * Math.cos(v)), y = .84 * Math.cos(v) - .36 * Math.exp(-r * r * 9) * Math.sign(Math.cos(v)) * (v < 1.57 ? 1 : .5);
      const p = [Math.cos(a) * r, y, Math.sin(a) * r], d = Math.hypot(p[0] - .5, p[1] + .25, p[2] - .62);
      return {p: jitter(p, .008), h: 2, c: d < .27 ? br : lerp(gr, red, Math.min(1, Math.max(0, .5 + p[0] * .7 + Math.sin(a * 9) * .14)))};
    }], [.04, () => { const t = R(); return {p: jitter([t * t * .14, .48 + t * .5, 0], .016), h: 2, c: br}; }],
    [.05, () => { const t = R(), s = rnd(-1, 1) * Math.sin(t * Math.PI) * .12; return {p: [.1 + t * .46, .82 + t * .2 + s, s * .6], h: 2, c: gr}; }],
    // The detector's corner brackets
    [.11, () => { const sx = pick([-1, 1]), sy = pick([-1, 1]), t = R() * .32, f = R() < .5; return {p: jitter([sx * (1.2 - (f ? t : 0)), sy * (1.16 - (f ? 0 : t)), 0], .006), h: R() * .1, c: w}; }]]);
  },
  bars() {
    const a = hex('#5b7cff'), b = hex('#ff9ecb'), H = (i, j) => .22 + .55 * (.5 + .5 * Math.sin(i * .9 + j * 1.3)) + i * .085;
    return build([[1, () => {
      const i = R() * 8 | 0, j = R() * 4 | 0, h = H(i, j), top = R() < .28;
      const p = top ? [rnd(-.1, .1), h, rnd(-.1, .1)] : edgeBox(0, h / 2, 0, .2, h, .2)();
      return {p: [(i - 3.5) * .31 + p[0], p[1] - .75, (j - 1.5) * .36 + p[2]], h: i / 8, c: lerp(a, b, (p[1] / 1.4))};
    }]]);
  },
  dust() { return build([[1, () => ({p: [rnd(-3, 3), rnd(-2, 2), rnd(-1.5, 1)], h: 2, c: hex('#6d7f86')})]]); },
  hello() {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 600; c.height = 220;
    x.font = '700 190px Archivo,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('hello', 300, 105, 580);
    const d = x.getImageData(0, 0, 600, 220).data, on = []; for (let i = 3, k = 0; i < d.length; i += 4, k++) if (d[i] > 128) on.push(k);
    const a = hex('#9fdcff'), b = hex('#ffffff');
    return build([[1, () => { const k = pick(on), px = k % 600, py = k / 600 | 0; return {p: [(px - 300 + R()) / 200, -(py - 110 + R()) / 200, rnd(-.07, .07)], h: px / 600 * .8, c: lerp(a, b, R())}; }]]);
  }
};
// x: sideways position on wide screens (-1..1), dim: brightness, s: size, tilt: resting angle
const look = {net: {x: 0, y: 0, s: 1, c: '#9fdcff', turn: 0, calm: .12}, people: {x: .46, s: .98, y: -.02, c: '#ffb27f', turn: 0}, plc: {x: .45, s: .98, c: '#3dff9a', turn: -.5}, embed: {x: .45, s: .95, c: '#38d6e0', turn: 0}, agents: {x: .46, s: .92, c: '#ffc44d', turn: .2},
  bin: {x: .46, s: .9, c: '#57d98a', turn: .3, y: -.08}, apple: {x: .46, s: .92, c: '#ff6b5e', turn: 0}, bars: {x: .46, s: .95, c: '#a99bff', turn: -.6}, dust: {x: 0, s: 1, dim: .28, c: '#9fdcff', turn: 0}, hello: {x: 0, s: 1.02, y: .3, c: '#9fdcff', turn: 0}};

const calm = n => look[n].calm ?? (n == 'hello' || n == 'dust' ? .4 : 1);
const pulse = {x: 0, y: 0, t: -9}, hits = new Float32Array(12);
window.field = {hits, burst(x, y) { pulse.x = x; pulse.y = y; pulse.t = performance.now() / 1000; wake(); }};
let wake = () => {};

if (gl) {
  const VS = `
  attribute vec4 a,b; attribute vec3 ca,cb; attribute vec3 sd;
  uniform float mx,time,asp,px,dim; uniform vec2 rot,scl; uniform vec4 off; uniform vec2 ms; uniform float mf; uniform vec3 pl; uniform float hit[12];
  varying vec3 col;
  float beat(float h){ if(h>1.5) return 0.; float d=fract(h-time*.22); return exp(-d*d*90.)+exp(-(1.-d)*(1.-d)*90.); }
  float lit(float h){ if(h<9.) return -1.; float r=0.; for(int i=0;i<12;i++) if(abs(h-10.-float(i))<.5) r=hit[i]; return r; }
  vec3 turn(vec3 p,float r){ float c=cos(r),s=sin(r); return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s); }
  void main(){
    float t=clamp(mx*1.7-sd.x*.7,0.,1.); t=t*t*(3.-2.*t);
    float mid=sin(3.14159*t);
    vec3 p=mix(turn(a.xyz,rot.x)*scl.x,turn(b.xyz,rot.y)*scl.y,t);
    p+=mid*.55*vec3(sin(sd.y*40.+p.y*2.),cos(sd.x*37.+p.x*2.),sin(sd.z*31.));
    p+=.007*vec3(sin(time*1.3+sd.y*40.),cos(time*1.1+sd.x*40.),0.);
    float f=3.6/(3.6-p.z);
    vec2 q=p.xy*f*off.zw+off.xy;
    vec2 d=vec2((q.x-ms.x)*asp,q.y-ms.y); float l=length(d)+1e-4;
    float push=mf*exp(-l*l*26.); 
    q+=d/l*push*.17*vec2(1./asp,1.);
    vec2 e=vec2((q.x-pl.x)*asp,q.y-pl.y); float m=length(e)+1e-4, ring=pl.z<2.?exp(-pow((m-pl.z*1.9)*7.,2.))*(1.-pl.z*.5):0.;
    q+=e/m*ring*.09*vec2(1./asp,1.);
    float la=lit(a.w),lb=lit(b.w);
    float ga=la<0.?.34+beat(a.w)*1.1:.2+la*1.25, gb=lb<0.?.34+beat(b.w)*1.1:.2+lb*1.25;
    float g=mix(ga,gb,t)+push*.5+ring*.9;
    col=mix(ca,cb,t)*g*dim*(.55+.6*sd.y)*clamp(f*f*.9,.3,1.6);
    gl_Position=vec4(q,0.,1.);
    gl_PointSize=px*(.75+sd.z*.9)*f*(1.+min(g,1.4)*.35);
  }`, FS = `precision mediump float; varying vec3 col; void main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d)*4.; if(r>1.) discard; gl_FragColor=vec4(col*(1.-r),1.); }`;
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(prog, o); }
  gl.linkProgram(prog); gl.useProgram(prog);
  const U = n => gl.getUniformLocation(prog, n), u = Object.fromEntries('mx time asp px dim rot scl off ms mf pl hit'.split(' ').map(n => [n, U(n)]));
  const A = Object.fromEntries('a b ca cb sd'.split(' ').map(n => [n, gl.getAttribLocation(prog, n)])); Object.values(A).forEach(i => gl.enableVertexAttribArray(i));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 1);
  const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({length: N * 3}, R), gl.STATIC_DRAW); gl.vertexAttribPointer(A.sd, 3, gl.FLOAT, false, 0, 0);
  const bufs = {}, load = n => { if (!bufs[n]) { bufs[n] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufs[n]); gl.bufferData(gl.ARRAY_BUFFER, shapes[n](), gl.STATIC_DRAW); } return bufs[n]; };
  const bind = (n, p, c) => { gl.bindBuffer(gl.ARRAY_BUFFER, load(n)); gl.vertexAttribPointer(p, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(c, 3, gl.FLOAT, false, 28, 16); };

  let W, H, wide, cur = -1, mouse = [9, 9], mt = [9, 9], force = 0, ft = 0, tops = [], last = 0, queued = false;
  const seen = new Float32Array(12);
  const measure = () => { const dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; wide = W > 800; canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform1f(u.px, dpr * (wide ? Math.max(1.7, H / 430) : 1.7)); tops = sections.map(s => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.height]; }); { // Hang the network off the photo's left edge, wherever the layout puts it.
    const g = document.getElementById('gen').getBoundingClientRect(), asp = W / H, size = wide ? Math.min(.62, .36 * asp) : Math.min(.4, asp * .6), l = look.net;
    l.s = wide ? Math.min(1, (g.left - 24) / W * 2 / (3 * size / asp)) : .72; const top = g.top + scrollY, name = document.querySelector('h1').getBoundingClientRect().top + scrollY; l.y = 1 - (wide ? (top + name) / 2 : top + g.height * .45) / H * 2; if (wide) l.s = Math.min(l.s, (name - top) / (H * .58 * size)); l.x = g.left / W * 2 - 1 - 1.5 * l.s * size / asp; } wake(); };
  // Position along the page as a section number: 2.0 is resting on section 2, 2.5 is halfway to section 3.
  const where = () => { const y = scrollY + H * .5; for (let i = 0; i < tops.length - 1; i++) { const edge = tops[i][0] + tops[i][1]; if (y < edge + H * .32) return i + Math.max(0, Math.min(1, (y - edge + H * .32) / (H * .64))); } return tops.length - 1; };
  const titles = sections.map(s => s.classList.contains('act') && !s.matches('.hero,.end,#research') ? s.querySelector('h2') : null);
  function frame(ms) {
    queued = false; const now = ms / 1000, dt = Math.min(.05, now - last); last = now;
    const target = where(); cur = cur < 0 || still ? (still ? Math.round(target) : target) : cur + (target - cur) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - cur) < .0005) cur = still ? Math.round(target) : target;
    const i = Math.min(sections.length - 2, Math.floor(cur)), k = cur - i, na = sections[i].dataset.shape, nb = sections[i + 1].dataset.shape, la = look[na], lb = look[nb], e = k * k * (3 - 2 * k), mix = f => f(la) + (f(lb) - f(la)) * e;
    mouse = mouse.map((v, j) => mt[j] === 9 || v === 9 ? mt[j] : v + (mt[j] - v) * .16); force += (ft - force) * .08;
    for (let j = 0; j < 12; j++) seen[j] += (hits[j] - seen[j]) * (still ? 1 : .09);
    const asp = W / H, size = wide ? Math.min(.62, .36 * asp) : Math.min(.4, asp * .6), sway = still ? 0 : Math.sin(now * .25) * .28 + (mouse[0] < 9 ? mouse[0] * .25 : 0);
    bind(na, A.a, A.ca); bind(nb, A.b, A.cb);
    gl.uniform1f(u.mx, k); gl.uniform1f(u.time, still ? .4 : now); gl.uniform1f(u.asp, asp); gl.uniform1f(u.dim, mix(l => l.dim ?? 1) * 1);
    gl.uniform2f(u.rot, la.turn + sway * calm(na), lb.turn + sway * calm(nb)); gl.uniform2f(u.scl, la.s, lb.s);
    gl.uniform4f(u.off, wide ? mix(l => l.x) : mix(l => l === look.net ? l.x : 0), wide ? mix(l => l.y || 0) : mix(l => l === look.net ? l.y : l.dim ? 0 : .5), size / asp, size);
    gl.uniform2f(u.ms, mouse[0], mouse[1]); gl.uniform1f(u.mf, still ? 0 : force); gl.uniform3f(u.pl, pulse.x, pulse.y, still ? 9 : now - pulse.t); gl.uniform1fv(u.hit, seen);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, N);
    titles.forEach((h, j) => { if (h && Math.abs(j - cur) < 1.2) h.style.setProperty('--w', (still ? 125 : 125 - 63 * Math.min(1, Math.abs(j - cur) * 1.6)) + '%'); });
    sections[Math.round(cur)].style.setProperty('--c', look[sections[Math.round(cur)].dataset.shape].c);
    if (!still && !document.hidden) wake();
  }
  wake = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  sections.forEach(s => s.style.setProperty('--c', look[s.dataset.shape].c));
  addEventListener('resize', measure); addEventListener('load', measure); new ResizeObserver(measure).observe(document.querySelector('main'));
  addEventListener('scroll', wake, {passive: true}); document.addEventListener('visibilitychange', wake);
  const ndc = e => [e.clientX / W * 2 - 1, 1 - e.clientY / H * 2];
  addEventListener('pointermove', e => { mt = ndc(e); ft = 1; wake(); }, {passive: true});
  addEventListener('pointerdown', e => field.burst(...ndc(e)), {passive: true});
  document.documentElement.addEventListener('pointerleave', () => ft = 0); addEventListener('pointerup', e => { if (e.pointerType != 'mouse') ft = 0; }); addEventListener('pointercancel', () => ft = 0);
  measure();
  document.fonts?.load('700 190px Archivo').then(() => { delete bufs.hello; wake(); });
  // Build the remaining shapes while the browser is idle, so scrolling never waits for one.
  const rest = Object.keys(shapes).filter(n => n != 'hello'), next = () => { const n = rest.shift(); if (n) { load(n); setTimeout(next, 60); } }; setTimeout(next, 300);
} else canvas.remove();
}
