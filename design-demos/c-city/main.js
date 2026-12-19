// SaveAahar · Design demo C · Live neighbourhood
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { gsap, ScrollTrigger, SplitText, Lenis } = window;
window.__saBoot = true;
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) root.classList.add('reduced');
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isPhone = () => innerWidth < 760;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

/* ------------------------------------------------------------------ i18n */
const I18N = {
  en: {
    'landing.eyebrow': 'Food rescue for your neighbourhood',
    'landing.title': 'Extra food? Let it reach someone hungry.',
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
    'footer.tagline': 'Good food should feed people, not bins.',
    'near.title': 'Food near me',
    'nav.impact': 'Impact',
    'nav.post': 'Post extra food',
    'nav.near': 'Food near me',
    'auth.signIn': 'Sign in',
    'status.available': 'Waiting for pickup',
    'status.claimed': 'Claimed',
    'status.delivered': 'Delivered',
    'foodType.veg': 'Veg',
    'foodType.nonveg': 'Non-veg',
    'donorKind.restaurant': 'Restaurant',
    'donorKind.marriage_hall': 'Marriage hall',
    'donorKind.hostel_pg': 'Hostel / PG',
    'donorKind.household': 'Household',
    'post.pickupUntil': 'Pickup until',
    'impact.meals': 'Meals delivered',
    'impact.donations': 'Donations completed',
    'impact.volunteers': 'Volunteers who delivered',
    'impact.kgSaved': 'Food saved',
    'impact.kgNote': 'Food saved is an estimate: 0.4 kg per plate.',
    'listing.servings': '{n} plates',
    'listing.kmAway': '{km} km away',
  },
  hi: {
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
    'footer.tagline': 'अच्छा खाना लोगों का पेट भरे, कूड़ेदान नहीं।',
    'near.title': 'पास का खाना',
    'nav.impact': 'असर',
    'nav.post': 'बचा खाना डालें',
    'nav.near': 'पास का खाना',
    'auth.signIn': 'साइन इन',
    'status.available': 'पिकअप का इंतज़ार',
    'status.claimed': 'किसी ने लिया',
    'status.delivered': 'पहुँचा दिया',
    'foodType.veg': 'शाकाहारी',
    'foodType.nonveg': 'मांसाहारी',
    'donorKind.restaurant': 'रेस्टोरेंट',
    'donorKind.marriage_hall': 'शादी हॉल',
    'donorKind.hostel_pg': 'हॉस्टल / PG',
    'donorKind.household': 'घर',
    'post.pickupUntil': 'पिकअप कब तक',
    'impact.meals': 'पहुँचाया गया खाना (प्लेट)',
    'impact.donations': 'पूरे हुए दान',
    'impact.volunteers': 'खाना पहुँचाने वाले वॉलंटियर',
    'impact.kgSaved': 'बचाया गया खाना',
    'impact.kgNote': 'बचाया गया खाना एक अनुमान है: हर प्लेट 0.4 किलो।',
    'listing.servings': '{n} प्लेट',
    'listing.kmAway': '{km} किमी दूर',
  },
};
let lang = 'en';
const t = (k) => I18N[lang][k] ?? I18N.en[k] ?? k;
const fmt = (n) => new Intl.NumberFormat(lang === 'hi' ? 'hi-IN' : 'en-IN').format(n);

/* ------------------------------------------------------------------ city data */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const rng = rngFrom(20261219);
const BLOCK = 10, HALF = 75, NB = 15, RADIUS = 73;
const UNIT_KM = 0.02; // one world unit = 20 m
const riverZ = (x) => 24 + 8 * Math.sin(x * 0.04 + 0.5);
const RIVER_HW = 5;
const snapStreet = (v) => Math.round((v + HALF) / BLOCK) * BLOCK - HALF;
const parkBlocks = new Set(['10,2', '11,2', '10,3', '11,3']);
const BUCKETS = [1.4, 2.3, 3.3, 4.6, 6.2, 8.4, 11.5];
const YOU = new THREE.Vector3(5, 0, -15);

const buildings = [];
for (let i = 0; i < NB; i++) {
  for (let j = 0; j < NB; j++) {
    const cx = -HALF + BLOCK / 2 + i * BLOCK, cz = -HALF + BLOCK / 2 + j * BLOCK;
    const edge = RADIUS + Math.sin(i * 1.7 + j * 0.9) * 5;
    if (Math.hypot(cx, cz) > edge) continue;
    if (parkBlocks.has(`${i},${j}`)) continue;
    const r = rng();
    let lots;
    if (r < 0.16) lots = [[0, 0, 6.4, 6.4]];
    else if (r < 0.42) lots = [[-1.65, 0, 3.1, 6.4], [1.65, 0, 3.1, 6.4]];
    else if (r < 0.66) lots = [[0, -1.65, 6.4, 3.1], [0, 1.65, 6.4, 3.1]];
    else if (r < 0.88) lots = [[-1.65, -1.65, 3.1, 3.1], [1.65, -1.65, 3.1, 3.1], [-1.65, 1.65, 3.1, 3.1], [1.65, 1.65, 3.1, 3.1]];
    else lots = [[-1.65, 0, 3.1, 6.4], [1.65, -1.65, 3.1, 3.1], [1.65, 1.65, 3.1, 3.1]];
    for (const [ox, oz, w, d] of lots) {
      if (lots.length > 2 && rng() < 0.1) continue;
      const x = cx + ox, z = cz + oz;
      const fw = w - 0.55 - rng() * 0.5, fd = d - 0.55 - rng() * 0.5;
      if (Math.abs(z - riverZ(x)) < RIVER_HW + fd / 2 + 1.2) continue;
      const dist = Math.hypot(x + 8, z + 34);
      let h = 1.3 + 9.5 * Math.exp(-(dist * dist) / (2 * 30 * 30)) * (0.45 + rng()) + rng() * 2.2;
      if (fw * fd > 30) h *= 0.55;
      let b = 0, best = 1e9;
      BUCKETS.forEach((bh, k) => { const e = Math.abs(bh - h); if (e < best) { best = e; b = k; } });
      buildings.push({ x, z, w: fw, d: fd, h: BUCKETS[b], b, used: false });
    }
  }
}
function takeBuilding(x, z, minH = 0) {
  let best = null, bd = 1e9;
  for (const b of buildings) {
    if (b.used || b.h < minH) continue;
    const d = Math.hypot(b.x - x, b.z - z);
    if (d < bd) { bd = d; best = b; }
  }
  best.used = true;
  return best;
}
const LISTING_SPOTS = [[15, -9], [-8, -31], [18, -40], [-14, -50]];
const listingB = LISTING_SPOTS.map(([x, z]) => takeBuilding(x, z, 1.5));
const storyB = takeBuilding(27, -21, 2);
const SHELTER_SPOTS = [[50, 4], [-48, -2], [-12, 50], [46, 48], [-33, -60], [-30, -16]];
const shelterB = SHELTER_SPOTS.map(([x, z]) => takeBuilding(x, z, 1.5));
const ambientB = [];
for (let k = 0; k < 16; k++) {
  const a = rng() * Math.PI * 2, rr = 14 + rng() * 52;
  ambientB.push(takeBuilding(Math.cos(a) * rr, Math.sin(a) * rr, 1.5));
}
const topOf = (b) => new THREE.Vector3(b.x, b.h, b.z);

// Street routes: building -> curb -> streets -> curb -> building
function entryOf(b) {
  const cx = Math.floor((b.x + HALF) / BLOCK) * BLOCK - HALF + BLOCK / 2;
  const cz = Math.floor((b.z + HALF) / BLOCK) * BLOCK - HALF + BLOCK / 2;
  const opts = [
    { d: Math.abs(b.z - (cz - 5)), p: [b.x, cz - 5], horiz: true },
    { d: Math.abs(b.z - (cz + 5)), p: [b.x, cz + 5], horiz: true },
    { d: Math.abs(b.x - (cx - 5)), p: [cx - 5, b.z], horiz: false },
    { d: Math.abs(b.x - (cx + 5)), p: [cx + 5, b.z], horiz: false },
  ].filter((o) => !(o.horiz && Math.abs(o.p[1] - riverZ(o.p[0])) < RIVER_HW + 1));
  opts.sort((a, c) => a.d - c.d);
  return opts[0];
}
function streetPath(a, b) {
  // a, b: {p:[x,z], horiz} points on street lines
  const pts = [a.p];
  if (a.horiz && !b.horiz) pts.push([b.p[0], a.p[1]]);
  else if (!a.horiz && b.horiz) pts.push([a.p[0], b.p[1]]);
  else if (a.horiz && b.horiz) { const xv = snapStreet((a.p[0] + b.p[0]) / 2); pts.push([xv, a.p[1]], [xv, b.p[1]]); }
  else { const zv = snapStreet((a.p[1] + b.p[1]) / 2); pts.push([a.p[0], zv], [b.p[0], zv]); }
  pts.push(b.p);
  return pts;
}
function routeBetween(from, to) {
  const pts = [];
  let a, b;
  if (from.isYou) { a = { p: [from.x, from.z], horiz: true }; pts.push([from.x, from.z]); }
  else { a = entryOf(from); pts.push([from.x, from.z]); }
  b = entryOf(to);
  if (from.isYou) {
    // you stand on an intersection: pick the leg that reaches the target's street directly
    a.horiz = !b.horiz;
  }
  for (const p of streetPath(a, b)) pts.push(p);
  pts.push([to.x, to.z]);
  const clean = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01);
  return clean.map(([x, z]) => new THREE.Vector3(x, 0.32, z));
}
class PolyCurve extends THREE.Curve {
  constructor(pts) {
    super(); this.pts = pts; this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.total = this.cum[this.cum.length - 1];
  }
  getPoint(u, target = new THREE.Vector3()) {
    const d = clamp(u, 0, 1) * this.total;
    let i = 1; while (i < this.cum.length - 1 && this.cum[i] < d) i++;
    const f = (d - this.cum[i - 1]) / Math.max(1e-6, this.cum[i] - this.cum[i - 1]);
    return target.lerpVectors(this.pts[i - 1], this.pts[i], f);
  }
}
const youPoint = { isYou: true, x: YOU.x, z: YOU.z };
const listingRoutes = listingB.map((b) => new PolyCurve(routeBetween(youPoint, b)));
const storyRoute1 = new PolyCurve(routeBetween(youPoint, storyB));
const storyRoute2 = new PolyCurve(routeBetween(storyB, shelterB[0]));
const listingKm = listingRoutes.map((c) => Math.max(0.1, Math.round(c.total * UNIT_KM * 10) / 10));

/* ------------------------------------------------------------------ language + text */
const splitRegistry = []; // { kill(), build() }
function setTemplates() {
  $$('[data-tpl]').forEach((el) => { el.textContent = t(el.dataset.tpl).replace('{n}', fmt(+el.dataset.n)); });
  $$('.listing').forEach((btn, i) => {
    const km = $('[data-km]', btn);
    if (km) km.textContent = t('listing.kmAway').replace('{km}', listingKm[i].toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { minimumFractionDigits: 1 }));
  });
  $$('.cnum').forEach((el) => { if (el.dataset.done || reduced) el.textContent = fmt(+el.dataset.count); });
}
function applyLang(next) {
  if (next === lang) return;
  splitRegistry.forEach((s) => s.kill());
  lang = next;
  root.lang = next;
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('.lang-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === next)));
  setTemplates();
  splitRegistry.forEach((s) => s.build());
  updateStoryLabelText(-1);
  requestAnimationFrame(() => ScrollTrigger.refresh());
}
$$('.lang-btn').forEach((b) => b.addEventListener('click', () => applyLang(b.dataset.lang)));
setTemplates();

/* ------------------------------------------------------------------ renderer + scene */
const canvas = $('#city');
let renderer, scene, camera, gl = false;
const U = {
  time: { value: 0 }, win: { value: 1 }, waste: { value: 0 }, ring: { value: 0 }, radar: { value: 1 },
  you: { value: new THREE.Vector2(YOU.x, YOU.z) }, px: { value: 1 },
};
const LEAF = new THREE.Color('#7CD992'), SAFFRON = new THREE.Color('#F2A24B'), STEEL = new THREE.Color('#7FA7D9');
const world = { pins: [], arcs: [], ambient: [] };

function makeRenderer() {
  const phone = isPhone();
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !phone, powerPreference: phone ? 'default' : 'high-performance' });
  if (!renderer.getContext()) throw new Error('no gl');
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.25 : 1.6));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !phone;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  U.px.value = renderer.getPixelRatio();
}

const BUILD_HEAD = `
varying vec3 vWP; varying vec3 vWN; varying float vSeed;
uniform float uWin; uniform float uWaste; uniform float uRing; uniform vec2 uYou; uniform float uRadar;
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`;
function cityMaterial(hex) {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.04, envMapIntensity: 0.42 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uWin: U.win, uWaste: U.waste, uRing: U.ring, uYou: U.you, uRadar: U.radar });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 imx = mat4(1.0);
        #ifdef USE_INSTANCING
          imx = instanceMatrix;
        #endif
        vWP = (modelMatrix * imx * vec4(transformed, 1.0)).xyz;
        vWN = normalize(mat3(modelMatrix * imx) * objectNormal);
        vec3 ipos = (modelMatrix * imx * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vSeed = fract(sin(dot(ipos.xz, vec2(12.9898, 78.233))) * 43758.5453);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + BUILD_HEAD)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 n = normalize(vWN);
        float side = 1.0 - smoothstep(0.3, 0.6, abs(n.y));
        float roof = smoothstep(0.75, 0.97, n.y);
        float u = abs(n.x) > 0.5 ? vWP.z : vWP.x;
        vec2 cell = vec2(u * 0.82, vWP.y * 1.12);
        vec2 fc = fract(cell); vec2 id = floor(cell);
        vec2 fw = fwidth(cell) * 1.2;
        float win = smoothstep(0.26 - fw.x, 0.26 + fw.x, fc.x) * (1.0 - smoothstep(0.72 - fw.x, 0.72 + fw.x, fc.x))
                  * smoothstep(0.3 - fw.y, 0.3 + fw.y, fc.y) * (1.0 - smoothstep(0.72 - fw.y, 0.72 + fw.y, fc.y));
        win *= 1.0 - smoothstep(0.25, 0.6, max(fw.x, fw.y));
        float r = h31(vec3(id, vSeed * 97.0));
        float floorLit = step(0.9, h31(vec3(id.y, vSeed * 7.0, 3.0)));
        float lit = max(step(0.86, r), floorLit * step(0.35, r));
        vec3 wc = mix(vec3(1.0, 0.84, 0.6), vec3(0.82, 0.92, 1.0), step(0.72, h31(vec3(id.yx, vSeed * 13.0))));
        float above = step(0.85, vWP.y);
        totalEmissiveRadiance += side * win * above * (lit * wc * (0.3 + 0.7 * r) * 0.75 + vec3(0.018, 0.024, 0.021)) * uWin;
        float third = step(vSeed, 0.3333);
        totalEmissiveRadiance += roof * third * vec3(0.62, 0.68, 0.64) * 0.24 * uWaste;
        float dd = length(vWP.xz - uYou);
        float ring = exp(-pow((dd - uRing) * 0.42, 2.0)) * (1.0 - smoothstep(30.0, 80.0, uRing));
        totalEmissiveRadiance += roof * ring * vec3(0.486, 0.851, 0.573) * 0.42 * uRadar;
      }`);
  };
  return m;
}
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, envMapIntensity: 0.25 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uRing: U.ring, uYou: U.you, uRadar: U.radar });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform float uRing; uniform vec2 uYou; uniform float uRadar;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 q = mod(vWP.xz + ${HALF.toFixed(1)}, ${BLOCK.toFixed(1)});
        vec2 dl = min(q, ${BLOCK.toFixed(1)} - q);
        float dS = min(dl.x, dl.y);
        float street = 1.0 - smoothstep(1.45, 1.6, dS);
        float curb = smoothstep(1.45, 1.6, dS) * (1.0 - smoothstep(2.1, 2.25, dS));
        vec3 c = vec3(0.0085, 0.0118, 0.0102);
        c = mix(c, vec3(0.0062, 0.0082, 0.0072), street);
        c += curb * vec3(0.0028, 0.0036, 0.0032);
        float along = dl.x < dl.y ? vWP.z : vWP.x;
        float dash = (1.0 - smoothstep(0.05, 0.1, dS)) * step(0.5, fract(along * 0.22)) * street;
        c += dash * vec3(0.02, 0.026, 0.023);
        vec2 bi = floor((vWP.xz + ${HALF.toFixed(1)}) / ${BLOCK.toFixed(1)});
        float park = (step(10.0, bi.x) * step(bi.x, 11.0) * step(2.0, bi.y) * step(bi.y, 3.0)) * (1.0 - street);
        c = mix(c, vec3(0.010, 0.019, 0.013), park);
        float dd = length(vWP.xz - uYou);
        float ring = exp(-pow((dd - uRing) * 0.5, 2.0)) * (1.0 - smoothstep(30.0, 80.0, uRing));
        c += ring * vec3(0.486, 0.851, 0.573) * 0.05 * uRadar;
        float city = 1.0 - smoothstep(74.0, 96.0, length(vWP.xz));
        c = mix(vec3(0.0058, 0.0074, 0.0066), c, city);
        diffuseColor.rgb = c * 1.35;
      }`);
  };
  return m;
}
function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0b1412, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(1.0, roughnessFactor, 1.0 - smoothstep(70.0, 92.0, length(vWP.xz)));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float city = 1.0 - smoothstep(70.0, 92.0, length(vWP.xz));
        float across = vWP.z - (24.0 + 8.0 * sin(vWP.x * 0.04 + 0.5));
        float rip = sin(across * 2.6 + sin(vWP.x * 0.12 - uTime * 0.5) * 1.1);
        float streak = smoothstep(0.9, 1.0, rip) * smoothstep(0.2, 1.0, sin(vWP.x * 0.09 - uTime * 0.35 + across * 0.3));
        totalEmissiveRadiance += streak * vec3(0.03, 0.04, 0.036) * city;
        diffuseColor.rgb = mix(vec3(0.0058, 0.0074, 0.0066) * 1.35, diffuseColor.rgb, city);`);
  };
  return m;
}

const ARC_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ARC_FS = `
  varying vec2 vUv; uniform float uHead; uniform float uTail; uniform float uTime; uniform float uAlpha; uniform vec3 uColor; uniform float uDash;
  void main(){
    float t = vUv.x;
    float body = (1.0 - smoothstep(uHead - 0.004, uHead, t)) * smoothstep(uTail, uTail + 0.1, t);
    float dash = mix(1.0, 0.35 + 0.65 * step(0.42, fract(t * uDash - uTime * 1.3)), 0.85);
    float head = exp(-abs(t - uHead) * 70.0) * step(t, uHead + 0.03) * step(0.001, uHead) * step(uHead, 0.999);
    float a = (body * dash * 0.8 + head * 1.8) * uAlpha;
    gl_FragColor = vec4(uColor * a, a);
  }`;
function lineMaterial(color, dash = 22) {
  return new THREE.ShaderMaterial({
    vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uTime: U.time, uAlpha: { value: 1 }, uColor: { value: color.clone() }, uDash: { value: dash } },
  });
}
function makeArc(a, b, color = LEAF) {
  const mid = a.clone().lerp(b, 0.5); mid.y += 10 + a.distanceTo(b) * 0.38;
  const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, isPhone() ? 0.14 : 0.1, 6, false), lineMaterial(color));
  mesh.renderOrder = 5; mesh.frustumCulled = false;
  return { mesh, curve, set(head, tail, alpha) { const u = mesh.material.uniforms; u.uHead.value = head; u.uTail.value = tail; u.uAlpha.value = alpha; mesh.visible = alpha > 0.002 && head > 0.001; } };
}
function makeRoute(curve) {
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(80, Math.round(curve.total * 3)), 0.3, 5, false), lineMaterial(LEAF, curve.total * 0.5));
  mesh.renderOrder = 4; mesh.frustumCulled = false;
  return { mesh, curve, set(head, alpha) { const u = mesh.material.uniforms; u.uHead.value = head; u.uTail.value = 0; u.uAlpha.value = alpha; mesh.visible = alpha > 0.002 && head > 0.001; } };
}

// halo sprites for every glowing thing, in one Points draw
const HALO_MAX = 48;
let halo;
function makeHalo() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(HALO_MAX * 3), 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(HALO_MAX * 3), 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(HALO_MAX), 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: U.px },
    vertexShader: `attribute vec3 aColor; attribute float aSize; varying vec3 vC; uniform float uPx;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx * (260.0 / -mv.z); vC = aColor; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a = a * a; gl_FragColor = vec4(vC * a, a); }`,
  });
  halo = new THREE.Points(g, m); halo.frustumCulled = false; halo.renderOrder = 6; halo.n = 0;
  scene.add(halo);
}
function haloPush(p, color, size, k) {
  if (halo.n >= HALO_MAX || size <= 0.01) return;
  const i = halo.n++;
  halo.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z);
  halo.geometry.attributes.aColor.setXYZ(i, color.r * k, color.g * k, color.b * k);
  halo.geometry.attributes.aSize.setX(i, size);
}

const capsuleGeo = new THREE.CapsuleGeometry(0.55, 1.25, 4, 12);
const beamGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true); beamGeo.translate(0, 0.5, 0);
const ringGeo = new THREE.RingGeometry(1.0, 1.18, 48); ringGeo.rotateX(-Math.PI / 2);
class Pin {
  constructor(b, color, kind) {
    this.b = b; this.kind = kind; this.base = topOf(b).add(new THREE.Vector3(0, 0.08, 0));
    this.color = color.clone(); this.target = color.clone();
    this.g = new THREE.Group(); this.g.position.copy(this.base);
    this.capMat = new THREE.MeshBasicMaterial({ color: this.color, toneMapped: false, transparent: true });
    this.cap = new THREE.Mesh(capsuleGeo, this.capMat);
    this.beamMat = new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.beam = new THREE.Mesh(beamGeo, this.beamMat);
    this.ringMat = new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(ringGeo, this.ringMat); this.ring.position.y = 0.04;
    this.g.add(this.beam, this.cap, this.ring);
    this.scale = 1; this.lift = 3.2; this.pulse = 0; this.glow = 1;
    this.headPos = new THREE.Vector3();
    scene.add(this.g);
  }
  update(time, dt) {
    this.color.lerp(this.target, 1 - Math.pow(0.002, dt));
    this.capMat.color.copy(this.color); this.beamMat.color.copy(this.color); this.ringMat.color.copy(this.color);
    const s = Math.max(0.0001, this.scale);
    const bob = reduced ? 0 : Math.sin(time * 1.6 + this.base.x) * 0.18;
    const lift = this.lift * smooth(0, 1, s);
    this.cap.position.y = lift + 0.9 + bob;
    this.cap.scale.setScalar(s);
    this.beam.scale.set(s, Math.max(0.001, lift + 0.4 + bob), s);
    const ph = reduced ? 0.4 : (time * 0.55 + this.base.z * 0.07) % 1;
    const rp = 1 + ph * 2.4 + this.pulse * 1.5;
    this.ring.scale.setScalar(rp * s);
    this.ringMat.opacity = (1 - ph) * 0.55 * s + this.pulse * 0.4;
    this.capMat.opacity = Math.min(1, s * 1.5);
    this.beamMat.opacity = 0.45 * s;
    this.g.visible = s > 0.002;
    this.headPos.set(this.base.x, this.base.y + this.cap.position.y, this.base.z);
    if (this.g.visible) haloPush(this.headPos, this.color, (5.5 + this.pulse * 3) * s * this.glow, 0.9);
  }
}

let storyPin, storyRouteA, storyRouteB, storyArc, volunteer, youGroup, dust, fogPlanes = [];
const listingPins = [], shelterPins = [], listingRouteMeshes = [];

function buildScene() {
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0f1311, 120, 330);
  camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 1, 900);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffd6a6, 1.55);
  key.position.set(-70, 95, -30);
  key.castShadow = renderer.shadowMap.enabled;
  if (key.castShadow) {
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 260 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04; key.shadow.radius = 3;
  }
  const rim = new THREE.DirectionalLight(0x7fa7d9, 1.05);
  rim.position.set(80, 45, 90);
  const hemi = new THREE.HemisphereLight(0x9fb8ac, 0x0b0f0d, 0.35);
  scene.add(key, rim, hemi);

  // ground and water
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMaterial());
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const segs = 120, rw = [], ri = [];
  for (let s = 0; s <= segs; s++) {
    const x = -130 + (260 * s) / segs, z = riverZ(x);
    rw.push(x, 0.06, z - RIVER_HW, x, 0.06, z + RIVER_HW);
    if (s < segs) { const k = s * 2; ri.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(rw, 3)); wg.setIndex(ri); wg.computeVertexNormals();
  const water = new THREE.Mesh(wg, waterMaterial()); water.receiveShadow = true; scene.add(water);
  // river banks: two thin hairline strips
  const bankMat = new THREE.MeshBasicMaterial({ color: 0x2a332e, toneMapped: false, transparent: true, opacity: 0.7 });
  for (const side of [-1, 1]) {
    const pts = []; for (let s = 0; s <= segs; s++) { const x = -130 + (260 * s) / segs; pts.push(new THREE.Vector3(x, 0.09, riverZ(x) + side * RIVER_HW)); }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.08, 3, false), bankMat));
  }

  // buildings, one instanced mesh per height bucket
  const mat = cityMaterial(0x2b342f);
  BUCKETS.forEach((H, k) => {
    const list = buildings.filter((b) => b.b === k);
    if (!list.length) return;
    const geo = new RoundedBoxGeometry(4, H, 4, 3, 0.34);
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach((b, i) => { m4.compose(new THREE.Vector3(b.x, H / 2, b.z), q, new THREE.Vector3(b.w / 4, 1, b.d / 4)); im.setMatrixAt(i, m4); });
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
  });
  // bridges
  const plain = cityMaterial(0x1b221e);
  for (const x of [-55, -25, 5, 35, 65]) {
    const br = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.5, RIVER_HW * 2 + 3, 2, 0.2), plain);
    br.position.set(x, 0.32, riverZ(x)); br.rotation.y = -Math.atan(8 * 0.04 * Math.cos(x * 0.04 + 0.5)) * 0.0; br.castShadow = br.receiveShadow = true;
    scene.add(br);
  }
  // park trees
  const treeGeo = new THREE.IcosahedronGeometry(1, 0);
  const trees = [];
  const pr = rngFrom(7);
  for (let k = 0; k < 70; k++) {
    const x = 25 + 0.6 + pr() * 18.8, z = -55 + 0.6 + pr() * 18.8;
    const q2 = Math.abs(((x + HALF) % BLOCK)) , q3 = Math.abs(((z + HALF) % BLOCK));
    if (Math.min(q2, BLOCK - q2) < 1.4 && Math.abs(x - 35) > 6) continue;
    if (Math.min(q3, BLOCK - q3) < 1.4 && Math.abs(z + 45) > 6) continue;
    trees.push([x, z, 0.7 + pr() * 0.9]);
  }
  for (let k = 0; k < 46; k++) { const x = -110 + pr() * 220, side = pr() < 0.5 ? -1 : 1; const z = riverZ(x) + side * (RIVER_HW + 1.4 + pr() * 0.8); if (Math.hypot(x, z) < 82) trees.push([x, z, 0.5 + pr() * 0.5]); }
  const tm = new THREE.InstancedMesh(treeGeo, new THREE.MeshStandardMaterial({ color: 0x1d2b22, roughness: 0.9, flatShading: true, envMapIntensity: 0.3 }), trees.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  trees.forEach(([x, z, s], i) => { q.setFromEuler(new THREE.Euler(pr(), pr() * 6, 0)); m4.compose(new THREE.Vector3(x, s * 0.9, z), q, new THREE.Vector3(s, s * 1.15, s)); tm.setMatrixAt(i, m4); });
  tm.castShadow = true; scene.add(tm);

  makeHalo();

  // pins
  listingB.forEach((b) => listingPins.push(new Pin(b, SAFFRON, 'listing')));
  shelterB.forEach((b) => { const p = new Pin(b, STEEL, 'shelter'); p.lift = 2.6; shelterPins.push(p); });
  storyPin = new Pin(storyB, SAFFRON, 'story'); storyPin.scale = 0;
  ambientB.forEach((b, k) => {
    let best = null, bd = 1e9; shelterB.forEach((s, si) => { const d = Math.hypot(s.x - b.x, s.z - b.z) + (k % 3 === 0 ? si * 7 : 0); if (d < bd) { bd = d; best = si; } });
    const pin = new Pin(b, SAFFRON, 'ambient'); pin.scale = 0;
    const arc = makeArc(topOf(b).add(new THREE.Vector3(0, 4.4, 0)), topOf(shelterB[best]).add(new THREE.Vector3(0, 3.8, 0)));
    scene.add(arc.mesh);
    world.ambient.push({ pin, arc, shelter: shelterPins[best], period: 11 + rng() * 7, offset: rng() * 20 });
  });
  // routes
  listingRoutes.forEach((c) => { const r = makeRoute(c); r.set(0, 0); scene.add(r.mesh); listingRouteMeshes.push(r); });
  storyRouteA = makeRoute(storyRoute1); storyRouteB = makeRoute(storyRoute2);
  scene.add(storyRouteA.mesh, storyRouteB.mesh);
  storyArc = makeArc(topOf(storyB).add(new THREE.Vector3(0, 4.4, 0)), topOf(shelterB[0]).add(new THREE.Vector3(0, 3.8, 0)));
  scene.add(storyArc.mesh);
  volunteer = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), new THREE.MeshBasicMaterial({ color: LEAF, toneMapped: false }));
  volunteer.visible = false; scene.add(volunteer);

  // "you are here"
  youGroup = new THREE.Group(); youGroup.position.set(YOU.x, 0.12, YOU.z);
  const yr = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.55, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LEAF, toneMapped: false, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
  const yd = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LEAF, toneMapped: false }));
  const yp = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.5, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LEAF, toneMapped: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  youGroup.add(yr, yd, yp); youGroup.userData.pulse = yp; scene.add(youGroup);

  // atmosphere: dust in the air plus two drifting haze planes
  const N = isPhone() ? 1100 : 2400;
  const dpos = new Float32Array(N * 3), dseed = new Float32Array(N);
  const dr = rngFrom(11);
  for (let i = 0; i < N; i++) { dpos[i * 3] = (dr() - 0.5) * 220; dpos[i * 3 + 1] = 2 + dr() * 46; dpos[i * 3 + 2] = (dr() - 0.5) * 220; dseed[i] = dr(); }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3)); dg.setAttribute('aSeed', new THREE.BufferAttribute(dseed, 1));
  dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.time, uPx: U.px, uVel: { value: 0 } },
    vertexShader: `attribute float aSeed; uniform float uTime; uniform float uPx; uniform float uVel; varying float vA;
      void main(){ vec3 p = position; p.y = 2.0 + mod(p.y + uTime * (0.25 + aSeed * 0.5) + uVel * aSeed * 6.0, 46.0);
        p.x += sin(uTime * 0.2 + aSeed * 40.0) * 2.0; p.z += cos(uTime * 0.17 + aSeed * 30.0) * 2.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.6 + aSeed * 1.4 + uVel * 1.2) * uPx * (120.0 / -mv.z);
        vA = (0.25 + 0.75 * sin(uTime * (0.6 + aSeed) + aSeed * 90.0) * 0.5 + 0.375) * smoothstep(400.0, 80.0, -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA * 0.35; gl_FragColor = vec4(vec3(0.78, 0.86, 0.8) * a, a); }`,
  }));
  dust.frustumCulled = false; scene.add(dust);
  for (const [y, sc, sp] of [[4.5, 0.018, 0.012], [12, 0.011, -0.008]]) {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.time, uA: { value: 1 } },
      vertexShader: `varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vP; uniform float uTime; uniform float uA;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ vec2 p = vP * ${sc} + vec2(uTime * ${sp}, uTime * ${sp} * 0.6);
          float v = n(p) * 0.6 + n(p * 2.3 + 7.0) * 0.4; v = smoothstep(0.45, 1.0, v);
          float edge = 1.0 - smoothstep(60.0, 150.0, length(vP));
          float a = v * edge * 0.05 * uA; gl_FragColor = vec4(vec3(0.75, 0.84, 0.78) * a, a); }`,
    }));
    fp.rotation.x = -Math.PI / 2; fp.position.y = y; fp.renderOrder = 3; scene.add(fp); fogPlanes.push(fp);
  }
  renderer.shadowMap.needsUpdate = true;
}

/* ------------------------------------------------------------------ camera poses */
const P = (o) => Object.assign({ tx: 0, ty: 0, tz: 0, dist: 150, az: 0, el: 0.8, fov: 36, shx: 0, shy: 0, waste: 0, win: 1, radar: 0.5, ambient: 1, shelter: 0, storyVis: 0, fogNear: 120, fogFar: 330, listing: 1 }, o);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
const SD = storyB, SH = shelterB[0];
function poseSet(phone) {
  const m1 = mid(YOU, SD), m2 = mid(SD, SH);
  if (!phone) return {
    intro: P({ tx: 0, tz: 0, dist: 380, az: -0.9, el: 1.38, fogNear: 260, fogFar: 700, radar: 0 }),
    hero: P({ tx: 0, tz: -28, dist: 140, az: 0.2, el: 0.8, shx: 0.035, shy: -0.03, radar: 1 }),
    hero2: P({ tx: 0, tz: -24, dist: 160, az: 0.1, el: 0.88, shx: 0.1, radar: 0.8 }),
    why: P({ tx: 0, tz: 4, dist: 232, az: -0.12, el: 1.12, shx: 0.21, waste: 1, win: 0.65, fogNear: 200, fogFar: 520, ambient: 0.35, listing: 0.2, radar: 0 }),
    s0: P({ tx: SD.x, tz: SD.z, ty: 2, dist: 96, az: 0.25, el: 0.98, shx: 0.2, shy: 0.02, storyVis: 1, listing: 0.25, radar: 0, ambient: 0.4 }),
    s05: P({ tx: SD.x, tz: SD.z, ty: 4, dist: 44, az: 0.62, el: 0.5, shx: 0.2, fov: 40, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3, fogNear: 60, fogFar: 260 }),
    s1: P({ tx: m1.x, tz: m1.z, ty: 1, dist: 66, az: 0.3, el: 0.72, shx: 0.2, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s2: P({ tx: SD.x + 3, tz: SD.z + 6, ty: 1, dist: 66, az: 0.1, el: 0.7, shx: 0.2, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s3: P({ tx: m2.x, tz: m2.z, ty: 2, dist: 92, az: -0.12, el: 0.86, shx: 0.2, storyVis: 1, shelter: 0.6, listing: 0.2, radar: 0, ambient: 0.4 }),
    live: P({ tx: 0, tz: 6, dist: 250, az: 0.3, el: 0.92, shx: 0, shy: -0.2, ambient: 1.7, storyVis: 0, fogNear: 200, fogFar: 560, radar: 0 }),
    trust: P({ tx: -18, ty: 4, tz: -26, dist: 74, az: 1.15, el: 0.3, shx: 0.24, win: 1.6, ambient: 0.8, fogNear: 40, fogFar: 230, radar: 0 }),
    ngo: P({ tx: SHELTER_SPOTS[1][0], tz: SHELTER_SPOTS[1][1], ty: 2, dist: 96, az: 0.95, el: 0.62, shx: 0.22, shelter: 1, ambient: 0.9, listing: 0.3, radar: 0 }),
    foot: P({ tx: 0, tz: 0, dist: 330, az: 0.5, el: 1.22, shy: 0.3, ambient: 1.2, fogNear: 260, fogFar: 680, radar: 0 }),
  };
  return {
    intro: P({ tx: 0, tz: 0, dist: 460, az: -0.9, el: 1.38, fogNear: 300, fogFar: 800, radar: 0 }),
    hero: P({ tx: 2, tz: -28, dist: 150, az: 0.2, el: 0.86, fov: 42, radar: 1 }),
    hero2: P({ tx: 2, tz: -26, dist: 160, az: 0.1, el: 0.9, fov: 42, radar: 1 }),
    why: P({ tx: 0, tz: 4, dist: 330, az: -0.12, el: 1.16, fov: 42, waste: 1, win: 0.65, fogNear: 260, fogFar: 640, ambient: 0.35, listing: 0.2, radar: 0 }),
    s0: P({ tx: SD.x, tz: SD.z, dist: 140, az: 0.3, el: 0.95, fov: 42, shy: -0.12, storyVis: 1, listing: 0.25, radar: 0, ambient: 0.4 }),
    s05: P({ tx: SD.x, tz: SD.z, ty: 3, dist: 80, az: 0.6, el: 0.62, fov: 44, shy: -0.12, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s1: P({ tx: m1.x, tz: m1.z, dist: 105, az: 0.4, el: 0.78, fov: 44, shy: -0.12, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s2: P({ tx: SD.x - 4, tz: SD.z + 4, dist: 100, az: 0.15, el: 0.78, fov: 44, shy: -0.12, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s3: P({ tx: m2.x, tz: m2.z, dist: 125, az: -0.2, el: 0.9, fov: 44, shy: -0.12, storyVis: 1, shelter: 0.6, listing: 0.2, radar: 0, ambient: 0.4 }),
    live: P({ tx: 0, tz: 6, dist: 330, az: 0.3, el: 1.0, fov: 44, shy: -0.24, ambient: 1.7, fogNear: 260, fogFar: 700, radar: 0 }),
    trust: P({ tx: -18, ty: 4, tz: -26, dist: 120, az: 1.15, el: 0.4, fov: 44, win: 1.6, ambient: 0.8, fogNear: 60, fogFar: 300, radar: 0 }),
    ngo: P({ tx: SHELTER_SPOTS[1][0], tz: SHELTER_SPOTS[1][1], dist: 150, az: 0.95, el: 0.7, fov: 44, shy: -0.1, shelter: 1, ambient: 0.9, listing: 0.3, radar: 0 }),
    foot: P({ tx: 0, tz: 0, dist: 420, az: 0.5, el: 1.22, fov: 44, shy: 0.3, ambient: 1.2, fogNear: 300, fogFar: 800, radar: 0 }),
  };
}
let POSES = poseSet(isPhone());
const rig = { ...POSES.intro, story: 0 };
const target = { ...POSES.hero, story: 0 };
let keys = [];
let storyTarget = 0, howRange = [0, 0], introDone = reduced;
const storyFromP = (p) => {
  if (p < 0.08) return 0;
  if (p < 0.3) return lerp(0, 1, (p - 0.08) / 0.22);
  if (p < 0.38) return 1;
  if (p < 0.58) return lerp(1, 2, (p - 0.38) / 0.2);
  if (p < 0.64) return 2;
  if (p < 0.88) return lerp(2, 3, (p - 0.64) / 0.24);
  return 3;
};
function storyPose(s) {
  const seq = [[0, POSES.s0], [0.5, POSES.s05], [1, POSES.s1], [2, POSES.s2], [3, POSES.s3]];
  for (let i = 1; i < seq.length; i++) {
    if (s <= seq[i][0]) { const [a, pa] = seq[i - 1], [b, pb] = seq[i]; return mixPose(pa, pb, smooth(a, b, s)); }
  }
  return POSES.s3;
}
function mixPose(a, b, e, out = {}) { for (const k in a) out[k] = lerp(a[k], b[k] ?? a[k], e); return out; }

/* ------------------------------------------------------------------ labels */
const labelStory = $('#label-story'), labelHover = $('#label-hover');
const v3 = new THREE.Vector3();
function placeLabel(el, pos, on) {
  if (!on) { el.classList.remove('is-on'); return; }
  v3.copy(pos).project(camera);
  if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) { el.classList.remove('is-on'); return; }
  const x = (v3.x * 0.5 + 0.5) * innerWidth, y = (-v3.y * 0.5 + 0.5) * innerHeight;
  // phones: a label only shows inside a map window, never over copy
  if (isPhone() && !phoneHoles.some(([a, b]) => y - el.offsetHeight - 14 > a && y < b)) { el.classList.remove('is-on'); return; }
  const lx = clamp(x - 14, 8, innerWidth - el.offsetWidth - 8);
  el.style.setProperty('--tick', `${clamp(x - lx, 6, el.offsetWidth - 6).toFixed(1)}px`);
  el.style.transform = `translate3d(${lx.toFixed(1)}px, ${(y - el.offsetHeight - 14).toFixed(1)}px, 0)`;
  el.classList.add('is-on');
}
let storyStage = -2;
function updateStoryLabelText(stage) {
  if (stage === -1) stage = storyStage;
  storyStage = stage;
  const txt = $('.pl-text', labelStory);
  if (stage <= 0) { labelStory.dataset.tone = 'saffron'; txt.textContent = `Rajma chawal · ${t('listing.servings').replace('{n}', fmt(40))} · ${t('status.available')}`; }
  else if (stage === 1) { labelStory.dataset.tone = 'leaf'; txt.textContent = `${t('status.claimed')} · ${t('listing.kmAway').replace('{km}', (Math.round(storyRoute1.total * UNIT_KM * 10) / 10).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { minimumFractionDigits: 1 }))}`; }
  else { labelStory.dataset.tone = 'steel'; txt.textContent = `${t('status.delivered')} · ${t('listing.servings').replace('{n}', fmt(40))}`; }
}

/* ------------------------------------------------------------------ listing hover (signature) */
let hoverIdx = -1, pinnedIdx = -1;
const routeDraw = listingB.map(() => ({ v: 0 }));
function setHover(i) {
  const idx = i >= 0 ? i : pinnedIdx;
  if (idx === hoverIdx) return;
  hoverIdx = idx;
  routeDraw.forEach((r, k) => gsap.to(r, { v: k === idx ? 1 : 0, duration: k === idx ? (reduced ? 0.01 : 1.1) : 0.35, ease: k === idx ? 'power3.out' : 'power2.in', overwrite: true }));
  $$('.listing').forEach((b, k) => b.classList.toggle('is-lit', k === idx));
  if (idx >= 0) {
    const btn = $$('.listing')[idx];
    $('.pl-text', labelHover).textContent = `${$('.l-dish', btn).textContent} · ${$('[data-km]', btn).textContent}`;
    labelHover.dataset.tone = 'saffron';
  }
  dirty = 2;
}
$$('.listing').forEach((btn, i) => {
  btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') setHover(i); });
  btn.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') setHover(-1); });
  btn.addEventListener('focus', () => setHover(i));
  btn.addEventListener('blur', () => setHover(-1));
  btn.addEventListener('click', () => {
    pinnedIdx = pinnedIdx === i ? -1 : i;
    $$('.listing').forEach((b, k) => b.setAttribute('aria-pressed', String(k === pinnedIdx)));
    hoverIdx = -2; setHover(pinnedIdx);
  });
});

/* ------------------------------------------------------------------ frame loop */
let dirty = 2, last = performance.now(), smVel = 0, px = 0, py = 0, tpx = 0, tpy = 0, heroVisible = true;
const camTarget = new THREE.Vector3();
const KEYS_CAM = ['tx', 'ty', 'tz', 'dist', 'az', 'el', 'fov', 'shx', 'shy'];
function computeTarget(y) {
  if (!keys.length) return;
  let pose;
  if (y >= howRange[0] && y <= howRange[1] && howRange[1] > howRange[0]) pose = storyPose(storyTarget);
  else {
    let i = 0; while (i < keys.length - 1 && keys[i + 1].y <= y) i++;
    const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
    const pa = typeof a.pose === 'function' ? a.pose() : a.pose, pb = typeof b.pose === 'function' ? b.pose() : b.pose;
    pose = b === a ? pa : mixPose(pa, pb, smooth(0, 1, (y - a.y) / Math.max(1, b.y - a.y)));
  }
  Object.assign(target, pose);
  target.story = storyTarget;
}
function frame(timeSec) {
  if (!gl || document.hidden) return;
  const now = performance.now(); const dt = Math.min(0.25, (now - last) / 1000); last = now;
  const y = lenis ? lenis.animatedScroll : scrollY;
  if (introDone && !reduced) computeTarget(y);
  const k = reduced ? 1 : 1 - Math.pow(1 - 0.055, dt * 60);
  const ks = reduced ? 1 : 1 - Math.pow(1 - 0.12, dt * 60);
  if (introDone) for (const key in target) rig[key] = lerp(rig[key], target[key], key === 'story' ? ks : k);
  if (reduced && dirty <= 0) return;
  dirty--;
  const time = reduced ? 6 : timeSec;
  U.time.value = time;
  // pointer parallax + idle drift
  px = lerp(px, tpx, 1 - Math.pow(0.04, dt)); py = lerp(py, tpy, 1 - Math.pow(0.04, dt));
  const vel = lenis ? lenis.velocity : 0;
  smVel = lerp(smVel, Math.min(1, Math.abs(vel) / 40), 1 - Math.pow(0.02, dt));
  dust.material.uniforms.uVel.value = smVel;
  const az = rig.az + px * 0.05 + (reduced ? 0 : Math.sin(time * 0.06) * 0.035);
  const el = clamp(rig.el - py * 0.03, 0.12, 1.45);
  camTarget.set(rig.tx, rig.ty, rig.tz);
  camera.position.set(rig.tx + rig.dist * Math.cos(el) * Math.sin(az), rig.ty + rig.dist * Math.sin(el), rig.tz + rig.dist * Math.cos(el) * Math.cos(az));
  camera.lookAt(camTarget);
  camera.fov = rig.fov; camera.aspect = innerWidth / innerHeight;
  camera.setViewOffset(innerWidth, innerHeight, -rig.shx * innerWidth, -rig.shy * innerHeight, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
  scene.fog.near = rig.fogNear; scene.fog.far = rig.fogFar;
  U.win.value = rig.win; U.waste.value = rig.waste; U.radar.value = rig.radar;
  U.ring.value = reduced ? 22 : (time * 13) % 95;
  fogPlanes.forEach((f) => (f.material.uniforms.uA.value = 0.6 + smVel * 1.5));

  halo.n = 0;
  // story
  const s = rig.story, vis = rig.storyVis;
  storyPin.scale = smooth(0.04, 0.42, s) * vis * (1 - smooth(2.75, 3.0, s) * 0.45);
  storyPin.target.copy(s > 0.98 ? (s > 2.8 ? STEEL : LEAF) : SAFFRON);
  storyPin.pulse = (s > 0.98 && s < 1.25) || (s > 1.78 && s < 1.95) ? 1 : 0;
  storyPin.update(time, dt);
  storyRouteA.set(smooth(1.0, 1.55, s) * 1.0, vis * (1 - smooth(2.2, 2.6, s) * 0.7));
  storyRouteB.set(smooth(2.02, 2.62, s), vis);
  storyArc.set(smooth(2.1, 2.85, s), 0, vis);
  let vp = null;
  if (s > 1.05 && s < 2.0) vp = storyRoute1.getPoint(smooth(1.05, 1.85, s));
  else if (s >= 2.0) vp = storyRoute2.getPoint(smooth(2.05, 2.7, s));
  volunteer.visible = !!vp && vis > 0.05;
  if (vp) { volunteer.position.copy(vp).setY(0.9); haloPush(volunteer.position, LEAF, 3.6 * vis, 1); }
  // listings
  const heroOn = heroVisible && rig.listing > 0.5;
  listingPins.forEach((p, i) => {
    const lit = i === hoverIdx && heroOn;
    p.scale = lerp(p.scale, (lit ? 1.45 : 1) * (0.35 + 0.65 * rig.listing), 1 - Math.pow(0.001, dt));
    p.glow = hoverIdx >= 0 && !lit && heroOn ? 0.45 : 1;
    p.pulse = lerp(p.pulse, lit ? 0.6 : 0, 1 - Math.pow(0.01, dt));
    p.update(time, dt);
    listingRouteMeshes[i].set(routeDraw[i].v, heroOn ? 1 : 0);
  });
  // ambient donations: rise, wait, claim, fly, land, fade
  world.ambient.forEach((a) => {
    const ph = reduced ? (a.offset % a.period) : (time + a.offset) % a.period;
    const amb = clamp(rig.ambient, 0, 2);
    a.pin.scale = smooth(0, 0.8, ph) * (1 - smooth(6.8, 7.6, ph)) * Math.min(1, amb);
    a.pin.target.copy(ph > 3.0 ? LEAF : SAFFRON);
    a.pin.update(time, dt);
    const head = smooth(3.2, 5.4, ph), tail = smooth(5.4, 7.2, ph);
    a.arc.set(head, tail, Math.min(1, amb) * (amb > 1 ? 1 : 0.8));
    a.shelter.pulse = Math.max(a.shelter.pulse, ph > 5.3 && ph < 6.4 ? (1 - (ph - 5.3) / 1.1) : 0);
  });
  shelterPins.forEach((p) => { p.pulse = Math.max(p.pulse * 0.92, rig.shelter * (0.5 + 0.5 * Math.sin(time * 2.2))); p.scale = rig.shelter > 0.5 ? 1.25 : 1; p.update(time, dt); p.pulse *= 0.96; });
  // you marker
  const yp = youGroup.userData.pulse, ph = reduced ? 0.5 : (time * 0.7) % 1;
  yp.scale.setScalar(1 + ph * 3); yp.material.opacity = (1 - ph) * 0.6;
  youGroup.visible = rig.listing > 0.15 || s > 0.9;
  haloPush(new THREE.Vector3(YOU.x, 0.8, YOU.z), LEAF, 3, 0.7);
  halo.geometry.setDrawRange(0, halo.n);
  halo.geometry.attributes.position.needsUpdate = halo.geometry.attributes.aColor.needsUpdate = halo.geometry.attributes.aSize.needsUpdate = true;

  renderer.render(scene, camera);
  adapt(dt);

  // labels follow their pins
  const stage = s < 0.98 ? 0 : s < 2.75 ? 1 : 2;
  if (stage !== storyStage) updateStoryLabelText(stage);
  const anchor = stage === 2 ? shelterPins[0].headPos : storyPin.headPos;
  placeLabel(labelStory, anchor, vis > 0.6 && storyPin.scale > 0.3 && s > 0.35);
  placeLabel(labelHover, listingPins[Math.max(0, hoverIdx)].headPos, hoverIdx >= 0 && heroOn);
}

// adaptive pixel ratio: step down when frames run long, at most three changes
let ftAcc = 0, ftN = 0, adaptChanges = 0;
function adapt(dt) {
  if (reduced || adaptChanges >= 3) return;
  ftAcc += dt; ftN++;
  if (ftN < 40) return;
  const avg = ftAcc / ftN; ftAcc = 0; ftN = 0;
  const pr = renderer.getPixelRatio(), floor = isPhone() ? 0.9 : 1;
  if (avg > 0.045 && pr > floor) { renderer.setPixelRatio(Math.max(floor, pr - 0.3)); U.px.value = renderer.getPixelRatio(); renderer.setSize(innerWidth, innerHeight, false); adaptChanges++; }
}

// phones: the veil opens over "map windows" (gaps between text) so the city shows through
const veil = $('.veil');
const winEls = () => {
  const out = [];
  const mw = $('.map-window'); if (mw) out.push(mw.getBoundingClientRect());
  const st = $$('.step');
  for (let i = 0; i < st.length - 1; i++) { const a = st[i].getBoundingClientRect(), b = st[i + 1].getBoundingClientRect(); out.push({ top: a.bottom + 12, bottom: b.top - 12 }); }
  const lv = $('.live'), lb = $('.live-band');
  if (lv && lb) out.push({ top: lv.getBoundingClientRect().top + 40, bottom: lb.getBoundingClientRect().top + 20 });
  return out;
};
let lastMask = '';
const phoneHoles = [];
function updateVeil() {
  phoneHoles.length = 0;
  if (!isPhone()) { if (lastMask) { veil.style.maskImage = veil.style.webkitMaskImage = ''; lastMask = ''; } return; }
  const H = innerHeight, stops = [];
  for (const r of winEls()) {
    if (r.bottom < 0 || r.top > H || r.bottom - r.top < 60) continue;
    phoneHoles.push([r.top, r.bottom]);
    const a = Math.max(-40, r.top), b = Math.min(H + 40, r.bottom);
    stops.push(`#000 ${(a - 30).toFixed(0)}px`, `rgba(0,0,0,.18) ${(a + 30).toFixed(0)}px`, `rgba(0,0,0,.18) ${(b - 30).toFixed(0)}px`, `#000 ${(b + 30).toFixed(0)}px`);
  }
  const m = stops.length ? `linear-gradient(to bottom, ${stops.join(', ')})` : 'none';
  if (m !== lastMask) { veil.style.maskImage = veil.style.webkitMaskImage = m === 'none' ? '' : m; lastMask = m; }
}
gsap.ticker.add(updateVeil);

/* ------------------------------------------------------------------ fallback still */
function buildFallback() {
  const fb = $('.fallback');
  if (fb.dataset.built) return;
  fb.dataset.built = '1';
  const S = 5, W = 900, H = 900, ox = W / 2, oz = H / 2;
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">`;
  let river = 'M';
  for (let x = -100; x <= 100; x += 4) river += `${ox + x * S},${oz + riverZ(x) * S} `;
  svg += `<path d="${river}" fill="none" stroke="#0c1613" stroke-width="${RIVER_HW * 2 * S}"/>`;
  for (const b of buildings) {
    const a = 0.25 + b.h / 16;
    svg += `<rect x="${ox + (b.x - b.w / 2) * S}" y="${oz + (b.z - b.d / 2) * S}" width="${b.w * S}" height="${b.d * S}" rx="3" fill="rgba(163,177,168,${(a * 0.22).toFixed(3)})"/>`;
  }
  const dot = (b, c) => `<circle cx="${ox + b.x * S}" cy="${oz + b.z * S}" r="6" fill="${c}"/><circle cx="${ox + b.x * S}" cy="${oz + b.z * S}" r="14" fill="none" stroke="${c}" stroke-opacity=".4"/>`;
  listingB.forEach((b) => (svg += dot(b, '#F2A24B')));
  shelterB.forEach((b) => (svg += dot(b, '#7FA7D9')));
  const a = storyB, c = shelterB[0];
  svg += `<path d="M${ox + a.x * S},${oz + a.z * S} Q${ox + (a.x + c.x) / 2 * S},${oz + ((a.z + c.z) / 2 - 18) * S} ${ox + c.x * S},${oz + c.z * S}" fill="none" stroke="#7CD992" stroke-width="2" stroke-dasharray="6 5"/>`;
  svg += dot(a, '#7CD992') + `<circle cx="${ox + YOU.x * S}" cy="${oz + YOU.z * S}" r="8" fill="none" stroke="#7CD992" stroke-width="2"/></svg>`;
  fb.innerHTML = svg;
}

/* ------------------------------------------------------------------ scroll engine + page motion */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const el = $(a.getAttribute('href')); if (!el) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4 }); else el.scrollIntoView();
  if (a.getAttribute('href') === '#main' || a.classList.contains('skip')) el.setAttribute('tabindex', '-1'), el.focus({ preventScroll: true });
}));

const head = $('.site-head');
const headState = () => head.classList.toggle('is-scrolled', (lenis ? lenis.animatedScroll : scrollY) > 40);
if (lenis) lenis.on('scroll', headState); else addEventListener('scroll', headState, { passive: true });
headState();

// headings: masked line reveals
function registerSplit(el) {
  let split = null, st = null, revealed = reduced;
  const entry = {
    build() {
      if (reduced) return;
      split = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'sl', autoSplit: false });
      if (revealed) return;
      gsap.set(split.lines, { yPercent: 112 });
      if (el.classList.contains('hero-title')) { entry.intro = () => gsap.to(split.lines, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.1, onComplete: () => (revealed = true) }); return; }
      st = ScrollTrigger.create({ trigger: el, start: 'top 84%', once: true, onEnter: () => { revealed = true; gsap.to(split.lines, { yPercent: 0, duration: 1.05, ease: 'expo.out', stagger: 0.1 }); } });
    },
    kill() { if (st) st.kill(); st = null; if (split) { gsap.killTweensOf(split.lines); split.revert(); } split = null; revealed = true; },
  };
  splitRegistry.push(entry);
  entry.build();
  return entry;
}
const heroSplit = registerSplit($('.hero-title'));
$$('[data-split]').forEach((el) => { if (!el.classList.contains('hero-title')) registerSplit(el); });

// statement: words light from dim to full as you scroll
(function statementFill() {
  const el = $('[data-fill] p');
  let split = null, tw = null;
  const entry = {
    build() {
      if (reduced) return;
      split = SplitText.create(el, { type: 'words', wordsClass: 'word' });
      tw = gsap.fromTo(split.words, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 42%', scrub: 1 } });
    },
    kill() { if (tw) { tw.scrollTrigger?.kill(); tw.kill(); } if (split) split.revert(); split = null; tw = null; },
  };
  splitRegistry.push(entry); entry.build();
})();

if (!reduced) {
  // small blocks rise in
  const groups = [['.why .source, .why-body, .why .caption', '.why-inner'], ['.trow', '.trust-rows'], ['.counter', '.counters'], ['.live-foot', '.live-foot'], ['.ngo-link, .ngo-cap', '.ngo-inner'], ['.foot-col', '.foot-cols'], ['.paths, .rail, .rail-note', '.how-col']];
  groups.forEach(([sel, trig]) => {
    const els = $$(sel); if (!els.length) return;
    gsap.set(els, { autoAlpha: 0, y: 40 });
    ScrollTrigger.create({ trigger: $(trig), start: 'top 82%', once: true, onEnter: () => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.08, clearProps: 'transform' }) });
  });
  // parallax ghost numerals
  $$('[data-parallax]').forEach((el) => {
    const sp = +el.dataset.parallax;
    gsap.fromTo(el, { yPercent: 30 * sp * 2 }, { yPercent: -30 * sp * 2, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
  });
  // NGO title words rise with a slight skew, the shelters pulse below
  // footer wordmark letters rise out of their mask, scrubbed
  const fw = SplitText.create('.fw-inner', { type: 'chars', charsClass: 'char' });
  gsap.fromTo(fw.chars, { yPercent: 105 }, { yPercent: 0, ease: 'none', stagger: 0.04, scrollTrigger: { trigger: '.foot-word', start: 'top 98%', end: 'bottom bottom', scrub: 1 } });
} else {
  SplitText.create('.fw-inner', { type: 'chars', charsClass: 'char' });
}

// counters count up
$$('.cnum').forEach((el, i) => {
  const to = +el.dataset.count;
  if (reduced) { el.textContent = fmt(to); return; }
  el.textContent = fmt(0);
  const o = { v: 0 };
  ScrollTrigger.create({ trigger: '.counters', start: 'top 85%', once: true, onEnter: () => gsap.to(o, { v: to, duration: 1.6, delay: i * 0.08, ease: 'power2.out', onUpdate: () => (el.textContent = fmt(Math.round(o.v))), onComplete: () => (el.dataset.done = '1') }) });
});

// stepped skyline edges rise like blocks as each band arrives
function stepsEdge(svg, opts = {}) {
  const N = isPhone() ? 16 : 30, W = 1200, H = 140;
  const prof = Array.from({ length: N }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 1.93 + 0.4) * Math.cos(i * 0.71)));
  const fill = $('.se-fill', svg), line = $('.se-line', svg), dot = $('.se-dot', svg);
  const draw = (p) => {
    let d = `M0 ${H} `, l = '';
    let dotY = H;
    for (let i = 0; i < N; i++) {
      const x0 = (i / N) * W, x1 = ((i + 1) / N) * W;
      const rise = smooth(0, 1, p * 1.7 - (i / N) * 0.7);
      const pr = lerp(prof[i], 1, smooth(0.55, 1, p));
      const y = H - H * rise * pr;
      d += `L${x0.toFixed(1)} ${y.toFixed(1)} L${x1.toFixed(1)} ${y.toFixed(1)} `;
      l += `${i ? 'L' : 'M'}${x0.toFixed(1)} ${y.toFixed(1)} L${x1.toFixed(1)} ${y.toFixed(1)} `;
      if (p * W >= x0 && p * W < x1) dotY = y;
    }
    fill.setAttribute('d', d + `L${W} ${H} Z`);
    line.setAttribute('d', l);
    dot.setAttribute('cx', (clamp(p, 0, 0.999) * W).toFixed(1)); dot.setAttribute('cy', dotY.toFixed(1));
    dot.style.opacity = p > 0.02 && p < 0.98 ? 1 : 0;
  };
  if (reduced) { draw(1); return; }
  draw(0);
  ScrollTrigger.create({ trigger: svg, start: 'top bottom', end: opts.end || 'top 35%', scrub: 1, onUpdate: (s) => draw(s.progress), onRefresh: (s) => draw(s.progress) });
}
$$('.steps-edge').forEach((svg, i) => stepsEdge(svg, { end: i === 1 ? 'top 55%' : 'top 35%' }));

// marquee: speed and skew follow scroll velocity
const track = $('.marquee-track');
track.innerHTML += track.innerHTML;
let mqX = 0, mqSkew = 0, mqDir = -1;
if (!reduced) gsap.ticker.add((time, deltaMs) => {
  const v = lenis ? lenis.velocity : 0;
  if (Math.abs(v) > 0.5) mqDir = v > 0 ? -1 : 1;
  mqX += mqDir * (60 + Math.abs(v) * 22) * (deltaMs / 1000);
  const w = track.scrollWidth / 2;
  if (mqX <= -w) mqX += w; if (mqX > 0) mqX -= w;
  mqSkew = lerp(mqSkew, clamp(-v * 0.35, -10, 10), 0.1);
  track.style.transform = `translate3d(${mqX.toFixed(1)}px,0,0) skewX(${mqSkew.toFixed(2)}deg)`;
});

// pinned story (desktop) / scrubbed story (phone)
const steps = $$('.step');
const meter = $('.how-meter');
function setStep(p) {
  storyTarget = storyFromP(p);
  const idx = storyTarget < 0.98 ? 0 : storyTarget < 1.98 ? 1 : 2;
  steps.forEach((s, i) => { s.classList.toggle('is-active', i === idx); s.classList.toggle('is-done', i < idx); });
  if (meter) meter.style.setProperty('--p', clamp(storyTarget / 3, 0, 1).toFixed(3));
}
let howST;
const mm = gsap.matchMedia();
mm.add({ desk: '(min-width: 760px)', phone: '(max-width: 759px)' }, (ctx) => {
  POSES = poseSet(!!ctx.conditions.phone);
  if (reduced) { steps.forEach((s) => s.classList.add('is-active')); storyTarget = 3; return; }
  if (ctx.conditions.desk) {
    root.classList.add('pinned');
    howST = ScrollTrigger.create({ trigger: '.how', start: 'top top', end: '+=320%', pin: '.how-pin', scrub: true, anticipatePin: 1, refreshPriority: 1, onUpdate: (s) => setStep(s.progress), onRefresh: (s) => setStep(s.progress) });
  } else {
    root.classList.remove('pinned');
    howST = ScrollTrigger.create({ trigger: '.rail', start: 'top 70%', end: 'bottom 75%', scrub: true, onUpdate: (s) => setStep(s.progress), onRefresh: (s) => setStep(s.progress) });
  }
  setStep(0);
  return () => { root.classList.remove('pinned'); howST = null; };
});

// camera keyframes, read from marker ScrollTriggers so pins and resizes stay correct
const mk = (trigger, start) => ScrollTrigger.create({ trigger, start });
const marks = {
  why0: mk('.why', 'top 90%'), why1: mk('.why', 'top 30%'), why2: mk('.why', 'bottom 70%'),
  live0: mk('.live', 'top 45%'), live1: mk('.live', 'bottom 85%'),
  trust0: mk('.trust', 'top 45%'), trust1: mk('.trust', 'bottom 80%'),
  ngo0: mk('.ngo', 'top 45%'), ngo1: mk('.ngo', 'bottom 80%'),
};
function buildKeys() {
  if (!howST) return;
  const phone = isPhone();
  howRange = phone ? [howST.start - innerHeight * 0.25, howST.end + innerHeight * 0.15] : [howST.start, howST.end];
  keys = [
    { y: 0, pose: POSES.hero },
    { y: marks.why0.start, pose: POSES.hero2 },
    { y: marks.why1.start, pose: POSES.why },
    { y: marks.why2.start, pose: POSES.why },
    { y: howRange[0], pose: () => storyPose(0) },
    { y: howRange[1], pose: () => storyPose(3) },
    { y: marks.live0.start, pose: POSES.live },
    { y: marks.live1.start, pose: POSES.live },
    { y: marks.trust0.start, pose: POSES.trust },
    { y: marks.trust1.start, pose: POSES.trust },
    { y: marks.ngo0.start, pose: POSES.ngo },
    { y: marks.ngo1.start, pose: POSES.ngo },
    { y: ScrollTrigger.maxScroll(window), pose: POSES.foot },
  ].sort((a, b) => a.y - b.y);
}
ScrollTrigger.addEventListener('refresh', () => { buildKeys(); dirty = 2; });
ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom 20%', onToggle: (s) => (heroVisible = s.isActive) });

// magnetic buttons
if (fine && !reduced) {
  $$('[data-magnetic]').forEach((el) => {
    const qx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' }), qy = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2 - gsap.getProperty(el, 'x'), cy = r.top + r.height / 2 - gsap.getProperty(el, 'y'); qx((e.clientX - cx) * 0.3); qy((e.clientY - cy) * 0.3); });
    el.addEventListener('pointerleave', () => { qx(0); qy(0); });
  });
  // custom reticle cursor
  root.classList.add('has-cursor');
  const cur = $('.cursor'), lab = $('.cursor-label');
  const cx = gsap.quickTo(cur, 'x', { duration: 0.3, ease: 'power3.out' }), cy = gsap.quickTo(cur, 'y', { duration: 0.3, ease: 'power3.out' });
  addEventListener('pointermove', (e) => { cx(e.clientX); cy(e.clientY); });
  document.addEventListener('pointerover', (e) => {
    const hot = e.target.closest('a, button, [data-cursor]');
    cur.classList.toggle('is-hot', !!hot);
    lab.textContent = hot ? (hot.dataset.cursor || (hot.classList.contains('listing') ? 'Light pin' : hot.tagName === 'A' ? 'Open' : '')) : '';
  });
}
addEventListener('pointermove', (e) => { tpx = (e.clientX / innerWidth) * 2 - 1; tpy = (e.clientY / innerHeight) * 2 - 1; dirty = 2; }, { passive: true });

// live clock in the HUD
const clock = $('.hud-clock');
const tick = () => { const d = new Date(); clock.textContent = `Live · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
tick(); setInterval(tick, 15000);

/* ------------------------------------------------------------------ boot */
try {
  makeRenderer();
  buildScene();
  gl = true;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = false; root.classList.add('no-webgl'); buildFallback(); });
  renderer.compile(scene, camera);
} catch (err) {
  gl = false; root.classList.add('no-webgl'); buildFallback();
}
gsap.ticker.add((time) => frame(time));
addEventListener('resize', () => {
  if (!gl) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isPhone() ? 1.25 : 1.6));
  U.px.value = renderer.getPixelRatio();
  renderer.setSize(innerWidth, innerHeight, false);
  dirty = 2;
});
document.addEventListener('visibilitychange', () => { last = performance.now(); });

function intro() {
  root.classList.add('ready');
  if (reduced) { Object.assign(rig, POSES.hero, { story: 0 }); Object.assign(target, POSES.hero, { story: 0 }); dirty = 3; return; }
  const loader = $('.loader');
  const hidden = ['.eyebrow', '.lead', '.ctas', '.ngo-inline', '.near', '.hero-hud', '.site-head'];
  gsap.set(hidden, { autoAlpha: 0, y: 26 });
  gsap.set('.listing', { autoAlpha: 0, x: 24 });
  if (lenis) lenis.stop();
  const tl = gsap.timeline();
  tl.to('.loader-bar span', { scaleX: 1, duration: 0.4, ease: 'power2.out' })
    .to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.15, ease: 'expo.inOut' }, '+=0.1')
    .add(() => { introDone = true; }, '<0.25')
    .add(() => heroSplit.intro && heroSplit.intro(), '<0.5')
    .to(hidden, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.08, clearProps: 'transform' }, '<0.2')
    .to('.listing', { autoAlpha: 1, x: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, clearProps: 'transform' }, '<0.3')
    .add(() => { loader.style.display = 'none'; if (lenis) lenis.start(); ScrollTrigger.refresh(); });
}
// preloader progress: fonts plus the scene build, never more than about 2.5 s
const numEl = $('.loader-num');
const prog = { v: 0 };
let booted = false;
const boot = () => {
  if (booted) return; booted = true;
  gsap.to(prog, { v: 100, duration: 0.5, ease: 'power2.out', onUpdate: () => (numEl.textContent = String(Math.round(prog.v)).padStart(3, '0')), onComplete: intro });
};
if (reduced) { booted = true; intro(); }
else {
  gsap.to(prog, { v: 72, duration: 1.4, ease: 'power1.out', onUpdate: () => { numEl.textContent = String(Math.round(prog.v)).padStart(3, '0'); gsap.set('.loader-bar span', { scaleX: prog.v / 100 }); } });
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2200))]).then(() => setTimeout(boot, 650));
  setTimeout(boot, 2600);
}
document.fonts.ready.then(() => ScrollTrigger.refresh());
