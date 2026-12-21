/* Ouverture : les lunettes du logo en 3D, devant leur enseigne néon qui s'allume. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const canvas = document.getElementById('scene');
const porte = canvas.parentElement;
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gsap = window.gsap;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch { document.documentElement.classList.add('no-webgl'); }

if (renderer) {
  const C = { craie: 0xf5f0e6, encre: 0x1d1b1b, jaune: 0xf6e10b, magenta: 0xe5007d, neon: 0xd8ff3a };
  const mobile = matchMedia('(max-width: 760px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.encre);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  const cle = new THREE.DirectionalLight(0xffffff, 1.1); cle.position.set(3, 5, 6); scene.add(cle);
  const rose = new THREE.PointLight(C.magenta, 40, 18); rose.position.set(-4, -2.5, 3); scene.add(rose);
  const or = new THREE.PointLight(C.jaune, 26, 18); or.position.set(4, 3, 2); scene.add(or);

  const brillant = (c, r = 0.28) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 });
  const mCraie = brillant(0xe9e1d2, 0.42), mJaune = brillant(C.jaune, 0.2), mRose = brillant(C.magenta, 0.18);
  const mVerre = new THREE.MeshPhysicalMaterial({ color: 0x0c0b0b, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, reflectivity: 0.6 });
  const mNeon = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.neon).multiplyScalar(1.4), toneMapped: false });

  const courbe = (pts) => new THREE.CatmullRomCurve3(pts);
  const tube = (pts, r, m = mCraie, seg = 120) => new THREE.Mesh(new THREE.TubeGeometry(courbe(pts), seg, r, 12, false), m);
  const vague = (y, amp, n, larg, pointu, m, r = 0.075) => {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64; let s = Math.sin(t * Math.PI * 2 * n);
      if (pointu) s = Math.asin(s) / (Math.PI / 2);
      pts.push(new THREE.Vector3((t - 0.5) * larg, y + s * amp, 0.12));
    }
    return tube(pts, r, m);
  };
  const cercle = (rr, r, m) => new THREE.Mesh(new THREE.TorusGeometry(rr, r, 24, 120), m);

  /* --- l'enseigne néon, derrière (comme au mur du bar) --- */
  const neon = new THREE.Group();
  neon.position.z = -2.2;
  [-1.65, 1.65].forEach((x) => { const c = cercle(1.42, 0.035, mNeon); c.position.x = x; neon.add(c); });
  neon.add(tube([new THREE.Vector3(-2.9, 1.0, 0), new THREE.Vector3(-1.3, 1.78, 0), new THREE.Vector3(0, 1.62, 0), new THREE.Vector3(1.3, 1.78, 0), new THREE.Vector3(2.9, 1.0, 0)], 0.035, mNeon));
  neon.scale.setScalar(1.12);
  scene.add(neon);

  /* --- les lunettes --- */
  const lunettes = new THREE.Group();
  scene.add(lunettes);
  const verre = (x) => {
    const g = new THREE.Group();
    const fond = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.14, 72), mVerre);
    fond.rotation.x = Math.PI / 2; fond.position.z = -0.03;
    g.add(cercle(1.25, 0.21, mCraie), fond);
    g.position.x = x;
    return g;
  };
  const gauche = verre(-1.55), droit = verre(1.55);
  gauche.add(vague(0.15, 0.16, 2.2, 1.9, true, mCraie), vague(-0.35, 0.14, 2.2, 1.7, true, mCraie));
  droit.add(vague(0.45, 0.12, 3, 1.6, false, mCraie), vague(0, 0.12, 3, 2, false, mCraie), vague(-0.45, 0.12, 3, 1.7, false, mCraie));
  lunettes.add(gauche, droit);
  lunettes.add(tube([new THREE.Vector3(-0.4, 0.35, 0), new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0.4, 0.35, 0)], 0.15));
  lunettes.add(tube([new THREE.Vector3(-2.6, 0.95, 0), new THREE.Vector3(-1.2, 1.55, 0), new THREE.Vector3(0, 1.45, 0), new THREE.Vector3(1.2, 1.55, 0), new THREE.Vector3(2.6, 0.95, 0)], 0.17));

  const tri = new THREE.Shape(); tri.moveTo(-0.32, 0.26); tri.lineTo(0.32, 0.26); tri.lineTo(0, -0.26); tri.closePath();
  const triangle = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4 }), mJaune);
  triangle.position.set(-1.95, 0.62, 0.25);
  const rond = new THREE.Mesh(new THREE.SphereGeometry(0.28, 48, 32), mRose);
  rond.position.set(-1.15, -0.62, 0.32);
  lunettes.add(triangle, rond);

  /* --- confettis : triangles jaunes et ronds magenta --- */
  const confettis = new THREE.Group(); scene.add(confettis);
  const geoT = new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  const geoR = new THREE.SphereGeometry(0.16, 24, 16);
  const N = mobile ? 22 : 36;
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(i % 2 ? geoT : geoR, i % 2 ? mJaune : mRose);
    const a = (i / N) * Math.PI * 2 + Math.random() * 0.3, rr = 3.4 + Math.random() * 2.4;
    const base = new THREE.Vector3(Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 0.7, -1 - Math.random() * 4);
    m.position.copy(base);
    m.scale.setScalar(0.4 + Math.random() * 0.7);
    m.userData = { base, v: 0.2 + Math.random() * 0.6, p: Math.random() * 6, souffle: new THREE.Vector3() };
    confettis.add(m);
  }

  /* --- post-traitement : halo, puis grain et vignette --- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const halo = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.5, 1.05);
  composer.addPass(halo);
  composer.addPass(new OutputPass());
  const grain = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTemps: { value: 0 }, uForce: { value: 0.055 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision mediump float; uniform sampler2D tDiffuse; uniform float uTemps; uniform float uForce; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTemps) * 43758.5453); }
      void main(){ vec4 c = texture2D(tDiffuse, vUv);
        float v = smoothstep(0.95, 0.35, distance(vUv, vec2(0.5)));
        c.rgb *= mix(0.78, 1.0, v);
        c.rgb += (h(vUv * 1000.0) - 0.5) * uForce;
        gl_FragColor = c; }`,
  });
  composer.addPass(grain);

  /* --- taille et cadrage : à droite sur ordinateur, au centre sur téléphone --- */
  let decal = 0;
  const caler = () => {
    const w = porte.clientWidth, h = porte.clientHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const large = w / h > 1.1;
    const demiL = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
    const s = large ? Math.min(0.95, demiL * 0.13) : demiL * 0.27;
    decal = large ? demiL - 3 * s - 0.15 : 0;
    lunettes.scale.setScalar(s); neon.scale.setScalar(s * 1.12);
    camera.position.y = large ? 0 : -1.5;
  };
  new ResizeObserver(caler).observe(porte); caler();

  /* --- souris / doigt --- */
  const vise = { x: 0, y: 0 }, lisse = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { vise.x = (e.clientX / innerWidth - 0.5) * 2; vise.y = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });

  /* --- le « hit » : toucher les lunettes --- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const choc = { v: 0 };
  const frapper = () => {
    if (!gsap) return;
    gsap.fromTo(choc, { v: 1 }, { v: 0, duration: 1.2, ease: 'power3.out' });
    gsap.fromTo(halo, { strength: 1.6 }, { strength: 0.38, duration: 1, ease: 'power2.out' });
    gsap.fromTo(lunettes.rotation, { z: (Math.random() - 0.5) * 0.5 }, { z: 0, duration: 1.1, ease: 'elastic.out(1, 0.35)' });
    confettis.children.forEach((m) => {
      const dir = m.userData.base.clone().setZ(0).normalize().multiplyScalar(2 + Math.random() * 3);
      dir.z = 2 + Math.random() * 3;
      gsap.fromTo(m.userData.souffle, { x: dir.x, y: dir.y, z: dir.z }, { x: 0, y: 0, z: 0, duration: 1.6 + Math.random(), ease: 'expo.out' });
    });
    document.querySelector('.astuce')?.classList.add('vu');
  };
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    if (ray.intersectObject(lunettes, true).length) frapper();
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    canvas.style.cursor = ray.intersectObject(lunettes, true).length ? 'pointer' : '';
  });

  /* --- entrée : le néon grésille, les pièces s'assemblent --- */
  const allume = { v: reduit ? 1 : 0 };
  const ecart = { v: 0, lisse: 0 };
  if (gsap && !reduit) {
    const d = document.documentElement.classList.contains('arrivee') ? 0.5 : 0;
    const tl = gsap.timeline({ delay: d, defaults: { ease: 'expo.out', duration: 1.7 } });
    tl.from(gauche.position, { x: -8, y: 2.5 }, 0)
      .from(droit.position, { x: 8, y: -2.5 }, 0)
      .from(gauche.rotation, { z: -2.6, y: 1 }, 0)
      .from(droit.rotation, { z: 2.6, y: -1 }, 0)
      .from(triangle.position, { x: -6, y: 4, z: 4 }, 0.35)
      .from(triangle.rotation, { z: 7 }, 0.35)
      .from(rond.scale, { x: 0, y: 0, z: 0, duration: 0.9, ease: 'back.out(3)' }, 0.95)
      .from(confettis.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 2.2 }, 0.2)
      // le néon : trois ratés puis il tient
      .to(allume, { v: 1, duration: 0.05, ease: 'none' }, 0.9).to(allume, { v: 0.1, duration: 0.05 }, 1.0)
      .to(allume, { v: 0.8, duration: 0.04 }, 1.12).to(allume, { v: 0, duration: 0.06 }, 1.2)
      .to(allume, { v: 1, duration: 0.5, ease: 'power2.out' }, 1.45);
    gsap.to(ecart, { v: 1, ease: 'none', scrollTrigger: { trigger: porte, start: 'top top', end: 'bottom top', scrub: true } });
  }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '80px' }).observe(canvas);

  const horloge = new THREE.Clock();
  const rendre = () => {
    requestAnimationFrame(rendre);
    if (!visible) return;
    const dt = Math.min(horloge.getDelta(), 0.05);
    const t = horloge.elapsedTime, k = reduit ? 0 : 1;
    const f = 1 - Math.pow(1 - 0.06, dt * 60);
    lisse.x += (vise.x - lisse.x) * f; lisse.y += (vise.y - lisse.y) * f;
    ecart.lisse += (ecart.v - ecart.lisse) * (1 - Math.pow(1 - 0.1, dt * 60));
    const e = ecart.lisse;

    lunettes.position.x = decal - e * decal * 0.6;
    lunettes.position.y = Math.sin(t * 0.9) * 0.08 * k + e * 0.8;
    lunettes.position.z = e * 3.2;
    lunettes.rotation.y = lisse.x * 0.45 + Math.sin(t * 0.5) * 0.1 * k + e * 0.9;
    lunettes.rotation.x = lisse.y * 0.28 - e * 0.5;
    gauche.position.x = -1.55 - e * 0.9; droit.position.x = 1.55 + e * 0.9;
    neon.position.x = decal * 0.92 - lisse.x * 0.25;
    neon.position.y = -lisse.y * 0.15;
    triangle.rotation.y = t * 0.9 * k + e * 5;
    rond.position.y = -0.62 - e * 1.2;

    // néon : léger frémissement permanent
    const vib = allume.v * (0.92 + 0.08 * Math.sin(t * 40) * Math.sin(t * 7.3));
    mNeon.color.setHex(C.neon).multiplyScalar(0.12 + 1.4 * vib);

    confettis.children.forEach((m) => {
      const u = m.userData;
      m.position.set(u.base.x + decal * 0.5 + u.souffle.x, u.base.y + Math.sin(t * u.v + u.p) * 0.25 * k + u.souffle.y, u.base.z + u.souffle.z + e * 4);
      m.rotation.x = t * u.v * k + u.p + choc.v * 6; m.rotation.y = t * u.v * 0.7 * k;
    });
    camera.position.x = lisse.x * 0.3;
    camera.lookAt(camera.position.x * 0.5, camera.position.y * 0.6, 0);
    grain.uniforms.uTemps.value = t;
    composer.render(dt);
  };
  rendre();
}
