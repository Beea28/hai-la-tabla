'use strict';
// Oglinda – telefonul: mâna ta secretă, acțiunile din tura ta, carnetul de deducții și istoricul.
// Carnetul îl completezi tu; telefonul nu face deducții în locul tău.

const ui = { tab: 'mana', pas: null, alegere: null, param: null, eraRandulMeu: false };
const STARI_CARNET = ['', 'nu', 'poate', 'da'];
const SEMN_CARNET = { '': '', nu: '✗', poate: '?', da: '✓' };

function carnet(partida) {
  try { return JSON.parse(sessionStorage.getItem('oglinda-carnet-' + partida)) || {}; } catch { return {}; }
}
function pastreazaCarnet(partida, c) {
  try { sessionStorage.setItem('oglinda-carnet-' + partida, JSON.stringify(c)); } catch { /* nimic */ }
}

function carteMica(k, cls = '', extra = '') {
  const col = culoareCarte(k.c);
  const n = numeCarte(k);
  return `<div class="cm ${cls}" style="--k:${col.culoare}" ${extra}><span class="cm-v">${k.v}</span><span class="cm-e">${n.emoji}</span><span class="cm-n">${esc(n.nume)}</span></div>`;
}
const spateMic = (cls = '', extra = '') => `<div class="cm spate ${cls}" ${extra}><span>🪞</span></div>`;

Object.assign(VEDERI, {
  oglinda(v, vedereEl) {
    vedereEl.innerHTML = '<div class="og-rad"></div>';
    const el = vedereEl.firstChild;
    if (v.randulMeu && !ui.eraRandulMeu) {
      ui.tab = 'mana';
      vibreaza([90, 60, 90]);
    }
    ui.eraRandulMeu = !!v.randulMeu;
    ui.pas = null;
    ui.alegere = null;
    ui.param = null;
    const c = carnet(v.partida);
    const mele = new Set(v.mana.map(idCarte));
    const deschiseAdv = new Set(v.adv.carti.filter(Boolean).map(idCarte));
    let trimis = false;

    const actiune = (m) => {
      if (trimis) return;
      trimis = true;
      trimite({ t: 'actiune', cheie: v.cheie, ...m });
      vibreaza(40);
      ui.pas = 'trimis';
      deseneaza();
    };

    function sus() {
      if (v.asteapta) return `<div class="og-stare">⏳ ${esc(v.asteapta)}</div>`;
      if (v.randulMeu) {
        return `${v.durata ? baraTimp(v.durata, v.ramas ?? v.durata) : ''}<div class="og-stare eu">🪞 E rândul tău!${v.ultima ? ' Ultima tură!' : ''}</div>`;
      }
      return `<div class="og-stare">E rândul lui ${esc(v.randul)}…</div>`;
    }

    function tabMana() {
      let html = `<p class="eticheta-tel">Cărțile tale</p>
        <div class="cm-rand">${v.mana.map((k) => carteMica(k, k.deschisa ? 'deschisa' : '')).join('')}</div>
        <p class="eticheta-tel">Cărțile lui ${esc(v.adv.nume)} <small>(${deschiseAdv.size}/${MANA} descoperite)</small></p>
        <div class="cm-rand">${v.adv.carti.map((k) => (k ? carteMica(k, 'deschisa') : spateMic())).join('')}</div>`;
      if (v.randulMeu && !v.asteapta) html += actiuni();
      return html;
    }

    function actiuni() {
      if (ui.pas === 'trimis') return '<p class="trimis">Trimis ✓ Uită-te pe ecranul mare 👀</p>';
      if (ui.pas === 'intrebare') {
        const q = INTREBARI.find((x) => x.id === ui.alegere);
        if (q && q.param && ui.param == null) {
          const opt = q.param === 'culoare'
            ? CULORI_CARTI.map((x) => `<button type="button" class="buton og-opt" data-param="${x.id}">${x.emoji} ${x.nume}</button>`).join('')
            : [1, 2, 3, 4, 5].map((n) => `<button type="button" class="buton og-opt" data-param="${n}">${n}</button>`).join('');
          return `<div class="og-panou"><p class="eticheta-tel">${q.param === 'culoare' ? 'Ce culoare?' : 'Ce valoare?'}</p><div class="og-optiuni ${q.param}">${opt}</div>
            <button type="button" class="buton mic" data-inapoi>← Înapoi</button></div>`;
        }
        if (q) {
          const p = q.param === 'valoare' ? +ui.param : ui.param;
          return `<div class="og-panou"><p class="og-intrebare">„${esc(q.text(p))}”</p>
            <p class="mic">Răspundeți amândoi. Mai poți pune întrebarea asta de ${FOLOSIRI - (v.folosiri[q.id] || 0) - 1} ori după.</p>
            <button type="button" class="buton principal mare" data-trimite-intrebare>🪞 Întreabă</button>
            <button type="button" class="buton mic" data-inapoi>← Înapoi</button></div>`;
        }
        return `<div class="og-panou"><p class="eticheta-tel">Ce întrebi?</p>${INTREBARI.map((x) => {
          const ram = FOLOSIRI - (v.folosiri[x.id] || 0);
          return `<button type="button" class="og-q" data-q="${x.id}" ${ram <= 0 ? 'disabled' : ''}><span>${esc(textMeniu(x))}</span><small>${ram > 0 ? `încă ${ram}` : 'folosită'}</small></button>`;
        }).join('')}<button type="button" class="buton mic" data-inapoi>← Înapoi</button></div>`;
      }
      if (ui.pas === 'ghicire') {
        const ales = ui.alegere;
        const grila = CULORI_CARTI.map((col) => [1, 2, 3, 4, 5].map((n) => {
          const k = { c: col.id, v: n };
          const id = idCarte(k);
          const blocat = mele.has(id) || deschiseAdv.has(id);
          return carteMica(k, `alegibil ${blocat ? 'blocat' : ''} ${ales === id ? 'ales' : ''} cn-${c[id] || 'gol'}`, `data-carte="${id}"`);
        }).join('')).join('');
        const k = ales ? { c: ales.replace(/\d/, ''), v: +ales.slice(-1) } : null;
        return `<div class="og-panou"><p class="eticheta-tel">Ce carte are ${esc(v.adv.nume)}? <small>(semnele din carnet te ajută)</small></p>
          <div class="grila-20">${grila}</div>
          <p class="mic">Dacă greșești, se deschide una dintre cărțile tale.</p>
          <button type="button" class="buton principal mare" data-trimite-ghicire ${k ? '' : 'disabled'}>${k ? `🎯 Ghicesc: ${esc(numeCarte(k).nume)}` : 'Alege o carte'}</button>
          <button type="button" class="buton mic" data-inapoi>← Înapoi</button></div>`;
      }
      if (ui.pas === 'schimb') {
        return `<div class="og-panou"><p class="eticheta-tel">Ce carte arunci?</p>
          <div class="cm-rand">${v.mana.map((k, i) => carteMica(k, k.deschisa ? 'deschisa blocat' : `alegibil ${ui.alegere === i ? 'ales' : ''}`, `data-slot="${i}"`)).join('')}</div>
          <p class="mic">O arunci cu fața în jos și tragi alta din pachet. Cartea nouă trebuie ghicită din nou.</p>
          <button type="button" class="buton principal mare" data-trimite-schimb ${ui.alegere != null ? '' : 'disabled'}>🔄 Schimbă</button>
          <button type="button" class="buton mic" data-inapoi>← Înapoi</button></div>`;
      }
      const ascunse = v.mana.some((k) => !k.deschisa);
      return `<div class="og-actiuni">
        <button type="button" class="og-act" data-pas="intrebare"><span>❓</span><b>Întrebare</b><small>răspundeți amândoi</small></button>
        <button type="button" class="og-act" data-pas="ghicire"><span>🎯</span><b>Ghicește</b><small>o carte de-a lui</small></button>
        <button type="button" class="og-act" data-pas="schimb" ${v.pachet && ascunse ? '' : 'disabled'}><span>🔄</span><b>Schimbă</b><small>${v.pachet ? `${v.pachet} în pachet` : 'pachet gol'}</small></button>
      </div>`;
    }

    function tabCarnet() {
      return `<p class="mic">Atinge o carte ca s-o marchezi: ✗ nu o are · ? poate · ✓ sigur o are.</p>
        <div class="grila-20 carnet">${CULORI_CARTI.map((col) => [1, 2, 3, 4, 5].map((n) => {
          const k = { c: col.id, v: n };
          const id = idCarte(k);
          if (mele.has(id)) return carteMica(k, 'a-mea', 'data-eticheta="a ta"');
          if (deschiseAdv.has(id)) return carteMica(k, 'descoperita', 'data-eticheta="deschisă"');
          return carteMica(k, `alegibil cn-${c[id] || 'gol'}`, `data-carnet="${id}" data-semn="${SEMN_CARNET[c[id] || '']}"`);
        }).join('')).join('')}</div>
        <button type="button" class="buton mic" data-sterge-carnet>🧽 Șterge semnele</button>`;
    }

    function tabIstoric() {
      const nume = (id) => v.nume[id] || '?';
      const lista = v.istoric.slice().reverse().map((e) => {
        const d = descrieIstoric(e, nume);
        return `<li><span>${d.emoji}</span><div>${esc(d.text)}${d.raspuns ? `<b>${esc(d.raspuns)}</b>` : ''}</div></li>`;
      }).join('');
      return `<ol class="istoric-tel">${lista || '<li class="gol">Încă nimic.</li>'}</ol>`;
    }

    function deseneaza() {
      const tabs = [['mana', '🃏 Mâna'], ['carnet', '📓 Carnet'], ['istoric', '📜 Istoric']];
      el.innerHTML = `${sus()}
        <nav class="og-tabs">${tabs.map(([id, t]) => `<button type="button" data-tab="${id}" class="${ui.tab === id ? 'activ' : ''}">${t}</button>`).join('')}</nav>
        <div class="og-continut">${ui.tab === 'mana' ? tabMana() : ui.tab === 'carnet' ? tabCarnet() : tabIstoric()}</div>
        ${v.randulMeu ? '' : reactiiHtml()}`;
      legaReactii(el);
    }

    el.addEventListener('click', (e) => {
      const b = e.target.closest('button, [data-carte], [data-slot], [data-carnet]');
      if (!b || b.disabled) return;
      if (b.dataset.tab) ui.tab = b.dataset.tab;
      else if (b.dataset.pas) { ui.pas = b.dataset.pas; ui.alegere = null; ui.param = null; }
      else if ('inapoi' in b.dataset) {
        if (ui.pas === 'intrebare' && ui.alegere) { ui.alegere = null; ui.param = null; } else ui.pas = null;
      } else if (b.dataset.q) ui.alegere = b.dataset.q;
      else if (b.dataset.param) ui.param = b.dataset.param;
      else if ('trimiteIntrebare' in b.dataset) return actiune({ tip: 'intrebare', q: ui.alegere, p: ui.param });
      else if (b.dataset.carte) { if (b.classList.contains('blocat')) return; ui.alegere = b.dataset.carte; }
      else if ('trimiteGhicire' in b.dataset) return actiune({ tip: 'ghicire', c: ui.alegere.replace(/\d/, ''), v: +ui.alegere.slice(-1) });
      else if (b.dataset.slot != null) { if (b.classList.contains('blocat')) return; ui.alegere = +b.dataset.slot; }
      else if ('trimiteSchimb' in b.dataset) return actiune({ tip: 'schimb', i: ui.alegere });
      else if (b.dataset.carnet) {
        const id = b.dataset.carnet;
        c[id] = STARI_CARNET[(STARI_CARNET.indexOf(c[id] || '') + 1) % STARI_CARNET.length];
        pastreazaCarnet(v.partida, c);
        vibreaza(8);
      } else if ('stergeCarnet' in b.dataset) {
        if (!confirm('Ștergi toate semnele din carnet?')) return;
        for (const k of Object.keys(c)) delete c[k];
        pastreazaCarnet(v.partida, c);
      } else return;
      deseneaza();
    });
    deseneaza();

    // ?auto (doar pentru teste): telefonul joacă singur
    if (AUTO && v.randulMeu && !v.asteapta) {
      const t = setTimeout(() => {
        const r = Math.random();
        const qs = INTREBARI.filter((q) => (v.folosiri[q.id] || 0) < FOLOSIRI);
        if (r < 0.45 && qs.length) {
          const q = alegeUnul(qs);
          const p = q.param === 'culoare' ? alegeUnul(CULORI_CARTI).id : q.param === 'valoare' ? 1 + aleator(5) : null;
          ui.alegere = q.id;
          ui.param = p;
          actiune({ tip: 'intrebare', q: q.id, p });
        } else if (r < 0.9 || !v.pachet) {
          const pos = pachetComplet().filter((k) => !mele.has(idCarte(k)) && !deschiseAdv.has(idCarte(k)));
          const k = alegeUnul(pos);
          actiune({ tip: 'ghicire', c: k.c, v: k.v });
        } else {
          const i = v.mana.findIndex((k) => !k.deschisa);
          actiune({ tip: 'schimb', i });
        }
      }, 700 + Math.random() * 900);
      return () => clearTimeout(t);
    }
  },

  // adversarul a ghicit greșit: alegi tu (pe nevăzute) care carte a lui se deschide
  'alege-slot'(v, vedereEl) {
    vedereEl.innerHTML = '<div class="og-rad"></div>';
    const el = vedereEl.firstChild;
    let trimis = false;
    el.innerHTML = `${baraTimp(v.durata, v.ramas ?? v.durata)}
      <div class="sus"><h2>${esc(v.cine)} a greșit! 😈</h2><p class="text-lung">Alege care carte de-a lui se deschide.</p></div>
      <div class="cm-rand mare">${v.sloturi.map((k, i) => (k ? carteMica(k, 'deschisa blocat') : spateMic('alegibil', `data-slot="${i}"`))).join('')}</div>
      <p class="mic centrat">Nu știi ce e sub ele: alegi pe nevăzute.</p>`;
    const alege = (i) => {
      if (trimis) return;
      trimis = true;
      trimite({ t: 'slot', cheie: v.cheie, i });
      el.querySelector(`[data-slot="${i}"]`)?.classList.add('ales');
      el.insertAdjacentHTML('beforeend', '<p class="trimis">Trimis ✓ Uită-te pe ecranul mare 👀</p>');
      vibreaza(30);
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-slot]');
      if (b) alege(+b.dataset.slot);
    });
    vibreaza([90, 60, 90]);
    if (AUTO) {
      const t = setTimeout(() => {
        const s = $$('[data-slot]', el);
        alege(+alegeUnul(s).dataset.slot);
      }, 600 + Math.random() * 800);
      return () => clearTimeout(t);
    }
  },
});

function textMeniu(q) {
  return { cate: 'Câte cărți de culoarea X ai?', are: 'Ai vreo carte cu valoarea N?', suma: 'Care e suma cărților de culoarea X?', peste3: 'Câte cărți ai peste 3?', maxim: 'Care e cea mai mare valoare a ta?' }[q.id];
}

pornesteTelecomanda();
