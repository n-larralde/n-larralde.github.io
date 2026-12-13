// Clips vidéo des vignettes : assets/clips/<projet>.mp4 (ex. assets/clips/smurfs.mp4).
// Muets, en boucle, lus seulement quand la vignette est visible. Tant que le fichier manque,
// la vignette garde son image ou son titre.
(() => {
  const tiles = [...document.querySelectorAll('.tile[data-open^="p-"]')];
  if (!tiles.length || !('IntersectionObserver' in window)) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const save = navigator.connection && navigator.connection.saveData;
  if (calm || save) return;
  let missing = [];
  try { missing = JSON.parse(sessionStorage.getItem('clips-missing') || '[]'); } catch (e) {}
  const forget = id => { missing.push(id); try { sessionStorage.setItem('clips-missing', JSON.stringify(missing)); } catch (e) {} };

  const attach = tile => {
    const id = tile.dataset.open.slice(2);
    const art = tile.querySelector('.art');
    if (!art || missing.includes(id)) return null;
    const v = document.createElement('video');
    v.className = 'clip';
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    v.preload = 'none'; v.disablePictureInPicture = true;
    v.src = 'assets/clips/' + id + '.mp4';
    v.addEventListener('playing', () => art.classList.add('has-clip'), { once: true });
    v.addEventListener('error', () => { v.remove(); art.classList.remove('has-clip'); forget(id); io.unobserve(tile); });
    art.prepend(v);
    return v;
  };

  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const tile = e.target;
      let v = tile.__clip;
      if (e.isIntersecting) {
        if (!v) v = tile.__clip = attach(tile);
        if (v && !document.body.classList.contains('playing')) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      } else if (v) v.pause();
    }
  }, { threshold: 0.5 });
  tiles.forEach(t => io.observe(t));

  // pause quand l'onglet est caché ou qu'un jeu est ouvert
  const pauseAll = () => tiles.forEach(t => t.__clip && t.__clip.pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAll(); });
  new MutationObserver(() => { if (document.body.classList.contains('playing')) pauseAll(); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
