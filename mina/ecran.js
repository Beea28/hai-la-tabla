'use strict';
// Mina de aur – ecranul mare (și arbitrul): ține pachetul, mâinile și locul aurului,
// verifică fiecare mutare și arată pe TV doar ce e public.

const TURA_MS = 45000; // timp pentru o tură

const M = {
  faza: null, // sapa | final
  partida: '',
  tabla: [],
  pachet: [],
  maini: {}, // id jucător -> [{ id, k }]
  rupt: {}, // id jucător -> are târnăcopul rupt (stă tura următoare)
  harti: {}, // id jucător -> { indice comoară: e aur? } (ce a văzut pe hartă)
  sapat: {}, // id jucător -> câte cărți-tunel a pus
  tura: 0,
  nrTura: 0,
  ultima: null, // ultimul loc schimbat pe tablă { x, y }
  jurnal: [], // ultimele mutări, pe scurt
  dezvaluit: false,
};

Object.assign(JOC, {
  minJucatori: 2,
  maxJucatori: 2,
  cheieSalvare: 'mina-joc-v1',
  setari: {},
  laStart,
  continua,
  randeazaLateral: () => { if (M.faza) randeazaMina(); },
  stareJoc: () => (M.faza ? JSON.parse(JSON.stringify(M)) : null),
  reseteaza() {
    for (const b of $$('.buton-sari')) b.remove();
    M.faza = null;
    M.dezvaluit = false;
  },
  infoVedere(j, v) { if (M.faza) v.info = `${j === S.jucatori[0] ? '⬅️ intrarea din stânga' : 'intrarea din dreapta ➡️'}`; },
  descriereSalvare: (s) => `tura ${(s.joc.nrTura || 0) + 1}`,
});

const adversar = (j) => S.jucatori.find((x) => x !== j);
const indice = (j) => S.jucatori.indexOf(j); // 0 = intrarea din stânga, 1 = cea din dreapta
const mana = (j) => M.maini[j.id] || [];
const numeJ = (id) => jucator(id)?.nume || '?';
const culoareJ = (id) => jucator(id)?.culoare;

// ================= Ce se vede =================
let vazutUltima = '';

function randeazaMina() {
  const activ = M.faza === 'sapa' ? S.jucatori[M.tura] : null;
  const cheieUltima = M.ultima ? `${M.partida}:${M.ultima.n}:${M.ultima.x},${M.ultima.y}` : '';
  const animeaza = cheieUltima && cheieUltima !== vazutUltima;
  vazutUltima = cheieUltima;
  let html = '';
  for (let y = 0; y < RANDURI; y++) {
    for (let x = 0; x < COLOANE; x++) {
      const c = M.tabla[idx(x, y)];
      const nou = animeaza && M.ultima.x === x && M.ultima.y === y;
      if (!c) { html += `<div class="mn-loc gol ${nou ? 'surpat' : ''}"></div>`; continue; }
      const opt = c.tip === 'drum' ? { culoare: culoareJ(c.cine) }
        : c.tip === 'start' ? { culoare: S.jucatori[c.j]?.culoare, avatar: S.jucatori[c.j]?.avatar }
          : { dezvaluit: M.dezvaluit };
      html += `<div class="mn-loc ${nou ? 'nou' : ''} ${c.tip === 'tinta' && c.intoarsa && c.aur ? 'aur' : ''}">${svgCarte(c, opt)}</div>`;
    }
  }
  $('#mn-tabla').innerHTML = html;

  for (const [k, j] of [['st', S.jucatori[0]], ['dr', S.jucatori[1]]]) {
    const el = $('#mn-j-' + k);
    if (!j) { el.innerHTML = ''; continue; }
    const h = M.harti[j.id] || {};
    const vazute = Object.keys(h).map((i) => TINTE[i].nume);
    el.className = `mn-j ${j === activ ? 'activ' : ''} ${j.online ? '' : 'offline'}`;
    el.style.setProperty('--c', j.culoare);
    el.innerHTML = `
      <span class="av-cerc" style="--c:${j.culoare}">${j.avatar}</span>
      <span class="mn-nume">${esc(j.nume)}</span>
      ${j.bot ? `<span class="og-nivel">${(NIVELURI_MN[j.nivel] || NIVELURI_MN.greu).nume}</span>` : ''}
      ${j === activ ? '<span class="mn-eticheta">⛏️ la rând</span>' : ''}
      <div class="mn-tarnacop ${M.rupt[j.id] ? 'rupt' : ''}">${M.rupt[j.id] ? '💥 Stă o tură' : '⛏️ Sapă'}</div>
      <div class="mn-mana">${mana(j).map(() => '<i></i>').join('') || '<small>fără cărți</small>'}</div>
      <div class="mn-stat">🧱 a pus <b>${M.sapat[j.id] || 0}</b> ${M.sapat[j.id] === 1 ? 'carte' : 'cărți'}</div>
      ${vazute.length ? `<div class="mn-stat">🗺️ s-a uitat la comoara ${vazute.join(', ')}</div>` : ''}`;
  }
  $('#mn-pachet-nr').textContent = `${M.pachet.length} ${M.pachet.length === 1 ? 'carte' : 'cărți'} în pachet`;
  $('#mn-jurnal').innerHTML = M.jurnal.slice(-4).reverse().map((t, i) => `<li class="${i === 0 ? 'nou' : ''}">${t}</li>`).join('');
}

function timpBara(ms) {
  const i = $('#mn-timp');
  i.classList.remove('merge');
  void i.offsetWidth;
  if (ms) {
    i.style.animationDuration = ms + 'ms';
    i.classList.add('merge');
  }
}

// ce vede un jucător pe telefon
function vedere(j, extra = {}) {
  const a = adversar(j);
  return {
    tip: 'mina',
    partida: M.partida,
    tabla: tablaPublica(M.tabla),
    mana: mana(j).map((c) => ({ id: c.id, k: c.k })),
    harti: M.harti[j.id] || {},
    eu: indice(j),
    jucatori: S.jucatori.map((x) => ({ culoare: x.culoare, avatar: x.avatar })),
    rupt: !!M.rupt[j.id],
    adv: { nume: a.nume, avatar: a.avatar, culoare: a.culoare, rupt: !!M.rupt[a.id], carti: mana(a).length },
    culori: Object.fromEntries(S.jucatori.map((x) => [x.id, x.culoare])),
    pachet: M.pachet.length,
    ultima: M.ultima,
    randul: S.jucatori[M.tura]?.nume,
    randulMeu: false,
    ...extra,
  };
}

function trimiteTuturor(activ, extra = {}) {
  for (const j of S.jucatori) arata(j, vedere(j, j === activ ? { randulMeu: true, ...extra } : {}));
}

function noteaza(text) {
  M.jurnal.push(text);
  if (M.jurnal.length > 12) M.jurnal.shift();
}

// ================= Desfășurarea jocului =================
async function laStart() {
  M.partida = Math.random().toString(36).slice(2, 10);
  M.tabla = tablaNoua(aleator(3));
  M.pachet = amesteca(pachetMina());
  M.maini = {};
  M.rupt = {};
  M.harti = {};
  M.sapat = {};
  for (const j of S.jucatori) {
    M.maini[j.id] = M.pachet.splice(0, MANA_MINA);
    M.rupt[j.id] = false;
    M.harti[j.id] = {};
    M.sapat[j.id] = 0;
  }
  M.tura = 0;
  M.nrTura = 0;
  M.ultima = null;
  M.jurnal = [];
  M.dezvaluit = false;
  M.faza = 'sapa';
  randeazaMina();
  aratTuturor((j) => vedere(j));
  salveaza();
  SUNET.fanfara();
  await anunt({
    emoji: '⛏️',
    titlu: 'Începe săpatul!',
    text: `Fiecare sapă de la intrarea lui spre cele 3 comori din mijloc. Doar una are aur! ${nh(S.jucatori[0])} sapă din stânga și începe, ${nh(S.jucatori[1])} sapă din dreapta.`,
    durata: 4200,
  });
  await sapa();
}

async function continua(s) {
  Object.assign(M, s);
  M.dezvaluit = false;
  randeazaMina();
  banner('');
  await asteaptaReconectare();
  await sapa();
}

async function sapa() {
  while (S.faza === 'joc' && M.faza === 'sapa') {
    const j = S.jucatori[M.tura];
    salveaza();
    let castig = false;
    if (mana(j).length || M.rupt[j.id]) {
      try {
        castig = await tura(j);
      } catch (e) {
        console.error(e);
      }
    }
    if (S.faza !== 'joc') return;
    if (castig) return terminaJoc(j);
    M.nrTura++;
    if (S.jucatori.every((x) => !mana(x).length)) return terminaJoc(await celMaiAproape());
    M.tura = 1 - M.tura;
  }
}

let asteptTura = false;

// s-au terminat cărțile: câștigă cine a ajuns cu tunelul mai aproape de aur
async function celMaiAproape() {
  const [a, b] = S.jucatori;
  const da = distantaLaAur(M.tabla, 0);
  const db = distantaLaAur(M.tabla, 1);
  const cat = (n) => (n >= 99 ? 'tunelul nu mai poate ajunge la aur' : n === 1 ? 'îi mai trebuia o carte' : `îi mai trebuiau ${n} cărți`);
  const rez = da < db ? a : db < da ? b : 'egal';
  await anunt({
    emoji: '📦',
    titlu: 'S-au terminat cărțile!',
    text: `Nimeni n-a ajuns la aur. Câștigă cine a ajuns mai aproape.<br>${nh(a)}: ${cat(da)}<br>${nh(b)}: ${cat(db)}`,
    durata: 5200,
    stil: 'mov',
  });
  return rez;
}

// întoarce true dacă j a ajuns la aur
async function tura(j) {
  if (M.rupt[j.id]) {
    // are târnăcopul rupt: stă tura asta
    M.rupt[j.id] = false;
    noteaza(`${nh(j)} a stat o tură 💥`);
    randeazaMina();
    trimiteTuturor(null);
    await anunt({ emoji: '💥', titlu: `${nh(j)} stă o tură`, text: 'Are târnăcopul rupt. Data viitoare sapă din nou.', durata: 2400 });
    return false;
  }
  randeazaMina();
  banner(`⛏️ Rândul lui ${nh(j)}`);
  const sfarsit = Date.now() + TURA_MS;
  timpBara(TURA_MS);
  trimiteTuturor(j, { durata: TURA_MS, sfarsit });
  const sari = butonSari('⏭ Sari peste tura lui');
  sari.apasat.then(() => opresteAscultarea(null));
  let act;
  if (j.bot) {
    banner(`${nh(j)} se gândește… 🤔`);
    await pauza(d(1500));
    act = valideaza(j, decizieMina(stareCalculator(j), j.nivel));
  } else {
    asteptTura = true;
    act = await asculta((x, m, fin) => {
      if (x !== j || m.t !== 'actiune' || !eCheie(x, m)) return;
      const r = valideaza(j, m);
      if (r) fin(r);
    }, j.online ? TURA_MS : 10000);
    asteptTura = false;
  }
  sari.scoate();
  timpBara(0);
  if (!act) {
    // a expirat timpul: aruncă la întâmplare o carte, ca jocul să meargă mai departe
    const c = alegeUnul(mana(j));
    act = { tip: 'arunca', carte: c, timp: true };
  }
  scoateDinMana(j, act.carte);
  let castig = false;
  if (act.tip === 'drum') castig = await pune(j, act);
  else if (act.tip === 'rupt') await rupe(j);
  else if (act.tip === 'harta') await harta(j, act);
  else if (act.tip === 'surpare') await surpa(j, act);
  else await arunca(j, act);
  if (!castig && M.pachet.length) mana(j).push(M.pachet.pop());
  randeazaMina();
  if (!castig) trimiteTuturor(null);
  return castig;
}

function scoateDinMana(j, c) {
  M.maini[j.id] = mana(j).filter((x) => x !== c);
}

// ce știe calculatorul: tabla publică, mâna lui și ce a văzut pe hartă
function stareCalculator(j) {
  return {
    tabla: tablaPublica(M.tabla),
    mana: mana(j),
    eu: indice(j),
    ruptAdv: !!M.rupt[adversar(j).id],
    cunoscute: M.harti[j.id] || {},
  };
}

// verifică o mutare trimisă de telefon (sau de calculator); întoarce mutarea curată sau null
function valideaza(j, m) {
  if (!m) return null;
  const carte = mana(j).find((c) => c.id === m.carte);
  if (!carte) return null;
  const tip = TIPURI[carte.k];
  if (m.tip === 'arunca') return { tip: 'arunca', carte };
  if (m.tip === 'drum') {
    if (!tip.drum) return null;
    const x = m.x | 0;
    const y = m.y | 0;
    const r = ((m.r | 0) % 4 + 4) % 4;
    if (!sePoatePune(M.tabla, x, y, roteste(tip.drum, r), legaturi(M.tabla, carte.k, indice(j)))) return null;
    return { tip: 'drum', carte, x, y, r };
  }
  if (m.tip !== carte.k) return null;
  if (m.tip === 'rupt') return M.rupt[adversar(j).id] ? null : { tip: 'rupt', carte };
  if (m.tip === 'harta') {
    const g = m.g | 0;
    const c = TINTE[g] && M.tabla[idx(TINTE[g].x, TINTE[g].y)];
    if (!c || c.intoarsa) return null;
    return { tip: 'harta', carte, g };
  }
  if (m.tip === 'surpare') {
    const x = m.x | 0;
    const y = m.y | 0;
    if (!inTabla(x, y) || M.tabla[idx(x, y)]?.tip !== 'drum') return null;
    return { tip: 'surpare', carte, x, y };
  }
  return null;
}

async function pune(j, { carte, x, y, r }) {
  const intoarse = puneDrum(M.tabla, x, y, carte.k, r, j.id);
  M.sapat[j.id] = (M.sapat[j.id] || 0) + 1;
  M.ultima = { x, y, n: M.nrTura };
  const tip = TIPURI[carte.k];
  noteaza(`${nh(j)} a pus ${tip.fund ? 'o fundătură 🚧' : 'un tunel'}`);
  randeazaMina();
  SUNET.carte();
  for (const c of intoarse) {
    const g = TINTE[c.i];
    if (c.aur) {
      noteaza(`${nh(j)} a găsit aurul! 💰`);
      randeazaMina();
      await anunt({ emoji: '💰', titlu: 'AUR!', text: `${nh(j)} a ajuns la comoara ${g.nume} și a găsit aurul!`, durata: 3800, stil: 'galben', sunet: SUNET.bun });
      return true;
    }
    noteaza(`Comoara ${g.nume}: doar piatră 🪨`);
    randeazaMina();
    await anunt({ emoji: '🪨', titlu: 'Doar piatră…', text: `Comoara ${g.nume} nu are aur. Săpați mai departe!`, durata: 2800, stil: 'mov', sunet: SUNET.rau });
  }
  if (!intoarse.length) await pauza(d(900));
  return false;
}

async function rupe(j) {
  const a = adversar(j);
  M.rupt[a.id] = true;
  noteaza(`${nh(j)} i-a rupt târnăcopul lui ${nh(a)} 💥`);
  randeazaMina();
  await anunt({ emoji: '💥', titlu: 'Târnăcop rupt!', text: `${nh(j)} i-a rupt târnăcopul lui ${nh(a)}, care stă tura următoare.`, durata: 3000, stil: 'rosu', sunet: SUNET.rau });
}

async function harta(j, { g }) {
  const c = M.tabla[idx(TINTE[g].x, TINTE[g].y)];
  M.harti[j.id] = { ...M.harti[j.id], [g]: !!c.aur };
  noteaza(`${nh(j)} s-a uitat pe hartă la comoara ${TINTE[g].nume} 🗺️`);
  randeazaMina();
  // doar el vede ce e acolo, pe telefon
  arata(j, vedere(j, { harta: { g, aur: !!c.aur } }));
  SUNET.carte();
  await anunt({ emoji: '🗺️', titlu: `${nh(j)} se uită pe hartă`, text: `Vede în secret ce e sub comoara ${TINTE[g].nume}. Fii atent unde sapă de acum!`, durata: 3200 });
}

async function surpa(j, { x, y }) {
  M.tabla[idx(x, y)] = null;
  M.ultima = { x, y, n: M.nrTura };
  noteaza(`${nh(j)} a surpat o bucată de tunel 💣`);
  randeazaMina();
  SUNET.rau();
  await anunt({ emoji: '💣', titlu: 'Surpare!', text: `${nh(j)} a aruncat în aer o carte-tunel.`, durata: 2600, stil: 'rosu' });
}

async function arunca(j, { timp }) {
  noteaza(`${nh(j)} ${timp ? 'n-a mutat la timp și a aruncat' : 'a aruncat'} o carte 🗑️`);
  randeazaMina();
  if (timp) await anunt({ emoji: '⏰', titlu: `${nh(j)} n-a mutat la timp`, text: 'A aruncat o carte la întâmplare.', durata: 2000 });
  else await pauza(d(900));
}

async function terminaJoc(rez) {
  if (S.faza !== 'joc') return;
  M.dezvaluit = true;
  M.faza = 'final';
  randeazaMina();
  const gasit = rez !== 'egal' && M.tabla.some((c) => c && c.tip === 'tinta' && c.aur && c.intoarsa);
  banner(rez === 'egal' ? '🤝 Egalitate: amândoi la fel de aproape de aur' : gasit ? `🏆 ${nh(rez)} a găsit aurul!` : `🏆 ${nh(rez)} a ajuns mai aproape de aur!`);
  aratTuturor((j) => ({ tip: 'asteapta', emoji: rez === 'egal' ? '🤝' : rez === j ? '💰' : '⛏️', titlu: rez === 'egal' ? 'Egalitate!' : rez === j ? 'Ai câștigat!' : `A câștigat ${rez.nume}`, text: 'Uită-te pe ecranul mare 👀' }));
  SUNET.fanfara();
  await pauza(d(rez === 'egal' ? 4500 : 3500));
  const text = (j) => (j === rez && gasit ? '💰 a găsit aurul' : `a pus ${M.sapat[j.id] || 0} ${M.sapat[j.id] === 1 ? 'carte' : 'cărți'}`);
  const clasament = rez === 'egal'
    ? S.jucatori.map((j) => ({ j, loc: 1, text: text(j) }))
    : [{ j: rez, loc: 1, text: text(rez) }, { j: adversar(rez), loc: 2, text: text(adversar(rez)) }];
  finalJoc(clasament);
}

// ================= Pornire =================
JOC.etichetaBot = (j) => `calculator · ${(NIVELURI_MN[j.nivel] || NIVELURI_MN.greu).nume}`;
$('#butoane-bot').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-nivel]');
  if (!b || !NIVELURI_MN[b.dataset.nivel]) return;
  if (S.jucatori.length < JOC.maxJucatori && !S.jucatori.some((j) => j.bot)) adaugaBot('Calculatorul', '🤖', b.dataset.nivel);
});
// cine e singur poate adăuga (sau scoate) calculatorul și de pe telefon
const botul = () => S.jucatori.find((j) => j.bot);
JOC.infoLobby = (j, v) => {
  const b = botul();
  v.bot = b ? { nume: b.nume, nivel: (NIVELURI_MN[b.nivel] || NIVELURI_MN.greu).nume } : null;
  v.loc = !b && S.jucatori.length < JOC.maxJucatori;
};
JOC.mesaj = (j, m) => {
  if (m.t !== 'calculator') return false;
  if (S.faza !== 'lobby' || j.id !== S.vipId) return true;
  const b = botul();
  if (m.scoate) {
    if (b) scoateJucator(b.id);
  } else if (!b && NIVELURI_MN[m.nivel] && S.jucatori.length < JOC.maxJucatori) {
    adaugaBot('Calculatorul', '🤖', m.nivel);
  }
  return true;
};
JOC.randeazaSetari = () => {
  const blocat = S.jucatori.some((j) => j.bot) || S.jucatori.length >= JOC.maxJucatori;
  for (const b of $$('#butoane-bot button')) b.disabled = blocat;
};
$('#carti-lobby').innerHTML = Object.entries(TIPURI).filter(([k]) => !k.startsWith('f-') || k === 'f-T').map(([k, t]) => (t.drum
  ? `<div class="mn-leg"><span class="mn-leg-carte">${svgDinMana(k)}</span><small>${t.fund ? 'Fundătură' : t.nume}</small></div>`
  : `<div class="mn-leg"><span class="mn-leg-carte act">${t.emoji}</span><small>${t.nume}</small></div>`)).join('');
$('#buton-carti').addEventListener('click', () => {
  $('#final').hidden = true;
  const b = butonSari('🏆 Înapoi la final');
  b.apasat.then(() => {
    b.scoate();
    if (S.faza === 'final') $('#final').hidden = false;
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key === ' ' && asteptTura) {
    e.preventDefault();
    opresteAscultarea(null);
  }
});
pornesteEcranul();
