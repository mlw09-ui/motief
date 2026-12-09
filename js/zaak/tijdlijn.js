/*
 * Motief – tijdlijn.js
 * Een raster van personen × tijdvakken dat zich vult met wat de speler heeft
 * gelezen (verklaringen van wie hij heeft verhoord) en onderzocht (bewijs).
 * Botsingen worden bewust niet gemarkeerd: die moet de speler zelf zien.
 */
(function () {
  'use strict';

  var M = window.Motief;
  var dom = M.dom;
  var el = dom.el;

  var VAK = 30; // minuten per tijdvak

  // "UU:MM" → minuten sinds 06:00 (de zaakdag loopt van 06:00 tot 06:00).
  function minuten(t) {
    var d = String(t).split(':');
    var m = Number(d[0]) * 60 + Number(d[1]);
    return m < 6 * 60 ? m + 24 * 60 - 6 * 60 : m - 6 * 60;
  }

  function klok(m) {
    var echt = (m + 6 * 60) % (24 * 60);
    var u = Math.floor(echt / 60);
    var mm = echt % 60;
    return (u < 10 ? '0' : '') + u + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function isPlek(f) {
    return f && (f.soort || 'plek') === 'plek' && f.waar && f.van && f.tot;
  }

  function ruimteNaam(zaak, waar, bouwstenen) {
    var plek = bouwstenen && bouwstenen.plekken && bouwstenen.plekken[zaak.locatie];
    if (plek && plek.ruimtes && plek.ruimtes[waar]) return plek.ruimtes[waar].de;
    return String(waar).replace(/[-_]+/g, ' ');
  }

  /*
   * Bouwt het raster (zonder DOM), zodat het ook los te testen is.
   * l: de voortgang van de lopende zaak (verhoord, geopend, ontmaskerd).
   * Geeft { vakken: [minuten], rijen: [{ sleutel, label, items: [...] }] }.
   */
  function bouw(zaak, l, opties) {
    opties = opties || {};
    var naam = opties.naam || function (id) { return id; };
    var nummer = opties.bewijsNummer || function (id) { return id; };
    var items = [];

    zaak.verklaringen.forEach(function (v) {
      if ((l.verhoord || []).indexOf(v.verdachte) === -1) return;
      v.beweringen.forEach(function (b) {
        var f = b.feit;
        if (!isPlek(f) || !f.wie) return;
        items.push({
          rij: f.wie, bron: 'verklaring', van: minuten(f.van), tot: minuten(f.tot),
          waar: f.waar, met: f.met || null,
          label: 'Verklaring ' + naam(v.verdachte),
          tekst: b.tekst,
          ontmaskerd: (l.ontmaskerd || []).indexOf(b.id) !== -1
        });
      });
    });

    zaak.bewijs.forEach(function (bw) {
      if ((l.geopend || []).indexOf(bw.id) === -1) return;
      var feiten = Array.isArray(bw.feit) ? bw.feit : [bw.feit];
      feiten.forEach(function (f) {
        if (!isPlek(f)) return;
        var rij = f.wie ? f.wie : 'spoor:' + f.kenmerk;
        if (!f.wie && !f.kenmerk) return;
        items.push({
          rij: rij, bron: 'bewijs', van: minuten(f.van), tot: minuten(f.tot),
          waar: f.waar, met: f.met || null,
          label: nummer(bw.id),
          tekst: bw.tekst,
          ontmaskerd: false
        });
      });
    });

    if (!items.length) return { vakken: [], rijen: [] };

    var begin = Math.floor(Math.min.apply(null, items.map(function (i) { return i.van; })) / VAK) * VAK;
    // Een moment (van = tot) heeft een eigen vak nodig; een periode eindigt op zijn grens.
    var eind = Math.max.apply(null, items.map(function (i) { return i.van === i.tot ? i.van + 1 : i.tot; }));
    eind = Math.max(begin + VAK, Math.ceil(eind / VAK) * VAK);
    var vakken = [];
    for (var m = begin; m < eind; m += VAK) vakken.push(m);

    // Volgorde: verdachten, dan het slachtoffer, dan sporen.
    var volgorde = zaak.verdachten.map(function (v) { return v.id; }).concat(['s']);
    var sleutels = [];
    items.forEach(function (i) { if (sleutels.indexOf(i.rij) === -1) sleutels.push(i.rij); });
    sleutels.sort(function (a, b) {
      var ia = volgorde.indexOf(a), ib = volgorde.indexOf(b);
      if (ia === -1) ia = 99;
      if (ib === -1) ib = 99;
      return ia - ib || (a < b ? -1 : 1);
    });

    var rijen = sleutels.map(function (k) {
      return {
        sleutel: k,
        label: k.indexOf('spoor:') === 0 ? 'Spoor ' + k.slice(6) : naam(k),
        items: items.filter(function (i) { return i.rij === k; })
      };
    });
    return { vakken: vakken, rijen: rijen };
  }

  function inVak(item, vak) {
    if (item.van === item.tot) return item.van >= vak && item.van < vak + VAK;
    return item.van < vak + VAK && item.tot > vak;
  }

  function toon(zaak, l, opties) {
    opties = opties || {};
    var r = bouw(zaak, l, opties);
    var uitleg = el('p', { class: 'getypt gedempt', tekst: 'De tijdlijn vult zich met wat je hebt gelezen en onderzocht: de verklaringen van wie je hebt verhoord, en het bewijs dat je hebt onderzocht. Of iets botst, zie je zelf.' });

    if (!r.rijen.length) {
      return [el('section', { class: 'papier tijdlijn' }, [
        el('p', { class: 'papier__label', tekst: 'Tijdlijn' }),
        uitleg,
        el('p', { class: 'getypt leeg-melding', tekst: 'Nog niets op de tijdlijn. Verhoor iemand of onderzoek bewijs.' })
      ])];
    }

    var kop = el('tr', {}, [el('th', { scope: 'col', class: 'tijdlijn__hoek', tekst: 'Wie' })].concat(r.vakken.map(function (v) {
      return el('th', { scope: 'col', class: 'tijdlijn__tijd', tekst: klok(v) });
    })));

    var rijen = r.rijen.map(function (rij) {
      return el('tr', {}, [el('th', { scope: 'row', class: 'tijdlijn__wie', tekst: rij.label })].concat(r.vakken.map(function (vak) {
        var hier = rij.items.filter(function (i) { return inVak(i, vak); });
        return el('td', { class: 'tijdlijn__vak' }, hier.length ? el('ul', { class: 'tijdlijn__lijst' }, hier.map(function (i) {
          var tekst = ruimteNaam(zaak, i.waar, opties.bouwstenen) + (i.met ? ' · met ' + (opties.naam ? opties.naam(i.met) : i.met) : '');
          return el('li', {
            class: 'tijdlijn__item tijdlijn__item--' + i.bron + (i.ontmaskerd ? ' tijdlijn__item--ontmaskerd' : ''),
            title: i.label + ' (' + klok(i.van) + (i.van !== i.tot ? '–' + klok(i.tot) : '') + ')'
          }, [
            el('span', { class: 'tijdlijn__bron', tekst: i.bron === 'bewijs' ? i.label : 'Zegt' }),
            el('span', { class: 'tijdlijn__waar', tekst: tekst })
          ]);
        })) : null);
      })));
    });

    return [el('section', { class: 'papier tijdlijn' }, [
      el('p', { class: 'papier__label', tekst: 'Tijdlijn' }),
      el('h3', { class: 'papier__titel', tekst: 'Wie was waar?' }),
      uitleg,
      el('p', { class: 'tijdlijn__legenda getypt' }, [
        el('span', { class: 'tijdlijn__item tijdlijn__item--verklaring' }, [el('span', { class: 'tijdlijn__bron', tekst: 'Zegt' }), el('span', { class: 'tijdlijn__waar', tekst: 'uit een verklaring' })]),
        el('span', { class: 'tijdlijn__item tijdlijn__item--bewijs' }, [el('span', { class: 'tijdlijn__bron', tekst: 'B' }), el('span', { class: 'tijdlijn__waar', tekst: 'uit onderzocht bewijs' })])
      ]),
      el('div', { class: 'tijdlijn__rol', tabindex: '0', role: 'region', 'aria-label': 'Tijdlijn, horizontaal te scrollen' }, [
        el('table', { class: 'tijdlijn__raster' }, [el('thead', {}, kop), el('tbody', {}, rijen)])
      ])
    ])];
  }

  M.tijdlijn = { toon: toon, bouw: bouw, minuten: minuten, klok: klok };
})();
