/* Les images marquées data-gl sont redessinées en WebGL, collées à leur place dans la page.
   Le défilement les plie (vitesse Lenis), le survol décale les couleurs et zoome. */
import * as THREE from 'three';

const imgs = [...document.querySelectorAll('img[data-gl]')];
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch { renderer = null; }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const cv = renderer.domElement;
  cv.className = 'toile';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  const geo = new THREE.PlaneGeometry(1, 1, 32, 32);
  const loader = new THREE.TextureLoader();

  const vertex = /* glsl */`
    precision mediump float;
    uniform float uVit; uniform vec2 uTaille; uniform float uSurvol;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 p = position;
      // pliage : le centre de l'image recule avec la vitesse, en pixels
      float pli = sin(uv.x * 3.14159) * uVit;
      p.y += pli / uTaille.y;
      p.z += sin(uv.y * 3.14159) * uSurvol * 30.0 / uTaille.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`;
  const fragment = /* glsl */`
    precision mediump float;
    uniform sampler2D uTex; uniform vec2 uTaille; uniform vec2 uImg;
    uniform float uVit; uniform float uSurvol; uniform vec2 uSouris; uniform float uRayon; uniform float uTemps; uniform float uVu;
    varying vec2 vUv;
    float bruit(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float coin(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main() {
      // recadrage « cover », comme object-fit
      vec2 ratio = vec2(min((uTaille.x / uTaille.y) / (uImg.x / uImg.y), 1.0), min((uTaille.y / uTaille.x) / (uImg.y / uImg.x), 1.0));
      vec2 uv = vUv * ratio + (1.0 - ratio) * 0.5;
      // zoom vers la souris au survol, et l'image se pose en entrant
      float z = 1.0 - uSurvol * 0.06 - (1.0 - uVu) * 0.12;
      uv = (uv - 0.5) * z + 0.5 + (uSouris - 0.5) * uSurvol * 0.03;
      float d = clamp(abs(uVit) * 0.0016 + uSurvol * 0.004, 0.0, 0.02);
      vec2 dir = vec2(0.0, sign(uVit) + 0.0001);
      if (uSurvol > 0.01) dir = normalize(vUv - uSouris + 0.0001);
      vec3 c;
      c.r = texture2D(uTex, uv + dir * d).r;
      c.g = texture2D(uTex, uv).g;
      c.b = texture2D(uTex, uv - dir * d).b;
      c += (bruit(vUv * uTaille + uTemps) - 0.5) * 0.06;
      // coins arrondis
      vec2 px = (vUv - 0.5) * uTaille;
      float a = 1.0 - smoothstep(-1.0, 1.0, coin(px, uTaille * 0.5, uRayon));
      gl_FragColor = vec4(c, a * uVu);
    }`;

  const items = imgs.map((img) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, transparent: true,
      uniforms: {
        uTex: { value: null }, uTaille: { value: new THREE.Vector2(1, 1) }, uImg: { value: new THREE.Vector2(1, 1) },
        uVit: { value: 0 }, uSurvol: { value: 0 }, uSouris: { value: new THREE.Vector2(0.5, 0.5) },
        uRayon: { value: 6 }, uTemps: { value: 0 }, uVu: { value: 0 },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    const it = { img, mesh, mat, pret: false, survol: 0, cible: 0, souris: new THREE.Vector2(0.5, 0.5), vu: 0 };
    const charger = () => loader.load(img.currentSrc || img.src, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
      mat.uniforms.uTex.value = tex;
      mat.uniforms.uImg.value.set(tex.image.width, tex.image.height);
      mat.uniforms.uRayon.value = parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0;
      it.pret = true;
      img.classList.add('gl-pret');
    });
    // charger à l'approche seulement
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { charger(); o.disconnect(); } }, { rootMargin: '600px' }).observe(img);
    const zone = img.closest('figure') || img;
    zone.addEventListener('pointerenter', () => { it.cible = 1; });
    zone.addEventListener('pointerleave', () => { it.cible = 0; });
    zone.addEventListener('pointermove', (e) => {
      const r = img.getBoundingClientRect();
      it.souris.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
    });
    return it;
  });

  let W = 0, H = 0;
  const caler = () => {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H);
    cam.left = -W / 2; cam.right = W / 2; cam.top = H / 2; cam.bottom = -H / 2; cam.updateProjectionMatrix();
  };
  addEventListener('resize', caler); caler();

  let vit = 0, t0 = performance.now();
  const boucle = (now) => {
    requestAnimationFrame(boucle);
    const dt = Math.min((now - t0) / 1000, 0.05); t0 = now;
    const k = 1 - Math.pow(1 - 0.12, dt * 60);
    const v = (window.hitboxVitesse ? window.hitboxVitesse() : 0);
    vit += (Math.max(-60, Math.min(60, v)) * 2.2 - vit) * k;
    for (const it of items) {
      const r = it.img.getBoundingClientRect();
      const dedans = it.pret && r.bottom > -100 && r.top < H + 100 && r.width > 0;
      it.mesh.visible = dedans;
      if (!dedans) continue;
      it.survol += (it.cible - it.survol) * k;
      it.vu += (1 - it.vu) * (1 - Math.pow(1 - 0.05, dt * 60));
      const u = it.mat.uniforms;
      it.mesh.scale.set(r.width, r.height, 1);
      it.mesh.position.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - r.height / 2, 0);
      u.uTaille.value.set(r.width, r.height);
      u.uVit.value = vit;
      u.uSurvol.value = it.survol;
      u.uSouris.value.lerp(it.souris, k);
      u.uTemps.value = now * 0.001 % 100;
      u.uVu.value = it.vu;
    }
    renderer.render(scene, cam);
  };
  requestAnimationFrame(boucle);
}
