// Jeu bonus : chasse aux bugs. Une partie, un bug par lettre de « merci à bientôt » ; on les touche avant qu'ils ne s'échappent.
(() => {
  const T = window.T || (f => f);
  const root = document.getElementById('game');
  if (!root) return;
  const cv = root.querySelector('canvas');
  const g = cv.getContext('2d');
  const ui = root.querySelector('.g-ui');
  const uiTitle = ui.querySelector('h2');
  const uiText = ui.querySelector('p');
  const uiGo = ui.querySelector('.g-go');
  const uiOut = ui.querySelector('.g-out');
  const quit = root.querySelector('.g-quit');
  const sfx = name => window.__sfx && window.__sfx(name);

  // « merci à bientôt » dans la langue du visiteur (langue du site, sinon quelques langues courantes)
  const WORDS = { fr: 'MERCI À BIENTÔT', en: 'THANKS SEE YOU SOON', es: 'GRACIAS HASTA PRONTO', it: 'GRAZIE A PRESTO', de: 'DANKE BIS BALD', pt: 'OBRIGADO ATÉ BREVE' };
  const lang = (navigator.languages && navigator.languages[0] || navigator.language || 'fr').slice(0, 2).toLowerCase();
  const site = window.LANG || 'fr';
  const WORD = (lang === 'fr' || lang === 'en' || !WORDS[lang]) ? WORDS[site] : WORDS[lang];
  // une case par lettre ; gap = début d'un nouveau mot (pour l'affichage)
  const LETTERS = [], GAP = [];
  WORD.split(' ').forEach((w, k) => [...w].forEach((ch, i) => { LETTERS.push(ch); GAP.push(k > 0 && i === 0); }));
  const TOTAL = LETTERS.length;
  const BEST_KEY = 'bh-best-1';
  const getBest = () => { try { return Math.min(TOTAL, +localStorage.getItem(BEST_KEY) || 0); } catch (e) { return 0; } };
  let W = 0, H = 0, U = 4, dpr = 1;
  let state = 'off', bugs = [], parts = [], pops = [], results = [], cur = [], spawned = 0, timer = 0;
  let last = 0, raf = 0, onDone = null, score = 0, cross = { x: 0, y: 0, show: false };
  const code = [];

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    U = Math.max(3, Math.floor(Math.min(W, H) / 110));
    code.length = 0;
    const words = ['if (build) {', 'assert(ok);', 'for (i = 0; i < n; i++)', 'return null;', 'delete ptr;', '// TODO', 'git push', 'merge --no-ff', 'while (true)', 'throw err;'];
    for (let i = 0; i < 40; i++) code.push({ t: words[i % words.length], x: Math.random() * W, y: H - 12 - (i % 5) * 18 });
  };

  // ---------- sprite du bug (11 x 8) ----------
  const BODY = ['..BBBBBBB..', '.BBEBBBEBB.', 'BBBBBBBBBBB', 'BBBDBBBDBBB', '.BBBBBBBBB.', '..L.L.L.L..', '.L..L.L..L.'];
  const WING_UP = ['WW.......WW', '.WW.....WW.'];
  const WING_DN = ['...........', '.WW.....WW.'];
  const COL = { B: '#7fdc6a', D: '#3f8f36', E: '#ff8c1a', L: '#2a4a24', W: 'rgba(200,240,255,.75)' };
  const drawBug = (x, y, flap, dead, rot, ch) => {
    const s = U, rows = (flap ? WING_UP : WING_DN).concat(BODY);
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) {
      const c = r[i]; if (c === '.') continue;
      g.fillStyle = dead && c !== 'W' ? (c === 'E' ? '#888' : '#5a6b55') : COL[c];
      g.fillRect((i - 5.5) * s, (j - 4.5) * s, s, s);
    } });
    if (ch) {
      g.fillStyle = dead ? '#c9d3ca' : '#050805';
      g.font = '700 ' + (U * 4.2) + 'px "VT323",system-ui,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(ch, 0, -0.2 * U);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    }
    g.restore();
  };

  // ---------- déroulement ----------
  const show = (title, text, go, out) => {
    uiTitle.textContent = title; uiText.textContent = text;
    uiGo.textContent = go; uiGo.hidden = !go;
    uiOut.textContent = out || ''; uiOut.hidden = !out;
    ui.hidden = false; uiGo.focus({ preventScroll: true });
  };
  const startGame = () => {
    spawned = 0; bugs = []; timer = 0.6; cur = LETTERS.map(() => -1);
    state = 'banner'; ui.hidden = true;
    pops.push({ x: W / 2, y: H / 2, t: T('PRÊT ?', 'READY?'), life: 1.3, big: true });
  };
  // la difficulté monte au fil de la partie
  const prog = () => Math.min(1, spawned / TOTAL);
  const speed = () => (120 + prog() * 100) * Math.max(0.8, Math.min(W, 900) / 700);
  const spawn = () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
    bugs.push({ x: W * (0.15 + Math.random() * 0.7), y: H - 60, vx: Math.cos(a), vy: Math.sin(a), life: 4.6 - prog() * 1.3, turn: 0.5, t: 0, st: 'fly', rot: 0, i: spawned, ch: LETTERS[spawned] });
    spawned++;
  };
  const finish = () => {
    state = 'over';
    const prev = getBest(), record = score > prev, best = Math.max(prev, score), perfect = score === TOTAL;
    if (record) { try { localStorage.setItem(BEST_KEY, score); } catch (e) {} }
    sfx(score >= TOTAL * 0.6 ? 'fanfare' : 'back');
    const head = perfect ? T('Sans-faute ! ', 'Flawless! ') : record ? T('Nouveau record ! ', 'New high score! ') : '';
    show(WORD + (site === 'fr' ? ' !' : '!'), head + T(
      score + ' bugs écrasés sur ' + TOTAL + ' (record : ' + best + '/' + TOTAL + '). Merci d\'être allé jusqu\'au bout.',
      score + ' bugs squashed out of ' + TOTAL + ' (high score: ' + best + '/' + TOTAL + '). Thanks for going all the way.'),
      T('Rejouer', 'Play again'), T('Continuer', 'Continue'));
    document.dispatchEvent(new CustomEvent('game:hunt', { detail: { score, total: TOTAL, perfect, record } }));
  };

  const shoot = (x, y) => {
    if (state !== 'play') return;
    sfx('shot');
    parts.push({ x, y, vx: 0, vy: 0, life: 0.12, ring: true });
    const r = U * 9;
    for (const b of bugs) {
      if (b.st !== 'fly') continue;
      if (Math.hypot(b.x - x, b.y - y) < r) {
        b.st = 'hit'; b.vy = -2; b.t = 0; score++; results.push(1); cur[b.i] = 1;
        sfx('hit');
        pops.push({ x: b.x, y: b.y - 20, t: b.ch, life: 0.8 });
        for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, v = 80 + Math.random() * 160; parts.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.3 }); }
        return;
      }
    }
  };

  const step = dt => {
    if (state === 'banner') {
      timer -= dt;
      if (timer <= 0 && !pops.some(p => p.big)) state = 'play';
    } else if (state === 'play') {
      const flying = bugs.filter(b => b.st === 'fly').length;
      timer -= dt;
      if (spawned < TOTAL && flying < 2 && timer <= 0) { spawn(); if (spawned < TOTAL && Math.random() < 0.6) spawn(); timer = 0.7; }
      if (spawned >= TOTAL && bugs.every(b => b.st === 'gone')) finish();
    }
    const sp = speed();
    for (const b of bugs) {
      b.t += dt;
      if (b.st === 'fly') {
        b.turn -= dt;
        if (b.turn <= 0) { const a = Math.atan2(b.vy, b.vx) + (Math.random() - 0.5) * 2.2; b.vx = Math.cos(a); b.vy = Math.sin(a); b.turn = 0.4 + Math.random() * 0.7; }
        b.x += b.vx * sp * dt; b.y += b.vy * sp * dt;
        const m = U * 7;
        if (b.x < m) { b.x = m; b.vx = Math.abs(b.vx); } if (b.x > W - m) { b.x = W - m; b.vx = -Math.abs(b.vx); }
        if (b.y < m + (W < 600 ? 96 : 60)) { b.y = m + (W < 600 ? 96 : 60); b.vy = Math.abs(b.vy); } if (b.y > H - 80) { b.y = H - 80; b.vy = -Math.abs(b.vy); }
        if (b.t > b.life) { b.st = 'flee'; results.push(0); cur[b.i] = 0; sfx('escape'); pops.push({ x: b.x, y: b.y - 20, t: T('en prod !', 'in prod!'), life: 1, bad: true }); }
      } else if (b.st === 'flee') {
        b.y -= sp * 2 * dt; if (b.y < -40) b.st = 'gone';
      } else if (b.st === 'hit') {
        b.vy += 900 * dt; b.y += b.vy * dt; b.rot += 8 * dt; if (b.y > H + 40) b.st = 'gone';
      }
    }
    parts = parts.filter(p => (p.life -= dt) > 0);
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
    pops = pops.filter(p => (p.life -= dt) > 0);
    for (const c of code) { c.x -= 20 * dt; if (c.x < -200) c.x = W + Math.random() * 100; }
  };

  const draw = () => {
    g.fillStyle = '#050805'; g.fillRect(0, 0, W, H);
    // grille
    g.strokeStyle = 'rgba(51,255,102,.07)'; g.lineWidth = 1; g.beginPath();
    for (let x = 0; x < W; x += 32) { g.moveTo(x + .5, 0); g.lineTo(x + .5, H); }
    for (let y = 0; y < H; y += 32) { g.moveTo(0, y + .5); g.lineTo(W, y + .5); }
    g.stroke();
    // sol de code
    g.fillStyle = '#0f1a12'; g.fillRect(0, H - 100, W, 100);
    g.fillStyle = 'rgba(143,227,168,.35)'; g.font = '13px ui-monospace,Menlo,Consolas,monospace';
    for (const c of code) g.fillText(c.t, c.x, c.y);
    g.fillStyle = '#7fdc6a'; g.fillRect(0, H - 100, W, 2);
    // bugs
    for (const b of bugs) if (b.st !== 'gone') drawBug(b.x, b.y, b.st !== 'hit' && Math.floor(b.t * 14) % 2, b.st === 'hit', b.rot, b.ch);
    // éclats
    for (const p of parts) {
      if (p.ring) { g.strokeStyle = '#33ff66'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, U * 9 * (1 - p.life / 0.12) + 4, 0, 6.29); g.stroke(); continue; }
      g.fillStyle = p.life > 0.3 ? '#33ff66' : '#7fdc6a'; g.fillRect(p.x, p.y, U, U);
    }
    // textes flottants
    g.textAlign = 'center';
    for (const p of pops) {
      g.globalAlpha = Math.min(1, p.life * 2);
      g.fillStyle = p.bad ? '#ff8c1a' : p.big ? '#33ff66' : '#e8efe8';
      g.font = (p.big ? '700 ' + Math.round(Math.min(W, 700) / 9) : '700 18') + 'px "VT323",system-ui,sans-serif';
      g.fillText(p.t, p.x, p.big ? p.y : p.y - (1 - p.life) * 30);
    }
    g.globalAlpha = 1; g.textAlign = 'left';
    // HUD
    const narrow = W < 600, hudH = narrow ? 88 : 52;
    g.fillStyle = 'rgba(5,8,5,.85)'; g.fillRect(0, 0, W, hudH);
    g.fillStyle = '#33ff66'; g.font = '700 16px "VT323",system-ui,sans-serif';
    g.fillText('BUGS ' + score + '/' + TOTAL, 14, 32);
    g.fillStyle = '#ff8c1a'; g.fillText(T('RECORD ', 'BEST ') + getBest(), 120, 32);
    const n = LETTERS.length, gaps = GAP.filter(Boolean).length, x0 = narrow ? 14 : 220, y0 = narrow ? 66 : 26;
    const cell = Math.min(26, ((narrow ? W - 28 : W - 240) - gaps * 8) / n - 3);
    if (cell > 8) {
      g.font = '700 ' + Math.round(cell * 0.75) + 'px "VT323",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let x = x0 - (cell + 3);
      for (let i = 0; i < n; i++) {
        x += cell + 3 + (GAP[i] ? 8 : 0); const r = cur[i];
        g.fillStyle = r === 1 ? '#7fdc6a' : r === 0 ? '#ff8c1a' : '#101a12';
        g.fillRect(x, y0 - cell / 2, cell, cell);
        g.fillStyle = r === 1 ? '#050805' : r === 0 ? '#050805' : '#2c4232';
        g.fillText(LETTERS[i], x + cell / 2, y0 + 1);
      }
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    }
    // viseur clavier / manette
    if (cross.show && state === 'play') {
      g.strokeStyle = '#33ff66'; g.lineWidth = 2; g.beginPath();
      g.arc(cross.x, cross.y, 16, 0, 6.29); g.moveTo(cross.x - 24, cross.y); g.lineTo(cross.x + 24, cross.y); g.moveTo(cross.x, cross.y - 24); g.lineTo(cross.x, cross.y + 24); g.stroke();
    }
  };

  // ---------- manette ----------
  let padPrev = [];
  const pollPad = dt => {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    for (const p of pads) {
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0, b = i => p.buttons[i] && p.buttons[i].pressed;
      let dx = Math.abs(ax) > 0.2 ? ax : 0, dy = Math.abs(ay) > 0.2 ? ay : 0;
      if (b(14)) dx = -1; if (b(15)) dx = 1; if (b(12)) dy = -1; if (b(13)) dy = 1;
      if (dx || dy) { cross.show = true; cross.x = Math.max(0, Math.min(W, cross.x + dx * 700 * dt)); cross.y = Math.max(0, Math.min(H, cross.y + dy * 700 * dt)); }
      const press = i => b(i) && !padPrev[i];
      if (press(0)) { if (state === 'play') shoot(cross.x, cross.y); else if (!ui.hidden) uiGo.click(); }
      if (press(1)) close();
      padPrev = p.buttons.map(x => x.pressed);
      break;
    }
  };

  const loop = t => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    pollPad(dt);
    const k = keys;
    if (k.l || k.r || k.u || k.d) { cross.show = true; cross.x += ((k.r ? 1 : 0) - (k.l ? 1 : 0)) * 600 * dt; cross.y += ((k.d ? 1 : 0) - (k.u ? 1 : 0)) * 600 * dt; }
    step(dt); draw();
    raf = requestAnimationFrame(loop);
  };

  const keys = {};
  const keyMap = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
  const onKey = e => {
    if (state === 'off') return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (keyMap[e.key]) { e.preventDefault(); keys[keyMap[e.key]] = e.type === 'keydown'; }
    if ((e.key === ' ' || e.key === 'Enter') && e.type === 'keydown' && state === 'play') { e.preventDefault(); shoot(cross.x, cross.y); }
  };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  cv.addEventListener('pointerdown', e => { cross.show = false; shoot(e.clientX, e.clientY); });
  addEventListener('resize', () => { if (state !== 'off') resize(); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  const reset = () => { bugs = []; parts = []; pops = []; results = []; cur = LETTERS.map(() => -1); spawned = 0; score = 0; };
  uiGo.addEventListener('click', () => { sfx('select'); reset(); startGame(); });
  uiOut.addEventListener('click', () => close());
  quit.addEventListener('click', () => close());

  function close() {
    if (state === 'off') return;
    state = 'off'; cancelAnimationFrame(raf);
    root.hidden = true; document.body.classList.remove('playing');
    sfx('back');
    const cb = onDone; onDone = null; if (cb) cb();
  }

  window.BugHunt = {
    open(done) {
      onDone = done; root.hidden = false; document.body.classList.add('playing');
      resize(); reset(); cross = { x: W / 2, y: H / 2, show: false };
      state = 'intro';
      const best = getBest();
      show(T('Chasse aux bugs', 'Bug hunt'), T('Des bugs s\'échappent du code. Touchez-les avant qu\'ils n\'arrivent en production. Chaque bug porte une lettre d\'un message caché.', 'Bugs are escaping from the code. Hit them before they reach production. Each bug carries a letter of a hidden message.') + (best ? T(' Record : ', ' High score: ') + best + '/' + TOTAL + '.' : ''), T('Commencer', 'Start'), T('Passer', 'Skip'));
      last = performance.now(); raf = requestAnimationFrame(loop);
    }
  };
})();
