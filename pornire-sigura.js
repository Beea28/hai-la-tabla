// Pornire sigură, pentru toate jocurile (ecranul mare și telefonul).
// După o actualizare a site-ului, browserul poate amesteca fișiere vechi (din memorie) cu fișiere noi;
// atunci pagina dă eroare la pornire și rămâne blocată. Dacă se întâmplă asta, ștergem copiile vechi
// și reîncărcăm o dată, singuri. Dacă nici așa nu merge, arătăm un buton „Încarcă din nou”.
// Fiecare pagină anunță că a pornit cu window.paginaPornita().
(function () {
  var CHEIE = 'reincarcat:' + location.pathname;
  var pornita = false;

  window.paginaPornita = function () {
    pornita = true;
    try { sessionStorage.removeItem(CHEIE); } catch (e) { /* nimic */ }
  };

  function stergeCopiile() {
    var pasi = [];
    try {
      if (window.caches) pasi.push(caches.keys().then(function (k) { return Promise.all(k.map(function (x) { return caches.delete(x); })); }));
      if (navigator.serviceWorker) pasi.push(navigator.serviceWorker.getRegistrations().then(function (r) { return Promise.all(r.map(function (x) { return x.update(); })); }));
    } catch (e) { /* nimic */ }
    return Promise.all(pasi).catch(function () {});
  }

  function arataButon() {
    if (document.getElementById('pornire-esuata')) return;
    var el = document.createElement('div');
    el.id = 'pornire-esuata';
    el.setAttribute('style', 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;background:rgba(255,255,255,.96);font-family:system-ui,sans-serif;text-align:center');
    el.innerHTML = '<div style="max-width:420px;display:grid;gap:14px"><div style="font-size:56px">🔄</div>'
      + '<b style="font-size:22px">Pagina nu a pornit corect</b>'
      + '<span style="color:#5b6083">Probabil jocul s-a actualizat chiar acum. Încarcă din nou pagina.</span>'
      + '<button type="button" style="font:inherit;font-weight:800;font-size:18px;padding:12px 20px;border:0;border-radius:999px;background:#ff5d3a;color:#fff;cursor:pointer">Încarcă din nou</button></div>';
    el.querySelector('button').onclick = function () { stergeCopiile().then(function () { location.reload(); }); };
    (document.body || document.documentElement).appendChild(el);
  }

  function laEroare(e) {
    if (pornita) return;
    // doar erorile de JavaScript și scripturile care nu s-au încărcat (nu și fonturile sau pozele)
    var t = e && e.target;
    if (!(e instanceof ErrorEvent) && !(t && t.tagName === 'SCRIPT')) return;
    var deja = false;
    try {
      deja = sessionStorage.getItem(CHEIE) === '1';
      sessionStorage.setItem(CHEIE, '1');
    } catch (x) { deja = true; }
    if (deja) {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arataButon);
      else arataButon();
      return;
    }
    stergeCopiile().then(function () { location.reload(); });
  }

  window.addEventListener('error', laEroare, true);
  window.addEventListener('load', function () {
    setTimeout(function () { if (!pornita) laEroare(new ErrorEvent('error')); }, 8000);
  });
})();
