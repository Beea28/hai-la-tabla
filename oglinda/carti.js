'use strict';
// Oglinda: pachetul de cărți și meniul de întrebări (folosite și de ecranul mare, și de telefon).

// 4 culori × valori de la 1 la 5 = 20 de cărți
const CULORI_CARTI = [
  { id: 'fructe', nume: 'Fructe', pl: 'fructe', gen: 'fructelor', emoji: '🍎', culoare: '#e11d48', carti: ['Cireașă 🍒', 'Căpșună 🍓', 'Măr 🍎', 'Banană 🍌', 'Pepene 🍉'] },
  { id: 'legume', nume: 'Legume', pl: 'legume', gen: 'legumelor', emoji: '🥕', culoare: '#16a34a', carti: ['Porumb 🌽', 'Morcov 🥕', 'Roșie 🍅', 'Ardei 🫑', 'Broccoli 🥦'] },
  { id: 'dulciuri', nume: 'Dulciuri', pl: 'dulciuri', gen: 'dulciurilor', emoji: '🍰', culoare: '#2563eb', carti: ['Bomboană 🍬', 'Acadea 🍭', 'Ciocolată 🍫', 'Gogoașă 🍩', 'Felie de tort 🍰'] },
  { id: 'patiserie', nume: 'Patiserie', pl: 'cărți de patiserie', gen: 'cărților de patiserie', emoji: '🥨', culoare: '#d97706', carti: ['Covrig 🥨', 'Croissant 🥐', 'Pâine 🍞', 'Brioșă 🧁', 'Plăcintă 🥧'] },
];
const MANA = 5; // câte cărți are fiecare
const FOLOSIRI = 2; // de câte ori poate folosi fiecare jucător un tip de întrebare

const culoareCarte = (c) => CULORI_CARTI.find((x) => x.id === c);
const idCarte = (k) => k.c + k.v;
// „Măr 3” și emoji-ul
function numeCarte(k) {
  const t = culoareCarte(k.c).carti[k.v - 1];
  const i = t.lastIndexOf(' ');
  return { nume: `${t.slice(0, i)} ${k.v}`, emoji: t.slice(i + 1) };
}
function pachetComplet() {
  const p = [];
  for (const c of CULORI_CARTI) for (let v = 1; v <= 5; v++) p.push({ c: c.id, v });
  return p;
}

// Meniul de întrebări. Răspund amândoi jucătorii, calculat automat după mâna fiecăruia.
const INTREBARI = [
  {
    id: 'cate', param: 'culoare',
    text: (p) => `Câte ${culoareCarte(p).pl} ai?`,
    raspuns: (mana, p) => String(mana.filter((k) => k.c === p).length),
  },
  {
    id: 'are', param: 'valoare',
    text: (p) => `Ai vreo carte cu valoarea ${p}?`,
    raspuns: (mana, p) => (mana.some((k) => k.v === +p) ? 'Da' : 'Nu'),
  },
  {
    id: 'suma', param: 'culoare',
    text: (p) => `Care e suma ${culoareCarte(p).gen}?`,
    raspuns: (mana, p) => String(mana.filter((k) => k.c === p).reduce((s, k) => s + k.v, 0)),
  },
  {
    id: 'peste3', param: null,
    text: () => 'Câte cărți ai peste 3?',
    raspuns: (mana) => String(mana.filter((k) => k.v > 3).length),
  },
  {
    id: 'maxim', param: null,
    text: () => 'Care e cea mai mare valoare a ta?',
    raspuns: (mana) => String(Math.max(...mana.map((k) => k.v))),
  },
];

// o intrare din istoric, ca text: nume(id) dă numele jucătorului
function descrieIstoric(e, nume) {
  const q = INTREBARI.find((x) => x.id === e.q);
  if (e.tip === 'intrebare') {
    return { emoji: '🪞', text: `${nume(e.cine)}: „${q.text(e.p)}”`, raspuns: Object.entries(e.raspunsuri).map(([id, r]) => `${nume(id)}: ${r}`).join(' · ') };
  }
  if (e.tip === 'ghicire') {
    const n = numeCarte(e.carte);
    if (e.ok) return { emoji: '🎯', text: `${nume(e.cine)} a ghicit ${n.emoji} ${n.nume}`, raspuns: '✔ corect, se deschide' };
    const d = e.deschisa ? numeCarte(e.deschisa) : null;
    return { emoji: '❌', text: `${nume(e.cine)} a încercat ${n.emoji} ${n.nume}`, raspuns: `greșit${d ? `, i s-a deschis ${d.emoji} ${d.nume}` : ''}` };
  }
  if (e.tip === 'schimb') return { emoji: '🔄', text: `${nume(e.cine)} a schimbat o carte cu una din pachet`, raspuns: '' };
  return { emoji: '⏰', text: `${nume(e.cine)} n-a făcut nimic la timp`, raspuns: '' };
}

// parametrul e valid pentru întrebarea respectivă?
function paramValid(q, p) {
  if (q.param === 'culoare') return CULORI_CARTI.some((c) => c.id === p);
  if (q.param === 'valoare') return [1, 2, 3, 4, 5].includes(+p);
  return true;
}
