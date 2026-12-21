(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Données de démonstration ---------- */
  const SOIREES = [
    { id: 's1', d: 26, m: 'déc', j: 'Samedi', name: 'Boxing Night', dj: 'DJ Kalix', style: 'Shatta · Dancehall' },
    { id: 's2', d: 31, m: 'déc', j: 'Jeudi', name: 'Nouvel An au Hitbox', dj: 'DJ Méta & invités', style: 'Kompa · Zouk · Afro' },
    { id: 's3', d: 2, m: 'janv', j: 'Samedi', name: 'Retro Gaming Night', dj: 'DJ Pixel', style: 'Années 90-2000' },
  ];
  const FORMULES = [
    { id: 't4', label: 'Table 4 personnes', pers: 4 },
    { id: 't6', label: 'Table 6 personnes', pers: 6 },
    { id: 'c10', label: 'Carré 10 personnes', pers: 10 },
  ];
  const HEURES = ['22 h 30', '23 h', '23 h 30', '0 h'];
  const EMPREINTE = 15; // € par personne en cas de no-show
  const CUTOFF = '22 h 00';
  const LIMITE = '0 h 30';
  const byId = (id) => SOIREES.find((s) => s.id === id);
  const fm = (id) => FORMULES.find((f) => f.id === id);

  /* Signature de démonstration (la vraie version : signature Ed25519, clé publique sur les téléphones). */
  const SECRET = 'hitbox-demo-2026';
  const h32 = (str, seed = 0) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  };
  const sig = (body) => h32(SECRET + '|' + body).slice(0, 10);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const check2 = (four) => { const x = parseInt(h32(SECRET + four).slice(0, 4), 16); return ALPHA[x % 32] + ALPHA[(x >> 5) % 32]; };
  const newCode = (rnd = Math.random) => { let s = ''; for (let i = 0; i < 4; i++) s += ALPHA[Math.floor(rnd() * 32)]; return s + check2(s); };
  const validCode = (c) => c.length === 6 && check2(c.slice(0, 4)) === c.slice(4);
  const payload = (r) => { const body = ['HBX1', r.id, r.eid, r.pers, r.f, encodeURIComponent(r.name)].join('|'); return body + '|' + sig(body); };

  /* ---------- Stockage local ---------- */
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let RESAS = load('hbx-resas', []);
  let ST = load('hbx-staff', null);

  /* ---------- Navigation ---------- */
  const views = { soirees: $('#view-soirees'), resas: $('#view-resas'), staff: $('#view-staff') };
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => go(b.dataset.v)));
  const go = (v) => {
    Object.entries(views).forEach(([k, el]) => el.classList.toggle('is-on', k === v));
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('is-on', b.dataset.v === v));
    if (v !== 'staff') stopCam();
    if (v === 'resas') renderResas();
    window.scrollTo(0, 0);
  };

  /* ---------- Soirées ---------- */
  const renderSoirees = () => {
    $('#soirees').innerHTML = SOIREES.map((s) => `
      <div class="card soiree">
        <div class="date"><b>${s.d}</b><span>${s.m}</span></div>
        <div><h2>${esc(s.name)}</h2><p>${s.j} · ${esc(s.dj)}</p><p>${esc(s.style)}</p>
        <button class="btn" data-book="${s.id}">Réserver une table</button></div>
      </div>`).join('') + `<p class="muted small">Ouverture 22 h. Réservations en ligne jusqu’à ${CUTOFF} le soir même.</p>`;
    document.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', () => book(b.dataset.book)));
  };

  /* ---------- Réservation ---------- */
  const sheet = $('#sheet'), sin = $('#sheet-in');
  const openSheet = (html) => { sin.innerHTML = html; sheet.classList.add('is-open'); sheet.setAttribute('aria-hidden', 'false'); sin.scrollTop = 0; };
  const closeSheet = () => { sheet.classList.remove('is-open'); sheet.setAttribute('aria-hidden', 'true'); };
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
  const head = (t) => `<div class="sheet-head"><h2>${t}</h2><button class="x" aria-label="Fermer" onclick="this.closest('.sheet').classList.remove('is-open')">×</button></div>`;

  const book = (eid) => {
    const s = byId(eid);
    const st = { f: 't4', h: '23 h' };
    openSheet(`${head(esc(s.name))}
      <p class="muted">${s.j} ${s.d} ${s.m} · ${esc(s.dj)}</p>
      <span class="lab">Formule</span>
      <div class="opts">${FORMULES.map((f) => `<div class="opt${f.id === st.f ? ' is-on' : ''}" data-f="${f.id}"><span>${f.label}</span><small>empreinte ${f.pers * EMPREINTE} €</small></div>`).join('')}</div>
      <span class="lab">Arrivée prévue</span>
      <div class="chips">${HEURES.map((h) => `<button class="chip${h === st.h ? ' is-on' : ''}" data-h="${h}">${h}</button>`).join('')}</div>
      <label class="lab" for="b-name">Nom</label><input id="b-name" placeholder="Prénom Nom" autocomplete="name">
      <label class="lab" for="b-tel">Téléphone (WhatsApp)</label><input id="b-tel" inputmode="tel" placeholder="0694 00 00 00" autocomplete="tel">
      <button id="b-next" class="btn btn-block">Continuer</button>`);
    sin.querySelectorAll('[data-f]').forEach((o) => o.addEventListener('click', () => { st.f = o.dataset.f; sin.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('is-on', x === o)); }));
    sin.querySelectorAll('[data-h]').forEach((o) => o.addEventListener('click', () => { st.h = o.dataset.h; sin.querySelectorAll('[data-h]').forEach((x) => x.classList.toggle('is-on', x === o)); }));
    $('#b-next').addEventListener('click', () => {
      const name = $('#b-name').value.trim() || 'Invité démo';
      empreinte({ eid, f: st.f, h: st.h, name, tel: $('#b-tel').value.trim() });
    });
  };

  const empreinte = (r) => {
    const f = fm(r.f), amount = f.pers * EMPREINTE;
    openSheet(`${head('Empreinte bancaire')}
      <p>Rien n’est débité aujourd’hui. Votre carte garantit la table.</p>
      <div class="note">Si vous n’êtes pas arrivés à ${LIMITE} sans avoir annulé, <b>${amount} €</b> sont débités (${EMPREINTE} € par personne). Annulation gratuite jusqu’à 18 h le jour de la soirée.</div>
      <span class="lab">Carte bancaire</span>
      <input value="4242 4242 4242 4242" inputmode="numeric" aria-label="Numéro de carte">
      <div class="cardfield" style="margin-top:8px"><input value="Titulaire démo" aria-label="Titulaire"><input value="12/29" aria-label="Expiration"><input value="123" aria-label="Cryptogramme"></div>
      <p class="muted small">Démo : rien n’est envoyé. En vrai, la carte est saisie chez Stripe et validée par 3D Secure ; le Hitbox ne voit jamais le numéro.</p>
      <button id="b-ok" class="btn btn-block">Valider ma réservation</button>`);
    $('#b-ok').addEventListener('click', () => {
      const res = { ...r, id: newCode(), pers: f.pers, at: Date.now() };
      RESAS.unshift(res); save('hbx-resas', RESAS);
      showTicket(res, true);
    });
  };

  /* ---------- Billet ---------- */
  const qrSVG = (text) => {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2; let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img" aria-label="QR du billet"><path d="${d}" fill="#000"/></svg>`;
  };
  const pretty = (c) => c.slice(0, 3) + ' ' + c.slice(3);
  const showTicket = (r, fresh = false) => {
    const s = byId(r.eid), f = fm(r.f);
    openSheet(`${head(fresh ? 'Table réservée' : 'Votre billet')}
      <div class="ticket">
        <div class="who">${esc(r.name)}</div>
        <div class="meta">${esc(s.name)} · ${s.j} ${s.d} ${s.m}</div>
        ${qrSVG(payload(r))}
        <div class="code">${pretty(r.id)}</div>
        <div class="meta">${f.label} · arrivée ${r.h}</div>
      </div>
      <p class="muted small">À présenter à l’entrée. Le billet est enregistré dans ce téléphone et fonctionne sans réseau. Confirmation aussi envoyée par WhatsApp.</p>
      <button class="btn ghost btn-block" id="t-cancel">Annuler la réservation</button>`);
    $('#t-cancel').addEventListener('click', () => { RESAS = RESAS.filter((x) => x.id !== r.id); save('hbx-resas', RESAS); closeSheet(); renderResas(); });
  };
  const renderResas = () => {
    $('#resas').innerHTML = RESAS.length ? RESAS.map((r) => { const s = byId(r.eid); return `
      <div class="card soiree"><div class="date"><b>${s.d}</b><span>${s.m}</span></div>
      <div><h2>${esc(s.name)}</h2><p>${fm(r.f).label} · ${r.h}</p><p>${esc(r.name)} · ${pretty(r.id)}</p>
      <button class="btn" data-t="${r.id}">Afficher le billet</button></div></div>`; }).join('')
      : '<p class="empty">Aucune réservation.<br>Réservez une table depuis l’onglet Soirées.</p>';
    document.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => showTicket(RESAS.find((r) => r.id === b.dataset.t))));
  };

  /* ---------- Sécurité : liste téléchargée, scan hors réseau ---------- */
  const PRENOMS = ['Kévin', 'Laetitia', 'Jordan', 'Mélissa', 'Steeve', 'Christelle', 'Dylan', 'Sabrina', 'Ludovic', 'Nadia', 'Wesley', 'Cindy', 'Fabrice', 'Océane', 'Johan', 'Sarah', 'Rudy', 'Marina', 'Yannick', 'Inès', 'Loïc', 'Kelly', 'Thierry', 'Amandine'];
  const NOMS = ['B.', 'C.', 'D.', 'F.', 'G.', 'H.', 'J.', 'L.', 'M.', 'N.', 'P.', 'R.', 'S.', 'T.', 'V.'];
  const prng = (seed) => { let a = parseInt(h32(seed).slice(0, 8), 16); return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const fakeList = (eid) => {
    const rnd = prng('list' + eid), n = 38 + Math.floor(rnd() * 10), out = [];
    for (let i = 0; i < n; i++) {
      const f = FORMULES[rnd() < .6 ? 0 : rnd() < .8 ? 1 : 2];
      out.push({ id: newCode(rnd), eid, f: f.id, pers: f.pers, h: HEURES[Math.floor(rnd() * 4)], name: PRENOMS[Math.floor(rnd() * PRENOMS.length)] + ' ' + NOMS[Math.floor(rnd() * NOMS.length)] });
    }
    return out;
  };

  const net = $('#net');
  const paintNet = () => { const on = navigator.onLine; net.className = 'net ' + (on ? 'on' : 'off'); net.textContent = on ? 'En ligne' : 'Hors réseau'; if (on) flush(); paintSync(); };
  window.addEventListener('online', paintNet); window.addEventListener('offline', paintNet);

  $('#staff-soiree').innerHTML = SOIREES.map((s) => `<option value="${s.id}">${s.j} ${s.d} ${s.m} · ${esc(s.name)}</option>`).join('');
  $('#pin-form').addEventListener('submit', (e) => { e.preventDefault(); if ($('#pin').value === '0000') { $('#staff-lock').hidden = true; $('#staff-main').hidden = false; if (ST) { $('#staff-soiree').value = ST.eid; showLive(); } } else { $('#pin').value = ''; $('#pin').placeholder = 'Code faux'; } });

  $('#dl').addEventListener('click', () => {
    const eid = $('#staff-soiree').value;
    const list = fakeList(eid).concat(RESAS.filter((r) => r.eid === eid).map(({ id, eid, f, pers, h, name }) => ({ id, eid, f, pers, h, name })));
    ST = { eid, list, dlAt: Date.now(), seen: {}, queue: [], extra: [] };
    save('hbx-staff', ST); showLive();
  });
  const hm = (t) => { const d = new Date(t); return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`; };
  const showLive = () => {
    $('#staff-live').hidden = false;
    $('#dl-info').innerHTML = `<b>${ST.list.length} réservations</b> en mémoire depuis ${hm(ST.dlAt)}. Réservations closes à ${CUTOFF} : la liste est complète, le scan marche même en mode avion.`;
    paintStats(); paintNet(); $('#noshow').innerHTML = '';
  };
  const paintStats = () => {
    const all = ST.list.concat(ST.extra);
    const att = all.reduce((a, r) => a + r.pers, 0);
    const inn = all.filter((r) => ST.seen[r.id]).reduce((a, r) => a + r.pers, 0);
    $('#st-att').textContent = att; $('#st-in').textContent = inn; $('#st-left').textContent = att - inn;
  };
  const paintSync = () => { if (!ST) return; $('#sync').textContent = ST.queue.length ? `${ST.queue.length} entrée(s) en attente d’envoi au serveur, envoi automatique au retour du réseau.` : 'Toutes les entrées sont synchronisées.'; };
  const flush = () => { if (!ST || !ST.queue.length || !navigator.onLine) return; setTimeout(() => { ST.queue = []; save('hbx-staff', ST); paintSync(); }, 900); };

  /* Verdict */
  const verdict = $('#verdict');
  const show = (kind, title, lines) => {
    verdict.className = 'verdict ' + kind;
    verdict.innerHTML = `<h3>${title}</h3>${lines}<button class="btn" id="v-next">Suivant</button>`;
    verdict.hidden = false;
    $('#v-next').addEventListener('click', () => { verdict.hidden = true; });
    if (navigator.vibrate) navigator.vibrate(kind === 'ok' ? 40 : [80, 60, 80]);
  };
  const admit = (r, note = '') => {
    if (ST.seen[r.id]) return show('warn', 'Déjà entré', `<p class="who">${esc(r.name)}</p><p>Billet scanné à ${hm(ST.seen[r.id])}.</p><p>Ne pas laisser entrer une 2e fois.</p>`);
    ST.seen[r.id] = Date.now(); ST.queue.push(r.id); save('hbx-staff', ST); paintStats(); paintSync(); flush();
    show('ok', 'Bienvenue', `<p class="who">${esc(r.name)}</p><p>${fm(r.f).label} · arrivée prévue ${r.h}</p>${note}`);
  };
  const judge = (raw) => {
    if (!ST) return;
    const txt = raw.trim();
    let r = null;
    if (txt.startsWith('HBX1|')) {
      const p = txt.split('|');
      const body = p.slice(0, 6).join('|');
      if (p.length !== 7 || sig(body) !== p[6]) return show('bad', 'Refusé', '<p>Ce QR n’a pas été émis par le Hitbox (billet falsifié ou modifié).</p>');
      const [, id, eid, pers, f, name] = p;
      if (eid !== ST.eid) { const s = byId(eid); return show('warn', 'Pas ce soir', `<p class="who">${esc(decodeURIComponent(name))}</p><p>Billet pour ${esc(s ? `${s.name}, ${s.j.toLowerCase()} ${s.d} ${s.m}` : 'une autre soirée')}.</p>`); }
      r = ST.list.find((x) => x.id === id) || ST.extra.find((x) => x.id === id);
      if (!r) { r = { id, eid, f, pers: Number(pers), h: '—', name: decodeURIComponent(name) }; ST.extra.push(r); return admit(r, '<p>Billet authentique, ajouté à la liste.</p>'); }
      return admit(r);
    }
    const c = txt.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (validCode(c)) {
      r = ST.list.find((x) => x.id === c) || ST.extra.find((x) => x.id === c);
      return r ? admit(r) : show('bad', 'Inconnu', '<p>Code valide mais absent de la liste de ce soir.</p>');
    }
    const q = txt.toLowerCase();
    if (q.length >= 3) {
      const hits = ST.list.concat(ST.extra).filter((x) => x.name.toLowerCase().includes(q)).slice(0, 6);
      $('#found').innerHTML = hits.length ? `<div class="card">${hits.map((x) => `<div class="list-item"><span>${esc(x.name)} · ${fm(x.f).label}<br><small class="muted">${pretty(x.id)} · ${x.h}${ST.seen[x.id] ? ' · entré ' + hm(ST.seen[x.id]) : ''}</small></span><button class="btn" data-adm="${x.id}">Entrée</button></div>`).join('')}</div>` : '<p class="muted small">Personne à ce nom.</p>';
      document.querySelectorAll('[data-adm]').forEach((b) => b.addEventListener('click', () => { $('#found').innerHTML = ''; admit(ST.list.concat(ST.extra).find((x) => x.id === b.dataset.adm)); }));
      return;
    }
    show('bad', 'Refusé', '<p>Code invalide. Vérifier les 6 caractères sous le QR.</p>');
  };
  $('#manual').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#manual-in').value; if (v.trim()) judge(v); $('#manual-in').value = ''; $('#manual-in').blur(); });

  /* Simulation pour une démo avec un seul téléphone */
  let simN = 0;
  $('#sim-btn').addEventListener('click', () => {
    const k = simN++ % 4;
    const mine = RESAS.find((r) => r.eid === ST.eid && !ST.seen[r.id]);
    if (k === 0 && mine) return judge(payload(mine));
    if (k === 2) { const seenId = Object.keys(ST.seen)[0]; const r = seenId && ST.list.concat(ST.extra).find((x) => x.id === seenId); if (r) return judge(payload(r)); }
    if (k === 3) { const r = ST.list[0]; return judge(payload({ ...r, name: 'Faux billet' }).replace(/\|[^|]+$/, '|0000000000')); }
    const free = ST.list.filter((x) => !ST.seen[x.id]);
    if (free.length) judge(payload(free[Math.floor(Math.random() * free.length)]));
  });

  /* Caméra */
  const video = $('#cam'); let stream = null, scanning = false, canvas, ctx, last = 0;
  $('#cam-btn').addEventListener('click', () => (scanning ? stopCam() : startCam()));
  const startCam = async () => {
    const hint = $('#cam-hint');
    if (!navigator.mediaDevices?.getUserMedia) { hint.textContent = 'Caméra indisponible : saisir le code ou le nom.'; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = stream; await video.play();
      hint.textContent = 'Visez le QR du billet'; $('#cam-btn').textContent = 'Arrêter';
      canvas = canvas || document.createElement('canvas'); ctx = ctx || canvas.getContext('2d', { willReadFrequently: true });
      scanning = true; loop();
    } catch { hint.textContent = 'Autorisez la caméra, ou saisissez le code.'; }
  };
  function stopCam() { scanning = false; if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } const b = $('#cam-btn'); if (b) b.textContent = 'Scanner'; const h = $('#cam-hint'); if (h) h.textContent = 'Caméra arrêtée'; }
  const loop = (ts = 0) => {
    if (!scanning) return;
    if (ts - last > 120 && video.readyState >= 2 && window.jsQR && verdict.hidden) {
      last = ts;
      const w = 480, h = Math.round(w * video.videoHeight / video.videoWidth) || 480;
      canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
      const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (hit && hit.data) judge(hit.data);
    }
    requestAnimationFrame(loop);
  };

  /* Clôture : no-shows et empreintes */
  $('#close-night').addEventListener('click', () => {
    const ns = ST.list.filter((r) => !ST.seen[r.id]);
    const total = ns.reduce((a, r) => a + r.pers * EMPREINTE, 0);
    $('#noshow').innerHTML = `<div class="card"><h2>${ns.length} table(s) non venue(s)</h2>
      <p class="muted">Sans scan à ${LIMITE}, sans annulation : ${total} € d’empreintes à débiter.</p>
      ${ns.slice(0, 6).map((r) => `<div class="list-item"><span>${esc(r.name)} · ${fm(r.f).label}</span><b>${r.pers * EMPREINTE} €</b></div>`).join('')}
      ${ns.length > 6 ? `<p class="muted small">et ${ns.length - 6} autre(s)…</p>` : ''}
      <button class="btn btn-block" id="charge">Débiter les empreintes (démo)</button></div>`;
    $('#charge').addEventListener('click', (e) => { e.target.disabled = true; e.target.textContent = `${ns.length} débits envoyés, reçu WhatsApp aux clients`; });
  });

  renderSoirees(); renderResas();
  if (location.hash === '#staff') go('staff');
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
