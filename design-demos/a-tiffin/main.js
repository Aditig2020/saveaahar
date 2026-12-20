// SaveAahar · design demo A · "Tiffin trail"
// One steel tiffin carries the page: posted at night, claimed and carried across a map, delivered at dawn.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { gsap, ScrollTrigger, SplitText, Lenis } = window;
gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

const html = document.documentElement;
const reduced = html.classList.contains('reduced');
const isPhone = matchMedia('(max-width: 759px)').matches;
const fine = matchMedia('(pointer: fine)').matches;
if (fine) html.classList.add('fine');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

/* ------------------------------------------------------------------ i18n */
// Hindi strings copied from apps/web/src/i18n/hi.ts (same keys). English is read from the page itself.
const HI = {
  'landing.eyebrow': 'आपके मोहल्ले के लिए खाना बचाओ मुहिम',
  'landing.title': 'खाना बच गया? उसे किसी भूखे तक पहुँचाइए।',
  'landing.lead': 'रेस्टोरेंट, शादियाँ, हॉस्टल और घर अपना बचा हुआ खाना यहाँ डालते हैं। पास के वॉलंटियर और NGO उसे उठाकर ज़रूरतमंद लोगों तक पहुँचाते हैं।',
  'landing.ctaDonate': 'मेरे पास खाना बचा है',
  'landing.ctaHelp': 'खाना पहुँचाने में मदद करें',
  'landing.ngoLine': 'NGO या आश्रय चलाते हैं?',
  'landing.ngoLink': 'यहाँ खाना माँगें',
  'landing.problemTitle': 'यह क्यों ज़रूरी है',
  'landing.fao': 'FAO के अनुमान के अनुसार हर साल 1.3 अरब टन खाना, यानी लोगों के लिए बने कुल खाने का लगभग एक-तिहाई, खराब या बर्बाद हो जाता है।',
  'landing.faoSource': 'संयुक्त राष्ट्र खाद्य और कृषि संगठन (FAO)',
  'landing.problemBody': 'इसमें बहुत सा अच्छा, पका हुआ खाना भी होता है जो किसी दावत या व्यस्त दिन के बाद फेंक दिया जाता है। SaveAahar इसे ताज़ा रहते ही पास के लोगों तक पहुँचाने में मदद करता है।',
  'landing.howTitle': 'यह कैसे काम करता है',
  'landing.forDonors': 'अगर आपके पास खाना बचा है',
  'landing.donor1': 'एक मिनट में डालें',
  'landing.donor1b': 'बताइए क्या खाना है, कितने लोगों के लिए है, और कब ले जा सकते हैं।',
  'landing.donor2': 'कोई वॉलंटियर उसे लेगा',
  'landing.donor2b': 'पास का कोई इसे ले जाने की हामी भरेगा। आपको दिखेगा कि कौन आ रहा है।',
  'landing.donor3': 'देखिए खाना कहाँ पहुँचा',
  'landing.donor3b': 'खाना पहुँचने पर आपको संदेश मिलेगा कि कितने लोगों ने खाया।',
  'landing.forVolunteers': 'अगर आप मदद करना चाहते हैं',
  'landing.vol1': 'पास का खाना देखें',
  'landing.vol1b': 'पिकअप का इंतज़ार कर रहे खाने की लिस्ट और नक्शा, सबसे पास वाला पहले।',
  'landing.vol2': 'लें और उठाएँ',
  'landing.vol2b': 'एक टैप में लें, रास्ता देखें, और समय खत्म होने से पहले उठा लें।',
  'landing.vol3': 'पहुँचाएँ और बताएँ',
  'landing.vol3b': 'किसी आश्रय या ज़रूरतमंद लोगों तक ले जाएँ, फिर बताएँ कितने लोगों ने खाया।',
  'landing.liveTitle': 'अब तक SaveAahar पर',
  'landing.seeImpact': 'पूरा असर देखें',
  'landing.trustTitle': 'सुरक्षित और आसान',
  'landing.trust1': 'रजिस्ट्रेशन जाँचने के बाद NGO और खाने के व्यवसायों को सत्यापित बैज मिलता है।',
  'landing.trust2': 'पका खाना देने से पहले दानदाता खाने की सुरक्षा की छोटी जाँच-सूची भरते हैं।',
  'landing.trust3': 'हर दान को सिर्फ़ एक ही व्यक्ति ले सकता है, ताकि किसी का चक्कर बेकार न जाए।',
  'impact.meals': 'पहुँचाया गया खाना (प्लेट)',
  'impact.donations': 'पूरे हुए दान',
  'impact.volunteers': 'खाना पहुँचाने वाले वॉलंटियर',
  'impact.kgSaved': 'बचाया गया खाना',
  'impact.kgNote': 'बचाया गया खाना एक अनुमान है: हर प्लेट 0.4 किलो।',
  'timeline.title': 'खाने का सफ़र',
  'timeline.available': 'डाला गया',
  'timeline.claimed': 'किसी ने लिया',
  'timeline.picked_up': 'उठा लिया',
  'timeline.delivered': 'पहुँचा दिया',
  'auth.signIn': 'साइन इन',
  'nav.impact': 'असर',
};
const EN = {};
$$('[data-i18n]').forEach((el) => { const k = el.dataset.i18n; if (!(k in EN)) EN[k] = el.textContent; });
const heroTitle = $('#hero-title');
EN['landing.title'] = heroTitle.textContent.trim();
let lang = 'en';

function setTitle(el, text) {
  // First question stays roman; the answer is set in italic (roman in Hindi, which has no true italic).
  // Built as nodes, not markup, so the text is never parsed as HTML.
  const i = text.indexOf('?');
  if (i < 0) { el.textContent = text; return; }
  const em = document.createElement('em');
  em.textContent = text.slice(i + 1).trim();
  el.replaceChildren(document.createTextNode(`${text.slice(0, i + 1)} `), em);
}

/* ------------------------------------------------------------------ scroll engine */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const velocity = () => (lenis ? lenis.velocity || 0 : 0);

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const target = id === '#top' ? 0 : $(id);
  if (target === null) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4 });
  else if (target === 0) window.scrollTo(0, 0);
  else target.scrollIntoView();
  if (id === '#main') $('#main').focus?.();
});

/* ------------------------------------------------------------------ 3D: the tiffin */
const CAM_Z = 10, FOV = 30;
const TIFFIN_H = 2.385;   // world height of the whole carrier at scale 1
const TIFFIN_AR = 0.62;   // width / height
const gl = { ok: false };

function brushedTexture() {
  // circumferential lathe brushing as a roughness map
  const c = document.createElement('canvas'); c.width = 16; c.height = 512;
  const x = c.getContext('2d');
  for (let y = 0; y < 512; y++) {
    const v = 150 + Math.sin(y * 0.9) * 10 + (Math.random() - 0.5) * 70;
    x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, y, 16, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2);
  return t;
}
function foodTexture() {
  // dal with tempering seen from above: warm ochre, cumin and coriander flecks
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, '#D99A3A'); g.addColorStop(0.7, '#C07A22'); g.addColorStop(1, '#8E5418');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const r = Math.random() * 2.2 + 0.4;
    x.fillStyle = Math.random() < 0.5 ? 'rgba(120,64,14,.35)' : 'rgba(250,206,120,.3)';
    x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, r, 0, 6.283); x.fill();
  }
  for (let i = 0; i < 60; i++) {
    x.fillStyle = i % 3 ? 'rgba(66,40,18,.8)' : 'rgba(78,120,48,.85)';
    x.save(); x.translate(Math.random() * 256, Math.random() * 256); x.rotate(Math.random() * 3);
    x.fillRect(-2.5, -0.9, 5, 1.8); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildTiffin() {
  const R = 0.62, H = 0.5, X = R + 0.07, TOP = 2.0;
  const rough = brushedTexture();
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd6dd, metalness: 1, roughness: 0.25, roughnessMap: rough });
  const bright = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, metalness: 1, roughness: 0.12 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0xb4bcc5, metalness: 1, roughness: 0.3 });
  const gripM = new THREE.MeshStandardMaterial({ color: 0x1d1613, metalness: 0.15, roughness: 0.42 });
  const foodM = new THREE.MeshStandardMaterial({ map: foodTexture(), roughness: 0.55, metalness: 0, emissive: 0x4a2306, emissiveIntensity: 0.35 });
  const v = (pts) => pts.map(([a, b]) => new THREE.Vector2(a, b));

  const body = new THREE.Group();
  body.position.y = -1.15;

  const tierGeo = new THREE.LatheGeometry(v([
    [0, 0], [R - 0.08, 0], [R - 0.035, 0.006], [R - 0.01, 0.024], [R, 0.056], [R, 0.395],
    [R + 0.006, 0.41], [R + 0.006, 0.426], [R - 0.004, 0.438], [R - 0.03, 0.442], [R - 0.032, 0.5],
    [R - 0.048, 0.5], [R - 0.05, 0.08], [R - 0.09, 0.05], [0, 0.05],
  ]), 112);
  const bandGeo = new THREE.TorusGeometry(R + 0.002, isPhone ? 0.0085 : 0.0045, 6, 112);
  for (let i = 0; i < 3; i++) {
    const tier = new THREE.Mesh(tierGeo, steel);
    tier.position.y = i * H;
    body.add(tier);
    [0.17, 0.205].forEach((yy) => {
      const b = new THREE.Mesh(bandGeo, bright);
      b.rotation.x = Math.PI / 2; b.position.y = i * H + yy;
      body.add(b);
    });
  }
  // food in the top tier (seen when the lid lifts)
  const food = new THREE.Mesh(new THREE.CircleGeometry(R - 0.052, 64), foodM);
  food.rotation.x = -Math.PI / 2; food.position.y = 2 * H + 0.34;
  body.add(food);

  // lid
  const lid = new THREE.Group();
  lid.position.y = 3 * H;
  const lidGeo = new THREE.LatheGeometry(v([
    [0, 0.03], [R - 0.06, 0.02], [R - 0.014, -0.004], [R - 0.012, -0.05], [R + 0.004, -0.05],
    [R + 0.014, -0.04], [R + 0.014, 0.012], [R + 0.004, 0.028], [R - 0.04, 0.045], [0.5, 0.064],
    [0.36, 0.078], [0.18, 0.084], [0, 0.085],
  ]), 112);
  lid.add(new THREE.Mesh(lidGeo, steel));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.52, 0.009, 8, 96), bright);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.074; lid.add(ring);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.035, 32), bright);
  knob.position.y = 0.1; lid.add(knob);
  body.add(lid);

  // carry frame: two side bars, a cradle under the base, an arched handle with a grip
  const barGeo = new RoundedBoxGeometry(0.075, TOP + 0.04, 0.03, 2, 0.012);
  [-1, 1].forEach((s) => {
    const bar = new THREE.Mesh(barGeo, frameM);
    bar.position.set(s * X, (TOP - 0.04) / 2, 0);
    body.add(bar);
  });
  const cradle = new THREE.Mesh(new RoundedBoxGeometry(2 * X + 0.075, 0.03, 0.085, 2, 0.012), frameM);
  cradle.position.y = -0.03; body.add(cradle);
  const claspGeo = new RoundedBoxGeometry(0.1, 0.075, 0.13, 2, 0.018);
  for (let i = 0; i < 3; i++) {
    [-1, 1].forEach((s) => {
      const c = new THREE.Mesh(claspGeo, frameM);
      c.position.set(s * (R + 0.035), i * H + 0.33, 0);
      body.add(c);
    });
  }
  const latches = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * X, 3 * H + 0.07, 0);
    const lever = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.035, 0.09, 2, 0.012), bright);
    lever.position.x = -s * 0.075;
    pivot.add(lever);
    body.add(pivot);
    return { pivot, s };
  });
  const path = new THREE.CurvePath();
  const P = (x, y) => new THREE.Vector3(x, y, 0);
  const yH = TOP + 0.28, c = 0.16;
  path.add(new THREE.LineCurve3(P(-X, TOP - 0.02), P(-X, yH - c)));
  path.add(new THREE.QuadraticBezierCurve3(P(-X, yH - c), P(-X, yH), P(-X + c, yH)));
  path.add(new THREE.LineCurve3(P(-X + c, yH), P(X - c, yH)));
  path.add(new THREE.QuadraticBezierCurve3(P(X - c, yH), P(X, yH), P(X, yH - c)));
  path.add(new THREE.LineCurve3(P(X, yH - c), P(X, TOP - 0.02)));
  body.add(new THREE.Mesh(new THREE.TubeGeometry(path, 160, 0.03, 12, false), frameM));
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 8, 24), gripM);
  grip.rotation.z = Math.PI / 2; grip.position.y = yH; body.add(grip);

  const inner = new THREE.PointLight(0xffa24a, 0, 2.6, 1.6);
  inner.position.set(0, 3 * H + 0.15, 0);
  body.add(inner);

  return { body, lid, latches, inner, R, H };
}

const STEAM_VS = /* glsl */`
  attribute vec4 aSeed;
  uniform float uTime, uWind, uScale, uAmount, uBloom, uSpread, uPx;
  uniform vec3 uEmit;
  varying float vAlpha;
  void main() {
    float life = 3.0 + aSeed.x * 2.2;
    float age = fract((uTime * (1.0 + uBloom * 0.7) + aSeed.y * life) / life);
    float ang = aSeed.z * 6.2831;
    float r0 = uSpread * (0.25 + 0.75 * aSeed.w) * uScale;
    vec3 p = uEmit;
    p.x += cos(ang) * r0 * (1.0 - age * 0.35);
    p.z += sin(ang) * r0 * 0.6;
    p.y += age * (1.2 + uBloom * 1.4 + aSeed.x * 0.5) * uScale;
    p.x += sin(age * 5.0 + aSeed.z * 10.0) * 0.14 * age * uScale + uWind * age * age * 1.6 * uScale;
    p.z += cos(age * 4.0 + aSeed.w * 8.0) * 0.1 * age * uScale;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = (0.12 + 0.5 * age + uBloom * 0.28 * age) * uScale;
    gl_PointSize = min(size * uPx / -mv.z, 240.0);
    vAlpha = smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.45, 1.0, age)) * uAmount * (0.55 + 0.45 * aSeed.w);
  }`;
const STEAM_FS = /* glsl */`
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    gl_FragColor = vec4(uColor, a * vAlpha * 0.2);
  }`;
const EMBER_VS = /* glsl */`
  attribute vec4 aSeed;
  uniform float uTime, uFlow, uPx, uAtmo;
  uniform vec3 uBox;
  uniform vec2 uPointer;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float sp = 0.3 + aSeed.x * 0.7;
    p.y = mod(p.y + uFlow * sp * 0.05 + 1.0, 2.0) - 1.0;
    float edge = smoothstep(-1.0, -0.75, p.y) * (1.0 - smoothstep(0.75, 1.0, p.y));
    p.x += sin(uTime * 0.25 + aSeed.y * 6.2831) * 0.04;
    p *= uBox;
    p.z -= 1.2;
    p.xy += (uPointer - p.xy) * 0.06 * aSeed.z;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (0.014 + aSeed.w * 0.03) * uPx / -mv.z;
    float tw = 0.5 + 0.5 * sin(uTime * (1.2 + aSeed.x * 2.0) + aSeed.y * 30.0);
    vAlpha = (0.12 + 0.6 * tw) * edge * uAtmo * (0.35 + 0.65 * aSeed.z);
  }`;
const EMBER_FS = /* glsl */`
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor * (0.6 + a), a * a * vAlpha);
  }`;

function initGL() {
  const canvas = $('#gl');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isPhone, powerPreference: isPhone ? 'default' : 'high-performance' });
  } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPhone ? 1.25 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.set(0, 0, CAM_Z);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const key = new THREE.DirectionalLight(0xffb36b, 2.2); key.position.set(4, 5, 6);
  const rim = new THREE.DirectionalLight(0x7aa7ee, 3.0); rim.position.set(-6, 3, -5);
  const hemi = new THREE.HemisphereLight(0x2a3a5a, 0x120c0a, 0.5);
  scene.add(key, rim, hemi);

  const rig = new THREE.Group();
  const t = buildTiffin();
  rig.add(t.body);
  scene.add(rig);

  // steam column
  const nSteam = isPhone ? 80 : 160;
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nSteam * 3), 3));
  const sSeed = new Float32Array(nSteam * 4);
  for (let i = 0; i < sSeed.length; i++) sSeed[i] = Math.random();
  sGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 4));
  const steamU = {
    uTime: { value: 0 }, uWind: { value: 0 }, uScale: { value: 1 }, uAmount: { value: 0.5 }, uBloom: { value: 0 },
    uSpread: { value: 0.6 }, uPx: { value: 400 }, uEmit: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(0xf2e6d8) },
  };
  const steam = new THREE.Points(sGeo, new THREE.ShaderMaterial({
    uniforms: steamU, vertexShader: STEAM_VS, fragmentShader: STEAM_FS,
    transparent: true, depthWrite: false, toneMapped: false,
  }));
  steam.frustumCulled = false;
  scene.add(steam);

  // embers drifting through the night
  const nEmber = isPhone ? 190 : 380;
  const eGeo = new THREE.BufferGeometry();
  const ePos = new Float32Array(nEmber * 3), eSeed = new Float32Array(nEmber * 4);
  for (let i = 0; i < nEmber; i++) {
    ePos[i * 3] = Math.random() * 2 - 1; ePos[i * 3 + 1] = Math.random() * 2 - 1; ePos[i * 3 + 2] = Math.random() * 2 - 1;
  }
  for (let i = 0; i < eSeed.length; i++) eSeed[i] = Math.random();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eGeo.setAttribute('aSeed', new THREE.BufferAttribute(eSeed, 4));
  const emberU = {
    uTime: { value: 0 }, uFlow: { value: 0 }, uPx: { value: 400 }, uAtmo: { value: 1 },
    uBox: { value: new THREE.Vector3(8, 4, 2.5) }, uPointer: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color(0xf28c28) },
  };
  const embers = new THREE.Points(eGeo, new THREE.ShaderMaterial({
    uniforms: emberU, vertexShader: EMBER_VS, fragmentShader: EMBER_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  embers.frustumCulled = false;
  scene.add(embers);

  let W = 1, H = 1;
  function resize() {
    W = window.innerWidth; H = canvas.clientHeight || window.innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const px = (H * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    steamU.uPx.value = px; emberU.uPx.value = px;
    const visH = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    emberU.uBox.value.set(visH * (W / H) * 0.62, visH * 0.62, 2.5);
  }
  resize();
  window.addEventListener('resize', resize);

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl.ok = false; html.classList.add('no-webgl'); });

  Object.assign(gl, { ok: true, renderer, scene, camera, rig, t, steam, steamU, embers, emberU, key, rim, hemi, size: () => ({ W, H }) });
  html.classList.add('webgl');
  renderer.compile(scene, camera);
  return true;
}

/* ------------------------------------------------------------------ poses */
// Each section names a slot (empty layout space) and how the tiffin should look there.
const POSES = {
  hero:      { fill: 0.94, yaw: -0.5, pitch: 0.2,  roll: 0.0,  lid: 0, bloom: 0,    steam: 0.6,  light: 1.0,  atmo: 1.0,  day: 0 },
  why:       { fill: 0.8,  yaw: 0.45,  pitch: 0.28, roll: -0.06, lid: 0, bloom: 0,   steam: 0.35, light: 0.8,  atmo: 0.85, day: 0 },
  posted:    { fill: 0.9,  yaw: 2.75,   pitch: 0.16, roll: 0.03, lid: 0, bloom: 0,    steam: 1.0,  light: 1.15, atmo: 0.9,  day: 0 },
  map:       { route: true, yaw: 3.5,  pitch: 0.34, roll: 0,    lid: 0, bloom: 0,    steam: 0.5,  light: 1.05, atmo: 0.7,  day: 0 },
  delivered: { fill: 0.92, yaw: 5.95,   pitch: 0.3,  roll: -0.03, lid: 1, bloom: 1,   steam: 1.0,  light: 1.35, atmo: 0.8,  day: 0.25 },
  live:      { fill: 0.84, yaw: 6.65,   pitch: 0.26, roll: 0.03, lid: 1, bloom: 0.4,  steam: 0.5,  light: 1.2,  atmo: 0.2,  day: 1 },
  trust:     { fill: 0.82, yaw: 9.0,   pitch: 0.22, roll: -0.04, lid: 0, bloom: 0,   steam: 0.3,  light: 1.1,  atmo: 0.15, day: 1 },
  ngo:       { fill: 0.94, yaw: 9.75,  pitch: 0.16, roll: 0.02, lid: 0, bloom: 0,    steam: 0.4,  light: 1.15, atmo: 0.2,  day: 1 },
  foot:      { fill: 0.88, yaw: 12.2,   pitch: 0.24, roll: 0.0,  lid: 0, bloom: 0,    steam: 0.55, light: 1.0,  atmo: 1.0,  day: 0 },
};
const KEYS = ['x', 'y', 'h', 'yaw', 'pitch', 'roll', 'lid', 'bloom', 'steam', 'light', 'atmo', 'day'];
const slots = {};
$$('[data-slot]').forEach((el) => { slots[el.dataset.slot] = el; });
const anchors = [];
const map = { p: 0, target: 0, st: null, svg: $('#mapSvg'), B: $('#routeB'), A: $('#routeA'), lenA: 0, lenB: 0, pB: 0, pA: 0 };

function slotPose(name) {
  const p = POSES[name];
  const r = slots[name].getBoundingClientRect();
  const h = Math.min(r.height * p.fill, (r.width * p.fill) / TIFFIN_AR);
  let y = r.top + r.height / 2;
  // desktop: keep the whole tiffin on screen while it glides between slots
  if (!isPhone) y = clamp(y, h * 0.52 + 64, Math.max(h * 0.52 + 64, (gl.ok ? gl.size().H : window.innerHeight) - h * 0.5 - 16));
  return { ...p, x: r.left + r.width / 2, y, h };
}
const svgPt = map.svg ? map.svg.createSVGPoint() : null;
function svgToScreen(x, y) {
  const m = map.svg.getScreenCTM();
  svgPt.x = x; svgPt.y = y;
  const q = svgPt.matrixTransform(m);
  return [q.x, q.y];
}
function routePose() {
  const p = POSES.map;
  const r = map.svg.getBoundingClientRect();
  const len = map.lenB * map.pB;
  const a = map.B.getPointAtLength(len);
  const b = map.B.getPointAtLength(Math.min(map.lenB, len + 6));
  const [sx, sy] = svgToScreen(a.x, a.y);
  const dirX = Math.sign(b.x - a.x) * (Math.abs(b.x - a.x) > 0.5 ? 1 : 0);
  const h = r.height * (isPhone ? 0.26 : 0.21);
  const moving = map.pB > 0.001 && map.pB < 0.999 ? 1 : 0;
  return { ...p, x: sx, y: sy - h * 0.4, h, roll: -dirX * 0.1 * moving, yaw: p.yaw + map.pB * 0.9 };
}
function measureAnchors() {
  anchors.length = 0;
  const max = ScrollTrigger.maxScroll(window);
  const vh = window.innerHeight;
  $$('[data-pose]').forEach((el) => {
    const name = el.dataset.pose;
    if (name === 'map') {
      if (!map.st) return;
      anchors.push({ y: map.st.start, get: routePose });
      anchors.push({ y: map.st.end, get: routePose });
      return;
    }
    // the pose is fully reached when the section's slot sits a little above the middle of the screen
    const r = (slots[name] || el).getBoundingClientRect();
    let y = r.top + window.scrollY + r.height / 2 - vh * 0.46;
    if (name === 'hero') y = 0;
    if (name === 'foot') y = max;
    anchors.push({ y: clamp(y, 0, max), get: () => slotPose(name) });
  });
  anchors.sort((a, b) => a.y - b.y);
}
function targetPose() {
  const y = window.scrollY;
  if (!anchors.length) return slotPose('hero');
  if (y <= anchors[0].y) return anchors[0].get();
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], b = anchors[i + 1];
    if (y < b.y) {
      const raw = clamp((y - a.y) / Math.max(1, b.y - a.y));
      const t = smooth(clamp((raw - 0.14) / 0.72));
      const pa = a.get(), pb = b.get();
      const out = {};
      KEYS.forEach((k) => { out[k] = lerp(pa[k], pb[k], t); });
      if (isPhone) {
        // phones: ride with the outgoing slot while shrinking, then grow in the next one, so it never crosses text
        const first = raw < 0.5;
        const base = first ? pa : pb;
        const s = first ? 1 - smooth(clamp(raw / 0.42)) : smooth(clamp((raw - 0.58) / 0.42));
        out.x = base.x; out.y = base.y; out.h = base.h * s;
      }
      return out;
    }
  }
  return anchors[anchors.length - 1].get();
}

/* ------------------------------------------------------------------ render loop */
const cur = { x: 0, y: 0, h: 0, yaw: 0, pitch: 0, roll: 0, lid: 0, bloom: 0, steam: 0, light: 1, atmo: 1, day: 0 };
let curInit = false;
const intro = { t: reduced ? 1 : 0 };
const drag = { yaw: 0, pitch: 0, on: false };
const peek = { v: 0 };
const ptr = { x: 0, y: 0, tx: 0, ty: 0, cx: -999, cy: -999 };
let velS = 0, flow = 0, clock = 0;
const screenBox = { cx: 0, cy: 0, h: 0 };
const nightKey = new THREE.Color(0xffb36b), dayKey = new THREE.Color(0xffd2a0);
const nightRim = new THREE.Color(0x7aa7ee), dayRim = new THREE.Color(0xc9d6e6);
const steamNight = new THREE.Color(0xf2e6d8), steamDay = new THREE.Color(0xcdbba6);
const tmpV = new THREE.Vector3();

function renderFrame(dtSec) {
  if (!gl.ok) return;
  const { W, H } = gl.size();
  clock += dtSec;
  const tp = reduced ? slotPose('hero') : targetPose();
  if (!curInit) { Object.assign(cur, tp); curInit = true; }
  const k = reduced ? 1 : 1 - Math.pow(1 - 0.085, dtSec * 60);
  const kPos = reduced ? 1 : 1 - Math.pow(1 - (isPhone ? 0.3 : 0.085), dtSec * 60);
  KEYS.forEach((key) => { cur[key] = lerp(cur[key], tp[key], key === 'x' || key === 'y' || key === 'h' ? kPos : k); });

  // smoothed scroll velocity and pointer
  velS = lerp(velS, clamp(velocity(), -80, 80), 1 - Math.pow(0.9, dtSec * 60));
  ptr.x = lerp(ptr.x, ptr.tx, 1 - Math.pow(0.94, dtSec * 60));
  ptr.y = lerp(ptr.y, ptr.ty, 1 - Math.pow(0.94, dtSec * 60));
  flow += dtSec * (1 + Math.abs(velS) * 0.35);

  const visH = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const visW = visH * (W / H);
  const it = intro.t;
  const motion = reduced ? 0 : 1;
  const cx = cur.x + ptr.x * W * 0.006 * motion;
  const cy = cur.y + (1 - it) * H * 0.42 + Math.sin(clock * 0.9) * H * 0.004 * motion;
  const hh = cur.h * (0.8 + 0.2 * it);
  Object.assign(screenBox, { cx, cy, h: hh });

  const { rig, t } = gl;
  rig.position.set((cx / W - 0.5) * visW, (0.5 - cy / H) * visH, 0);
  rig.scale.setScalar(Math.max(0.0001, (hh / H) * visH / TIFFIN_H));
  rig.rotation.set(
    cur.pitch + ptr.y * 0.1 * motion + drag.pitch,
    cur.yaw - (1 - it) * 1.3 + ptr.x * 0.22 * motion + Math.sin(clock * 0.35) * 0.06 * motion + drag.yaw + clamp(velS * 0.01, -0.45, 0.45) * motion,
    cur.roll,
  );

  // lid lift and steam bloom
  const lid = smooth(clamp(Math.max(cur.lid, peek.v)));
  t.lid.position.set(0, t.H * 3 + lid * 0.32, lid * 0.72);
  t.lid.rotation.x = -lid * 0.95;
  t.latches.forEach(({ pivot, s }) => { pivot.rotation.z = s * -lid * 1.5; });
  const bloom = Math.max(cur.bloom, peek.v);
  t.inner.intensity = bloom * 2.6;

  // lights: night (saffron key, blue rim) toward day (soft warm key, pale rim, brighter env)
  const d = cur.day;
  gl.key.color.copy(nightKey).lerp(dayKey, d);
  gl.key.intensity = 2.2 * cur.light;
  gl.rim.color.copy(nightRim).lerp(dayRim, d);
  gl.rim.intensity = lerp(3.0, 1.2, d);
  gl.scene.environmentIntensity = lerp(0.5, 1.05, d) + bloom * 0.1;
  gl.hemi.intensity = lerp(0.5, 0.9, d);

  // steam
  rig.updateMatrixWorld();
  t.body.localToWorld(tmpV.set(0, t.H * 3 + 0.08, 0));
  const su = gl.steamU;
  su.uEmit.value.copy(tmpV);
  su.uTime.value = clock;
  su.uWind.value = lerp(su.uWind.value, clamp(-velS * 0.03, -1.4, 1.4), 0.1);
  su.uScale.value = rig.scale.x;
  su.uBloom.value = bloom;
  su.uSpread.value = lerp(t.R * 0.55, t.R * 0.4, lid);
  su.uAmount.value = (cur.steam * (0.5 + 0.5 * lid) + bloom * 0.35) * it * lerp(1, 0.14, d);
  su.uColor.value.copy(steamNight).lerp(steamDay, d);

  const eu = gl.emberU;
  eu.uTime.value = clock;
  eu.uFlow.value = flow;
  eu.uAtmo.value = cur.atmo * it;
  eu.uPointer.value.set(ptr.x * visW * 0.5, -ptr.y * visH * 0.5);

  gl.renderer.render(gl.scene, gl.camera);
}

/* ------------------------------------------------------------------ loader + intro */
const loader = {
  el: $('#loader'), bar: $('#loaderBar'), pct: $('#loaderPct'), shown: 0, target: 0,
  set(v) { this.target = Math.max(this.target, v); },
};
function loaderTick() {
  loader.shown = lerp(loader.shown, loader.target, 0.12);
  if (loader.bar) loader.bar.style.transform = `scaleX(${loader.shown / 100})`;
  if (loader.pct) loader.pct.textContent = `${Math.round(loader.shown)}%`;
}

function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  const split = SplitText.create(heroTitle, { type: 'lines', mask: 'lines', linesClass: 'line' });
  const leadSplit = SplitText.create('.hero .lead', { type: 'lines', mask: 'lines' });
  gsap.set(split.lines, { yPercent: 110 });
  gsap.set(leadSplit.lines, { yPercent: 110 });
  gsap.set(['.hero .eyebrow', '.hero .cta-row', '.hero .ngo-line'], { autoAlpha: 0, y: 18 });
  tl.to('#loaderEdge', { attr: { d: 'M0,0 H1440 V0 Q720,120 0,0 Z' }, duration: 0.5, ease: 'power2.in' }, 0)
    .to('.loader-panel', { yPercent: -112, duration: 1.15, ease: 'expo.inOut' }, 0.05)
    .to('.loader-in', { y: -60, autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 0)
    .to(intro, { t: 1, duration: 1.8, ease: 'power3.out' }, 0.45)
    .to('.bar', { opacity: 1, duration: 0.9 }, 0.7)
    .to('.hero .eyebrow', { autoAlpha: 1, y: 0, duration: 0.9 }, 0.75)
    .to(split.lines, { yPercent: 0, duration: 1.15, stagger: 0.1 }, 0.8)
    .to(leadSplit.lines, { yPercent: 0, duration: 1, stagger: 0.08 }, 1.05)
    .to(['.hero .cta-row', '.hero .ngo-line'], { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1 }, 1.2)
    .to('.hero-hud', { opacity: 1, duration: 0.8 }, 1.4)
    .add(() => {
      loader.el.style.display = 'none';
      if (lenis) lenis.start();
      html.classList.add('ready');
    }, 1.2)
    .add(() => { split.revert(); leadSplit.revert(); window.__demoReady = true; });
  return tl;
}

/* ------------------------------------------------------------------ kinetic type (rebuilt on language switch) */
let kineticCtx = null;
function buildKinetic() {
  $$('[data-split="lines"]').forEach((el) => {
    if (el.closest('.hero')) return;
    SplitText.create(el, {
      type: 'lines', mask: 'lines', autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 110, duration: 1.05, ease: 'power4.out', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 84%', once: true },
        });
      },
    });
  });
  $$('[data-fill]').forEach((el) => {
    SplitText.create(el, {
      type: 'words', wordsClass: 'word', autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self.words, { opacity: 0.14 }, {
          opacity: 1, ease: 'none', stagger: 0.08,
          scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 40%', scrub: 1 },
        });
      },
    });
  });
  $$('.ch-title').forEach((el) => {
    gsap.fromTo(el, { clipPath: 'inset(-10% 100% -20% 0%)' }, {
      clipPath: 'inset(-10% -15% -20% 0%)', duration: 1.4, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 82%', once: true },
    });
  });
}

/* ------------------------------------------------------------------ permanent scroll motion */
function setupMap() {
  if (!map.svg) return;
  map.lenA = map.A.getTotalLength();
  map.lenB = map.B.getTotalLength();
  const maskPath = $('#walkMaskPath');
  maskPath.style.strokeDasharray = `${map.lenA} ${map.lenA}`;
  map.B.style.strokeDasharray = `${map.lenB} ${map.lenB}`;
  const sec = $('#ch2');
  if (reduced) { map.p = map.target = 1; drawMap(1); return; }
  if (!isPhone) {
    sec.classList.add('map-pinned');
    map.st = ScrollTrigger.create({
      trigger: sec, start: 'top top', end: '+=230%', pin: true, anticipatePin: 1,
      onUpdate: (s) => { map.target = s.progress; },
    });
  } else {
    map.st = ScrollTrigger.create({
      trigger: '.map', start: 'top 78%', end: 'bottom 38%',
      onUpdate: (s) => { map.target = s.progress; },
    });
  }
  gsap.to('.pin-k .halo, .vol .halo', { scale: 1.35, opacity: 0.4, transformOrigin: '50% 50%', duration: 1.4, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  drawMap(0);
}
const phases = $$('.phase'), psteps = $$('[data-pstep]');
const mapClock = $('#mapClock'), mapKm = $('#mapKm'), volDot = $('#volDot');
let lastPhase = -1;
function drawMap(p) {
  const pA = reduced ? 1 : clamp((p - 0.06) / 0.38);
  const pB = reduced ? 1 : clamp((p - 0.52) / 0.42);
  map.pA = pA; map.pB = pB;
  $('#walkMaskPath').style.strokeDashoffset = `${map.lenA * (1 - pA)}`;
  map.B.style.strokeDashoffset = `${map.lenB * (1 - pB)}`;
  const a = map.A.getPointAtLength(map.lenA * pA);
  volDot.setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)})`);
  volDot.style.opacity = pB > 0.02 ? 0 : 1;
  const mins = 46 + Math.round(p * 22);
  mapClock.textContent = `${mins >= 60 ? 22 : 21}:${String(mins % 60).padStart(2, '0')}`;
  mapKm.textContent = `${(pB * 2.4).toFixed(1)} km`;
  const ph = p < 0.5 ? 0 : 1;
  if (ph !== lastPhase) {
    phases.forEach((el, i) => el.classList.toggle('is-on', i === ph));
    lastPhase = ph;
  }
  psteps.forEach((el, i) => el.classList.toggle('is-on', (i === 0) || (i === 1 && p >= 0.5) || (i === 2 && pB >= 0.99)));
}

function setupScroll() {
  setupMap();

  // night grades toward dawn across the three chapters
  const sky = $('.sky');
  gsap.timeline({ scrollTrigger: { trigger: '#ch1', start: 'top 70%', endTrigger: '#ch3', end: 'center center', scrub: 1 } })
    .to(sky, { backgroundColor: '#141E36', ease: 'none', duration: 1 })
    .to(sky, { backgroundColor: '#2A1E1A', ease: 'none', duration: 1 })
    .to('.dawn', { opacity: 1, ease: 'none', duration: 1 }, '<')
    .to('.stars', { opacity: 0, ease: 'none', duration: 1 }, '<');
  gsap.to('.stars', { backgroundPosition: '0px -520px', ease: 'none', scrollTrigger: { trigger: document.documentElement, start: 0, end: 'max', scrub: true } });

  // sunrise: the cream day opens as a growing disc from the horizon
  gsap.fromTo('#sunrise', { clipPath: 'circle(0% at 50% 72vh)' }, {
    clipPath: 'circle(150% at 50% 72vh)', ease: 'none',
    scrollTrigger: { trigger: '#day', start: 'top bottom', end: 'top top', scrub: true },
  });
  // the cream lifts off the footer like a tiffin lid
  gsap.to('#lidEdge', {
    attr: { d: 'M0,0 H1440 V0 Q720,300 0,0 Z' }, ease: 'none',
    scrollTrigger: { trigger: '#foot', start: 'top bottom', end: 'top 25%', scrub: true },
  });
  gsap.from('.foot-in', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '#foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  const giant = SplitText.create('.giant-w', { type: 'chars', mask: 'chars' });
  gsap.from(giant.chars, { yPercent: 105, duration: 1.2, ease: 'expo.out', stagger: 0.045, scrollTrigger: { trigger: '.giant', start: 'top 92%', once: true } });

  // parallax depth layers
  $$('[data-depth]').forEach((el) => {
    if (el.classList.contains('stars')) return;
    const d = parseFloat(el.dataset.depth);
    const host = el.closest('section') || el.parentElement;
    gsap.fromTo(el, { y: () => -d * window.innerHeight * 0.5 }, {
      y: () => d * window.innerHeight * 0.5, ease: 'none',
      scrollTrigger: { trigger: host, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    });
  });

  // reveals for rows, cards and notes
  gsap.set('.step, .ticket, .note, .counts li, .rows li, .foot-links a, .legend li, .fao .cite, .live-notes', { autoAlpha: 0, y: 28 });
  ScrollTrigger.batch('.step, .ticket, .note, .counts li, .rows li, .foot-links a, .legend li, .fao .cite, .live-notes', {
    start: 'top 88%', once: true,
    onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.95, ease: 'power3.out', stagger: 0.08, overwrite: true }),
  });
  $$('.ch-head').forEach((head) => {
    const rule = document.createElement('span');
    rule.className = 'ch-rule';
    head.appendChild(rule);
    gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: head, start: 'top 80%', once: true } });
  });

  // counters count up once
  $$('[data-count]').forEach((el) => {
    const end = +el.dataset.count, o = { v: 0 };
    el.textContent = '0';
    ScrollTrigger.create({
      trigger: el, start: 'top 86%', once: true,
      onEnter: () => gsap.to(o, { v: end, duration: 1.7, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en-IN'); } }),
    });
  });

  // header colour over the day, chapter rail
  const bar = $('#bar'), cursor = $('.cursor');
  ScrollTrigger.create({
    trigger: '#day', start: 'top 36px', end: 'bottom 36px',
    onToggle: (s) => { bar.classList.toggle('on-day', s.isActive); cursor.classList.toggle('on-day', s.isActive); },
  });
  ['ch1', 'ch2', 'ch3'].forEach((id) => {
    const link = $(`[data-rail="${id}"]`);
    ScrollTrigger.create({ trigger: `#${id}`, start: 'top center', end: 'bottom center', onToggle: (s) => link.classList.toggle('is-on', s.isActive) });
  });
  gsap.fromTo('#railFill', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#ch1', start: 'top center', endTrigger: '#ch3', end: 'bottom center', scrub: true } });
}

/* ------------------------------------------------------------------ marquee driven by scroll velocity */
const mq = { x: 0, track: $('#mqTrack'), skew: 0 };
function marqueeTick(dt) {
  if (!mq.track || reduced) return;
  const half = mq.track.scrollWidth / 2;
  const v = velS;
  mq.x -= (46 + Math.abs(v) * 3.2) * dt * (v < -1 ? -1 : 1);
  if (mq.x <= -half) mq.x += half;
  if (mq.x > 0) mq.x -= half;
  mq.skew = lerp(mq.skew, clamp(-v * 0.22, -7, 7), 0.12);
  mq.track.style.transform = `translate3d(${mq.x.toFixed(2)}px,0,0) skewX(${mq.skew.toFixed(2)}deg)`;
}

/* ------------------------------------------------------------------ pointer: cursor, magnetic buttons, tiffin drag and peek */
function overTiffin(x, y) {
  if (!gl.ok || screenBox.h < 20) return false;
  const dx = (x - screenBox.cx) / (screenBox.h * TIFFIN_AR * 0.55);
  const dy = (y - screenBox.cy) / (screenBox.h * 0.55);
  return dx * dx + dy * dy < 1;
}
function doPeek() {
  if (reduced) return;
  gsap.timeline()
    .to(peek, { v: 1, duration: 0.8, ease: 'power3.out' })
    .to(peek, { v: 0, duration: 1.1, ease: 'power3.inOut' }, '+=1.2');
}
function setupPointer() {
  const cursor = $('.cursor'), dot = $('.c-dot'), ring = $('.c-ring');
  let down = null;
  if (fine && !reduced) {
    html.classList.add('has-cursor');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' }), dy = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      cursor.classList.add('is-live');
      const interactive = e.target.closest('a, button');
      cursor.classList.toggle('is-link', !!interactive);
      cursor.classList.toggle('is-drag', !interactive && (drag.on || overTiffin(e.clientX, e.clientY)));
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('is-live'));
    $$('[data-magnetic]').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' }), my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.3); my((e.clientY - (r.top + r.height / 2)) * 0.3);
      });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
  }
  window.addEventListener('pointermove', (e) => {
    ptr.tx = (e.clientX / window.innerWidth) * 2 - 1;
    ptr.ty = (e.clientY / window.innerHeight) * 2 - 1;
    if (drag.on && down) {
      drag.yaw = down.yaw + (e.clientX - down.x) * 0.012;
      drag.pitch = clamp(down.pitch + (e.clientY - down.y) * 0.006, -0.6, 0.6);
      down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
    }
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button, input, label, [data-magnetic]')) return;
    if (!overTiffin(e.clientX, e.clientY)) return;
    down = { x: e.clientX, y: e.clientY, yaw: drag.yaw, pitch: drag.pitch, moved: 0, t: performance.now(), type: e.pointerType };
    if (e.pointerType !== 'touch') { drag.on = true; gsap.killTweensOf(drag); html.classList.add('dragging'); }
  });
  window.addEventListener('pointerup', (e) => {
    if (!down) return;
    const tap = down.moved < 6 && performance.now() - down.t < 450 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8;
    if (tap) doPeek();
    if (drag.on) gsap.to(drag, { yaw: 0, pitch: 0, duration: 1.6, ease: 'power3.out' });
    drag.on = false; down = null; html.classList.remove('dragging');
  });
}

/* ------------------------------------------------------------------ language switch */
function setLang(next) {
  if (next === lang) return;
  lang = next;
  html.lang = next;
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === next)));
  if (kineticCtx) kineticCtx.revert();
  $$('[data-i18n]').forEach((el) => {
    const k = el.dataset.i18n;
    el.textContent = next === 'hi' ? (HI[k] || EN[k]) : EN[k];
  });
  setTitle(heroTitle, next === 'hi' ? HI['landing.title'] : EN['landing.title']);
  if (!reduced) kineticCtx = gsap.context(buildKinetic);
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
$$('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

/* ------------------------------------------------------------------ boot */
function boot() {
  loader.set(12);
  const loaderTimer = reduced ? null : gsap.ticker.add(loaderTick);
  let glReady = false;
  try { glReady = initGL(); } catch (e) { glReady = false; }
  if (!glReady) html.classList.add('no-webgl');
  loader.set(55);

  const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2600))]);
  const minTime = new Promise((r) => setTimeout(r, reduced ? 0 : 900));

  Promise.all([fontsReady, minTime]).then(() => {
    loader.set(100);
    if (!reduced) {
      kineticCtx = gsap.context(buildKinetic);
      setupScroll();
    } else {
      setupMap();
      loader.el.style.display = 'none';
      window.__demoReady = true;
    }
    setupPointer();
    ScrollTrigger.addEventListener('refresh', measureAnchors);
    ScrollTrigger.refresh();
    measureAnchors();

    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reduced) {
        map.p = lerp(map.p, map.target, 1 - Math.pow(1 - 0.12, dt * 60));
        if (Math.abs(map.p - map.target) > 0.0005 || map.p === 0) drawMap(map.p);
      }
      marqueeTick(dt);
      if (!document.hidden) renderFrame(dt);
    };
    if (reduced) {
      renderFrame(0.016);
      window.addEventListener('resize', () => requestAnimationFrame(() => renderFrame(0.016)));
      document.fonts.ready.then(() => renderFrame(0.016));
    } else {
      gsap.ticker.add(tick);
      setTimeout(() => {
        if (loaderTimer) gsap.ticker.remove(loaderTick);
        loaderTick();
        heroIntro();
      }, 260);
    }
  });
}
window.__demo = { get lenis() { return lenis; }, anchors, screenBox };
boot();
