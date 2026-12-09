/*
 * Motief – confronteren.js
 * Een bewijsstuk tegen een bewering houden. Is er een echte tegenstrijdigheid,
 * dan reageert de verdachte op dat bewijs.
 */
(function () {
  'use strict';

  var checker = window.Motief.checker;

  /*
   * Botst dit bewijs met deze bewering? Dat hoeft niet in één keer: een spoor (zoals een
   * pasnummer) zegt pas iets als je ook weet van wie het is. Telt alleen als het bewijs,
   * samen met ander bewijs dat je al hebt onderzocht, de bewering echt weerlegt.
   */
  function isTegenstrijdig(zaak, bewering, bewijs, geopend) {
    return checker.tegenstrijdig(zaak, bewering, bewijs.id, geopend || []);
  }

  /*
   * Algemene reacties, gekozen op persoonlijkheid (scores, geen labels).
   * Let op: hoe iemand reageert, zegt niets over schuld. Alleen inhoud telt.
   */
  function algemeen(verdachte, tegenstrijdig) {
    var b = verdachte.bigFive;
    var d = verdachte.darkTriad;
    if (tegenstrijdig) {
      if (b.N >= 65) return 'Ik... dat weet ik niet meer precies. Misschien heb ik me in de tijd vergist.';
      if (d.machiavellisme >= 65) return 'Interessant. Daar heb ik verder niets over te zeggen.';
      if (b.A <= 30) return 'Ik hoef me niet tegenover u te verantwoorden.';
      if (d.narcisme >= 65) return 'U denkt toch niet echt dat ik zo dom zou zijn?';
      return 'Daar moet ik even over nadenken.';
    }
    if (b.A <= 30) return 'En? Dat bewijst helemaal niets.';
    if (b.N >= 65) return 'Waarom laat u me dit zien? Ik heb niets gedaan!';
    if (b.E >= 65) return 'Dat klopt toch gewoon met wat ik zei? Ik heb niets te verbergen.';
    if (d.machiavellisme >= 65) return 'Ik zie niet wat dit met mijn verhaal te maken heeft. Maar ga gerust verder.';
    return 'Ik zie niet wat dat met mijn verhaal te maken heeft.';
  }

  /*
   * Houd bewijs tegen een bewering.
   * Geeft { tegenstrijdig, reactie, doorvraag } terug; doorvraag is de index
   * van de doorvraag die bij deze ontmaskering of dit bewijs hoort (of -1).
   */
  function confronteer(zaak, verdachteId, bewering, bewijs, geopend) {
    var verdachte = zaak.verdachten.filter(function (v) { return v.id === verdachteId; })[0];
    var verklaring = zaak.verklaringen.filter(function (v) { return v.verdachte === verdachteId; })[0];
    var tegenstrijdig = isTegenstrijdig(zaak, bewering, bewijs, geopend);
    var index = -1;
    if (tegenstrijdig && verklaring) {
      verklaring.doorvragen.forEach(function (d, i) {
        if (index === -1 && d.nodig === bewering.id) index = i;
      });
      verklaring.doorvragen.forEach(function (d, i) {
        if (index === -1 && d.nodig === bewijs.id) index = i;
      });
    }
    return {
      tegenstrijdig: tegenstrijdig,
      reactie: index !== -1 ? verklaring.doorvragen[index].antwoord : algemeen(verdachte, tegenstrijdig),
      doorvraag: index
    };
  }

  window.Motief.confronteren = {
    isTegenstrijdig: isTegenstrijdig,
    confronteer: confronteer
  };
})();
