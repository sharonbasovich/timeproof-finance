// The first screen: a tower of gold bars, one per test month, held up by light
// leaking back from the future. Every bar, arrow and score comes from audit().
// Tap a month beyond the wall to change how it ended: a leaking model changes its
// answer to match, and the honest model can't notice.
import { SAMPLE, audit } from './engine.mjs';
import { flip, edited, moved } from './whatif.mjs';
import * as T from './vendor/three.bundle.min.js';

const $ = s => document.querySelector(s);
const stage = $('#stage'), canvas = $('#scene'), cutBtn = $('#cut'), said = $('#said'), flat = $('#flat');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const UP = n => (n === 1 ? 'Up' : 'Down');
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const names = list => { const n = list.map(i => MONTHS[i]); return n.length > 2 ? n.length + ' months' : n.join(' and '); };

// ---------- state shared by the 3D scene and the flat fallback ----------
let rows = SAMPLE, end = 5, data = audit(rows, end), isCut = false, auto = !still.matches, view = null, chips = [];

function say(text) { said.textContent = text; said.classList.remove('new'); void said.offsetWidth; said.classList.add('new'); }
function announce() {
  const { tally: t, n, vote } = data;
  say(isCut
    ? `Leak cut. The honest model scores ${t.timely} of ${n}. “Always guess ${UP(vote)}” scores ${t.baseline} of ${n}.`
    : `Leak open. The leaking model scores ${t.leaked} of ${n}.`);
}
// Change how some months ended, then report what each model did about it.
function change(list) {
  auto = false;
  const before = data; rows = flip(rows, list); data = audit(rows, end);
  document.dispatchEvent(new CustomEvent('timeproof:rows', { detail: rows }));
  const shown = list.filter(i => i > end), rule = isCut ? 'timely' : 'leaked', turned = moved(before, data, rule);
  view?.change(shown); label();
  if (!shown.length) return;
  const who = isCut ? 'The honest model' : 'The leaking model', all = turned.length === shown.length;
  const did = !turned.length ? `${who} kept every guess.` : all && turned.length === 1 ? `${who} flipped with it.` : all ? `${who} copied all ${turned.length}.` : `${who} changed ${turned.length} guesses.`;
  say(`You flipped ${names(shown)}. ${did} ${before.tally[rule] === data.tally[rule] ? 'Still' : 'Now'} ${data.tally[rule]} of ${data.n}.`);
}
// Words and buttons that follow the data: the cutoff, the undo, one button a month for keyboards and the flat view.
function label() {
  $('#trained').textContent = 'Trained to ' + MONTHS[end];
  const mine = edited(rows, SAMPLE), seen = mine.filter(i => i > end);
  stage.classList.toggle('is-mine', mine.length > 0); $('#undo').hidden = !mine.length; $('#hint').textContent = mine.length ? `You flipped ${names(mine)}.` : 'Tap a month to flip it.';
  $('#edited').hidden = !mine.length; $('#edited').textContent = mine.length ? `You flipped how ${mine.map(i => MONTHS[i]).join(', ')} ended. The scores and rows below use your version.` : '';
  if (chips.length !== data.n || Number(chips[0].dataset.month) !== end + 1) {
    chips = data.pairs.map(r => { const b = document.createElement('button'); b.type = 'button'; b.dataset.month = r.i; b.addEventListener('click', () => change([r.i])); b.addEventListener('focus', () => view?.point(r.i)); b.addEventListener('blur', () => view?.point(-1)); return b; });
    $('#months').replaceChildren(...chips);
  }
  data.pairs.forEach((r, k) => { chips[k].textContent = `${r.month} ${r.outcome ? '▲' : '▼'}`; chips[k].setAttribute('aria-label', `${MONTHS[r.i]} ended ${UP(r.outcome)}. Flip it.`); chips[k].classList.toggle('mine', seen.includes(r.i)); });
}
function setCut(next, byHand = true) {
  if (byHand) auto = false;
  isCut = next;
  cutBtn.textContent = isCut ? 'Let it leak' : 'Cut the leak';
  stage.classList.toggle('is-cut', isCut);
  view?.cut(isCut);
  if (byHand) announce();
}
cutBtn.addEventListener('click', () => setCut(!isCut));
canvas.addEventListener('click', e => { const i = view?.at?.(e) ?? -1; if (i >= 0) change([i]); else setCut(!isCut); });
flat.addEventListener('click', () => setCut(!isCut));
$('#shuffle').addEventListener('click', () => {
  const all = data.pairs.map(r => r.i); let pick = all.filter(() => Math.random() < 0.55);
  if (pick.length < 2) pick = all.slice(0, 2);
  change(pick);
});
$('#undo').addEventListener('click', () => { const mine = edited(rows, SAMPLE); change(mine); say(`Back to the sample data. ${isCut ? 'The honest model' : 'The leaking model'} scores ${data.tally[isCut ? 'timely' : 'leaked']} of ${data.n}.`); });
for (const type of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(type, () => { auto = false; }, { passive: true });
document.querySelectorAll('button[data-end]').forEach(b => b.addEventListener('click', () => {
  auto = false; end = Number(b.dataset.end); data = audit(rows, end); view?.load(); label(); announce();
}));
// the strip of months works like a slider too
$('.strip').addEventListener('pointermove', e => { if (!e.buttons) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.strip button'); if (b && Number(b.dataset.end) !== end) b.click(); });
label();

// ---------- flat version, same numbers: shown while a slow machine loads the 3D, and for good without WebGL ----------
function flatView() {
  const draw = () => {
    const kept = r => !isCut || r.timely === r.outcome;
    const score = isCut ? data.tally.timely : data.tally.leaked;
    flat.style.setProperty('--n', data.n); flat.style.setProperty('--base', data.tally.baseline);
    flat.innerHTML = `<div class="flat-score">${score}/${data.n}</div><div class="flat-tower"><div class="flat-tag">the model's guesses</div>` +
      data.pairs.map(r => `<div class="bar${kept(r) ? '' : ' gone'}">${r.month} ${(isCut ? r.timely : r.leaked) ? '▲' : '▼'}</div>`).reverse().join('') +
      `<div class="flat-line">${data.tally.baseline}/${data.n} always guess ${UP(data.vote)}</div></div>`;
  };
  flat.hidden = false; draw();
  return { cut: draw, load: draw, change: draw, point() {} };
}

// ---------- 3D ----------
const W = 3.1, H = 0.82, D = 1.55, TAPER = 0.13, BASE = 0.62, G = 24, TC = 1.7;
const GOLD = new T.Color('#ffb52e'), LEAD = new T.Color('#7d838f'), ICE = new T.Color('#8fdcff'), MINE = new T.Color('#ff9a4a');
const FONT = (wt, px, wd = 125) => `${wt} ${px}px Archivo`;

function paint(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fontStretch = 'expanded'; fn(g, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function arrow(g, x, y, s, up) {
  const d = up ? 1 : -1;
  g.beginPath(); g.moveTo(x, y - d * s); g.lineTo(x + s, y + d * s * 0.05); g.lineTo(x + s * 0.42, y + d * s * 0.05);
  g.lineTo(x + s * 0.42, y + d * s); g.lineTo(x - s * 0.42, y + d * s); g.lineTo(x - s * 0.42, y + d * s * 0.05);
  g.lineTo(x - s, y + d * s * 0.05); g.closePath(); g.fill();
}

function threeView() {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 90);
  scene.fog = new T.FogExp2('#07080c', 0.026);
  scene.background = paint(16, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#040508'); s.addColorStop(0.42, '#0b0f17'); s.addColorStop(0.56, '#10151f'); s.addColorStop(0.6, '#07080c'); s.addColorStop(1, '#040406');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  });

  // A little photo studio, only seen as reflections in the metal.
  {
    const studio = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
    const lamp = (c, k, p, s) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(...p); m.scale.set(...s); studio.add(m); };
    lamp('#0a0a0d', 1, [0, 0, 0], [-40, -40, -40]);
    lamp('#9db7d0', 3, [-13, 5, -13], [9, 9, 0.4]); lamp('#fff1d6', 4.5, [-6, 11, 9], [12, 0.4, 3.5]); lamp('#ffe2b0', 5, [-14, 3, 6], [0.4, 9, 2]);
    lamp('#dcecff', 3, [14, 5, 0], [0.4, 9, 5]); lamp('#fff3dc', 1.5, [-5, 1, 18], [13, 5, 0.4]); lamp('#ffffff', 7, [-3, 3.4, 17], [16, 0.5, 0.4]); lamp('#ffd9a0', 4, [6, -2.5, 17], [10, 0.5, 0.4]);
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(studio, 0.02).texture; pm.dispose();
  }
  const key = new T.SpotLight('#fff0d8', 620, 40, 0.5, 0.7, 2); key.position.set(-7, 13, 10); key.target.position.set(0, 1.5, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key, key.target);
  const leakLight = new T.PointLight('#e6f5ff', 0, 12, 1.8), ahead = new T.PointLight('#4db4ff', 60, 22, 1.7); scene.add(leakLight, ahead);

  // Everything standing on the floor is drawn twice: once upright, once mirrored under a dark glossy floor.
  const real = new T.Group(), mirror = new T.Group(); mirror.scale.y = -1; scene.add(real, mirror);
  const floor = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardMaterial({ color: '#2a2e38', roughness: 0.62, metalness: 0.2, transparent: true, opacity: 0.86, envMapIntensity: 0.12 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const pair = (make) => { const a = make(), b = make(); b.traverse(o => { o.castShadow = false; if (o.material?.transparent && o.material.color) o.material.color.multiplyScalar(0.3); }); real.add(a); mirror.add(b); return [a, b]; };

  const barGeo = new T.RoundedBoxGeometry(W, H - 0.02, D, 4, 0.07);
  { const p = barGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - TAPER * (p.getY(i) / H + 0.5); p.setX(i, p.getX(i) * (1 - (1 - k) * 0.6)); p.setZ(i, p.getZ(i) * k); } barGeo.computeVertexNormals(); }
  const plain = new T.PlaneGeometry(1, 1);

  // --- wall of time ---
  const wall = new T.Group(); scene.add(wall);
  const glass = new T.Mesh(new T.BoxGeometry(0.1, 9, 8.4), new T.MeshStandardMaterial({ color: '#7fc9f2', transparent: true, opacity: 0.09, roughness: 0.08, metalness: 0.1, envMapIntensity: 1.4, depthWrite: false }));
  const edgeMat = new T.MeshBasicMaterial({ color: ICE.clone().multiplyScalar(1.5) });
  const edge = new T.Mesh(new T.BoxGeometry(0.05, 9, 0.05), edgeMat), foot = new T.Mesh(new T.BoxGeometry(0.05, 0.03, 8.4), edgeMat);
  glass.position.set(0, 4.5, -2.4); edge.position.set(0, 4.5, 1.8); foot.position.set(0, 0.03, -2.4);
  const shutter = new T.Group();
  const plate = new T.Mesh(new T.BoxGeometry(0.34, 9, 8.6), new T.MeshStandardMaterial({ color: '#6f7887', roughness: 0.38, metalness: 0.9, envMapIntensity: 1.1 }));
  plate.position.set(0, 4.5, -2.4); plate.castShadow = true;
  const lip = new T.Mesh(new T.BoxGeometry(0.42, 0.07, 8.7), new T.MeshBasicMaterial({ color: new T.Color('#ff7a2e').multiplyScalar(2) })); lip.position.set(0, 0.05, -2.4);
  shutter.add(plate, lip);
  for (let i = 1; i < 6; i++) { const rib = new T.Mesh(new T.BoxGeometry(0.44, 0.07, 8.62), plate.material); rib.position.set(0, i * 1.6 - 0.8, -2.4); shutter.add(rib); }
  const dateTex = {}, dateSign = new T.Mesh(plain, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  dateSign.rotation.y = -Math.PI / 2; dateSign.position.set(-0.24, 6.25, -1.2); dateSign.scale.set(5.1, 1.0, 1); dateSign.renderOrder = 2; dateSign.material.color.copy(ICE);
  wall.add(glass, edge, foot, shutter, dateSign);
  const glint = new T.Mesh(plain, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, map: paint(256, 256, g => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(0.12, '#c9efff'); r.addColorStop(0.35, '#2b78a8'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  }) })); scene.add(glint);

  // --- light from the future ---
  const beamMat = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uHead: { value: 0 }, uTail: { value: 0 }, uK: { value: 1 }, uP: { value: -1 }, uC: { value: ICE.clone() } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float uT,uHead,uTail,uK,uP;uniform vec3 uC;
      void main(){float e=abs(v.y-.5)*2.;float body=pow(1.-e,1.4);float core=smoothstep(.22,0.,e);
      float run=.62+.38*sin(v.x*16.-uT*13.)*sin(v.x*7.-uT*8.+1.7);
      float on=smoothstep(uHead,uHead-.12,v.x)*smoothstep(uTail-.1,uTail+.02,v.x);
      float a=on*uK*(body*.42*run+core*.9);float p=exp(-pow((v.x-uP)*7.,2.))*(body*1.6+core)*step(-.5,uP);
      gl_FragColor=vec4(uC*a*1.35+vec3(core*on*uK*.35)+vec3(1.,.55,.2)*p*2.4,min(1.,a+p));}`,
  });
  const ribbon = (a, b, wa, wb) => {
    const g = new T.BufferGeometry(), p = [], uv = [], ix = [], S = 40, q = new T.Vector3();
    for (let i = 0; i <= S; i++) { const t = i / S, w = mix(wa, wb, t); q.lerpVectors(a, b, t); p.push(q.x, q.y + w, q.z, q.x, q.y - w, q.z); uv.push(t, 1, t, 0); if (i < S) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  };

  // --- score and guess line ---
  const scoreTex = paint(1024, 460, () => {}), labelTex = paint(1024, 110, () => {}), scoreParts = pair(() => {
    const s = new T.Group();
    for (let i = 0; i < 9; i++) { const front = i === 8; const m = new T.Mesh(plain, new T.MeshBasicMaterial({ map: scoreTex, transparent: true, alphaTest: front ? 0.02 : 0.5, depthWrite: !front })); m.position.z = i * 0.035; m.userData.front = front; s.add(m); }
    const l = new T.Mesh(plain, new T.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false })); l.userData.front = true; l.position.set(0, -0.62, 0.3); l.scale.set(1, 0.2, 1); s.add(l); return s;
  });
  let shown = '';
  const drawScore = (hits, caption) => {
    const id = hits + '/' + data.n + caption; if (id === shown) return; shown = id;
    const c = scoreTex.image, g = c.getContext('2d'); g.clearRect(0, 0, 1024, 460); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (const [v, x] of [[hits, 250], [data.n, 774]]) { g.font = FONT(900, 430); g.save(); g.translate(x, 0); g.scale(Math.min(1, 440 / g.measureText(v).width), 1); g.fillText(v, 0, 410); g.restore(); } g.font = FONT(500, 400); g.save(); g.globalAlpha = 0.6; g.fillText('/', 512, 400); g.restore();
    scoreTex.needsUpdate = true;
    const l = labelTex.image.getContext('2d'); l.clearRect(0, 0, 1024, 110); l.fillStyle = '#fff'; l.textAlign = 'center'; l.font = FONT(700, 84); l.fillText(caption, 512, 82); labelTex.needsUpdate = true;
  };
  const line = new T.Mesh(new T.BoxGeometry(1, 0.04, 0.04), new T.MeshBasicMaterial({ transparent: true })); scene.add(line);
  const lineSign = new T.Mesh(plain, new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); scene.add(lineSign);

  // --- which blocks are guesses, and which are what really happened ---
  const words = (text, w, color) => {
    const m = new T.Mesh(plain, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color, map: paint(w, 120 * text.length, (c, _, h) => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = FONT(700, 92); text.forEach((s, i) => { c.save(); c.translate(w / 2, 120 * (i + 0.5)); const k = Math.min(1, (w - 16) / c.measureText(s).width); c.scale(k, k); c.fillText(s, 0, 4); c.restore(); }); }) }));
    m.renderOrder = 5; scene.add(m); return m;
  };
  const guessTag = words(["the model's guesses"], 1100, '#ffc04a'), truthTag = words(['what really', 'happened'], 640, ICE);

  // --- sparks and dust ---
  const N = 420, dots = new T.BufferGeometry(), vel = new Float32Array(N * 3), pos = new Float32Array(N * 3), born = new Float32Array(N).fill(-99), tint = new Float32Array(N * 3);
  dots.setAttribute('position', new T.BufferAttribute(pos, 3)); dots.setAttribute('vel', new T.BufferAttribute(vel, 3)); dots.setAttribute('born', new T.BufferAttribute(born, 1)); dots.setAttribute('tint', new T.BufferAttribute(tint, 3));
  const dotMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: 1 } },
    vertexShader: `attribute vec3 vel,tint;attribute float born;uniform float uT,uS;varying vec3 c;varying float a;void main(){float t=uT-born;vec3 p=position+vel*t*(1.-.22*t);p.y=abs(p.y-6.*t*t*.9);a=t<0.||t>1.3?0.:1.-t/1.3;c=tint;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uS*a/-m.z;}`,
    fragmentShader: 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*a*2.2*smoothstep(.5,0.,d),1.);}' });
  const sparks = new T.Points(dots, dotMat); sparks.frustumCulled = false; scene.add(sparks);
  let nextDot = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const burst = (x, y, z, n, c, power, dir = 0) => {
    for (let i = 0; i < n; i++) { const k = nextDot++ % N, an = rnd() * 6.283, s = power * (0.25 + rnd()); pos.set([x, y, z], k * 3); vel.set([Math.cos(an) * s + dir * power, rnd() * s * 1.1 + 0.6, Math.sin(an) * s], k * 3); born[k] = clock; tint.set([c.r, c.g, c.b], k * 3); }
    for (const a of ['position', 'vel', 'born', 'tint']) dots.attributes[a].needsUpdate = true;
  };
  const dustGeo = new T.BufferGeometry(); dustGeo.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 70 }, () => [rnd() * 9 - 1, rnd() * 7, rnd() * 8 - 5]).flat(), 3));
  const dustMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: 1 } },
    vertexShader: 'uniform float uT,uS;varying float a;void main(){vec3 p=position;p.y=mod(p.y+uT*.08,7.);p.x+=sin(uT*.2+position.z*3.)*.3;a=.25+.25*sin(uT+position.x*9.);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uS*.2/-m.z;}',
    fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.8,.85,1.)*a*smoothstep(.5,0.,d),1.);}' });
  const dust = new T.Points(dustGeo, dustMat); dust.frustumCulled = false; scene.add(dust);

  // ---------- layout ----------
  let tall = false, aim = new T.Vector3(), eye = new T.Vector3(), hole = new T.Vector3(), scale = 1;
  const pillarAt = i => tall ? new T.Vector3(3.35 + i * 0.7, 0, -2.2 - i * 1.6) : new T.Vector3(4.5 + i * 1.22, 0, 0.3 - i * 1.5);
  // where fallen bars come to rest: x, z, turn, how many already lie underneath
  const L = l => tall ? [-0.9, 2.5, 0.2 - l * 0.09, l] : [-3.75, 1.6, 0.2 - l * 0.07, l], C = tall ? [2.6, 2.6, -0.3, 0] : [0.1, 2.02, -0.05, 0], P = l => tall ? [2.5, 2.55, l % 2 ? 0.05 : -0.3, l] : [3.7, 2.58, l % 2 ? 0.02 : -0.3, l];
  const PILE = [L(0), C, P(0), P(1), L(1), P(2), L(2), P(3), L(3), P(4)], LOW = [C, P(0), P(1), L(0), L(1), P(2), L(2), P(3), L(3), P(4)];
  const restSpots = () => (roomy() || tall ? PILE : LOW);
  const top = n => BASE + n * H;

  let bars = [], beams = [], built = [], signs = [], pillars = [];
  const wipe = () => { for (const o of built) { o.parent?.remove(o); o.traverse(m => { m.geometry && m.geometry !== barGeo && m.geometry !== plain && m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); } built = []; bars = []; beams = []; signs = []; pillars = []; };
  const stand = make => { const p = pair(make); built.push(...p); return p; };
  const sign = (tex, w, h, color = '#fff') => { const m = new T.Mesh(plain, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color })); m.scale.set(w, h, 1); return m; };

  // which bars the honest model keeps, and where the rest go
  function arrange() {
    let gap = 0, fake = 0;
    bars.forEach((b, k) => { const r = b.r = data.pairs[k]; b.hit = r.timely === r.outcome; b.drop = b.hit ? gap : 0; b.spot = b.hit ? -1 : fake; b.wait = b.hit ? 0.15 : fake * 0.055 + (fake === 3 ? 0.04 : 0); if (!b.hit) { gap++; fake++; } });
  }
  const barFace = (c, w, h, name, up) => {
    c.clearRect(0, 0, w, h); c.textBaseline = 'middle'; c.font = FONT(850, 176); const ink = (col, dy) => { c.fillStyle = col; c.fillText(name, 60, h / 2 + 12 + dy); arrow(c, 872, h / 2 + dy, 72, up === 1); };
    ink('rgba(255,240,200,.75)', 4); ink('#2b1700', 0);
  };
  const monthFace = (c, w, h, name, up) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; arrow(c, w / 2, 318, 132, up === 1); c.textAlign = 'center'; c.font = FONT(800, 136); c.fillText(name, w / 2, 128); };
  const repaint = (mesh, face, name, up) => { const t = mesh.material.map, c = t.image; const g = c.getContext('2d'); g.fontStretch = 'expanded'; face(g, c.width, c.height, name, up); t.needsUpdate = true; };
  let lineY = 0, guess = '';
  function drawGuess() {
    const id = data.tally.baseline + '/' + data.n + data.vote + tall; if (id === guess) return; guess = id;
    lineSign.material.map?.dispose(); lineSign.material.map = paint(1024, 120, (c, w, h) => { c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = FONT(800, 66); const s1 = `${data.tally.baseline}/${data.n} `, s2 = `always guess ${UP(data.vote)}`; const w1 = c.measureText(s1).width; c.font = FONT(500, 54); const w2 = c.measureText(s2).width; const x = tall ? 6 : w - w1 - w2 - 6; c.textAlign = 'left'; c.font = FONT(800, 66); c.fillText(s1, x, h / 2); c.font = FONT(500, 54); c.fillText(s2, x + w1, h / 2 + 2); }); lineSign.material.needsUpdate = true;
  }

  function build() {
    wipe();
    const { pairs, train, n } = data;
    // plinth: the training months
    stand(() => {
      const g = new T.Group(), m = new T.Mesh(new T.RoundedBoxGeometry(W + 0.7, BASE - 0.02, D + 0.75, 3, 0.05), new T.MeshStandardMaterial({ color: '#15171c', roughness: 0.35, metalness: 0.9, envMapIntensity: 0.7 }));
      m.position.y = BASE / 2; m.castShadow = m.receiveShadow = true; g.add(m);
      const s = sign(paint(1400, 180, (c, w, h) => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = FONT(700, Math.min(62, w / train.length * 0.36)); train.forEach((r, i) => c.fillText(r.month.toUpperCase(), (i + 0.5) * w / train.length, h / 2)); }), W + 0.5, 0.46, '#8b93a3');
      s.position.set(0, BASE / 2, (D + 0.75) / 2 + 0.01); g.add(s); return g;
    });
    pairs.forEach((r, i) => {
      const name = r.month.toUpperCase();
      const [a, b] = stand(() => {
        const g = new T.Group(), m = new T.Mesh(barGeo, new T.MeshStandardMaterial({ color: GOLD.clone(), roughness: 0.24, metalness: 1, emissive: '#ff9a1f', emissiveIntensity: 0 })); m.castShadow = m.receiveShadow = true; g.add(m);
        const s = sign(paint(1024, 270, (c, w, h) => barFace(c, w, h, name, r.leaked)), W * 0.9, H * 0.86); s.rotation.x = -Math.atan(D / 2 * TAPER / H); s.position.z = D / 2 * (1 - TAPER / 2) + 0.012; g.add(s); g.userData = { m, s }; return g;
      });
      bars.push({ r, i, name, a, b, up: r.leaked, seen: r.leaked, land: 0, t: 99, mv: 9, p: new T.Vector3(), q: new T.Quaternion(), lead: 0, p0: new T.Vector3(), q0: new T.Quaternion(), l0: 0 });
      // the month itself, standing in the future with its outcome lit
      const at = pillarAt(i), high = 2 + i * 0.83;
      const made = stand(() => {
        const g = new T.Group(), m = new T.Mesh(new T.RoundedBoxGeometry(1.2, high, 0.5, 3, 0.04), new T.MeshStandardMaterial({ color: '#12283a', roughness: 0.42, metalness: 0.6, envMapIntensity: 0.9 })); m.position.y = high / 2; m.castShadow = true; g.add(m);
        const s = sign(paint(480, 480, (c, w, h) => monthFace(c, w, h, name, r.outcome)), 0.94, 0.94);
        s.material.color.copy(ICE).multiplyScalar(1.7); s.position.set(0, high - 0.5, 0.262); g.add(s);
        g.position.copy(at); g.rotation.y = Math.atan2(eye.x - at.x, eye.z - at.z) * 0.75; g.userData = { m, s }; return g;
      });
      const pl = { i: r.i, k: i, name, a: made[0], b: made[1], up: r.outcome, want: r.outcome, t: 99, hit: 0, high, mine: r.outcome !== SAMPLE[r.i].outcome }; pillars.push(pl);
      signs.push([made[0].userData.s, 1, pl], [made[1].userData.s, 0.3, pl]);
      const from = new T.Vector3(at.x - 0.1, high - 0.66, at.z + 0.3), to = new T.Vector3(W / 2 - 0.12, top(i) + H / 2, D * 0.3);
      const one = new T.Mesh(ribbon(from, hole, 0.3, 0.05), beamMat()), two = new T.Mesh(ribbon(hole, to, 0.05, H * 0.42), beamMat());
      one.renderOrder = 3; two.renderOrder = 4; scene.add(one, two); built.push(one, two); beams.push({ one, two });
    });
    arrange(); drawGuess(); const by = lineY = top(data.tally.baseline);
    if (tall) { line.scale.x = 4; line.position.set(0, by, 1.1); lineSign.scale.set(3.9, 0.457, 1); lineSign.position.set(0, by + 0.27, 1.12); }
    else { line.scale.x = 7.3; line.position.set(-1.9, by, 0.98); lineSign.scale.set(3.75, 0.44, 1); lineSign.position.set(-3.68, by + 0.24, 0.98); }
    const tag = tall ? 2.7 : 3, far = pillars.at(-1), at = far.a.position, many = data.n > 6, tw = tall ? (many ? 2.1 : 1.3) : 2.5; guessTag.scale.set(tag, tag * 120 / 1100, 1); truthTag.scale.set(tw, tw * 240 / 640, 1);
    if (tall && many) truthTag.position.set(at.x - 0.9, far.high + 0.75, at.z); else if (tall) truthTag.position.set(2.2, 6.55, 1.9); else if (data.n > 4) truthTag.position.set(Math.max(at.x - 2.3, 7.4), far.high - 0.3, at.z + 0.4); else truthTag.position.set(Math.max(at.x - 0.3, 4.7), far.high + 0.72, at.z + 0.4);
    const dt = dateTex[end] ||= paint(1024, 200, c => { c.fillStyle = '#fff'; c.font = FONT(800, 130); c.textAlign = 'right'; c.fillText('28 FEB,31 MARCH,30 APRIL,31 MAY,30 JUNE,31 JULY,31 AUGUST,30 SEPT,31 OCT,30 NOV'.split(',')[end - 1], 1010, 150); });
    dateSign.material.map = dt; dateSign.material.needsUpdate = true;
  }

  // ---------- timeline: everything is a function of these clocks ----------
  let clock = 0, tb = 0, tc = 0, shut = 0, shake = 0, wasShut = false, autoAt = 3.3;
  const landAt = i => 0.62 + i * (data.n > 4 ? Math.min(0.27, 1.62 / data.n) : 0.2), full = () => landAt(data.n - 1) + 0.1;
  const at1 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);

  const roomy = () => data.tally.baseline > 2;
  function poseBar(b) {
    const y0 = top(b.i) + H / 2; let x = 0, y = y0, z = 0, lead = 0, show = true; q1.identity(); b.t0 = b.wait + 0.25;
    const before = landAt(b.i) - tb;
    if (before > 0) { y += 26 * before * before * 1.2; show = before < 0.4; }
    const t = tc - b.wait;
    if (t > 0) {
      if (b.hit) {
        const d = b.drop * H, tf = Math.sqrt(2 * d / G) || 0;
        if (t < tf) y -= G * t * t / 2; else { y -= d; const k = t - tf, T1 = 0.2; if (d && k < T1) y += 0.1 * 4 * (k / T1) * (1 - k / T1); }
      } else {
        const s = restSpots()[b.spot % 10], rest = H / 2 + (s[3] || 0) * H, vy = 1.6, tf = (vy + Math.sqrt(vy * vy + 2 * G * (y0 - rest))) / G;
        const run = t < tf ? 0.86 * t / tf : 0.86 + 0.14 * (1 - Math.pow(1 - clamp((t - tf) / 0.55), 3));
        x = s[0] * run; z = s[1] * run;
        if (t < tf) y = y0 + vy * t - G * t * t / 2; else { const k = t - tf; y = rest + (k < 0.26 ? 0.34 * 4 * (k / 0.26) * (1 - k / 0.26) : k < 0.4 ? 0.07 * 4 * ((k - 0.26) / 0.14) * (1 - (k - 0.26) / 0.14) : 0); }
        const turn = t < tf ? 0.94 * t / tf : 0.94 + 0.06 * smooth(0, 0.28, t - tf);
        q1.setFromAxisAngle(Y, s[2] * turn); q2.setFromAxisAngle(X, Math.PI * 2 * turn); q1.multiply(q2);
        lead = smooth(0.22, 0.8, t);
        const down = t > tf ? 1 : 0; if (down !== b.land) { b.land = down; if (down && isCut && !still.matches) { burst(x, 0.1, z, 16, GOLD, 2.2); shake = Math.max(shake, 0.5); } }
      }
    }
    // answers: the copied one while the light is on, the honest one once it's cut
    const spin = clamp((b.t - 0.44) / 0.5); if (b.t > 0.69) b.seen = b.r.leaked;
    const up = tc > b.t0 ? b.r.timely : b.seen; if (up !== b.up) { b.up = up; for (const g of [b.a, b.b]) repaint(g.userData.s, barFace, b.name, up); }
    if (spin < 1 && spin > 0) { q2.setFromAxisAngle(Y, Math.PI * 2 * smooth(0, 1, spin)); q1.multiply(q2); }
    if (b.mv < 1) {
      const e = smooth(0, 1, clamp(b.mv)), far = b.p0.distanceTo(at1.set(x, y, z)); at1.lerpVectors(b.p0, at1, e); at1.y += Math.min(1.5, far * 0.3) * 4 * e * (1 - e) * (far > 1.2 ? 1 : 0.1); if (far > 1.2) at1.z += 1.7 * 4 * e * (1 - e) * (b.hit ? 1 : 0.5);
      x = at1.x; y = at1.y; z = at1.z; q1.slerp(b.q0, 1 - e); lead = mix(b.l0, lead, e);
    }
    b.p.set(x, y, z); b.q.copy(q1); b.lead = lead;
    const arrive = b.t < 3 && !isCut ? Math.exp(-Math.pow((b.t - 0.46) * 7, 2)) : 0;
    const feed = beams[b.i] ? beams[b.i].two.material.uniforms.uK.value * smooth(-0.1, 0, -before) : 0, flash = Math.exp(-Math.max(0, -before) * 7) * (before < 0 ? 1 : 0);
    for (const g of [b.a, b.b]) {
      g.visible = show; g.position.set(x, y, z); g.quaternion.copy(q1);
      const { m, s } = g.userData; m.material.color.lerpColors(GOLD, LEAD, lead); m.material.roughness = mix(0.24, 0.5, lead); m.material.envMapIntensity = mix(1.15, 0.5, lead);
      m.material.emissiveIntensity = (0.07 * feed + flash * 0.8 + arrive * 1.1 + (b.hit ? 0.16 * smooth(0.5, 1, tc) : 0)) * (1 - lead); s.material.color.setScalar(mix(1, 0.75, lead)); s.material.opacity = mix(1, 0.7, lead);
    }
  }

  // the score sits beside the tower, clear of the guess line and of whatever landed on the left
  let scoreY = 1.22, room = 0, tagY = top(6);
  // the guesses label rides on top of whatever is still standing, above the line's own words when they're there too
  const wantTag = () => { const n = isCut && tc > 0 ? data.tally.timely : data.n; return top(n) + (!tall && n === data.tally.baseline && n > 5 ? 0.62 : tall ? 0.24 : 0.32); };
  const wantScore = () => { const by = top(data.tally.baseline), left = isCut && tc > 0 ? bars.filter(b => b.spot >= 0 && restSpots()[b.spot % 10][0] < -3).length : 0, y = (left ? 1.78 + 0.82 * (left - 1) : roomy() ? 1.36 : 1.22); return by > y + 0.8 ? y : Math.max(y, by + 1.42); };
  const wantRoom = () => tall ? Math.max(0, top(data.n) - top(6)) : Math.max(0, top(data.n) - 5.6);
  function step(dt) {
    clock += dt; tb += dt;
    scoreY += (wantScore() - scoreY) * (1 - Math.exp(-dt * 9)); room += (wantRoom() - room) * (1 - Math.exp(-dt * 5)); lineY += (top(data.tally.baseline) - lineY) * (1 - Math.exp(-dt * 9));
    tagY += (wantTag() - tagY) * (1 - Math.exp(-dt * 7));
    for (const b of bars) { b.t += dt; if (b.mv < 1) b.mv += dt / 0.55; }
    for (const p of pillars) { const was = p.t; p.t += dt; if (isCut && was < 0.3 && p.t >= 0.3 && !still.matches) burst(hole.x + 0.35, hole.y, hole.z, 22, new T.Color('#ff9a4a'), 2.2, 0.5); }
    if (auto && !isCut && clock > autoAt) { setCut(true, false); auto = false; }
    // shutter: slams shut in 0.15s, lifts in 0.35s
    shut = clamp(shut + (isCut ? dt / 0.15 : -dt / 0.35));
    if (shut === 1 && !wasShut) { wasShut = true; shake = 1; burst(hole.x - 0.25, hole.y, hole.z, 90, ICE, 3.4, -0.7); burst(hole.x - 0.2, 0.05, 1.4, 40, new T.Color('#ff9a4a'), 2.6, -0.4); }
    if (shut < 0.5) wasShut = false;
    if (isCut && shut === 1 && tb > full()) tc = Math.min(TC, tc + dt); else if (!isCut) tc = Math.max(0, tc - dt * 2.1);
    shake *= Math.exp(-dt * 7);
  }

  function drawMonths() {
    for (const p of pillars) {
      const turn = clamp(p.t / 0.32), s = 0.94 * Math.max(0.03, Math.abs(Math.cos(Math.PI * turn)));
      if (turn >= 0.5 && p.up !== p.want) { p.up = p.want; for (const g of [p.a, p.b]) repaint(g.userData.s, monthFace, p.name, p.up); }
      p.hot = mix(p.hot || 0, p.i === over ? 1 : 0, 0.2);
      for (const g of [p.a, p.b]) { g.userData.s.scale.y = s; g.userData.m.material.emissive.set(p.mine ? '#7a3a10' : '#1d5f88'); g.userData.m.material.emissiveIntensity = 0.55 * p.hot + (p.mine ? 0.5 : 0) + 0.9 * Math.exp(-p.t * 5); }
      const u = beams[p.k]; u.one.material.uniforms.uP.value = p.t > 0.1 && p.t < 0.36 ? (p.t - 0.1) / 0.22 : -1; u.two.material.uniforms.uP.value = !isCut && p.t > 0.28 && p.t < 0.56 ? (p.t - 0.28) / 0.2 : -1;
    }
  }
  function draw() {
    const by5 = data.tally.baseline === 5; // clear of the headline when the line is high
    drawMonths(); line.position.y = lineY; lineSign.position.y = lineY + (tall ? 0.27 : by5 ? -0.3 : 0.24); if (!tall) lineSign.position.x = data.tally.baseline > 5 ? 0.2 : -3.68;
    shutter.position.y = (1 - shut * shut) * 9.4; shutter.visible = shut > 0;
    const open = 1 - smooth(0.6, 1, shut);
    beams.forEach((b, i) => {
      const t0 = landAt(i) - 0.52, grow = tb - t0;
      const a = b.one.material.uniforms, c = b.two.material.uniforms; a.uT.value = c.uT.value = clock;
      a.uHead.value = clamp(grow / 0.28) * 1.15; c.uHead.value = clamp((grow - 0.26) / 0.24) * 1.15; a.uTail.value = -0.2;
      a.uK.value = mix(0.12, 0.8, open); c.uK.value = open * (1 - 0.45 * smooth(0.05, 0.5, tc)); c.uTail.value = isCut ? mix(-0.2, 1.2, smooth(0.5, 1, shut)) : -0.2;
    });
    const lit = open * smooth(0.1, 0.6, tb);
    glint.scale.setScalar((1.9 + 0.18 * Math.sin(clock * 9)) * mix(0.35, 1, lit)); glint.material.opacity = mix(0.1, 1, lit); glint.position.copy(hole); glint.quaternion.copy(cam.quaternion);
    leakLight.intensity = (tall ? 2.5 : 14) * lit; ahead.intensity = mix(26, 60, open);
    for (const [s, k, p] of signs) s.material.color.copy(p.mine ? MINE : ICE).multiplyScalar(k * (mix(0.5, 1.7, open) + 0.8 * (p.hot || 0)));
    bars.forEach(poseBar);
    let hits = 0; for (const b of bars) if (tb > landAt(b.i) && !(!b.hit && tc > b.wait + 0.02)) hits++;
    // The caption only names a settled score, never a number the counter is passing through.
    drawScore(hits, tc > 0 ? (isCut && hits === data.tally.timely ? 'honest model' : '') : tb > full() && !isCut ? 'leaking model' : '');
    const pop = Math.exp(-Math.max(0, tb - landAt(Math.max(0, Math.min(data.n, hits) - 1))) * 9) * (tc === 0 ? 0.05 : 0), k = smooth(0.05, 0.4, tc);
    const stacked = bars.length ? Math.max(...bars.filter(b => b.a.visible && (b.hit || tc <= b.wait)).map(b => b.a.position.y + H / 2), top(0)) : top(0);
    for (const s of scoreParts) {
      const dim = s === scoreParts[1] ? 0.45 : 1;
      const w = tall ? 2.5 : 3.45; s.scale.set(w * (1 + pop), w * 0.45 * (1 + pop), 1);
      if (tall) s.position.set(-0.1, (stacked + 2 < top(data.tally.baseline) ? stacked : Math.max(stacked, top(data.tally.baseline) + 0.55 * k)) + 1.23, 0); else s.position.set(-3.6, scoreY, -0.5);
      s.rotation.y = tall ? cam.rotation.y : 0.16;
      for (const m of s.children) { m.material.color.set('#ffc04a').lerp(new T.Color('#f4f6fa'), k).multiplyScalar(m.userData.front ? mix(1.5, 1.05, k) * dim : 0.2 * dim); }
    }
    line.material.color.set('#ffffff').multiplyScalar(mix(0.5, 0.98, k)); line.material.opacity = mix(0.5, 1, k) * smooth(0.2, 1.4, tb); lineSign.material.opacity = mix(tall ? 0 : 0.55, tall && data.tally.timely > data.tally.baseline ? 0 : 1, k) * smooth(0.2, 1.4, tb);
    guessTag.position.set(0, tagY, 0.5); guessTag.material.opacity = smooth(full() - 0.1, full() + 0.4, tb) * (1 - Math.min(0.85, Math.abs(wantTag() - tagY))); truthTag.material.opacity = tall ? open : mix(0.75, 1, open);
    dotMat.uniforms.uT.value = clock; dustMat.uniforms.uT.value = clock;
    look.x += (want.x - look.x) * 0.06; look.y += (want.y - look.y) * 0.06;
    const inn = still.matches ? 0 : 1.6 * Math.exp(-clock * 1.1), sw = still.matches ? 0 : Math.sin(clock * 0.35) * 0.22;
    const back = tall ? 0 : smooth(0, 1.1, tc);
    cam.position.set(eye.x + look.x * 1.3 + sw, eye.y - look.y * 0.6 + inn * 0.3 + back * 1.0, eye.z + inn + back * 1.5);
    if (room > 0.001) { cam.position.sub(aim).multiplyScalar(1 + room * (tall ? 0.19 : 0.15)).add(aim); }
    cam.position.x += Math.sin(clock * 91) * shake * 0.05; cam.position.y += Math.cos(clock * 77) * shake * 0.07;
    seeAt.copy(aim); seeAt.y += room * (tall ? 0.62 : 0.36) - back * 0.32; seeAt.x += room * 0.25; cam.lookAt(seeAt); composer.render();
  }

  const seeAt = new T.Vector3(), look = { x: 0, y: 0 }, want = { x: 0, y: 0 };
  let over = -1; const corner = new T.Vector3();
  const at = e => {
    const r = canvas.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 2 - 1, py = 1 - (e.clientY - r.top) / r.height * 2, pad = e.pointerType === 'touch' ? 0.03 : 0.006;
    const on = (o, w, y0, y1, z) => {
      let a = 9, b = -9, c = 9, d = -9;
      for (const cx of [-w, w]) for (const cy of [y0, y1]) { o.localToWorld(corner.set(cx, cy, z)).project(cam); a = Math.min(a, corner.x); b = Math.max(b, corner.x); c = Math.min(c, corner.y); d = Math.max(d, corner.y); }
      return px > a - pad && px < b + pad && py > c - pad && py < d + pad;
    };
    // fallen bars lie in front, then the months nearest first, then the tower
    const hit = bars.find(b => b.lead > 0.5 && on(b.a, W / 2, -H / 2, H / 2, D / 2)) || pillars.find(p => on(p.a, 0.6, 0.1, p.high, 0.25)) || bars.find(b => on(b.a, W / 2, -H / 2, H / 2, D / 2));
    return hit ? hit.r?.i ?? hit.i : -1;
  };
  canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { over = at(e); canvas.title = over < 0 ? '' : `Flip ${MONTHS[over]}`; } });
  canvas.addEventListener('pointerleave', () => { over = -1; });
  stage.addEventListener('pointermove', e => { if (still.matches || e.pointerType === 'touch') return; const r = stage.getBoundingClientRect(); want.x = (e.clientX - r.left) / r.width * 2 - 1; want.y = (e.clientY - r.top) / r.height * 2 - 1; });

  const composer = new T.EffectComposer(gl); composer.renderTarget1.samples = composer.renderTarget2.samples = 4; composer.addPass(new T.RenderPass(scene, cam));
  const bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.5, 0.55, 0.92); composer.addPass(bloom); composer.addPass(new T.OutputPass());

  let dpr = 1;
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight, a = w / h, was = tall; tall = a < 0.95;
    cam.aspect = a; cam.fov = 32;
    if (tall) { eye.set(-4.6, 6.0, 21.6); aim.set(0.72, 3.3, 0); hole.set(2.4, 3.5, 0.2); const fit = clamp(0.462 / a, 0.7, 1.3) * clamp(780 / h, 1, 1.45); eye.sub(aim).multiplyScalar(fit).add(aim); }
    else { eye.set(-1.7, 4.7, 13.4); aim.set(0.75, 2.62, 0); hole.set(3.05, 3.35, 0.2); const fit = clamp(1.6 / a, 1, 1.6); eye.sub(aim).multiplyScalar(fit).add(aim); }
    wall.position.set(hole.x, 0, 0); wall.scale.y = tall ? 0.8 : 1; ahead.position.set(hole.x + 3.2, 3.2, 4.2); leakLight.position.set(hole.x - 0.5, hole.y, 2);
    cam.updateProjectionMatrix(); gl.setPixelRatio(dpr); gl.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h);
    dotMat.uniforms.uS.value = h * dpr * 0.28; dustMat.uniforms.uS.value = h * dpr * 0.28;
    if (tall !== was || !bars.length) build();
  }

  // ---------- run ----------
  const settle = () => { for (const b of bars) { b.t = 99; b.mv = 9; } for (const p of pillars) p.t = 99; lineY = top(data.tally.baseline); room = wantRoom(); tb = 99; tc = isCut ? TC : 0; shut = isCut ? 1 : 0; wasShut = isCut; shake = 0; scoreY = wantScore(); tagY = wantTag(); draw(); };
  let last = 0, slow = 0, seen = true, dead = false;
  dpr = Math.min(devicePixelRatio || 1, 2);
    size();
  new ResizeObserver(() => { size(); if (still.matches) settle(); }).observe(stage);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(stage);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; stage.classList.remove('is-live'); stage.classList.add('is-flat'); view = flatView(); });
  function frame(now) {
    if (dead) return; requestAnimationFrame(frame);
    if (still.matches || !seen) { last = now; return; }
    const raw = last ? (now - last) / 1000 : 0; last = now; let dt = Math.min(raw, 0.5);
    const least = raw > 0.045 ? 0.7 : 1; // keep it smooth: drop resolution before dropping frames
    if (raw > 0.026 && raw < 1) { if (++slow > 12 && dpr > least) { dpr = Math.max(least, dpr * 0.75); slow = 0; size(); } } else slow = Math.max(0, slow - 0.5);
    for (; dt > 0; dt -= 0.02) step(Math.min(dt, 0.02));
    draw();
  }
  if (still.matches) settle();
  still.addEventListener('change', () => { if (still.matches) settle(); });
  requestAnimationFrame(frame); draw(); stage.classList.add('is-live');
  return {
    cut() { if (still.matches) settle(); },
    load() { shown = ''; over = -1; tb = 0.3; tc = 0; shut = isCut ? shut : 0; build(); if (still.matches) settle(); },
    change(list) {
      const moving = tc > 0;
      if (moving) for (const b of bars) { b.p0.copy(b.p); b.q0.copy(b.q); b.l0 = b.lead; b.mv = -0.5; }
      arrange(); drawGuess();
      list.forEach((i, n) => { const p = pillars.find(q => q.i === i); if (!p) return; p.want = data.pairs[p.k].outcome; p.mine = p.want !== SAMPLE[i].outcome; p.t = -n * 0.05; if (isCut || moving) bars[p.k].seen = p.want; else bars[p.k].t = p.t; });
      if (still.matches) settle();
    },
    point(i) { over = i; }, at,
  };
}

const painted = () => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); setTimeout(done, 120); });
document.fonts.load('800 40px Archivo').catch(() => {}).then(() => {
  isCut = still.matches; setCut(isCut, false); view = flatView();
  return painted();
}).then(() => {
  try { view = threeView(); } catch {
    stage.classList.add('is-flat'); setTimeout(() => { if (auto) setCut(true, false); }, 2600);
  }
});
