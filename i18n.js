// Langue du site : français ou anglais selon le navigateur (ou le choix du visiteur).
(() => {
  let q = null, saved = null;
  try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  try { saved = localStorage.getItem('lang'); } catch (e) {}
  const nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'fr').toLowerCase();
  const ok = v => v === 'fr' || v === 'en';
  const L = ok(q) ? q : ok(saved) ? saved : nav.startsWith('fr') ? 'fr' : 'en';
  window.LANG = L;
  window.T = (fr, en) => (L === 'en' ? en : fr);
  document.documentElement.lang = L;

  // data-en="…" remplace le contenu, data-en-<attribut>="…" remplace l'attribut
  if (L === 'en') {
    for (const el of document.querySelectorAll('*')) {
      for (const a of [...el.attributes]) {
        if (a.name === 'data-en') el.innerHTML = a.value;
        else if (a.name.startsWith('data-en-')) el.setAttribute(a.name.slice(8), a.value);
      }
    }
  }

  const btn = document.getElementById('lang');
  if (btn) {
    btn.addEventListener('click', () => {
      try { localStorage.setItem('lang', L === 'en' ? 'fr' : 'en'); } catch (e) {}
      const u = new URL(location.href);
      u.searchParams.delete('lang');
      u.hash = '';
      // adresse complète, domaine compris : un chemin qui commence par // mènerait à un autre site
      location.href = u.href;
    });
  }
})();
