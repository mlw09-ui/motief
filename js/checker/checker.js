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
    'geen-valse-dader',
    'waarheid-klopt',
    'realistisch',
    'level-klopt',
    'tekst-af',
    'bewijs-bereikbaar'
  ];

  var LEVELS = {
    agent: { verdachten: 3, daders: 1, onschuldigenLiegen: false },
    rechercheur: { verdachten: 4, daders: 1, onschuldigenLiegen: true },
    inspecteur: { verdachten: 5, daders: 1, onschuldigenLiegen: true },
    hoofdinspecteur: { verdachten: 6, daders: 2, onschuldigenLiegen: true }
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

  // Botsen twee feiten: dezelfde persoon tegelijk op twee plekken?
  function botst(f1, f2) {
    return f1.wie === f2.wie && f1.waar !== f2.waar && overlap(periode(f1), periode(f2));
  }

  // Is het feit volledig gedekt door de waarheid (zelfde persoon, zelfde plek, de hele periode)?
  function gedekt(feit, waarheid) {
    var p = periode(feit);
    var blokken = waarheid
      .filter(function (g) { return g.wie === feit.wie && g.waar === feit.waar; })
      .map(periode)
      .sort(function (a, b) { return a[0] - b[0]; });
    var samen = [];
    blokken.forEach(function (b) {
      var laatste = samen[samen.length - 1];
      if (laatste && b[0] <= laatste[1]) laatste[1] = Math.max(laatste[1], b[1]);
      else samen.push([b[0], b[1]]);
    });
    return samen.some(function (b) { return b[0] <= p[0] && p[1] <= b[1]; });
  }

  function klopMetWaarheid(feit, waarheid) {
    var geenBotsing = !waarheid.some(function (g) { return botst(feit, g); });
    return geenBotsing && gedekt(feit, waarheid);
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
    return zaak.bewijs.filter(function (b) { return b.feit; });
  }

  function daadGebeurtenissen(zaak) {
    return zaak.waarheid.filter(function (g) { return g.daad === true; });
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

  /*
   * Wat de speler zelf kan afleiden, zonder `klopt`, `liegtOver` of `waarheid` te zien.
   * Alleen bewijs is betrouwbaar; verklaringen kunnen gelogen zijn.
   */
  function spelerAnalyse(zaak) {
    var daden = daadGebeurtenissen(zaak);
    var venster = misdaadVenster(zaak);
    var bewijs = bewijsMetFeit(zaak);
    var daadPlekken = daden.map(function (g) { return g.waar; });

    function opPlaatsDelict(id) {
      return bewijs.some(function (bw) {
        return bw.feit.wie === id && daden.some(function (g) {
          return g.waar === bw.feit.waar && raakt(periode(bw.feit), periode(g));
        });
      });
    }

    function ontmaskerdTijdensMisdaad(id) {
      return zaak.verklaringen.some(function (v) {
        return v.verdachte === id && v.beweringen.some(function (b) {
          return raakt(periode(b.feit), venster) && bewijs.some(function (bw) { return botst(b.feit, bw.feit); });
        });
      });
    }

    function bewezenElders(id) {
      return bewijs.some(function (bw) {
        return bw.feit.wie === id &&
          daadPlekken.indexOf(bw.feit.waar) === -1 &&
          daden.some(function (g) { return overlap(periode(bw.feit), periode(g)); });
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
   * Bewijs verdienen (vrijDoor)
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

  /*
   * Speelt de zaak "perfect nieuwsgierig" door: onderzoek alles wat vrij ligt en
   * stel elke vraag die open is, tot er niets nieuws meer bijkomt.
   * Geeft terug wat je uiteindelijk kunt bereiken.
   */
  function bereikbaar(zaak) {
    var geopend = [];
    var gevraagd = [];
    var nieuw = true;
    while (nieuw) {
      nieuw = false;
      zaak.bewijs.forEach(function (b) {
        if (geopend.indexOf(b.id) === -1 && isVrij(b, geopend, gevraagd)) {
          geopend.push(b.id);
          nieuw = true;
        }
      });
      zaak.verklaringen.forEach(function (v) {
        v.doorvragen.forEach(function (d, i) {
          var sleutel = v.verdachte + ':' + i;
          if (gevraagd.indexOf(sleutel) === -1 && (d.nodig === null || geopend.indexOf(d.nodig) !== -1)) {
            gevraagd.push(sleutel);
            nieuw = true;
          }
        });
      });
    }
    return { geopend: geopend, gevraagd: gevraagd };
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

    function uniek(lijst) { return new Set(lijst).size === lijst.length; }
    function bestaatVerdachte(id) { return verdachteIds.indexOf(id) !== -1; }

    if (!uniek(verdachteIds)) fout('twee verdachten hebben hetzelfde id');
    if (!uniek(bewijsIds)) fout('twee bewijsstukken hebben hetzelfde id');
    if (!uniek(beweringIds)) fout('twee beweringen hebben hetzelfde id');

    if (zaak.soort === 'verhaal' && zaak.seed !== null) fout('een verhaalzaak hoort geen seed te hebben');
    if (zaak.soort === 'gegenereerd' && zaak.seed === null) fout('een gegenereerde zaak heeft een seed nodig');

    var sprekers = zaak.verklaringen.map(function (v) { return v.verdachte; });
    if (!uniek(sprekers)) fout('een verdachte heeft meer dan één verklaring');
    if (!verdachteIds.every(function (id) { return sprekers.indexOf(id) !== -1; })) fout('niet elke verdachte heeft een verklaring');
    if (!sprekers.every(bestaatVerdachte)) fout('een verklaring hoort bij een onbekende verdachte');

    zaak.verklaringen.forEach(function (v) {
      v.beweringen.forEach(function (b) {
        if (b.id.split('-')[0] !== v.verdachte) fout('een bewerings-id past niet bij de verdachte die hem doet');
      });
    });

    var feiten = [];
    zaak.waarheid.forEach(function (g) { feiten.push(g); });
    bewijsMetFeit(zaak).forEach(function (b) { feiten.push(b.feit); });
    alleBeweringen(zaak).forEach(function (x) { feiten.push(x.b.feit); });
    if (!feiten.every(function (f) { return bestaatVerdachte(f.wie); })) fout('een feit verwijst naar een onbekende verdachte');
    if (!feiten.every(function (f) { var p = periode(f); return p[0] <= p[1]; })) fout('een periode eindigt voordat hij begint');

    alleBeweringen(zaak).forEach(function (x) {
      x.b.weerlegdDoor.forEach(function (ref) {
        if (bewijsIds.indexOf(ref) === -1 && beweringIds.indexOf(ref) === -1) fout('weerlegdDoor verwijst naar iets wat niet bestaat');
      });
    });
    zaak.verklaringen.forEach(function (v) {
      v.doorvragen.forEach(function (d) {
        if (d.nodig !== null && bewijsIds.indexOf(d.nodig) === -1) fout('een doorvraag heeft een onbekend bewijsstuk nodig');
      });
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
    var w = zaak.waarheid;

    // Niemand is op hetzelfde moment op twee plekken.
    for (var i = 0; i < w.length; i++) {
      for (var j = i + 1; j < w.length; j++) {
        if (botst(w[i], w[j])) fout('iemand is in de waarheid tegelijk op twee plekken');
      }
    }

    // De misdaad staat in de waarheid, en alleen daders plegen hem.
    var daden = daadGebeurtenissen(zaak);
    if (!daden.length) fout('de waarheid bevat geen daad');
    if (!daden.every(function (g) { return isDader(zaak, g.wie); })) fout('een daad in de waarheid is gepleegd door iemand die geen dader is');
    if (!zaak.oplossing.daders.every(function (id) { return daden.some(function (g) { return g.wie === id; }); })) {
      fout('een dader pleegt in de waarheid geen daad');
    }

    // Bewijs liegt niet.
    bewijsMetFeit(zaak).forEach(function (b) {
      if (!klopMetWaarheid(b.feit, w)) fout('een bewijsstuk klopt niet met de waarheid');
    });

    // Beweringen zijn echt waar of echt gelogen.
    alleBeweringen(zaak).forEach(function (x) {
      var b = x.b;
      if (b.klopt) {
        if (!klopMetWaarheid(b.feit, w)) fout('een ware bewering klopt niet met de waarheid');
        if (b.liegtOver !== null) fout('een ware bewering heeft toch een liegtOver');
        if (b.weerlegdDoor.length) fout('een ware bewering heeft toch een weerlegdDoor');
      } else {
        if (!w.some(function (g) { return botst(b.feit, g); })) fout('een leugen botst niet met de waarheid');
        if (b.liegtOver === null) fout('een leugen heeft geen liegtOver');
      }
    });
  }

  function regelLeugens(zaak, opties, fout) {
    var bewijs = bewijsMetFeit(zaak);
    var beweringen = alleBeweringen(zaak);

    function vindBewijs(id) { return zaak.bewijs.filter(function (b) { return b.id === id; })[0]; }
    function vindBewering(id) { return beweringen.filter(function (x) { return x.b.id === id; })[0]; }

    beweringen.forEach(function (x) {
      var b = x.b;
      if (b.klopt) return;

      // Wat er in weerlegdDoor staat, moet ook echt botsen.
      b.weerlegdDoor.forEach(function (ref) {
        var bw = vindBewijs(ref);
        var andere = vindBewering(ref);
        var echt = (bw && bw.feit && botst(b.feit, bw.feit)) ||
          (andere && andere.spreker !== x.spreker && andere.b.klopt && botst(b.feit, andere.b.feit));
        if (!echt) fout('weerlegdDoor noemt iets wat de leugen niet weerlegt');
      });

      if (!isDader(zaak, x.spreker)) return;

      // Elke leugen van een dader botst met bewijs of met een ware bewering van iemand anders.
      var doorBewijs = bewijs.some(function (bw) { return botst(b.feit, bw.feit); });
      var doorAnder = beweringen.some(function (y) {
        return y.spreker !== x.spreker && y.b.klopt && botst(b.feit, y.b.feit);
      });
      if (!doorBewijs && !doorAnder) fout('een leugen van de dader is niet te ontmaskeren');
      if (!b.weerlegdDoor.length) fout('een leugen van de dader heeft geen weerlegdDoor');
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

    // Het sleutelbewijs wijst echt naar de dader(s).
    var beweringen = alleBeweringen(zaak);
    var belastend = zaak.oplossing.sleutelbewijs.filter(function (id) {
      var bw = zaak.bewijs.filter(function (b) { return b.id === id; })[0];
      if (!bw || !bw.feit || !isDader(zaak, bw.feit.wie)) return false;
      return analyse.opPlaatsDelict(bw.feit.wie) && daadGebeurtenissen(zaak).some(function (g) {
        return g.waar === bw.feit.waar && raakt(periode(bw.feit), periode(g));
      }) || beweringen.some(function (x) { return isDader(zaak, x.spreker) && botst(x.b.feit, bw.feit); });
    });
    if (!belastend.length) fout('geen enkel sleutelbewijs wijst naar de dader');
    var nutteloos = zaak.oplossing.sleutelbewijs.filter(function (id) {
      var bw = zaak.bewijs.filter(function (b) { return b.id === id; })[0];
      return bw && bw.feit && belastend.indexOf(id) === -1;
    });
    if (nutteloos.length) fout('een sleutelbewijs met plek en tijd wijst niet naar de dader');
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

    // Op Agent-level is er minstens één duidelijke tegenstrijdigheid: een leugen van de dader die direct met bewijs botst.
    if (zaak.level === 'agent') {
      var bewijs = bewijsMetFeit(zaak);
      var direct = beweringen.some(function (x) {
        return isDader(zaak, x.spreker) && !x.b.klopt && bewijs.some(function (bw) { return botst(x.b.feit, bw.feit); });
      });
      if (!direct) fout('op Agent-level hoort een leugen van de dader direct met bewijs te botsen');
    }

    // Confronteren moet kunnen: een dader heeft een doorvraag die opengaat met sleutelbewijs.
    var confrontatie = zaak.verklaringen.some(function (v) {
      return isDader(zaak, v.verdachte) && v.doorvragen.some(function (d) {
        return d.nodig !== null && zaak.oplossing.sleutelbewijs.indexOf(d.nodig) !== -1;
      });
    });
    if (!confrontatie) fout('de dader kan niet met het sleutelbewijs worden geconfronteerd');
  }

  function regelRealistisch(zaak, opties, fout) {
    // Vaste controles.
    var namen = zaak.verdachten.map(function (v) { return v.naam.toLowerCase(); });
    if (new Set(namen).size !== namen.length) fout('twee verdachten hebben dezelfde naam');

    var venster = misdaadVenster(zaak);
    if (venster && venster[1] - venster[0] > 12 * 60) fout('de misdaad duurt onwaarschijnlijk lang');

    // Iedereen moet tijdens de misdaad ergens zijn in de waarheid.
    if (venster) {
      zaak.verdachten.forEach(function (v) {
        var gedektVenster = zaak.waarheid.some(function (g) {
          return g.wie === v.id && raakt(periode(g), venster);
        });
        if (!gedektVenster) fout('van een verdachte is niet bekend waar die was tijdens de misdaad');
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
      zaak.verdachten.forEach(function (v) {
        var namen = plek.rollen.map(function (r) { return typeof r === 'string' ? r : r.rol; });
        if (namen.indexOf(v.rol) === -1) fout('een beroep past niet bij de locatie');
      });
    }
  }

  function regelTekst(zaak, opties, fout) {
    var zinnen = [];   // volledige zinnen: hoofdletter aan het begin, leesteken aan het eind
    var losse = [];    // korte teksten zoals namen, rollen en de 'wat' in de waarheid
    var vragen = [];

    zinnen.push(zaak.inleiding);
    losse.push(zaak.titel, zaak.locatie, zaak.oplossing.motief);
    zaak.verdachten.forEach(function (v) {
      losse.push(v.naam, v.rol, v.motief);
      if (v.geheim !== null) losse.push(v.geheim);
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

  var UITVOER = {
    'formaat': regelFormaat,
    'waarheid-klopt': regelWaarheid,
    'leugens-ontmaskerbaar': regelLeugens,
    'uniek-oplosbaar': regelUniek,
    'geen-valse-dader': regelGeenValseDader,
    'level-klopt': regelLevel,
    'realistisch': regelRealistisch,
    'tekst-af': regelTekst,
    'bewijs-bereikbaar': regelBereikbaar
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
    botst: botst,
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
