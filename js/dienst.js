/*
 * Motief – dienst.js
 * De deur "Dienst draaien": eindeloze gegenereerde zaken.
 * Een zaak heet dienst-<seed>; dezelfde seed geeft altijd dezelfde zaak,
 * dus de save hoeft alleen de seed te bewaren. Komt een seed niet door de
 * checker, dan probeert "Nieuwe zaak" de volgende.
 */
(function () {
  'use strict';

  var M = window.Motief;
  var dom = M.dom;
  var el = dom.el;
  var MAX_SEED = 999999;

  var bouwBelofte = null;
  var schemaBelofte = null;

  function haalJson(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Status ' + r.status);
      return r.json();
    });
  }

  function bouwstenen() {
    if (!bouwBelofte) {
      bouwBelofte = Promise.all([
        haalJson('data/bouwstenen/plekken.json'),
        haalJson('data/bouwstenen/motieven.json')
      ]).then(function (r) {
        return { plekken: r[0], motieven: r[1] };
      }, function (e) {
        bouwBelofte = null;
        throw e;
      });
    }
    return bouwBelofte;
  }

  function schema() {
    if (!schemaBelofte) {
      schemaBelofte = haalJson('data/zaken/schema.json').catch(function (e) {
        schemaBelofte = null;
        throw e;
      });
    }
    return schemaBelofte;
  }

  // Maakt de zaak bij een seed (zonder checker; dat doet de speler).
  function maak(seed) {
    return bouwstenen().then(function (b) { return M.generator.genereer(seed, b); });
  }

  // Zoekt vanaf een willekeurige seed de eerste zaak die door de checker komt.
  function nieuweSeed() {
    var start = 1 + Math.floor(Math.random() * (MAX_SEED - 100));
    return Promise.all([bouwstenen(), schema()]).then(function (r) {
      var uit = M.generator.genereerGeldig(start, r[0], M.checker, { schema: r[1], bouwstenen: r[0] });
      return uit.seed;
    });
  }

  /* ---------- Het scherm ---------- */

  function melding(tekst, fout) {
    var m = document.getElementById('dienst-melding');
    if (!m) return;
    m.textContent = tekst;
    m.classList.toggle('melding--fout', !!fout);
  }

  function datumTekst(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
  }

  function eerdere() {
    var save = M.opslag.laad();
    var lijst = [];
    Object.keys(save.zaken).forEach(function (id) {
      if (/^dienst-[0-9]+$/.test(id)) {
        var z = save.zaken[id];
        lijst.push({ id: id, status: z.status === 'opgelost' ? 'opgelost' : 'niet-opgelost', punten: z.punten, datum: z.datum });
      }
    });
    Object.keys(save.lopend).forEach(function (id) {
      if (/^dienst-[0-9]+$/.test(id) && !save.zaken[id]) {
        var l = save.lopend[id];
        lijst.push({ id: id, status: 'bezig', datum: l.bijgewerkt || null });
      }
    });
    lijst.sort(function (a, b) { return String(b.datum || '').localeCompare(String(a.datum || '')); });
    return lijst;
  }

  function kaart(z) {
    var seed = z.id.replace('dienst-', '');
    var onder = {
      'opgelost': el('span', { class: 'stempel', tekst: 'Opgelost' }),
      'niet-opgelost': el('span', { class: 'stempel stempel--mislukt', tekst: 'Niet opgelost' }),
      'bezig': el('span', { class: 'deur__actie', tekst: 'Verder met de zaak →' })
    };
    var regel = z.status === 'bezig'
      ? 'Nog bezig'
      : (z.punten || 0) + ' punten' + (z.datum ? ' · ' + datumTekst(z.datum) : '');
    return el('li', {}, [
      el('a', { class: 'deur deur--open', href: '#zaak/' + z.id }, [
        el('span', { class: 'deur__tab', tekst: '#' + seed }),
        el('h3', { class: 'deur__titel', tekst: 'Dienstzaak #' + seed }),
        el('p', { class: 'deur__tekst getypt', tekst: regel }),
        onder[z.status]
      ])
    ]);
  }

  function toonLijst() {
    var w = document.getElementById('dienst-lijst');
    if (!w) return;
    dom.leeg(w);
    var lijst = eerdere();
    if (!lijst.length) {
      w.appendChild(el('p', { class: 'getypt gedempt', tekst: 'Je hebt nog geen dienstzaken gedraaid.' }));
      return;
    }
    w.appendChild(el('ol', { class: 'deuren' }, lijst.map(kaart)));
  }

  function koppel() {
    var knop = document.getElementById('knop-nieuwe-zaak');
    var form = document.getElementById('dienst-nummer');
    if (!knop || knop.dataset.gekoppeld) return;
    knop.dataset.gekoppeld = 'ja';

    knop.addEventListener('click', function () {
      knop.disabled = true;
      melding('Er komt een nieuwe melding binnen…');
      nieuweSeed().then(function (seed) {
        knop.disabled = false;
        melding('');
        window.location.hash = '#zaak/dienst-' + seed;
      }, function () {
        knop.disabled = false;
        melding('Er kon geen nieuwe zaak worden gemaakt. Open Motief via GitHub Pages of een lokale webserver.', true);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var waarde = String(form.elements.seed.value || '').replace(/[^0-9]/g, '');
      var seed = Number(waarde);
      if (!waarde || seed < 1 || seed > MAX_SEED) {
        melding('Vul een zaaknummer in van 1 tot en met ' + MAX_SEED + '.', true);
        return;
      }
      melding('');
      window.location.hash = '#zaak/dienst-' + seed;
    });
  }

  function toon() {
    koppel();
    melding('');
    toonLijst();
  }

  M.dienst = { toon: toon, maak: maak, bouwstenen: bouwstenen, nieuweSeed: nieuweSeed, MAX_SEED: MAX_SEED };
})();
