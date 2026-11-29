'use strict';
// Mina de aur – telefonul: cărțile tale (secrete), tabla mică pe care alegi unde sapi
// și ce ai văzut pe hartă.

const ui = { carte: null, r: 0, loc: null, eraRandulMeu: false };
let hartaVazuta = ''; // ultima hartă arătată (ca să n-o arătăm de două ori)
let popup = null; // ce ai văzut pe hartă, rămâne pe ecran până apeși „Am înțeles”

function carteMana(c, ales) {
  const t = TIPURI[c.k];
  const fata = t.drum
    ? `<span class="mn-c-svg">${svgDinMana(c.k, ales ? ui.r : 0)}</span>`
    : `<span class="mn-c-act">${t.emoji}</span>`;
  return `<button type="button" class="mn-c ${t.drum ? '' : 'actiune'} ${t.fund ? 'fund' : ''} ${ales ? 'ales' : ''}" data-carte="${c.id}">
    ${fata}<small>${t.fund ? 'Fundătură' : t.nume}</small></button>`;
}

Object.assign(VEDERI, {
  mina(v, vedereEl) {
    vedereEl.innerHTML = '<div class="mn-rad"></div>';
    const el = vedereEl.firstChild;
    if (v.randulMeu && !ui.eraRandulMeu) vibreaza([90, 60, 90]);
    if (v.randulMeu !== ui.eraRandulMeu || !v.mana.some((c) => c.id === ui.carte)) {
      ui.carte = null;
      ui.r = 0;
    }
    ui.eraRandulMeu = !!v.randulMeu;
    ui.loc = null;
    let trimis = false;

    // ce ai văzut pe hartă: arătăm o dată, mare
    if (v.harta && hartaVazuta !== v.partida + ':' + v.harta.g) {
      hartaVazuta = v.partida + ':' + v.harta.g;
      popup = v.harta;
      vibreaza(v.harta.aur ? [60, 40, 60, 40, 200] : 80);
    }

    const carteAleasa = () => v.mana.find((c) => c.id === ui.carte);

    // ce locuri se pot atinge pe tablă pentru cartea aleasă
    function tinte() {
      const c = carteAleasa();
      if (!c || !v.randulMeu) return new Set();
      const t = TIPURI[c.k];
      const s = new Set();
      if (t.drum) {
        const e = roteste(t.drum, ui.r);
        const aj = legaturi(v.tabla, c.k, v.eu);
        for (let y = 0; y < RANDURI; y++) for (let x = 0; x < COLOANE; x++) if (sePoatePune(v.tabla, x, y, e, aj)) s.add(idx(x, y));
      } else if (c.k === 'harta') {
        TINTE.forEach((g) => { if (!v.tabla[idx(g.x, g.y)].intoarsa) s.add(idx(g.x, g.y)); });
      } else if (c.k === 'surpare') {
        for (const { x, y } of locuriSurpare(v.tabla)) s.add(idx(x, y));
      }
      return s;
    }

    function tablaHtml(posibile) {
      const c = carteAleasa();
      let html = '';
      for (let y = 0; y < RANDURI; y++) {
        for (let x = 0; x < COLOANE; x++) {
          const i = idx(x, y);
          const k = v.tabla[i];
          const ales = ui.loc === i;
          const poate = posibile.has(i);
          let fata = '';
          if (k) {
            const g = k.tip === 'tinta' ? k.i : -1;
            const opt = k.tip === 'drum' ? { culoare: v.culori[k.cine] }
              : k.tip === 'start' ? v.jucatori[k.j]
                : { vazut: g >= 0 && v.harti[g] != null ? v.harti[g] : undefined };
            fata = svgCarte(k, opt);
            if (ales && c?.k === 'surpare') fata += '<span class="mn-bum">💣</span>';
          } else if (ales && c && TIPURI[c.k].drum) {
            fata = svgDinMana(c.k, ui.r);
          }
          const nou = v.ultima && v.ultima.x === x && v.ultima.y === y;
          html += `<div class="mn-loc ${k ? '' : 'gol'} ${poate ? 'poate' : ''} ${ales ? 'ales' : ''} ${nou ? 'ultima' : ''}" ${poate ? `data-loc="${i}"` : ''}>${fata}</div>`;
        }
      }
      return `<div class="mn-tabla mic">${html}</div>`;
    }

    function indemn(posibile) {
      if (trimis) return '<p class="trimis">Trimis ✓ Uită-te pe ecranul mare 👀</p>';
      if (!v.randulMeu) return '';
      const c = carteAleasa();
      if (!c) return `<p class="mn-indemn">Alege o carte din mână 👇<br><small>Tunelul tău pornește de la intrarea ${v.eu === 0 ? 'din stânga ⬅️' : 'din dreapta ➡️'}, cea cu ${esc(v.jucatori[v.eu].avatar)}.</small></p>`;
      const t = TIPURI[c.k];
      const aruncaBtn = '<button type="button" class="buton mic" data-arunca>🗑️ Arunc-o</button>';
      if (t.drum) {
        const oriunde = mutariDrum(v.tabla, c.k, v.eu).length > 0;
        const rot = t.drum.join('') !== '1111' ? '<button type="button" class="buton" data-roteste>↻ Rotește</button>' : '';
        let text = 'Atinge un loc verde de pe tablă.';
        if (!oriunde) text = 'Cartea asta nu se potrivește nicăieri acum. O poți arunca.';
        else if (!posibile.size) text = 'Așa nu se potrivește nicăieri. Rotește cartea ↻';
        else if (ui.loc != null) text = 'Așa? Apasă „Pune aici” sau alege alt loc.';
        if (t.fund) text += ' Fundătura o poți pune și în fața tunelului celuilalt, ca să-l blochezi!';
        return `<p class="mn-indemn">${text}</p><div class="mn-butoane">${rot}
          <button type="button" class="buton principal" data-pune ${ui.loc != null ? '' : 'disabled'}>✓ Pune aici</button>${aruncaBtn}</div>`;
      }
      if (c.k === 'rupt') {
        return `<p class="mn-indemn">${esc(t.text)}</p><div class="mn-butoane">
          <button type="button" class="buton principal" data-actiune="rupt" ${v.adv.rupt ? 'disabled' : ''}>💥 Rupe-i târnăcopul lui ${esc(v.adv.nume)}</button>${aruncaBtn}</div>
          ${v.adv.rupt ? `<p class="mic">${esc(v.adv.nume)} stă deja tura viitoare.</p>` : ''}`;
      }
      if (c.k === 'harta') {
        return `<p class="mn-indemn">Atinge una dintre comorile cu ❓ ca să vezi în secret ce e sub ea.</p><div class="mn-butoane">
          <button type="button" class="buton principal" data-actiune="harta" ${ui.loc != null ? '' : 'disabled'}>🗺️ Mă uit</button>${aruncaBtn}</div>`;
      }
      if (c.k === 'surpare') {
        if (!posibile.size) return `<p class="mn-indemn">Încă nu e niciun tunel de aruncat în aer.</p><div class="mn-butoane">${aruncaBtn}</div>`;
        return `<p class="mn-indemn">Atinge cartea-tunel pe care o arunci în aer.</p><div class="mn-butoane">
          <button type="button" class="buton principal" data-actiune="surpare" ${ui.loc != null ? '' : 'disabled'}>💣 Surpă</button>${aruncaBtn}</div>`;
      }
      return '';
    }

    function sus() {
      const stare = v.randulMeu
        ? `${v.durata ? baraTimp(v.durata, v.ramas ?? v.durata) : ''}<div class="mn-stare eu">⛏️ E rândul tău!</div>`
        : `<div class="mn-stare">E rândul lui ${esc(v.randul || '')}…</div>`;
      return `${stare}<div class="mn-info">
        ${v.rupt ? '<span class="rupt">💥 Stai tura viitoare</span>' : ''}
        <span class="${v.adv.rupt ? 'rupt' : ''}">${v.adv.avatar} ${esc(v.adv.nume)}${v.adv.rupt ? ': 💥 stă o tură' : ''} · 🃏 ${v.adv.carti}</span>
        <span>📦 ${v.pachet}</span></div>`;
    }

    function deseneaza() {
      const posibile = trimis ? new Set() : tinte();
      el.innerHTML = `${sus()}
        ${tablaHtml(posibile)}
        ${indemn(posibile)}
        <div class="mn-mana-tel">${v.mana.map((c) => carteMana(c, c.id === ui.carte)).join('') || '<p class="mic">Nu mai ai cărți.</p>'}</div>
        ${v.randulMeu ? '' : reactiiHtml()}
        ${popup ? `<div class="mn-popup" data-inchide><div class="mn-popup-carte ${popup.aur ? 'aur' : ''}">
          <div class="mare-emoji">${popup.aur ? '💰' : '🪨'}</div>
          <h2>${popup.aur ? 'AUR!' : 'Doar piatră'}</h2>
          <p class="text-lung">Sub comoara ${TINTE[popup.g].nume} ${popup.aur ? 'e aurul! Sapă într-acolo, dar fără să te dai de gol 🤫' : 'nu e aur.'}</p>
          <p class="mic">Doar tu știi asta. Pe tablă îți rămâne semnul ${popup.aur ? '💰' : '🪨'}.</p>
          <button type="button" class="buton principal" data-inchide>Am înțeles</button></div></div>` : ''}`;
      legaReactii(el);
    }

    const trimiteMutare = (m) => {
      if (trimis) return;
      trimis = true;
      trimite({ t: 'actiune', cheie: v.cheie, carte: ui.carte, ...m });
      vibreaza(40);
      deseneaza();
    };

    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-inchide]')) {
        popup = null;
        return deseneaza();
      }
      if (trimis) return;
      const b = e.target.closest('button, [data-loc]');
      if (!b || b.disabled) return;
      const c = carteAleasa();
      if (b.dataset.carte) {
        if (!v.randulMeu) return;
        if (ui.carte === b.dataset.carte && TIPURI[carteAleasa().k].drum) ui.r = (ui.r + 1) % 4; // atingi iar = rotești
        else { ui.carte = b.dataset.carte; ui.r = 0; }
        ui.loc = null;
        vibreaza(8);
      } else if ('roteste' in b.dataset) {
        ui.r = (ui.r + 1) % 4;
        ui.loc = null;
        // dacă tot n-ar merge nicăieri, mai rotim o dată, până găsim o poziție bună
        for (let i = 0; i < 3 && !tinte().size && mutariDrum(v.tabla, c.k, v.eu).length; i++) ui.r = (ui.r + 1) % 4;
      } else if (b.dataset.loc != null) {
        ui.loc = ui.loc === +b.dataset.loc && c && TIPURI[c.k].drum ? null : +b.dataset.loc;
        vibreaza(8);
      } else if ('pune' in b.dataset) {
        return trimiteMutare({ tip: 'drum', x: ui.loc % COLOANE, y: (ui.loc / COLOANE) | 0, r: ui.r });
      } else if (b.dataset.actiune) {
        const a = b.dataset.actiune;
        if (a === 'harta') return trimiteMutare({ tip: 'harta', g: TINTE.findIndex((g) => idx(g.x, g.y) === ui.loc) });
        if (a === 'surpare') return trimiteMutare({ tip: 'surpare', x: ui.loc % COLOANE, y: (ui.loc / COLOANE) | 0 });
        return trimiteMutare({ tip: a });
      } else if ('arunca' in b.dataset) {
        return trimiteMutare({ tip: 'arunca' });
      } else return;
      deseneaza();
    });
    deseneaza();

    // ?auto (doar pentru teste): telefonul joacă singur, ca un calculator mediu
    if (AUTO && v.randulMeu) {
      const t = setTimeout(() => {
        const m = decizieMina({ tabla: v.tabla, mana: v.mana, eu: v.eu, ruptAdv: v.adv.rupt, cunoscute: v.harti }, 'mediu');
        if (!m) return;
        ui.carte = m.carte;
        trimiteMutare(m);
      }, 700 + Math.random() * 900);
      return () => clearTimeout(t);
    }
  },
});

// camera de așteptare: cine e singur își alege de aici calculatorul ca adversar
const lobbyComun = VEDERI.lobby;
VEDERI.lobby = (v, el) => {
  const curata = lobbyComun(v, el);
  const centru = el.querySelector('.centru');
  if (!v.vip || !centru) return curata;
  let html = '';
  if (v.bot) {
    html = `<div class="mn-bot-ales"><span>🤖 Joci cu calculatorul · <b>${esc(v.bot.nivel)}</b></span>
      <button type="button" class="buton mic" data-scoate-bot>✕ Scoate-l</button></div>`;
  } else if (v.loc) {
    html = `<div class="mn-bot-alege"><p class="eticheta-tel">${v.nr === 1 ? 'Ești singur? ' : ''}Joacă cu calculatorul:</p>
      <div class="mn-niveluri">${Object.entries(NIVELURI_MN).map(([id, n]) => `<button type="button" class="buton" data-nivel="${id}">${{ usor: '🙂', mediu: '😐', greu: '😈' }[id]} ${n.nume}<small>${esc(n.text)}</small></button>`).join('')}</div>
      <p class="mic">Sau așteaptă un prieten să intre cu codul camerei.</p></div>`;
  }
  centru.insertAdjacentHTML('beforeend', html);
  centru.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nivel], [data-scoate-bot]');
    if (!b) return;
    trimite(b.dataset.nivel ? { t: 'calculator', nivel: b.dataset.nivel } : { t: 'calculator', scoate: true });
    b.disabled = true;
    vibreaza(20);
  });
  return curata;
};

pornesteTelecomanda();
