{
  // Vidéos YouTube : vignette légère, la vidéo ne se charge qu'au clic.
  for (const box of document.querySelectorAll('.yt')) {
    const id = box.dataset.yt;
    const label = box.dataset.label || 'Vidéo';
    const btn = document.createElement('button');
    btn.setAttribute('aria-label', 'Lire la vidéo : ' + label);
    btn.style.backgroundImage = 'url(https://i.ytimg.com/vi/' + id + '/hqdefault.jpg)';
    const cap = document.createElement('span');
    cap.textContent = label;
    btn.append(cap);
    btn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = label;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      box.replaceChildren(f);
    });
    box.append(btn);
    // Lien direct vers YouTube sous la fiche
    const more = box.parentElement.querySelector('.more');
    if (more) {
      const a = document.createElement('a');
      a.href = 'https://www.youtube.com/watch?v=' + id;
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = 'Vidéo sur YouTube';
      more.append(a);
    }
  }
}
