(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const IMG = window.HITBOX_IMAGES || { affiches: [], photos: [] };
  const PROG = window.HITBOX_PROGRAMME || [];

  /* ---------- Programme de la semaine ---------- */
  const jours = $('#jours');
  // prochain soir d'ouverture (mardi à samedi), d'après la date du jour
  const auj = new Date().getDay(); // 0 dim ... 6 sam
  const IDS = { 2: 'mar', 3: 'mer', 4: 'jeu', 5: 'ven', 6: 'sam' };
  const prochain = IDS[auj] || 'mar';
  const quand = IDS[auj] ? 'ce soir' : (auj === 1 ? 'demain' : 'mardi prochain');
  jours.innerHTML = PROG.map((s, i) => `
    <li class="jour${s.id === prochain ? ' ce-soir-la' : ''}">
      <span class="jj" data-quand="${s.id === prochain ? quand : ''}">${esc(s.jour)}</span>
      <span class="theme">${esc(s.theme)}${s.exemple ? '<span class="exemple">exemple</span>' : ''}</span>
      <span class="detail">${esc(s.detail)}</span>
      <a class="resa-jour" href="#reserver" data-soiree="${s.id}">Réserver</a>
    </li>`).join('');

  /* ---------- Bande d'affiches ---------- */
  const bande = $('#bande');
  bande.innerHTML = IMG.affiches.map((a) => `<figure><img src="${a.src}" alt="${esc(a.alt)}" loading="lazy"><figcaption>${esc(a.legende)}</figcaption></figure>`).join('');

  /* ---------- Galerie ---------- */
  $('#mur').innerHTML = IMG.photos.map((p) => `<figure><img src="${p.src}" alt="${esc(p.alt)}" loading="lazy">${p.legende ? `<figcaption>${esc(p.legende)}</figcaption>` : ''}</figure>`).join('');

  /* ---------- Réservation ---------- */
  const TABLES = [
    { id: 't4', label: 'Table 4', pers: 4 },
    { id: 't6', label: 'Table 6', pers: 6 },
    { id: 'c10', label: 'Carré 10', pers: 10 },
  ];
  const HEURES = ['19 h 30', '21 h', '22 h 30', '23 h 30'];
  const PAR_PERS = 15;
  const radio = (name, v, html, on) => `<label><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span>${html}</span></label>`;
  $('#choix-soiree').innerHTML = PROG.map((s, i) => radio('soiree', s.id, `${esc(s.jourCourt)}<small>${esc(s.theme)}</small>`, i === 0)).join('');
  $('#choix-table').innerHTML = TABLES.map((t, i) => radio('table', t.id, `${t.label}<small>${t.pers} personnes</small>`, i === 0)).join('');
  $('#choix-heure').innerHTML = HEURES.map((h, i) => radio('heure', h, h, i === 1)).join('');
  const form = $('#resa');
  const majMontant = () => {
    const t = TABLES.find((x) => x.id === form.table.value);
    $('#montant-empreinte').textContent = `${t.pers * PAR_PERS} €`;
  };
  form.addEventListener('change', majMontant); majMontant();

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-soiree]');
    if (!a) return;
    const r = form.querySelector(`input[name="soiree"][value="${a.dataset.soiree}"]`);
    if (r) r.checked = true;
  });

  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = () => Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * 32)]).join('');
  const qr = (text) => {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR code du billet"><path d="${d}"/></svg>`;
  };
  const billet = $('#billet');
  const montrerBillet = (b) => {
    const s = PROG.find((x) => x.id === b.soiree) || PROG[0];
    const t = TABLES.find((x) => x.id === b.table);
    billet.innerHTML = `
      ${qr(`HBX1|${b.code}|${b.soiree}|${t.pers}|${encodeURIComponent(b.nom)}`)}
      <div>
        <p class="nom">${esc(b.nom)}</p>
        <p>${esc(s.jourCourt)}, ${esc(s.theme)}</p>
        <p>${t.label}, arrivée ${b.heure}</p>
        <p class="code">${b.code.slice(0, 3)} ${b.code.slice(3)}</p>
      </div>
      <div class="actions">
        <span>Billet gardé dans ce téléphone, copie envoyée sur WhatsApp.</span>
        <button type="button" id="autre">Réserver une autre table</button>
      </div>`;
    billet.hidden = false; form.hidden = true;
    $('#autre').addEventListener('click', () => { billet.hidden = true; form.hidden = false; localStorage.removeItem('hitbox-billet'); });
    if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.from(billet, { y: 30, opacity: 0, rotation: -2, duration: .6, ease: 'back.out(1.6)' });
    }
    billet.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('#resa-erreur');
    if (!form.nom.value.trim() || !form.tel.value.trim()) {
      err.textContent = 'Indiquez votre nom et votre numéro WhatsApp pour recevoir le billet.';
      err.hidden = false; (form.nom.value.trim() ? form.tel : form.nom).focus(); return;
    }
    err.hidden = true;
    const b = { code: code(), soiree: form.soiree.value, table: form.table.value, heure: form.heure.value, nom: form.nom.value.trim() };
    localStorage.setItem('hitbox-billet', JSON.stringify(b));
    montrerBillet(b);
  });
  try { const b = JSON.parse(localStorage.getItem('hitbox-billet')); if (b) montrerBillet(b); } catch {}

  /* ---------- WhatsApp flottant : seulement une fois sorti de l'ouverture ---------- */
  const wa = $('.whatsapp'); wa.classList.add('cache');
  new IntersectionObserver(([e]) => wa.classList.toggle('cache', e.isIntersecting), { threshold: .15 }).observe($('.porte'));

  /* ---------- Demandes ---------- */
  document.querySelectorAll('.demande').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const vide = [...f.querySelectorAll('[required]')].find((i) => !i.value.trim());
    if (vide) { vide.focus(); return; }
    f.querySelector('.ok').hidden = false; f.querySelector('button').disabled = true;
  }));

  /* ---------- Mouvement ---------- */
  if (!window.gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) { document.documentElement.classList.add('no-pin'); return; }
  gsap.registerPlugin(ScrollTrigger);
  const mm = gsap.matchMedia();

  // ouverture : le mot monte le long du montant, une seule fois
  gsap.from('.montant img', { yPercent: 0, xPercent: -60, opacity: 0, duration: 1.1, ease: 'power3.out' });
  gsap.from('.pas-pareil', { y: 24, opacity: 0, duration: .8, delay: .25, ease: 'power3.out' });

  // affiches : la bande défile en largeur pendant qu'on descend
  mm.add('(min-width: 761px)', () => {
    const dist = () => bande.scrollWidth - innerWidth;
    gsap.to(bande, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: '#affiches', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .6, invalidateOnRefresh: true },
    });
  });
  mm.add('(max-width: 760px)', () => { document.documentElement.classList.add('no-pin'); return () => document.documentElement.classList.remove('no-pin'); });

  // l'affiche du samedi se redresse en arrivant
  gsap.from('.affiche img', { rotation: -6, scale: .9, scrollTrigger: { trigger: '.ce-soir', start: 'top 85%', end: 'center center', scrub: .5 } });
})();
