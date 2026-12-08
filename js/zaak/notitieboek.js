/*
 * Motief – notitieboek.js
 * Gemarkeerde zinnen en eigen notities per zaak, bewaard via Motief.opslag.
 *
 * Een markering is een id die naar een zin in de zaak wijst:
 *   bewering:<bewering-id>         een bewering uit een verklaring
 *   antwoord:<verdachte>:<index>   het antwoord op een doorvraag
 *   bewijs:<bewijs-id>             de tekst van een bewijsstuk
 */
(function () {
  'use strict';

  var opslag = window.Motief.opslag;
  var dom = window.Motief.dom;
  var el = dom.el;

  function isGemarkeerd(zaakId, markering) {
    return opslag.lopendeZaak(zaakId).markeringen.indexOf(markering) !== -1;
  }

  function wissel(zaakId, markering) {
    return opslag.wijzigLopend(zaakId, function (l) {
      var i = l.markeringen.indexOf(markering);
      if (i === -1) l.markeringen.push(markering);
      else l.markeringen.splice(i, 1);
    });
  }

  function verdachte(zaak, id) {
    return zaak.verdachten.filter(function (v) { return v.id === id; })[0];
  }

  // Zoekt de tekst en de bron bij een markering. Geeft null als die niet (meer) bestaat.
  function zoek(zaak, markering) {
    var delen = markering.split(':');
    if (delen[0] === 'bewering') {
      var gevonden = null;
      zaak.verklaringen.forEach(function (v) {
        v.beweringen.forEach(function (b) {
          if (b.id === delen[1]) gevonden = { bron: verdachte(zaak, v.verdachte).naam, soort: 'Verklaring', tekst: b.tekst };
        });
      });
      return gevonden;
    }
    if (delen[0] === 'antwoord') {
      var verklaring = zaak.verklaringen.filter(function (v) { return v.verdachte === delen[1]; })[0];
      var d = verklaring && verklaring.doorvragen[Number(delen[2])];
      return d ? { bron: verdachte(zaak, delen[1]).naam, soort: 'Doorvraag', tekst: d.antwoord } : null;
    }
    if (delen[0] === 'bewijs') {
      var bw = zaak.bewijs.filter(function (b) { return b.id === delen[1]; })[0];
      return bw ? { bron: 'Bewijs', soort: bw.soort, tekst: bw.tekst } : null;
    }
    return null;
  }

  // Knop om een zin te markeren of de markering weg te halen.
  function markeerKnop(zaakId, markering, naWissel) {
    var aan = isGemarkeerd(zaakId, markering);
    return el('button', {
      type: 'button',
      class: 'markeer' + (aan ? ' markeer--aan' : ''),
      'aria-pressed': aan ? 'true' : 'false',
      title: aan ? 'Markering weghalen' : 'Markeren in je notitieboek',
      onclick: function () { wissel(zaakId, markering); if (naWissel) naWissel(); }
    }, aan ? 'Gemarkeerd' : 'Markeer');
  }

  var wachtrij = null;

  // Het tabblad Notitieboek.
  function toon(zaak, naWissel) {
    var lopend = opslag.lopendeZaak(zaak.id);
    var items = lopend.markeringen
      .map(function (m) { return { id: m, info: zoek(zaak, m) }; })
      .filter(function (x) { return x.info; });

    var lijst = items.length
      ? el('ol', { class: 'notities' }, items.map(function (x) {
          return el('li', { class: 'notities__item' }, [
            el('span', { class: 'notities__bron', tekst: x.info.bron + ' · ' + x.info.soort }),
            el('p', { class: 'getypt', tekst: x.info.tekst }),
            el('button', {
              type: 'button',
              class: 'tekstknop',
              onclick: function () { wissel(zaak.id, x.id); if (naWissel) naWissel(); }
            }, 'Weghalen')
          ]);
        }))
      : el('p', { class: 'getypt gedempt', tekst: 'Nog niets gemarkeerd. Klik bij een verklaring, antwoord of bewijsstuk op "Markeer".' });

    var status = el('span', { class: 'notitie-status gedempt', role: 'status', 'aria-live': 'polite' });
    var veld = el('textarea', {
      class: 'notitieveld getypt',
      id: 'notitieveld',
      rows: '12',
      spellcheck: 'true',
      placeholder: 'Wat valt je op? Wie zegt wat, en wanneer?'
    });
    veld.value = lopend.notities;
    veld.addEventListener('input', function () {
      status.textContent = '';
      clearTimeout(wachtrij);
      wachtrij = setTimeout(function () {
        opslag.wijzigLopend(zaak.id, function (l) { l.notities = veld.value; });
        status.textContent = 'Bewaard';
      }, 400);
    });

    return el('div', { class: 'kolommen' }, [
      el('section', { class: 'papier' }, [
        el('p', { class: 'papier__label', tekst: 'Notitieboek' }),
        el('h3', { class: 'papier__titel', tekst: 'Gemarkeerde zinnen' }),
        lijst
      ]),
      el('section', { class: 'papier papier--gelinieerd' }, [
        el('p', { class: 'papier__label', tekst: 'Notitieboek' }),
        el('h3', { class: 'papier__titel' }, [el('label', { for: 'notitieveld', tekst: 'Eigen notities' })]),
        veld,
        status
      ])
    ]);
  }

  window.Motief.notitieboek = {
    isGemarkeerd: isGemarkeerd,
    wissel: wissel,
    zoek: zoek,
    markeerKnop: markeerKnop,
    toon: toon
  };
})();
