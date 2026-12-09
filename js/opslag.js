/*
 * Motief – opslag.js
 * Voortgang in localStorage, plus export naar en import uit een bestand.
 * Andere code leest en schrijft de save alleen via Motief.opslag.
 */
(function () {
  'use strict';

  var SLEUTEL = 'motief.save';
  var SLEUTEL_KAPOT = 'motief.save.kapot';
  var VERSIE = 4;
  var RANGEN = ['agent', 'rechercheur', 'inspecteur', 'hoofdinspecteur'];
  var RANGNAMEN = {
    agent: 'Agent',
    rechercheur: 'Rechercheur',
    inspecteur: 'Inspecteur',
    hoofdinspecteur: 'Hoofdinspecteur'
  };
  // Punten die je nodig hebt voor een rang. Een rang die je hebt gehaald, raak je niet meer kwijt.
  var DREMPELS = { agent: 0, rechercheur: 400, inspecteur: 1000, hoofdinspecteur: 2000 };
  var SOORTEN = ['verhaal', 'gegenereerd'];
  var LEVELS = RANGEN;
  var MISDADEN = ['moord', 'diefstal', 'fraude', 'vermissing', 'chantage'];

  /* ---------- localStorage, met terugval als die niet werkt ---------- */

  var geheugen = {};
  var opslagWerkt = (function () {
    try {
      var proef = '__motief_proef__';
      window.localStorage.setItem(proef, proef);
      window.localStorage.removeItem(proef);
      return true;
    } catch (e) {
      return false;
    }
  })();

  function lees(sleutel) {
    if (opslagWerkt) {
      try { return window.localStorage.getItem(sleutel); } catch (e) { /* val terug */ }
    }
    return Object.prototype.hasOwnProperty.call(geheugen, sleutel) ? geheugen[sleutel] : null;
  }

  function schrijf(sleutel, waarde) {
    if (opslagWerkt) {
      try {
        window.localStorage.setItem(sleutel, waarde);
        return true;
      } catch (e) { /* vol of geblokkeerd: val terug */ }
    }
    geheugen[sleutel] = waarde;
    return false;
  }

  /* ---------- De vorm van een save ---------- */

  function nieuweSave() {
    var nu = new Date().toISOString();
    return {
      app: 'motief',
      versie: VERSIE,
      aangemaakt: nu,
      bijgewerkt: nu,
      rang: 'agent',
      punten: 0,
      // Per zaak-id: { status: 'opgelost' | 'gefaald', punten, datum, keuze, soort, misdaad, level, titel, onderdelen }
      zaken: {},
      // Per zaak-id een zaak die nog loopt: { geopend, gevraagd, ontmaskerd, markeringen, notities, misslagen, verhoord }
      lopend: {},
      // Per hoofdstuk-id van de Academie: datum van voltooien
      academie: {},
      // Ids van vrijgespeelde Naslag-pagina's
      naslag: []
    };
  }

  function isObject(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
  }

  function isDatum(x) {
    return typeof x === 'string' && !isNaN(Date.parse(x));
  }

  // Oudere saves omzetten naar de huidige versie.
  function migreer(save) {
    var s = Object.assign({}, save);
    if (s.versie === 1) {
      // Versie 2: voortgang van lopende zaken.
      s.lopend = {};
      s.versie = 2;
    }
    if (s.versie === 2) {
      // Versie 3: geloofwaardigheid per lopende zaak (aantal verspilde confrontaties).
      var lopend = {};
      Object.keys(s.lopend || {}).forEach(function (id) {
        lopend[id] = Object.assign({}, s.lopend[id], { misslagen: 0 });
      });
      s.lopend = lopend;
      s.versie = 3;
    }
    if (s.versie === 3) {
      // Versie 4: wie je hebt verhoord (voor de tijdlijn), en per afgesloten zaak soort, misdaad, level en titel.
      var lp = {};
      Object.keys(s.lopend || {}).forEach(function (id) { lp[id] = Object.assign({}, s.lopend[id], { verhoord: [] }); });
      s.lopend = lp;
      var zk = {};
      Object.keys(s.zaken || {}).forEach(function (id) {
        zk[id] = Object.assign({}, s.zaken[id], { soort: /^dienst-/.test(id) ? 'gegenereerd' : 'verhaal' });
      });
      s.zaken = zk;
      s.versie = 4;
    }
    return s;
  }

  function tekstLijst(x) {
    return Array.isArray(x) ? x.filter(function (t) { return typeof t === 'string'; }) : [];
  }

  function nieuwLopend() {
    return { geopend: [], gevraagd: [], ontmaskerd: [], markeringen: [], notities: '', misslagen: 0, verhoord: [] };
  }

  function schoonLopend(l) {
    return {
      geopend: tekstLijst(l.geopend),
      gevraagd: tekstLijst(l.gevraagd),
      ontmaskerd: tekstLijst(l.ontmaskerd),
      markeringen: tekstLijst(l.markeringen),
      notities: typeof l.notities === 'string' ? l.notities.slice(0, 50000) : '',
      misslagen: typeof l.misslagen === 'number' && isFinite(l.misslagen) ? Math.max(0, Math.min(3, Math.floor(l.misslagen))) : 0,
      verhoord: tekstLijst(l.verhoord)
    };
  }

  function schoonKeuze(k) {
    if (!isObject(k)) return null;
    return {
      daders: tekstLijst(k.daders),
      motief: typeof k.motief === 'string' ? k.motief : '',
      bewijs: tekstLijst(k.bewijs)
    };
  }

  function schoonOnderdelen(o) {
    if (!isObject(o)) return null;
    return { wie: o.wie === true, motief: o.motief === true, bewijs: o.bewijs === true };
  }

  // De rang die bij een aantal punten hoort.
  function rangVoorPunten(punten) {
    var uit = 'agent';
    RANGEN.forEach(function (r) { if (punten >= DREMPELS[r]) uit = r; });
    return uit;
  }

  // De hoogste van twee rangen.
  function hoogste(a, b) {
    return RANGEN.indexOf(a) >= RANGEN.indexOf(b) ? a : b;
  }

  /*
   * Controleert een (geïmporteerde of geladen) save en vult ontbrekende velden aan.
   * Gooit een Error met een Nederlandse melding als de save niet bruikbaar is.
   */
  function controleer(ruw) {
    if (!isObject(ruw)) {
      throw new Error('Dit bestand is geen Motief-save.');
    }
    if (ruw.app !== 'motief') {
      throw new Error('Dit bestand is geen Motief-save.');
    }
    if (typeof ruw.versie !== 'number' || ruw.versie < 1 || Math.floor(ruw.versie) !== ruw.versie) {
      throw new Error('De save heeft geen geldige versie.');
    }
    if (ruw.versie > VERSIE) {
      throw new Error('Deze save komt uit een nieuwere versie van Motief en kan hier niet worden geladen.');
    }

    var save = migreer(ruw);
    var basis = nieuweSave();

    if (save.rang !== undefined && RANGEN.indexOf(save.rang) === -1) {
      throw new Error('De save bevat een onbekende rang.');
    }
    if (save.punten !== undefined && (typeof save.punten !== 'number' || !isFinite(save.punten))) {
      throw new Error('De punten in de save zijn ongeldig.');
    }
    if (save.zaken !== undefined && !isObject(save.zaken)) {
      throw new Error('De zaken in de save zijn ongeldig.');
    }
    if (save.academie !== undefined && !isObject(save.academie)) {
      throw new Error('De Academie-voortgang in de save is ongeldig.');
    }
    if (save.lopend !== undefined && !isObject(save.lopend)) {
      throw new Error('De lopende zaken in de save zijn ongeldig.');
    }
    if (save.naslag !== undefined && !Array.isArray(save.naslag)) {
      throw new Error('De Naslag in de save is ongeldig.');
    }

    var zaken = {};
    if (save.zaken) {
      Object.keys(save.zaken).forEach(function (id) {
        var z = save.zaken[id];
        if (!isObject(z) || (z.status !== 'opgelost' && z.status !== 'gefaald')) {
          throw new Error('Een zaak in de save is ongeldig (' + id + ').');
        }
        zaken[id] = {
          status: z.status,
          punten: typeof z.punten === 'number' && isFinite(z.punten) ? z.punten : 0,
          datum: isDatum(z.datum) ? z.datum : null,
          keuze: schoonKeuze(z.keuze),
          soort: SOORTEN.indexOf(z.soort) !== -1 ? z.soort : (/^dienst-/.test(id) ? 'gegenereerd' : 'verhaal'),
          misdaad: MISDADEN.indexOf(z.misdaad) !== -1 ? z.misdaad : null,
          level: LEVELS.indexOf(z.level) !== -1 ? z.level : null,
          titel: typeof z.titel === 'string' ? z.titel.slice(0, 200) : null,
          onderdelen: schoonOnderdelen(z.onderdelen)
        };
      });
    }

    var lopend = {};
    if (save.lopend) {
      Object.keys(save.lopend).forEach(function (id) {
        if (!isObject(save.lopend[id])) throw new Error('Een lopende zaak in de save is ongeldig (' + id + ').');
        lopend[id] = schoonLopend(save.lopend[id]);
      });
    }

    return {
      app: 'motief',
      versie: VERSIE,
      aangemaakt: isDatum(save.aangemaakt) ? save.aangemaakt : basis.aangemaakt,
      bijgewerkt: isDatum(save.bijgewerkt) ? save.bijgewerkt : basis.bijgewerkt,
      rang: hoogste(save.rang || basis.rang, rangVoorPunten(typeof save.punten === 'number' ? Math.max(0, save.punten) : 0)),
      punten: typeof save.punten === 'number' ? Math.max(0, save.punten) : basis.punten,
      zaken: zaken,
      lopend: lopend,
      academie: save.academie ? Object.assign({}, save.academie) : {},
      naslag: save.naslag ? save.naslag.filter(function (x) { return typeof x === 'string'; }) : []
    };
  }

  /* ---------- Laden en bewaren ---------- */

  function meld(save) {
    try {
      window.dispatchEvent(new CustomEvent('motief:opslag', { detail: kopie(save) }));
    } catch (e) { /* oude browser: geen melding */ }
  }

  function kopie(save) {
    return JSON.parse(JSON.stringify(save));
  }

  // Geeft altijd een bruikbare save terug (een kopie; wijzig via bewaar of wijzig).
  function laad() {
    var tekst = lees(SLEUTEL);
    if (tekst === null) {
      // Eerste bezoek: meteen vastleggen, zodat "in dienst sinds" niet steeds verschuift.
      var eerste = nieuweSave();
      schrijf(SLEUTEL, JSON.stringify(eerste));
      return eerste;
    }
    try {
      return controleer(JSON.parse(tekst));
    } catch (e) {
      // Kapotte save niet weggooien: apart bewaren en opnieuw beginnen.
      schrijf(SLEUTEL_KAPOT, tekst);
      var nieuw = nieuweSave();
      schrijf(SLEUTEL, JSON.stringify(nieuw));
      return nieuw;
    }
  }

  // Bewaart de save. Geeft true als het in localStorage staat, false bij alleen-geheugen.
  function bewaar(save) {
    var schoon = controleer(save);
    schoon.bijgewerkt = new Date().toISOString();
    var blijvend = schrijf(SLEUTEL, JSON.stringify(schoon));
    meld(schoon);
    return blijvend;
  }

  // Lees, pas aan met een functie, en bewaar in één keer.
  function wijzig(aanpassing) {
    var save = laad();
    aanpassing(save);
    bewaar(save);
    return laad();
  }

  /* ---------- Export en import ---------- */

  function datumVoorBestand(d) {
    function tweeCijfers(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + tweeCijfers(d.getMonth() + 1) + '-' + tweeCijfers(d.getDate());
  }

  // Downloadt de huidige save als JSON-bestand. Geeft de bestandsnaam terug.
  function exporteer() {
    var save = laad();
    var tekst = JSON.stringify(save, null, 2);
    var blob = new Blob([tekst], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var naam = 'motief-save-' + datumVoorBestand(new Date()) + '.json';

    var link = document.createElement('a');
    link.href = url;
    link.download = naam;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

    return naam;
  }

  // Leest een save uit een bestand (File) en vervangt de huidige. Geeft een Promise.
  function importeer(bestand) {
    return new Promise(function (klaar, mislukt) {
      if (!bestand) {
        mislukt(new Error('Geen bestand gekozen.'));
        return;
      }
      if (bestand.size > 5 * 1024 * 1024) {
        mislukt(new Error('Dit bestand is te groot voor een Motief-save.'));
        return;
      }
      var lezer = new FileReader();
      lezer.onerror = function () {
        mislukt(new Error('Het bestand kon niet worden gelezen.'));
      };
      lezer.onload = function () {
        var ruw;
        try {
          ruw = JSON.parse(String(lezer.result));
        } catch (e) {
          mislukt(new Error('Dit bestand is geen geldige JSON.'));
          return;
        }
        try {
          var save = controleer(ruw);
          var blijvend = schrijf(SLEUTEL, JSON.stringify(save));
          meld(save);
          klaar({ save: kopie(save), blijvend: blijvend });
        } catch (e) {
          mislukt(e);
        }
      };
      lezer.readAsText(bestand);
    });
  }

  /* ---------- Hulpjes voor de rest van de site ---------- */

  function rangNaam(rang) {
    return RANGNAMEN[rang] || RANGNAMEN.agent;
  }

  function telling(save) {
    var opgelost = 0;
    var gefaald = 0;
    Object.keys(save.zaken).forEach(function (id) {
      if (save.zaken[id].status === 'opgelost') opgelost++;
      else gefaald++;
    });
    return { opgelost: opgelost, gefaald: gefaald };
  }

  // De volgende rang en hoeveel punten je daarvoor nog nodig hebt (null op de hoogste rang).
  function volgendeRang(save) {
    var i = RANGEN.indexOf(save.rang);
    if (i === RANGEN.length - 1) return null;
    var volgende = RANGEN[i + 1];
    return { rang: volgende, nodig: Math.max(0, DREMPELS[volgende] - save.punten) };
  }

  /*
   * Sluit een zaak af na de eerste beschuldiging: bewaart de uitslag, telt de punten
   * en past de rang aan. Geeft { save, oudeRang, nieuweRang } terug, of null als de
   * zaak al was afgesloten (dan telt er niets).
   */
  function sluitZaak(id, uitslag) {
    var uit = null;
    wijzig(function (save) {
      if (save.zaken[id]) return;
      var oudeRang = save.rang;
      save.zaken[id] = {
        status: uitslag.opgelost ? 'opgelost' : 'gefaald',
        punten: uitslag.punten,
        datum: new Date().toISOString(),
        keuze: schoonKeuze(uitslag.keuze),
        soort: SOORTEN.indexOf(uitslag.soort) !== -1 ? uitslag.soort : 'verhaal',
        misdaad: MISDADEN.indexOf(uitslag.misdaad) !== -1 ? uitslag.misdaad : null,
        level: LEVELS.indexOf(uitslag.level) !== -1 ? uitslag.level : null,
        titel: typeof uitslag.titel === 'string' ? uitslag.titel.slice(0, 200) : null,
        onderdelen: schoonOnderdelen(uitslag.onderdelen)
      };
      save.punten = Math.max(0, save.punten + uitslag.punten);
      save.rang = hoogste(save.rang, rangVoorPunten(save.punten));
      uit = { oudeRang: oudeRang, nieuweRang: save.rang };
    });
    return uit;
  }

  // Statistieken over alle afgesloten zaken.
  function statistiek(save) {
    var ids = Object.keys(save.zaken);
    var st = {
      totaal: ids.length, opgelost: 0, gefaald: 0, punten: 0,
      onderdelen: { wie: 0, motief: 0, bewijs: 0, bekend: 0 },
      perSoort: { verhaal: { opgelost: 0, totaal: 0 }, gegenereerd: { opgelost: 0, totaal: 0 } },
      perMisdaad: {},
      reeks: 0, besteReeks: 0
    };
    MISDADEN.forEach(function (m) { st.perMisdaad[m] = { opgelost: 0, totaal: 0 }; });
    var opDatum = ids.map(function (id) { return save.zaken[id]; }).sort(function (a, b) {
      return String(a.datum || '').localeCompare(String(b.datum || ''));
    });
    var reeks = 0;
    opDatum.forEach(function (z) {
      var goed = z.status === 'opgelost';
      if (goed) st.opgelost++; else st.gefaald++;
      st.punten += z.punten;
      var ps = st.perSoort[z.soort] || st.perSoort.verhaal;
      ps.totaal++; if (goed) ps.opgelost++;
      if (z.misdaad && st.perMisdaad[z.misdaad]) { st.perMisdaad[z.misdaad].totaal++; if (goed) st.perMisdaad[z.misdaad].opgelost++; }
      if (z.onderdelen) {
        st.onderdelen.bekend++;
        if (z.onderdelen.wie) st.onderdelen.wie++;
        if (z.onderdelen.motief) st.onderdelen.motief++;
        if (z.onderdelen.bewijs) st.onderdelen.bewijs++;
      }
      reeks = goed ? reeks + 1 : 0;
      st.besteReeks = Math.max(st.besteReeks, reeks);
    });
    st.reeks = reeks;
    return st;
  }

  // Wijzigingen uit een ander tabblad doorgeven.
  window.addEventListener('storage', function (e) {
    if (e.key === SLEUTEL) meld(laad());
  });

  // De voortgang van één lopende zaak (een kopie).
  function lopendeZaak(id) {
    var l = laad().lopend[id];
    return l ? schoonLopend(l) : nieuwLopend();
  }

  // Pas de voortgang van één lopende zaak aan en bewaar.
  function wijzigLopend(id, aanpassing) {
    var uit;
    wijzig(function (save) {
      var l = save.lopend[id] ? schoonLopend(save.lopend[id]) : nieuwLopend();
      aanpassing(l);
      save.lopend[id] = l;
      uit = l;
    });
    return uit;
  }

  window.Motief = window.Motief || {};
  window.Motief.opslag = {
    VERSIE: VERSIE,
    RANGEN: RANGEN.slice(),
    DREMPELS: Object.assign({}, DREMPELS),
    rangVoorPunten: rangVoorPunten,
    volgendeRang: volgendeRang,
    sluitZaak: sluitZaak,
    statistiek: statistiek,
    blijvend: opslagWerkt,
    laad: laad,
    bewaar: bewaar,
    wijzig: wijzig,
    lopendeZaak: lopendeZaak,
    wijzigLopend: wijzigLopend,
    exporteer: exporteer,
    importeer: importeer,
    controleer: controleer,
    rangNaam: rangNaam,
    telling: telling
  };
})();
