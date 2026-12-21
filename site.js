/* Hitbox : comportement commun à toutes les pages. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IMG = window.HITBOX_IMAGES || { affiches: [], photos: [] };
const PROG = window.HITBOX_PROGRAMME || [];
const html = document.documentElement;
const gsap = window.gsap;

/* ---------- Défilement fluide (Lenis) relié à ScrollTrigger ---------- */
let lenis = null;
if (gsap) gsap.registerPlugin(ScrollTrigger);
if (!reduit && window.Lenis && gsap) {
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
window.hitboxVitesse = () => (lenis ? lenis.velocity : 0);

/* ---------- Rideau entre les pages : le triangle play passe ---------- */
const rideau = $('.rideau');
const ouvrir = () => {
  try { sessionStorage.removeItem('hbx-rideau'); } catch {}
  if (!html.classList.contains('arrivee') || !gsap || reduit) { html.classList.remove('arrivee'); return; }
  gsap.timeline({ onComplete: () => html.classList.remove('arrivee') })
    .to(rideau.querySelector('svg'), { scale: 0.2, rotation: 90, opacity: 0, duration: 0.45, ease: 'power3.in' })
    .to(rideau, { clipPath: 'inset(0 0 100% 0)', duration: 0.7, ease: 'expo.inOut' }, '-=0.15');
};
ouvrir();
addEventListener('pageshow', (e) => { if (e.persisted) { html.classList.remove('arrivee'); gsap && gsap.set(rideau, { clearProps: 'all' }); } });

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || !gsap || reduit || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
  if (url.pathname === location.pathname) { if (a.closest('#panneau')) { e.preventDefault(); $('.burger')?.click(); } return; }
  e.preventDefault();
  try { sessionStorage.setItem('hbx-rideau', '1'); } catch {}
  gsap.set(rideau, { clipPath: 'inset(100% 0 0 0)', visibility: 'visible' });
  gsap.set(rideau.querySelector('svg'), { scale: 0.2, rotation: -90, opacity: 0 });
  gsap.timeline({ onComplete: () => { location.href = url.href; } })
    .to(rideau, { clipPath: 'inset(0% 0 0 0)', duration: 0.55, ease: 'expo.inOut' })
    .to(rideau.querySelector('svg'), { scale: 1, rotation: 0, opacity: 1, duration: 0.35, ease: 'back.out(2)' }, '-=0.2');
});


/* ---------- Menu plein écran ---------- */
const burger = $('.burger'), panneau = $('#panneau');
if (burger && panneau) {
  const liens = $$('.panneau-liens a span', panneau);
  const bas = $$('.panneau-bas > *, .panneau-tri', panneau);
  let tl = null;
  const ouvert = () => burger.getAttribute('aria-expanded') === 'true';
  let o = '90% 2rem';
  const placerOrigine = () => {
    const r = burger.getBoundingClientRect();
    o = `${Math.round(r.left + r.width / 2)}px ${Math.round(r.top + r.height / 2)}px`;
  };
  const motBurger = (t) => {
    const m = $('.burger-mot', burger);
    if (!gsap || reduit) { m.textContent = t; return; }
    gsap.timeline().to(m, { yPercent: -100, opacity: 0, duration: 0.18, ease: 'power2.in' })
      .add(() => { m.textContent = t; }).fromTo(m, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.3, ease: 'power3.out' });
  };
  const ouvrirMenu = () => {
    placerOrigine();
    panneau.hidden = false;
    burger.setAttribute('aria-expanded', 'true');
    html.classList.add('menu-ouvert');
    lenis && lenis.stop();
    document.body.style.overflow = 'hidden';
    motBurger('Fermer');
    if (!gsap || reduit) { panneau.style.clipPath = 'none'; liens[0]?.parentElement.focus(); return; }
    tl && tl.kill();
    tl = gsap.timeline()
      .fromTo(panneau, { clipPath: `circle(0% at ${o})` }, { clipPath: `circle(150% at ${o})`, duration: 0.9, ease: 'expo.inOut' })
      .fromTo(liens, { yPercent: 115, rotation: 6 }, { yPercent: 0, rotation: 0, duration: 0.9, stagger: 0.06, ease: 'expo.out' }, 0.35)
      .fromTo('.panneau-tri', { rotation: -40, scale: 0.6, opacity: 0 }, { rotation: 0, scale: 1, opacity: 1, duration: 1.4, ease: 'expo.out' }, 0.3)
      .fromTo('.panneau-bas > *', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power3.out' }, 0.6)
      .add(() => liens[0]?.parentElement.focus({ preventScroll: true }), 0.5);
  };
  const fermerMenu = (puis) => {
    burger.setAttribute('aria-expanded', 'false');
    motBurger('Menu');
    const fin = () => {
      panneau.hidden = true; html.classList.remove('menu-ouvert');
      document.body.style.overflow = ''; lenis && lenis.start();
      if (typeof puis === 'function') puis(); else burger.focus({ preventScroll: true });
    };
    if (!gsap || reduit) { fin(); return; }
    placerOrigine();
    tl && tl.kill();
    tl = gsap.timeline({ onComplete: fin })
      .to(liens, { yPercent: -115, duration: 0.45, stagger: 0.035, ease: 'power3.in' })
      .to('.panneau-bas > *, .panneau-tri', { opacity: 0, duration: 0.3 }, 0)
      .to(panneau, { clipPath: `circle(0% at ${o})`, duration: 0.7, ease: 'expo.inOut' }, 0.2);
  };
  burger.addEventListener('click', () => (ouvert() ? fermerMenu() : ouvrirMenu()));
  addEventListener('keydown', (e) => {
    if (!ouvert()) return;
    if (e.key === 'Escape') fermerMenu();
    if (e.key === 'Tab') { // garder le focus dans le menu
      const f = [burger, ...$$('a', panneau)];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  addEventListener('resize', () => { if (ouvert() && innerWidth > 900) fermerMenu(); });
}

/* ---------- Vidéos : elles ne tournent qu'à l'écran ---------- */
const vids = $$('video');
if (vids.length) {
  const io = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting: on }) => {
    if (on && !reduit) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
  }), { rootMargin: '120px' });
  vids.forEach((v) => io.observe(v));
}

/* ---------- Programme ---------- */
const auj = new Date().getDay();
const IDS = { 2: 'mar', 3: 'mer', 4: 'jeu', 5: 'ven', 6: 'sam' };
const prochain = IDS[auj] || 'mar';
const quand = IDS[auj] ? 'ce soir' : (auj === 1 ? 'demain' : 'mardi');
const jours = $('#jours');
if (jours) {
  const court = jours.hasAttribute('data-court');
  jours.innerHTML = PROG.map((s) => `
    <li class="jour${s.id === prochain ? ' ce-soir-la' : ''}">
      <span class="jj" data-quand="${s.id === prochain ? quand : ''}">${esc(s.jour)}</span>
      <span class="theme">${esc(s.theme)}</span>
      ${court ? '' : `<span class="detail">${esc(s.detail)}</span>`}
      <a class="resa-jour" href="reserver.html?soiree=${s.id}" aria-label="Réserver ${esc(s.jour)}">Réserver</a>
    </li>`).join('');
}

const bande = $('#bande');
if (bande) bande.innerHTML = IMG.affiches.map((a) => `<figure><img data-gl src="${a.src}" alt="${esc(a.alt)}" loading="lazy" width="900" height="1125"><figcaption>${esc(a.legende)}</figcaption></figure>`).join('');

const mur = $('#mur');
if (mur) mur.innerHTML = IMG.photos.map((p) => `<figure><img data-gl src="${p.src}" alt="${esc(p.alt)}" loading="lazy">${p.legende ? `<figcaption>${esc(p.legende)}</figcaption>` : ''}</figure>`).join('');

/* ---------- Réservation ---------- */
const form = $('#resa');
if (form) {
  const TABLES = [
    { id: 't4', label: 'Table 4', pers: 4 },
    { id: 't6', label: 'Table 6', pers: 6 },
    { id: 'c10', label: 'Carré 10', pers: 10 },
  ];
  const HEURES = ['19 h 30', '21 h', '22 h 30', '23 h 30'];
  const PAR_PERS = 15;
  const voulu = new URLSearchParams(location.search).get('soiree') || prochain;
  const radio = (name, v, h, on) => `<label><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span>${h}</span></label>`;
  $('#choix-soiree').innerHTML = PROG.map((s) => radio('soiree', s.id, `${esc(s.jourCourt)}<small>${esc(s.theme)}</small>`, s.id === voulu)).join('');
  $('#choix-table').innerHTML = TABLES.map((t, i) => radio('table', t.id, `${t.label}<small>${t.pers} personnes</small>`, i === 0)).join('');
  $('#choix-heure').innerHTML = HEURES.map((h, i) => radio('heure', h, h, i === 1)).join('');
  const majMontant = () => { const t = TABLES.find((x) => x.id === form.table.value); $('#montant-empreinte').textContent = `${t.pers * PAR_PERS} €`; };
  form.addEventListener('change', majMontant); majMontant();

  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = () => Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * 32)]).join('');
  const qr = (text) => {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR code du billet"><path d="${d}"/></svg>`;
  };
  const billet = $('#billet');
  const montrer = (b, anime) => {
    const s = PROG.find((x) => x.id === b.soiree) || PROG[0];
    const t = TABLES.find((x) => x.id === b.table);
    billet.innerHTML = `
      <div class="billet-qr">${qr(`HBX1|${b.code}|${b.soiree}|${t.pers}|${encodeURIComponent(b.nom)}`)}</div>
      <div class="billet-texte">
        <p class="nom">${esc(b.nom)}</p>
        <p>${esc(s.jourCourt)}, ${esc(s.theme)}</p>
        <p>${t.label}, arrivée ${b.heure}</p>
        <p class="code">${b.code.slice(0, 3)} ${b.code.slice(3)}</p>
      </div>
      <div class="actions">
        <span>Billet gardé dans ce téléphone. Sur le vrai site, une copie part par SMS.</span>
        <button type="button" id="autre">Réserver une autre table</button>
      </div>`;
    billet.hidden = false; form.hidden = true;
    $('#autre').addEventListener('click', () => { billet.hidden = true; form.hidden = false; localStorage.removeItem('hitbox-billet'); });
    if (anime && gsap && !reduit) {
      gsap.timeline()
        .from(billet, { rotationX: -70, y: 60, opacity: 0, transformPerspective: 900, transformOrigin: '50% 0%', duration: 0.9, ease: 'expo.out' })
        .from('.billet-qr path', { opacity: 0, duration: 0.4 }, 0.25)
        .from('.billet-texte > *', { y: 14, opacity: 0, stagger: 0.06, duration: 0.5, ease: 'power3.out' }, 0.3);
    }
    const y = billet.getBoundingClientRect().top + scrollY - 120;
    if (lenis) lenis.scrollTo(Math.max(0, y), { immediate: !anime }); else scrollTo(0, Math.max(0, y));
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('#resa-erreur');
    if (!form.nom.value.trim() || !form.tel.value.trim()) {
      err.textContent = 'Indiquez votre nom et votre téléphone pour recevoir le billet.';
      err.hidden = false; (form.nom.value.trim() ? form.tel : form.nom).focus(); return;
    }
    err.hidden = true;
    const b = { code: code(), soiree: form.soiree.value, table: form.table.value, heure: form.heure.value, nom: form.nom.value.trim() };
    localStorage.setItem('hitbox-billet', JSON.stringify(b));
    montrer(b, true);
  });
  try { const b = JSON.parse(localStorage.getItem('hitbox-billet')); if (b) montrer(b, false); } catch {}
}

/* ---------- Demandes ---------- */
$$('.demande').forEach((f) => f.addEventListener('submit', (e) => {
  e.preventDefault();
  const vide = [...f.querySelectorAll('[required]')].find((i) => !i.value.trim());
  if (vide) { vide.focus(); return; }
  f.querySelector('.ok').hidden = false; f.querySelector('button').disabled = true;
}));

/* ---------- Mouvement ---------- */
if (gsap && !reduit) {
  const mm = gsap.matchMedia();

  // Titres de page : les lettres montent une à une
  $$('.enorme, .pas-pareil').forEach((h) => {
    const mots = h.innerHTML.split(/(\s|&nbsp;)/);
    h.innerHTML = mots.map((m) => (/^(\s|&nbsp;)$/.test(m) || !m ? m : `<span class="mot"><span>${m}</span></span>`)).join('');
    gsap.from(h.querySelectorAll('.mot > span'), {
      yPercent: 110, rotation: 4, duration: 1, stagger: 0.06, ease: 'expo.out', delay: html.classList.contains('arrivee') ? 0.55 : 0.1,
      scrollTrigger: h.closest('.porte, .tete-page, .reserver, .venir') ? undefined : { trigger: h, start: 'top 85%' },
    });
  });

  // Vidéos en colonnes : chacune glisse à sa vitesse
  $$('.clip[data-vitesse]').forEach((c) => {
    gsap.fromTo(c, { yPercent: -c.dataset.vitesse }, { yPercent: +c.dataset.vitesse, ease: 'none', scrollTrigger: { trigger: c.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // Les jours arrivent comme une liste de joueurs
  $$('.jour').forEach((j, i) => gsap.from(j, { x: i % 2 ? 40 : -40, opacity: 0, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: j, start: 'top 92%' } }));

  // Affiches : la bande défile en largeur pendant qu'on descend
  if (bande) {
    mm.add('(min-width: 761px)', () => {
      const dist = () => bande.scrollWidth - innerWidth;
      gsap.to(bande, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#affiches', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.6, invalidateOnRefresh: true } });
    });
    mm.add('(max-width: 760px)', () => { html.classList.add('no-pin'); return () => html.classList.remove('no-pin'); });
  }

  // Grand appel : le fond jaune s'ouvre depuis le centre
  const appel = $('.appel');
  if (appel) gsap.from(appel, { clipPath: 'inset(18% 12% 18% 12% round 40px)', ease: 'none', scrollTrigger: { trigger: appel, start: 'top bottom', end: 'top 30%', scrub: true } });
} else {
  html.classList.add('no-pin');
}

/* ---------- Images en WebGL : elles se plient avec la vitesse du défilement ---------- */
if (!reduit && $('img[data-gl]')) import('./toile.js').catch(() => {});
