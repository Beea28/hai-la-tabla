'use strict';
// Mina de aur: cum joacă calculatorul. Joacă cinstit: vede tabla, cărțile lui și ce a aflat
// cu harta. Nu știe unde e aurul până nu-l vede pe hartă sau până nu se întorc celelalte comori.
//
// Pentru fiecare mutare posibilă socotește câte cărți îi mai trebuie lui și câte îi mai trebuie
// celuilalt ca tunelul să ajungă la aur. O mutare e bună dacă îl apropie pe el de aur sau îl
// îndepărtează pe celălalt (fundătură în fața tunelului lui, surpare, târnăcop rupt = stă o tură).
// Cu cât cineva e mai aproape de aur, cu atât contează mai mult fiecare carte.
// Dacă poate câștiga chiar acum, face asta.

const NIVELURI_MN = {
  usor: { nume: 'Ușor', text: 'sapă mai la nimereală', nimereala: 0.4, zgomot: 18, atent: 0.4 },
  mediu: { nume: 'Mediu', text: 'se mai pripește', nimereala: 0.1, zgomot: 6, atent: 0.8 },
  greu: { nume: 'Greu', text: 'socotește fiecare carte', nimereala: 0, zgomot: 0.5, atent: 1 },
};

// câte cărți mai trebuie puse de la tunelurile aj până la comoara g (99 = nu se mai poate ajunge)
function catMaiTrebuie(t, g, aj) {
  const dist = new Map();
  const coada = [];
  // locurile goale lângă capetele deschise ale tunelului: acolo se poate pune o carte acum
  for (const i of aj) {
    const x = i % COLOANE;
    const y = (i / COLOANE) | 0;
    const e = laturi(t[i]);
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (!e[d] || !inTabla(nx, ny) || t[idx(nx, ny)]) continue;
      const n = idx(nx, ny);
      if (!dist.has(n)) { dist.set(n, 1); coada.push(n); }
    }
  }
  let best = 99;
  while (coada.length) {
    const i = coada.shift();
    const k = dist.get(i);
    if (k >= best) continue;
    const x = i % COLOANE;
    const y = (i / COLOANE) | 0;
    if (Math.abs(x - g.x) + Math.abs(y - g.y) === 1) { best = k; continue; }
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (!inTabla(nx, ny) || t[idx(nx, ny)]) continue;
      const n = idx(nx, ny);
      if (!dist.has(n)) { dist.set(n, k + 1); coada.push(n); }
    }
  }
  return best;
}

// cât de probabil e aurul în fiecare comoară, după ce știe calculatorul
function sanse(t, cunoscute) {
  const p = [0, 0, 0];
  const comori = TINTE.map((g) => t[idx(g.x, g.y)]);
  const stiut = Object.entries(cunoscute).find(([, aur]) => aur);
  if (stiut) { p[+stiut[0]] = 1; return p; }
  const posibile = [0, 1, 2].filter((i) => !comori[i].intoarsa && cunoscute[i] == null);
  for (const i of posibile) p[i] = 1 / posibile.length;
  return p;
}

// cât valorează să fii la n cărți de aur: aproape de aur fiecare carte contează mult
const valoareDist = (n) => (n >= 99 ? 0 : 60 / (n + 0.5));

function evalueaza(t, p, j) {
  const aj = ajunse(t, j);
  let v = 0;
  let min = 99;
  TINTE.forEach((g, i) => {
    if (!p[i]) return;
    const n = catMaiTrebuie(t, g, aj);
    v += p[i] * valoareDist(n);
    min = Math.min(min, n);
  });
  return { v, min };
}

// stare: { tabla, mana, eu (0 sau 1), ruptAdv (celălalt stă deja tura viitoare), cunoscute: { indice comoară: true/false } }
function decizieMina(stare, nivel = 'greu') {
  const niv = NIVELURI_MN[nivel] || NIVELURI_MN.greu;
  const t = stare.tabla;
  const eu = stare.eu;
  const el = 1 - eu;
  const cun = stare.cunoscute || {};
  const p = sanse(t, cun);
  const euAcum = evalueaza(t, p, eu);
  const elAcum = evalueaza(t, p, el);
  // cât de bună e tabla t2 față de acum: apropierea mea minus apropierea lui
  const castig = (t2) => {
    const p2 = sanse(t2, cun);
    const a = evalueaza(t2, p2, eu);
    const b = evalueaza(t2, p2, el);
    return (a.v - euAcum.v) - (b.v - elAcum.v) * niv.atent * (stare.ruptAdv ? 0.6 : 1);
  };
  const variante = [];
  const adauga = (scor, m) => variante.push({ scor: scor + Math.random() * niv.zgomot, m });

  for (const carte of stare.mana) {
    const tip = TIPURI[carte.k];
    if (tip.drum) {
      for (const { x, y, r } of mutariDrum(t, carte.k, eu)) {
        const t2 = t.map((c) => (c ? { ...c } : c));
        const intoarse = puneDrum(t2, x, y, carte.k, r, 'eu');
        if (intoarse.some((c) => c.aur)) { adauga(10000, { tip: 'drum', carte: carte.id, x, y, r }); continue; }
        let scor = castig(t2);
        if (intoarse.length) scor += 3; // a aflat ceva
        adauga(scor, { tip: 'drum', carte: carte.id, x, y, r });
      }
    } else if (carte.k === 'rupt' && !stare.ruptAdv) {
      // îi rupe târnăcopul când e aproape de aur: îi ia o tură
      adauga(valoareDist(elAcum.min) * 0.6 * niv.atent + 1, { tip: 'rupt', carte: carte.id });
    } else if (carte.k === 'harta') {
      const necunoscute = [0, 1, 2].filter((i) => p[i] > 0 && p[i] < 1);
      if (necunoscute.length > 1) {
        // se uită la comoara la care ar ajunge cel mai repede
        const aj = ajunse(t, eu);
        const g = necunoscute.sort((a, b) => catMaiTrebuie(t, TINTE[a], aj) - catMaiTrebuie(t, TINTE[b], aj))[0];
        adauga(9, { tip: 'harta', carte: carte.id, g });
      }
    } else if (carte.k === 'surpare') {
      for (const { x, y } of locuriSurpare(t)) {
        const t2 = t.slice();
        t2[idx(x, y)] = null;
        adauga(castig(t2) - 3, { tip: 'surpare', carte: carte.id, x, y });
      }
    }
  }

  // aruncă cartea de care are cea mai puțină nevoie
  const valoare = (k) => ({ rupt: 7, harta: 3, surpare: 6, cruce: 8, T: 7, colt: 5, drept: 5, 'f-cruce': 3, 'f-T': 3 }[k] ?? 2);
  const deAruncat = stare.mana.slice().sort((a, b) => valoare(a.k) - valoare(b.k))[0];
  if (deAruncat) adauga(-1.5, { tip: 'arunca', carte: deAruncat.id });

  if (!variante.length) return null;
  const castigator = variante.find((v) => v.scor >= 10000);
  if (castigator && Math.random() > niv.nimereala / 2) return castigator.m;
  if (Math.random() < niv.nimereala) return alegeUnul(variante).m;
  variante.sort((a, b) => b.scor - a.scor);
  return variante[0].m;
}

// când se termină cărțile: câte cărți îi mai trebuiau jucătorului j până la aur
function distantaLaAur(t, j) {
  const g = TINTE.find((x) => t[idx(x.x, x.y)].aur);
  return catMaiTrebuie(t, g, ajunse(t, j));
}
