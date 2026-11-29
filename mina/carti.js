'use strict';
// Mina de aur: cărțile, tabla și regulile de așezare (folosite și de ecranul mare, și de telefon).
//
// Fiecare jucător are intrarea lui în mină: primul în stânga, al doilea în dreapta.
// La mijloc sunt 3 cărți-comoară cu fața în jos: într-una e aurul, în celelalte două doar piatră.
// O carte-tunel se pune lângă tunelul tău (care pornește de la intrarea ta) și trebuie să se
// potrivească cu toate cărțile vecine (tunel lângă tunel, perete lângă perete).
// Fundăturile se pot pune lângă oricare tunel (și al celuilalt!), dar nu lasă pe nimeni să treacă.

const COLOANE = 9;
const RANDURI = 7;
const STARTURI = [{ x: 0, y: 3 }, { x: 8, y: 3 }];
const TINTE = [{ x: 4, y: 1, nume: 'de sus' }, { x: 4, y: 3, nume: 'din mijloc' }, { x: 4, y: 5, nume: 'de jos' }];
const MANA_MINA = 5;

// direcțiile, în ordinea: sus, dreapta, jos, stânga
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const opus = (d) => (d + 2) % 4;
const idx = (x, y) => y * COLOANE + x;
const inTabla = (x, y) => x >= 0 && y >= 0 && x < COLOANE && y < RANDURI;

// tipurile de cărți și câte sunt din fiecare în pachet
const TIPURI = {
  cruce: { drum: [1, 1, 1, 1], nr: 6, nume: 'Răscruce' },
  T: { drum: [1, 1, 1, 0], nr: 9, nume: 'Ramificație' },
  colt: { drum: [0, 1, 1, 0], nr: 8, nume: 'Cotitură' },
  drept: { drum: [1, 0, 1, 0], nr: 7, nume: 'Tunel drept' },
  'f-cruce': { drum: [1, 1, 1, 1], fund: true, nr: 2, nume: 'Fundătură' },
  'f-T': { drum: [1, 1, 1, 0], fund: true, nr: 2, nume: 'Fundătură' },
  'f-capat': { drum: [0, 0, 1, 0], fund: true, nr: 2, nume: 'Fundătură' },
  rupt: { actiune: true, nr: 4, emoji: '💥', nume: 'Târnăcop rupt', text: 'Îi rupi târnăcopul celuilalt: stă o tură.' },
  harta: { actiune: true, nr: 4, emoji: '🗺️', nume: 'Harta', text: 'Te uiți în secret la una dintre cele 3 comori.' },
  surpare: { actiune: true, nr: 4, emoji: '💣', nume: 'Surpare', text: 'Arunci în aer o carte-tunel de pe tablă.' },
};

function pachetMina() {
  const p = [];
  let n = 0;
  for (const [k, t] of Object.entries(TIPURI)) for (let i = 0; i < t.nr; i++) p.push({ id: 'c' + n++, k });
  return p;
}

// rotim cartea cu r sferturi de tură, în sensul acelor de ceasornic
function roteste(e, r) {
  const o = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) o[(i + r) % 4] = e[i];
  return o;
}

// tabla goală: intrarea și cele 3 cărți-comoară (aur = indicele cărții cu aur)
function tablaNoua(aur) {
  const t = new Array(COLOANE * RANDURI).fill(null);
  STARTURI.forEach((p, j) => { t[idx(p.x, p.y)] = { tip: 'start', j }; });
  TINTE.forEach((g, i) => { t[idx(g.x, g.y)] = { tip: 'tinta', i, intoarsa: false, aur: i === aur }; });
  return t;
}

// ce vede telefonul: comorile încă neîntoarse nu spun unde e aurul
function tablaPublica(t) {
  return t.map((c) => (c && c.tip === 'tinta' && !c.intoarsa ? { tip: 'tinta', i: c.i, intoarsa: false } : c));
}

// laturile deschise ale unei cărți de pe tablă (null = nu contează, ca o comoară neîntoarsă)
function laturi(c) {
  if (!c) return null;
  if (c.tip === 'start') return [1, 1, 1, 1];
  if (c.tip === 'tinta') return c.intoarsa ? [1, 1, 1, 1] : null;
  return c.e;
}
// prin cartea asta se poate trece mai departe?
const trecere = (c) => !!c && (c.tip === 'start' || (c.tip === 'tinta' && c.intoarsa) || (c.tip === 'drum' && !c.f));

// toate cărțile la care se ajunge de la intrarea jucătorului j (0 sau 1; null = de la amândouă)
// și prin care se poate trece mai departe
function ajunse(t, j = null) {
  const porniri = (j == null ? STARTURI : [STARTURI[j]]).map((p) => idx(p.x, p.y));
  const vazut = new Set(porniri);
  const coada = porniri.slice();
  while (coada.length) {
    const i = coada.shift();
    const x = i % COLOANE;
    const y = (i / COLOANE) | 0;
    const e = laturi(t[i]);
    for (let d = 0; d < 4; d++) {
      if (!e[d]) continue;
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (!inTabla(nx, ny)) continue;
      const n = idx(nx, ny);
      if (vazut.has(n) || !trecere(t[n])) continue;
      const ne = laturi(t[n]);
      if (ne && ne[opus(d)]) {
        vazut.add(n);
        coada.push(n);
      }
    }
  }
  return vazut;
}

// se poate pune cartea cu laturile e pe locul (x, y)? aj = tunelurile de care trebuie legată
function sePoatePune(t, x, y, e, aj) {
  if (!inTabla(x, y) || t[idx(x, y)]) return false;
  let legat = false;
  for (let d = 0; d < 4; d++) {
    const nx = x + DX[d];
    const ny = y + DY[d];
    if (!inTabla(nx, ny)) continue;
    const n = idx(nx, ny);
    const ne = laturi(t[n]);
    if (!ne) continue;
    if (!!e[d] !== !!ne[opus(d)]) return false;
    if (e[d] && aj.has(n)) legat = true;
  }
  return legat;
}

// de ce tunel trebuie legată cartea k a jucătorului j: fundăturile merg lângă oricare tunel
const legaturi = (t, k, j) => ajunse(t, TIPURI[k].fund ? null : j);

// toate mutările posibile pentru cartea-tunel k a jucătorului j: [{ x, y, r }]
function mutariDrum(t, k, j) {
  const tip = TIPURI[k];
  if (!tip || !tip.drum) return [];
  const aj = legaturi(t, k, j);
  const out = [];
  const vazute = new Set();
  for (let r = 0; r < 4; r++) {
    const e = roteste(tip.drum, r);
    const cheie = e.join('');
    if (vazute.has(cheie)) continue; // răscrucea arată la fel oricum ai roti-o
    vazute.add(cheie);
    for (let y = 0; y < RANDURI; y++) for (let x = 0; x < COLOANE; x++) if (sePoatePune(t, x, y, e, aj)) out.push({ x, y, r });
  }
  return out;
}

// pune cartea și întoarce comorile la care s-a ajuns acum; întoarce lista lor
function puneDrum(t, x, y, k, r, cine) {
  const tip = TIPURI[k];
  t[idx(x, y)] = { tip: 'drum', k, e: roteste(tip.drum, r), f: !!tip.fund, cine };
  return intoarceComori(t);
}

function intoarceComori(t) {
  const intoarse = [];
  const aj = ajunse(t, null);
  for (const g of TINTE) {
    const c = t[idx(g.x, g.y)];
    if (c.intoarsa) continue;
    for (let d = 0; d < 4; d++) {
      const nx = g.x + DX[d];
      const ny = g.y + DY[d];
      if (!inTabla(nx, ny)) continue;
      const n = idx(nx, ny);
      const ne = laturi(t[n]);
      if (ne && ne[opus(d)] && aj.has(n)) {
        c.intoarsa = true;
        intoarse.push(c);
        break;
      }
    }
  }
  return intoarse;
}

// locurile de unde se poate arunca în aer o carte (doar cărți-tunel, nu intrarea sau comorile)
function locuriSurpare(t) {
  const out = [];
  t.forEach((c, i) => { if (c && c.tip === 'drum') out.push({ x: i % COLOANE, y: (i / COLOANE) | 0 }); });
  return out;
}

// ================= Desenul cărților (SVG) =================
const PAMANT = '#7a4b26';
const TUNEL = '#f3d7a0';
const TUNEL_MARGINE = '#c9974f';
const CAPAT = [[50, 0], [100, 50], [50, 100], [0, 50]];

function liniiTunel(e, fund) {
  let s = '';
  const linie = (d, w, c) => {
    const [x2, y2] = CAPAT[d];
    // la fundătură tunelul se oprește înainte de mijloc
    const x1 = fund ? 50 + (x2 - 50) * 0.36 : 50;
    const y1 = fund ? 50 + (y2 - 50) * 0.36 : 50;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="${fund ? 'round' : 'butt'}"/>`;
  };
  for (let d = 0; d < 4; d++) if (e[d]) s += linie(d, 36, TUNEL_MARGINE);
  if (!fund) s += `<circle cx="50" cy="50" r="18" fill="${TUNEL_MARGINE}"/>`;
  for (let d = 0; d < 4; d++) if (e[d]) s += linie(d, 26, TUNEL);
  if (!fund) s += `<circle cx="50" cy="50" r="13" fill="${TUNEL}"/>`;
  else s += '<path d="M36 44 L46 33 L60 35 L67 48 L60 63 L44 66 L34 57 Z" fill="#3f2512" stroke="#2a180b" stroke-width="2"/><path d="M42 46 L50 40 L57 44" fill="none" stroke="#6b4423" stroke-width="3" stroke-linecap="round"/>';
  return s;
}

const PIETRICELE = '<circle cx="18" cy="16" r="3" fill="#6a3f1e"/><circle cx="82" cy="84" r="4" fill="#6a3f1e"/><circle cx="84" cy="20" r="2.5" fill="#8d5a30"/><circle cx="15" cy="80" r="2.5" fill="#8d5a30"/>';

function emojiSvg(e, size = 40, y = 52) {
  return `<text x="50" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${e}</text>`;
}

// opts: { culoare } = bulina din colț (cine a pus cartea) sau culoarea intrării,
// { vazut: true|false } = ce ai văzut pe hartă, { avatar } = pe intrare
function svgCarte(c, opts = {}) {
  let fond = PAMANT;
  let interior = '';
  if (c.tip === 'start') {
    const ramaStart = `<rect x="3" y="3" width="94" height="94" rx="9" fill="none" stroke="${opts.culoare || '#5b7f2a'}" stroke-width="6"/>`;
    return `<svg viewBox="0 0 100 100" class="sv-carte"><rect width="100" height="100" rx="10" fill="#5b7f2a"/>${liniiTunel([1, 1, 1, 1], false)}${emojiSvg(opts.avatar || '🪜', 38)}${ramaStart}</svg>`;
  } else if (c.tip === 'tinta') {
    if (!c.intoarsa) {
      const semn = opts.vazut == null ? '' : `<circle cx="78" cy="22" r="17" fill="#fff"/>${emojiSvg(opts.vazut ? '💰' : '🪨', 20, 23).replace('x="50"', 'x="78"')}`;
      const dez = opts.dezvaluit ? `<g opacity="0.55">${emojiSvg(c.aur ? '💰' : '🪨', 30, 78)}</g>` : '';
      return `<svg viewBox="0 0 100 100" class="sv-carte"><rect x="2" y="2" width="96" height="96" rx="10" fill="#2e2015" stroke="#fbbf24" stroke-width="4" stroke-dasharray="8 6"/>${emojiSvg('?', 56, 50).replace('<text', '<text fill="#fbbf24" font-weight="900" font-family="Baloo 2, sans-serif"')}${dez}${semn}</svg>`;
    }
    fond = c.aur ? '#b7791f' : '#57534e';
    interior = liniiTunel([1, 1, 1, 1], false) + emojiSvg(c.aur ? '💰' : '🪨', 46);
  } else {
    interior = liniiTunel(c.e, c.f);
  }
  const bulina = opts.culoare ? `<circle cx="88" cy="12" r="7" fill="${opts.culoare}" stroke="#fff" stroke-width="2.5"/>` : '';
  return `<svg viewBox="0 0 100 100" class="sv-carte"><rect width="100" height="100" rx="10" fill="${fond}"/>${PIETRICELE}${interior}${bulina}</svg>`;
}

// o carte din mână (tunel sau acțiune), r = rotirea
function svgDinMana(k, r = 0) {
  const tip = TIPURI[k];
  return svgCarte({ tip: 'drum', k, e: roteste(tip.drum, r), f: !!tip.fund });
}
