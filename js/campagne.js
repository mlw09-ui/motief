/*
 * Motief – campagne.js
 * De lijst met verhaalzaken achter de deur "De Campagne".
 * De volgorde staat in data/campagne.json; de zaken zelf in data/zaken/.
 */
(function () {
  'use strict';

  var M = window.Motief;
  var dom = M.dom;
  var el = dom.el;

  function haalJson(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Status ' + r.status);
      return r.json();
    });
  }

  function lijst() {
    return document.getElementById('campagne-lijst');
  }

  function status(id) {
    var save = M.opslag.laad();
    var klaar = save.zaken[id];
    if (klaar) return klaar.status === 'opgelost' ? 'opgelost' : 'niet-opgelost';
    var l = save.lopend[id];
    if (l && (l.geopend.length || l.gevraagd.length || l.markeringen.length || l.notities)) return 'bezig';
    return 'nieuw';
  }

  function kaart(info, nummer) {
    var s = status(info.id);
    var stempels = {
      'opgelost': el('span', { class: 'stempel', tekst: 'Opgelost' }),
      'niet-opgelost': el('span', { class: 'stempel stempel--mislukt', tekst: 'Niet opgelost' }),
      'bezig': el('span', { class: 'deur__actie', tekst: 'Verder met de zaak →' }),
      'nieuw': el('span', { class: 'deur__actie', tekst: 'Open het dossier →' })
    };
    return el('li', {}, [
      el('a', { class: 'deur deur--open', href: '#zaak/' + info.id }, [
        el('span', { class: 'deur__tab', tekst: 'Zaak ' + nummer }),
        el('h3', { class: 'deur__titel', tekst: info.titel }),
        el('p', { class: 'deur__tekst getypt', tekst: info.misdaad + ' · Level ' + M.opslag.rangNaam(info.level) }),
        stempels[s]
      ])
    ]);
  }

  var MISDADEN = { moord: 'Moord', diefstal: 'Diefstal', fraude: 'Fraude', vermissing: 'Vermissing', chantage: 'Chantage' };

  function toon() {
    var w = lijst();
    if (!w) return;
    dom.leeg(w);
    w.appendChild(el('p', { class: 'getypt gedempt', tekst: 'De dossiers worden opgehaald…' }));

    haalJson('data/campagne.json').then(function (m) {
      return Promise.all(m.zaken.map(function (id) {
        return haalJson('data/zaken/' + id + '.json').then(function (z) {
          return { id: id, titel: z.titel, misdaad: MISDADEN[z.misdaad] || z.misdaad, level: z.level };
        });
      }));
    }).then(function (zaken) {
      dom.leeg(w);
      w.appendChild(el('ol', { class: 'deuren' }, zaken.map(function (z, i) { return kaart(z, i + 1); })));
    }, function () {
      dom.leeg(w);
      w.appendChild(el('p', {
        class: 'getypt melding--fout',
        role: 'alert',
        tekst: 'De Campagne kon niet worden geladen. Open Motief via GitHub Pages of een lokale webserver.'
      }));
    });
  }

  M.campagne = { toon: toon };
})();
