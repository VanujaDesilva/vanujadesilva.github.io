// A miniature of PLCPilot's search order: hazard check, brand filter, blended search, hand-off.
{
const NOTES = [
  ['siemens', 'S7-1200: ERROR light flashing red', 'The CPU has found an error, such as a bad memory card or a hardware setup that does not match. Read the diagnostics buffer first.'],
  ['siemens', 'S7-300: SF light on', 'Group fault: hardware, firmware, program or parameter error. Open the diagnostics buffer to see which.'],
  ['siemens', 'BF light flashing: bus fault', 'The PROFIBUS or PROFINET network has lost a device. Check cable, connectors, termination and station address or name.'],
  ['siemens', 'S7-1200: MAINT light on', 'The CPU is asking for maintenance. Check the diagnostics buffer and look for forced values.'],
  ['allen-bradley', 'ControlLogix: OK light flashing red', 'Usually a recoverable major fault. Go online, read the major fault tab, fix the cause, then clear it.'],
  ['allen-bradley', 'BAT light on: battery low', 'The battery is low or missing, so the program can be lost at power off. Back up the program before replacing it.'],
  ['allen-bradley', 'I/O light flashing green', 'One or more modules in the I/O configuration are not responding. Look for the module marked with a warning.'],
  ['allen-bradley', 'Major fault type 4, code 20', 'An array index is out of range. Find the instruction named in the fault and check the value of its index tag.'],
  ['mitsubishi', 'FX3: ERROR light flashing', 'Program error, such as a parameter, syntax or circuit fault. Run the PLC diagnostics to get the error code.'],
  ['mitsubishi', 'FX3: ERROR light on steadily', 'CPU error or watchdog timeout. The scan may be too long, so check for loops and heavy routines.'],
  ['general', 'No lights: the PLC has no power', 'Dead controller. Check the incoming supply, the fuse and the 24 V output for an overload.'],
  ['general', 'Analog reading jumps or drifts', 'Often electrical noise on the sensor signal. Check the shield is grounded at one end and routed away from motor cables.']
];
const BRANDS = {siemens: ['siemens', 's7', 'simatic'], 'allen-bradley': ['allen', 'bradley', 'rockwell', 'controllogix', 'compactlogix'], mitsubishi: ['mitsubishi', 'fx3', 'fx', 'melsec']};
const OTHERS = ['omron', 'schneider', 'delta', 'abb', 'beckhoff', 'keyence', 'fanuc', 'panasonic', 'hitachi', 'ls'];
const LABEL = {siemens: 'Siemens', 'allen-bradley': 'Allen-Bradley', mitsubishi: 'Mitsubishi', general: 'General'};
const HAZARD = /\b(smok\w*|burn\w*|fire|spark\w*|shock\w*|arc\w*|melt\w*|smell\w*|wire|wiring|live|voltage|power)\b/;
const STOP = new Set('a an the is are was it its my on in of to and or i we has have had not no does do with be that this when at for from what why how plc keeps shows showing there'.split(' '));
const SAME = {led: 'light', lamp: 'light', leds: 'light', lights: 'light', blinking: 'flashing', blinks: 'flashing', blink: 'flashing', flashes: 'flashing', flash: 'flashing', solid: 'steadily', steady: 'steadily', noisy: 'noise', noise: 'noise', network: 'bus', profinet: 'bus', dead: 'power', batt: 'battery', unstable: 'jumps', jumping: 'jumps', analogue: 'analog', sensor: 'analog'};
const words = s => (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w)).map(w => SAME[w] || w);
const grams = s => { const m = new Map(), t = ' ' + words(s).join(' ') + ' '; for (let i = 0; i < t.length - 2; i++) { const g = t.substr(i, 3); m.set(g, (m.get(g) || 0) + 1); } return m; };
const cosine = (a, b) => { let d = 0, x = 0, y = 0; for (const [k, v] of a) { x += v * v; d += v * (b.get(k) || 0); } for (const v of b.values()) y += v * v; return x && y ? d / Math.sqrt(x * y) : 0; };
const docs = NOTES.map(([b, t, d]) => { const w = words(`${b} ${t} ${t} ${d}`); return {w, g: grams(`${b} ${t}`), tf: w.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())}; });
const avg = docs.reduce((s, d) => s + d.w.length, 0) / docs.length;
const idf = w => { const n = docs.filter(d => d.tf.has(w)).length; return Math.log(1 + (docs.length - n + .5) / (n + .5)); };

function search(q) {
  const qw = [...new Set(words(q))], raw = q.toLowerCase().match(/[a-z0-9]+/g) || [], qg = grams(q);
  const brand = Object.keys(BRANDS).find(b => BRANDS[b].some(a => raw.includes(a))), foreign = OTHERS.find(b => raw.includes(b));
  const total = qw.reduce((s, w) => s + idf(w), 0) || 1;
  const rows = docs.map((d, i) => {
    const bm = qw.reduce((s, w) => { const f = d.tf.get(w) || 0; return s + idf(w) * f * 2.2 / (f + 1.2 * (.25 + .75 * d.w.length / avg)); }, 0);
    return {i, bm: Math.min(1, bm / (total * 1.35)), vec: Math.min(1, cosine(qg, d.g) * 1.3), ok: !brand || NOTES[i][0] == brand || NOTES[i][0] == 'general'};
  }).filter(r => r.ok).map(r => ({...r, score: .7 * r.vec + .3 * r.bm})).sort((a, b) => b.score - a.score).slice(0, 3);
  return {rows, brand, foreign, hazard: HAZARD.test(q.toLowerCase()), sure: foreign ? Math.min(.46, rows[0].score) : rows[0].score};
}
const $ = id => document.getElementById(id), make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const pc = v => Math.round(v * 100) + '%';
function run(burst) {
  const q = $('q').value.trim(), out = $('out'); out.replaceChildren(); window.field.hits.fill(0);
  if (!words(q).length) { out.append(make('p', 'Type a symptom, such as a light that is flashing or a reading that jumps.', 'verdict')); return; }
  const r = search(q);
  if (r.hazard) out.append(make('p', 'Possible electrical hazard. Isolate and lock out the power before you open the panel.', 'warn'));
  if (r.sure < .5) out.append(make('p', r.foreign ? `I have no manuals for that brand. At ${pc(r.sure)} confidence, this goes to a specialist.` : `Only ${pc(r.sure)} confident, so this goes to a specialist. The closest notes are below.`, 'verdict'));
  else out.append(make('p', `${pc(r.sure)} confident${r.brand ? `, searching ${LABEL[r.brand]} notes only` : ''}.`, 'verdict'));
  r.rows.filter(x => x.score > .08).forEach((x, k) => {
    const [b, t, d] = NOTES[x.i], e = make('div', '', 'hit'), h = make('b'), bar = make('div', '', 'bar'), i1 = make('i'), i2 = make('i');
    h.append(make('div', t), make('span', pc(x.score))); i1.style.width = x.vec * 70 + '%'; i2.style.width = x.bm * 30 + '%'; bar.append(i1, i2);
    e.append(h); if (!k) e.append(make('p', d)); e.append(bar); out.append(e); window.field.hits[x.i] = [1, .45, .25][k];
  });
  if (burst) window.field.burst(innerWidth > 800 ? .45 : 0, innerWidth > 800 ? 0 : .5);
}
let wait; $('q').addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => run(true), 260); });
$('f').addEventListener('submit', e => { e.preventDefault(); run(true); });
for (const t of ['allen bradley battery light and a burning smell', 'analog sensor reading jumps', 'omron cpu error']) { const b = make('button', t); b.type = 'button'; b.onclick = () => { $('q').value = t; run(true); }; $('eg').append(b); }
run(false);
}
