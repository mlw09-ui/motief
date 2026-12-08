/*
 * Motief – generator.js
 * Maakt een zaak uit een seed. Eerst de waarheid, dan het bewijs dat stukjes
 * daarvan vastlegt, en pas daarna laat hij iedereen praten. Elke zaak gaat
 * daarna door de checker; afgekeurd betekent: volgende seed.
 *
 * Versie 1 (fase 3): alleen Agent-level, 3 verdachten, één soort leugen
 * (de dader liegt over waar hij was tijdens de daad), alleen diefstal.
 *
 * Werkt in de browser (Motief.generator) en in Node (require).
 */
(function (wortel, maak) {
  'use strict';
  var node = typeof module === 'object' && module.exports;
  var P = node ? require('./persoonlijkheid.js') : wortel.Motief.persoonlijkheid;
  var S = node ? require('./sjablonen.js') : wortel.Motief.sjablonen;
  var g = maak(P, S);
  if (node) module.exports = g;
  else { wortel.Motief = wortel.Motief || {}; wortel.Motief.generator = g; }
})(typeof self !== 'undefined' ? self : this, function (P, S) {
  'use strict';

  var VERSIE = 1;

  /* ---------- Toeval met een seed ---------- */

  function maakRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gereedschap(rng) {
    function getal(min, max) { return min + Math.floor(rng() * (max - min + 1)); }
    function kies(lijst) { return lijst[Math.floor(rng() * lijst.length)]; }
    function schud(lijst) {
      var k = lijst.slice();
      for (var i = k.length - 1; i > 0; i--) {
        var j = Math.floor(rng() * (i + 1));
        var t = k[i]; k[i] = k[j]; k[j] = t;
      }
      return k;
    }
    return { getal: getal, kies: kies, schud: schud };
  }

  // Minuten binnen de zaakdag → "UU:MM".
  function tijd(m) {
    var u = Math.floor(m / 60) % 24;
    var mm = m % 60;
    return (u < 10 ? '0' : '') + u + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function feit(wie, waar, van, tot) {
    return { wie: wie, waar: waar, van: tijd(van), tot: tijd(tot) };
  }

  /* ---------- De zaak bouwen ---------- */

  function genereer(seed, bouwstenen, opties) {
    opties = opties || {};
    var level = opties.level || 'agent';
    if (level !== 'agent') throw new Error('Generator v1 maakt alleen Agent-zaken.');

    var rng = maakRng(seed);
    var t = gereedschap(rng);
    var kies = t.kies;

    // 1. Plek, misdaad, buit en ruimtes.
    var locatie = kies(Object.keys(bouwstenen.plekken).sort());
    var plek = bouwstenen.plekken[locatie];
    var misdaad = 'diefstal';
    var buit = kies(plek.buit);
    var delictSlug = kies(plek.plaatsDelict);
    var delict = plek.ruimtes[delictSlug];

    // 2. Drie verdachten met elk een eigen werkplek.
    var rollen = [];
    t.schud(plek.rollen).forEach(function (r) {
      if (r.ruimte === delictSlug) return;
      if (rollen.some(function (x) { return x.ruimte === r.ruimte; })) return;
      if (rollen.length < 3) rollen.push(r);
    });
    var pauzeSlug = kies(plek.pauze.filter(function (p) {
      return p !== delictSlug && !rollen.some(function (r) { return r.ruimte === p; });
    }));

    var voornamen = { m: t.schud(plek.namen.m), v: t.schud(plek.namen.v) };
    var achternamen = t.schud(plek.namen.achter);
    var stijlen = t.schud(P.STIJLEN).slice(0, 3);
    var motieven = t.schud(bouwstenen.motieven).slice(0, 3);
    var ids = t.schud(['v1', 'v2', 'v3']);

    // Rolverdeling: 0 = dader, 1 = onschuldige die de hele avond op één plek was, 2 = onschuldige met pauze.
    var mensen = [0, 1, 2].map(function (i) {
      var geslacht = kies(['m', 'v']);
      var scores = P.maakScores(rng, stijlen[i]);
      return {
        id: ids[i],
        naam: voornamen[geslacht].pop() + ' ' + achternamen.pop(),
        geslacht: geslacht,
        rol: rollen[i].rol,
        bigFive: scores.bigFive,
        darkTriad: scores.darkTriad,
        motief: motieven[i].motief,
        geheim: null,
        _stijl: stijlen[i],
        _thuisSlug: rollen[i].ruimte,
        _thuis: plek.ruimtes[rollen[i].ruimte],
        _motief: motieven[i]
      };
    });
    var D = mensen[0];
    var A = mensen[1];
    var B = mensen[2];
    var pauze = plek.ruimtes[pauzeSlug];

    // 3. De echte tijdlijn (minuten; boven 1440 is na middernacht).
    var begin = t.getal(216, 252) * 5;           // tussen 18:00 en 21:00
    var eind = begin + 300;                      // vijf uur later
    var t1 = begin + t.getal(12, 30) * 5;        // de daad begint 60–150 minuten na het begin
    var duur = t.getal(3, 6) * 5;                // en duurt 15–30 minuten
    var t2 = t1 + duur;
    var p1 = t1 - t.getal(5, 20);                // pauze van B omsluit de daad
    var p2 = t2 + t.getal(5, 20);

    var waarheid = [
      { van: tijd(begin), tot: tijd(t1), wie: D.id, waar: D._thuisSlug, wat: 'werkt ' + D._thuis.in },
      { van: tijd(t1), tot: tijd(t2), wie: D.id, waar: delictSlug, wat: 'steelt ' + buit.de, daad: true },
      { van: tijd(t2), tot: tijd(eind), wie: D.id, waar: D._thuisSlug, wat: 'werkt verder ' + D._thuis.in },
      { van: tijd(begin), tot: tijd(eind), wie: A.id, waar: A._thuisSlug, wat: 'werkt de hele avond ' + A._thuis.in },
      { van: tijd(begin), tot: tijd(p1), wie: B.id, waar: B._thuisSlug, wat: 'werkt ' + B._thuis.in },
      { van: tijd(p1), tot: tijd(p2), wie: B.id, waar: pauzeSlug, wat: 'houdt pauze ' + pauze.in },
      { van: tijd(p2), tot: tijd(eind), wie: B.id, waar: B._thuisSlug, wat: 'werkt verder ' + B._thuis.in }
    ];

    // 4. Bewijs dat stukjes van de waarheid vastlegt.
    var getuigen = t.schud(plek.getuigen);
    function getuige() { return getuigen.length > 1 ? getuigen.pop() : getuigen[0]; }

    var sleutelSoort = kies(plek.bewijs.sleutel);
    var sleutelMoment = t1 + t.getal(2, duur - 2);
    var sleutelGetuige = sleutelSoort === 'getuige' ? getuige() : null;

    var alibiAGetuige = getuige();
    var a0 = t1 - t.getal(10, 25);
    var a1 = t2 + t.getal(10, 25);

    var alibiBSoort = kies(plek.bewijs.alibi);
    var alibiBGetuige = alibiBSoort === 'getuige' ? getuige() : null;
    var bMoment = t1 + t.getal(1, duur - 1);

    var vroegSoort = kies(plek.bewijs.vroeg);
    var vroegGetuige = vroegSoort === 'getuige' ? getuige() : null;
    var vroegMoment = begin + t.getal(10, 40);

    var schuld = kies(plek.schulden);

    var bewijsstukken = {
      sleutel: {
        soort: sleutelSoort,
        tekst: S.bewijsMoment(sleutelSoort, D.naam, delict, sleutelMoment, sleutelGetuige),
        feit: feit(D.id, delictSlug, sleutelMoment, sleutelMoment)
      },
      motief: {
        soort: D._motief.bewijs.soort,
        tekst: S.vul(D._motief.bewijs.tekst, { naam: D.naam, schuld: schuld, zijn: S.zijn(D), hij: S.hij(D) }),
        feit: null
      },
      alibiA: {
        soort: 'getuige',
        tekst: S.bewijsPeriode('getuige', A.naam, A._thuis, a0, a1, alibiAGetuige),
        feit: feit(A.id, A._thuisSlug, a0, a1)
      },
      alibiB: {
        soort: alibiBSoort,
        tekst: S.bewijsMoment(alibiBSoort, B.naam, pauze, bMoment, alibiBGetuige),
        feit: feit(B.id, pauzeSlug, bMoment, bMoment)
      },
      vroeg: {
        soort: vroegSoort,
        tekst: S.bewijsMoment(vroegSoort, D.naam, D._thuis, vroegMoment, vroegGetuige),
        feit: feit(D.id, D._thuisSlug, vroegMoment, vroegMoment)
      }
    };

    // Willekeurige volgorde, zodat het nummer van een bewijsstuk niets verraadt.
    var volgorde = t.schud(Object.keys(bewijsstukken));
    volgorde.forEach(function (sleutel, i) { bewijsstukken[sleutel].id = 'b' + (i + 1); });

    // 5. Verklaringen: iedereen spreekt de waarheid, behalve de dader over de daad.
    var verklaringen = {};
    mensen.forEach(function (m) { verklaringen[m.id] = { verdachte: m.id, beweringen: [], doorvragen: [] }; });

    function bewering(m, tekst, f, klopt, liegtOver, weerlegdDoor) {
      var lijst = verklaringen[m.id].beweringen;
      lijst.push({
        id: m.id + '-' + (lijst.length + 1),
        tekst: tekst,
        feit: f,
        klopt: klopt,
        liegtOver: liegtOver,
        weerlegdDoor: weerlegdDoor
      });
    }

    function doorvraag(m, vraag, antwoord, nodig) {
      verklaringen[m.id].doorvragen.push({ vraag: vraag, antwoord: antwoord, nodig: nodig || null });
      return m.id + ':' + (verklaringen[m.id].doorvragen.length - 1);
    }

    // Een prater vertelt ongevraagd waar hij een ander zag (altijd waar).
    function praatOver(m) {
      if (m._stijl !== 'prater') return;
      var ander = kies(mensen.filter(function (x) { return x !== m; }));
      var tot = ander === A ? eind : (ander === D ? t1 : p1);
      var moment = t.getal(begin + 5, tot - 5);
      bewering(m, S.zagIemand(kies, ander, ander._thuis, moment), feit(ander.id, ander._thuisSlug, moment, moment), true, null, []);
    }

    // Dader
    bewering(D, S.heleAvond(kies, D, D._stijl, D._thuis, begin, eind), feit(D.id, D._thuisSlug, begin, eind), false, 'daad', [bewijsstukken.sleutel.id]);
    praatOver(D);
    doorvraag(D, S.vraagBevestigen(D._thuis), S.niemand(kies, D._stijl));
    doorvraag(D, S.vraagReden(buit), S.geenReden(kies, D._stijl));
    var dPlaats = doorvraag(D, S.vraagPlaatsDelict(delict), S.ontkennen(kies, D._stijl));
    doorvraag(D, S.vraagSleutel(sleutelSoort, delict, sleutelMoment, sleutelGetuige), S.uitvlucht(kies, D._stijl, sleutelSoort), bewijsstukken.sleutel.id);
    doorvraag(D, S.vraagMotief(D._motief.onderwerp), S.motiefDader(kies, D._stijl), bewijsstukken.motief.id);

    // Onschuldige A: de hele avond op één plek, met een getuige.
    bewering(A, S.heleAvond(kies, A, A._stijl, A._thuis, begin, eind), feit(A.id, A._thuisSlug, begin, eind), true, null, []);
    praatOver(A);
    var aBevestigen = doorvraag(A, S.vraagBevestigen(A._thuis), S.getuigeNoemen(kies, A._stijl, alibiAGetuige));
    doorvraag(A, S.vraagReden(buit), S.reden(kies, A._stijl, A._motief.toegeven));
    doorvraag(A, S.vraagGezien(), S.nietsGezien(kies, A._stijl));

    // Onschuldige B: met een pauze tijdens de daad.
    var bZinnen = S.metPauze(kies, B._stijl, B._thuis, pauze, begin, p1, p2, eind);
    bewering(B, bZinnen[0], feit(B.id, B._thuisSlug, begin, p1), true, null, []);
    bewering(B, bZinnen[1], feit(B.id, pauzeSlug, p1, p2), true, null, []);
    bewering(B, bZinnen[2], feit(B.id, B._thuisSlug, p2, eind), true, null, []);
    praatOver(B);
    doorvraag(B, S.vraagWaarRond(t1 + Math.round(duur / 2)), S.antwoordPauze(kies, B._stijl, pauze));
    doorvraag(B, S.vraagReden(buit), S.reden(kies, B._stijl, B._motief.toegeven));
    doorvraag(B, S.vraagGezien(), S.nietsGezien(kies, B._stijl));

    // 6. Bewijs verdienen.
    bewijsstukken.sleutel.vrijDoor = [dPlaats].concat(vroegSoort === sleutelSoort ? [bewijsstukken.vroeg.id] : []);
    bewijsstukken.motief.vrijDoor = [bewijsstukken.sleutel.id];
    bewijsstukken.alibiA.vrijDoor = [aBevestigen];

    // 7. Alles in het zaak-formaat.
    var verdachten = mensen
      .slice()
      .sort(function (x, y) { return x.id < y.id ? -1 : 1; })
      .map(function (m) {
        return {
          id: m.id, naam: m.naam, geslacht: m.geslacht, rol: m.rol,
          bigFive: m.bigFive, darkTriad: m.darkTriad, motief: m.motief, geheim: m.geheim
        };
      });

    var bewijs = volgorde.map(function (sleutel) {
      var b = bewijsstukken[sleutel];
      var uit = { id: b.id, soort: b.soort, tekst: b.tekst, feit: b.feit };
      if (b.vrijDoor) uit.vrijDoor = b.vrijDoor;
      return uit;
    }).sort(function (x, y) { return Number(x.id.slice(1)) - Number(y.id.slice(1)); });

    return {
      id: 'dienst-' + seed,
      titel: S.titel(buit),
      inleiding: S.inleiding(kies, plek, buit, verdachten),
      soort: 'gegenereerd',
      seed: seed,
      level: level,
      misdaad: misdaad,
      locatie: locatie,
      verdachten: verdachten,
      waarheid: waarheid,
      bewijs: bewijs,
      verklaringen: verdachten.map(function (v) { return verklaringen[v.id]; }),
      oplossing: {
        daders: [D.id],
        motief: D.motief,
        sleutelbewijs: [bewijsstukken.sleutel.id, bewijsstukken.motief.id]
      }
    };
  }

  /*
   * Zoekt vanaf een seed de eerste zaak die door de checker komt.
   * Geeft { zaak, seed, pogingen } of gooit een fout na `max` pogingen.
   */
  function genereerGeldig(startSeed, bouwstenen, checker, checkerOpties, opties) {
    var max = (opties && opties.max) || 50;
    for (var i = 0; i < max; i++) {
      var seed = startSeed + i;
      var zaak;
      try {
        zaak = genereer(seed, bouwstenen, opties);
      } catch (e) {
        continue;
      }
      if (checker.controleer(zaak, checkerOpties).geslaagd) {
        return { zaak: zaak, seed: seed, pogingen: i + 1 };
      }
    }
    throw new Error('Geen geldige zaak gevonden vanaf #' + startSeed + '.');
  }

  return {
    VERSIE: VERSIE,
    genereer: genereer,
    genereerGeldig: genereerGeldig,
    maakRng: maakRng
  };
});
