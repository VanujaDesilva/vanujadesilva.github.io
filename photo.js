// The welcome photo starts as noise and sharpens step by step, the way a diffusion model makes an image.
// The real photo sits underneath, so it always ends (or falls back to) the untouched original.
{
const box = document.getElementById('gen'), img = box.querySelector('img'), cv = document.createElement('canvas');
const gl = !matchMedia('(prefers-reduced-motion:reduce)').matches && cv.getContext('webgl', {premultipliedAlpha: true});
if (gl) {
  img.style.opacity = 0; cv.setAttribute('aria-hidden', 'true');
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}', FS = `precision highp float;
  uniform sampler2D t; uniform vec2 res,ms; uniform float n,lens,dpr,seed;
  vec3 hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
  void main(){
    vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/dpr, r=res/dpr;
    float d=distance(px,ms)/r.x, a=max(n,lens*.62*exp(-d*d*42.));
    float s=exp2(floor(1.5+a*3.6)); vec2 c=floor(px/s), l=fract(px/s)-.5;
    vec3 im=texture2D(t,(c+.5)*s/r).rgb, no=hash(c+seed*17.);
    no=mix(vec3(dot(no,vec3(.33))),no,.55)*vec3(.55,.85,1.05);
    vec3 col=mix(im,no*no*1.1,smoothstep(.3,1.,a));
    col*=mix(1.,smoothstep(.5,.36,length(l)),smoothstep(.12,.4,a));
    float al=smoothstep(.015,.12,a); gl_FragColor=vec4(col*al,al);
  }`;
  const pr = gl.createProgram();
  for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n), U = Object.fromEntries('res ms n lens dpr seed'.split(' ').map(n => [n, u(n)]));
  const STEPS = 22, TIME = 2600; let t0 = 0, lens = 0, want = 0, m = [0, 0], busy = false, dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = box.clientWidth * dpr; cv.height = box.clientHeight * dpr; gl.viewport(0, 0, cv.width, cv.height); go(); };
  function draw(now) {
    busy = false; const k = Math.min(1, (now - t0) / TIME), step = Math.floor(k * STEPS), n = Math.pow(1 - step / STEPS, 1.25);
    lens += (want - lens) * .12; if (Math.abs(want - lens) < .004) lens = want;
    gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.ms, ...m); gl.uniform1f(U.n, n); gl.uniform1f(U.lens, k < 1 ? 0 : lens); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.seed, k < 1 ? step : Math.floor(now / 110) % 50);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); img.style.opacity = 1;
    if (k < 1 || lens > 0) go();
  }
  const go = () => { if (!busy && t0) { busy = true; requestAnimationFrame(draw); } };
  const replay = () => { t0 = performance.now(); go(); };
  const start = () => { try { gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); box.append(cv); t0 = performance.now(); size(); new ResizeObserver(size).observe(box); } catch { img.style.opacity = 1; } };
  if (img.complete && img.naturalWidth) start(); else { img.addEventListener('load', start, {once: true}); img.addEventListener('error', () => img.style.opacity = 1); }
  box.addEventListener('pointermove', e => { if (e.pointerType != 'mouse') return; const r = box.getBoundingClientRect(); m = [e.clientX - r.left, e.clientY - r.top]; want = 1; go(); });
  box.addEventListener('pointerleave', () => { want = 0; go(); });
  box.addEventListener('click', replay);
}
}
