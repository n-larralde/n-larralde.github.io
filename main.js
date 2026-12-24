window.T = window.T || (f => f);
{
  // ---------- Sons de menu (synthétisés, aucun fichier) ----------
  const sndBtn = document.getElementById('snd');
  let soundOn = true;
  try { soundOn = localStorage.getItem('sfx') !== 'off'; } catch (e) {}
  let ctx = null;

  const setSndUI = () => {
    sndBtn.setAttribute('aria-pressed', String(soundOn));
    sndBtn.setAttribute('aria-label', soundOn ? T('Couper le son', 'Mute sound') : T('Activer le son', 'Turn sound on'));
  };
  setSndUI();

  const audio = () => {
    if (!soundOn) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  // une note : fréquence de départ, d'arrivée, durée, forme, volume, décalage
  const tone = (a, f1, f2, dur, type, vol, delay) => {
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  };

  const sfx = {
    move:   a => tone(a, 880, 990, 0.05, 'square', 0.035),
    select: a => { tone(a, 660, 660, 0.07, 'square', 0.05); tone(a, 990, 1320, 0.12, 'square', 0.05, 0.07); },
    back:   a => { tone(a, 700, 420, 0.1, 'triangle', 0.08); },
    toggle: a => tone(a, 520, 780, 0.08, 'triangle', 0.08)
  };
  const play = name => { const a = audio(); if (a && sfx[name]) sfx[name](a); };

  sndBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    try { localStorage.setItem('sfx', soundOn ? 'on' : 'off'); } catch (e) {}
    setSndUI();
    play('toggle');
  });

  // Survol à la souris ou focus au clavier : petit bip de déplacement
  let last = null;
  const hoverTargets = '.tile:not(.static), [data-sfx="move"], .more a';
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest(hoverTargets);
    if (el && el !== last) { last = el; play('move'); }
  });
  document.addEventListener('pointerout', e => {
    if (last && !last.contains(e.relatedTarget)) last = null;
  });
  document.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible') && e.target.closest(hoverTargets)) play('move');
  });

  // ---------- Vignettes vidéo (assets/img/yt-<id>.jpg, hébergées ici : rien n'est demandé à YouTube avant un clic) ----------
  const ytThumb = id => 'assets/img/yt-' + id + '.jpg';
  for (const tile of document.querySelectorAll('.tile[data-yt]')) {
    const img = new Image();
    img.className = 'yt-thumb';
    img.alt = '';
    img.onload = () => img.classList.add('ok');
    img.src = ytThumb(tile.dataset.yt);
    tile.querySelector('.art').append(img);
  }

  // ---------- Fiche projet ----------
  const dlg = document.getElementById('fiche');
  const body = document.getElementById('fiche-body');
  let opener = null;

  const setupVideo = box => {
    const id = box.dataset.yt;
    const label = box.dataset.label || T('Vidéo', 'Video');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', T('Lire la vidéo : ', 'Play video: ') + label);
    btn.style.backgroundImage = 'url(' + ytThumb(id) + ')';
    const cap = document.createElement('span');
    cap.textContent = label;
    btn.append(cap);
    btn.addEventListener('click', () => {
      play('select');
      document.dispatchEvent(new CustomEvent('game:video'));
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = label;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      box.replaceChildren(f);
    });
    box.append(btn);
    const more = box.parentElement.querySelector('.more') || (() => {
      const p = document.createElement('p'); p.className = 'more'; box.parentElement.append(p); return p;
    })();
    const a = document.createElement('a');
    a.href = 'https://www.youtube.com/watch?v=' + id;
    a.target = '_blank'; a.rel = 'noopener';
    a.textContent = T('Vidéo sur YouTube', 'Video on YouTube');
    more.append(a);
  };

  const open = (id, from) => {
    const src = document.getElementById(id);
    if (!src) return;
    opener = from;
    const art = src.cloneNode(true);
    art.removeAttribute('id');
    const h = art.querySelector('h3');
    if (h) h.id = 'fiche-title';
    body.replaceChildren(art);
    art.querySelectorAll('.yt').forEach(setupVideo);
    if (from) from.classList.add('sel');
    play('select');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    body.scrollTop = 0;
    history.replaceState(null, '', '#' + id);
    document.dispatchEvent(new CustomEvent('game:card', { detail: id }));
  };

  const close = () => {
    if (!dlg.open) return;
    play('back');
    dlg.close();
  };
  dlg.addEventListener('close', () => {
    body.replaceChildren();
    if (opener) { opener.classList.remove('sel'); opener.focus({ preventScroll: true }); }
    history.replaceState(null, '', location.pathname + location.search);
  });
  dlg.addEventListener('cancel', () => play('back'));
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('[data-close]')) close();
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-open]');
    if (b) open(b.dataset.open, b);
  });

  // Lien direct vers une fiche (#p-smurfs, etc.)
  const fromHash = () => {
    const id = location.hash.slice(1);
    if (id.startsWith('p-')) open(id, document.querySelector('[data-open="' + CSS.escape(id) + '"]'));
  };
  fromHash();

  // ---------- Flèches du clavier entre les vignettes ----------
  document.addEventListener('keydown', e => {
    if (dlg.open || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const grid = e.target.closest && e.target.closest('.tiles');
    if (!grid) return;
    const items = [...grid.querySelectorAll('.tile')];
    const i = items.indexOf(e.target);
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    const next = items[i + step];
    if (next) { e.preventDefault(); next.focus(); }
  });

  // ---------- Écran de chargement, entrée du titre et apparitions ----------
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const heroTiles = [...document.querySelectorAll('.tiles.pro .tile')];
  if (!calm) heroTiles.forEach(t => t.classList.add('pop'));

  const start = () => {
    if (calm) return;
    document.querySelector('.hero h1').classList.add('enter');
    heroTiles.forEach((t, i) => { t.style.setProperty('--d', (0.25 + i * 0.12) + 's'); t.classList.add('in'); });
  };
  // après l'écran de chargement (boot.js), s'il est affiché
  if (window.__booting) document.addEventListener('boot:done', start, { once: true }); else start();

  // Titres de section tapés comme dans un jeu
  const typeTitle = h => {
    if (h.dataset.typed) return;
    h.dataset.typed = '1';
    const txt = h.dataset.full;
    const tw = h.querySelector('.tw');
    const caret = h.querySelector('.caret');
    let i = 0;
    const tick = () => {
      tw.textContent = txt.slice(0, ++i);
      if (i < txt.length) setTimeout(tick, 38);
      else setTimeout(() => caret.classList.add('gone'), 900);
    };
    tick();
  };

  if (!calm && 'IntersectionObserver' in window) {
    for (const h of document.querySelectorAll('.sec')) {
      h.dataset.full = h.textContent.trim();
      h.setAttribute('aria-label', h.dataset.full);
      h.innerHTML = '<span class="tw" aria-hidden="true"></span><span class="caret" aria-hidden="true"></span>';
    }
    const items = document.querySelectorAll('main .tile, .contact-tiles .tile, .ach-panel');
    items.forEach(el => el.classList.add('pop'));

    const io = new IntersectionObserver(entries => {
      let k = 0;
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const el = en.target;
        if (el.closest('.covered')) continue; // le serpent s'en chargera
        io.unobserve(el);
        if (el.classList.contains('sec')) { typeTitle(el); continue; }
        el.style.setProperty('--d', Math.min(k++ * 0.08, 0.5) + 's');
        el.classList.add('in');
      }
    }, { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('.sec').forEach(h => io.observe(h));
    // révélation par le serpent (reveal.js) : chaque élément apparaît quand sa case s'ouvre
    document.addEventListener('zone:show', e => {
      const el = e.detail;
      io.unobserve(el);
      if (el.classList.contains('sec')) typeTitle(el);
      else if (el.matches('h1')) el.classList.add('enter');
      else el.classList.add('in');
    });
    items.forEach(el => io.observe(el));
  }

  // ================= v3 : jeu =================
  // ---------- Mode interactif (par défaut) ou classique ----------
  const modeBtn = document.getElementById('mode');
  const isClassic = () => document.documentElement.classList.contains('classic');
  const setModeUI = () => {
    const c = isClassic();
    modeBtn.setAttribute('aria-pressed', String(c));
    modeBtn.querySelector('.mode-t').textContent = c ? T('Classique', 'Classic') : T('Interactif', 'Interactive');
    modeBtn.title = c ? T('Passer en mode interactif', 'Switch to interactive mode') : T('Passer en mode classique', 'Switch to classic mode');
    modeBtn.setAttribute('aria-label', c ? T('Mode classique activé. Passer en mode interactif', 'Classic mode on. Switch to interactive mode') : T('Mode interactif activé. Passer en mode classique', 'Interactive mode on. Switch to classic mode'));
  };
  setModeUI();
  modeBtn.addEventListener('click', () => {
    const c = !isClassic();
    document.documentElement.classList.toggle('classic', c);
    try { localStorage.setItem('mode', c ? 'classic' : 'interactive'); } catch (e) {}
    setModeUI();
    play('toggle');
    document.dispatchEvent(new CustomEvent('mode:change', { detail: c ? 'classic' : 'interactive' }));
    if (c) { const fin2 = document.getElementById('fin'); if (fin2.open) fin2.close(); }
  });

  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  sfx.fanfare = a => [523, 659, 784, 1047].forEach((f, i) => tone(a, f, f * 1.01, i === 3 ? 0.32 : 0.1, 'square', 0.045, i * 0.09));
  sfx.whoosh = a => { tone(a, 180, 1400, 0.22, 'sawtooth', 0.025); tone(a, 1400, 300, 0.22, 'triangle', 0.03, 0.24); };
  sfx.tick = a => tone(a, 1320, 1500, 0.04, 'square', 0.03);
  sfx.shot = a => tone(a, 900, 120, 0.09, 'square', 0.05);
  sfx.hit = a => { tone(a, 300, 80, 0.15, 'sawtooth', 0.06); tone(a, 1200, 1800, 0.06, 'square', 0.03, 0.05); };
  sfx.escape = a => tone(a, 400, 900, 0.25, 'triangle', 0.06);
  window.__sfx = play;

  // ---------- Notifications (toasts) ----------
  const toasts = document.getElementById('toasts');
  const toast = (kicker, title, text, medal) => {
    const host = dlg.open ? dlg : document.body;
    if (toasts.parentElement !== host) host.append(toasts);
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = '<span class="medal" aria-hidden="true"></span><div><small></small><b></b><span></span></div>';
    t.querySelector('.medal').textContent = medal || '★';
    t.querySelector('small').textContent = kicker;
    t.querySelector('b').textContent = title;
    t.querySelector('span:last-child').textContent = text || '';
    toasts.append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 3600);
  };
  dlg.addEventListener('close', () => { if (toasts.parentElement === dlg) document.body.append(toasts); });

  // ---------- Succès ----------
  const ACH = [
    { id: 'first', m: '1', t: T('Premier pas', 'First step'), d: T('Ouvrir une première fiche projet', 'Open a first project sheet') },
    { id: 'explo', m: '3', t: T('Explorateur', 'Explorer'), d: T('Consulter 3 projets', 'View 3 projects') },
    { id: 'pro', m: 'P', t: T('Dossier complet', 'Full record'), d: T('Voir les 4 projets professionnels', 'See the 4 professional projects') },
    { id: 'cine', m: '▶', t: T('Cinéphile', 'Movie buff'), d: T('Lancer une vidéo', 'Play a video') },
    { id: 'end', m: '✉', t: T("Jusqu'au bout", 'All the way'), d: T('Atteindre la section Contact', 'Reach the Contact section') },
    { id: 'hunt', m: '✦', t: T('Chasseur de bugs', 'Bug hunter'), d: T('Finir une partie du jeu bonus', 'Finish a game of the bonus game') },
    { id: 'perfect', m: '★', t: T('Sans-faute', 'Flawless'), d: T('Écraser tous les bugs du jeu bonus en une partie', 'Squash every bug of the bonus game in one game') }
  ];
  let got = store.get('ach', []);
  const achList = document.getElementById('ach-list');
  const renderAch = () => {
    achList.replaceChildren(...ACH.map(a => {
      const li = document.createElement('li');
      if (got.includes(a.id)) li.className = 'got';
      li.innerHTML = '<span class="medal" aria-hidden="true"></span><div><b></b><small></small></div>';
      li.querySelector('.medal').textContent = got.includes(a.id) ? a.m : '?';
      li.querySelector('b').textContent = a.t;
      li.querySelector('small').textContent = a.d;
      return li;
    }));
    document.getElementById('ach-n').textContent = got.length;
    document.getElementById('ach-max').textContent = ACH.length;
  };
  const unlock = id => {
    if (got.includes(id)) return;
    got.push(id); store.set('ach', got); renderAch();
    const a = ACH.find(x => x.id === id);
    play('fanfare');
    toast(T('Succès débloqué', 'Achievement unlocked'), a.t, a.d, a.m);
  };
  renderAch();

  // ---------- Pièces de cartouche ----------
  const PRO = ['p-smurfs', 'p-totalymage', 'p-billy', 'p-enigma'];
  const PIECES = [
    { id: 'k-pro', hint: T('Dans une fiche de projet professionnel', 'In a professional project sheet') },
    { id: 'k-ecole', hint: T("Dans une fiche de projet d'école ou de game jam", 'In a school or game jam project sheet') },
    { id: 'k-perso', hint: T('Dans une fiche de projet personnel', 'In a personal project sheet') },
    { id: 'k-quest', hint: T('Au bout du journal de quêtes', 'At the end of the quest log') },
    { id: 'k-inv', hint: T("Au fond de l'inventaire", 'At the bottom of the inventory') }
  ];
  // groupe de chaque fiche, d'après la grille qui contient sa vignette
  const groupOf = {};
  for (const btn of document.querySelectorAll('[data-open]')) {
    const grid = btn.closest('.tiles');
    if (!grid) continue;
    if (grid.classList.contains('pro')) { groupOf[btn.dataset.open] = 'k-pro'; continue; }
    const h = grid.previousElementSibling;
    if (h && h.dataset.xp === 's-ecole') groupOf[btn.dataset.open] = 'k-ecole';
    if (h && h.dataset.xp === 's-perso') groupOf[btn.dataset.open] = 'k-perso';
  }
  let seen = store.get('seen', []);      // fiches ouvertes (pour les succès)
  let pieces = store.get('pieces', []);  // pièces ramassées
  const xpBtn = document.getElementById('xp');
  const xpPct = document.getElementById('xp-pct');
  const xpSegs = [...document.querySelectorAll('#xp-pcs i')];
  const xpPanel = document.getElementById('xp-panel');
  const xpLeft = document.getElementById('xp-left');
  const replay = document.getElementById('replay');
  const pieceSVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#33ff66" stroke="#2a1600" stroke-width="1.4" d="M5 3h14v14l-2 2v2H7v-2l-2-2z"/><rect x="8" y="6" width="8" height="6" rx="1" fill="#33ff66" stroke="#2a1600" stroke-width="1"/><path d="M9 17v3M12 17v3M15 17v3" stroke="#2a1600" stroke-width="1.4"/></svg>';
  // ramassage automatique : une pièce qui entre à l'écran (moitié visible) est ramassée
  let autoReady = !window.__booting;
  const waiting = [];
  const seeIO = 'IntersectionObserver' in window ? new IntersectionObserver(en => {
    for (const e of en) {
      if (!e.isIntersecting) continue;
      seeIO.unobserve(e.target);
      const b = e.target;
      setTimeout(() => { if (b.isConnected) collect(b.dataset.piece, b); }, 250);
    }
  }, { threshold: 0.5 }) : null;
  const watchPiece = b => { if (seeIO) { if (autoReady) seeIO.observe(b); else waiting.push(b); } };
  if (!autoReady) document.addEventListener('boot:done', () => { autoReady = true; waiting.splice(0).forEach(watchPiece); }, { once: true });
  const makePiece = id => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'piece'; b.dataset.piece = id;
    b.setAttribute('aria-label', T('Ramasser la pièce de cartouche', 'Pick up the cartridge piece'));
    b.innerHTML = pieceSVG;
    return b;
  };
  const renderXp = bump => {
    xpSegs.forEach((i, k) => i.classList.toggle('on', k < pieces.length));
    xpPct.textContent = pieces.length + '/5';
    xpBtn.setAttribute('aria-label', T('Pièces de cartouche : ', 'Cartridge pieces: ') + pieces.length + T(' sur 5. Voir les indices', ' of 5. See the hints'));
    xpLeft.replaceChildren(...PIECES.map(p => {
      const li = document.createElement('li');
      li.textContent = p.hint;
      if (pieces.includes(p.id)) li.className = 'done';
      return li;
    }));
    replay.hidden = pieces.length < 5;
    if (bump) { xpBtn.classList.remove('bump'); void xpBtn.offsetWidth; xpBtn.classList.add('bump'); }
  };
  renderXp(false);

  // première visite : expliquer la jauge des pièces une fois
  const introPieces = () => {
    if (document.documentElement.classList.contains('classic') || pieces.length || store.get('xp-intro', false)) return;
    store.set('xp-intro', true);
    toast(T('Pièces cachées', 'Hidden pieces'), '0 / 5', T('5 pièces sont cachées dans le site. Trouvez-les pour débloquer un jeu bonus. La jauge en haut suit votre progression.', '5 pieces are hidden in the site. Find them to unlock a bonus game. The gauge at the top tracks your progress.'), '◆');
  };
  if (window.__booting) document.addEventListener('boot:done', () => setTimeout(introPieces, 1400), { once: true });
  else setTimeout(introPieces, 1800);

  // pièces cachées dans la page
  const lastQuest = document.querySelector('.quests .quest:last-child');
  if (lastQuest && !pieces.includes('k-quest')) { const b = makePiece('k-quest'); lastQuest.append(b); watchPiece(b); }
  const lastBag = document.querySelector('.bags .bag:last-child .slots');
  if (lastBag && !pieces.includes('k-inv')) {
    const li = document.createElement('li');
    li.className = 'slot secret';
    const b = makePiece('k-inv');
    li.append(b);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = '???';
    li.append(nm);
    lastBag.append(li);
    watchPiece(b);
  }

  // écran de fin et jeu bonus
  const fin = document.getElementById('fin');
  const finA = document.getElementById('fin-a');
  const finB = document.getElementById('fin-b');
  const showFin = pane => {
    finA.hidden = pane !== 'a'; finB.hidden = pane !== 'b';
    if (!fin.open) { if (typeof fin.showModal === 'function') fin.showModal(); else fin.setAttribute('open', ''); }
  };
  fin.addEventListener('click', e => { if (e.target === fin || e.target.closest('[data-close-fin]')) { play('back'); fin.close(); } });
  // le jeu bonus se branchera ici ; en attendant, on passe directement à l'écran de contact
  const startGame = () => {
    play('select');
    if (!window.BugHunt) { showFin('b'); return; }
    fin.close();
    window.BugHunt.open(() => showFin('b'));
  };
  document.addEventListener('game:hunt', e => { unlock('hunt'); if (e.detail && e.detail.perfect) setTimeout(() => unlock('perfect'), 900); });
  document.getElementById('fin-play').addEventListener('click', startGame);
  replay.addEventListener('click', () => { play('select'); showFin('a'); });

  const collect = (id, el) => {
    if (pieces.includes(id)) return;
    pieces.push(id); store.set('pieces', pieces);
    play('fanfare');
    // la pièce s'envole vers la jauge
    if (el && !calm) {
      const from = el.getBoundingClientRect();
      const to = xpBtn.querySelector('.xp-pcs').getBoundingClientRect();
      const fly = document.createElement('div');
      fly.className = 'fly'; fly.innerHTML = pieceSVG;
      (dlg.open ? dlg : document.body).append(fly);
      fly.style.left = from.left + 'px'; fly.style.top = from.top + 'px';
      const dx = to.left + to.width * (pieces.length - 0.5) / 5 - from.left - 15;
      const dy = to.top - from.top - 12;
      fly.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .3 }],
        { duration: 650, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => { fly.remove(); renderXp(true); };
    } else renderXp(true);
    if (el) {
      const box = el.closest('.piece-find');
      if (box) { box.classList.add('got'); box.querySelector('p').textContent = T('Pièce ramassée (', 'Piece collected (') + pieces.length + '/5).'; }
      const slot = el.closest('.slot.secret');
      if (slot) { slot.querySelector('.nm').textContent = T('Pièce ', 'Piece ') + pieces.length + '/5'; }
      el.remove();
    }
    toast(T('Pièce de cartouche', 'Cartridge piece'), pieces.length + ' / 5', pieces.length < 5 ? T('Les indices sont dans la jauge en haut.', 'The hints are in the gauge at the top.') : T('Cartouche complète !', 'Cartridge complete!'), '◆');
    if (pieces.length === 5) setTimeout(() => { if (dlg.open) dlg.close(); showFin('a'); }, 1200);
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('.piece');
    if (b) collect(b.dataset.piece, b);
  });

  xpBtn.addEventListener('click', () => {
    const openP = xpPanel.hidden;
    xpPanel.hidden = !openP;
    xpBtn.setAttribute('aria-expanded', String(openP));
    play(openP ? 'select' : 'back');
  });
  document.addEventListener('click', e => {
    if (!xpPanel.hidden && !e.target.closest('#xp, #xp-panel')) { xpPanel.hidden = true; xpBtn.setAttribute('aria-expanded', 'false'); }
  });

  // succès « Jusqu'au bout »
  const contactH = document.querySelector('[data-xp="s-contact"]');
  if (contactH && 'IntersectionObserver' in window) {
    const so = new IntersectionObserver(en => { if (en[0].isIntersecting) { so.disconnect(); unlock('end'); } }, { rootMargin: '0px 0px -25% 0px' });
    so.observe(contactH);
  }

  document.addEventListener('game:card', e => {
    const id = e.detail;
    if (!seen.includes(id)) { seen.push(id); store.set('seen', seen); }
    unlock('first');
    if (seen.length >= 3) unlock('explo');
    if (PRO.every(x => seen.includes(x))) unlock('pro');
    // une pièce au bas de la première fiche ouverte dans chaque groupe
    const g = groupOf[id];
    const art = body.firstElementChild;
    if (g && art && !pieces.includes(g)) {
      const box = document.createElement('div');
      box.className = 'piece-find';
      const b = makePiece(g);
      box.append(b);
      const p = document.createElement('p');
      p.textContent = T('Une pièce de cartouche !', 'A cartridge piece!');
      box.append(p);
      art.append(box);
      watchPiece(b);
    }
  });
  document.addEventListener('game:video', () => unlock('cine'));
  // fiche ouverte par un lien direct avant que ce bloc soit prêt
  if (dlg.open && location.hash.startsWith('#p-')) document.dispatchEvent(new CustomEvent('game:card', { detail: location.hash.slice(1) }));

  document.getElementById('ach-reset').addEventListener('click', () => {
    got = []; seen = []; pieces = [];
    store.set('ach', got); store.set('seen', seen); store.set('pieces', pieces);
    try { localStorage.removeItem('xp'); localStorage.removeItem('xp-intro'); localStorage.removeItem('revealed'); sessionStorage.removeItem('booted'); } catch (e) {}
    play('back');
    location.reload();
  });

  // ---------- Transition en balayage sur les liens internes ----------
  const wipe = document.getElementById('wipe');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || a.closest('dialog')) return;
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    const go = () => target.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (calm) { go(); return; }
    wipe.querySelector('span').textContent = a.textContent.replace('▶', '').trim().split(' ')[0];
    if (a.classList.contains('brand')) wipe.querySelector('span').textContent = 'Menu';
    if (a.classList.contains('quest-active')) wipe.querySelector('span').textContent = 'Contact';
    play('whoosh');
    wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go');
    setTimeout(go, 250);
  });
  wipe.addEventListener('animationend', () => wipe.classList.remove('go'));

  // ---------- Parallaxe ----------
  if (!calm) {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; document.documentElement.style.setProperty('--sy', Math.min(scrollY, 900)); });
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---------- Inclinaison des vignettes (souris seulement) ----------
  if (!calm) {
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const t = e.target.closest('.tile:not(.static)');
      if (!t) return;
      const r = t.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      t.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
      t.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
    });
    document.addEventListener('pointerout', e => {
      const t = e.target.closest && e.target.closest('.tile:not(.static)');
      if (t && !t.contains(e.relatedTarget)) { t.style.removeProperty('--rx'); t.style.removeProperty('--ry'); }
    });
  }

  // ---------- Manette ----------
  const visible = el => el.getClientRects().length > 0 && !el.closest('#fiches, [hidden]');
  const targets = () => {
    if (fin.open) return [...fin.querySelectorAll('a, button')].filter(visible);
    if (dlg.open) return [...dlg.querySelectorAll('a[href], button')].filter(visible);
    return [...document.querySelectorAll('.top a, .top button, .side button, .tile:not(.static), .piece, .replay, .ach-reset')].filter(el => visible(el) && !el.closest('dialog'));
  };
  let gpEl = null;
  const gpFocus = el => {
    if (gpEl) gpEl.classList.remove('gp');
    gpEl = el; el.classList.add('gp');
    el.focus({ preventScroll: true });
    if (!el.closest('.top')) el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    play('move');
  };
  document.addEventListener('pointerdown', () => { if (gpEl) { gpEl.classList.remove('gp'); gpEl = null; } });
  const gpMove = (dx, dy) => {
    if (dlg.open && dy) { document.getElementById('fiche-body').scrollBy({ top: dy * 160, behavior: calm ? 'auto' : 'smooth' }); return; }
    const list = targets();
    if (!list.length) return;
    const cur = list.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) {
      const inView = list.find(el => { const r = el.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight; });
      gpFocus(inView || list[0]); return;
    }
    const c = cur.getBoundingClientRect();
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect();
      const ex = r.left + r.width / 2, ey = r.top + r.height / 2;
      const along = dx ? (ex - cx) * dx : (ey - cy) * dy;
      const across = dx ? Math.abs(ey - cy) : Math.abs(ex - cx);
      if (along <= 4) continue;
      const score = along + across * 2.2;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) gpFocus(best);
  };
  const pads = {};
  let polling = false;
  const poll = () => {
    const list = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    if (!list.length) { polling = false; return; }
    if (document.body.classList.contains('playing')) { requestAnimationFrame(poll); return; }
    const now = performance.now();
    for (const gp of list) {
      const st = pads[gp.index] || (pads[gp.index] = { prev: [], dir: '', next: 0 });
      const b = i => gp.buttons[i] && gp.buttons[i].pressed;
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      let dir = '';
      if (b(12) || ay < -0.55) dir = 'u'; else if (b(13) || ay > 0.55) dir = 'd';
      else if (b(14) || ax < -0.55) dir = 'l'; else if (b(15) || ax > 0.55) dir = 'r';
      if (dir && (dir !== st.dir || now >= st.next)) {
        st.next = now + (dir !== st.dir ? 380 : 150);
        gpMove(dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0);
      }
      st.dir = dir;
      const press = i => b(i) && !st.prev[i];
      if (press(0) && document.activeElement && document.activeElement !== document.body) document.activeElement.click();
      if (press(1)) { if (fin.open) fin.close(); else if (dlg.open) close(); else if (!xpPanel.hidden) xpBtn.click(); }
      st.prev = gp.buttons.map(x => x.pressed);
    }
    requestAnimationFrame(poll);
  };
  addEventListener('gamepadconnected', () => {
    toast(T('Manette connectée', 'Gamepad connected'), T('Prêt à jouer', 'Ready to play'), T('Croix ou stick : se déplacer · A : choisir · B : retour', 'D-pad or stick: move · A: select · B: back'), '🎮');
    play('toggle');
    if (!polling) { polling = true; requestAnimationFrame(poll); }
  });
}
