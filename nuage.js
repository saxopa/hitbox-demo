/* Hitbox : le nuage de particules.
   Chaque objet (logo, manette, micro…) est un nuage de 16 000 points tiré d'une image.
   Au défilement, le nuage passe d'un objet au suivant ; il fuit le pointeur et éclate au toucher. */
import * as THREE from 'three';

const toile = document.getElementById('nuage');
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 760px)').matches;
const N = mobile ? 9000 : 16000;

// Les étapes : chaque [data-forme] de la page, dans l'ordre.
const etapes = [...document.querySelectorAll('[data-forme]')];
const noms = [...new Set(etapes.map((e) => e.dataset.forme))];

const CREME = [0.95, 0.92, 0.85], JAUNE = [0.98, 0.86, 0.05], ROSE = [0.9, 0.0, 0.49];

async function charger(nom) {
  const buf = await (await fetch(`formes/${nom}.bin`)).arrayBuffer();
  const v = new DataView(buf), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const logo = nom === 'logo';
  for (let i = 0; i < N; i++) {
    const o = i * 10;
    pos[i * 3] = v.getInt16(o, true) / 10000;
    pos[i * 3 + 1] = v.getInt16(o + 2, true) / 10000;
    pos[i * 3 + 2] = v.getInt16(o + 4, true) / 10000 * 0.55;
    const r = v.getUint8(o + 6) / 255, g = v.getUint8(o + 7) / 255, b = v.getUint8(o + 8) / 255;
    const h = v.getUint8(o + 9) / 255;
    if (logo) { col.set([r, g, b], i * 3); continue; }
    // objets photographiés en blanc : on les peint aux couleurs du logo
    const l = Math.min(1, (0.299 * r + 0.587 * g + 0.114 * b) * 1.15);
    const c = h > 0.955 ? JAUNE : h > 0.91 ? ROSE : CREME;
    const k = c === CREME ? l : 0.9;
    col.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
  }
  return { pos, col };
}

const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: false, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
camera.position.z = 7;

const geo = new THREE.BufferGeometry();
const attr = (n) => new THREE.BufferAttribute(new Float32Array(N * n), n);
const aA = attr(3), aB = attr(3), cA = attr(3), cB = attr(3), aR = attr(1);
for (let i = 0; i < N; i++) aR.array[i] = Math.random();
geo.setAttribute('position', aA); geo.setAttribute('aB', aB);
geo.setAttribute('cA', cA); geo.setAttribute('cB', cB); geo.setAttribute('aR', aR);

const U = {
  uMix: { value: 0 }, uTime: { value: 0 }, uPix: { value: renderer.getPixelRatio() },
  uTaille: { value: mobile ? 30 : 34 }, uSouris: { value: new THREE.Vector3(99, 99, 0) },
  uForce: { value: 0 }, uEclat: { value: 0 }, uEntree: { value: reduit ? 1 : 0 },
};
const mat = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    attribute vec3 aB, cA, cB; attribute float aR;
    uniform float uMix, uTime, uPix, uTaille, uForce, uEclat, uEntree; uniform vec3 uSouris;
    varying vec3 vC; varying float vA;
    void main() {
      float e = smoothstep(0., 1., uMix);
      float t = sin(3.14159 * e);
      vec3 dir = normalize(vec3(sin(aR * 91.7), cos(aR * 47.3), sin(aR * 13.1 + 1.)));
      vec3 p = mix(position, aB, e);
      p += dir * t * (0.5 + aR * 1.1);
      float a = t * 2.4 * (aR - 0.5);
      p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
      p += 0.014 * vec3(sin(uTime * 1.3 + aR * 40.), cos(uTime * 1.1 + aR * 31.), sin(uTime * .9 + aR * 17.));
      p += dir * (uEclat * (0.6 + aR * 1.6) + (1. - uEntree) * (3. + aR * 4.));
      vec4 w = modelMatrix * vec4(p, 1.);
      vec2 d = w.xy - uSouris.xy; float l = length(d);
      float f = smoothstep(0.6, 0., l); f = f * f * uForce;
      w.xy += normalize(d + 1e-4) * f * 0.3; w.z += f * 0.6;
      vec4 mv = viewMatrix * w;
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uTaille * uPix * (0.45 + aR * 0.9) / -mv.z;
      vC = mix(cA, cB, e) * (1. + f * 0.35);
      vA = (0.55 + 0.45 * sin(uTime * 2. + aR * 60.)) * uEntree;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vC; varying float vA;
    void main() {
      float d = length(gl_PointCoord - .5);
      float a = smoothstep(.5, .0, d);
      gl_FragColor = vec4(vC * pow(a, 1.6) * vA * 1.35, 1.);
    }`,
});
const nuage = new THREE.Points(geo, mat);
nuage.frustumCulled = false;
scene.add(nuage);

// --- formes ---
const formes = {};
await Promise.all(noms.map(async (n) => { formes[n] = await charger(n); }));
let de = -1, vers = -1;
function poser(i) {
  const a = etapes[i], b = etapes[Math.min(i + 1, etapes.length - 1)];
  const fa = formes[a.dataset.forme], fb = formes[b.dataset.forme];
  if (de === i) return;
  aA.array.set(fa.pos); cA.array.set(fa.col); aB.array.set(fb.pos); cB.array.set(fb.col);
  [aA, aB, cA, cB].forEach((x) => { x.needsUpdate = true; });
  de = i; vers = i + 1;
}
poser(0);

// --- placement : l'objet se met du côté opposé au texte ---
// data-cote = côté du TEXTE ; l'objet va de l'autre côté
const cote = (el) => ({ droite: -1, gauche: 1 }[el.dataset.cote] || 0);
let largeur = 1, hauteur = 1;
function taille() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  hauteur = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
  largeur = hauteur * camera.aspect;
}
taille(); addEventListener('resize', taille);

// progression continue : 0 = première étape, 1 = deuxième…
let p = 0;
if (window.ScrollTrigger && etapes.length > 1) {
  const f = new Array(etapes.length).fill(0);
  etapes.slice(1).forEach((el, k) => ScrollTrigger.create({
    trigger: el, start: 'top 95%', end: 'top 25%',
    onUpdate: (s) => { f[k + 1] = s.progress; p = f.reduce((x, y) => x + y, 0); },
  }));
}

// --- pointeur ---
const souris = new THREE.Vector2(9, 9), cible = new THREE.Vector2();
let force = 0, forceVoulue = 0;
const vecteur = new THREE.Vector3();
addEventListener('pointermove', (e) => {
  cible.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  forceVoulue = 1;
}, { passive: true });
addEventListener('pointerleave', () => { forceVoulue = 0; });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') forceVoulue = 0; });
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('a, button, input, select, textarea, label, .panneau')) return;
  cible.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  forceVoulue = 1; eclat = Math.min(eclat + 0.9, 1.4);
});
let eclat = 0;

// entrée : le nuage se rassemble
if (!reduit && window.gsap) gsap.to(U.uEntree, { value: 1, duration: 2.6, ease: 'expo.out', delay: 0.2 });

// --- boucle ---
const horloge = new THREE.Clock();
let visible = true;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
function image() {
  requestAnimationFrame(image);
  if (!visible) return;
  const dt = Math.min(horloge.getDelta(), 0.05), t = horloge.elapsedTime;
  const i = Math.min(Math.floor(p), etapes.length - 1);
  poser(i);
  const m = Math.min(p - i, 1);
  // tenir la forme pendant la lecture, transformer entre deux textes
  U.uMix.value = THREE.MathUtils.smoothstep(m, 0.12, 0.88);
  U.uTime.value = t;

  const ca = cote(etapes[i]), cb = cote(etapes[Math.min(i + 1, etapes.length - 1)]);
  const decal = mobile ? 0 : THREE.MathUtils.lerp(ca, cb, U.uMix.value) * largeur * 0.42;
  const echelle = (i === 0 && !mobile ? 0.8 : 1) * (mobile ? Math.min(largeur * 0.78, hauteur * 0.42) : Math.min(hauteur * 0.62, largeur * 0.36));
  const haut = mobile ? hauteur * 0.32 : (i === 0 ? hauteur * 0.24 * (1 - U.uMix.value) : 0);
  nuage.position.x += (decal - nuage.position.x) * 0.08;
  nuage.position.y += (haut - nuage.position.y) * 0.08;
  nuage.scale.setScalar(echelle);

  souris.lerp(cible, 0.15);
  force += (forceVoulue - force) * 0.08;
  vecteur.set(souris.x * largeur, souris.y * hauteur, 0);
  U.uSouris.value.copy(vecteur);
  U.uForce.value = reduit ? 0 : force;
  eclat *= Math.pow(0.04, dt); U.uEclat.value = reduit ? 0 : eclat;

  const balance = reduit ? 0 : Math.sin(t * 0.3) * 0.25;
  nuage.rotation.y += ((balance + souris.x * 0.45) - nuage.rotation.y) * 0.05;
  nuage.rotation.x += ((-souris.y * 0.25) - nuage.rotation.x) * 0.05;
  renderer.render(scene, camera);
}
image();
document.documentElement.classList.add('nuage-pret');
