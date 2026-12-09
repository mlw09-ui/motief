/*
 * Motief – dossierkast.js
 * De Dossierkast: rangladder, statistieken en het archief van afgesloten zaken.
 * Leest de save alleen via wat app.js doorgeeft (uit Motief.opslag).
 */
(function () {
  'use strict';

  var M = window.Motief;
  var opslag = M.opslag;
  var el = M.dom.el;

  var MISDADEN = { moord: 'Moord', diefstal: 'Diefstal', fraude: 'Fraude', vermissing: 'Vermissing', chantage: 'Chantage' };

  function vul(veld, waarde) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-veld="' + veld + '"]'), function (e) {
      e.textContent = waarde;
    });
  }

  function leeg(e) {
    while (e.firstChild) e.removeChild(e.firstChild);
  }

  function procent(deel, totaal) {
    return totaal ? Math.round((deel / totaal) * 100) + '%' : '–';
  }

  function datumKort(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function toonLadder(save) {
    var ladder = document.getElementById('rangladder');
    if (!ladder) return;
    leeg(ladder);
    var nu = opslag.RANGEN.indexOf(save.rang);
    opslag.RANGEN.forEach(function (r, i) {
      ladder.appendChild(el('li', {
        class: 'rangladder__rang' + (i < nu ? ' rangladder__rang--gehaald' : '') + (i === nu ? ' rangladder__rang--nu' : ''),
        'aria-current': i === nu ? 'step' : null
      }, [
        el('span', { class: 'rangladder__naam', tekst: opslag.rangNaam(r) }),
        el('span', { class: 'rangladder__punten getypt', tekst: opslag.DREMPELS[r] + ' p' })
      ]));
    });
  }

  function regel(label, waarde) {
    return el('div', {}, [el('dt', { tekst: label }), el('dd', { tekst: waarde })]);
  }

  function toonDetails(st) {
    var plek = document.getElementById('statistiek-details');
    if (!plek) return;
    leeg(plek);
    if (!st.totaal) return;

    var o = st.onderdelen;
    plek.appendChild(el('p', { class: 'papier__label', tekst: 'Per onderdeel van de beschuldiging' }));
    plek.appendChild(el('dl', { class: 'gegevens getypt' }, o.bekend ? [
      regel('Juiste dader', procent(o.wie, o.bekend)),
      regel('Juist motief', procent(o.motief, o.bekend)),
      regel('Sleutelbewijs', procent(o.bewijs, o.bekend))
    ] : [regel('Nog niet bekend', '–')]));

    plek.appendChild(el('p', { class: 'papier__label', tekst: 'Per soort zaak' }));
    plek.appendChild(el('dl', { class: 'gegevens getypt' }, [
      regel('Campagne', st.perSoort.verhaal.opgelost + ' van ' + st.perSoort.verhaal.totaal),
      regel('Dienst', st.perSoort.gegenereerd.opgelost + ' van ' + st.perSoort.gegenereerd.totaal)
    ]));

    var misdaden = Object.keys(st.perMisdaad).filter(function (m) { return st.perMisdaad[m].totaal; });
    if (misdaden.length) {
      plek.appendChild(el('p', { class: 'papier__label', tekst: 'Per misdaad' }));
      plek.appendChild(el('dl', { class: 'gegevens getypt' }, misdaden.map(function (m) {
        return regel(MISDADEN[m], st.perMisdaad[m].opgelost + ' van ' + st.perMisdaad[m].totaal);
      })));
    }
  }

  function toonArchief(save) {
    var lijst = document.getElementById('archief');
    if (!lijst) return;
    leeg(lijst);
    var ids = Object.keys(save.zaken).sort(function (a, b) {
      return String(save.zaken[b].datum || '').localeCompare(String(save.zaken[a].datum || ''));
    });
    ids.forEach(function (id) {
      var z = save.zaken[id];
      var goed = z.status === 'opgelost';
      var meta = [
        z.soort === 'gegenereerd' ? 'Dienst' : 'Campagne',
        z.misdaad ? MISDADEN[z.misdaad] : null,
        z.level ? opslag.rangNaam(z.level) : null,
        datumKort(z.datum),
        (z.punten > 0 ? '+' : '') + z.punten + ' punten'
      ].filter(Boolean).join(' · ');
      lijst.appendChild(el('li', { class: 'archief__zaak' }, [
        el('a', { class: 'archief__link', href: '#zaak/' + id }, [
          el('span', { class: 'archief__titel', tekst: z.titel || id }),
          el('span', { class: 'archief__meta getypt', tekst: meta })
        ]),
        el('span', { class: 'stempel stempel--klein' + (goed ? '' : ' stempel--mislukt'), tekst: goed ? 'Opgelost' : 'Niet opgelost' })
      ]));
    });
  }

  function toon(save) {
    var st = opslag.statistiek(save);
    var volgende = opslag.volgendeRang(save);
    vul('rang', opslag.rangNaam(save.rang));
    vul('punten', String(save.punten));
    vul('volgende', volgende ? opslag.rangNaam(volgende.rang) + ', nog ' + volgende.nodig + ' punten' : 'Hoogste rang gehaald');
    vul('opgelost', String(st.opgelost));
    vul('gefaald', String(st.gefaald));
    vul('percentage', procent(st.opgelost, st.totaal));
    vul('reeks', String(st.reeks));
    vul('besteReeks', String(st.besteReeks));
    toonLadder(save);
    toonDetails(st);
    toonArchief(save);
    var leegMelding = document.querySelector('.kast__archief .leeg-melding');
    if (leegMelding) leegMelding.hidden = st.totaal > 0;
  }

  M.dossierkast = { toon: toon };
})();
