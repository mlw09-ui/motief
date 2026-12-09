/*
 * Motief – speler.js
 * Een zaak spelen: briefing, verhoren en doorvragen, bewijs onderzoeken,
 * confronteren, notitieboek, beschuldigen en de onthulling.
 *
 * Elke zaak gaat eerst door de checker. De oplossing verschijnt pas
 * in de onthulling, na de beschuldiging.
 */
(function () {
  'use strict';

  var M = window.Motief;
  var opslag = M.opslag;
  var dom = M.dom;
  var el = dom.el;
  var notitieboek = M.notitieboek;
  var confronteren = M.confronteren;
  var tijdlijn = M.tijdlijn;

  var MISDADEN = {
    moord: 'Moord',
    diefstal: 'Diefstal',
    fraude: 'Fraude',
    vermissing: 'Vermissing',
    chantage: 'Chantage'
  };

  var SOORTEN = {
    camera: 'Camerabeeld',
    pasjeslog: 'Pasjeslog',
    telefoon: 'Telefoongegevens',
    getuige: 'Getuige',
    sporen: 'Sporenonderzoek',
    document: 'Document',
    financieel: 'Financieel'
  };

  var TABS = [
    ['briefing', 'Briefing'],
    ['verhoren', 'Verhoren'],
    ['bewijs', 'Bewijs'],
    ['tijdlijn', 'Tijdlijn'],
    ['notitieboek', 'Notitieboek'],
    ['beschuldigen', 'Beschuldigen']
  ];

  // Geloofwaardigheid: zoveel misslagen mag je maken met confronteren.
  var GELOOFWAARDIGHEID = 3;

  var staat = {
    zaak: null,
    tab: 'briefing',
    verdachte: null,
    confronteer: null,          // id van de bewering waarvoor je bewijs kiest
    laatsteConfrontatie: null,  // { bewering, tegenstrijdig, reactie }
    keuze: { daders: [], motief: null, bewijs: [] },
    oefenen: false,             // opnieuw spelen zonder punten
    uitslag: null,
    nieuwBewijs: [],            // ids van bewijs dat net is vrijgekomen
    bouwstenen: null            // bij gegenereerde zaken: voor de namen van ruimtes
  };

  /* ---------- Laden ---------- */

  function wortel() {
    return document.getElementById('zaak-wortel');
  }

  function haalJson(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Status ' + r.status);
      return r.json();
    });
  }

  var schemaBelofte = null;
  function laadSchema() {
    if (!schemaBelofte) {
      schemaBelofte = haalJson('data/zaken/schema.json').catch(function (e) {
        schemaBelofte = null;
        throw e;
      });
    }
    return schemaBelofte;
  }

  // Waar "terug" heen gaat: gegenereerde zaken horen bij de dienst.
  function terug(id) {
    return /^dienst-/.test(id || '')
      ? { href: '#dienst', tekst: 'Terug naar de dienst' }
      : { href: '#campagne', tekst: 'Terug naar de Campagne' };
  }

  function terugLink(id) {
    var t = terug(id);
    return el('a', { class: 'terug', href: t.href }, [el('span', { 'aria-hidden': 'true' }, '← '), t.tekst]);
  }

  function geldigId(id) {
    return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id);
  }

  function toonMelding(tekst, fout, id) {
    var w = wortel();
    dom.leeg(w);
    w.appendChild(el('div', { class: 'scherm__kop' }, [terugLink(id)]));
    w.appendChild(el('div', { class: 'papier melding-blad' }, [
      el('p', { class: 'getypt' + (fout ? ' melding--fout' : ''), role: fout ? 'alert' : 'status', tekst: tekst })
    ]));
  }

  var laadTeller = 0;

  // Laadt een zaak uit data/zaken/ en speelt hem, als hij door de checker komt.
  function open(id) {
    var mijn = ++laadTeller;
    if (!geldigId(id)) {
      toonMelding('Deze zaak bestaat niet.', true);
      return;
    }
    var dienst = /^dienst-([0-9]+)$/.exec(id);
    toonMelding(dienst ? 'Dossier ' + id + ' wordt samengesteld…' : 'Dossier ' + id + ' wordt opgehaald…', false, id);
    var laden = dienst
      ? Promise.all([M.dienst.maak(Number(dienst[1])), laadSchema(), M.dienst.bouwstenen()]).then(function (r) {
        return { zaak: r[0], opties: { schema: r[1], bouwstenen: r[2] } };
      })
      : Promise.all([haalJson('data/zaken/' + id + '.json'), laadSchema()]).then(function (r) {
        return { zaak: r[0], opties: { schema: r[1] } };
      });
    laden.then(function (r) {
      if (mijn !== laadTeller) return;
      speel(r.zaak, r.opties);
    }, function () {
      if (mijn !== laadTeller) return;
      toonMelding('Zaak ' + id + ' kon niet worden geladen. Open Motief via GitHub Pages of een lokale webserver; een los geopend bestand kan geen zaken ophalen.', true, id);
    });
  }

  // Speelt een zaak (object). Met opties.schema gaat hij eerst door de checker.
  function speel(zaak, opties) {
    opties = opties || {};
    var uitslag = M.checker.controleer(zaak, { schema: opties.schema, bouwstenen: opties.bouwstenen });
    if (!uitslag.geslaagd) {
      toonMelding('Zaak ' + uitslag.naam + ' is afgekeurd door de checker en kan niet worden gespeeld.', true, zaak && zaak.id);
      return false;
    }
    staat.zaak = zaak;
    staat.bouwstenen = opties.bouwstenen || null;
    staat.verdachte = zaak.verdachten[0].id;
    staat.confronteer = null;
    staat.laatsteConfrontatie = null;
    staat.keuze = { daders: [], motief: null, bewijs: [] };
    staat.oefenen = false;
    staat.uitslag = null;
    staat.nieuwBewijs = [];
    staat.tab = opslag.laad().zaken[zaak.id] ? 'onthulling' : 'briefing';
    document.title = 'Motief – ' + zaak.titel;
    render();
    return true;
  }

  /* ---------- Hulpjes ---------- */

  function verdachte(id) {
    return staat.zaak.verdachten.filter(function (v) { return v.id === id; })[0];
  }

  function verklaring(id) {
    return staat.zaak.verklaringen.filter(function (v) { return v.verdachte === id; })[0];
  }

  function bewijsstuk(id) {
    return staat.zaak.bewijs.filter(function (b) { return b.id === id; })[0];
  }

  function bewijsNummer(id) {
    var i = staat.zaak.bewijs.map(function (b) { return b.id; }).indexOf(id);
    return 'Bewijsstuk ' + (i + 1);
  }

  function lopend() {
    return opslag.lopendeZaak(staat.zaak.id);
  }

  // Ids van bewijs dat nu vrij ligt (zie vrijDoor in het zaak-formaat).
  function vrij(l) {
    return M.checker.vrijBewijs(staat.zaak, l.geopend, l.gevraagd);
  }

  function resterend(l) {
    return Math.max(0, GELOOFWAARDIGHEID - l.misslagen);
  }

  // Alleen nog beschuldigen: geloofwaardigheid op.
  function opgebrand(l) {
    return resterend(l) === 0;
  }

  // Voert een aanpassing aan de voortgang uit en onthoudt welk bewijs daardoor vrijkwam.
  function wijzigMetBewijs(aanpassing) {
    var voor = vrij(lopend());
    opslag.wijzigLopend(staat.zaak.id, aanpassing);
    var na = vrij(lopend());
    staat.nieuwBewijs = na.filter(function (id) { return voor.indexOf(id) === -1; });
  }

  function voegToe(lijst, waarde) {
    if (lijst.indexOf(waarde) === -1) lijst.push(waarde);
  }

  function alineas(tekst) {
    return String(tekst).split(/\n\s*\n/).map(function (a) {
      return el('p', { tekst: a.trim() });
    });
  }

  function rij(label, waarde) {
    return el('div', {}, [el('dt', { tekst: label }), el('dd', { tekst: waarde })]);
  }

  function gaNaar(tab) {
    staat.tab = tab;
    staat.confronteer = null;
    staat.laatsteConfrontatie = null;
    staat.nieuwBewijs = [];
    render();
    window.scrollTo(0, 0);
  }

  // Vaste volgorde die per zaak gelijk blijft (zodat de motieven niet in de volgorde van de verdachten staan).
  function schud(lijst, zaadTekst) {
    var h = 2166136261;
    for (var i = 0; i < zaadTekst.length; i++) {
      h ^= zaadTekst.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    function volgende() {
      h = (h + 0x6D2B79F5) | 0;
      var t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    var kopie = lijst.slice();
    for (var j = kopie.length - 1; j > 0; j--) {
      var k = Math.floor(volgende() * (j + 1));
      var tmp = kopie[j];
      kopie[j] = kopie[k];
      kopie[k] = tmp;
    }
    return kopie;
  }

  function tijd(t) {
    return t;
  }

  /* ---------- Opbouw ---------- */

  function render() {
    var w = wortel();
    var z = staat.zaak;
    dom.leeg(w);

    w.appendChild(el('div', { class: 'scherm__kop zaak__kop' }, [
      terugLink(z.id),
      el('p', { class: 'zaak__meta', tekst: MISDADEN[z.misdaad] + ' · ' + z.locatie + ' · Level ' + opslag.rangNaam(z.level) }),
      el('h2', { tekst: z.titel }),
      staat.oefenen ? el('p', { class: 'getypt gedempt', tekst: 'Oefenronde: deze keer tellen er geen punten.' }) : null,
      staat.tab !== 'onthulling' ? geloofwaardigheid(lopend()) : null
    ]));

    if (staat.tab !== 'onthulling') w.appendChild(tabbalk());
    if (staat.tab !== 'onthulling') {
      var l0 = lopend();
      if (staat.nieuwBewijs.length) w.appendChild(meldNieuwBewijs());
      if (opgebrand(l0) && staat.tab !== 'beschuldigen') {
        w.appendChild(el('div', { class: 'banner banner--op', role: 'status' }, [
          el('p', { tekst: 'Je geloofwaardigheid is op. Je kunt niet meer confronteren of verder rechercheren; je kunt alleen nog beschuldigen.' }),
          el('button', { type: 'button', class: 'knop knop--hoofd', onclick: function () { gaNaar('beschuldigen'); } }, 'Naar beschuldigen')
        ]));
      }
    }

    var tabs = {
      briefing: toonBriefing,
      verhoren: toonVerhoren,
      bewijs: toonBewijs,
      tijdlijn: function () { return tijdlijn.toon(z, lopend(), { bouwstenen: staat.bouwstenen, naam: persoonNaam, bewijsNummer: function (id) { return 'B' + bewijsNummer(id).replace(/D+/g, ''); } }); },
      notitieboek: function () { return notitieboek.toon(z, render); },
      beschuldigen: toonBeschuldigen,
      onthulling: toonOnthulling
    };
    w.appendChild(el('div', { class: 'zaak__inhoud' }, tabs[staat.tab]()));
  }

  // Drie kleine stempeltjes; een verspilde confrontatie maakt er één ongeldig.
  function geloofwaardigheid(l) {
    var over = resterend(l);
    return el('div', { class: 'geloof', role: 'img', 'aria-label': 'Geloofwaardigheid: ' + over + ' van ' + GELOOFWAARDIGHEID }, [
      el('span', { class: 'geloof__label', 'aria-hidden': 'true', tekst: 'Geloofwaardigheid' }),
      el('span', { class: 'geloof__stempels', 'aria-hidden': 'true' }, Array.apply(null, Array(GELOOFWAARDIGHEID)).map(function (_, i) {
        return el('span', { class: 'geloof__stempel' + (i < over ? '' : ' geloof__stempel--weg'), tekst: 'M' });
      }))
    ]);
  }

  function meldNieuwBewijs() {
    var namen = staat.nieuwBewijs.map(function (id) { return bewijsNummer(id) + ' (' + SOORTEN[bewijsstuk(id).soort].toLowerCase() + ')'; });
    return el('div', { class: 'banner', role: 'status' }, [
      el('p', { tekst: 'Nieuw bewijs gevonden: ' + namen.join(', ') + '.' }),
      staat.tab !== 'bewijs' ? el('button', { type: 'button', class: 'tekstknop tekstknop--licht', onclick: function () { gaNaar('bewijs'); } }, 'Bekijk bij Bewijs') : null
    ]);
  }

  function tabbalk() {
    var l = lopend();
    var tellers = {
      bewijs: l.geopend.length + '/' + vrij(l).length,
      notitieboek: l.markeringen.length ? String(l.markeringen.length) : ''
    };
    return el('nav', { class: 'tabs', 'aria-label': 'Onderdelen van de zaak' }, TABS.map(function (t) {
      return el('button', {
        type: 'button',
        class: 'tab',
        'aria-current': staat.tab === t[0] ? 'page' : null,
        onclick: function () { gaNaar(t[0]); }
      }, [t[1], tellers[t[0]] ? el('span', { class: 'tab__teller', tekst: tellers[t[0]] }) : null]);
    }));
  }

  /* ---------- Briefing ---------- */

  function toonBriefing() {
    var z = staat.zaak;
    return [
      el('div', { class: 'kolommen kolommen--breed' }, [
        el('article', { class: 'papier dossierblad' }, [
          el('p', { class: 'papier__label', tekst: 'Briefing' }),
          el('h3', { class: 'papier__titel', tekst: z.titel }),
          el('div', { class: 'getypt dossierblad__tekst' }, alineas(z.inleiding))
        ]),
        el('aside', { class: 'papier' }, [
          el('p', { class: 'papier__label', tekst: 'Zaakgegevens' }),
          el('dl', { class: 'gegevens getypt' }, [
            rij('Misdaad', MISDADEN[z.misdaad]),
            rij('Locatie', z.locatie),
            rij('Level', opslag.rangNaam(z.level)),
            rij('Verdachten', String(z.verdachten.length)),
            rij('Bewijsstukken', String(z.bewijs.length))
          ]),
          el('div', { class: 'knoppen' }, [
            el('button', { type: 'button', class: 'knop knop--hoofd', onclick: function () { gaNaar('verhoren'); } }, 'Begin met de verhoren')
          ])
        ])
      ]),
      z.slachtoffer && !z.slachtoffer.verdachte ? el('section', { class: 'papier slachtoffer' }, [
        el('p', { class: 'papier__label', tekst: 'Het slachtoffer' }),
        el('h3', { class: 'papier__titel', tekst: z.slachtoffer.naam }),
        el('p', { class: 'getypt gedempt', tekst: z.slachtoffer.rol }),
        el('p', { class: 'getypt', tekst: z.slachtoffer.beschrijving })
      ]) : null,
      el('section', { class: 'verdachten-overzicht' }, [
        el('h3', { class: 'sectiekop', tekst: 'De verdachten' }),
        el('ul', { class: 'dossierkaarten' }, z.verdachten.map(function (v) {
          return el('li', { class: 'papier dossierkaart' }, [
            el('button', {
              type: 'button',
              class: 'polaroidknop',
              'aria-label': 'Verhoor ' + v.naam,
              onclick: function () { staat.verdachte = v.id; gaNaar('verhoren'); }
            }, dom.polaroid(v)),
            persoonsdossier(v)
          ]);
        }))
      ])
    ];
  }

  // Naam van een persoon in de zaak: een verdachte of het slachtoffer.
  function persoonNaam(id) {
    var z = staat.zaak;
    if (id === 's' && z.slachtoffer) return z.slachtoffer.naam;
    var v = verdachte(id);
    return v ? v.naam : '?';
  }

  // Achtergrond en relaties van een verdachte (wat het dossier al weet, nooit het motief).
  function persoonsdossier(v) {
    if (!v.achtergrond && !(v.relaties || []).length) return null;
    return el('div', { class: 'persoonsdossier' }, [
      v.achtergrond ? el('p', { class: 'getypt', tekst: v.achtergrond }) : null,
      (v.relaties || []).length ? el('dl', { class: 'relaties getypt' }, v.relaties.map(function (r) {
        return el('div', {}, [el('dt', { tekst: persoonNaam(r.met) }), el('dd', { tekst: r.tekst })]);
      })) : null
    ]);
  }

  /* ---------- Verhoren ---------- */

  function toonVerhoren() {
    var z = staat.zaak;
    var l = lopend();
    var v = verdachte(staat.verdachte);
    var verkl = verklaring(v.id);
    // Wie je verhoort, komt op de tijdlijn.
    if (l.verhoord.indexOf(v.id) === -1) {
      l = opslag.wijzigLopend(z.id, function (lp) { voegToe(lp.verhoord, v.id); });
    }

    var keuze = el('ul', { class: 'polaroidrij polaroidrij--klein', 'aria-label': 'Kies wie je verhoort' }, z.verdachten.map(function (d) {
      var gekozen = d.id === v.id;
      return el('li', {}, [
        el('button', {
          type: 'button',
          class: 'polaroidknop',
          'aria-pressed': gekozen ? 'true' : 'false',
          onclick: function () {
            staat.verdachte = d.id;
            staat.confronteer = null;
            staat.laatsteConfrontatie = null;
            render();
          }
        }, dom.polaroid(d, gekozen ? 'polaroid--gekozen' : ''))
      ]);
    }));

    return [
      keuze,
      el('div', { class: 'kolommen' }, [
        el('article', { class: 'papier verhoor' }, [
          el('p', { class: 'papier__label', tekst: 'Verhoor · ' + v.rol }),
          el('h3', { class: 'papier__titel', tekst: 'Verklaring van ' + v.naam }),
          persoonsdossier(v),
          el('ol', { class: 'beweringen' }, verkl.beweringen.map(function (b) { return toonBewering(v, b, l); }))
        ]),
        el('article', { class: 'papier' }, [
          el('p', { class: 'papier__label', tekst: 'Verhoor · ' + v.naam }),
          el('h3', { class: 'papier__titel', tekst: 'Doorvragen' }),
          el('ol', { class: 'doorvragen' }, verkl.doorvragen.map(function (d, i) { return toonDoorvraag(v, d, i, l); }))
        ])
      ])
    ];
  }

  function toonBewering(v, b, l) {
    var z = staat.zaak;
    var ontmaskerd = l.ontmaskerd.indexOf(b.id) !== -1;
    var kiest = staat.confronteer === b.id;
    var laatste = staat.laatsteConfrontatie && staat.laatsteConfrontatie.bewering === b.id ? staat.laatsteConfrontatie : null;

    return el('li', { class: 'bewering' + (ontmaskerd ? ' bewering--ontmaskerd' : '') }, [
      el('p', { class: 'getypt bewering__tekst', tekst: '“' + b.tekst + '”' }),
      ontmaskerd ? el('span', { class: 'stempel stempel--klein', tekst: 'Tegenstrijdig' }) : null,
      el('div', { class: 'acties' }, [
        notitieboek.markeerKnop(z.id, 'bewering:' + b.id, render),
        opgebrand(l) ? null : el('button', {
          type: 'button',
          class: 'tekstknop',
          'aria-expanded': kiest ? 'true' : 'false',
          onclick: function () {
            staat.confronteer = kiest ? null : b.id;
            staat.laatsteConfrontatie = null;
            render();
          }
        }, kiest ? 'Annuleer' : 'Confronteer met bewijs')
      ]),
      kiest && !opgebrand(l) ? kiesBewijs(v, b, l) : null,
      laatste ? toonReactie(v, laatste) : null
    ]);
  }

  function kiesBewijs(v, b, l) {
    var geopend = staat.zaak.bewijs.filter(function (bw) { return l.geopend.indexOf(bw.id) !== -1; });
    if (!geopend.length) {
      return el('div', { class: 'kiezer' }, [
        el('p', { class: 'gedempt', tekst: 'Je hebt nog geen bewijs onderzocht. Open eerst bewijsstukken bij Bewijs.' })
      ]);
    }
    return el('div', { class: 'kiezer' }, [
      el('p', { class: 'kiezer__titel', tekst: 'Welk bewijs houd je tegen deze bewering?' }),
      el('p', { class: 'gedempt klein', tekst: 'Een spoor zegt vaak pas iets samen met ander bewijs; dat moet je dan ook al hebben onderzocht. Zit er geen echte tegenstrijdigheid in, dan kost dat geloofwaardigheid (nog ' + resterend(l) + ' van ' + GELOOFWAARDIGHEID + ').' }),
      el('ul', {}, geopend.map(function (bw) {
        return el('li', {}, [
          el('button', { type: 'button', class: 'kiezer__optie', onclick: function () { doeConfrontatie(v, b, bw); } }, [
            el('span', { class: 'kiezer__soort', tekst: bewijsNummer(bw.id) + ' · ' + SOORTEN[bw.soort] }),
            el('span', { class: 'getypt', tekst: bw.tekst })
          ])
        ]);
      }))
    ]);
  }

  function doeConfrontatie(v, b, bw) {
    if (opgebrand(lopend())) return;
    var u = confronteren.confronteer(staat.zaak, v.id, b, bw, lopend().geopend);
    wijzigMetBewijs(function (l) {
      if (u.tegenstrijdig) voegToe(l.ontmaskerd, b.id);
      else l.misslagen = Math.min(GELOOFWAARDIGHEID, l.misslagen + 1);
      if (u.doorvraag !== -1) voegToe(l.gevraagd, v.id + ':' + u.doorvraag);
    });
    staat.confronteer = null;
    staat.laatsteConfrontatie = { bewering: b.id, tegenstrijdig: u.tegenstrijdig, reactie: u.reactie, over: resterend(lopend()) };
    render();
  }

  function toonReactie(v, c) {
    return el('div', { class: 'reactie' + (c.tegenstrijdig ? ' reactie--raak' : ''), role: 'status' }, [
      el('p', { class: 'reactie__uitkomst', tekst: c.tegenstrijdig
        ? 'Tegenstrijdigheid gevonden.'
        : 'Geen tegenstrijdigheid. Dat kost geloofwaardigheid (nog ' + c.over + ' van ' + GELOOFWAARDIGHEID + ').' }),
      el('blockquote', { class: 'reactie__tekst' }, [
        el('p', { class: 'getypt', tekst: '“' + c.reactie + '”' }),
        el('footer', { tekst: '— ' + v.naam })
      ])
    ]);
  }

  function toonDoorvraag(v, d, i, l) {
    var z = staat.zaak;
    var sleutel = v.id + ':' + i;
    var gesteld = l.gevraagd.indexOf(sleutel) !== -1;
    var open = M.checker.doorvraagOpen(d, l.geopend, l.ontmaskerd);

    if (gesteld) {
      return el('li', { class: 'doorvraag doorvraag--gesteld' }, [
        el('p', { class: 'doorvraag__vraag', tekst: d.vraag }),
        el('p', { class: 'getypt doorvraag__antwoord', tekst: '“' + d.antwoord + '”' }),
        el('div', { class: 'acties' }, [notitieboek.markeerKnop(z.id, 'antwoord:' + sleutel, render)])
      ]);
    }
    if (!open) {
      return el('li', { class: 'doorvraag doorvraag--dicht' }, [
        el('span', { class: 'slot', 'aria-hidden': 'true' }),
        el('span', { tekst: 'Deze vraag gaat open als je meer weet: het juiste bewijs, of een tegenstrijdigheid in de verklaring.' })
      ]);
    }
    return el('li', { class: 'doorvraag' }, [
      el('button', {
        type: 'button',
        class: 'vraagknop',
        disabled: opgebrand(l),
        onclick: function () {
          if (opgebrand(lopend())) return;
          wijzigMetBewijs(function (lp) { voegToe(lp.gevraagd, sleutel); });
          render();
        }
      }, [el('span', { class: 'vraagknop__label', tekst: 'Vraag' }), el('span', { tekst: d.vraag })])
    ]);
  }

  /* ---------- Bewijs ---------- */

  function toonBewijs() {
    var z = staat.zaak;
    var l = lopend();
    var vrijNu = vrij(l);
    var verborgen = z.bewijs.length - vrijNu.length;
    return [
      el('p', { class: 'getypt gedempt uitleg', tekst: 'Onderzoek een bewijsstuk om het in je dossier te krijgen. Sommige doorvragen gaan pas open als je het juiste bewijs hebt, en sommig bewijs vind je pas door door te vragen of ander bewijs te onderzoeken.' }),
      el('ol', { class: 'bewijsrooster' }, z.bewijs.map(function (bw, i) {
        if (vrijNu.indexOf(bw.id) === -1) return null;
        var open = l.geopend.indexOf(bw.id) !== -1;
        if (!open) {
          return el('li', {}, [
            el('article', { class: 'envelop' }, [
              el('p', { class: 'envelop__label', tekst: 'Bewijsstuk ' + (i + 1) }),
              el('p', { class: 'envelop__soort', tekst: SOORTEN[bw.soort] }),
              el('button', {
                type: 'button',
                class: 'knop',
                disabled: opgebrand(l),
                onclick: function () {
                  if (opgebrand(lopend())) return;
                  wijzigMetBewijs(function (lp) { voegToe(lp.geopend, bw.id); });
                  render();
                }
              }, 'Onderzoek')
            ])
          ]);
        }
        return el('li', {}, [
          el('article', { class: 'bewijsstuk' }, [
            el('span', { class: 'paperclip', 'aria-hidden': 'true' }),
            el('p', { class: 'papier__label', tekst: 'Bewijsstuk ' + (i + 1) + ' · ' + SOORTEN[bw.soort] }),
            el('p', { class: 'getypt', tekst: bw.tekst }),
            el('div', { class: 'acties' }, [notitieboek.markeerKnop(z.id, 'bewijs:' + bw.id, render)])
          ])
        ]);
      })),
      verborgen > 0 ? el('p', { class: 'getypt gedempt nog-verborgen', tekst: verborgen === 1
        ? 'Er is nog één bewijsstuk dat je niet hebt gevonden.'
        : 'Er zijn nog ' + verborgen + ' bewijsstukken die je niet hebt gevonden.' }) : null
    ];
  }

  /* ---------- Beschuldigen ---------- */

  function aantalDaders() {
    return staat.zaak.level === 'hoofdinspecteur' ? 2 : 1;
  }

  function toonBeschuldigen() {
    var z = staat.zaak;
    var l = lopend();
    var k = staat.keuze;
    var aantal = aantalDaders();
    var geopend = z.bewijs.filter(function (bw) { return l.geopend.indexOf(bw.id) !== -1; });
    var motieven = schud(z.verdachten.map(function (v) { return v.motief; }).filter(function (m, i, a) { return a.indexOf(m) === i; }), z.id);

    // Alleen bewijs dat je hebt onderzocht telt mee.
    k.bewijs = k.bewijs.filter(function (id) { return l.geopend.indexOf(id) !== -1; });

    var knop = el('button', { type: 'submit', class: 'knop knop--hoofd' }, 'Beschuldig');
    var hint = el('p', { class: 'gedempt klein', role: 'status', 'aria-live': 'polite' });

    function werkBij() {
      var mist = [];
      if (k.daders.length !== aantal) mist.push(aantal === 1 ? 'wie' : 'twee daders');
      if (!k.motief) mist.push('het motief');
      if (!k.bewijs.length) mist.push('bewijs');
      knop.disabled = mist.length > 0;
      hint.textContent = mist.length ? 'Nog kiezen: ' + mist.join(', ') + '.' : 'Alles gekozen. Een beschuldiging is definitief.';
    }

    var wie = el('fieldset', { class: 'keuzeveld' }, [
      el('legend', { tekst: aantal === 1 ? 'Wie heeft het gedaan?' : 'Wie hebben het gedaan? Kies er twee.' }),
      el('div', { class: 'keuzes keuzes--polaroid' }, z.verdachten.map(function (v) {
        var invoer = el('input', {
          type: aantal === 1 ? 'radio' : 'checkbox',
          name: 'wie',
          value: v.id,
          checked: k.daders.indexOf(v.id) !== -1,
          onchange: function (e) {
            if (aantal === 1) {
              k.daders = [v.id];
            } else if (e.target.checked) {
              if (k.daders.length >= aantal) { e.target.checked = false; return; }
              voegToe(k.daders, v.id);
            } else {
              k.daders = k.daders.filter(function (id) { return id !== v.id; });
            }
            werkBij();
          }
        });
        return el('label', { class: 'keuze keuze--polaroid' }, [invoer, dom.polaroid(v)]);
      }))
    ]);

    var motief = el('fieldset', { class: 'keuzeveld' }, [
      el('legend', { tekst: 'Wat was het motief?' }),
      el('div', { class: 'keuzes' }, motieven.map(function (m) {
        return el('label', { class: 'keuze' }, [
          el('input', {
            type: 'radio',
            name: 'motief',
            value: m,
            checked: k.motief === m,
            onchange: function () { k.motief = m; werkBij(); }
          }),
          el('span', { class: 'getypt', tekst: m })
        ]);
      }))
    ]);

    var bewijs = el('fieldset', { class: 'keuzeveld' }, [
      el('legend', { tekst: 'Met welk bewijs maak je het hard?' }),
      geopend.length
        ? el('div', { class: 'keuzes' }, geopend.map(function (bw) {
            return el('label', { class: 'keuze' }, [
              el('input', {
                type: 'checkbox',
                name: 'bewijs',
                value: bw.id,
                checked: k.bewijs.indexOf(bw.id) !== -1,
                onchange: function (e) {
                  if (e.target.checked) voegToe(k.bewijs, bw.id);
                  else k.bewijs = k.bewijs.filter(function (id) { return id !== bw.id; });
                  werkBij();
                }
              }),
              el('span', {}, [
                el('span', { class: 'kiezer__soort', tekst: bewijsNummer(bw.id) + ' · ' + SOORTEN[bw.soort] }),
                el('span', { class: 'getypt', tekst: bw.tekst })
              ])
            ]);
          }))
        : el('p', { class: 'gedempt', tekst: 'Je hebt nog geen bewijs onderzocht. Zonder bewijs kun je niemand beschuldigen.' })
    ]);

    var formulier = el('form', {
      class: 'papier beschuldiging',
      onsubmit: function (e) {
        e.preventDefault();
        if (knop.disabled) return;
        var tekst = staat.oefenen
          ? 'Weet je het zeker? (Oefenronde, er tellen geen punten.)'
          : 'Een beschuldiging is definitief: daarna zie je de oplossing. Weet je het zeker?';
        if (window.confirm(tekst)) beschuldig();
      }
    }, [
      el('p', { class: 'papier__label', tekst: 'Beschuldiging' }),
      el('h3', { class: 'papier__titel', tekst: 'Wie, waarom, en hoe weet je het?' }),
      wie,
      motief,
      bewijs,
      el('div', { class: 'knoppen' }, [knop]),
      hint
    ]);

    werkBij();
    return formulier;
  }

  // Beoordeelt een keuze. Punten: wie goed +50, motief +25, bewijs +25; verkeerde dader −25.
  function beoordeel(zaak, keuze) {
    var daders = zaak.oplossing.daders;
    var wie = keuze.daders.length === daders.length && keuze.daders.every(function (id) { return daders.indexOf(id) !== -1; });
    var motief = keuze.motief === zaak.oplossing.motief;
    var bewijs = keuze.bewijs.some(function (id) { return zaak.oplossing.sleutelbewijs.indexOf(id) !== -1; });
    var punten = wie ? 50 + (motief ? 25 : 0) + (bewijs ? 25 : 0) : -25;
    return { opgelost: wie, wie: wie, motief: motief, bewijs: bewijs, punten: punten };
  }

  function beschuldig() {
    var z = staat.zaak;
    var keuze = {
      daders: staat.keuze.daders.slice(),
      motief: staat.keuze.motief,
      bewijs: staat.keuze.bewijs.slice()
    };
    var b = beoordeel(z, keuze);
    var telt = !staat.oefenen && !opslag.laad().zaken[z.id];
    var rang = null;
    if (telt) {
      rang = opslag.sluitZaak(z.id, {
        opgelost: b.opgelost,
        punten: b.punten,
        keuze: keuze,
        soort: z.soort,
        misdaad: z.misdaad,
        level: z.level,
        titel: z.titel,
        onderdelen: { wie: b.wie, motief: b.motief, bewijs: b.bewijs }
      });
    }
    staat.uitslag = { keuze: keuze, beoordeling: b, oefening: !telt, rang: rang };
    gaNaar('onthulling');
  }

  /* ---------- Onthulling ---------- */

  function oordeel(goed) {
    return el('span', { class: 'oordeel ' + (goed ? 'oordeel--goed' : 'oordeel--fout'), tekst: goed ? 'Goed' : 'Fout' });
  }

  function toonOnthulling() {
    var z = staat.zaak;
    var opgeslagen = opslag.laad().zaken[z.id];
    var u = staat.uitslag;
    if (!u && opgeslagen && opgeslagen.keuze) {
      u = { keuze: opgeslagen.keuze, beoordeling: beoordeel(z, opgeslagen.keuze), oefening: false };
    }
    if (!u) {
      staat.tab = 'briefing';
      return toonBriefing();
    }
    var b = u.beoordeling;
    var punten = u.oefening
      ? 'Oefenronde: geen punten.'
      : (opgeslagen ? opgeslagen.punten : b.punten) + ' punten';

    var namen = function (ids) { return ids.map(function (id) { var v = verdachte(id); return v ? v.naam : '?'; }).join(' en '); };

    var kop = el('section', { class: 'papier onthulling__kop' }, [
      el('p', { class: 'papier__label', tekst: 'Onthulling' }),
      el('span', { class: 'stempel stempel--groot' + (b.opgelost ? '' : ' stempel--mislukt'), tekst: b.opgelost ? 'Opgelost' : 'Niet opgelost' }),
      el('p', { class: 'getypt onthulling__punten', tekst: punten }),
      u.rang && u.rang.nieuweRang !== u.rang.oudeRang
        ? el('p', { class: 'bevordering' }, [
          el('span', { class: 'stempel stempel--bevorderd', tekst: 'Bevorderd' }),
          el('span', { class: 'getypt', tekst: ' Je bent nu ' + opslag.rangNaam(u.rang.nieuweRang) + '.' })
        ])
        : null,
      el('table', { class: 'uitslag' }, [
        el('caption', { class: 'papier__label', tekst: 'Jouw beschuldiging' }),
        el('tbody', {}, [
          el('tr', {}, [el('th', { scope: 'row', tekst: 'Wie' }), el('td', { class: 'getypt', tekst: namen(u.keuze.daders) }), el('td', {}, oordeel(b.wie))]),
          el('tr', {}, [el('th', { scope: 'row', tekst: 'Motief' }), el('td', { class: 'getypt', tekst: u.keuze.motief || '–' }), el('td', {}, oordeel(b.motief))]),
          el('tr', {}, [
            el('th', { scope: 'row', tekst: 'Bewijs' }),
            el('td', { class: 'getypt', tekst: u.keuze.bewijs.map(bewijsNummer).join(', ') || '–' }),
            el('td', {}, oordeel(b.bewijs))
          ])
        ])
      ])
    ]);

    var daders = z.oplossing.daders.map(verdachte);
    var oplossing = el('section', { class: 'papier' }, [
      el('p', { class: 'papier__label', tekst: 'De oplossing' }),
      el('h3', { class: 'papier__titel', tekst: daders.length === 1 ? 'De dader' : 'De daders' }),
      el('ul', { class: 'polaroidrij polaroidrij--klein' }, daders.map(function (v) {
        return el('li', {}, dom.polaroid(v, 'polaroid--dader'));
      })),
      el('dl', { class: 'gegevens getypt' }, [rij('Motief', z.oplossing.motief)]),
      el('p', { class: 'papier__label', tekst: 'Sleutelbewijs' }),
      el('ul', { class: 'lijst' }, z.oplossing.sleutelbewijs.map(function (id) {
        var bw = bewijsstuk(id);
        return el('li', {}, [
          el('span', { class: 'kiezer__soort', tekst: bewijsNummer(id) + ' · ' + SOORTEN[bw.soort] }),
          el('p', { class: 'getypt', tekst: bw.tekst })
        ]);
      }))
    ]);

    var leugens = [];
    z.verklaringen.forEach(function (v) {
      v.beweringen.forEach(function (bew) {
        if (!bew.klopt) leugens.push({ wie: verdachte(v.verdachte), b: bew });
      });
    });
    var leugenblad = el('section', { class: 'papier' }, [
      el('p', { class: 'papier__label', tekst: 'De leugens' }),
      el('h3', { class: 'papier__titel', tekst: 'Wat niet klopte' }),
      el('ul', { class: 'lijst' }, leugens.map(function (x) {
        var door = x.b.weerlegdDoor.map(function (ref) {
          var bw = bewijsstuk(ref);
          return bw ? bewijsNummer(ref) : 'een andere verklaring';
        });
        return el('li', {}, [
          el('span', { class: 'kiezer__soort', tekst: x.wie.naam + (x.b.liegtOver === 'geheim' ? ' · loog over een geheim' : ' · loog over de daad') }),
          el('p', { class: 'getypt', tekst: '“' + x.b.tekst + '”' }),
          door.length ? el('p', { class: 'gedempt klein', tekst: 'Weerlegd door: ' + door.join(', ') + '.' }) : null
        ]);
      }))
    ]);

    var gebeurd = z.waarheid
      .filter(function (g) { return !g.soort && z.oplossing.daders.indexOf(g.wie) !== -1; })
      .sort(function (a, c) { return M.checker.minuten(a.van) - M.checker.minuten(c.van); });
    var tijdlijn = el('section', { class: 'papier' }, [
      el('p', { class: 'papier__label', tekst: 'Wat er echt gebeurde' }),
      el('ol', { class: 'tijdlijn' }, gebeurd.map(function (g) {
        return el('li', { class: g.daad ? 'tijdlijn__daad' : '' }, [
          el('span', { class: 'tijdlijn__tijd', tekst: tijd(g.van) + '–' + tijd(g.tot) }),
          el('span', { class: 'getypt', tekst: verdachte(g.wie).naam + ' ' + g.wat })
        ]);
      }))
    ]);

    var knoppen = el('div', { class: 'knoppen' }, [
      el('a', { class: 'knop knop--licht', href: terug(z.id).href }, terug(z.id).tekst),
      el('button', {
        type: 'button',
        class: 'knop knop--licht',
        onclick: function () {
          opslag.wijzigLopend(z.id, function (l) {
            l.geopend = [];
            l.gevraagd = [];
            l.ontmaskerd = [];
            l.misslagen = 0;
            l.verhoord = [];
          });
          staat.oefenen = true;
          staat.uitslag = null;
          staat.keuze = { daders: [], motief: null, bewijs: [] };
          gaNaar('briefing');
        }
      }, 'Opnieuw spelen (oefenronde)')
    ]);

    return [
      kop,
      el('div', { class: 'kolommen' }, [oplossing, leugenblad]),
      tijdlijn,
      knoppen
    ];
  }

  M.speler = {
    open: open,
    speel: speel,
    beoordeel: beoordeel
  };
})();
