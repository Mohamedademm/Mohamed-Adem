// Applique le theme avant le premier affichage (evite le flash). Fichier externe : compatible CSP script-src 'self'.
(function () {
  var t = 'dark';
  try {
    var s = localStorage.getItem('theme');
    if (s === 'dark' || s === 'light') t = s;
    else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) t = 'light';
  } catch {
    /* stockage indisponible : sombre */
  }
  document.documentElement.setAttribute('data-theme', t);
})();
