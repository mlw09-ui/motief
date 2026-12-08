/*
 * Motief – dom.js
 * Klein hulpje om elementen te bouwen. Tekst gaat altijd via textContent,
 * zodat inhoud uit zaken nooit als HTML wordt gelezen.
 */
(function () {
  'use strict';

  // el('p', { class: 'x', onclick: fn }, ['tekst', ander element])
  function el(tag, eigenschappen, kinderen) {
    var e = document.createElement(tag);
    var eig = eigenschappen || {};
    Object.keys(eig).forEach(function (sleutel) {
      var waarde = eig[sleutel];
      if (waarde === undefined || waarde === null || waarde === false) return;
      if (sleutel.indexOf('on') === 0 && typeof waarde === 'function') {
        e.addEventListener(sleutel.slice(2), waarde);
      } else if (sleutel === 'class') {
        e.className = waarde;
      } else if (sleutel === 'tekst') {
        e.textContent = waarde;
      } else if (waarde === true) {
        e.setAttribute(sleutel, '');
      } else {
        e.setAttribute(sleutel, String(waarde));
      }
    });
    voegToe(e, kinderen);
    return e;
  }

  function voegToe(ouder, kinderen) {
    if (kinderen === undefined || kinderen === null || kinderen === false) return;
    if (!Array.isArray(kinderen)) kinderen = [kinderen];
    kinderen.forEach(function (k) {
      if (k === undefined || k === null || k === false) return;
      if (Array.isArray(k)) voegToe(ouder, k);
      else if (typeof k === 'string' || typeof k === 'number') ouder.appendChild(document.createTextNode(String(k)));
      else ouder.appendChild(k);
    });
  }

  function leeg(e) {
    while (e.firstChild) e.removeChild(e.firstChild);
  }

  // Initialen voor een polaroid: eerste letter van het eerste en laatste woord.
  function initialen(naam) {
    var woorden = String(naam).split(/\s+/).filter(Boolean);
    if (!woorden.length) return '?';
    var eerste = woorden[0].charAt(0);
    var laatste = woorden.length > 1 ? woorden[woorden.length - 1].charAt(0) : '';
    return (eerste + laatste).toUpperCase();
  }

  // Polaroid van een verdachte: silhouet met initialen, naam en rol eronder.
  function polaroid(verdachte, extra) {
    return el('figure', { class: 'polaroid' + (extra ? ' ' + extra : '') }, [
      el('div', { class: 'polaroid__foto', 'aria-hidden': 'true' }, [
        el('span', { class: 'polaroid__silhouet' }),
        el('span', { class: 'polaroid__initialen', tekst: initialen(verdachte.naam) })
      ]),
      el('figcaption', {}, [
        el('span', { class: 'polaroid__naam', tekst: verdachte.naam }),
        el('span', { class: 'polaroid__rol', tekst: verdachte.rol })
      ])
    ]);
  }

  window.Motief = window.Motief || {};
  window.Motief.dom = { el: el, leeg: leeg, voegToe: voegToe, initialen: initialen, polaroid: polaroid };
})();
