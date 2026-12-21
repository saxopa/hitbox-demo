import * as THREE from './vendor/three.module.min.js';

const canvas = document.getElementById('scene');
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch {
  document.documentElement.classList.add('no-webgl');
}

if (renderer) {
  const COUL = { craie: 0xf5f0e6, encre: 0x1d1b1b, jaune: 0xf6e10b, magenta: 0xe5007d };
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a1a22, 1.4));
  const cle = new THREE.DirectionalLight(0xffffff, 2.2); cle.position.set(3, 4, 6); scene.add(cle);
  const rose = new THREE.PointLight(COUL.magenta, 30, 20); rose.position.set(-4, -2, 3); scene.add(rose);
  const or = new THREE.PointLight(COUL.jaune, 22, 20); or.position.set(4, 3, 2); scene.add(or);

  const mat = (c, r = .45, m = .05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const mCraie = mat(COUL.craie, .55), mEncre = mat(COUL.encre, .8), mJaune = mat(COUL.jaune, .3), mRose = mat(COUL.magenta, .25, .1);

  const tube = (pts, r = .07) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, r, 10, false), mCraie);
  const vague = (y, amp, n, larg, z = .12, pointu = false) => {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, x = (t - .5) * larg;
      let s = Math.sin(t * Math.PI * 2 * n);
      if (pointu) s = Math.asin(s) / (Math.PI / 2); // dents en zigzag, comme le verre gauche du logo
      pts.push(new THREE.Vector3(x, y + s * amp, z));
    }
    return tube(pts, .075);
  };

  const lunettes = new THREE.Group();
  scene.add(lunettes);

  const verre = (x) => {
    const g = new THREE.Group();
    const cercle = new THREE.Mesh(new THREE.TorusGeometry(1.25, .2, 24, 96), mCraie);
    const fond = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, .12, 64), mEncre);
    fond.rotation.x = Math.PI / 2; fond.position.z = -.04;
    g.add(cercle, fond);
    g.position.x = x;
    return g;
  };
  const gauche = verre(-1.55), droit = verre(1.55);
  gauche.add(vague(.15, .16, 2.2, 1.9, .12, true), vague(-.35, .14, 2.2, 1.7, .12, true));
  droit.add(vague(.45, .12, 3, 1.6), vague(0, .12, 3, 2), vague(-.45, .12, 3, 1.7));
  lunettes.add(gauche, droit);

  // pont et barre du haut
  lunettes.add(tube([new THREE.Vector3(-.4, .35, 0), new THREE.Vector3(0, .6, 0), new THREE.Vector3(.4, .35, 0)], .14));
  lunettes.add(tube([new THREE.Vector3(-2.6, .95, 0), new THREE.Vector3(-1.2, 1.55, 0), new THREE.Vector3(0, 1.45, 0), new THREE.Vector3(1.2, 1.55, 0), new THREE.Vector3(2.6, .95, 0)], .16));

  // le triangle play et le rond, comme dans le verre gauche
  const tri = new THREE.Shape(); tri.moveTo(-.32, .26); tri.lineTo(.32, .26); tri.lineTo(0, -.26); tri.closePath();
  const triangle = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: .16, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }), mJaune);
  triangle.position.set(-1.95, .62, .25);
  const rond = new THREE.Mesh(new THREE.SphereGeometry(.27, 48, 32), mRose);
  rond.position.set(-1.15, -.62, .3);
  lunettes.add(triangle, rond);

  // confettis qui flottent autour : triangles jaunes, ronds magenta
  const confettis = new THREE.Group(); scene.add(confettis);
  const geoT = new THREE.ExtrudeGeometry(tri, { depth: .08, bevelEnabled: false }), geoR = new THREE.SphereGeometry(.16, 24, 16);
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(i % 2 ? geoT : geoR, i % 2 ? mJaune : mRose);
    const a = (i / 14) * Math.PI * 2, rr = 3.6 + Math.random() * 1.6;
    m.position.set(Math.cos(a) * rr, Math.sin(a) * rr * .62, -1.5 - Math.random() * 2.5);
    m.scale.setScalar(.45 + Math.random() * .6);
    m.userData = { v: .2 + Math.random() * .5, p: Math.random() * 6 };
    confettis.add(m);
  }

  // taille
  const parent = canvas.parentElement;
  const caler = () => {
    const w = parent.clientWidth, h = parent.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const s = Math.min(1, (w / h) / 1.35) * (w < 500 ? .92 : 1);
    lunettes.scale.setScalar(s);
    camera.position.z = w / h < 1 ? 13 : 11;
  };
  new ResizeObserver(caler).observe(parent); caler();

  // le doigt ou la souris penche les lunettes
  const vise = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { vise.x = (e.clientX / innerWidth - .5) * 2; vise.y = (e.clientY / innerHeight - .5) * 2; }, { passive: true });

  // une seule mise en scène : les pièces arrivent et s'assemblent
  const ecart = { v: 0 };
  if (window.gsap && !reduit) {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.6 } });
    tl.from(gauche.position, { x: -7, y: 2 }, 0)
      .from(droit.position, { x: 7, y: -2 }, 0)
      .from(gauche.rotation, { z: -2.4 }, 0)
      .from(droit.rotation, { z: 2.4 }, 0)
      .from(triangle.position, { x: -6, y: 4, z: 3 }, .35)
      .from(triangle.rotation, { z: 6 }, .35)
      .from(rond.scale, { x: 0, y: 0, z: 0, duration: .9, ease: 'back.out(3)' }, .9)
      .from(confettis.scale, { x: .2, y: .2, z: .2, duration: 2 }, .2);
    // en descendant, les verres s'écartent et le triangle s'échappe vers la suite
    gsap.registerPlugin(ScrollTrigger);
    gsap.to(ecart, { v: 1, ease: 'none', scrollTrigger: { trigger: '.porte', start: 'top top', end: 'bottom top', scrub: .8 } });
  }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '100px' }).observe(canvas);

  const horloge = new THREE.Clock();
  const rendre = () => {
    requestAnimationFrame(rendre);
    if (!visible) return;
    const t = horloge.getElapsedTime();
    const k = reduit ? 0 : 1;
    lunettes.rotation.y += ((vise.x * .45 + Math.sin(t * .5) * .12 * k) - lunettes.rotation.y) * .06;
    lunettes.rotation.x += ((vise.y * .3) - lunettes.rotation.x) * .06;
    lunettes.position.y = Math.sin(t * .9) * .08 * k;
    const e = ecart.v;
    lunettes.rotation.z = -e * .35;
    lunettes.position.x = -e * 1.2;
    triangle.rotation.y = t * .9 * k + e * 4;
    triangle.position.z = .25 + e * 4;
    rond.position.y = -.62 - e * 1.5;
    confettis.rotation.z = t * .04 * k;
    confettis.children.forEach((m) => { m.rotation.x = t * m.userData.v * k + m.userData.p; m.rotation.y = t * m.userData.v * .7 * k; });
    renderer.render(scene, camera);
  };
  rendre();
}
