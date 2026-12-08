/*
 * Motief – app.js
 * Navigatie tussen schermen (via #hash) en het tonen van de voortgang.
 */
(function () {
  'use strict';

  var opslag = window.Motief.opslag;
  var STANDAARD = 'bureau';

  /* ---------- Schermen ---------- */

  function schermen() {
    return Array.prototype.slice.call(document.querySelectorAll('[data-scherm]'));
  }

  // Adressen: #bureau, #dossierkast, #campagne, #dienst, #zaak/<zaak-id>
  function toonScherm(eersteKeer) {
    var adres = (window.location.hash || '').replace(/^#/, '') || STANDAARD;
    var delen = adres.split('/');
    var naam = delen[0];
    var param = delen.slice(1).join('/');
    var lijst = schermen();
    var bestaat = lijst.some(function (s) { return s.getAttribute('data-scherm') === naam; });
    if (!bestaat || (naam === 'zaak' && !param)) naam = STANDAARD;

    lijst.forEach(function (s) {
      s.hidden = s.getAttribute('data-scherm') !== naam;
    });

    if (naam === 'zaak') {
      // De speler zet zelf de titel zodra de zaak geladen is.
      document.title = 'Motief – Zaak';
      window.Motief.speler.open(param);
    } else {
      if (naam === 'campagne') window.Motief.campagne.toon();
      if (naam === 'dienst') window.Motief.dienst.toon();
      var kop = document.querySelector('[data-scherm="' + naam + '"] h2');
      document.title = 'Motief – ' + (kop ? kop.textContent : 'Het Bureau');
    }

    if (!eersteKeer) {
      window.scrollTo(0, 0);
      var inhoud = document.getElementById('inhoud');
      if (inhoud) inhoud.focus({ preventScroll: true });
    }
  }

  /* ---------- Voortgang tonen ---------- */

  function datumTekst(iso) {
    if (!iso) return '–';
    var d = new Date(iso);
    if (isNaN(d)) return '–';
    return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) +
      ', ' + d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  }

  function vul(veld, waarde) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-veld="' + veld + '"]'), function (el) {
      el.textContent = waarde;
    });
  }

  function toonVoortgang(save) {
    var t = opslag.telling(save);
    vul('rang', opslag.rangNaam(save.rang));
    vul('punten', String(save.punten));
    vul('opgelost', String(t.opgelost));
    vul('gefaald', String(t.gefaald));
    vul('aangemaakt', datumTekst(save.aangemaakt));
    vul('bijgewerkt', datumTekst(save.bijgewerkt));

    var leeg = document.querySelector('.leeg-melding');
    if (leeg) leeg.hidden = t.opgelost + t.gefaald > 0;
  }

  function toonDienstregel() {
    var el = document.getElementById('dienstregel');
    if (!el) return;
    var dag = new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
    el.textContent = 'Het Bureau · dienst van ' + dag;
  }

  /* ---------- Save: export en import ---------- */

  function zetMelding(tekst, fout) {
    var el = document.getElementById('save-melding');
    if (!el) return;
    el.textContent = tekst;
    el.classList.toggle('melding--fout', !!fout);
  }

  function koppelSave() {
    var knopExport = document.getElementById('knop-export');
    var knopImport = document.getElementById('knop-import');
    var invoer = document.getElementById('bestand-import');
    if (!knopExport || !knopImport || !invoer) return;

    knopExport.addEventListener('click', function () {
      try {
        var naam = opslag.exporteer();
        zetMelding('Save geëxporteerd als ' + naam + '.');
      } catch (e) {
        zetMelding('Exporteren is mislukt.', true);
      }
    });

    knopImport.addEventListener('click', function () {
      invoer.value = '';
      invoer.click();
    });

    invoer.addEventListener('change', function () {
      var bestand = invoer.files && invoer.files[0];
      if (!bestand) return;
      var ok = window.confirm('Importeren vervangt je huidige voortgang in deze browser. Doorgaan?');
      if (!ok) {
        zetMelding('Importeren geannuleerd.');
        return;
      }
      opslag.importeer(bestand).then(function (uitkomst) {
        zetMelding(uitkomst.blijvend
          ? 'Save geïmporteerd.'
          : 'Save geïmporteerd, maar deze browser kan niets blijvend bewaren. Exporteer voor je de pagina sluit.');
      }, function (e) {
        zetMelding('Importeren mislukt: ' + e.message, true);
      });
    });

    if (!opslag.blijvend) {
      zetMelding('Let op: deze browser bewaart niets blijvend. Exporteer je save voor je de pagina sluit.', true);
    }
  }

  /* ---------- Start ---------- */

  window.addEventListener('hashchange', function () { toonScherm(false); });
  window.addEventListener('motief:opslag', function (e) { toonVoortgang(e.detail); });

  toonDienstregel();
  toonScherm(true);
  toonVoortgang(opslag.laad());
  koppelSave();
})();
