/*
 * Motief – checker.js
 * Test een zaak automatisch op de regels uit "De checker" in PLAN.md.
 *
 * Meldingen noemen alleen de regel en de soort fout, nooit namen, zinnen,
 * ids van verdachten of de oplossing (zie CLAUDE.md, "Geen spoilers").
 *
 * Werkt in de browser (Motief.checker) en in Node (require of als opdracht):
 *   node js/checker/checker.js                 controleert alle zaken in data/zaken/
 *   node js/checker/checker.js pad/naar.json   controleert losse bestanden
 */
(function (wortel, maak) {
  'use strict';
  var checker = maak();
  if (typeof module === 'object' && module.exports) {
    module.exports = checker;
    if (typeof require === 'function' && require.main === module) {
      checker.opdracht(process.argv.slice(2));
    }
  } else {
    wortel.Motief = wortel.Motief || {};
    wortel.Motief.checker = checker;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var REGELS = [
    'formaat',
    'uniek-oplosbaar',
    'leugens-ontmaskerbaar',
    'redeneerketen',
    'geen-valse-dader',
    'geen-verraad',
    'waarheid-klopt',
    'realistisch',
    'level-klopt',
    'tekst-af',
    'bewijs-bereikbaar',
    'antwoord-past',
    'verwijzing-bestaat'
  ];

  /*
   * Per level: aantal verdachten en daders, of onschuldigen liegen, hoeveel bewijsstukken je
   * minstens nodig hebt om een leugen te ontmaskeren (stappen), en de omvang van een gegenereerde zaak.
   */
  var LEVELS = {
    agent: { verdachten: 3, daders: 1, onschuldigenLiegen: false, stappen: 2, omvang: { beweringen: 6, doorvragen: 5, bewijs: 10 } },
    rechercheur: { verdachten: 4, daders: 1, onschuldigenLiegen: true, stappen: 3, omvang: { beweringen: 7, doorvragen: 6, bewijs: 13 } },
    inspecteur: { verdachten: 5, daders: 1, onschuldigenLiegen: true, stappen: 3, omvang: { beweringen: 7, doorvragen: 6, bewijs: 15 } },
    hoofdinspecteur: { verdachten: 6, daders: 2, onschuldigenLiegen: true, stappen: 4, omvang: { beweringen: 8, doorvragen: 7, bewijs: 17 } }
  };

  /* =====================================================================
   * Een klein JSON-schema-controleprogramma (genoeg voor schema.json):
   * type, enum, pattern, minLength, minimum, maximum, minItems, maxItems,
   * items, properties, required, additionalProperties: false, oneOf, $ref.
   * Meldingen noemen alleen het pad, nooit de waarde.
   * ===================================================================== */

  function soortVan(w) {
    if (w === null) return 'null';
    if (Array.isArray(w)) return 'array';
    if (typeof w === 'number') return Number.isInteger(w) ? 'integer' : 'number';
    return typeof w;
  }

  function klopType(verwacht, w) {
    var s = soortVan(w);
    var lijst = Array.isArray(verwacht) ? verwacht : [verwacht];
    return lijst.some(function (t) {
      return t === s || (t === 'number' && s === 'integer');
    });
  }

  function zoekRef(wortelSchema, ref) {
    if (ref.indexOf('#/') !== 0) throw new Error('Alleen lokale $ref wordt ondersteund.');
    return ref.slice(2).split('/').reduce(function (o, deel) { return o[deel]; }, wortelSchema);
  }

  function valideer(schema, w, wortelSchema, pad, fouten) {
    if (schema.$ref) {
      valideer(zoekRef(wortelSchema, schema.$ref), w, wortelSchema, pad, fouten);
      return;
    }
    if (schema.oneOf) {
      var passend = schema.oneOf.filter(function (sub) {
        var f = [];
        valideer(sub, w, wortelSchema, pad, f);
        return f.length === 0;
      }).length;
      if (passend !== 1) fouten.push(pad + ': past niet bij precies één toegestane vorm');
      return;
    }
    if (schema.type && !klopType(schema.type, w)) {
      fouten.push(pad + ': verkeerd type');
      return;
    }
    if (schema.enum && schema.enum.indexOf(w) === -1) {
      fouten.push(pad + ': waarde niet toegestaan');
    }
    if (typeof w === 'string') {
      if (schema.minLength !== undefined && w.length < schema.minLength) fouten.push(pad + ': te kort');
      if (schema.pattern && !new RegExp(schema.pattern).test(w)) fouten.push(pad + ': verkeerde vorm');
    }
    if (typeof w === 'number') {
      if (schema.minimum !== undefined && w < schema.minimum) fouten.push(pad + ': te klein');
      if (schema.maximum !== undefined && w > schema.maximum) fouten.push(pad + ': te groot');
    }
    if (Array.isArray(w)) {
      if (schema.minItems !== undefined && w.length < schema.minItems) fouten.push(pad + ': te weinig items');
      if (schema.maxItems !== undefined && w.length > schema.maxItems) fouten.push(pad + ': te veel items');
      if (schema.items) {
        w.forEach(function (item, i) { valideer(schema.items, item, wortelSchema, pad + '/' + i, fouten); });
      }
    }
    if (soortVan(w) === 'object') {
      (schema.required || []).forEach(function (sleutel) {
        if (!Object.prototype.hasOwnProperty.call(w, sleutel)) fouten.push(pad + '/' + sleutel + ': ontbreekt');
      });
      var props = schema.properties || {};
      Object.keys(w).forEach(function (sleutel) {
        if (props[sleutel]) {
          valideer(props[sleutel], w[sleutel], wortelSchema, pad + '/' + sleutel, fouten);
        } else if (schema.additionalProperties === false) {
          fouten.push(pad + '/' + sleutel + ': onbekend veld');
        }
      });
    }
  }

  function valideerSchema(schema, zaak) {
    var fouten = [];
    valideer(schema, zaak, schema, '', fouten);
    return fouten;
  }


  /* =====================================================================
   * Tijd en plaats
   * ===================================================================== */

  // Een zaakdag loopt van 06:00 tot 06:00.
  function minuten(tijd) {
    var delen = tijd.split(':');
    var m = Number(delen[0]) * 60 + Number(delen[1]);
    return m < 360 ? m + 1440 : m;
  }

  function periode(x) {
    return [minuten(x.van), minuten(x.tot)];
  }

  function isMoment(p) {
    return p[0] === p[1];
  }

  // Overlappen twee perioden echt (niet alleen een rand)? Momenten tellen binnen een periode.
  function overlap(a, b) {
    if (isMoment(a) && isMoment(b)) return a[0] === b[0];
    if (isMoment(a)) return b[0] < a[0] && a[0] < b[1];
    if (isMoment(b)) return a[0] < b[0] && b[0] < a[1];
    return a[0] < b[1] && b[0] < a[1];
  }

  // Raken twee perioden elkaar, randen meegeteld?
  function raakt(a, b) {
    return a[0] <= b[1] && b[0] <= a[1];
  }

  /* =====================================================================
   * Feiten en atomen
   *
   * Een feit is een plek (wie, waar, van, tot, eventueel met wie), kent
   * (wie had persoonlijk contact met wie), bezit (wie had een voorwerp) of
   * koppeling (een spoor zoals een pasnummer hoort bij een persoon).
   * Een plek-feit met `met` wordt opgesplitst in losse atomen, één per persoon.
   * Een atoom met een kenmerk in plaats van wie wordt pas een persoon als
   * er een koppeling bij is.
   * ===================================================================== */

  function soortFeit(f) {
    return f.soort || 'plek';
  }

  // Alle feiten van een bewijsstuk (feit mag null, één feit of een lijst zijn).
  function feitenVan(b) {
    if (!b || !b.feit) return [];
    return Array.isArray(b.feit) ? b.feit : [b.feit];
  }

  function atomen(f) {
    var s = soortFeit(f);
    var basis = { soort: s, wie: f.wie || null, kenmerk: f.kenmerk || null };
    if (s === 'plek') {
      var lijst = [Object.assign({}, basis, { waar: f.waar, van: f.van, tot: f.tot })];
      (f.met || []).forEach(function (m) {
        lijst.push({ soort: 'plek', wie: m, kenmerk: null, waar: f.waar, van: f.van, tot: f.tot });
      });
      return lijst;
    }
    if (s === 'kent') return [Object.assign(basis, { kent: f.kent, ja: f.ja })];
    if (s === 'bezit') return [Object.assign(basis, { voorwerp: f.voorwerp, ja: f.ja })];
    return [Object.assign(basis, { soort: 'koppeling' })];
  }

  function identiteit(a) {
    return a.wie ? 'p:' + a.wie : 'k:' + a.kenmerk;
  }

  function atoomBotst(a, b) {
    if (a.soort !== b.soort) return false;
    if (a.soort === 'koppeling') return a.kenmerk === b.kenmerk && a.wie !== b.wie;
    if (identiteit(a) !== identiteit(b)) return false;
    if (a.soort === 'plek') return a.waar !== b.waar && overlap(periode(a), periode(b));
    if (a.soort === 'kent') return a.kent === b.kent && a.ja !== b.ja;
    return a.voorwerp === b.voorwerp && a.ja !== b.ja;
  }

  // Botsen twee feiten (zonder sporen te koppelen)? Bijvoorbeeld dezelfde persoon tegelijk op twee plekken.
  function botst(f1, f2) {
    var a = atomen(f1);
    var b = atomen(f2);
    return a.some(function (x) { return b.some(function (y) { return atoomBotst(x, y); }); });
  }

  // Koppel sporen aan personen met de koppelingen uit dezelfde lijst feiten.
  function koppel(feiten) {
    var kop = {};
    feiten.forEach(function (f) { if (soortFeit(f) === 'koppeling') kop[f.kenmerk] = f.wie; });
    var uit = [];
    feiten.forEach(function (f) {
      atomen(f).forEach(function (a) {
        if (!a.wie && a.kenmerk && kop[a.kenmerk]) a = Object.assign({}, a, { wie: kop[a.kenmerk], kenmerk: null });
        uit.push(a);
      });
    });
    return uit;
  }

  // Wat volgt er uit een set bewijsstukken (en eventueel ware beweringen)?
  function afleiden(stukken) {
    var feiten = [];
    stukken.forEach(function (s) {
      if (!s) return;
      if ('liegtOver' in s) feiten.push(s.feit);            // een bewering
      else feitenVan(s).forEach(function (f) { feiten.push(f); });  // een bewijsstuk
    });
    return koppel(feiten);
  }

  // Weerleggen deze stukken samen het feit?
  function weerlegt(feit, stukken) {
    var af = afleiden(stukken);
    return atomen(feit).some(function (a) { return af.some(function (b) { return atoomBotst(a, b); }); });
  }

  /* ---------- De waarheid ---------- */

  function waarheidAtomen(zaak) {
    return koppel(zaak.waarheid);
  }

  function waarheidKoppelingen(zaak) {
    var kop = {};
    zaak.waarheid.forEach(function (g) { if (g.soort === 'koppeling') kop[g.kenmerk] = g.wie; });
    return kop;
  }

  function plekGebeurtenissen(zaak) {
    return zaak.waarheid.filter(function (g) { return !g.soort; });
  }

  // Is een plek-atoom volledig gedekt door de waarheid (zelfde persoon, zelfde plek, de hele periode)?
  function gedekt(a, waarheid) {
    var p = periode(a);
    var blokken = waarheid
      .filter(function (g) { return !g.soort && g.wie === a.wie && g.waar === a.waar; })
      .map(periode)
      .sort(function (x, y) { return x[0] - y[0]; });
    var samen = [];
    blokken.forEach(function (b) {
      var laatste = samen[samen.length - 1];
      if (laatste && b[0] <= laatste[1]) laatste[1] = Math.max(laatste[1], b[1]);
      else samen.push([b[0], b[1]]);
    });
    return samen.some(function (b) { return b[0] <= p[0] && p[1] <= b[1]; });
  }

  // Klopt een atoom met de waarheid? Sporen worden eerst via de echte koppelingen aan een persoon gehangen.
  function atoomWaar(a, zaak, wAtomen, kop) {
    if (!a.wie && a.kenmerk) {
      if (!kop[a.kenmerk]) return false;
      a = Object.assign({}, a, { wie: kop[a.kenmerk], kenmerk: null });
    }
    if (wAtomen.some(function (w) { return atoomBotst(a, w); })) return false;
    if (a.soort === 'plek') return gedekt(a, zaak.waarheid);
    return wAtomen.some(function (w) {
      if (w.soort !== a.soort) return false;
      if (a.soort === 'koppeling') return w.kenmerk === a.kenmerk && w.wie === a.wie;
      if (w.wie !== a.wie) return false;
      if (a.soort === 'kent') return w.kent === a.kent && w.ja === a.ja;
      return w.voorwerp === a.voorwerp && w.ja === a.ja;
    });
  }

  function feitWaar(f, zaak) {
    var w = waarheidAtomen(zaak);
    var kop = waarheidKoppelingen(zaak);
    return atomen(f).every(function (a) { return atoomWaar(a, zaak, w, kop); });
  }

  function feitBotstMetWaarheid(f, zaak) {
    var w = waarheidAtomen(zaak);
    var kop = waarheidKoppelingen(zaak);
    return atomen(f).some(function (a) {
      if (!a.wie && a.kenmerk && kop[a.kenmerk]) a = Object.assign({}, a, { wie: kop[a.kenmerk], kenmerk: null });
      return w.some(function (x) { return atoomBotst(a, x); });
    });
  }

  /* =====================================================================
   * Hulpjes om de zaak te doorlopen
   * ===================================================================== */

  function alleBeweringen(zaak) {
    var lijst = [];
    zaak.verklaringen.forEach(function (v) {
      v.beweringen.forEach(function (b) { lijst.push({ spreker: v.verdachte, b: b }); });
    });
    return lijst;
  }

  function bewijsMetFeit(zaak) {
    return zaak.bewijs.filter(function (b) { return feitenVan(b).length > 0; });
  }

  // Bewijs waar de speler op kan bouwen: alles behalve een getuige die liegt.
  function betrouwbaar(zaak) {
    return bewijsMetFeit(zaak).filter(function (b) { return b.klopt !== false; });
  }

  function daadGebeurtenissen(zaak) {
    return zaak.waarheid.filter(function (g) { return !g.soort && g.daad === true; });
  }

  // Het tijdvak waarin de misdaad gebeurde (van het begin van de eerste tot het eind van de laatste daad).
  function misdaadVenster(zaak) {
    var daden = daadGebeurtenissen(zaak).map(periode);
    if (!daden.length) return null;
    return [
      Math.min.apply(null, daden.map(function (p) { return p[0]; })),
      Math.max.apply(null, daden.map(function (p) { return p[1]; }))
    ];
  }

  function isDader(zaak, id) {
    return zaak.oplossing.daders.indexOf(id) !== -1;
  }

  function vindBewijs(zaak, id) {
    return zaak.bewijs.filter(function (b) { return b.id === id; })[0];
  }

  function vindBewering(zaak, id) {
    return alleBeweringen(zaak).filter(function (x) { return x.b.id === id; })[0];
  }

  // Alle deelverzamelingen van `lijst` met precies `k` elementen, één voor één aan `doe` gegeven (stopt bij true).
  function combinaties(lijst, k, doe) {
    var keuze = [];
    function stap(start) {
      if (keuze.length === k) return doe(keuze.slice());
      for (var i = start; i < lijst.length; i++) {
        keuze.push(lijst[i]);
        if (stap(i + 1)) return true;
        keuze.pop();
      }
      return false;
    }
    return stap(0);
  }

  // Het kleinste aantal betrouwbare bewijsstukken dat samen het feit weerlegt (tot en met `max`, anders Infinity).
  function kleinsteWeerlegging(zaak, feit, max) {
    var stukken = betrouwbaar(zaak);
    for (var k = 1; k <= Math.min(max, stukken.length); k++) {
      if (combinaties(stukken, k, function (set) { return weerlegt(feit, set); })) return k;
    }
    return Infinity;
  }

  /*
   * Wat de speler zelf kan afleiden, zonder `klopt`, `liegtOver` of `waarheid` te zien.
   * Alleen betrouwbaar bewijs telt; verklaringen kunnen gelogen zijn.
   */
  function spelerAnalyse(zaak) {
    var daden = daadGebeurtenissen(zaak);
    var venster = misdaadVenster(zaak);
    var af = afleiden(betrouwbaar(zaak)).filter(function (a) { return a.soort === 'plek' && a.wie; });
    var daadPlekken = daden.map(function (g) { return g.waar; });

    function opPlaatsDelict(id, atomenLijst) {
      return (atomenLijst || af).some(function (a) {
        return a.soort === 'plek' && a.wie === id && daden.some(function (g) {
          return g.waar === a.waar && raakt(periode(a), periode(g));
        });
      });
    }

    function ontmaskerdTijdensMisdaad(id) {
      return zaak.verklaringen.some(function (v) {
        return v.verdachte === id && v.beweringen.some(function (b) {
          return atomen(b.feit).some(function (x) {
            return x.soort === 'plek' && x.wie === id && raakt(periode(x), venster) &&
              af.some(function (a) { return atoomBotst(x, a); });
          });
        });
      });
    }

    function bewezenElders(id) {
      return af.some(function (a) {
        return a.wie === id && daadPlekken.indexOf(a.waar) === -1 &&
          daden.some(function (g) { return overlap(periode(a), periode(g)); });
      });
    }

    var kandidaten = zaak.verdachten
      .map(function (v) { return v.id; })
      .filter(function (id) {
        return opPlaatsDelict(id) || (ontmaskerdTijdensMisdaad(id) && !bewezenElders(id));
      });

    return { kandidaten: kandidaten, opPlaatsDelict: opPlaatsDelict };
  }

  /* =====================================================================
   * Bewijs verdienen (vrijDoor) en ontmaskeren
   * ===================================================================== */

  // Een doorvraag-sleutel: "v1:0" is doorvraag 0 van verdachte v1.
  function bestaatDoorvraag(zaak, sleutel) {
    var delen = sleutel.split(':');
    var v = zaak.verklaringen.filter(function (x) { return x.verdachte === delen[0]; })[0];
    return !!(v && v.doorvragen[Number(delen[1])]);
  }

  // Ligt dit bewijs vrij, gegeven wat de speler al heeft onderzocht en gevraagd?
  function isVrij(bewijs, geopend, gevraagd) {
    if (!bewijs.vrijDoor) return true;
    return bewijs.vrijDoor.some(function (bron) {
      return bron.indexOf(':') === -1 ? geopend.indexOf(bron) !== -1 : gevraagd.indexOf(bron) !== -1;
    });
  }

  // Ids van al het bewijs dat nu vrij ligt.
  function vrijBewijs(zaak, geopend, gevraagd) {
    return zaak.bewijs
      .filter(function (b) { return isVrij(b, geopend || [], gevraagd || []); })
      .map(function (b) { return b.id; });
  }

  // Gaat een doorvraag open? `nodig` is null, een bewijsstuk (onderzocht) of een bewering (ontmaskerd).
  function doorvraagOpen(d, geopend, ontmaskerd) {
    if (d.nodig === null) return true;
    if (/^b[0-9]+$/.test(d.nodig)) return geopend.indexOf(d.nodig) !== -1;
    return (ontmaskerd || []).indexOf(d.nodig) !== -1;
  }

  /*
   * Is het echt een tegenstrijdigheid als de speler dit bewijs tegen deze bewering houdt?
   * Ja als het bewijs, samen met ander bewijs dat de speler al heeft onderzocht,
   * de bewering weerlegt, en het bewijs daar echt voor nodig is.
   */
  function tegenstrijdig(zaak, bewering, bewijsId, geopend) {
    var bw = vindBewijs(zaak, bewijsId);
    if (!bw || bw.klopt === false || geopend.indexOf(bewijsId) === -1) return false;
    var anderen = geopend
      .filter(function (id) { return id !== bewijsId; })
      .map(function (id) { return vindBewijs(zaak, id); })
      .filter(function (b) { return b && b.klopt !== false && feitenVan(b).length; });
    for (var k = 0; k <= Math.min(3, anderen.length); k++) {
      var raak = combinaties(anderen, k, function (set) {
        return weerlegt(bewering.feit, set.concat([bw])) && !weerlegt(bewering.feit, set);
      });
      if (raak) return true;
    }
    return false;
  }

  /*
   * Speelt de zaak "perfect nieuwsgierig" door: onderzoek alles wat vrij ligt, stel elke
   * vraag die open is en ontmasker elke leugen zodra het bewijs uit weerlegdDoor binnen is,
   * tot er niets nieuws meer bijkomt. Geeft terug wat je uiteindelijk kunt bereiken.
   */
  function bereikbaar(zaak) {
    var geopend = [];
    var gevraagd = [];
    var ontmaskerd = [];
    var nieuw = true;
    while (nieuw) {
      nieuw = false;
      zaak.bewijs.forEach(function (b) {
        if (geopend.indexOf(b.id) === -1 && isVrij(b, geopend, gevraagd)) {
          geopend.push(b.id);
          nieuw = true;
        }
      });
      alleBeweringen(zaak).forEach(function (x) {
        var b = x.b;
        if (b.klopt || ontmaskerd.indexOf(b.id) !== -1 || !b.weerlegdDoor.length) return;
        var compleet = b.weerlegdDoor.every(function (ref) {
          return /^b/.test(ref) ? geopend.indexOf(ref) !== -1 : true;
        });
        if (compleet) {
          ontmaskerd.push(b.id);
          nieuw = true;
        }
      });
      zaak.verklaringen.forEach(function (v) {
        v.doorvragen.forEach(function (d, i) {
          var sleutel = v.verdachte + ':' + i;
          if (gevraagd.indexOf(sleutel) === -1 && doorvraagOpen(d, geopend, ontmaskerd)) {
            gevraagd.push(sleutel);
            nieuw = true;
          }
        });
      });
    }
    return { geopend: geopend, gevraagd: gevraagd, ontmaskerd: ontmaskerd };
  }

  /* =====================================================================
   * De regels
   * ===================================================================== */

  function regelFormaat(zaak, opties, fout) {
    if (!opties.schema) {
      fout('het schema ontbreekt, dus het formaat kan niet worden gecontroleerd');
      return;
    }
    var schemaFouten = valideerSchema(opties.schema, zaak);
    if (schemaFouten.length) {
      schemaFouten.slice(0, 10).forEach(function (f) { fout('wijkt af van het schema op ' + (f || '/')); });
      if (schemaFouten.length > 10) fout('nog ' + (schemaFouten.length - 10) + ' afwijkingen van het schema');
      return;
    }

    // Verwijzingen en samenhang die een schema niet kan uitdrukken.
    var verdachteIds = zaak.verdachten.map(function (v) { return v.id; });
    var bewijsIds = zaak.bewijs.map(function (b) { return b.id; });
    var beweringIds = alleBeweringen(zaak).map(function (x) { return x.b.id; });
    var slachtofferApart = !!(zaak.slachtoffer && !zaak.slachtoffer.verdachte);

    function uniek(lijst) { return new Set(lijst).size === lijst.length; }
    function bestaatVerdachte(id) { return verdachteIds.indexOf(id) !== -1; }
    function bestaatPersoon(id) { return bestaatVerdachte(id) || (id === 's' && slachtofferApart); }

    if (!uniek(verdachteIds)) fout('twee verdachten hebben hetzelfde id');
    if (!uniek(bewijsIds)) fout('twee bewijsstukken hebben hetzelfde id');
    if (!uniek(beweringIds)) fout('twee beweringen hebben hetzelfde id');

    if (zaak.soort === 'verhaal' && zaak.seed !== null) fout('een verhaalzaak hoort geen seed te hebben');
    if (zaak.soort === 'gegenereerd' && zaak.seed === null) fout('een gegenereerde zaak heeft een seed nodig');

    if (zaak.slachtoffer && zaak.slachtoffer.verdachte && !bestaatVerdachte(zaak.slachtoffer.verdachte)) {
      fout('het slachtoffer verwijst naar een onbekende verdachte');
    }

    var sprekers = zaak.verklaringen.map(function (v) { return v.verdachte; });
    if (!uniek(sprekers)) fout('een verdachte heeft meer dan één verklaring');
    if (!verdachteIds.every(function (id) { return sprekers.indexOf(id) !== -1; })) fout('niet elke verdachte heeft een verklaring');
    if (!sprekers.every(bestaatVerdachte)) fout('een verklaring hoort bij een onbekende verdachte');

    zaak.verdachten.forEach(function (v) {
      (v.relaties || []).forEach(function (r) {
        if (!bestaatPersoon(r.met)) fout('een relatie verwijst naar een onbekende persoon');
        if (r.met === v.id) fout('een verdachte heeft een relatie met zichzelf');
      });
    });

    zaak.verklaringen.forEach(function (v) {
      v.beweringen.forEach(function (b) {
        if (b.id.split('-')[0] !== v.verdachte) fout('een bewerings-id past niet bij de verdachte die hem doet');
        if (!b.feit.wie) fout('een bewering gaat over een spoor in plaats van over een persoon');
      });
    });

    // Alle feiten: precies één van wie of kenmerk, en alleen bestaande personen.
    var feiten = [];
    zaak.waarheid.forEach(function (g) { feiten.push(g); });
    zaak.bewijs.forEach(function (b) { feitenVan(b).forEach(function (f) { feiten.push(f); }); });
    alleBeweringen(zaak).forEach(function (x) { feiten.push(x.b.feit); });
    feiten.forEach(function (f) {
      var s = soortFeit(f);
      if (s !== 'koppeling' && !!f.wie === !!f.kenmerk) fout('een feit noemt niet precies één persoon of spoor');
      if (f.wie && !bestaatPersoon(f.wie)) fout('een feit verwijst naar een onbekende persoon');
      (f.met || []).forEach(function (m) {
        if (!bestaatPersoon(m)) fout('een feit verwijst naar een onbekende persoon');
        if (m === f.wie) fout('iemand is in een feit met zichzelf');
      });
      if (s === 'kent' && !bestaatPersoon(f.kent)) fout('een feit verwijst naar een onbekende persoon');
      if (s === 'plek') {
        var p = periode(f);
        if (p[0] > p[1]) fout('een periode eindigt voordat hij begint');
      }
    });
    zaak.waarheid.forEach(function (g) {
      if (!g.soort && !g.wie) fout('een feit noemt niet precies één persoon of spoor');
      if (g.soort === 'koppeling' && !g.kenmerk) fout('een koppeling in de waarheid mist het spoor');
    });

    alleBeweringen(zaak).forEach(function (x) {
      x.b.weerlegdDoor.forEach(function (ref) {
        if (bewijsIds.indexOf(ref) === -1 && beweringIds.indexOf(ref) === -1) fout('weerlegdDoor verwijst naar iets wat niet bestaat');
      });
    });
    zaak.verklaringen.forEach(function (v) {
      v.doorvragen.forEach(function (d) {
        if (d.nodig === null) return;
        if (/^b/.test(d.nodig) && bewijsIds.indexOf(d.nodig) === -1) fout('een doorvraag heeft een onbekend bewijsstuk nodig');
        if (/^v/.test(d.nodig)) {
          var bew = vindBewering(zaak, d.nodig);
          if (!bew) fout('een doorvraag wacht op een bewering die niet bestaat');
          else if (bew.b.klopt) fout('een doorvraag wacht op het ontmaskeren van een bewering die klopt');
        }
      });
    });

    zaak.bewijs.forEach(function (b) {
      if (b.klopt === false && b.soort !== 'getuige') fout('alleen een getuige kan liegen, ander bewijs niet');
      if (b.klopt === false && !feitenVan(b).length) fout('een liegende getuige zegt niets dat te controleren is');
    });

    if (!uniek(zaak.oplossing.daders)) fout('de oplossing noemt dezelfde dader twee keer');
    if (!zaak.oplossing.daders.every(bestaatVerdachte)) fout('de oplossing noemt een onbekende verdachte');
    if (!zaak.oplossing.sleutelbewijs.every(function (id) { return bewijsIds.indexOf(id) !== -1; })) {
      fout('het sleutelbewijs verwijst naar een onbekend bewijsstuk');
    }

    zaak.bewijs.forEach(function (b) {
      (b.vrijDoor || []).forEach(function (bron) {
        if (bron.indexOf(':') === -1) {
          if (bewijsIds.indexOf(bron) === -1) fout('vrijDoor verwijst naar een onbekend bewijsstuk');
          if (bron === b.id) fout('een bewijsstuk komt vrij door zichzelf');
        } else if (!bestaatDoorvraag(zaak, bron)) {
          fout('vrijDoor verwijst naar een doorvraag die niet bestaat');
        }
      });
    });
  }

  function regelWaarheid(zaak, opties, fout) {
    var w = plekGebeurtenissen(zaak);

    // Niemand is op hetzelfde moment op twee plekken, en de rest van de waarheid spreekt zichzelf niet tegen.
    for (var i = 0; i < w.length; i++) {
      for (var j = i + 1; j < w.length; j++) {
        if (botst(w[i], w[j])) fout('iemand is in de waarheid tegelijk op twee plekken');
      }
    }
    var wa = waarheidAtomen(zaak).filter(function (a) { return a.soort !== 'plek'; });
    for (var x = 0; x < wa.length; x++) {
      for (var y = x + 1; y < wa.length; y++) {
        if (atoomBotst(wa[x], wa[y])) fout('de waarheid spreekt zichzelf tegen');
      }
    }

    // De misdaad staat in de waarheid, en alleen daders plegen hem.
    var daden = daadGebeurtenissen(zaak);
    if (!daden.length) fout('de waarheid bevat geen daad');
    if (!daden.every(function (g) { return isDader(zaak, g.wie); })) fout('een daad in de waarheid is gepleegd door iemand die geen dader is');
    if (!zaak.oplossing.daders.every(function (id) { return daden.some(function (g) { return g.wie === id; }); })) {
      fout('een dader pleegt in de waarheid geen daad');
    }

    // Bewijs liegt niet, behalve een getuige met klopt: false (en die liegt dan ook echt).
    zaak.bewijs.forEach(function (b) {
      if (b.klopt === false) {
        if (!feitenVan(b).some(function (f) { return feitBotstMetWaarheid(f, zaak); })) fout('een liegende getuige spreekt toch de waarheid');
        return;
      }
      feitenVan(b).forEach(function (f) {
        if (!feitWaar(f, zaak)) fout('een bewijsstuk klopt niet met de waarheid');
      });
    });

    // Beweringen zijn echt waar of echt gelogen.
    alleBeweringen(zaak).forEach(function (x) {
      var b = x.b;
      if (b.klopt) {
        if (!feitWaar(b.feit, zaak)) fout('een ware bewering klopt niet met de waarheid');
        if (b.liegtOver !== null) fout('een ware bewering heeft toch een liegtOver');
        if (b.weerlegdDoor.length) fout('een ware bewering heeft toch een weerlegdDoor');
      } else {
        if (!feitBotstMetWaarheid(b.feit, zaak)) fout('een leugen botst niet met de waarheid');
        if (b.liegtOver === null) fout('een leugen heeft geen liegtOver');
      }
    });
  }

  // De stukken uit weerlegdDoor: bewijs, of ware beweringen van iemand anders.
  function weerleggers(zaak, x) {
    return x.b.weerlegdDoor.map(function (ref) {
      var bw = vindBewijs(zaak, ref);
      if (bw) return bw.klopt === false ? null : bw;
      var andere = vindBewering(zaak, ref);
      return andere && andere.spreker !== x.spreker && andere.b.klopt ? andere.b : null;
    });
  }

  function regelLeugens(zaak, opties, fout) {
    var beweringen = alleBeweringen(zaak);
    var stukken = betrouwbaar(zaak);

    beweringen.forEach(function (x) {
      var b = x.b;
      if (b.klopt) return;

      // Wat er in weerlegdDoor staat, moet samen ook echt weerleggen.
      if (b.weerlegdDoor.length) {
        var set = weerleggers(zaak, x);
        if (set.some(function (s) { return !s; }) || !weerlegt(b.feit, set)) fout('weerlegdDoor noemt iets wat de leugen niet weerlegt');
      }

      if (!isDader(zaak, x.spreker)) return;

      // Elke leugen van een dader is te weerleggen met bewijs of met een ware bewering van iemand anders.
      var anderen = beweringen.filter(function (y) { return y.spreker !== x.spreker && y.b.klopt; }).map(function (y) { return y.b; });
      if (!weerlegt(b.feit, stukken) && !weerlegt(b.feit, stukken.concat(anderen))) fout('een leugen van de dader is niet te ontmaskeren');
      if (!b.weerlegdDoor.length) fout('een leugen van de dader heeft geen weerlegdDoor');
    });

    // Een liegende getuige is te weerleggen met betrouwbaar bewijs.
    zaak.bewijs.forEach(function (b) {
      if (b.klopt !== false) return;
      if (!feitenVan(b).some(function (f) { return weerlegt(f, stukken); })) fout('een liegende getuige is niet te weerleggen');
    });
  }

  function regelKeten(zaak, opties, fout) {
    var eis = LEVELS[zaak.level];
    alleBeweringen(zaak).forEach(function (x) {
      if (x.b.klopt) return;
      var k = kleinsteWeerlegging(zaak, x.b.feit, eis.stappen - 1);
      if (k < eis.stappen) fout('een leugen is met te weinig stappen te ontmaskeren (minder dan ' + eis.stappen + ' bewijsstukken)');
      var bewijsInSet = x.b.weerlegdDoor.filter(function (ref) { return /^b/.test(ref); }).length;
      if (x.b.weerlegdDoor.length && bewijsInSet < eis.stappen) fout('weerlegdDoor is korter dan de redeneerketen van dit level');
    });
  }

  function regelUniek(zaak, opties, fout) {
    var analyse = spelerAnalyse(zaak);
    var daders = zaak.oplossing.daders;
    var kandidaten = analyse.kandidaten;

    if (!daders.every(function (id) { return kandidaten.indexOf(id) !== -1; })) {
      fout('de dader is met het bewijs en de verklaringen niet aan te wijzen');
    }
    if (kandidaten.some(function (id) { return daders.indexOf(id) === -1; })) {
      fout('het bewijs laat meer dan één mogelijke dader (of duo) over');
    }

    // Het motief van de oplossing is het motief van een dader.
    var motieven = zaak.verdachten
      .filter(function (v) { return isDader(zaak, v.id); })
      .map(function (v) { return v.motief; });
    if (motieven.indexOf(zaak.oplossing.motief) === -1) fout('het motief in de oplossing is niet het motief van de dader');

    // Het sleutelbewijs wijst echt naar de dader(s): het is nodig om een dader op de plaats delict
    // te zetten, of het hoort bij de weerlegging van een leugen van een dader.
    var stukken = betrouwbaar(zaak);
    function plaatstDader(set) {
      var af = afleiden(set);
      return daders.some(function (id) { return analyse.opPlaatsDelict(id, af); });
    }
    var inWeerlegging = [];
    alleBeweringen(zaak).forEach(function (x) {
      if (isDader(zaak, x.spreker) && !x.b.klopt) x.b.weerlegdDoor.forEach(function (r) { inWeerlegging.push(r); });
    });
    function belastend(id) {
      if (inWeerlegging.indexOf(id) !== -1) return true;
      var bw = vindBewijs(zaak, id);
      if (!bw || bw.klopt === false || !feitenVan(bw).length) return false;
      var anderen = stukken.filter(function (s) { return s.id !== id; });
      for (var k = 0; k <= 2; k++) {
        if (combinaties(anderen, k, function (set) { return plaatstDader(set.concat([bw])) && !plaatstDader(set); })) return true;
      }
      return false;
    }
    var metFeit = zaak.oplossing.sleutelbewijs.filter(function (id) {
      var bw = vindBewijs(zaak, id);
      return bw && feitenVan(bw).length;
    });
    var raak = metFeit.filter(belastend);
    if (!raak.length) fout('geen enkel sleutelbewijs wijst naar de dader');
    if (raak.length < metFeit.length) fout('een sleutelbewijs met plek en tijd wijst niet naar de dader');
  }

  function regelGeenValseDader(zaak, opties, fout) {
    var analyse = spelerAnalyse(zaak);
    zaak.verdachten.forEach(function (v) {
      if (isDader(zaak, v.id)) return;
      if (analyse.opPlaatsDelict(v.id)) fout('bewijs plaatst een onschuldige op de plaats delict tijdens de misdaad');
    });
    alleBeweringen(zaak).forEach(function (x) {
      if (!isDader(zaak, x.spreker) && x.b.liegtOver === 'daad') fout('een onschuldige liegt over de daad');
      if (isDader(zaak, x.spreker) && x.b.liegtOver === 'geheim') fout('een dader liegt over een geheim in plaats van over de daad');
    });
  }

  /*
   * Geen verraad: je mag de leugenaar niet herkennen aan de vorm van zijn verklaring
   * (aantal beweringen, lengte, beweging door de tijd, soorten beweringen, aantal vragen),
   * en het motief staat niet al in de briefing.
   */
  function vorm(zaak, id) {
    var v = zaak.verklaringen.filter(function (x) { return x.verdachte === id; })[0];
    var plekken = [];
    var langste = 0;
    var soorten = [];
    var lengte = 0;
    var onderwerpen = [];
    v.beweringen.forEach(function (b) {
      lengte += b.tekst.length;
      if (b.onderwerp && onderwerpen.indexOf(b.onderwerp) === -1) onderwerpen.push(b.onderwerp);
      var s = soortFeit(b.feit) + (b.feit.met ? '-met' : '');
      if (soorten.indexOf(s) === -1) soorten.push(s);
      if (soortFeit(b.feit) === 'plek' && b.feit.wie === id) {
        if (plekken.indexOf(b.feit.waar) === -1) plekken.push(b.feit.waar);
        var p = periode(b.feit);
        langste = Math.max(langste, p[1] - p[0]);
      }
    });
    return {
      n: v.beweringen.length,
      plekken: plekken.length,
      langste: langste,
      gemiddeld: v.beweringen.length ? lengte / v.beweringen.length : 0,
      soorten: soorten,
      onderwerpen: onderwerpen,
      vragen: v.doorvragen.length,
      sloten: v.doorvragen.filter(function (d) { return d.nodig !== null; }).length
    };
  }

  function regelGeenVerraad(zaak, opties, fout) {
    var onschuldigen = zaak.verdachten.filter(function (v) { return !isDader(zaak, v.id); }).map(function (v) { return vorm(zaak, v.id); });
    if (onschuldigen.length) {
      var bereik = function (sleutel) {
        var w = onschuldigen.map(function (o) { return o[sleutel]; });
        return [Math.min.apply(null, w), Math.max.apply(null, w)];
      };
      zaak.oplossing.daders.forEach(function (id) {
        var d = vorm(zaak, id);
        var n = bereik('n');
        if (d.n < n[0] || d.n > n[1]) fout('de dader heeft een ander aantal beweringen dan de anderen');
        var vr = bereik('vragen');
        if (d.vragen < vr[0] || d.vragen > vr[1]) fout('de dader heeft een ander aantal doorvragen dan de anderen');
        var sl = bereik('sloten');
        if (d.sloten < sl[0] || d.sloten > sl[1]) fout('de dader heeft een ander aantal vragen op slot dan de anderen');
        var pl = bereik('plekken');
        if (d.plekken < pl[0] - 1 || (d.plekken < 2 && pl[1] >= 2)) fout('de dader beweegt minder door de tijd dan de anderen');
        var la = bereik('langste');
        if (d.langste > la[1] + 45) fout('de dader noemt één opvallend lange periode op één plek');
        var ge = bereik('gemiddeld');
        if (d.gemiddeld < ge[0] * 0.7 || d.gemiddeld > ge[1] * 1.3) fout('de beweringen van de dader zijn opvallend korter of langer');
        d.soorten.forEach(function (s) {
          if (!onschuldigen.some(function (o) { return o.soorten.indexOf(s) !== -1; })) fout('de dader doet een soort bewering die niemand anders doet');
        });
        d.onderwerpen.forEach(function (s) {
          if (!onschuldigen.some(function (o) { return o.onderwerpen.indexOf(s) !== -1; })) fout('de dader gebruikt een soort zin die niemand anders gebruikt');
        });
      });
    }

    // Het motief vind je via doorvragen en bewijs, niet in de briefing.
    var briefing = [zaak.titel, zaak.inleiding];
    if (zaak.slachtoffer) briefing.push(zaak.slachtoffer.beschrijving);
    zaak.verdachten.forEach(function (v) {
      if (v.achtergrond) briefing.push(v.achtergrond);
      (v.relaties || []).forEach(function (r) { briefing.push(r.tekst); });
    });
    var tekst = briefing.join(' ').toLowerCase();
    if (zaak.verdachten.some(function (v) { return v.motief.length > 3 && tekst.indexOf(v.motief.toLowerCase()) !== -1; })) {
      fout('het motief staat al in de briefing');
    }
  }

  function regelLevel(zaak, opties, fout) {
    var eis = LEVELS[zaak.level];
    if (zaak.verdachten.length !== eis.verdachten) fout('het aantal verdachten past niet bij het level');
    if (zaak.oplossing.daders.length !== eis.daders) fout('het aantal daders past niet bij het level');

    var beweringen = alleBeweringen(zaak);
    if (!eis.onschuldigenLiegen && beweringen.some(function (x) { return !isDader(zaak, x.spreker) && !x.b.klopt; })) {
      fout('op dit level liegt alleen de dader');
    }

    // Wie over een geheim liegt, moet ook een geheim hebben.
    beweringen.forEach(function (x) {
      if (x.b.liegtOver !== 'geheim') return;
      var v = zaak.verdachten.filter(function (d) { return d.id === x.spreker; })[0];
      if (!v || v.geheim === null) fout('iemand liegt over een geheim dat hij niet heeft');
    });

    // Confronteren moet kunnen: een dader heeft een doorvraag die opengaat met sleutelbewijs of na een ontmaskering.
    var confrontatie = zaak.verklaringen.some(function (v) {
      return isDader(zaak, v.verdachte) && v.doorvragen.some(function (d) {
        if (d.nodig === null) return false;
        if (zaak.oplossing.sleutelbewijs.indexOf(d.nodig) !== -1) return true;
        var bew = vindBewering(zaak, d.nodig);
        return !!(bew && bew.spreker === v.verdachte && !bew.b.klopt);
      });
    });
    if (!confrontatie) fout('de dader kan niet met het sleutelbewijs worden geconfronteerd');

    // Gegenereerde zaken hebben een vaste omvang en een onschuldige die verdacht oogt.
    if (zaak.soort === 'gegenereerd') {
      var omvang = eis.omvang;
      if (zaak.bewijs.length < omvang.bewijs) fout('te weinig bewijs voor dit level');
      zaak.verklaringen.forEach(function (v) {
        if (v.beweringen.length < omvang.beweringen) fout('te weinig beweringen per verdachte voor dit level');
        if (v.doorvragen.length < omvang.doorvragen) fout('te weinig doorvragen per verdachte voor dit level');
      });
      var venster = misdaadVenster(zaak);
      var daadPlekken = daadGebeurtenissen(zaak).map(function (g) { return g.waar; });
      var af = afleiden(betrouwbaar(zaak));
      var verdacht = venster && zaak.verdachten.some(function (v) {
        if (isDader(zaak, v.id)) return false;
        return af.some(function (a) {
          if (a.soort !== 'plek' || a.wie !== v.id || daadPlekken.indexOf(a.waar) === -1) return false;
          var p = periode(a);
          return p[1] >= venster[0] - 75 && p[0] <= venster[1] + 75;
        });
      });
      if (!verdacht) fout('geen enkele onschuldige oogt verdacht');
    }
  }

  function regelRealistisch(zaak, opties, fout) {
    // Vaste controles.
    var namen = zaak.verdachten.map(function (v) { return v.naam.toLowerCase(); });
    if (zaak.slachtoffer && !zaak.slachtoffer.verdachte) namen.push(zaak.slachtoffer.naam.toLowerCase());
    if (new Set(namen).size !== namen.length) fout('twee personen hebben dezelfde naam');

    var venster = misdaadVenster(zaak);
    if (venster && venster[1] - venster[0] > 12 * 60) fout('de misdaad duurt onwaarschijnlijk lang');

    // Iedereen moet tijdens de misdaad ergens zijn in de waarheid.
    if (venster) {
      zaak.verdachten.forEach(function (v) {
        var gedektVenster = plekGebeurtenissen(zaak).some(function (g) {
          return g.wie === v.id && raakt(periode(g), venster);
        });
        if (!gedektVenster) fout('van een verdachte is niet bekend waar die was tijdens de misdaad');
      });
    }

    // Een gegenereerde zaak leest als een verhaal: slachtoffer, achtergronden en relaties.
    if (zaak.soort === 'gegenereerd') {
      if (!zaak.slachtoffer) fout('de zaak heeft geen slachtoffer');
      if (String(zaak.inleiding).split(/\n\s*\n/).length < 3) fout('de inleiding is geen scène van een paar alinea\'s');
      var slachtofferId = zaak.slachtoffer && (zaak.slachtoffer.verdachte || 's');
      zaak.verdachten.forEach(function (v) {
        if (!v.achtergrond) fout('een verdachte heeft geen achtergrond');
        var rel = (v.relaties || []).map(function (r) { return r.met; });
        if (v.id !== slachtofferId && rel.indexOf(slachtofferId) === -1) fout('een verdachte heeft geen relatie met het slachtoffer');
        if (!rel.some(function (m) { return m !== 's' && m !== v.id && m !== slachtofferId; }) && zaak.verdachten.length > 1) {
          fout('een verdachte heeft geen relatie met de andere verdachten');
        }
      });
    }

    // Controles met bouwstenen (plekken, passende misdaden en beroepen), als die er zijn.
    var plekken = opties.bouwstenen && opties.bouwstenen.plekken;
    var plek = plekken && plekken[zaak.locatie];
    if (!plek) {
      if (zaak.soort === 'gegenereerd') fout('de locatie staat niet in de bouwstenen');
      return;
    }
    if (plek.misdaden && plek.misdaden.indexOf(zaak.misdaad) === -1) fout('deze misdaad past niet bij de locatie');
    if (plek.rollen) {
      var rollen = plek.rollen.map(function (r) { return typeof r === 'string' ? r : r.rol; });
      if (plek.eigenaar) rollen.push(plek.eigenaar.rol);
      zaak.verdachten.forEach(function (v) {
        if (rollen.indexOf(v.rol) === -1) fout('een beroep past niet bij de locatie');
      });
    }
  }

  function regelTekst(zaak, opties, fout) {
    var zinnen = [];   // volledige zinnen: hoofdletter aan het begin, leesteken aan het eind
    var losse = [];    // korte teksten zoals namen, rollen en de 'wat' in de waarheid
    var vragen = [];

    zinnen.push(zaak.inleiding);
    losse.push(zaak.titel, zaak.locatie, zaak.oplossing.motief);
    if (zaak.slachtoffer) {
      losse.push(zaak.slachtoffer.naam, zaak.slachtoffer.rol);
      zinnen.push(zaak.slachtoffer.beschrijving);
    }
    zaak.verdachten.forEach(function (v) {
      losse.push(v.naam, v.rol, v.motief);
      if (v.geheim !== null) losse.push(v.geheim);
      if (v.achtergrond) zinnen.push(v.achtergrond);
      (v.relaties || []).forEach(function (r) { zinnen.push(r.tekst); });
    });
    zaak.waarheid.forEach(function (g) { losse.push(g.wat); });
    zaak.bewijs.forEach(function (b) { zinnen.push(b.tekst); });
    zaak.verklaringen.forEach(function (v) {
      v.beweringen.forEach(function (b) { zinnen.push(b.tekst); });
      v.doorvragen.forEach(function (d) { vragen.push(d.vraag); zinnen.push(d.antwoord); });
    });

    var alles = zinnen.concat(losse, vragen);
    var tel = {};
    function telOp(soort) { tel[soort] = (tel[soort] || 0) + 1; }

    alles.forEach(function (t) {
      if (/[{}]|\$\{|<[a-z]+>/i.test(t)) telOp('een lege plek (zoals {naam})');
      if (/(^|[^A-Za-zÀ-ÿ])(undefined|null|NaN|\[object Object\])([^A-Za-zÀ-ÿ]|$)/.test(t)) telOp('een kapotte waarde (zoals undefined)');
      if (/^\s|\s$/.test(t)) telOp('spaties aan het begin of eind');
      if (/[ \t]{2,}/.test(t)) telOp('dubbele spaties');
      if (/ [,.!?;:]/.test(t)) telOp('een spatie vóór een leesteken');
      if (/(^|[^A-Za-zÀ-ÿ])([A-Za-zÀ-ÿ]+) \2([^A-Za-zÀ-ÿ]|$)/i.test(t)) telOp('een dubbel woord');
      if (/\.\.(?!\.)|,,|\?\?|!!/.test(t)) telOp('dubbele leestekens');
    });

    zinnen.concat(vragen).forEach(function (t) {
      var begin = t.replace(/^["'“‘(«]+/, '').charAt(0);
      if (begin && begin !== begin.toUpperCase()) telOp('een zin die niet met een hoofdletter begint');
      if (!/[.!?…]["'”’)»]*$/.test(t)) telOp('een zin zonder leesteken aan het eind');
    });
    vragen.forEach(function (t) {
      if (!/\?["'”’)»]*$/.test(t)) telOp('een vraag zonder vraagteken');
    });

    Object.keys(tel).forEach(function (soort) {
      fout(tel[soort] === 1 ? 'één tekst bevat ' + soort : tel[soort] + ' teksten bevatten ' + soort);
    });
  }

  function regelBereikbaar(zaak, opties, fout) {
    var b = bereikbaar(zaak);
    if (!zaak.bewijs.some(function (bw) { return !bw.vrijDoor; })) fout('er ligt aan het begin geen enkel bewijsstuk klaar');
    var missend = zaak.bewijs.filter(function (bw) { return b.geopend.indexOf(bw.id) === -1; }).length;
    if (missend) fout(missend === 1 ? 'één bewijsstuk is nooit te bereiken' : missend + ' bewijsstukken zijn nooit te bereiken');
    var totaalVragen = zaak.verklaringen.reduce(function (n, v) { return n + v.doorvragen.length; }, 0);
    var dicht = totaalVragen - b.gevraagd.length;
    if (dicht) fout(dicht === 1 ? 'één doorvraag gaat nooit open' : dicht + ' doorvragen gaan nooit open');
  }

  /* ---------- Doorvragen: past het antwoord, en bestaan de mensen die genoemd worden? ---------- */

  // Welke soorten antwoord bij welke soort vraag horen.
  var PAST = {
    wie: ['persoon', 'niemand'],
    janee: ['ja', 'nee'],
    hoe: ['omschrijving'],
    uitleg: ['uitleg'],
    waar: ['plek']
  };

  var VRAAGWOORD = /^(wie|wat|waar|wanneer|waarom|hoe|welke?)\b/i;

  // Alle personen met een naam: verdachten, het slachtoffer (als het geen verdachte is) en getuigen.
  function personen(zaak) {
    var lijst = zaak.verdachten.map(function (v) { return { id: v.id, naam: v.naam }; });
    if (zaak.slachtoffer && !zaak.slachtoffer.verdachte) lijst.push({ id: 's', naam: zaak.slachtoffer.naam });
    (zaak.getuigen || []).forEach(function (g) { lijst.push({ id: g.id, naam: g.naam }); });
    return lijst;
  }

  function noemt(tekst, naam) {
    var veilig = naam.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
    return new RegExp('(^|[^A-Za-zÀ-ÿ])' + veilig + '([^A-Za-zÀ-ÿ]|$)').test(tekst);
  }

  function laatsteZin(t) {
    var delen = t.trim().split(/(?<=[.!?…])\s+/);
    return delen[delen.length - 1];
  }

  function regelAntwoord(zaak, opties, fout) {
    var mensen = personen(zaak);
    var plek = opties.bouwstenen && opties.bouwstenen.plekken && opties.bouwstenen.plekken[zaak.locatie];
    var ruimtes = plek ? Object.keys(plek.ruimtes).map(function (k) { return plek.ruimtes[k]; }) : null;

    zaak.verklaringen.forEach(function (v) {
      v.doorvragen.forEach(function (d) {
        if (!d.soort && !d.antwoordSoort) {
          if (zaak.soort === 'gegenereerd') fout('een doorvraag zegt niet wat voor vraag en antwoord het is');
          return;
        }
        if (!d.soort || !d.antwoordSoort) { fout('een doorvraag heeft maar half aangegeven wat voor vraag en antwoord het is'); return; }
        if (PAST[d.soort].indexOf(d.antwoordSoort) === -1) { fout('een antwoord past niet bij de soort vraag'); return; }

        // Is de vraag ook echt die soort vraag?
        var vraag = laatsteZin(d.vraag);
        if (d.soort === 'janee' && VRAAGWOORD.test(vraag)) fout('een ja/nee-vraag is geen ja/nee-vraag');
        if (d.soort === 'wie' && !/\b(wie|iemand)\b/i.test(d.vraag)) fout('een wie-vraag vraagt niet naar iemand');
        if (d.soort === 'hoe' && !/^(hoe|wat)\b/i.test(vraag)) fout('een hoe-vraag is geen open vraag');
        if (d.soort === 'waar' && !/\bwaar\b/i.test(d.vraag)) fout('een waar-vraag vraagt niet naar een plek');

        // Beantwoordt het antwoord de vraag, en wel meteen?
        var a = d.antwoord.replace(/^["'“‘(«]+/, '');
        var genoemd = (d.verwijst || []).map(function (id) { return mensen.filter(function (m) { return m.id === id; })[0]; }).filter(Boolean);
        var goed = true;
        if (d.antwoordSoort === 'ja') goed = /^(ja|klopt|dat klopt|inderdaad)\b/i.test(a);
        if (d.antwoordSoort === 'nee') goed = /^(nee|niets|niemand|geen|niet)\b/i.test(a);
        if (d.antwoordSoort === 'niemand') goed = /\b(niemand|alleen)\b/i.test(a);
        if (d.antwoordSoort === 'persoon') goed = genoemd.some(function (m) { return noemt(a, m.naam); });
        if (d.antwoordSoort === 'plek') {
          goed = ruimtes
            ? ruimtes.some(function (ru) { return a.toLowerCase().indexOf(ru.de.toLowerCase()) !== -1 || a.toLowerCase().indexOf(ru.in.toLowerCase()) !== -1; })
            : /\b(in|op|bij)\b/i.test(a);
        }
        if (d.antwoordSoort === 'omschrijving' || d.antwoordSoort === 'uitleg') goed = a.trim().length >= 8;
        if (!goed) fout('een antwoord beantwoordt de vraag niet');
      });
    });
  }

  // Woorden waarmee iemand naar een ander verwijst om iets te bevestigen.
  var VERWIJZING = /\b(vraag (het|maar)|kan (het|dat) bevestigen|ga maar naar|die heeft me gezien|vertelt u hetzelfde|moet u bij)\b/i;

  function regelVerwijzing(zaak, opties, fout) {
    var mensen = personen(zaak);
    var ids = mensen.map(function (m) { return m.id; });
    var getuigen = zaak.getuigen || [];
    var gIds = getuigen.map(function (g) { return g.id; });

    if (new Set(gIds).size !== gIds.length) fout('twee getuigen hebben hetzelfde id');
    getuigen.forEach(function (g) {
      if (!zaak.bewijs.some(function (b) { return b.getuige === g.id; })) fout('een getuige heeft geen eigen verklaring in het bewijs');
    });
    zaak.bewijs.forEach(function (b) {
      if (b.getuige && gIds.indexOf(b.getuige) === -1) fout('een bewijsstuk komt van een getuige die niet bestaat');
      if (zaak.soort === 'gegenereerd' && b.soort === 'getuige' && !b.getuige) fout('een getuigenverklaring zegt niet van welke getuige hij is');
    });

    zaak.verklaringen.forEach(function (v) {
      v.doorvragen.forEach(function (d) {
        (d.verwijst || []).forEach(function (id) {
          if (ids.indexOf(id) === -1) fout('een antwoord verwijst naar iemand die niet in de zaak bestaat');
          if (id === v.verdachte) fout('een antwoord verwijst naar de spreker zelf');
        });
        if (zaak.soort !== 'gegenereerd') return;
        if (VERWIJZING.test(d.antwoord) && !(d.verwijst || []).length) fout('een antwoord verwijst naar iemand zonder dat die in de zaak bestaat');
        if (/\b(vraag het|ga maar naar) (een|de|het)\b/i.test(d.antwoord)) fout('een antwoord verwijst naar een omschrijving in plaats van naar een persoon');
        mensen.forEach(function (m) {
          if (m.id !== v.verdachte && noemt(d.antwoord, m.naam) && (d.verwijst || []).indexOf(m.id) === -1) {
            fout('een antwoord noemt iemand die niet bij de verwijzingen staat');
          }
        });
      });
    });
  }

  var UITVOER = {
    'formaat': regelFormaat,
    'waarheid-klopt': regelWaarheid,
    'leugens-ontmaskerbaar': regelLeugens,
    'redeneerketen': regelKeten,
    'uniek-oplosbaar': regelUniek,
    'geen-valse-dader': regelGeenValseDader,
    'geen-verraad': regelGeenVerraad,
    'level-klopt': regelLevel,
    'realistisch': regelRealistisch,
    'tekst-af': regelTekst,
    'bewijs-bereikbaar': regelBereikbaar,
    'antwoord-past': regelAntwoord,
    'verwijzing-bestaat': regelVerwijzing
  };

  /* =====================================================================
   * Openbare functie
   * ===================================================================== */

  /*
   * controleer(zaak, { schema, bouwstenen }) →
   *   { naam, geslaagd, regels: { regel: true/false/null }, fouten: [{ regel, melding }] }
   * `naam` is het zaak-id, of de seed als #getal bij gegenereerde zaken.
   * null bij een regel betekent: niet gecontroleerd, omdat het formaat al fout was.
   */
  function controleer(zaak, opties) {
    opties = opties || {};
    var naam = zaak && typeof zaak === 'object'
      ? (zaak.soort === 'gegenereerd' && typeof zaak.seed === 'number' ? '#' + zaak.seed : String(zaak.id || 'zonder-id'))
      : 'geen-zaak';
    var fouten = [];
    var regels = {};

    REGELS.forEach(function (regel) {
      if (regel !== 'formaat' && regels.formaat === false) {
        regels[regel] = null;
        return;
      }
      var aantal = fouten.length;
      function fout(melding) {
        var bestaat = fouten.some(function (f) { return f.regel === regel && f.melding === melding; });
        if (!bestaat) fouten.push({ regel: regel, melding: melding });
      }
      try {
        UITVOER[regel](zaak, opties, fout);
      } catch (e) {
        fout('kon niet worden gecontroleerd door een interne fout');
      }
      regels[regel] = fouten.length === aantal;
    });

    return {
      naam: naam,
      geslaagd: fouten.length === 0,
      regels: regels,
      fouten: fouten
    };
  }

  /* =====================================================================
   * Node: zaken van schijf controleren
   * ===================================================================== */

  function nodeOpties() {
    var fs = require('fs');
    var path = require('path');
    var hoofdmap = path.resolve(__dirname, '..', '..');
    var opties = {
      schema: JSON.parse(fs.readFileSync(path.join(hoofdmap, 'data', 'zaken', 'schema.json'), 'utf8'))
    };
    var plekkenPad = path.join(hoofdmap, 'data', 'bouwstenen', 'plekken.json');
    if (fs.existsSync(plekkenPad)) {
      opties.bouwstenen = { plekken: JSON.parse(fs.readFileSync(plekkenPad, 'utf8')) };
    }
    return opties;
  }

  function verhaalzaakBestanden() {
    var fs = require('fs');
    var path = require('path');
    var map = path.resolve(__dirname, '..', '..', 'data', 'zaken');
    return fs.readdirSync(map)
      .filter(function (f) { return /\.json$/.test(f) && f !== 'schema.json'; })
      .sort()
      .map(function (f) { return path.join(map, f); });
  }

  // Controleert een bestand. Leest de inhoud, maar geeft alleen naam en uitslag terug.
  function controleerBestand(pad, opties) {
    var fs = require('fs');
    var path = require('path');
    var zaak;
    try {
      zaak = JSON.parse(fs.readFileSync(pad, 'utf8'));
    } catch (e) {
      return {
        naam: path.basename(pad, '.json'),
        geslaagd: false,
        regels: { formaat: false },
        fouten: [{ regel: 'formaat', melding: 'het bestand is geen geldige JSON' }]
      };
    }
    return controleer(zaak, opties || nodeOpties());
  }

  // Met --uitleg komen ook de meldingen mee (die bevatten nooit inhoud van de zaak).
  function opdracht(args) {
    var uitleg = args.indexOf('--uitleg') !== -1;
    args = args.filter(function (a) { return a !== '--uitleg'; });
    var bestanden = args.length ? args : verhaalzaakBestanden();
    var opties = nodeOpties();
    var allesGoed = true;
    if (!bestanden.length) console.log('Geen zaken gevonden.');
    bestanden.forEach(function (pad) {
      var uitslag = controleerBestand(pad, opties);
      if (uitslag.geslaagd) {
        console.log(uitslag.naam + ': geslaagd');
      } else {
        allesGoed = false;
        var geschonden = REGELS.filter(function (r) { return uitslag.regels[r] === false; });
        console.log(uitslag.naam + ': gefaald (' + geschonden.join(', ') + ')');
        if (uitleg) {
          uitslag.fouten.forEach(function (f) { console.log('  - ' + f.regel + ': ' + f.melding); });
        }
      }
    });
    process.exitCode = allesGoed ? 0 : 1;
  }

  return {
    REGELS: REGELS.slice(),
    controleer: controleer,
    valideerSchema: valideerSchema,
    LEVELS: LEVELS,
    botst: botst,
    weerlegt: weerlegt,
    afleiden: afleiden,
    feitenVan: feitenVan,
    tegenstrijdig: tegenstrijdig,
    kleinsteWeerlegging: kleinsteWeerlegging,
    doorvraagOpen: doorvraagOpen,
    isVrij: isVrij,
    vrijBewijs: vrijBewijs,
    bereikbaar: bereikbaar,
    minuten: minuten,
    controleerBestand: controleerBestand,
    nodeOpties: nodeOpties,
    verhaalzaakBestanden: verhaalzaakBestanden,
    opdracht: opdracht
  };
});
