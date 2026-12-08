/*
 * Motief – persoonlijkheid.js
 * Persoonlijkheid als scores (0–100), nooit als label, en hoe die het praten stuurt.
 * Zie "Persoonlijkheid stuurt gedrag" in PLAN.md.
 */
(function (wortel, maak) {
  'use strict';
  var p = maak();
  if (typeof module === 'object' && module.exports) module.exports = p;
  else { wortel.Motief = wortel.Motief || {}; wortel.Motief.persoonlijkheid = p; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Score tussen min en max, met een lichte trek naar het midden.
  function score(rng, min, max) {
    var a = rng();
    var b = rng();
    return Math.round(min + ((a + b) / 2) * (max - min));
  }

  /*
   * Stijlen en welke score ze maakt. De generator kiest per verdachte een stijl
   * en maakt daar passende scores bij, zodat de stijl ook echt in de cijfers zit.
   */
  var STIJLEN = {
    nerveus: { N: [70, 92] },
    kortaf: { A: [8, 28] },
    berekenend: { machiavellisme: [70, 92], N: [10, 35] },
    opschepper: { narcisme: [70, 92] },
    charmant: { psychopathie: [66, 85], E: [60, 85], N: [8, 30] },
    precies: { C: [72, 94] },
    prater: { E: [72, 94] },
    gewoon: {}
  };

  var VOLGORDE = ['nerveus', 'kortaf', 'berekenend', 'opschepper', 'charmant', 'precies', 'prater', 'gewoon'];

  // Maakt scores die bij een stijl passen. Andere scores blijven gematigd, zodat de stijl de toon zet.
  function maakScores(rng, stijl) {
    var eis = STIJLEN[stijl] || {};
    function waarde(sleutel) {
      if (eis[sleutel]) return score(rng, eis[sleutel][0], eis[sleutel][1]);
      return score(rng, 30, 62);
    }
    var bigFive = { O: waarde('O'), C: waarde('C'), E: waarde('E'), A: waarde('A'), N: waarde('N') };
    var darkTriad = {
      narcisme: eis.narcisme ? waarde('narcisme') : score(rng, 8, 50),
      machiavellisme: eis.machiavellisme ? waarde('machiavellisme') : score(rng, 8, 50),
      psychopathie: eis.psychopathie ? waarde('psychopathie') : score(rng, 5, 40)
    };
    // Kortaf: lage vriendelijkheid. Waarde A apart, want de standaard ligt hoger.
    if (!eis.A) bigFive.A = score(rng, 40, 70);
    return { bigFive: bigFive, darkTriad: darkTriad };
  }

  // Leest de stijl terug uit de scores (voor zaken waarvan alleen de scores bekend zijn).
  function stijlVan(v) {
    var b = v.bigFive;
    var d = v.darkTriad;
    if (b.N >= 70) return 'nerveus';
    if (b.A <= 28) return 'kortaf';
    if (d.machiavellisme >= 70) return 'berekenend';
    if (d.narcisme >= 70) return 'opschepper';
    if (d.psychopathie >= 66) return 'charmant';
    if (b.C >= 72) return 'precies';
    if (b.E >= 72) return 'prater';
    return 'gewoon';
  }

  return {
    STIJLEN: VOLGORDE.slice(),
    maakScores: maakScores,
    stijlVan: stijlVan
  };
});
