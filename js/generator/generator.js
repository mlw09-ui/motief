/*
 * Motief – generator.js
 * Maakt een zaak uit een seed. Eerst de waarheid (wie was wanneer waar),
 * dan het bewijs dat stukjes daarvan vastlegt, en pas daarna laat hij
 * iedereen praten. Elke zaak gaat daarna door de checker.
 *
 * Versie 2 (fase 3b):
 * - vijf misdaden (diefstal, fraude, chantage, moord, vermissing);
 * - de dader liegt over waar, wanneer of met wie, soms ook over wie hij
 *   kent of wat hij bij zich had;
 * - elke leugen kost minstens twee bewijsstukken (een spoor plus het
 *   register dat het spoor aan een persoon koppelt);
 * - iedereen vertelt een verhaal van dezelfde vorm en lengte;
 * - soms een wending: een getuige die liegt om de dader te beschermen,
 *   een slachtoffer dat er zelf achter zit, of buit die al weg was.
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

  var VERSIE = 3;
  var SEGMENTEN = 6;   // elke verdachte heeft zes stukken avond in de waarheid
  var MIN_STUK = 25;   // minuten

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
    function kans(p) { return rng() < p; }
    function schud(lijst) {
      var k = lijst.slice();
      for (var i = k.length - 1; i > 0; i--) {
        var j = Math.floor(rng() * (i + 1));
        var t = k[i]; k[i] = k[j]; k[j] = t;
      }
      return k;
    }
    return { getal: getal, kies: kies, kans: kans, schud: schud };
  }

  // Minuten binnen de zaakdag → "UU:MM".
  function tijd(m) {
    var u = Math.floor(m / 60) % 24;
    var mm = m % 60;
    return (u < 10 ? '0' : '') + u + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function vijf(m) { return Math.round(m / 5) * 5; }

  function slug(tekst) {
    return tekst.toLowerCase()
      .replace(/^een /, '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function zonder(lijst, weg) {
    return lijst.filter(function (x) { return weg.indexOf(x) === -1; });
  }

  // Een beroep als "naaister" of "receptioniste" hoort bij een vrouw.
  function geslachtVoor(rol, t) {
    if (/(ster|iste|ares)$/.test(rol)) return 'v';
    return t.kies(['m', 'v']);
  }

  /*
   * Vult een avond van begin tot eind met precies `n` stukken.
   * `vast`: stukken die al vastliggen ({ waar, van, tot, daad? }). De rest wordt
   * opgevuld met kamers uit `kamers`; de avond begint en eindigt bij voorkeur `thuis`.
   * Geeft null als het niet lukt.
   */
  function vulAvond(t, begin, eind, vast, n, kamers, thuis) {
    vast = vast.slice().sort(function (a, b) { return a.van - b.van; });
    var gaten = [];
    var cur = begin;
    for (var i = 0; i < vast.length; i++) {
      if (vast[i].van < cur) return null;
      if (vast[i].van > cur) gaten.push({ van: cur, tot: vast[i].van });
      cur = vast[i].tot;
    }
    if (cur > eind) return null;
    if (cur < eind) gaten.push({ van: cur, tot: eind });

    var k = n - vast.length;
    if (k < gaten.length) return null;
    var aantal = gaten.map(function () { return 1; });
    var max = gaten.map(function (g) { return Math.floor((g.tot - g.van) / MIN_STUK); });
    if (max.some(function (m) { return m < 1; })) return null;
    for (var r = k - gaten.length; r > 0; r--) {
      var beste = -1;
      for (var j = 0; j < gaten.length; j++) {
        if (aantal[j] >= max[j]) continue;
        if (beste === -1 || (gaten[j].tot - gaten[j].van) / aantal[j] > (gaten[beste].tot - gaten[beste].van) / aantal[beste]) beste = j;
      }
      if (beste === -1) return null;
      aantal[beste]++;
    }

    var stukken = vast.map(function (v) { return Object.assign({ vast: true }, v); });
    gaten.forEach(function (g, gi) {
      var c = aantal[gi];
      var L = g.tot - g.van;
      var grenzen = [g.van];
      for (var x = 1; x < c; x++) grenzen.push(vijf(g.van + (L * x) / c + t.getal(-2, 2) * 5));
      grenzen.push(g.tot);
      var goed = true;
      for (var y = 1; y < grenzen.length; y++) if (grenzen[y] - grenzen[y - 1] < MIN_STUK - 5) goed = false;
      if (!goed) {
        grenzen = [g.van];
        for (var z = 1; z < c; z++) grenzen.push(vijf(g.van + (L * z) / c));
        grenzen.push(g.tot);
      }
      for (var w = 0; w < c; w++) stukken.push({ waar: null, van: grenzen[w], tot: grenzen[w + 1] });
    });
    stukken.sort(function (a, b) { return a.van - b.van; });

    // Kamers kiezen, zonder twee keer dezelfde kamer na elkaar.
    for (var poging = 0; poging < 8; poging++) {
      var ok = true;
      for (var s = 0; s < stukken.length; s++) {
        var st = stukken[s];
        if (st.vast) continue;
        var vorige = s > 0 ? stukken[s - 1].waar : null;
        var volgende = s < stukken.length - 1 && stukken[s + 1].vast ? stukken[s + 1].waar : null;
        var laatste = s === stukken.length - 1;
        var voorLaatste = s === stukken.length - 2 && !stukken[s + 1].vast;
        var mag = zonder(kamers, [vorige, volgende]);
        if (voorLaatste && poging < 4) mag = zonder(mag, [thuis]);
        if ((s === 0 || laatste) && mag.indexOf(thuis) !== -1 && poging < 6) st.waar = thuis;
        else if (mag.length) st.waar = t.kies(mag);
        else { ok = false; break; }
      }
      for (var q = 1; ok && q < stukken.length; q++) if (stukken[q].waar === stukken[q - 1].waar) ok = false;
      if (ok) {
        return stukken.map(function (st) {
          var uit = { waar: st.waar, van: st.van, tot: st.tot };
          if (st.daad) uit.daad = true;
          return uit;
        });
      }
      stukken.forEach(function (st) { if (!st.vast) st.waar = null; });
    }
    return null;
  }

  function minuut(t) {
    var d = t.split(':');
    var m = Number(d[0]) * 60 + Number(d[1]);
    return m < 360 ? m + 1440 : m;
  }

  /*
   * Lijkt het verhaal van de dader qua vorm op dat van de anderen? (Zelfde
   * maatstaf als de checker-regel 'geen-verraad', met wat marge.) Zo niet,
   * dan trekt de generator opnieuw.
   */
  function zelfdeVorm(verklaringen, D, anderen) {
    function vorm(m) {
      var bw = verklaringen[m.id].beweringen;
      var plekken = [];
      var langste = 0;
      var lengte = 0;
      bw.forEach(function (b) {
        lengte += b.tekst.length;
        if (!b.feit.soort && b.feit.wie === m.id) {
          if (plekken.indexOf(b.feit.waar) === -1) plekken.push(b.feit.waar);
          langste = Math.max(langste, minuut(b.feit.tot) - minuut(b.feit.van));
        }
      });
      return { plekken: plekken.length, langste: langste, gemiddeld: lengte / bw.length };
    }
    var d = vorm(D);
    var o = anderen.map(vorm);
    var min = function (k) { return Math.min.apply(null, o.map(function (x) { return x[k]; })); };
    var max = function (k) { return Math.max.apply(null, o.map(function (x) { return x[k]; })); };
    if (d.plekken < min('plekken') || d.plekken < 3) return false;
    if (d.langste > max('langste') + 30) return false;
    if (d.gemiddeld < min('gemiddeld') * 0.8 || d.gemiddeld > max('gemiddeld') * 1.2) return false;
    return true;
  }

  // Een moment (veelvoud van 5) strikt binnen een stuk.
  function momentIn(t, seg) {
    var a = seg.van / 5 + 1;
    var b = seg.tot / 5 - 1;
    if (b < a) return null;
    return t.getal(a, b) * 5;
  }

  /* =====================================================================
   * De zaak bouwen
   * ===================================================================== */

  function genereer(seed, bouwstenen, opties) {
    opties = opties || {};
    var level = opties.level || 'agent';
    if (level !== 'agent') throw new Error('De generator maakt nog alleen Agent-zaken.');
    var rng = maakRng(seed);
    for (var poging = 0; poging < 60; poging++) {
      var teller = opties.teller ? {} : null;
      var meta = {};
      var zaak;
      try {
        zaak = probeer(seed, rng, bouwstenen, level, teller, meta);
      } catch (e) {
        if (!/^Sjabloon mist waarde/.test(e.message)) throw e;
        zaak = null;
      }
      if (zaak) {
        if (opties.teller) {
          Object.keys(teller).forEach(function (f) {
            if (!opties.teller[f]) opties.teller[f] = teller[f].map(function () { return 0; });
            teller[f].forEach(function (n, i) { opties.teller[f][i] += n; });
          });
        }
        if (opties.meta) Object.assign(opties.meta, meta);
        return zaak;
      }
    }
    throw new Error('Geen zaak te bouwen voor #' + seed + '.');
  }

  function probeer(seed, rng, bouwstenen, level, teller, meta) {
    var t = gereedschap(rng);
    var kies = t.kies;
    var getal = t.getal;
    var ctx = { rng: rng, teller: teller };
    function trek(familie, lijst) { return S.trek(ctx, familie, lijst); }

    /* ---------- 1. Plek, misdaad en wending ---------- */

    var locatie = kies(Object.keys(bouwstenen.plekken).sort());
    var plek = bouwstenen.plekken[locatie];
    var misdaad = kies(plek.misdaden);
    var wending = null;
    var r = rng();
    if (misdaad === 'diefstal') wending = r < 0.55 ? null : r < 0.7 ? 'beschermt' : r < 0.85 ? 'al-weg' : 'zelf';
    else wending = r < 0.8 ? null : 'beschermt';

    var eigenaar = plek.eigenaar;
    var pdOpties = plek.plaatsDelict[misdaad];
    if (wending === 'zelf') {
      pdOpties = zonder(pdOpties, [eigenaar.ruimte]);
      if (!pdOpties.length) { wending = null; pdOpties = plek.plaatsDelict[misdaad]; }
    }
    var pSlug = kies(pdOpties);
    var pd = plek.ruimtes[pSlug];
    var buit = misdaad === 'diefstal' ? kies(plek.buit) : null;
    var zaakNaam = eigenaar.zaak;

    /* ---------- 2. Mensen ---------- */

    var vrijeRollen = [];
    t.schud(plek.rollen).forEach(function (rol) {
      if (rol.ruimte === pSlug) return;
      if (vrijeRollen.some(function (x) { return x.ruimte === rol.ruimte; })) return;
      vrijeRollen.push(rol);
    });

    var slachtofferSoort;
    if (wending === 'zelf') slachtofferSoort = 'zelf';
    else if (misdaad === 'diefstal' || misdaad === 'fraude') slachtofferSoort = 'eigenaar';
    else if (misdaad === 'chantage') slachtofferSoort = kies(['eigenaar', 'gast']);
    else if (misdaad === 'moord') slachtofferSoort = kies(['eigenaar', 'gast', 'collega']);
    else slachtofferSoort = kies(['gast', 'collega']);

    var verdachtenRollen;
    if (wending === 'zelf') {
      verdachtenRollen = [{ rol: eigenaar.rol, ruimte: eigenaar.ruimte }].concat(
        vrijeRollen.filter(function (x) { return x.ruimte !== eigenaar.ruimte; }).slice(0, 2));
    } else {
      // De eigenaar is slachtoffer of niet in beeld; verdachten werken er.
      verdachtenRollen = vrijeRollen.slice(0, 3);
    }
    if (verdachtenRollen.length < 3) return null;
    var collegaRol = null;
    if (slachtofferSoort === 'collega') {
      collegaRol = vrijeRollen.filter(function (x) { return verdachtenRollen.indexOf(x) === -1; })[0];
      if (!collegaRol) slachtofferSoort = 'gast';
    }

    var voornamen = { m: t.schud(plek.namen.m), v: t.schud(plek.namen.v) };
    var achternamen = t.schud(plek.namen.achter);
    function nieuweNaam(geslacht) {
      if (!voornamen[geslacht].length || !achternamen.length) return null;
      return voornamen[geslacht].pop() + ' ' + achternamen.pop();
    }

    var stijlen = t.schud(P.STIJLEN).slice(0, 3);
    var ids = t.schud(['v1', 'v2', 'v3']);
    var mensen = [0, 1, 2].map(function (i) {
      var rol = verdachtenRollen[i];
      var geslacht = geslachtVoor(rol.rol, t);
      var scores = P.maakScores(rng, stijlen[i]);
      return {
        id: ids[i], naam: nieuweNaam(geslacht), geslacht: geslacht, rol: rol.rol,
        bigFive: scores.bigFive, darkTriad: scores.darkTriad,
        stijl: stijlen[i], thuis: rol.ruimte
      };
    });
    var D = mensen[0];   // dader
    var R = mensen[1];   // rode haring: was ook op de plaats delict, met motief
    var A = mensen[2];   // de andere onschuldige
    var anderen = [R, A];

    // Slachtoffer.
    var slachtoffer;
    if (slachtofferSoort === 'zelf') {
      slachtoffer = { naam: D.naam, geslacht: D.geslacht, rol: D.rol, id: D.id };
    } else {
      var sRol = slachtofferSoort === 'eigenaar' ? eigenaar.rol : slachtofferSoort === 'gast' ? kies(plek.gasten).rol : collegaRol.rol;
      var sGeslacht = geslachtVoor(sRol, t);
      slachtoffer = { naam: nieuweNaam(sGeslacht), geslacht: sGeslacht, rol: sRol, id: 's' };
    }
    if (mensen.some(function (m) { return !m.naam; }) || !slachtoffer.naam) return null;

    // Motieven.
    var pasMotief = bouwstenen.motieven.filter(function (m) { return m.misdaden.indexOf(misdaad) !== -1; });
    var gewoneMotieven = t.schud(pasMotief.filter(function (m) { return !m.zelf; }));
    var dMotief = wending === 'zelf' ? kies(pasMotief.filter(function (m) { return m.zelf; })) : gewoneMotieven.pop();
    if (!dMotief || gewoneMotieven.length < 2) return null;
    D.mot = dMotief;
    R.mot = gewoneMotieven.pop();
    A.mot = gewoneMotieven.pop();

    /* ---------- 3. Tijden ---------- */

    var B = getal(216, 240) * 5;         // begin: tussen 18:00 en 20:00
    var E = B + 330;                      // vijfenhalf uur later
    var T1 = B + getal(30, 38) * 5;       // de daad begint
    var duur = getal(3, 5) * 5;
    var T2 = T1 + duur;
    var tk = T1 + getal(1, duur / 5 - 1) * 5;   // het spoor van de dader
    var y1 = T1 - getal(2, 4) * 5;              // het venster waarover de dader liegt
    var y2 = T2 + getal(2, 4) * 5;
    var t0 = T1 - getal(3, 5) * 5;              // toen was er nog niets aan de hand

    var v1, v2;
    if (wending === 'al-weg') { v1 = T2 + getal(5, 7) * 5; v2 = v1 + 15; }
    else { v1 = T1 - getal(10, 11) * 5; v2 = v1 + getal(3, 4) * 5; }
    var tEind = wending === 'al-weg' ? v2 + getal(4, 8) * 5 : T2 + getal(10, 18) * 5;

    /* ---------- 4. De leugen en de avond van iedereen ---------- */

    var leugen = kies(['waar', 'wanneer', 'met']);
    var kamers = zonder(Object.keys(plek.ruimtes).sort(), [pSlug]);

    var b0 = y1 - getal(4, 8) * 5;
    var e0 = y2 + getal(4, 8) * 5;
    var rb = kies(kamers);
    var rd = kies(zonder(kamers, [rb]));
    var dAvond = vulAvond(t, B, E, [
      { waar: rb, van: b0, tot: T1 },
      { waar: pSlug, van: T1, tot: T2, daad: true },
      { waar: rd, van: T2, tot: e0 }
    ], SEGMENTEN, kamers, D.thuis);
    if (!dAvond) return null;

    var Q = kies(zonder(kamers, [rb, rd]));
    var qa = y1 - getal(1, 3) * 5;
    var qb = y2 + getal(1, 3) * 5;

    var rAvond = vulAvond(t, B, E, [{ waar: pSlug, van: v1, tot: v2 }], SEGMENTEN, kamers, R.thuis);
    if (!rAvond) return null;

    // A deelt een stuk avond met R (en is bij een met-leugen echt in Q).
    var aAvond = null;
    var gedeeld = null;
    var kandidaten = t.schud(rAvond.filter(function (s) { return s.waar !== pSlug && s.tot - s.van >= 30; }));
    for (var ci = 0; ci < kandidaten.length && !aAvond; ci++) {
      var c = kandidaten[ci];
      var vastA = [{ waar: c.waar, van: c.van, tot: c.tot }];
      if (leugen === 'met') {
        if (c.waar === Q) continue;
        if (!(c.tot + 20 <= qa || qb + 20 <= c.van)) continue;
        vastA.push({ waar: Q, van: qa, tot: qb });
      }
      var poging = vulAvond(t, B, E, vastA, SEGMENTEN, kamers, A.thuis);
      if (poging) { aAvond = poging; gedeeld = c; }
    }
    if (!aAvond) return null;

    D.avond = dAvond; R.avond = rAvond; A.avond = aAvond;

    var slachtofferAvond = [];
    if (misdaad === 'moord') slachtofferAvond.push({ waar: pSlug, van: T1 - 30, tot: E });
    if (misdaad === 'vermissing') slachtofferAvond.push({ waar: pSlug, van: T1 - 30, tot: T2 });

    /* ---------- 5. Sporen en register ---------- */

    var systeemNaam = kies(plek.systemen);
    var sys = S.SYSTEMEN[systeemNaam];
    // Getuigen: echte mensen met een voornaam en een rol. Wie naar een getuige verwijst,
    // verwijst naar iemand met een eigen verklaring in het bewijs.
    var getuigen = [];
    t.schud(plek.getuigen).forEach(function (gd, i) {
      var gs = gd.geslacht || kies(['m', 'v']);
      if (!voornamen[gs].length && !gd.geslacht) gs = gs === 'm' ? 'v' : 'm';
      if (!voornamen[gs].length) return;
      getuigen.push({ id: 'g' + (i + 1), naam: voornamen[gs].pop(), rol: gd.rol, geslacht: gs });
    });
    if (getuigen.length < 2) return null;
    var gi = 0;
    function getuige(vermijd) {
      for (var i = 0; i < getuigen.length; i++) {
        var gg = getuigen[(gi + i) % getuigen.length];
        if ((vermijd || []).indexOf(gg) === -1) { gi = (gi + i + 1) % getuigen.length; return gg; }
      }
      return getuigen[gi++ % getuigen.length];
    }
    function label(g) { return g.naam + ' (' + g.rol + ')'; }
    function gw(g) { return { getuige: label(g), Getuige: label(g) }; }

    var regGetuige = systeemNaam === 'kleding' ? getuige() : null;
    var kenmerkenTekst = [];
    if (systeemNaam === 'pas') {
      while (kenmerkenTekst.length < 3) {
        var nr = String(getal(1000, 9999));
        if (kenmerkenTekst.indexOf(nr) === -1) kenmerkenTekst.push(nr);
      }
    } else if (systeemNaam === 'wifi') {
      var tekens = 'abcdef0123456789';
      while (kenmerkenTekst.length < 3) {
        var code = kies('abcdef'.split('')) + [0, 1, 2].map(function () { return kies(tekens.split('')); }).join('');
        if (kenmerkenTekst.indexOf(code) === -1) kenmerkenTekst.push(code);
      }
    } else {
      kenmerkenTekst = t.schud(S.KLEDING).slice(0, 3);
    }
    mensen.forEach(function (m, i) {
      m.kTekst = kenmerkenTekst[i];
      m.kenmerk = (systeemNaam === 'pas' ? 'pas-' : systeemNaam === 'wifi' ? 'toestel-' : '') + slug(kenmerkenTekst[i]);
    });

    function ruimteVan(sl) { return plek.ruimtes[sl]; }

    function spoorTekst(m, waar, moment, vermijd) {
      var ru = ruimteVan(waar);
      var w = { tijd: S.klok(moment), k: m.kTekst, ruimte: ru.in, ruimteDe: ru.de };
      if (systeemNaam === 'kleding' && !plek.camera) {
        var gn = getuige(vermijd);
        Object.assign(w, gw(gn));
        return { soort: 'getuige', tekst: S.vul(trek('spoor-getuige', sys.spoorGetuige), w), g: gn };
      }
      return { soort: sys.spoorSoort, tekst: S.vul(trek('spoor-' + systeemNaam, sys.spoor), w) };
    }

    /* ---------- 6. Tweede keten: kennen of bezitten ---------- */

    var ks = wending === 'zelf' ? 'bezit' : kies(['kent', 'bezit']);
    var tweede = t.kans(0.6) ? ks : null;
    var voorwerp = 'sleutel-' + pSlug;
    D.ksWaar = tweede ? true : t.kans(0.5);
    D.ksZegt = tweede ? false : D.ksWaar;
    R.ksWaar = tweede ? t.kans(0.5) : true;
    R.ksZegt = R.ksWaar;
    A.ksWaar = t.kans(0.5);
    A.ksZegt = A.ksWaar;
    var ketenDoel = tweede ? D : R;

    /* ---------- 7. Waarheid ---------- */

    var sNaam = slachtoffer.naam;
    var sVoor = { geslacht: slachtoffer.geslacht };
    var waarheid = [];
    mensen.forEach(function (m) {
      m.avond.forEach(function (s) {
        var g = { van: tijd(s.van), tot: tijd(s.tot), wie: m.id, waar: s.waar, wat: 'is ' + ruimteVan(s.waar).in };
        if (s.daad) {
          g.wat = S.vul(S.DAAD[misdaad], { buitDe: buit ? buit.de : '', s: sNaam });
          g.daad = true;
        }
        waarheid.push(g);
      });
    });
    slachtofferAvond.forEach(function (s) {
      waarheid.push({ van: tijd(s.van), tot: tijd(s.tot), wie: 's', waar: s.waar, wat: 'is ' + ruimteVan(s.waar).in });
    });
    mensen.forEach(function (m) {
      waarheid.push({ soort: 'koppeling', kenmerk: m.kenmerk, wie: m.id, wat: m.kTekst + ' hoort bij ' + m.naam });
      if (ks === 'kent') waarheid.push({ soort: 'kent', wie: m.id, kent: 's', ja: m.ksWaar, wat: m.ksWaar ? 'kent het slachtoffer privé' : 'kent het slachtoffer niet privé' });
      else waarheid.push({ soort: 'bezit', wie: m.id, voorwerp: voorwerp, ja: m.ksWaar, wat: m.ksWaar ? 'heeft een sleutel van ' + pd.de : 'heeft geen sleutel van ' + pd.de });
    });
    var bijnaam = kies(S.BIJNAMEN);
    var bosNr = String(getal(11, 89));
    var ketenKenmerk = ks === 'kent' ? 'bijnaam-' + slug(bijnaam) : 'sleutelbos-' + bosNr;
    waarheid.push({ soort: 'koppeling', kenmerk: ketenKenmerk, wie: ketenDoel.id, wat: (ks === 'kent' ? 'de bijnaam ' + bijnaam : 'sleutelbos ' + bosNr) + ' hoort bij ' + ketenDoel.naam });

    /* ---------- 8. Bewijs ---------- */

    var bw = {};   // sleutel → { soort, tekst, feit, vrijDoor?, klopt? }
    var plekWaarden = {
      pDe: pd.de, pIn: pd.in, s: sNaam, S: S.hoofdletter(sNaam), hijS: S.hij(sVoor), HijS: S.hoofdletter(S.hij(sVoor)),
      zaak: zaakNaam, buitDe: buit ? buit.de : '', t0: S.klok(t0)
    };

    // Tijdvenster.
    var voor = S.VOOR[misdaad];
    var g1 = getuige([regGetuige]);
    bw.voor = { soort: voor.soort, tekst: S.vul(trek('voor-' + misdaad, voor.tekst), Object.assign(gw(g1), plekWaarden)), feit: null, g: g1 };
    var na = wending === 'al-weg' ? S.NA.alWeg : S.NA[misdaad];
    var bMoment = wending === 'al-weg' ? T2 + getal(1, (v1 - T2) / 5 - 1) * 5
      : misdaad === 'vermissing' ? T2 - getal(0, 1) * 5
      : T2 + getal(1, 4) * 5;
    var g2 = getuige([regGetuige]);
    bw.na = {
      soort: na.soort,
      tekst: S.vul(trek('na-' + (wending === 'al-weg' ? 'alweg' : misdaad), na.tekst), Object.assign(gw(g2), { a: S.klok(t0), b: S.klok(bMoment) }, plekWaarden)),
      feit: null,
      g: g2
    };

    // Sporen van alle drie.
    var aSporen = aAvond.filter(function (s) { return !(s.van === gedeeld.van && s.waar === gedeeld.waar) && s.tot - s.van >= 15; });
    var aSeg = kies(aSporen.length ? aSporen : aAvond);
    var momenten = {
      D: { waar: pSlug, m: tk },
      R: { waar: pSlug, m: momentIn(t, { van: v1, tot: v2 }) },
      A: { waar: aSeg.waar, m: momentIn(t, aSeg) }
    };
    if (momenten.R.m === null || momenten.A.m === null) return null;
    var regel = { D: D, R: R, A: A };
    ['D', 'R', 'A'].forEach(function (k) {
      var m = regel[k];
      var sp = spoorTekst(m, momenten[k].waar, momenten[k].m, [regGetuige]);
      bw['spoor' + k] = { soort: sp.soort, tekst: sp.tekst, g: sp.g, feit: { kenmerk: m.kenmerk, waar: momenten[k].waar, van: tijd(momenten[k].m), tot: tijd(momenten[k].m) } };
    });

    // Het register.
    var items = t.schud(mensen).map(function (m) { return S.vul(sys.item, { k: m.kTekst, naam: m.naam }); });
    var regWaarden = { lijst: S.opsomming(items) };
    if (regGetuige) Object.assign(regWaarden, gw(regGetuige));
    bw.register = {
      soort: sys.registerSoort,
      tekst: S.vul(trek('register-' + systeemNaam, sys.register), regWaarden),
      feit: mensen.map(function (m) { return { soort: 'koppeling', kenmerk: m.kenmerk, wie: m.id }; }),
      g: regGetuige
    };

    // Motieven.
    var bedragen = t.schud(plek.schulden);
    mensen.forEach(function (m, i) {
      var w = {
        naam: m.naam, bedrag: bedragen[i % bedragen.length], zijn: S.zijn(m), hij: S.hij(m),
        slachtoffer: sNaam, zaak: zaakNaam
      };
      if (buit) w.buit = buit.de;
      m.motiefTekst = S.vul(m.mot.bewijs.tekst, w);
      m.onderwerp = S.vul(m.mot.onderwerp, w);
      bw['motief' + m.id] = { soort: m.mot.bewijs.soort, tekst: m.motiefTekst, feit: null };
    });

    // Getuigen die de onschuldigen tijdens de misdaad ergens anders zien.
    anderen.forEach(function (m) {
      var segs = m.avond.filter(function (s) { return s.waar !== pSlug && s.tot - s.van >= 25; });
      if (!segs.length) segs = m.avond.filter(function (s) { return s.waar !== pSlug; });
      segs.sort(function (a, b) {
        function ov(s) { return Math.max(0, Math.min(s.tot, T2 + 20) - Math.max(s.van, T1 - 20)); }
        return ov(b) - ov(a);
      });
      var s = segs[0];
      var gv = Math.max(s.van, T1 - 20);
      var gt = Math.min(s.tot, T2 + 20);
      if (gt - gv < 15) { gv = s.van + 5; gt = s.tot - 5; }
      if (gt - gv < 10) { gv = s.van; gt = s.tot; }
      var gn = getuige([regGetuige]);
      var ru = ruimteVan(s.waar);
      m.alibi = { getuige: gn, waar: s.waar, van: gv, tot: gt };
      bw['alibi' + m.id] = {
        soort: 'getuige',
        tekst: S.zin(ctx, 'getuigePeriode', Object.assign(gw(gn), { naam: m.naam, van: S.klok(gv), tot: S.klok(gt), ruimte: ru.in })),
        feit: { wie: m.id, waar: s.waar, van: tijd(gv), tot: tijd(gt) },
        g: gn
      };
    });

    // Losse momenten: de dader buiten het venster, en een van de anderen.
    function los(m, verbodenVan, verbodenTot) {
      var segs = t.schud(m.avond.filter(function (s) { return s.waar !== pSlug; }));
      for (var i = 0; i < segs.length; i++) {
        var mo = momentIn(t, segs[i]);
        if (mo === null) continue;
        if (verbodenVan !== undefined && mo >= verbodenVan && mo <= verbodenTot) continue;
        var ru = ruimteVan(segs[i].waar);
        var w = { naam: m.naam, tijd: S.klok(mo), ruimte: ru.in };
        var tekst, soort, gn = null;
        if (plek.camera) { soort = 'camera'; tekst = S.zin(ctx, 'cameraMoment', w); }
        else {
          gn = getuige([regGetuige]);
          Object.assign(w, gw(gn));
          soort = 'getuige'; tekst = S.zin(ctx, 'getuigeMoment', w);
        }
        return { soort: soort, tekst: tekst, g: gn || null, feit: { wie: m.id, waar: segs[i].waar, van: tijd(mo), tot: tijd(mo) } };
      }
      return null;
    }
    bw.losD = los(D, y1 - 15, y2 + 15);
    bw.losX = los(kies(anderen));
    if (!bw.losD || !bw.losX) return null;

    // Tweede keten.
    var ketenW = Object.assign({ bijnaam: bijnaam, Bijnaam: bijnaam, nr: bosNr, naam: ketenDoel.naam }, plekWaarden);
    var g3 = getuige([regGetuige]);
    Object.assign(ketenW, gw(g3));
    if (ks === 'kent') {
      bw.keten1 = { soort: 'telefoon', tekst: S.vul(trek('kent-spoor', S.KENT_SPOOR), ketenW), feit: { soort: 'kent', kenmerk: ketenKenmerk, kent: 's', ja: true } };
      bw.keten2 = { soort: 'getuige', g: g3, tekst: S.vul(trek('kent-koppel', S.KENT_KOPPEL), ketenW), feit: { soort: 'koppeling', kenmerk: ketenKenmerk, wie: ketenDoel.id } };
    } else {
      bw.keten1 = { soort: 'sporen', tekst: S.vul(trek('bezit-spoor', S.BEZIT_SPOOR), ketenW), feit: { soort: 'bezit', kenmerk: ketenKenmerk, voorwerp: voorwerp, ja: true } };
      bw.keten2 = { soort: 'document', tekst: S.vul(trek('bezit-koppel', S.BEZIT_KOPPEL), ketenW), feit: { soort: 'koppeling', kenmerk: ketenKenmerk, wie: ketenDoel.id } };
    }

    // Wending: een getuige liegt om de dader te beschermen.
    var lw = null;
    if (wending === 'beschermt') {
      var lwWaar = leugen === 'wanneer' ? rb : Q;
      var lwRu = ruimteVan(lwWaar);
      var lgn = getuige([regGetuige, R.alibi.getuige, A.alibi.getuige]);
      lw = { getuige: lgn };
      bw.bescherm = {
        soort: 'getuige',
        g: lgn,
        tekst: S.zin(ctx, 'getuigePeriode', Object.assign(gw(lgn), { naam: D.naam, van: S.klok(y1 + 5), tot: S.klok(y2 - 5), ruimte: lwRu.in })),
        feit: { wie: D.id, waar: lwWaar, van: tijd(y1 + 5), tot: tijd(y2 - 5) },
        klopt: false
      };
    }

    // Nummers in willekeurige volgorde, zodat een nummer niets verraadt.
    var sleutels = t.schud(Object.keys(bw));
    sleutels.forEach(function (k, i) { bw[k].id = 'b' + (i + 1); });

    /* ---------- 9. Verklaringen ---------- */

    var verklaringen = {};
    mensen.forEach(function (m) { verklaringen[m.id] = { verdachte: m.id, beweringen: [], doorvragen: [] }; });

    function ruW(sl) {
      var ru = ruimteVan(sl);
      return { ruimte: ru.in, ruimteDe: ru.de, Ruimte: S.hoofdletter(ru.in) };
    }

    // Wat iedereen over de eigen avond zegt: vijf stukken.
    function claims(m) {
      var lijst;
      if (m === D) {
        var echt = dAvond;
        var iT1 = echt.findIndex(function (s) { return s.daad; });
        var voorS = echt[iT1 - 1];
        var naS = echt[iT1 + 1];
        var rest = echt.filter(function (s, i) { return i < iT1 - 1 || i > iT1 + 1; });
        if (leugen === 'wanneer') {
          lijst = rest.concat([
            { waar: voorS.waar, van: voorS.van, tot: y2, lieg: true, familie: 'wanneer' },
            { waar: naS.waar, van: y2, tot: naS.tot }
          ]);
        } else {
          var weg = kies(rest);
          lijst = zonder(rest, [weg]).concat([
            { waar: voorS.waar, van: voorS.van, tot: y1 },
            { waar: Q, van: y1, tot: y2, lieg: true, familie: leugen === 'met' ? 'met' : 'plek', met: leugen === 'met' ? A : null },
            { waar: naS.waar, van: y2, tot: naS.tot }
          ]);
        }
      } else {
        var verbergbaar = m.avond.filter(function (s) { return !(s.van === gedeeld.van && s.waar === gedeeld.waar); });
        var verberg = m === R && t.kans(0.5) ? m.avond.filter(function (s) { return s.waar === pSlug; })[0] : kies(verbergbaar);
        lijst = zonder(m.avond, [verberg]).map(function (s) { return { waar: s.waar, van: s.van, tot: s.tot }; });
      }
      lijst.sort(function (a, b) { return a.van - b.van; });
      // Eén stuk in de 'wanneer'-vorm, bij iedereen.
      if (!lijst.some(function (s) { return s.familie === 'wanneer'; })) {
        var vrij = lijst.filter(function (s) { return !s.familie && !(s.van === gedeeld.van && s.waar === gedeeld.waar); });
        kies(vrij).familie = 'wanneer';
      }
      return lijst;
    }

    var metZegger = kies(anderen);
    var metAnder = metZegger === R ? A : R;

    function bewering(m, tekst, feit, onderwerp, lieg) {
      return { tekst: tekst, feit: feit, onderwerp: onderwerp, lieg: lieg || false };
    }

    var hoofdleugen = {};
    mensen.forEach(function (m) {
      var lijst = [];
      claims(m).forEach(function (c) {
        var w = Object.assign({ van: S.klok(c.van), tot: S.klok(c.tot) }, ruW(c.waar));
        var feit = { wie: m.id, waar: c.waar, van: tijd(c.van), tot: tijd(c.tot) };
        var familie = c.familie || 'plek';
        var metWie = c.met || null;
        if (m === metZegger && c.van === gedeeld.van && c.waar === gedeeld.waar) { familie = 'met'; metWie = metAnder; }
        if (familie === 'met') {
          w.wie = metWie.naam; w.Wie = metWie.naam;
          feit.met = [metWie.id];
        }
        var onderwerp = familie === 'plek' ? 'waar' : familie;
        var b = bewering(m, S.stem(ctx, m.stijl, S.zin(ctx, familie, w), 0.7), feit, onderwerp, c.lieg);
        if (c.lieg) hoofdleugen[m.id] = b;
        lijst.push(b);
      });

      // Wie zag ik?
      var doelen = mensen.filter(function (x) { return x !== m; });
      var zag = null;
      if (m === A && t.kans(0.4)) {
        var bezoek = R.avond.filter(function (s) { return s.waar === pSlug; })[0];
        var mo = momentIn(t, bezoek);
        if (mo !== null) zag = { x: R, waar: pSlug, m: mo };
      }
      for (var p = 0; !zag && p < 20; p++) {
        var x = kies(doelen);
        var seg = kies(x.avond.filter(function (s) { return s.waar !== pSlug; }));
        var mm = momentIn(t, seg);
        if (mm === null) continue;
        if (x === D && mm >= y1 - 15 && mm <= y2 + 15) continue;
        if (m === D && mm >= y1 && mm <= y2) continue;
        zag = { x: x, waar: seg.waar, m: mm };
      }
      if (!zag) return;
      var zw = Object.assign({ tijd: S.klok(zag.m), wie: zag.x.naam, Wie: zag.x.naam }, ruW(zag.waar));
      var zagB = bewering(m, S.stem(ctx, m.stijl, S.zin(ctx, 'zag', zw), 0.7), { wie: zag.x.id, waar: zag.waar, van: tijd(zag.m), tot: tijd(zag.m) }, 'zag');

      // Kennen of bezitten.
      var ksFamilie = ks === 'kent' ? (m.ksZegt ? 'kentJa' : 'kentNee') : (m.ksZegt ? 'bezitJa' : 'bezitNee');
      var kw = {
        s: sNaam, S: sNaam,
        voorwerp: 'een sleutel van ' + pd.de, voorwerpKort: 'sleutel van ' + pd.de,
        VoorwerpKort: 'Sleutel van ' + pd.de, voorwerpDe: 'de sleutel van ' + pd.de
      };
      var ksFeit = ks === 'kent' ? { soort: 'kent', wie: m.id, kent: 's', ja: m.ksZegt } : { soort: 'bezit', wie: m.id, voorwerp: voorwerp, ja: m.ksZegt };
      var ksB = bewering(m, S.stem(ctx, m.stijl, S.zin(ctx, ksFamilie, kw), 0.7), ksFeit, ks, m === D && !!tweede);
      if (m === D && tweede) hoofdleugen.tweede = ksB;

      // Extra's op een willekeurige plek tussen de rest.
      [zagB, ksB].forEach(function (b) { lijst.splice(getal(1, lijst.length), 0, b); });
      lijst.forEach(function (b, i) {
        var uit = {
          id: m.id + '-' + (i + 1), tekst: b.tekst, feit: b.feit, klopt: !b.lieg,
          liegtOver: b.lieg ? 'daad' : null, weerlegdDoor: [], onderwerp: b.onderwerp
        };
        b.uit = uit;
        verklaringen[m.id].beweringen.push(uit);
      });
    });
    if (!hoofdleugen[D.id]) return null;
    if (verklaringen[D.id].beweringen.length !== 7 || anderen.some(function (m) { return verklaringen[m.id].beweringen.length !== 7; })) return null;
    hoofdleugen[D.id].uit.weerlegdDoor = [bw.spoorD.id, bw.register.id];
    if (tweede) hoofdleugen.tweede.uit.weerlegdDoor = [bw.keten1.id, bw.keten2.id];
    if (!zelfdeVorm(verklaringen, D, anderen)) return null;

    /* ---------- 10. Doorvragen ---------- */

    // soort: wat voor vraag; antwoordSoort: wat voor antwoord (zie de checker-regel 'antwoord-past').
    function vraag(m, v, a, nodig, soort, antwoordSoort) {
      verklaringen[m.id].doorvragen.push({ vraag: v, antwoord: a, nodig: nodig || null, soort: soort, antwoordSoort: antwoordSoort });
      return m.id + ':' + (verklaringen[m.id].doorvragen.length - 1);
    }
    // De stem komt achter het antwoord, zodat het antwoord zelf voorop staat.
    function praat(m, tekst) { return S.stem(ctx, m.stijl, tekst, 1, true); }

    var wijzer = kies(anderen);
    var sleutelVraag = {};
    mensen.forEach(function (m) {
      // 0. Bevestigen.
      var vt = m === D ? vijf((y1 + y2) / 2) : vijf((m.alibi.van + m.alibi.tot) / 2);
      var antwoord0;
      var soort0 = 'persoon';
      if (m === D) {
        if (lw) antwoord0 = S.zin(ctx, 'antwoordGetuige', { getuige: lw.getuige.naam, Getuige: lw.getuige.naam });
        else if (leugen === 'met') antwoord0 = S.zin(ctx, 'antwoordMet', Object.assign({ wie: A.naam, Wie: A.naam, hem: S.hem(A) }, ruW(Q)));
        else { antwoord0 = S.zin(ctx, 'antwoordAlleen', {}); soort0 = 'niemand'; }
      } else {
        antwoord0 = S.zin(ctx, 'antwoordGetuige', { getuige: m.alibi.getuige.naam, Getuige: m.alibi.getuige.naam });
      }
      sleutelVraag[m.id] = { v0: vraag(m, S.zin(ctx, 'vraagBevestigen', { tijd: S.klok(vt) }), praat(m, antwoord0), null, 'wie', soort0) };

      // 1. Band met het slachtoffer.
      if (wending === 'zelf' && m === D) {
        vraag(m, S.vul(trek('zaken-vraag', S.ZAKEN_VRAAG), { zaak: zaakNaam }), praat(m, trek('zaken-antwoord', S.ZAKEN_ANTWOORD)), null, 'hoe', 'omschrijving');
      } else {
        var kent = ks === 'kent' ? m.ksZegt : t.kans(0.5);
        vraag(m, S.zin(ctx, 'vraagRelatie', { s: sNaam }), praat(m, S.zin(ctx, kent ? 'antwoordRelatieJa' : 'antwoordRelatieNee', { s: sNaam })), null, 'hoe', 'omschrijving');
      }

      // 2. Een reden?
      var rv = S.ZINNEN.vraagReden[misdaad];
      sleutelVraag[m.id].v2 = vraag(m, S.vul(trek('vraagReden-' + misdaad, rv), { buitDe: buit ? buit.de : '', s: sNaam, zaak: zaakNaam }), S.ontkennen(ctx, m.stijl), null, 'janee', 'nee');

      // 3. Iets gezien?
      var a3;
      var soort3 = 'nee';
      if (m === wijzer) {
        a3 = S.vul(trek('wijzer-' + systeemNaam, sys.wijzer), regGetuige ? { getuige: regGetuige.naam, Getuige: regGetuige.naam } : {});
      } else {
        var doel = kies(mensen.filter(function (x) { return x !== m; }));
        var seg = kies(doel.avond.filter(function (s) { return s.waar !== pSlug && !(doel === D && s.tot >= y1 - 15 && s.van <= y2 + 15); }).concat([null]));
        var mo = seg ? momentIn(t, seg) : null;
        if (mo !== null && !(m === D && mo >= y1 && mo <= y2)) {
          a3 = S.zin(ctx, 'antwoordZagBij', Object.assign({ tijd: S.klok(mo), wie: doel.naam, Wie: doel.naam, hij: S.hij(doel) }, ruW(seg.waar)));
          soort3 = 'ja';
        } else {
          a3 = S.zin(ctx, 'antwoordNiets', {});
        }
      }
      sleutelVraag[m.id].v3 = vraag(m, S.zin(ctx, 'vraagGezien', {}), praat(m, a3), null, 'janee', soort3);

      // 4. Het eigen spoor (gaat open met het register).
      vraag(m, S.vul(sys.vraag, { k: m.kTekst, getuige: regGetuige ? regGetuige.naam : '' }), praat(m, trek('uitgeleend', S.UITGELEEND)), bw.register.id, 'janee', 'nee');

      // 5. Het motief (gaat open met het bewijs daarvan).
      vraag(m, S.zin(ctx, 'vraagMotief', { onderwerp: m.onderwerp }), praat(m, m.mot.toegeven), bw['motief' + m.id].id, 'uitleg', 'uitleg');

      // 6. Dader: na het ontmaskeren. Anderen: na hun alibi-getuige.
      if (m === D) {
        vraag(m, S.zin(ctx, 'vraagOntmaskerd', { tijd: S.klok(tk), van: S.klok(y1), tot: S.klok(y2) }), S.vul(S.uitvlucht(ctx, m.stijl), { pIn: pd.in, PIn: S.hoofdletter(pd.in) }), hoofdleugen[D.id].uit.id, 'waar', 'plek');
      } else {
        var al = m.alibi;
        var bvw = Object.assign({ getuige: al.getuige.naam, Getuige: al.getuige.naam, van: S.klok(al.van), tot: S.klok(al.tot) }, ruW(al.waar));
        vraag(m, S.vul(trek('bevestig-vraag', S.BEVESTIG_VRAAG), bvw), praat(m, trek('bevestig', S.BEVESTIG)), bw['alibi' + m.id].id, 'janee', 'ja');
      }
    });

    /* ---------- 11. Bewijs verdienen ---------- */

    var vrijSpoor = kies(['spoorD', 'spoorR', 'spoorA']);
    ['spoorD', 'spoorR', 'spoorA'].forEach(function (k) { if (k !== vrijSpoor) bw[k].vrijDoor = [bw[vrijSpoor].id]; });
    bw.register.vrijDoor = [sleutelVraag[wijzer.id].v3];
    mensen.forEach(function (m) { bw['motief' + m.id].vrijDoor = [sleutelVraag[m.id].v2]; });
    anderen.forEach(function (m) { bw['alibi' + m.id].vrijDoor = [sleutelVraag[m.id].v0]; });
    bw.keten2.vrijDoor = [bw.keten1.id];
    if (bw.bescherm) bw.bescherm.vrijDoor = [sleutelVraag[D.id].v0];

    /* ---------- 12. Verhaal: slachtoffer, achtergrond, relaties, inleiding ---------- */

    var slachtofferId = slachtoffer.id;
    var relSoort = slachtofferSoort === 'zelf' ? 'eigenaar' : slachtofferSoort;
    var verdachten = mensen.map(function (m) {
      var achtergrond;
      if (m.rol === eigenaar.rol && wending === 'zelf') {
        achtergrond = S.vul('Is al {jaren} jaar {rol} van {zaak}. Kent elk hoekje van het gebouw.', { jaren: getal(6, 25), rol: m.rol, zaak: zaakNaam });
      } else {
        achtergrond = S.vul(trek('achtergrond', S.ACHTERGROND), { jaren: getal(2, 22), rol: m.rol, zaak: zaakNaam, stad: plek.stad, zijn: S.zijn(m), hij: S.hij(m) });
      }
      var relaties = [];
      if (m.id !== slachtofferId) {
        relaties.push({ met: slachtofferId, tekst: S.vul(trek('relatie-' + relSoort, S.RELATIE_SLACHTOFFER[relSoort]), { s: sNaam, S: sNaam, zijn: S.zijn(m) }) });
      }
      var ander = kies(mensen.filter(function (x) { return x !== m && x.id !== slachtofferId; }).concat(m.id === slachtofferId ? [] : []));
      if (!ander) ander = kies(mensen.filter(function (x) { return x !== m; }));
      relaties.push({ met: ander.id, tekst: S.vul(trek('relatie-ander', S.RELATIE_ANDER), { x: ander.naam, zijn: S.zijn(m) }) });
      return {
        id: m.id, naam: m.naam, geslacht: m.geslacht, rol: m.rol,
        bigFive: m.bigFive, darkTriad: m.darkTriad, motief: m.mot.motief, geheim: null,
        achtergrond: achtergrond, relaties: relaties
      };
    }).sort(function (x, y) { return x.id < y.id ? -1 : 1; });

    var sTekst = S.vul(trek('slachtoffer-' + relSoort, S.SLACHTOFFER[relSoort]), {
      S: sNaam, rol: slachtoffer.rol, zaak: zaakNaam, jaren: getal(4, 30), HijS: S.hoofdletter(S.hij(sVoor))
    }) + ' ' + trek('slachtoffer-extra', S.SLACHTOFFER_EXTRA);
    var slachtofferUit = { naam: sNaam, geslacht: slachtoffer.geslacht, rol: slachtoffer.rol, beschrijving: sTekst };
    if (slachtofferSoort === 'zelf') slachtofferUit.verdachte = D.id;

    var gebruikteGetuigen = getuigen.filter(function (g) { return Object.keys(bw).some(function (k) { return bw[k].g === g && bw[k].tekst.indexOf(label(g)) !== -1; }); });
    var vinder = gebruikteGetuigen.length ? label(kies(gebruikteGetuigen)) : 'de schoonmaker';
    var verhaal = Object.assign({}, plekWaarden, {
      rolS: slachtoffer.rol, hemS: S.hem(sVoor), zijnS: S.zijn(sVoor), ZijnS: S.hoofdletter(S.zijn(sVoor)),
      tEind: S.klok(tEind), tBegin: S.klok(B), waarde: buit ? buit.waarde : '', bedrag: kies(plek.schulden),
      vinder: vinder, Vinder: S.hoofdletter(vinder), stad: plek.stad,
      Buit: buit ? S.hoofdletter(buit.de) : '', buitDe: buit ? buit.de : ''
    });
    var gebeurdLijst = wending === 'zelf' ? S.GEBEURD.diefstalZelf : S.GEBEURD[misdaad];
    var lijstNamen = S.opsomming(t.schud(mensen).map(function (m) { return m.naam + ' (' + m.rol + ')'; }));
    var inleiding = [
      trek('aankomst', S.AANKOMST) + ' Het is ' + kies(plek.momenten) + ', bij ' + plek.gebouw + '. ' + kies(plek.sfeer),
      S.vul(trek('gebeurd-' + (wending === 'zelf' ? 'zelf' : misdaad), gebeurdLijst), verhaal),
      S.vul(trek('aanwezig', S.AANWEZIG), { lijst: lijstNamen, tBegin: S.klok(B) }),
      S.vul(trek('opdracht-' + misdaad, S.OPDRACHT[misdaad]), verhaal)
    ].join('\n\n');
    var titel = S.vul(trek('titel-' + misdaad, S.TITELS[misdaad]), verhaal);

    /* ---------- 13. Alles in het zaak-formaat ---------- */

    var bewijs = sleutels.map(function (k) {
      var b = bw[k];
      var uit = { id: b.id, soort: b.soort, tekst: b.tekst, feit: b.feit };
      if (b.g && b.tekst.indexOf(label(b.g)) !== -1) uit.getuige = b.g.id;
      if (b.vrijDoor) uit.vrijDoor = b.vrijDoor;
      if (b.klopt === false) uit.klopt = false;
      return uit;
    });

    var getuigenUit = getuigen
      .filter(function (g) { return bewijs.some(function (b) { return b.getuige === g.id; }); })
      .map(function (g) { return { id: g.id, naam: g.naam, rol: g.rol }; })
      .sort(function (a, b) { return a.id < b.id ? -1 : 1; });

    // Wie noemt een antwoord? Alleen mensen die in de zaak bestaan.
    var bekend = mensen.map(function (m) { return { id: m.id, naam: m.naam }; });
    if (slachtofferSoort !== 'zelf') bekend.push({ id: 's', naam: sNaam });
    getuigenUit.forEach(function (g) { bekend.push({ id: g.id, naam: g.naam }); });
    function noemt(tekst, naam) {
      return new RegExp('(^|[^A-Za-zÀ-ÿ])' + naam.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&') + '([^A-Za-zÀ-ÿ]|$)').test(tekst);
    }
    var verwijzingOk = true;
    mensen.forEach(function (m) {
      verklaringen[m.id].doorvragen.forEach(function (d) {
        var ids = bekend.filter(function (p) { return p.id !== m.id && noemt(d.antwoord, p.naam); }).map(function (p) { return p.id; });
        if (ids.length) d.verwijst = ids;
        if (d.antwoordSoort === 'persoon' && !ids.length) verwijzingOk = false;
      });
    });
    if (!verwijzingOk) return null;

    meta.misdaad = misdaad;
    meta.wending = wending;
    meta.leugen = leugen;
    meta.tweede = tweede;
    meta.systeem = systeemNaam;
    meta.motieven = mensen.map(function (m) { return m.mot.motief; });

    return {
      id: 'dienst-' + seed,
      titel: titel,
      inleiding: inleiding,
      soort: 'gegenereerd',
      seed: seed,
      level: level,
      misdaad: misdaad,
      locatie: locatie,
      slachtoffer: slachtofferUit,
      getuigen: getuigenUit,
      verdachten: verdachten,
      waarheid: waarheid,
      bewijs: bewijs,
      verklaringen: verdachten.map(function (v) { return verklaringen[v.id]; }),
      oplossing: {
        daders: [D.id],
        motief: D.mot.motief,
        sleutelbewijs: [bw.spoorD.id, bw.register.id, bw['motief' + D.id].id]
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
