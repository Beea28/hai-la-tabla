'use strict';
// Oglinda – ecranul mare (și arbitrul): ține ambele mâini, răspunde la întrebări,
// verifică ghicirile și arată pe TV doar ce e public.

const TURA_MS = 45000; // timp pentru o tură
const SLOT_MS = 20000; // timp ca adversarul să aleagă ce carte se deschide după o ghicire greșită

const O = {
  faza: null, // lupta
  partida: '',
  pachet: [], // cărțile rămase, cu fața în jos
  maini: {}, // id jucător -> [{ c, v, deschisa }]
  folosiri: {}, // id jucător -> { tip întrebare: de câte ori }
  istoric: [],
  starter: 0, // cine a început (indice în S.jucatori)
  tura: 0,
  nrTura: 0,
  bonus: false, // tura în plus pentru al doilea jucător, dacă primul a terminat
  dezvaluit: false,
};

Object.assign(JOC, {
  minJucatori: 2,
  maxJucatori: 2,
  cheieSalvare: 'oglinda-joc-v1',
  setari: {},
  laStart,
  continua,
  randeazaLateral: () => { if (O.faza) randeazaMasa(); },
  stareJoc: () => (O.faza ? JSON.parse(JSON.stringify(O)) : null),
  reseteaza() {
    for (const b of $$('.buton-sari')) b.remove();
    O.faza = null;
    O.dezvaluit = false;
  },
  infoVedere(j, v) { if (O.faza) v.info = `🔍 ${deschise(adversar(j))}/${MANA}`; },
  descriereSalvare: (s) => `tura ${(s.joc.nrTura || 0) + 1}`,
});

const adversar = (j) => S.jucatori.find((x) => x !== j);
const mana = (j) => O.maini[j.id] || [];
const deschise = (j) => mana(j).filter((k) => k.deschisa).length;
const numeJ = (id) => jucator(id)?.nume || '?';

// ================= Ce se vede =================
function carteHtml(k, cls = '') {
  const col = culoareCarte(k.c);
  const n = numeCarte(k);
  return `<div class="carte-og ${cls}" style="--k:${col.culoare}">
    <span class="co-v">${k.v}</span><span class="co-e">${n.emoji}</span><span class="co-n">${esc(n.nume)}</span><span class="co-cat">${col.nume}</span>
  </div>`;
}
const spateHtml = (cls = '') => `<div class="carte-og spate ${cls}"><span>🪞</span></div>`;

// ținem minte ce era deja pe ecran, ca să animăm doar cărțile abia deschise și rândul nou din istoric
let vazute = new Set();
let istoricVazut = 0;

function randeazaMasa() {
  const activ = O.faza ? S.jucatori[O.tura] : null;
  const acum = new Set();
  const cheieCarte = (j, i, k) => `${O.partida}:${j.id}:${i}:${k.c}${k.v}`;
  $('#og-jucatori').innerHTML = S.jucatori.map((j) => {
    const a = adversar(j);
    const f = O.folosiri[j.id] || {};
    return `<div class="og-j ${j === activ && S.faza === 'joc' ? 'activ' : ''} ${j.online ? '' : 'offline'}" style="--c:${j.culoare}">
      <div class="og-cap">
        <span class="av-cerc" style="--c:${j.culoare}">${j.avatar}</span>
        <span class="og-nume">${esc(j.nume)}</span>
        ${j.bot ? `<span class="og-nivel">${(NIVELURI_OG[j.nivel] || NIVELURI_OG.greu).nume}</span>` : ''}
        ${j === activ && S.faza === 'joc' ? '<span class="og-eticheta">🪞 la rând</span>' : ''}
        <span class="og-scor">a descoperit <b>${a ? deschise(a) : 0}/${MANA}</b></span>
      </div>
      <div class="og-carti">${mana(j).map((k, i) => {
        if (!k.deschisa) return O.dezvaluit ? carteHtml(k, 'dezvaluita') : spateHtml();
        const ch = cheieCarte(j, i, k);
        acum.add(ch);
        return carteHtml(k, vazute.has(ch) ? 'deschisa' : 'deschisa noua');
      }).join('')}</div>
      <div class="og-folosiri">${INTREBARI.map((q) => `<span class="${(f[q.id] || 0) >= FOLOSIRI ? 'gata' : ''}" title="${esc(q.text(q.param === 'culoare' ? 'fructe' : 3))}">${eticheta(q)} ${'●'.repeat(FOLOSIRI - (f[q.id] || 0))}${'○'.repeat(f[q.id] || 0)}</span>`).join('')}</div>
    </div>`;
  }).join('');
  vazute = acum;
  $('#og-pachet-nr').textContent = `${O.pachet.length} ${O.pachet.length === 1 ? 'carte' : 'cărți'} în pachet`;
  const nou = O.istoric.length > istoricVazut;
  istoricVazut = O.istoric.length;
  $('#og-istoric').innerHTML = O.istoric.slice().reverse().map((e, i) => {
    const d = descrieIstoric(e, numeJ);
    return `<li class="${nou && i === 0 ? 'nou' : ''}"><span class="oi-e">${d.emoji}</span><span class="oi-t">${esc(d.text)}${d.raspuns ? `<b>${esc(d.raspuns)}</b>` : ''}</span></li>`;
  }).join('') || '<li class="gol">Încă nimic. Prima întrebare apare aici.</li>';
}

function eticheta(q) {
  return { cate: 'Câte?', are: 'Valoare?', suma: 'Sumă?', peste3: '>3?', maxim: 'Maxim?' }[q.id];
}

function timpBara(ms) {
  const i = $('#og-timp');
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
    tip: 'oglinda',
    partida: O.partida,
    mana: mana(j).map(({ c, v, deschisa }) => ({ c, v, deschisa })),
    adv: { nume: a.nume, carti: mana(a).map((k) => (k.deschisa ? { c: k.c, v: k.v } : null)) },
    folosiri: O.folosiri[j.id] || {},
    pachet: O.pachet.length,
    nume: Object.fromEntries(S.jucatori.map((x) => [x.id, x.nume])),
    istoric: O.istoric.slice(-40),
    randul: S.jucatori[O.tura].nume,
    randulMeu: false,
    ...extra,
  };
}

function trimiteTuturor(activ, extra = {}) {
  for (const j of S.jucatori) arata(j, vedere(j, j === activ ? { randulMeu: true, ...extra } : {}));
}

// ================= Desfășurarea jocului =================
async function laStart() {
  O.partida = Math.random().toString(36).slice(2, 10);
  O.pachet = amesteca(pachetComplet());
  O.maini = {};
  O.folosiri = {};
  for (const j of S.jucatori) {
    O.maini[j.id] = O.pachet.splice(0, MANA).map((k) => ({ ...k, deschisa: false }));
    O.folosiri[j.id] = {};
  }
  O.istoric = [];
  O.starter = 0; // ordinea jucătorilor e deja amestecată
  O.tura = 0;
  O.nrTura = 0;
  O.bonus = false;
  O.dezvaluit = false;
  O.faza = 'lupta';
  randeazaMasa();
  aratTuturor((j) => vedere(j));
  salveaza();
  SUNET.fanfara();
  await anunt({
    emoji: '🪞',
    titlu: 'Începe Oglinda!',
    text: `Fiecare are ${MANA} cărți secrete pe telefon. Începe ${nh(S.jucatori[0])}.`,
    durata: 3500,
  });
  await lupta();
}

async function continua(s) {
  Object.assign(O, s);
  O.dezvaluit = false;
  randeazaMasa();
  banner('');
  await asteaptaReconectare();
  await lupta();
}

async function lupta() {
  while (S.faza === 'joc') {
    const j = S.jucatori[O.tura];
    salveaza();
    try {
      await tura(j);
    } catch (e) {
      console.error(e);
    }
    if (S.faza !== 'joc') return;
    O.nrTura++;
    const rez = verificaFinal(j);
    if (rez) return terminaJoc(rez);
    if (O.bonus && j === S.jucatori[O.starter]) {
      const o = adversar(j);
      await anunt({ emoji: '⏳', titlu: `${nh(j)} a descoperit tot!`, text: `${nh(o)} mai are o ultimă tură ca să egaleze.`, durata: 3000, stil: 'mov' });
    }
    O.tura = 1 - O.tura;
  }
}

// cine a câștigat (jucătorul, 'egal' sau null dacă jocul continuă)
function verificaFinal(jucatorTura) {
  const s = S.jucatori[O.starter];
  const o = adversar(s);
  const gataS = deschise(o) === MANA; // cel care a început a descoperit tot
  const gataO = deschise(s) === MANA;
  if (O.bonus) return gataO ? 'egal' : s;
  if (gataS && gataO) return 'egal';
  if (gataO) return o;
  if (gataS) {
    if (jucatorTura === s) {
      O.bonus = true; // celălalt mai primește o tură
      return null;
    }
    return s;
  }
  return null;
}

let asteptTura = false;

async function tura(j) {
  const a = adversar(j);
  randeazaMasa();
  banner(`🪞 Rândul lui ${nh(j)}${O.bonus ? ' · ultima tură!' : ''}`);
  const sfarsit = Date.now() + TURA_MS;
  timpBara(TURA_MS);
  trimiteTuturor(j, { durata: TURA_MS, sfarsit, ultima: O.bonus });
  const sari = butonSari('⏭ Sari peste tura lui');
  sari.apasat.then(() => opresteAscultarea(null));
  let act;
  if (j.bot) {
    // calculatorul „se gândește” puțin, ca să se vadă ce face
    banner(`🤖 ${nh(j)} se gândește…`);
    await pauza(d(1600));
    act = valideaza(j, decizieCalculator(stareCalculator(j), j.nivel));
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
    O.istoric.push({ tip: 'timp', cine: j.id });
    randeazaMasa();
    await anunt({ emoji: '⏰', titlu: `${nh(j)} n-a făcut nimic`, text: 'Tura trece la celălalt.', durata: 1800 });
    return;
  }
  if (act.tip === 'intrebare') await intrebare(j, a, act);
  else if (act.tip === 'ghicire') await ghicire(j, a, act);
  else await schimb(j, act);
}

// ce știe calculatorul: doar mâna lui și ce e public
function stareCalculator(j) {
  const a = adversar(j);
  return {
    eu: mana(j),
    adv: mana(a).map((k) => (k.deschisa ? { c: k.c, v: k.v } : null)),
    istoric: O.istoric,
    idEu: j.id,
    idAdv: a.id,
    folosiri: O.folosiri[j.id] || {},
  };
}

function valideaza(j, m) {
  if (!m) return null;
  if (m.tip === 'intrebare') {
    const q = INTREBARI.find((x) => x.id === m.q);
    if (!q || !paramValid(q, m.p)) return null;
    if ((O.folosiri[j.id][q.id] || 0) >= FOLOSIRI) return null;
    return { tip: 'intrebare', q, p: q.param === 'valoare' ? +m.p : q.param ? m.p : null };
  }
  if (m.tip === 'ghicire') {
    const v = +m.v;
    if (!CULORI_CARTI.some((c) => c.id === m.c) || !(v >= 1 && v <= 5)) return null;
    if (mana(adversar(j)).some((k) => k.deschisa && k.c === m.c && k.v === v)) return null; // deja deschisă
    return { tip: 'ghicire', c: m.c, v };
  }
  if (m.tip === 'schimb') {
    const i = m.i | 0;
    if (!O.pachet.length || !mana(j)[i] || mana(j)[i].deschisa) return null;
    return { tip: 'schimb', i };
  }
  return null;
}

async function intrebare(j, a, { q, p }) {
  O.folosiri[j.id][q.id] = (O.folosiri[j.id][q.id] || 0) + 1;
  const raspunsuri = { [j.id]: q.raspuns(mana(j), p), [a.id]: q.raspuns(mana(a), p) };
  O.istoric.push({ tip: 'intrebare', cine: j.id, q: q.id, p, raspunsuri });
  randeazaMasa();
  trimiteTuturor(null);
  SUNET.carte();
  await anunt({
    emoji: '🪞',
    titlu: `„${esc(q.text(p))}”`,
    text: `întreabă ${nh(j)}. Răspund amândoi:`,
    extra: `<div class="og-raspunsuri">${[j, a].map((x) => `<div style="--c:${x.culoare}"><span>${x.avatar} ${esc(x.nume)}</span><b>${esc(raspunsuri[x.id])}</b></div>`).join('')}</div>`,
    durata: 4200,
    stil: 'mov',
  });
}

async function ghicire(j, a, { c, v }) {
  const n = numeCarte({ c, v });
  const i = mana(a).findIndex((k) => !k.deschisa && k.c === c && k.v === v);
  if (i >= 0) {
    mana(a)[i].deschisa = true;
    O.istoric.push({ tip: 'ghicire', cine: j.id, carte: { c, v }, ok: true });
    randeazaMasa();
    trimiteTuturor(null);
    await anunt({ emoji: '🎯', titlu: 'Ghicit!', text: `${nh(j)} a găsit ${n.emoji} <b>${esc(n.nume)}</b> la ${nh(a)}.`, extra: carteHtml({ c, v }, 'mare'), durata: 3200, stil: 'verde', sunet: SUNET.bun });
    return;
  }
  // greșit: adversarul alege (pe nevăzute) care carte a ghicitorului se deschide
  await anunt({ emoji: '❌', titlu: 'Greșit!', text: `${nh(a)} nu are ${n.emoji} <b>${esc(n.nume)}</b>. Acum ${nh(a)} alege o carte de-a lui ${nh(j)} care se deschide.`, durata: 2800, stil: 'rosu', sunet: SUNET.rau });
  const ascunse = mana(j).map((k, x) => (k.deschisa ? -1 : x)).filter((x) => x >= 0);
  let idx = ascunse[0];
  if (ascunse.length > 1 && a.bot) {
    await pauza(d(1200)); // calculatorul alege și el pe nevăzute
    idx = alegeUnul(ascunse);
  } else if (ascunse.length > 1) {
    banner(`${nh(a)} alege ce carte a lui ${nh(j)} se deschide`);
    const sfarsit = Date.now() + SLOT_MS;
    timpBara(SLOT_MS);
    arata(a, { ...vedere(a), tip: 'alege-slot', cine: j.nume, sloturi: mana(j).map((k) => (k.deschisa ? { c: k.c, v: k.v } : null)), durata: SLOT_MS, sfarsit });
    arata(j, vedere(j, { asteapta: `${a.nume} alege ce carte de-a ta se deschide…` }));
    const ales = await asculta((x, m, fin) => {
      if (x === a && m.t === 'slot' && eCheie(x, m) && ascunse.includes(m.i)) fin(m.i);
    }, a.online ? SLOT_MS : 4000);
    timpBara(0);
    idx = ales ?? alegeUnul(ascunse);
  }
  if (idx == null) return;
  mana(j)[idx].deschisa = true;
  const d = mana(j)[idx];
  O.istoric.push({ tip: 'ghicire', cine: j.id, carte: { c, v }, ok: false, deschisa: { c: d.c, v: d.v } });
  randeazaMasa();
  trimiteTuturor(null);
  const dn = numeCarte(d);
  await anunt({ emoji: '👁️', titlu: `Se deschide o carte de-a lui ${nh(j)}`, text: `${dn.emoji} <b>${esc(dn.nume)}</b>`, extra: carteHtml(d, 'mare'), durata: 3000 });
}

async function schimb(j, { i }) {
  const noua = O.pachet.pop();
  mana(j)[i] = { ...noua, deschisa: false }; // cartea veche iese din joc, cu fața în jos
  O.istoric.push({ tip: 'schimb', cine: j.id });
  randeazaMasa();
  trimiteTuturor(null);
  SUNET.carte();
  await anunt({ emoji: '🔄', titlu: `${nh(j)} a schimbat o carte`, text: `A aruncat-o cu fața în jos și a tras alta din pachet. Mai sunt ${O.pachet.length} în pachet.`, durata: 2800 });
}

async function terminaJoc(rez) {
  if (S.faza !== 'joc') return;
  O.dezvaluit = true;
  O.faza = 'final';
  randeazaMasa();
  banner(rez === 'egal' ? '🤝 Egalitate! Iată toate cărțile' : `🏆 ${nh(rez)} a descoperit tot! Iată toate cărțile`);
  aratTuturor((j) => ({ tip: 'asteapta', emoji: rez === 'egal' ? '🤝' : rez === j ? '🏆' : '🪞', titlu: rez === 'egal' ? 'Egalitate!' : rez === j ? 'Ai câștigat!' : `A câștigat ${rez.nume}`, text: 'Uită-te pe ecranul mare 👀' }));
  SUNET.fanfara();
  await pauza(d(4000));
  const text = (j) => `a descoperit ${deschise(adversar(j))}/${MANA}`;
  const clasament = rez === 'egal'
    ? S.jucatori.map((j) => ({ j, loc: 1, text: text(j) }))
    : [{ j: rez, loc: 1, text: text(rez) }, { j: adversar(rez), loc: 2, text: text(adversar(rez)) }];
  finalJoc(clasament);
}

// ================= Pornire =================
JOC.etichetaBot = (j) => `calculator · ${(NIVELURI_OG[j.nivel] || NIVELURI_OG.greu).nume}`;
$('#butoane-bot').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-nivel]');
  if (!b || !NIVELURI_OG[b.dataset.nivel]) return;
  if (S.jucatori.length < JOC.maxJucatori && !S.jucatori.some((j) => j.bot)) adaugaBot('Calculatorul', '🤖', b.dataset.nivel);
});
// calculatorul se poate alege și de pe telefon (vezi comun/gazda.js)
JOC.calculator = { niveluri: NIVELURI_OG, maxBoti: 1, adauga: (nivel) => adaugaBot('Calculatorul', '🤖', nivel) };
JOC.randeazaSetari = () => {
  const blocat = S.jucatori.some((j) => j.bot) || S.jucatori.length >= JOC.maxJucatori;
  for (const b of $$('#butoane-bot button')) b.disabled = blocat;
};
$('#pachet-lobby').innerHTML = `<p class="eticheta">Pachetul: 20 de cărți</p><div class="pachet-grila">${pachetComplet().map((k) => carteHtml(k, 'mini')).join('')}</div>`;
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
