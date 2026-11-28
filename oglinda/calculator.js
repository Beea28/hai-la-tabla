'use strict';
// Oglinda: cum joacă calculatorul. Joacă cinstit: știe doar cărțile lui, cărțile deschise ale
// adversarului și ce s-a întâmplat în istoric (răspunsurile, ghicirile greșite, schimburile).
//
// 1. Face lista tuturor mâinilor pe care le-ar putea avea adversarul și păstrează doar
//    mâinile care se potrivesc cu toate răspunsurile date de el de la ultimul lui schimb.
// 2. Dacă o carte apare în (aproape) toate mâinile posibile, o ghicește.
// 3. Altfel pune întrebarea care împarte cel mai bine mâinile posibile (îi aduce cea mai multă
//    informație). Dacă nu mai are întrebări, ghicește cartea cea mai probabilă.

// nivelurile: cât de des alege la nimereală și cât de sigur trebuie să fie ca să ghicească
const NIVELURI_OG = {
  usor: { nume: 'Ușor', text: 'mai alege la nimereală', nimereala: 0.5, prag: 0.55 },
  mediu: { nume: 'Mediu', text: 'se mai grăbește', nimereala: 0.2, prag: 0.7 },
  greu: { nume: 'Greu', text: 'socotește tot', nimereala: 0, prag: 0.85 },
};

function combinari(arr, k, start = 0, acum = [], out = []) {
  if (acum.length === k) {
    out.push(acum.slice());
    return out;
  }
  for (let i = start; i <= arr.length - (k - acum.length); i++) {
    acum.push(arr[i]);
    combinari(arr, k, i + 1, acum, out);
    acum.pop();
  }
  return out;
}

// st = { eu: [{c,v,deschisa}], adv: [{c,v}|null] (null = ascunsă), istoric, idEu, idAdv, folosiri }
// Întoarce mâinile posibile ale adversarului, fiecare cu o pondere (cât de probabilă e).
// Ce s-a aflat după ultimul lui schimb e sigur: o mână care nu se potrivește e exclusă.
// Ce s-a aflat înainte de un schimb poate să nu mai fie adevărat (s-a schimbat o carte),
// deci o mână care nu se potrivește doar devine mai puțin probabilă.
function mainiPosibile(st) {
  const cunoscute = new Set(st.eu.map(idCarte));
  const deschiseAdv = st.adv.filter(Boolean);
  for (const k of deschiseAdv) cunoscute.add(idCarte(k));
  const ascunse = st.adv.filter((k) => !k).length;
  const pool = pachetComplet().filter((k) => !cunoscute.has(idCarte(k)));
  // câte schimburi a făcut adversarul după fiecare moment din istoric
  const schimbariDupa = [];
  let sch = 0;
  for (let i = st.istoric.length - 1; i >= 0; i--) {
    schimbariDupa[i] = sch;
    if (st.istoric[i].tip === 'schimb' && st.istoric[i].cine === st.idAdv) sch++;
  }
  const fapte = [];
  st.istoric.forEach((e, i) => {
    const vechi = schimbariDupa[i]; // 0 = încă adevărat sigur
    if (e.tip === 'intrebare' && e.raspunsuri[st.idAdv] != null) {
      const q = INTREBARI.find((x) => x.id === e.q);
      fapte.push({ vechi, potrivit: (mana) => q.raspuns(mana, e.p) === e.raspunsuri[st.idAdv] });
    } else if (e.tip === 'ghicire' && e.cine === st.idEu && !e.ok) {
      const id = idCarte(e.carte);
      fapte.push({ vechi, potrivit: (mana) => !mana.some((k) => idCarte(k) === id) });
    }
  });
  const sigure = fapte.filter((f) => f.vechi === 0);
  const nesigure = fapte.filter((f) => f.vechi > 0);
  const maini = [];
  for (const ascunsele of combinari(pool, ascunse)) {
    const mana = [...ascunsele, ...deschiseAdv];
    if (!sigure.every((f) => f.potrivit(mana))) continue;
    let pondere = 1;
    for (const f of nesigure) if (!f.potrivit(mana)) pondere *= f.vechi === 1 ? 0.2 : 0.5;
    maini.push({ ascunse: ascunsele, mana, pondere });
  }
  // dacă ceva nu se leagă (n-ar trebui), măcar nu se blochează
  if (!maini.length) for (const a of combinari(pool, ascunse)) maini.push({ ascunse: a, mana: [...a, ...deschiseAdv], pondere: 1 });
  return maini;
}

function decizieCalculator(st, nivel = 'greu') {
  const N = NIVELURI_OG[nivel] || NIVELURI_OG.greu;
  if (Math.random() < N.nimereala) return mutareLaNimereala(st);
  const maini = mainiPosibile(st);
  const total = maini.reduce((s, m) => s + m.pondere, 0) || 1;
  const frecv = new Map();
  for (const m of maini) for (const k of m.ascunse) frecv.set(idCarte(k), (frecv.get(idCarte(k)) || 0) + m.pondere);
  let cea = null;
  let max = 0;
  for (const [id, f] of frecv) {
    if (f > max || (f === max && Math.random() < 0.5)) { max = f; cea = id; }
  }
  const sigur = max / total;
  const carte = cea ? { c: cea.replace(/\d/, ''), v: +cea.slice(-1) } : null;
  if (carte && sigur >= N.prag) return { tip: 'ghicire', ...carte };

  // cea mai bună întrebare: după răspuns rămân cât mai puține mâini posibile (în medie)
  let best = null;
  let bestScor = Infinity;
  for (const q of INTREBARI) {
    if ((st.folosiri[q.id] || 0) >= FOLOSIRI) continue;
    const parametri = q.param === 'culoare' ? CULORI_CARTI.map((c) => c.id) : q.param === 'valoare' ? [1, 2, 3, 4, 5] : [null];
    for (const p of parametri) {
      const grupe = new Map();
      for (const m of maini) {
        const r = q.raspuns(m.mana, p);
        grupe.set(r, (grupe.get(r) || 0) + m.pondere);
      }
      let scor = 0;
      for (const g of grupe.values()) scor += (g * g) / total;
      scor += Math.random() * 0.001 * total; // la egalitate, alege la întâmplare
      if (scor < bestScor) { bestScor = scor; best = { tip: 'intrebare', q: q.id, p }; }
    }
  }
  // dacă întrebarea nu mai aduce nimic nou (sau nu mai are întrebări), ghicește
  if (!best || bestScor >= total * 0.97) return carte ? { tip: 'ghicire', ...carte } : best;
  return best;
}

// o mutare „ca un începător”: o întrebare oarecare sau o ghicire oarecare (dar nu o carte știută)
function mutareLaNimereala(st) {
  const qs = INTREBARI.filter((q) => (st.folosiri[q.id] || 0) < FOLOSIRI);
  if (qs.length && Math.random() < 0.6) {
    const q = alegeUnul(qs);
    const p = q.param === 'culoare' ? alegeUnul(CULORI_CARTI).id : q.param === 'valoare' ? 1 + aleator(5) : null;
    return { tip: 'intrebare', q: q.id, p };
  }
  const stiute = new Set([...st.eu.map(idCarte), ...st.adv.filter(Boolean).map(idCarte)]);
  const k = alegeUnul(pachetComplet().filter((x) => !stiute.has(idCarte(x))));
  return { tip: 'ghicire', c: k.c, v: k.v };
}
