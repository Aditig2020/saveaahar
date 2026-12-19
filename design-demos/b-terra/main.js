// SaveAahar · design demo B · "Haath se haath"
// One fixed WebGL canvas: a hand-thrown terracotta bowl printed with a riso halftone,
// filling with rice as the story goes on. GSAP + ScrollTrigger + SplitText + Lenis.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const html = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { gsap, ScrollTrigger, SplitText, Lenis } = window;
const loaderEl = $('#loader');

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const PHONE = innerWidth < 760;
const isNarrow = () => innerWidth < 760;
if (fine) html.classList.add('fine');

/* ---------------- Copy: exact strings from the app's en.ts / hi.ts (landing.*, impact.*) ---------------- */
const MARK_SVG = '<svg class="mark-line" viewBox="0 0 220 24" preserveAspectRatio="none" aria-hidden="true"><path d="M3 15 C 30 7, 52 20, 82 12 S 140 6, 170 13 S 205 16, 217 9"/></svg>';
const T = {
  en: {
    'landing.eyebrow': 'Food rescue for your neighbourhood',
    'landing.title': `Extra food? Let it reach someone <span class="mark">hungry.${MARK_SVG}</span>`,
    'landing.lead': "Restaurants, weddings, hostels and homes post food they can't use. Volunteers and NGOs nearby pick it up and deliver it to people who need it.",
    'landing.ctaDonate': 'I have extra food',
    'landing.ctaHelp': 'I want to help deliver',
    'landing.ngoLine': 'Run an NGO or shelter?',
    'landing.ngoLink': 'Ask for food here',
    'landing.problemTitle': 'Why it matters',
    'landing.fao': 'The FAO estimates that 1.3 billion tonnes of food, about one-third of all food produced for people, is lost or wasted every year.',
    'landing.faoSource': 'Food and Agriculture Organization of the United Nations (FAO)',
    'landing.problemBody': 'A lot of that is good, cooked food thrown away after a party or a busy day. SaveAahar helps it reach people nearby while it is still fresh.',
    'landing.howTitle': 'How it works',
    'landing.forDonors': 'If you have extra food',
    'landing.donor1': 'Post it in a minute',
    'landing.donor1b': 'Say what it is, how many people it can feed, and when it can be picked up.',
    'landing.donor2': 'A volunteer claims it',
    'landing.donor2b': 'Someone nearby says “I\'ll pick it up”. You see who is coming.',
    'landing.donor3': 'See where it went',
    'landing.donor3b': 'You get a message when the food is delivered, and how many people it fed.',
    'landing.forVolunteers': 'If you want to help',
    'landing.vol1': 'See food near you',
    'landing.vol1b': 'A list and a map of food waiting for pickup, closest first.',
    'landing.vol2': 'Claim and pick up',
    'landing.vol2b': 'Tap to claim, get directions, and collect it before the time runs out.',
    'landing.vol3': 'Deliver and mark done',
    'landing.vol3b': 'Take it to a shelter or people in need, then tell us how many you fed.',
    'landing.liveTitle': 'So far on SaveAahar',
    'landing.seeImpact': 'See full impact',
    'landing.trustTitle': 'Safe and simple',
    'landing.trust1': 'NGOs and food businesses can get a verified badge after we check their registration.',
    'landing.trust2': 'Donors confirm a short food-safety checklist before cooked food is shared.',
    'landing.trust3': 'Only one person can claim each donation, so nobody makes a wasted trip.',
    'impact.meals': 'Meals delivered',
    'impact.donations': 'Donations completed',
    'impact.volunteers': 'Volunteers who delivered',
    'impact.kgSaved': 'Food saved',
    'impact.kgNote': 'Food saved is an estimate: 0.4 kg per plate.',
    'nav.impact': 'Impact',
    'auth.signIn': 'Sign in',
    'auth.join': 'Join SaveAahar',
    'footer.tagline': 'Good food should feed people, not bins.',
    'signup.ngoBody': 'We feed people in need and can receive or collect food.',
    // demo-only labels
    'fig.hero': 'A hand-thrown bowl, still empty. Move your cursor over it.',
    'fig.why': 'Tipped over. Good food falls straight past it.',
    'fig.how': 'Passed hand to hand, filling as it goes.',
    'fig.live': 'Full, and heaped over the rim.',
    'fig.tonnes': 'billion tonnes<br>every year',
    'fig.third': 'about one-third',
    'fig.lost': 'lost or wasted',
    'hint.scroll': 'Scroll to fill the bowl',
    'tag.donor': 'Donor', 'tag.vol': 'Volunteer', 'tag.trust': 'Trust',
    'tag.t1': 'Verified badge', 'tag.t2': 'Safety checklist', 'tag.t3': 'One claim each',
  },
  hi: {
    'landing.eyebrow': 'आपके मोहल्ले के लिए खाना बचाओ मुहिम',
    'landing.title': `खाना बच गया? उसे किसी भूखे तक <span class="mark">पहुँचाइए।${MARK_SVG}</span>`,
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
    'nav.impact': 'असर',
    'auth.signIn': 'साइन इन',
    'auth.join': 'SaveAahar से जुड़ें',
    'footer.tagline': 'अच्छा खाना लोगों का पेट भरे, कूड़ेदान नहीं।',
    'signup.ngoBody': 'हम ज़रूरतमंदों को खाना खिलाते हैं और खाना ले या मँगा सकते हैं।',
    'fig.hero': 'हाथ से बनी कटोरी, अभी खाली। कर्सर इस पर घुमाइए।',
    'fig.why': 'उलटी पड़ी कटोरी। अच्छा खाना सीधे बाहर गिर जाता है।',
    'fig.how': 'हाथ से हाथ, भरती हुई कटोरी।',
    'fig.live': 'भरी हुई, किनारे से ऊपर तक।',
    'fig.tonnes': 'अरब टन<br>हर साल',
    'fig.third': 'लगभग एक-तिहाई',
    'fig.lost': 'खराब या बर्बाद',
    'hint.scroll': 'कटोरी भरने के लिए स्क्रॉल करें',
    'tag.donor': 'दानदाता', 'tag.vol': 'वॉलंटियर', 'tag.trust': 'भरोसा',
    'tag.t1': 'सत्यापित बैज', 'tag.t2': 'सुरक्षा जाँच-सूची', 'tag.t3': 'एक दान, एक व्यक्ति',
  },
};

/* ---------------- Paper grain (generated once, no image request) ---------------- */
function makeGrain() {
  const S = 240, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const a = Math.pow(Math.random(), 2.6) * 0.15;
    img.data[i * 4] = 92; img.data[i * 4 + 1] = 70; img.data[i * 4 + 2] = 48;
    img.data[i * 4 + 3] = a * 255;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(106,86,66,.10)'; g.lineWidth = 0.7;
  for (let i = 0; i < 26; i++) { // paper fibres
    const x = Math.random() * S, y = Math.random() * S, l = 6 + Math.random() * 16, a = Math.random() * Math.PI;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 2, y + Math.sin(a) * l * .5 - 2, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  $('.paper-grain').style.setProperty('--grain', `url(${c.toDataURL('image/png')})`);
}
try { makeGrain(); } catch (e) { /* decorative only */ }

/* ---------------- Shaped edges (torn paper, hand-drawn waves) ---------------- */
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tornPaths(seed, W = 1440, H = 64, n = 92) {
  const r = rng(seed * 977 + 13), xs = [], ns = [];
  for (let i = 0; i <= n; i++) { xs.push(i === 0 ? 0 : i === n ? W : W * i / n + (r() - .5) * 8); ns.push(.55 * Math.sin(i * .37 + seed) + .45 * (r() * 2 - 1)); }
  const build = (amp, base, lift = 0) => `M0 ${H} ` + xs.map((x, i) => `L${x.toFixed(1)} ${Math.max(1, Math.min(H - 4, base + amp * ns[i] - lift)).toFixed(1)}`).join(' ') + ` L${W} ${H}Z`;
  return { p1: build(6, 46), p2: build(13, 30), f1: build(6, 46, 3), f2: build(13, 30, 3.6) };
}
function smooth(points) { // Catmull-Rom through points, as cubic beziers
  let d = '';
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
function wavePaths() { // hangs down from the bottom of a section (viewBox 0 0 1440 90)
  const xs = [1440, 1230, 1010, 780, 560, 330, 140, 0], amp = [.3, .9, .5, 1, .35, .8, .55, .3];
  const at = (k) => xs.map((x, i) => [x, 6 + amp[i] * k * (i % 2 ? 1 : .45)]);
  const mk = (k) => { const p = at(k); return `M0 0 L1440 0 L${p[0][0]} ${p[0][1]}` + smooth(p) + ' Z'; };
  return { p1: mk(8), p2: mk(74) };
}
function handPaths() { // rises from the top of the NGO panel (viewBox 0 0 1440 120)
  const xs = [0, 180, 420, 640, 880, 1100, 1300, 1440], amp = [.5, .2, .95, .35, .8, .15, .7, .4];
  const mk = (k, base) => { const p = xs.map((x, i) => [x, base - amp[i] * k]); return `M0 120 L0 ${p[0][1]}` + smooth(p) + ' L1440 120 Z'; };
  return { p1: mk(4, 112), p2: mk(92, 116) };
}
const edgeData = new Map();
$$('svg[data-edge]').forEach((svg) => {
  const kind = svg.dataset.edge, paper = $('.edge-paper', svg), fiber = $('.edge-fiber', svg);
  let d;
  if (kind === 'torn') d = tornPaths(+svg.dataset.seed || 1);
  else if (kind === 'wave') d = wavePaths();
  else d = handPaths();
  paper.setAttribute('d', reduced ? d.p2 : d.p1);
  if (fiber && d.f1) fiber.setAttribute('d', reduced ? d.f2 : d.f1);
  edgeData.set(svg, d);
});
{ // loader edge: torn edge hanging below the loader panel
  const r = rng(51), pts = []; for (let i = 0; i <= 80; i++) pts.push(`L${(1440 * i / 80).toFixed(1)} ${(14 + r() * 22 + 8 * Math.sin(i * .5)).toFixed(1)}`);
  $('.loader-edge .edge-paper').setAttribute('d', `M0 0 ${pts.join(' ')} L1440 0Z`);
  $('.loader-edge .edge-fiber').setAttribute('d', `M0 0 ${pts.map((p) => p.replace(/ ([\d.]+)$/, (m, y) => ' ' + (+y + 3).toFixed(1))).join(' ')} L1440 0Z`);
}

if (!gsap || !ScrollTrigger) { // libraries missing: show the page as is
  loaderEl.style.display = 'none';
  throw new Error('GSAP missing');
}
gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });
loaderEl.classList.add('is-controlled');

/* ---------------- Scroll engine ---------------- */
let lenis = null;
if (!reduced && Lenis) {
  lenis = new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
if (!reduced) { html.style.overflow = 'hidden'; }
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); const el = id.length > 1 ? $(id) : null;
  if (!el && id !== '#top') return;
  e.preventDefault();
  const target = id === '#top' ? 0 : el;
  if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4 });
  else (id === '#top' ? window.scrollTo(0, 0) : el.scrollIntoView());
  if (el) el.setAttribute('tabindex', '-1'), el.focus({ preventScroll: true });
}));

/* ---------------- Pointer ---------------- */
const pointer = { x: innerWidth * .6, y: innerHeight * .5, nx: 0, ny: 0, active: 0, speed: 0, lastT: 0 };
function onPointer(cx, cy) {
  const now = performance.now(), dt = Math.max(16, now - pointer.lastT);
  const d = Math.hypot(cx - pointer.x, cy - pointer.y);
  pointer.speed = Math.min(4000, d / dt * 1000);
  pointer.x = cx; pointer.y = cy; pointer.lastT = now;
  pointer.nx = (cx / innerWidth) * 2 - 1; pointer.ny = -(cy / innerHeight) * 2 + 1;
  pointer.active = 1;
}
addEventListener('pointermove', (e) => onPointer(e.clientX, e.clientY), { passive: true });
addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) onPointer(t.clientX, t.clientY); }, { passive: true });

/* =================================================================================
   3D STAGE
   ================================================================================= */
const SEC = {
  hero: { pitch: 0.56, roll: -0.10, spin: 0.10, fill: 0.0, fall: 1.0, size: 0.9, atmo: 0.6 },
  why: { pitch: 0.42, roll: -1.22, spin: 0.0, fill: 0.0, fall: 2.4, size: 0.8, atmo: 1.0 },
  how: { pitch: 0.58, roll: -0.24, spin: 0.06, fill: 0.12, fall: 0.8, size: 0.96, atmo: 0.4 },
  live: { pitch: 0.50, roll: 0.06, spin: 0.08, fill: 1.0, fall: 0.6, size: 0.9, atmo: 0.35 },
  trust: { pitch: 0.55, roll: 0.0, spin: 0.35, fill: 1.0, fall: 0.5, size: 0.94, atmo: 0.3 },
  ngo: { pitch: 0.46, roll: -0.10, spin: 0.08, fill: 1.0, fall: 0.6, size: 0.76, atmo: 0.16 },
  foot: { pitch: 0.52, roll: 0.0, spin: 0.25, fill: 1.0, fall: 0.4, size: 0.96, atmo: 0.25 },
};
const slots = $$('[data-slot]').map((el) => ({ el, key: el.dataset.slot }));
let howP = 0;
let introV = reduced ? 1 : 0;

const stage = (() => {
  const canvas = $('#stage');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !PHONE, powerPreference: PHONE ? 'default' : 'high-performance' });
    if (!renderer.getContext()) throw new Error('no ctx');
  } catch (e) { html.classList.add('no-webgl'); return null; }
  let alive = true;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); alive = false; html.classList.add('no-webgl'); });

  const DPR = Math.min(devicePixelRatio || 1, PHONE ? 1.25 : 1.6);
  renderer.setPixelRatio(DPR);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 60);
  camera.position.set(0, 0, 12);
  const TANH = Math.tan(THREE.MathUtils.degToRad(15));
  const halfH = (z) => TANH * (12 - z);
  const halfW = (z) => halfH(z) * camera.aspect;

  const key = new THREE.DirectionalLight(0xffd3a3, 2.7); key.position.set(-4.5, 6, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc4ff, 2.2); rim.position.set(5, 2.5, -6); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff3e2, 0x7a5a3c, 0.45));

  /* ---- riso halftone, shared by every material that wants the print look ---- */
  const HT = {
    uPointer: { value: new THREE.Vector2(-9999, -9999) },
    uPointerOn: { value: 0 },
    uNear: { value: 110 * DPR },
    uCell: { value: 5.2 * DPR },
    uHalftone: { value: 1.0 },
    uPaper: { value: new THREE.Vector3(0.957, 0.871, 0.769) },
    uInkA: { value: new THREE.Vector3(0.82, 0.58, 0.46) },
    uInkB: { value: new THREE.Vector3(0.62, 0.55, 0.52) },
  };
  const HT_HEAD = `uniform vec2 uPointer; uniform float uPointerOn; uniform float uNear; uniform float uCell; uniform float uHalftone; uniform vec3 uPaper; uniform vec3 uInkA; uniform vec3 uInkB;\n`;
  const HT_BOWL = `
  {
    vec3 col = gl_FragColor.rgb;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec2 fc = gl_FragCoord.xy;
    float pd = length(fc - uPointer);
    float near = uPointerOn * exp(-(pd * pd) / (2.0 * uNear * uNear));
    float cell = uCell;
    float aa = 1.1 / cell;
    vec2 gA = fract(mat2(0.927, 0.375, -0.375, 0.927) * fc / cell) - 0.5;
    float covA = smoothstep(0.78, 0.1, lum) * 0.92 + 0.04;
    float rA = min(0.72, sqrt(covA) * 0.57 * (1.0 + near * 0.6) + near * 0.06);
    float dA = 1.0 - smoothstep(rA - aa, rA + aa, length(gA));
    vec2 gB = fract(mat2(0.391, 0.921, -0.921, 0.391) * (fc + vec2(1.3, -0.9)) / cell) - 0.5;
    float covB = max(smoothstep(0.36, 0.04, lum), near * 0.55);
    float rB = min(0.7, sqrt(covB) * 0.62 * (1.0 + near * 0.5));
    float dB = 1.0 - smoothstep(rB - aa, rB + aa, length(gB));
    // gaps lift toward the paper, dots sink into clay ink: the print keeps the bowl's own shading
    vec3 paperC = mix(col * 1.12, uPaper, 0.5);
    vec3 inkC = col * uInkA;
    vec3 riso = mix(paperC, inkC, dA);
    riso *= mix(vec3(1.0), uInkB, dB);
    gl_FragColor.rgb = mix(col, riso, uHalftone);
  }`;
  const HT_RICE = `
  {
    vec3 col = gl_FragColor.rgb;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec2 fc = gl_FragCoord.xy;
    float cell = uCell * 0.8;
    float aa = 1.1 / cell;
    vec2 g = fract(mat2(0.391, 0.921, -0.921, 0.391) * fc / cell) - 0.5;
    float cov = smoothstep(0.86, 0.38, lum);
    float r = sqrt(cov) * 0.6;
    float d = 1.0 - smoothstep(r - aa, r + aa, length(g));
    vec3 base = mix(col, vec3(0.985, 0.962, 0.915), 0.55);
    gl_FragColor.rgb = mix(base, vec3(0.42, 0.32, 0.22), d * 0.85);
  }`;
  const HT_ATMO = `
  {
    float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
    float sh = smoothstep(0.9, 0.42, lum);
    gl_FragColor.rgb = mix(vec3(0.992, 0.978, 0.945), vec3(0.64, 0.53, 0.40), sh * 0.85);
  }`;
  const printify = (mat, body) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, HT);
      sh.fragmentShader = HT_HEAD + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + body);
    };
    mat.customProgramCacheKey = () => body.length.toString();
  };

  /* ---- bowl: lathe profile with a thrown-by-hand wobble ---- */
  const PROFILE = [[0.001, 0], [0.30, 0], [0.36, 0.012], [0.38, 0.05], [0.37, 0.085], [0.42, 0.10], [0.55, 0.15], [0.70, 0.24], [0.84, 0.37], [0.95, 0.53], [1.02, 0.70], [1.055, 0.85], [1.065, 0.95], [1.058, 1.0], [1.04, 1.022], [1.012, 1.018], [0.995, 0.99], [0.985, 0.93], [0.965, 0.80], [0.92, 0.64], [0.83, 0.47], [0.70, 0.33], [0.53, 0.23], [0.33, 0.175], [0.15, 0.16], [0.001, 0.158]];
  const INNER = [[0.158, 0.0], [0.16, 0.15], [0.175, 0.33], [0.23, 0.53], [0.33, 0.70], [0.47, 0.83], [0.64, 0.92], [0.80, 0.965], [0.93, 0.985], [0.99, 0.995]];
  const innerR = (y) => {
    for (let i = 0; i < INNER.length - 1; i++) {
      const [y0, r0] = INNER[i], [y1, r1] = INNER[i + 1];
      if (y <= y1) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0));
    }
    return INNER[INNER.length - 1][1];
  };
  const SEGS = PHONE ? 80 : 128;
  const curvePts = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y))).getSpacedPoints(PHONE ? 110 : 170);
  const bowlGeo = new THREE.LatheGeometry(curvePts, SEGS);
  {
    const pos = bowlGeo.attributes.position, n = pos.count, colors = new Float32Array(n * 3);
    const P0 = curvePts.length; let jLip = 0;
    curvePts.forEach((p, j) => { if (p.y > curvePts[jLip].y) jLip = j; });
    const base = new THREE.Color('#B9673F'), dark = new THREE.Color('#7E3F22'), light = new THREE.Color('#CE7E52'), c = new THREE.Color();
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < n; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const th = Math.atan2(z, x);
      if (r > 1e-4) {
        const k = 1 + 0.016 * Math.sin(3 * th + 0.7 + y * 1.3) + 0.009 * Math.sin(5 * th + 2.1 - y * 2.0) + 0.004 * Math.sin(11 * th + y * 6.0);
        const ridge = (y > 0.12 && y < 0.97 && (i % curvePts.length) < jLip) ? 0.0016 * Math.sin(y * 40 + th * 0.5) : 0;
        const nr = r * k + ridge;
        x = nr * Math.cos(th); z = nr * Math.sin(th);
      }
      y += 0.018 * Math.sin(2 * th + 1.1) * sm(0.78, 1.03, y) + 0.006 * Math.sin(7 * th) * sm(0.9, 1.03, y);
      pos.setXYZ(i, x, y, z);
      // fired clay: mottled, darker fire clouds, a paler lip
      const j = i % P0, isInner = j > jLip;
      const mott = 0.5 + 0.5 * Math.sin(th * 4.0 + y * 7.0) * Math.cos(th * 2.0 - y * 3.0);
      const cloud = sm(0.55, 0.95, 0.5 + 0.5 * Math.sin(th * 1.7 + 0.8) * Math.sin(y * 3.1 + 1.2));
      c.copy(base).lerp(light, mott * 0.35 + sm(0.9, 1.02, y) * 0.3).lerp(dark, cloud * 0.35 + sm(0.1, 0.0, y) * 0.3);
      if (isInner) c.multiplyScalar(0.5 + 0.38 * sm(0.15, 0.98, y)); // the inside sits in its own shade
      else c.lerp(light, sm(0.93, 1.02, y) * 0.45);                   // a paler, worn lip
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    bowlGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    bowlGeo.computeVertexNormals();
    const nrm = bowlGeo.attributes.normal, P = curvePts.length, v = new THREE.Vector3();
    for (let j = 0; j < P; j++) { // weld the lathe seam
      const a = j, b = SEGS * P + j;
      v.set(nrm.getX(a) + nrm.getX(b), nrm.getY(a) + nrm.getY(b), nrm.getZ(a) + nrm.getZ(b)).normalize();
      nrm.setXYZ(a, v.x, v.y, v.z); nrm.setXYZ(b, v.x, v.y, v.z);
    }
  }
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.94, metalness: 0, envMapIntensity: 0.7, side: THREE.FrontSide });
  printify(bowlMat, HT_BOWL);
  const bowl = new THREE.Mesh(bowlGeo, bowlMat);

  // rig > tilt > spin > (bowl, pile, pile grains); bowl centred on its pivot
  const rig = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group(), inner = new THREE.Group();
  inner.position.y = -0.56;
  scene.add(rig); rig.add(tilt); tilt.add(spin); spin.add(inner); inner.add(bowl);

  /* ---- rice ---- */
  const riceTex = (() => {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = '#E9DEC6'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1500; i++) {
      const x = Math.random() * S, y = Math.random() * S, a = Math.random() * Math.PI, l = 12 + Math.random() * 5;
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = `rgba(${150 + Math.random() * 30},${125 + Math.random() * 25},${92 + Math.random() * 20},.45)`;
      g.beginPath(); g.ellipse(1.2, 1.8, l, 4.6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgb(${248 + Math.random() * 7},${242 + Math.random() * 10},${226 + Math.random() * 18})`;
      g.beginPath(); g.ellipse(0, 0, l, 4.2, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
    t.anisotropy = 4;
    return t;
  })();
  const pileGeo = new THREE.CircleGeometry(1, 72, 0, Math.PI * 2);
  pileGeo.rotateX(-Math.PI / 2);
  {
    const p = pileGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r2 = x * x + z * z;
      p.setY(i, (1 - r2) + 0.05 * Math.sin(x * 9 + z * 4) * Math.cos(z * 7) * (1 - r2));
    }
    pileGeo.computeVertexNormals();
  }
  const riceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: riceTex, roughness: 0.82, metalness: 0, envMapIntensity: 0.6 });
  printify(riceMat, HT_RICE);
  const pile = new THREE.Mesh(pileGeo, riceMat);
  pile.visible = false; inner.add(pile);

  const grainGeo = new THREE.CapsuleGeometry(0.021, 0.058, 3, 8);
  const grainMat = new THREE.MeshStandardMaterial({ color: 0xfffbf1, roughness: 0.5, metalness: 0, envMapIntensity: 0.8 });
  printify(grainMat, HT_RICE);
  const atmoMat = new THREE.MeshStandardMaterial({ color: 0xfffbf1, roughness: 0.55, metalness: 0, envMapIntensity: 0.8 });
  printify(atmoMat, HT_ATMO);
  const dummy = new THREE.Object3D();
  const r01 = Math.random;

  // grains lying on the pile surface (bowl space)
  const PILE_N = PHONE ? 260 : 540;
  const pileGrains = new THREE.InstancedMesh(grainGeo, grainMat, PILE_N);
  pileGrains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pg = [];
  for (let i = 0; i < PILE_N; i++) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r01() - .5) * 0.5, r01() * Math.PI * 2, Math.PI / 2 + (r01() - .5) * 0.6));
    pg.push({ u: Math.sqrt(r01()) * 0.95, a: r01() * Math.PI * 2, q, s: 0.85 + r01() * 0.35 });
  }
  pileGrains.visible = false; inner.add(pileGrains);
  let lastFill = -1;
  function layPile(f) {
    if (Math.abs(f - lastFill) < 0.0008) return;
    lastFill = f;
    const show = f > 0.008;
    pile.visible = pileGrains.visible = show;
    if (!show) return;
    const h = 0.17 + 0.70 * Math.pow(f, 0.85);
    const R = innerR(h) * 0.962;
    const mound = 0.014 + 0.30 * Math.pow(f, 1.6);
    pile.position.y = h; pile.scale.set(R, mound, R);
    riceTex.repeat.set(1.3 * R + 0.2, 1.3 * R + 0.2);
    for (let i = 0; i < PILE_N; i++) {
      const g = pg[i], rr = g.u * R;
      dummy.position.set(rr * Math.cos(g.a), h + mound * (1 - g.u * g.u) + 0.014, rr * Math.sin(g.a));
      dummy.quaternion.copy(g.q);
      dummy.scale.setScalar(g.s * (0.6 + 0.4 * Math.min(1, f * 6)));
      dummy.updateMatrix();
      pileGrains.setMatrixAt(i, dummy.matrix);
    }
    pileGrains.instanceMatrix.needsUpdate = true;
    pileTop = h + mound;
  }
  let pileTop = 0.17;

  // a pour stream from above, while the bowl fills (rig space, falls straight down)
  const STREAM_N = PHONE ? 40 : 90;
  const stream = new THREE.InstancedMesh(grainGeo, atmoMat, STREAM_N);
  stream.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const sg = Array.from({ length: STREAM_N }, () => ({ on: false, p: new THREE.Vector3(), vy: 0, q: new THREE.Quaternion(), w: new THREE.Vector3(r01() - .5, r01() - .5, r01() - .5).normalize(), ws: 4 + r01() * 8 }));
  rig.add(stream);
  let spawnAcc = 0;
  const target = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

  // atmosphere: loose grains drifting down through the page (world space), stirred by the pointer
  const ATMO_N = PHONE ? 110 : 220;
  const atmo = new THREE.InstancedMesh(grainGeo, atmoMat, ATMO_N);
  atmo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const ag = [];
  for (let i = 0; i < ATMO_N; i++) {
    const z = -4 + r01() * 6.5;
    ag.push({ x: (r01() * 2 - 1) * halfW(z) * 1.05, y: (r01() * 2 - 1) * halfH(z) * 1.1, z, vx: 0, vy: 0, fall: 0.16 + r01() * 0.26, ph: r01() * 6.28,
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r01() * 6.28, r01() * 6.28, r01() * 6.28)), w: new THREE.Vector3(r01() - .5, r01() - .5, r01() - .5).normalize(), ws: 0.6 + r01() * 1.8, s: 1.35 + r01() * 0.9 });
  }
  scene.add(atmo);

  // printed shadow under the bowl
  const shadowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uCell: HT.uCell, uOpacity: { value: 0.6 }, uColor: { value: new THREE.Vector3(0.247, 0.188, 0.133) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uCell; uniform float uOpacity; uniform vec3 uColor;
      void main(){ vec2 p = vUv * 2.0 - 1.0; float d = length(p); float cov = pow(smoothstep(1.0, 0.0, d), 1.4) * 0.8;
        vec2 g = fract(gl_FragCoord.xy / uCell) - 0.5; float r = sqrt(cov) * 0.62; float aa = 1.1 / uCell;
        float dt = 1.0 - smoothstep(r - aa, r + aa, length(g)); if (dt < 0.01) discard;
        gl_FragColor = vec4(uColor, dt * uOpacity); }`,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
  shadow.renderOrder = -1;
  scene.add(shadow);

  /* ---- pose ---- */
  const cur = { x: 0, y: 0, s: 1, pitch: 0.6, roll: 0, spinV: 0.1, fill: 0, fall: 1, cell: 5.2, atmo: 0.6, vis: 1 };
  const tgt = { ...cur };
  let first = true, yaw = 0, time = 0;
  const lastScroll = { y: scrollY };
  const pSmooth = { x: 0, y: 0 };

  function computeTarget() {
    const vh = innerHeight, vw = innerWidth;
    let W = 0, maxW = 0; const acc = { x: 0, y: 0, d: 0, pitch: 0, roll: 0, spin: 0, fill: 0, fall: 0, atmo: 0 };
    for (const s of slots) {
      const r = s.el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const cy = r.top + r.height / 2;
      const dist = Math.abs(cy - vh * 0.5) / vh;
      let w = Math.max(0, 1 - dist / 0.62); w = w * w * (3 - 2 * w);
      if (w <= 0) continue;
      const P = SEC[s.key];
      acc.x += w * ((r.left + r.width / 2) / vw * 2 - 1);
      acc.y += w * (-(cy / vh) * 2 + 1);
      acc.d += w * Math.min(r.width, r.height) * P.size;
      acc.pitch += w * P.pitch; acc.roll += w * P.roll; acc.spin += w * P.spin; acc.fill += w * P.fill; acc.fall += w * P.fall; acc.atmo += w * P.atmo;
      W += w; maxW = Math.max(maxW, w);
    }
    // between slots the bowl shrinks away instead of drifting over text
    tgt.vis = Math.min(1, maxW / 0.5); tgt.vis = tgt.vis * tgt.vis * (3 - 2 * tgt.vis);
    if (W < 1e-4) return;
    for (const k in acc) acc[k] /= W;
    const hh = halfH(0), hw = halfW(0);
    tgt.x = acc.x * hw; tgt.y = acc.y * hh;
    const diamWorld = (acc.d / vh) * 2 * hh;
    tgt.s = diamWorld / 2.13;
    tgt.pitch = acc.pitch; tgt.roll = acc.roll; tgt.spinV = acc.spin; tgt.fill = acc.fill; tgt.fall = acc.fall; tgt.atmo = acc.atmo;
    tgt.cell = Math.min(6.2, Math.max(3.6, acc.d / 64));
  }

  function update(dt) {
    time += dt;
    computeTarget();
    const k = (first || reduced) ? 1 : 1 - Math.pow(1 - 0.075, dt * 60);
    const kp = (first || reduced) ? 1 : 1 - Math.pow(1 - (PHONE ? 0.22 : 0.12), dt * 60);
    const kf = (first || reduced) ? 1 : 1 - Math.pow(1 - 0.05, dt * 60);
    for (const key of ['s', 'pitch', 'roll', 'spinV', 'fall', 'cell', 'atmo', 'vis']) cur[key] += (tgt[key] - cur[key]) * k;
    cur.x += (tgt.x - cur.x) * kp; cur.y += (tgt.y - cur.y) * kp;
    const prevFill = cur.fill;
    cur.fill += (tgt.fill - cur.fill) * kf;
    first = false;

    const idle = reduced ? 0 : 1;
    pSmooth.x += (pointer.nx - pSmooth.x) * (reduced ? 1 : 0.06);
    pSmooth.y += (pointer.ny - pSmooth.y) * (reduced ? 1 : 0.06);
    yaw += cur.spinV * dt * idle;
    const drop = (1 - introV);
    rig.position.set(cur.x, cur.y + drop * 4.2 + Math.sin(time * 0.8) * 0.03 * cur.s * idle, 0);
    rig.scale.setScalar(Math.max(1e-3, cur.s * (0.82 + 0.18 * introV) * cur.vis));
    tilt.rotation.set(cur.pitch - pSmooth.y * 0.12 * idle + Math.sin(time * 0.6) * 0.015 * idle, 0, cur.roll + Math.sin(time * 0.45) * 0.02 * idle);
    spin.rotation.y = yaw + pSmooth.x * 0.25 * idle + drop * 1.6;
    layPile(cur.fill);

    // shadow follows the bowl's foot
    shadow.position.set(cur.x + cur.roll * 0.1 * cur.s, cur.y - cur.s * (0.5 + 0.12 * Math.cos(cur.pitch)), -0.9);
    shadow.scale.set(Math.max(1e-3, cur.s * 2.5 * (0.7 + 0.3 * introV) * cur.vis), Math.max(1e-3, cur.s * 0.42 * cur.vis), 1);
    shadowMat.uniforms.uOpacity.value = 0.55 * introV * (1 - Math.min(1, Math.abs(cur.roll) * 0.5));

    // halftone uniforms: dot size follows the bowl's size on screen; dots swell near the pointer
    HT.uCell.value = cur.cell * DPR;
    HT.uPointer.value.set(pointer.x * DPR, (innerHeight - pointer.y) * DPR);
    HT.uPointerOn.value += ((reduced ? 0 : pointer.active) - HT.uPointerOn.value) * 0.08;

    // pour stream
    tilt.updateMatrix(); spin.updateMatrix(); inner.updateMatrix();
    target.set(0, pileTop, 0).applyMatrix4(inner.matrix).applyMatrix4(spin.matrix).applyMatrix4(tilt.matrix);
    const dFill = (cur.fill - prevFill) / Math.max(dt, 1e-3);
    if (!reduced && introV > 0.9) {
      spawnAcc += Math.min(150, Math.max(0, dFill) * 2200) * dt;
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        const g = sg.find((o) => !o.on); if (!g) break;
        g.on = true; g.p.set(target.x + (r01() - .5) * 0.22, target.y + 2.2 + r01() * 1.4, target.z + (r01() - .5) * 0.22); g.vy = -1.2 - r01();
      }
    }
    for (let i = 0; i < STREAM_N; i++) {
      const g = sg[i];
      if (g.on) {
        g.vy -= 7 * dt; g.p.y += g.vy * dt;
        if (g.p.y < target.y) g.on = false;
        tmpQ.setFromAxisAngle(g.w, g.ws * dt); g.q.multiply(tmpQ);
      }
      dummy.position.copy(g.p); dummy.quaternion.copy(g.q); dummy.scale.setScalar(g.on ? 1 : 0);
      dummy.updateMatrix(); stream.setMatrixAt(i, dummy.matrix);
    }
    stream.instanceMatrix.needsUpdate = true;

    // atmosphere
    const sdy = scrollY - lastScroll.y; lastScroll.y = scrollY;
    if (!reduced) {
      const vel = Math.min(3, Math.abs(sdy) / Math.max(dt, 1e-3) / 1500);
      pointer.speed *= Math.pow(0.04, dt);
      const stir = Math.min(1.6, pointer.speed / 900) * pointer.active;
      const damp = Math.exp(-2.4 * dt);
      for (let i = 0; i < ATMO_N; i++) {
        const g = ag[i], hh = halfH(g.z), hw = halfW(g.z);
        g.y += (sdy / innerHeight) * 2 * hh * 0.4; // scroll parallax
        const px = pointer.nx * hw, py = pointer.ny * hh;
        const dx = g.x - px, dy = g.y - py, d2 = dx * dx + dy * dy, R = 1.4 * hh / 3.2;
        if (stir > 0.01 && d2 < R * R) {
          const d = Math.sqrt(d2) + 1e-4, f = (1 - d / R) * stir;
          g.vx += (-dy / d * 3.2 + dx / d * 1.2) * f * dt * 6;
          g.vy += (dx / d * 3.2 + dy / d * 1.2) * f * dt * 6;
        }
        g.vx *= damp; g.vy *= damp;
        g.x += (g.vx + Math.sin(time * 0.7 + g.ph) * 0.05) * dt;
        g.y += (g.vy - g.fall * cur.fall * (1 + vel)) * dt;
        if (g.y < -hh * 1.15) { g.y = hh * 1.15; g.x = (r01() * 2 - 1) * hw * 1.05; g.vx = g.vy = 0; }
        if (g.y > hh * 1.2) { g.y = -hh * 1.1; }
        if (g.x < -hw * 1.15) g.x = hw * 1.1; else if (g.x > hw * 1.15) g.x = -hw * 1.1;
        tmpQ.setFromAxisAngle(g.w, g.ws * dt * (1 + stir * 3 + vel)); g.q.multiply(tmpQ);
        dummy.position.set(g.x, g.y, g.z); dummy.quaternion.copy(g.q); dummy.scale.setScalar(g.s);
        dummy.updateMatrix(); atmo.setMatrixAt(i, dummy.matrix);
      }
      atmo.instanceMatrix.needsUpdate = true;
    } else if (!atmo.userData.laid) {
      for (let i = 0; i < ATMO_N; i++) { const g = ag[i]; dummy.position.set(g.x, g.y, g.z); dummy.quaternion.copy(g.q); dummy.scale.setScalar(g.s); dummy.updateMatrix(); atmo.setMatrixAt(i, dummy.matrix); }
      atmo.instanceMatrix.needsUpdate = true; atmo.userData.laid = true;
    }
    atmo.count = Math.max(0, Math.min(ATMO_N, Math.round(ATMO_N * cur.atmo * (reduced ? 0.6 : 1))));
  }

  function render(dt) {
    if (!alive) return;
    update(dt);
    renderer.render(scene, camera);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  function warm() { // compile every program behind the loader
    layPile(0.5); pile.visible = pileGrains.visible = true;
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    lastFill = -1; layPile(0);
  }
  return { render, warm, HT };
})();

if (stage) {
  gsap.ticker.add((t, deltaMs) => stage.render(Math.min(0.05, (deltaMs || 16) / 1000)));
}

/* =================================================================================
   PAGE MOTION
   ================================================================================= */
const splits = [];
function revealSplit(el, opts = {}) {
  const s = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'ln' });
  const tw = gsap.from(s.lines, {
    yPercent: 112, duration: opts.duration || 1.05, ease: 'power4.out', stagger: 0.1, delay: opts.delay || 0,
    paused: !!opts.paused,
    scrollTrigger: opts.paused ? undefined : { trigger: el, start: 'top 82%', once: true },
    onComplete: () => s.revert(),
  });
  splits.push({ s, tw });
  return tw;
}

let faoTween = null, faoSplit = null;
function buildFao() {
  const p = $('.fao p');
  if (faoTween) { faoTween.scrollTrigger && faoTween.scrollTrigger.kill(); faoTween.kill(); }
  if (faoSplit) faoSplit.revert();
  if (reduced) return;
  faoSplit = SplitText.create(p, { type: 'words', wordsClass: 'w' });
  faoTween = gsap.fromTo(faoSplit.words, { opacity: 0.16 }, {
    opacity: 1, ease: 'none', stagger: 0.06,
    scrollTrigger: { trigger: p, start: 'top 80%', end: 'bottom 42%', scrub: 0.8 },
  });
}

function setupMotion() {
  // section headings: masked line rise
  if (!reduced) $$('.split').forEach((el) => revealSplit(el));

  // gentle rise for everything else
  if (!reduced) {
    const items = $$('.why .label, .bigfig, .third, .fao footer, .why .body, .how-head .label, .path-tag, .path-title, .live .label, .counter, .sample-note, .kg-note, .trust .label, .trust-row, .ngo .label, .ngo-body, .ngo .btn, .foot-tag, .foot-links a, .credits, .why .fig-cap, .how .fig-cap, .live .fig-cap');
    gsap.set(items, { y: 28, opacity: 0 });
    ScrollTrigger.batch(items, { start: 'top 86%', once: true, onEnter: (b) => gsap.to(b, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', stagger: 0.08, overwrite: true }) });
  }

  // FAO statement fills word by word
  buildFao();

  // the one-third strip
  if (!reduced) {
    gsap.from('.third .seg', { scaleX: 0, duration: 1.1, ease: 'expo.out', stagger: 0.14, scrollTrigger: { trigger: '.third', start: 'top 84%', once: true } });
  }

  // parallax depth layers
  if (!reduced) {
    $$('[data-speed]').forEach((el) => {
      const sp = parseFloat(el.dataset.speed);
      gsap.fromTo(el, { yPercent: sp * 40 }, { yPercent: -sp * 40, ease: 'none', scrollTrigger: { trigger: el.closest('.sec') || el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  // shaped edges: paper tears deeper / waves swell as the section arrives
  if (!reduced) {
    edgeData.forEach((d, svg) => {
      const sec = svg.closest('.sec'), paper = $('.edge-paper', svg), fiber = $('.edge-fiber', svg);
      const bottom = svg.classList.contains('edge-bottom');
      const st = bottom
        ? { trigger: sec, start: 'bottom 95%', end: 'bottom 35%', scrub: 1 }
        : { trigger: sec, start: 'top bottom', end: 'top 35%', scrub: 1 };
      gsap.fromTo(paper, { attr: { d: d.p1 } }, { attr: { d: d.p2 }, ease: 'none', scrollTrigger: st });
      if (fiber && d.f1) gsap.fromTo(fiber, { attr: { d: d.f1 } }, { attr: { d: d.f2 }, ease: 'none', scrollTrigger: { ...st } });
    });
  }

  // HOW IT WORKS: pinned scene on desktop, the bowl passes hand to hand and fills
  const steps = [$$('.path-donor .step'), $$('.path-vol .step')];
  const cur = $('.how-cur'), rail = $('.rail-fill'), nodes = $$('.rail-node'), draw = $('.handoff-draw');
  draw.setAttribute('pathLength', '1'); draw.style.strokeDasharray = '1'; draw.style.strokeDashoffset = '1';
  let stageIdx = -1;
  const setStage = (k) => {
    if (k === stageIdx) return;
    stageIdx = k;
    steps.forEach((col) => col.forEach((li, i) => li.classList.toggle('is-active', i === k)));
    nodes.forEach((n, i) => n.classList.toggle('on', i <= k));
    gsap.fromTo(cur, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out', onStart: () => { cur.textContent = '0' + (k + 1); } });
  };
  const applyHow = (p) => {
    howP = p;
    SEC.how.fill = 0.12 + 0.76 * p;
    SEC.how.roll = -0.26 + 0.52 * p;
    rail.style.transform = `scaleX(${0.02 + 0.98 * p})`;
    draw.style.strokeDashoffset = String(1 - p);
  };
  const mm = gsap.matchMedia();
  mm.add({ desk: '(min-width: 760px)', phone: '(max-width: 759.98px)' }, (ctx) => {
    if (reduced) { applyHow(ctx.conditions.desk ? 1 : 0.5); if (ctx.conditions.desk) setStage(2); steps.flat().forEach((li) => li.classList.add('is-active')); return; }
    if (ctx.conditions.desk) {
      setStage(0); applyHow(0);
      ScrollTrigger.create({
        trigger: '.how', start: 'top top', end: '+=230%', pin: true, anticipatePin: 1,
        onUpdate: (self) => { applyHow(self.progress); setStage(Math.min(2, Math.floor(self.progress * 3 * 0.9999))); },
      });
    } else {
      steps.flat().forEach((li) => li.classList.add('is-active'));
      ScrollTrigger.create({ trigger: '.how', start: 'top 70%', end: 'bottom 50%', onUpdate: (self) => applyHow(self.progress) });
      return () => { steps.flat().forEach((li) => li.classList.remove('is-active')); stageIdx = -1; };
    }
  });

  // counters
  $$('.num').forEach((el) => {
    const to = +el.dataset.count;
    if (reduced) return;
    const o = { v: 0 }; el.textContent = '0';
    gsap.to(o, { v: to, duration: 1.8, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true }, onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en-IN'); } });
  });

  // velocity marquee
  const track = $('.marquee-track');
  if (track && !reduced) {
    let x = 0, skew = 0;
    const qs = gsap.quickSetter(track, 'x', 'px'), qk = gsap.quickSetter(track, 'skewX', 'deg');
    gsap.ticker.add((t, dms) => {
      const dt = Math.min(0.05, dms / 1000), v = lenis ? lenis.velocity : 0;
      x -= (60 + Math.abs(v) * 28) * dt * (v < -0.5 ? -1 : 1);
      const half = track.scrollWidth / 2;
      if (x <= -half) x += half; if (x > 0) x -= half;
      skew += (Math.max(-8, Math.min(8, -v * 0.6)) - skew) * 0.1;
      qs(x); qk(skew);
    });
  }

  // footer: giant wordmark rises letter by letter
  if (!reduced) {
    const gs = SplitText.create('.giant-word', { type: 'chars', charsClass: 'ch' });
    gsap.from(gs.chars, { yPercent: 105, duration: 1.1, ease: 'power4.out', stagger: 0.045, scrollTrigger: { trigger: '.giant', start: 'top 92%', once: true } });
    gsap.fromTo('.foot-inner', { y: -60 }, { y: 0, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'top 30%', scrub: true } });
  }

  // header: shows on scroll up, hides on scroll down
  const head = $('#siteHead'); let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY, dy = y - lastY; lastY = y;
    head.classList.toggle('is-scrolled', y > 40);
    if (y > 500 && dy > 3) head.classList.add('is-hidden');
    else if (dy < -3 || y < 200) head.classList.remove('is-hidden');
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  head.addEventListener('focusin', () => head.classList.remove('is-hidden'));

  // magnetic buttons
  if (fine && !reduced) {
    $$('.magnetic').forEach((b) => {
      const qx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3' }), qy = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3' });
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.3); qy((e.clientY - r.top - r.height / 2) * 0.3); });
      b.addEventListener('pointerleave', () => { qx(0); qy(0); });
    });
  }

  // custom cursor: a single rice grain that turns with your movement
  if (fine) {
    const cEl = $('.cursor'), label = $('.cursor-label'), grain = $('.cursor-grain');
    $('[data-slot="hero"]').dataset.cursor = 'Stir';
    let cx = pointer.x, cy = pointer.y, ang = 0;
    gsap.ticker.add(() => {
      const k = reduced ? 1 : 0.22;
      const dx = pointer.x - cx, dy = pointer.y - cy;
      cx += dx * k; cy += dy * k;
      if (Math.hypot(dx, dy) > 0.6) ang += ((Math.atan2(dy, dx) * 180 / Math.PI + 90) - ang) * 0.12;
      cEl.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      grain.style.transform = `rotate(${ang}deg)`;
    });
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('a, button, [data-cursor]');
      cEl.classList.toggle('is-hover', !!t);
      cEl.classList.toggle('is-dark', !!e.target.closest('.ngo, .foot'));
      label.textContent = t ? (t.dataset.cursor || (t.tagName === 'BUTTON' ? 'Switch' : 'Open')) : '';
      cEl.classList.toggle('is-stir', !!t && t.dataset.cursor === 'Stir');
    });
  }
}

/* ---------------- Language switch ---------------- */
let lang = 'en';
function setLang(l) {
  if (l === lang) return;
  lang = l;
  splits.forEach(({ s, tw }) => { tw.progress(1); s.revert(); });
  splits.length = 0;
  if (faoSplit) { faoSplit.revert(); faoSplit = null; }
  html.lang = l;
  const dict = T[l];
  $$('[data-i18n]').forEach((el) => { const v = dict[el.dataset.i18n]; if (v != null) el.textContent = v; });
  $$('[data-i18n-html]').forEach((el) => { const v = dict[el.dataset.i18nHtml]; if (v != null) el.innerHTML = v; });
  $$('.lang-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  buildFao();
  requestAnimationFrame(() => ScrollTrigger.refresh());
}
$$('.lang-btn').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

/* ---------------- Loader -> hero intro ---------------- */
const num = $('#loaderNum'), bar = $('.loader-bar');
const shown = { v: 0 };
const setProgress = (v) => gsap.to(shown, { v, duration: 0.6, ease: 'power2.out', overwrite: true, onUpdate: () => { num.textContent = Math.round(shown.v); bar.style.transform = `scaleX(${shown.v / 100})`; } });

function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  const title = $('.hero-title');
  if (reduced) { introV = 1; return tl; }
  const s = SplitText.create(title, { type: 'lines', mask: 'lines', linesClass: 'ln' });
  splits.push({ s, tw: tl });
  const markPath = $('.mark-line path');
  if (markPath) { markPath.setAttribute('pathLength', '1'); gsap.set(markPath, { strokeDasharray: 1, strokeDashoffset: 1 }); }
  tl.from('.hero .label', { y: 20, opacity: 0, duration: 0.8 }, 0)
    .from(s.lines, { yPercent: 112, duration: 1.2, stagger: 0.1 }, 0.05)
    .from('.hero .lead', { y: 26, opacity: 0, duration: 1 }, 0.45)
    .from('.hero .btn', { y: 26, opacity: 0, duration: 0.9, stagger: 0.08 }, 0.6)
    .from('.ngo-line, .hero-foot > *, .hero .fig-cap', { y: 16, opacity: 0, duration: 0.9, stagger: 0.06 }, 0.75)
    .from('.hero-ghost', { opacity: 0, duration: 1.6, ease: 'power2.out' }, 0.2);
  if (markPath) tl.to(markPath, { strokeDashoffset: 0, duration: 1.1, ease: 'power3.inOut' }, 0.95);
  tl.to({ v: 0 }, { v: 1, duration: 1.6, ease: 'power3.out', onUpdate() { introV = this.targets()[0].v; } }, 0.1);
  tl.add(() => s.revert(), '>');
  return tl;
}

async function boot() {
  const t0 = performance.now();
  if (!reduced) gsap.fromTo('.loader-mark g path', { strokeDashoffset: 120 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.08 });
  setProgress(18);
  const fontsReady = document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2200))]) : Promise.resolve();
  await fontsReady;
  setProgress(62);
  if (stage) { try { stage.warm(); } catch (e) { /* fallback stays */ } }
  setProgress(92);
  setupMotion();
  const wait = Math.max(0, (reduced ? 200 : 1100) - (performance.now() - t0));
  await new Promise((r) => setTimeout(r, wait));
  setProgress(100);
  await new Promise((r) => setTimeout(r, reduced ? 50 : 380));

  const intro = heroIntro().pause();
  const release = () => {
    html.style.overflow = '';
    if (lenis) lenis.start();
    loaderEl.style.display = 'none';
    html.classList.add('is-ready');
    ScrollTrigger.refresh();
  };
  if (reduced) { gsap.set(loaderEl, { opacity: 0 }); release(); intro.progress(1); return; }
  gsap.timeline()
    .to(loaderEl, { yPercent: -112, duration: 1.15, ease: 'power4.inOut' })
    .add(() => intro.play(), 0.5)
    .add(release, 0.9);
}
boot();
