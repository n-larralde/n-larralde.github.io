// Écran de chargement : un serpent mange les lettres du mot « chargement » pour remplir la barre.
(() => {
  const boot = document.getElementById('boot');
  if (!boot) return;
  const T = window.T || (f => f);
  const L = window.LANG || 'fr';
  let seen = false;
  try { seen = sessionStorage.getItem('booted') === '1'; } catch (e) {}
  const skipNow = seen || document.documentElement.classList.contains('classic') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash.startsWith('#p-');
  if (skipNow) { boot.remove(); return; }
  window.__booting = true;

  // le mot dans la langue du navigateur (sinon celle du site)
  const WORDS = { fr: 'CHARGEMENT', en: 'LOADING', es: 'CARGANDO', it: 'CARICAMENTO', de: 'LADEN', pt: 'CARREGANDO', nl: 'LADEN', pl: 'LADOWANIE', sv: 'LADDAR', da: 'INDLAESER', no: 'LASTER', nb: 'LASTER', fi: 'LADATAAN', ro: 'INCARCARE', tr: 'YUKLENIYOR', id: 'MEMUAT' };
  const nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'fr').slice(0, 2).toLowerCase();
  const WORD = (nav === 'fr' || nav === 'en' || !WORDS[nav]) ? WORDS[L] : WORDS[nav];
  const N = WORD.length;

  const sfx = n => { if (window.__sfx) window.__sfx(n); };
  const cv = boot.querySelector('canvas');
  const g = cv.getContext('2d');
  const hint = boot.querySelector('.boot-hint');
  const word = boot.querySelector('.boot-word');
  const bar = boot.querySelector('.boot-bar i');
  const pct = boot.querySelector('.boot-pct');
  const skip = boot.querySelector('.boot-skip');
  word.innerHTML = WORD.split('').map(c => '<i>' + c + '</i>').join('');
  word.setAttribute('aria-label', WORD);
  const slots = [...word.children];
  document.body.classList.add('playing', 'booting');

  const TOP = 86, BOTTOM = 150;
  let W = 0, H = 0, dpr = 1, cell = 28, cols = 10, rows = 10, ox = 0, oy = 0, desk = false;
  const ui = boot.querySelector('.boot-ui');
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    desk = W >= 760;
    if (desk) {
      // sur PC : terrain plus petit, regroupé avec la consigne et la barre au milieu de l'écran
      cell = 28;
      cols = Math.max(8, Math.floor(Math.min(W - 16, 672) / cell));
      rows = Math.max(6, Math.floor(Math.min(H - TOP - BOTTOM, 420) / cell));
      const fh = rows * cell, total = 70 + fh + 24 + 130;
      ox = Math.round((W - cols * cell) / 2);
      oy = Math.round(Math.max(TOP, (H - total) / 2 + 70));
      hint.style.top = Math.max(14, oy - 70) + 'px';
      ui.style.top = (oy + fh + 24) + 'px'; ui.style.bottom = 'auto';
    } else {
      cell = Math.round(Math.max(22, Math.min(34, Math.min(W, H) / 15)));
      cols = Math.max(8, Math.floor((W - 16) / cell));
      rows = Math.max(6, Math.floor((H - TOP - BOTTOM) / cell));
      ox = Math.round((W - cols * cell) / 2);
      oy = TOP + Math.round((H - TOP - BOTTOM - rows * cell) / 2);
      hint.style.top = ui.style.top = ui.style.bottom = '';
    }
    if (snake) snake.forEach(s => { s.x = ((s.x % cols) + cols) % cols; s.y = ((s.y % rows) + rows) % rows; });
    if (food) food.forEach(f => { f.x = Math.min(f.x, cols - 2); f.y = Math.min(f.y, rows - 2); });
  };

  let snake = null, prev = null, food = null;
  let dir = { x: 1, y: 0 }, queue = [], eaten = 0, grow = 0, ended = false;
  resize();
  const sy = Math.floor(rows / 2);
  snake = [3, 2, 1, 0].map(x => ({ x, y: sy }));
  prev = snake.map(s => ({ ...s }));

  // lettres posées au hasard, espacées, loin du départ
  food = [];
  for (let i = 0, tries = 0; i < N && tries < 4000; tries++) {
    const x = 1 + Math.floor(Math.random() * (cols - 2)), y = 1 + Math.floor(Math.random() * (rows - 2));
    if (Math.abs(y - sy) < 2 && x < 7) continue;
    const gap = tries < 3000 ? 2 : 1;
    if (food.some(f => Math.max(Math.abs(f.x - x), Math.abs(f.y - y)) < gap)) continue;
    food.push({ x, y, i, ch: WORD[i] }); i++;
  }

  // ---------- commandes ----------
  // le chargement part tout seul ; toucher la zone de jeu ou une flèche donne la main au visiteur
  let lastInput = performance.now(), auto = true, autoMs = 35;
  // vitesse du pilote : finir les lettres restantes en 4 s environ (5 s avec la fin)
  const pathLen = () => {
    let h = snake[0], left = food.slice(), n = 0;
    while (left.length) {
      let bi = 0, bd = 1e9;
      left.forEach((f, i) => { const d = Math.abs(f.x - h.x) + Math.abs(f.y - h.y); if (d < bd) { bd = d; bi = i; } });
      n += bd + 1; h = left.splice(bi, 1)[0];
    }
    return Math.max(1, n);
  };
  const setHint = () => {
    if (auto) autoMs = Math.max(15, Math.min(80, 3900 / pathLen()));
    hint.innerHTML = auto
      ? T('<b>Chargement</b> · Touchez la zone de jeu ou utilisez les flèches pour jouer', '<b>Loading</b> · Tap the play area or use the arrow keys to play')
      : T('<b>À vous de jouer !</b> Mangez les lettres pour charger le site<small>Flèches du clavier · ou touchez là où le serpent doit aller</small>', '<b>Your turn!</b> Eat the letters to load the site<small>Arrow keys · or tap where the snake should go</small>');
    boot.classList.toggle('auto', auto);
  };
  setHint();
  const turn = (x, y) => {
    lastInput = performance.now();
    if (auto) { auto = false; setHint(); }
    const last = queue.length ? queue[queue.length - 1] : dir;
    if ((x === -last.x && y === -last.y) || (x === last.x && y === last.y)) return;
    if (queue.length >= 2) return;
    queue.push({ x, y });
    // réaction immédiate : le serpent tourne tout de suite, sans attendre le prochain pas
    if (!ended && queue.length === 1 && performance.now() - lastStep > 70) { step(); acc = 0; }
  };
  const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], q: [-1, 0], z: [0, -1] };
  const onKey = e => {
    if (e.key === 'Escape') { finish(true); return; }
    const k = KEYS[e.key] || KEYS[e.key.toLowerCase && e.key.toLowerCase()];
    if (!k || e.target === skip && e.key === 'Enter') return;
    e.preventDefault(); turn(k[0], k[1]);
  };
  document.addEventListener('keydown', onKey);

  // toucher l'écran : le serpent part vers le point touché, par rapport à sa tête
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    const h = snake[0], dx = e.clientX - (ox + (h.x + 0.5) * cell), dy = e.clientY - (oy + (h.y + 0.5) * cell);
    if (Math.abs(dx) < cell / 2 && Math.abs(dy) < cell / 2) return;
    const last = queue.length ? queue[queue.length - 1] : dir;
    const hor = { x: Math.sign(dx), y: 0, d: Math.abs(dx) }, ver = { x: 0, y: Math.sign(dy), d: Math.abs(dy) };
    const opts = hor.d >= ver.d ? [hor, ver] : [ver, hor];
    const ok = o => o.d >= cell / 2 && !(o.x === -last.x && o.y === -last.y);
    const pick = opts.find(ok);
    if (!pick) { lastInput = performance.now(); return; }
    if (pick.x === last.x && pick.y === last.y) { lastInput = performance.now(); if (auto) { auto = false; setHint(); } return; }
    turn(pick.x, pick.y);
  });
  skip.addEventListener('click', () => finish(true));

  // pilote automatique : va vers la lettre la plus proche
  const autoDir = () => {
    const h = snake[0];
    let best = null, bd = 1e9;
    for (const f of food) { const d = Math.abs(f.x - h.x) + Math.abs(f.y - h.y); if (d < bd) { bd = d; best = f; } }
    if (!best) return dir;
    const dx = Math.sign(best.x - h.x), dy = Math.sign(best.y - h.y);
    const opts = [];
    if (Math.abs(best.x - h.x) >= Math.abs(best.y - h.y)) { if (dx) opts.push({ x: dx, y: 0 }); if (dy) opts.push({ x: 0, y: dy }); }
    else { if (dy) opts.push({ x: 0, y: dy }); if (dx) opts.push({ x: dx, y: 0 }); }
    opts.push({ x: dir.y, y: dir.x }, { x: -dir.y, y: -dir.x });
    return opts.find(o => !(o.x === -dir.x && o.y === -dir.y)) || dir;
  };

  // ---------- boucle ----------
  // sans joueur : pilote automatique très rapide pour finir le chargement vite
  const stepMs = () => auto ? autoMs : (desk ? 150 : 190);
  let acc = 0, last = performance.now(), raf = 0, t = 0, lastStep = 0;
  const step = () => {
    lastStep = performance.now();
    if (performance.now() - lastInput > 4000 && !auto && !ended) { auto = true; setHint(); }
    if (auto) dir = autoDir();
    else if (queue.length) dir = queue.shift();
    prev = snake.map(s => ({ ...s }));
    const h = snake[0];
    const nh = { x: (h.x + dir.x + cols) % cols, y: (h.y + dir.y + rows) % rows };
    snake.unshift(nh);
    if (grow > 0) { grow--; prev.push({ ...prev[prev.length - 1] }); } else snake.pop();
    const fi = food.findIndex(f => f.x === nh.x && f.y === nh.y);
    if (fi >= 0) {
      const f = food.splice(fi, 1)[0];
      grow++; eaten++;
      slots[f.i].classList.add('on');
      const p = Math.round(eaten / N * 100);
      bar.style.width = p + '%'; pct.textContent = p + ' %';
      sfx(eaten === N ? 'fanfare' : 'select');
      if (eaten === N) { ended = true; boot.classList.add('full'); setTimeout(() => finish(false), auto ? 500 : 900); }
    }
  };

  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  const draw = k => {
    g.clearRect(0, 0, W, H);
    // écran sombre de vieux moniteur, cadre en relief
    const fw = cols * cell, fh = rows * cell;
    g.fillStyle = '#2a2f2a'; g.fillRect(ox - 8, oy - 8, fw + 16, fh + 16);
    g.fillStyle = '#4a524a'; g.fillRect(ox - 8, oy - 8, fw + 16, 3); g.fillRect(ox - 8, oy - 8, 3, fh + 16);
    g.fillStyle = '#121512'; g.fillRect(ox - 8, oy + fh + 5, fw + 16, 3); g.fillRect(ox + fw + 5, oy - 8, 3, fh + 16);
    g.fillStyle = '#020602'; g.fillRect(ox, oy, fw, fh);
    g.fillStyle = 'rgba(51,255,102,.14)';
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) g.fillRect(ox + x * cell + cell / 2 - 1, oy + y * cell + cell / 2 - 1, 2, 2);
    // lettres en orange, qui clignotent doucement
    g.font = Math.round(cell * .95) + 'px "VT323",system-ui,sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const f of food) {
      const x = ox + f.x * cell, y = oy + f.y * cell;
      const on = Math.floor(t * 2 + f.i) % 4 !== 0;
      g.strokeStyle = '#ff8c1a'; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
      g.shadowColor = '#ff8c1a'; g.shadowBlur = on ? 10 : 4;
      g.fillStyle = on ? '#ffb15c' : '#b35f10'; g.fillText(f.ch, x + cell / 2, y + cell / 2 + 1);
      g.shadowBlur = 0;
    }
    // serpent : avance case par case, comme sur les vieux jeux
    const pos = snake;
    // blocs verts phosphorescents, tête plus claire
    g.shadowColor = '#33ff66'; g.shadowBlur = 8;
    pos.forEach((p, i) => {
      const x = Math.round(ox + p.x * cell + 1), y = Math.round(oy + p.y * cell + 1), w = cell - 2;
      g.fillStyle = i === 0 ? '#b6ffc8' : '#33ff66'; g.fillRect(x, y, w, w);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 3, y + 3, w - 6, w - 6);
      g.fillStyle = i === 0 ? '#b6ffc8' : '#33ff66'; g.fillRect(x + 5, y + 5, w - 10, w - 10);
    });
    g.shadowBlur = 0;
  };

  // manette : croix ou stick
  const pad = () => {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p) : null;
    if (!gp) return;
    const b = i => gp.buttons[i] && gp.buttons[i].pressed, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (b(12) || ay < -.6) turn(0, -1); else if (b(13) || ay > .6) turn(0, 1);
    else if (b(14) || ax < -.6) turn(-1, 0); else if (b(15) || ax > .6) turn(1, 0);
    if (b(1) || b(9)) finish(true);
  };

  const loop = now => {
    const dt = Math.min(now - last, 100); last = now; t += dt / 1000;
    if (!ended) { pad(); acc += dt; while (acc >= stepMs()) { acc -= stepMs(); step(); if (ended) break; } }
    draw(ended ? 1 : Math.min(1, acc / stepMs()));
    raf = requestAnimationFrame(loop);
  };
  addEventListener('resize', resize);
  raf = requestAnimationFrame(loop);

  let closed = false;
  function finish(skipped) {
    if (closed) return;
    closed = true; ended = true;
    if (skipped) sfx('back');
    try { sessionStorage.setItem('booted', '1'); } catch (e) {}
    document.removeEventListener('keydown', onKey);
    removeEventListener('resize', resize);
    boot.classList.add('done');
    document.body.classList.remove('playing', 'booting');
    window.__booting = false;
    document.dispatchEvent(new CustomEvent('boot:done'));
    setTimeout(() => { cancelAnimationFrame(raf); boot.remove(); }, 500);
  }
})();
