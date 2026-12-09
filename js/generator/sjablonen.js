/*
 * Motief – sjablonen.js
 * Nederlandse zinnen voor de generator.
 *
 * Zinnen komen uit families (minstens 8 sjablonen per soort bewering). De
 * generator trekt er één uit met de seed, zodat dezelfde seed altijd dezelfde
 * zinnen geeft. Leugens en ware beweringen komen uit dezelfde families: aan de
 * vorm van een zin zie je dus niet wie liegt.
 *
 * Persoonlijkheid kleurt de zinnen: een nerveus iemand hakkelt, een prater
 * dwaalt af, een opschepper maakt zichzelf groot. Dat zegt niets over schuld.
 *
 * Regels: elke zin begint met een hoofdletter en eindigt met een leesteken;
 * de/het en hij/zij komen uit de bouwstenen; geen lege plekken.
 */
(function (wortel, maak) {
  'use strict';
  var s = maak();
  if (typeof module === 'object' && module.exports) module.exports = s;
  else { wortel.Motief = wortel.Motief || {}; wortel.Motief.sjablonen = s; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Kleine hulpjes ---------- */

  function hoofdletter(t) {
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  // 1290 → "21.30" (minuten binnen de zaakdag; boven 1440 is na middernacht)
  function klok(m) {
    var u = Math.floor(m / 60) % 24;
    var mm = m % 60;
    return (u < 10 ? '0' : '') + u + '.' + (mm < 10 ? '0' : '') + mm;
  }

  function uur(m) {
    return klok(m) + ' uur';
  }

  function hij(v) { return v.geslacht === 'v' ? 'zij' : 'hij'; }
  function zijn(v) { return v.geslacht === 'v' ? 'haar' : 'zijn'; }
  function hem(v) { return v.geslacht === 'v' ? 'haar' : 'hem'; }

  // Vult {sleutels}. Gooit een fout als er iets leeg blijft.
  function vul(tekst, waarden) {
    return tekst.replace(/\{(\w+)\}/g, function (_, sleutel) {
      if (waarden[sleutel] === undefined || waarden[sleutel] === null) throw new Error('Sjabloon mist waarde: ' + sleutel);
      return waarden[sleutel];
    });
  }

  // "A, B en C"
  function opsomming(delen) {
    if (delen.length === 1) return delen[0];
    return delen.slice(0, -1).join(', ') + ' en ' + delen[delen.length - 1];
  }

  /*
   * Een context bij het genereren: { rng, teller }. `teller` (optioneel) houdt per
   * familie bij hoe vaak elk sjabloon is gebruikt, voor de variatietest.
   */
  function trek(ctx, familie, lijst) {
    var i = Math.floor(ctx.rng() * lijst.length);
    if (ctx.teller) {
      if (!ctx.teller[familie]) ctx.teller[familie] = lijst.map(function () { return 0; });
      ctx.teller[familie][i]++;
    }
    return lijst[i];
  }

  function zin(ctx, familie, waarden) {
    var lijst = ZINNEN[familie];
    if (!lijst) throw new Error('Onbekende zinsfamilie: ' + familie);
    return vul(trek(ctx, familie, lijst), waarden);
  }

  /* =====================================================================
   * Beweringen (minstens 8 sjablonen per soort)
   * {van} {tot} {tijd}: klokken; {ruimte}: "in de keuken"; {ruimteDe}: "de keuken";
   * {Ruimte}: "In de keuken"; {wie}/{Wie}: een andere naam; {s}/{S}: het slachtoffer;
   * {voorwerp}: "een sleutel van de kluiskamer", {voorwerpKort}: "sleutel van de kluiskamer",
   * {voorwerpDe}: "de sleutel van de kluiskamer".
   * ===================================================================== */

  var ZINNEN = {
    plek: [
      'Van {van} tot {tot} was ik {ruimte}.',
      'Tussen {van} en {tot} zat ik {ruimte}.',
      'Om {van} ging ik naar {ruimteDe}, en daar bleef ik tot {tot}.',
      '{Ruimte} ben ik geweest van {van} tot {tot}.',
      'Vanaf {van} was ik {ruimte}, tot {tot}.',
      'Ik was {ruimte}, van {van} tot {tot}.',
      'Het stuk tussen {van} en {tot} heb ik {ruimte} doorgebracht.',
      'Van {van} tot {tot} hield ik me {ruimte} op.',
      'Rond {van} kwam ik {ruimte}, en tot {tot} ben ik daar gebleven.'
    ],
    wanneer: [
      'Ik ben pas om {tot} weggegaan uit {ruimteDe}. Ik zat er al sinds {van}.',
      'Ik zat {ruimte} vanaf {van}, en ik ben daar pas om {tot} vertrokken.',
      'Om {tot} keek ik op de klok en ging ik weg uit {ruimteDe}. Ik was er sinds {van}.',
      'Tot {tot}, niet eerder, zat ik {ruimte}. Daar was ik om {van} naartoe gegaan.',
      'Ik weet nog dat ik pas om {tot} vertrok uit {ruimteDe}; ik was er om {van} binnengekomen.',
      'Vanaf {van} tot {tot} was ik {ruimte}. Pas daarna ben ik weggegaan.',
      'Ik kwam om {van} {ruimte} aan en vertrok daar pas om {tot}.',
      'Pas om {tot} ging ik weg uit {ruimteDe}. Ik had daar vanaf {van} gezeten.'
    ],
    met: [
      'Van {van} tot {tot} zat ik met {wie} {ruimte}.',
      'Tussen {van} en {tot} was ik samen met {wie} {ruimte}.',
      '{Wie} en ik zaten van {van} tot {tot} {ruimte}.',
      'Ik was van {van} tot {tot} {ruimte}, samen met {wie}.',
      'Vanaf {van} zat ik met {wie} {ruimte}, tot {tot}.',
      'Om {van} ging ik met {wie} naar {ruimteDe}; we bleven daar tot {tot}.',
      'Van {van} tot {tot} heb ik met {wie} {ruimte} gezeten.',
      '{Wie} kan het bevestigen: van {van} tot {tot} waren we samen {ruimte}.'
    ],
    zag: [
      'Rond {tijd} zag ik {wie} {ruimte}.',
      'Om {tijd} liep ik langs {ruimteDe} en zag ik {wie} daar.',
      'Ik heb {wie} om {tijd} nog {ruimte} gezien.',
      '{Wie} was om {tijd} {ruimte}; dat heb ik zelf gezien.',
      'Toen ik om {tijd} even opkeek, zag ik {wie} {ruimte}.',
      'Rond {tijd} kwam ik {wie} tegen {ruimte}.',
      'Ik zag {wie} om {tijd} {ruimte} lopen.',
      'Om {tijd} was {wie} {ruimte}, dat weet ik zeker.'
    ],
    kentJa: [
      'Ik heb {s} de afgelopen jaren vaak privé gesproken.',
      '{S} en ik hebben veel contact gehad, ook buiten dit gebouw.',
      'Ik ben bij {s} thuis geweest, meer dan eens.',
      'Ik heb met {s} heel wat avonden doorgebracht, gewoon als vrienden.',
      'Met {s} heb ik ook privé veel opgetrokken.',
      'Ik heb {s} vaak gebeld, ook ’s avonds en in het weekend.',
      'Ik heb {s} de laatste tijd vaker gesproken dan wie dan ook hier.',
      'We hebben samen gegeten, {s} en ik, meer dan eens.'
    ],
    kentNee: [
      'Ik heb {s} nooit buiten het werk gesproken.',
      'Privé heb ik niets met {s} te maken gehad.',
      'Ik heb {s} alleen zakelijk gesproken, nooit privé.',
      'Ik ben nooit bij {s} thuis geweest.',
      'Buiten dit gebouw heb ik {s} nooit gezien.',
      'Persoonlijk contact met {s}? Nee, dat heb ik nooit gehad.',
      'Ik heb {s} nooit gebeld of een bericht gestuurd.',
      'Mijn contact met {s} bleef altijd beperkt tot het werk.'
    ],
    bezitJa: [
      'Ik heb {voorwerp}; die hoort bij mijn werk.',
      'Ja, ik had vanavond {voorwerp} bij me.',
      'Ik heb altijd {voorwerp} op zak.',
      'Ik draag {voorwerp}; dat weet iedereen hier.',
      'Aan mijn sleutelbos hangt {voorwerp}.',
      'Ik had vanavond {voorwerp} bij me, zoals altijd.',
      'Natuurlijk heb ik {voorwerp}. Anders kan ik mijn werk niet doen.',
      'Ik had {voorwerp} in mijn jaszak, de hele avond.'
    ],
    bezitNee: [
      'Ik heb geen {voorwerpKort}, en die heb ik ook nooit gehad.',
      '{VoorwerpKort}? Die heb ik niet.',
      'Ik had vanavond geen {voorwerpKort} bij me.',
      'Ik heb geen {voorwerpKort}; die krijgt niet iedereen.',
      'Er zit geen {voorwerpKort} aan mijn sleutelbos.',
      'Nee, {voorwerpDe} heb ik vanavond niet in handen gehad.',
      'Ik heb nooit {voorwerp} gekregen.',
      'Ik heb vanavond geen {voorwerpKort} gehad, ook niet even.'
    ],

    /* ---------- Doorvragen ---------- */

    vraagBevestigen: [
      'Was er iemand bij u rond {tijd}?',
      'Kan iemand bevestigen waar u om {tijd} was?',
      'Wie heeft u rond {tijd} gezien?',
      'Wie kan bevestigen waar u om {tijd} was?'
    ],
    antwoordAlleen: [
      'Nee, ik was alleen. Dat is niet verboden.',
      'Niemand. Ik was alleen.',
      'Er was niemand bij me, nee.',
      'Ik was alleen. Dat ben ik ’s avonds wel vaker.'
    ],
    antwoordMet: [
      '{Wie} was bij me. Vraag het {hem} maar.',
      'Ja, {wie}. We zaten samen {ruimte}.',
      'Dat kan {wie} bevestigen, die zat bij me.',
      '{Wie} was er ook, de hele tijd.'
    ],
    antwoordGetuige: [
      '{Getuige} heeft me gezien. Vraag het maar na.',
      '{Getuige}. Die liep toen langs.',
      'Ja: {getuige}. We hebben nog even gepraat.',
      '{Getuige} kan dat bevestigen.'
    ],
    vraagRelatie: [
      'Hoe goed kende u {s}?',
      'Wat was uw band met {s}?',
      'Hoe goed kent u {s} eigenlijk?',
      'Hoe ging u om met {s}?'
    ],
    antwoordRelatieJa: [
      'Goed. We hebben veel samen gedaan, ook buiten dit gebouw.',
      'We stonden dicht bij elkaar. Dichter dan de meeste mensen hier weten.',
      'Ik ken {s} al lang, ook privé.',
      'We spraken elkaar bijna elke week, ook buiten het werk.'
    ],
    antwoordRelatieNee: [
      'Niet goed. Het bleef bij werk.',
      'Zakelijk, verder niet.',
      'Alleen van hier. Privé hadden we niets met elkaar.',
      'Oppervlakkig. Goedendag, goedenavond, meer niet.'
    ],
    vraagReden: {
      diefstal: ['Had u een reden om {buitDe} mee te nemen?', 'Kon u {buitDe} goed gebruiken?'],
      moord: ['Had u een reden om {s} iets aan te doen?', 'Was er iets tussen u en {s} dat u liever kwijt was?'],
      fraude: ['Had u geld nodig?', 'Had u een reden om aan de rekening van {zaak} te komen?'],
      chantage: ['Had u een reden om {s} onder druk te zetten?', 'Had u iets te winnen bij die envelop?'],
      vermissing: ['Had u een reden om {s} uit de weg te willen hebben?', 'Was er iets tussen u en {s} dat u liever kwijt was?']
    },
    vraagGezien: [
      'Is u vanavond iets opgevallen?',
      'Hebt u vanavond iets vreemds gezien?',
      'Viel u vanavond iets op?',
      'Zag u vanavond iets bijzonders?'
    ],
    antwoordNiets: [
      'Niets bijzonders. Een gewone avond, dacht ik.',
      'Nee. Ik lette ook niet echt op.',
      'Niet dat ik weet. Ik was met mijn eigen werk bezig.',
      'Nee, eigenlijk niet.'
    ],
    antwoordZagBij: [
      'Ja. Rond {tijd} zag ik {wie} {ruimte}. Ik dacht er toen niets van.',
      'Ja, eigenlijk wel: om {tijd} liep {wie} {ruimte}.',
      'Ja. Ik zag {wie} om {tijd} {ruimte}. Wat moest {hij} daar?',
      'Ja: {wie} was om {tijd} {ruimte}. Dat viel me op.'
    ],
    vraagSpoor: [
      'Om {tijd} was er iemand {ruimte}. Was u dat?',
      'Er is om {tijd} iemand {ruimte} geweest. Was u dat?',
      'Wie was er om {tijd} {ruimte}? Was u dat?',
      'Om {tijd} heeft iemand {ruimte} rondgelopen. Was u dat?'
    ],
    antwoordSpoorJa: [
      'Ja, dat was ik. Ik moest daar {reden}.',
      'Dat was ik, ja. Ik ging er {reden}.',
      'Ja. Ik was er even om {reden}.',
      'Dat klopt, dat was ik. Ik moest {reden}.'
    ],
    vraagOntmaskerd: [
      'Uw verhaal klopt niet met het bewijs. Waar was u echt rond {tijd}?',
      'Het bewijs zegt iets anders dan u. Waar was u tussen {van} en {tot}?',
      'U hebt gelogen over {tijd}. Waar was u echt?',
      'Dit spoor leidt naar u. Waar was u rond {tijd}?'
    ],
    vraagMotief: [
      'Wat kunt u vertellen over {onderwerp}?',
      'Wat weet u van {onderwerp}?',
      'Hoe zit het met {onderwerp}?',
      'Wilt u {onderwerp} eens uitleggen?'
    ],

    /* ---------- Bewijs ---------- */

    getuigePeriode: [
      '{Getuige} zegt dat {naam} van {van} tot {tot} {ruimte} was.',
      'Volgens {getuige} zat {naam} tussen {van} en {tot} {ruimte}.',
      '{Getuige} heeft {naam} van {van} tot {tot} {ruimte} gezien.',
      'Een verklaring van {getuige}: {naam} was van {van} tot {tot} {ruimte}.'
    ],
    cameraMoment: [
      'Een camera filmt {naam} om {tijd} {ruimte}.',
      'Op de camerabeelden van {tijd} is {naam} {ruimte} te zien.',
      'De camera {ruimte} legt {naam} om {tijd} vast.',
      'Camerabeeld van {tijd}: {naam}, {ruimte}.'
    ],
    getuigeMoment: [
      '{Getuige} zag {naam} om {tijd} {ruimte}.',
      'Volgens {getuige} was {naam} om {tijd} {ruimte}.',
      '{Getuige}: ‘Om {tijd} zag ik {naam} {ruimte}.’',
      '{Getuige} weet zeker dat {naam} om {tijd} {ruimte} was.'
    ]
  };

  /* =====================================================================
   * Persoonlijkheid: elke stijl heeft een eigen stem.
   * `kans`: hoe vaak een zin een voor- of nazetsel krijgt.
   * ===================================================================== */

  var STEM = {
    nerveus: {
      kans: 0.6,
      voor: ['Eh… ', 'Ik… ', 'Wacht, eh… ', 'Sorry. '],
      na: [' Denk ik. Ja.', ' Of was het iets later? Nee. Nee, zo was het.', ' Of… nee, zo was het. Sorry.', ' Dat weet ik bijna zeker. Ja.']
    },
    kortaf: {
      kans: 0.6,
      voor: ['Dat heb ik al gezegd. ', 'Opschrijven dan. ', 'Als het moet. ', 'Kort dan. '],
      na: [' Verder nog iets?', ' Klaar.', ' Meer valt er niet te zeggen.', ' Kunnen we opschieten?']
    },
    berekenend: {
      kans: 0.55,
      voor: ['Laat ik het rustig op een rij zetten. ', 'Voor de volledigheid. ', 'Ik zeg het zoals het was. ', 'U gaat het toch na, dus. '],
      na: [' Dat kunt u allemaal nagaan.', ' Meer heb ik er niet aan toe te voegen.', ' Dat is alles wat ik weet.', ' Morgen zeg ik precies hetzelfde.']
    },
    opschepper: {
      kans: 0.6,
      voor: ['Ik zal het u uitleggen, want zonder mij loopt hier weinig. ', 'Natuurlijk weet ik dat nog. ', 'U treft het met mij. ', 'Luister goed, ik vertel het maar één keer. '],
      na: [' Zonder mij was het vanavond een chaos geweest.', ' Iedereen hier komt toch eerst bij mij.', ' Ik vergeet zulke dingen nooit.', ' Schrijf maar op, ik vergis me niet.']
    },
    charmant: {
      kans: 0.6,
      voor: ['Natuurlijk, rechercheur, met alle plezier. ', 'Goede vraag. ', 'Wat fijn dat er eindelijk iemand komt die het goed aanpakt. ', 'Ik help u graag. '],
      na: [' Ik hoop dat u er iets aan heeft.', ' Zeg het gerust als u nog iets wilt weten.', ' U mag het allemaal controleren, hoor.', ' U doet dit trouwens heel goed.']
    },
    precies: {
      kans: 0.55,
      voor: ['Ik heb op mijn horloge gekeken. ', 'Even nauwkeurig. ', 'Ik heb het nagekeken. ', 'Volgens mijn agenda klopt dit. '],
      na: [' Op de minuut.', ' Dat staat ook in mijn agenda.', ' Daar kunt u van op aan.', ' Op de minuut, niet ervoor en niet erna.']
    },
    prater: {
      kans: 0.6,
      voor: ['O, waar zal ik beginnen. ', 'Nou, dat is een heel verhaal, maar goed. ', 'Wat een avond was het, zeg. ', 'Ik had net mijn zus aan de lijn, die belt altijd op het verkeerde moment, maar goed. '],
      na: [' Maar goed, dat terzijde.', ' De koffieautomaat was trouwens weer eens kapot.', ' Ik had die middag nog linzensoep gegeten, naar het recept van mijn oma.', ' Wat een drukte was het vanavond, zeg.']
    },
    gewoon: {
      kans: 0.2,
      voor: ['Even denken. ', 'Goed. ', 'Ja. ', 'Laat me kijken. '],
      na: [' Zo was het.', ' Dat weet ik nog goed.', ' Meer weet ik niet.', ' Dat is het wel.']
    }
  };

  // Kleurt een zin met de stem van een stijl (soms een voorzetsel, soms een nazetsel).
  // Met alleenNa blijft het begin van de zin het echte antwoord op de vraag.
  function stem(ctx, stijl, tekst, kansFactor, alleenNa) {
    var s = STEM[stijl] || STEM.gewoon;
    var kans = Math.min(0.95, s.kans * (kansFactor || 1));
    if (ctx.rng() >= kans) return tekst;
    if (!alleenNa && ctx.rng() < 0.5) return trek(ctx, 'stem-voor-' + stijl, s.voor) + tekst;
    return tekst + trek(ctx, 'stem-na-' + stijl, s.na);
  }

  /* ---------- Antwoorden waarin de stem het sterkst klinkt ---------- */

  var ONTKENNEN = {
    nerveus: ['Nee! Echt niet. Waarom zou ik… nee.', 'Nee, nee. Ik zou nooit… Echt niet.', 'Nee. U denkt toch niet dat ik… Nee.'],
    kortaf: ['Nee.', 'Nee. Volgende vraag.', 'Nee. Klaar.'],
    berekenend: ['Nee. Niet meer dan wie dan ook hier, zult u merken.', 'Nee. En als ik die had, zou ik het u niet zo makkelijk maken.', 'Nee. Maar u mag gerust zoeken.'],
    opschepper: ['Nee. Iemand als ik heeft dat soort gedoe niet nodig.', 'Nee, kom op. Ik heb alles wat ik wil.', 'Nee. Daar sta ik ver boven.'],
    charmant: ['Nee hoor. Ik begrijp dat u het moet vragen.', 'Nee, rechercheur. Echt niet.', 'Nee. Maar fijn dat u het zo netjes vraagt.'],
    precies: ['Nee. Mijn zaken zijn op orde, tot op de cent.', 'Nee. Ik kan u mijn administratie laten zien.', 'Nee. Dat kan ik met papieren aantonen.'],
    prater: ['Nee, helemaal niet. Al is de koffie hier slecht en het rooster een ramp, maar dat is een ander verhaal.', 'Nee! Al zou ik best wat meer kunnen verdienen, wie niet, mijn buurman heeft net een nieuwe auto gekocht, maar goed.', 'Nee hoor. Ik zit hier goed. Nou ja, op maandag wat minder.'],
    gewoon: ['Nee, waarom zou ik?', 'Nee. Daar heb ik geen reden voor.', 'Nee, niet dat ik weet.']
  };

  var SPOOR_NEE = {
    nerveus: ['Nee! Nee, dat was ik niet. Echt niet.', 'Ik? Nee… ik denk het niet. Nee.', 'Nee, ik was daar niet. Waarom vraagt u dat?'],
    kortaf: ['Nee.', 'Niet ik.', 'Geen idee. Ik niet.'],
    berekenend: ['Niet dat ik weet. Misschien moet u het iemand anders vragen.', 'Nee. Wie dat was, mag u zelf uitzoeken.', 'Ik was het niet. Dat lijkt me duidelijk.'],
    opschepper: ['Ik? Ik heb wel wat beters te doen.', 'Nee. Ik loop hier niet doelloos rond.', 'Dat was ik zeker niet.'],
    charmant: ['Nee, helaas. Ik had u graag geholpen.', 'Dat was ik niet, maar wat een goede vraag.', 'Nee hoor. Ik was ergens anders, dat zei ik al.'],
    precies: ['Nee. Ik was op dat tijdstip ergens anders, zoals ik zei.', 'Nee. Kijk maar naar mijn tijden: die kloppen daar niet mee.', 'Dat was ik niet. Ik heb mijn tijden al genoemd.'],
    prater: ['Nee, nee, ik was ergens anders. Er liep vanavond trouwens van alles rond, het was een drukte van belang.', 'Ik? Nee hoor. Al loop ik hier wel vaak rond, dat geef ik toe, maar niet toen.', 'Nee, dat was ik echt niet. Maar ik snap dat u het vraagt.'],
    gewoon: ['Nee, dat was ik niet.', 'Nee. Ik was ergens anders.', 'Ik niet.']
  };

  // {pIn}: de plaats delict ("in de kluiskamer"), {PIn} met hoofdletter.
  var UITVLUCHT = {
    nerveus: ['Oké… oké. Ik was {pIn}. Maar heel even! Ik heb niets gedaan, echt niet. Ik durfde het niet te zeggen.', 'Ik was… {pIn}. Ja. Een paar minuten, hooguit tien. Nee, vijf. Ik heb het niet gedaan.'],
    kortaf: ['{PIn}. Even. Verder zeg ik niets zonder advocaat.', 'Goed. {PIn}. En nu?'],
    berekenend: ['Goed. Ik was {pIn}, ja. Ik zag geen reden om u met details lastig te vallen. Dat bewijst nog niets.', 'Ik was even {pIn}. Een vergissing in mijn tijden, meer niet. Dat maakt me nog geen dader.'],
    opschepper: ['Ik was {pIn}, ja. Ik mag overal komen, dat hoort bij mijn positie.', 'Even {pIn}, nou en? Ik heb hier meer verstand van zaken dan iedereen samen.'],
    charmant: ['U hebt me te pakken. Ik was even {pIn}. Maar dat had niets te betekenen, echt.', 'Goed, goed. Ik was {pIn}. Ik wilde u niet op een dwaalspoor zetten.'],
    precies: ['Correctie: ik was {pIn}. Een paar minuten. Ik had het moeten noemen.', 'Ik heb me vergist in de tijd. Ik was kort {pIn}. Dat corrigeer ik bij dezen.'],
    prater: ['Ach ja, ik was {pIn}. Ik had het moeten zeggen. Ik zocht eigenlijk mijn leesbril, die laat ik overal liggen, thuis worden ze er gek van.', 'Ja, ja, ik was {pIn}. Waarom ik het niet zei? De zenuwen. Of de koffie, die is hier echt veel te sterk.'],
    gewoon: ['Goed. Ik was {pIn}. Maar ik heb niets gedaan.', 'Ja, ik was {pIn}. Ik durfde het niet te zeggen.']
  };

  function ontkennen(ctx, stijl) { return trek(ctx, 'ontkennen-' + stijl, ONTKENNEN[stijl] || ONTKENNEN.gewoon); }
  function spoorNee(ctx, stijl) { return trek(ctx, 'spoornee-' + stijl, SPOOR_NEE[stijl] || SPOOR_NEE.gewoon); }
  function uitvlucht(ctx, stijl) { return trek(ctx, 'uitvlucht-' + stijl, UITVLUCHT[stijl] || UITVLUCHT.gewoon); }

  /* =====================================================================
   * Verhaal: titel, inleiding, achtergrond, relaties
   * ===================================================================== */

  var TITELS = {
    diefstal: ['{Buit} is weg', 'Een lege plek in {pDe}', 'Wat er verdween uit {pDe}', 'Diefstal in {stad}', 'De nacht van {buitDe}'],
    moord: ['Dood in {pDe}', 'De laatste avond van {s}', 'Stilte in {pDe}', 'Een einde in {stad}', 'Wie {s} als laatste zag'],
    fraude: ['Het verdwenen geld van {zaak}', 'Een gat in de boeken', 'Rood staan in {stad}', 'Een overboeking in de avond', 'De cijfers van {zaak}'],
    chantage: ['Een envelop zonder afzender', 'De brief aan {s}', 'Wat {s} niet mocht weten', 'Zwijggeld in {stad}', 'Een eis van {bedrag}'],
    vermissing: ['Waar is {s}?', 'Spoorloos in {stad}', 'De lege stoel van {s}', 'Verdwenen uit {pDe}', 'Na {tEind} niemand meer gezien']
  };

  var GEBEURD = {
    diefstal: [
      '{S}, {rolS}, ontdekte om {tEind} dat {buitDe} weg was uit {pDe}. Het is {waarde} waard. Er zijn geen braaksporen.',
      'Om {tEind} sloeg {s} alarm: {buitDe} lag niet meer {pIn}. Het slot is niet geforceerd. Waarde: {waarde}.',
      'Toen {s}, {rolS}, om {tEind} {pDe} binnenliep, was {buitDe} verdwenen. Wie het meenam, had een sleutel of wist hoe het slot werkte.'
    ],
    diefstalZelf: [
      '{S}, {rolS}, belde zelf de politie: om {tEind} ontdekte {hijS} dat {buitDe} weg was uit {pDe}. Het is {waarde} waard. Er zijn geen braaksporen.',
      'Om {tEind} meldde {s} dat {buitDe} verdwenen was uit {pDe}. {HijS} is er kapot van, zegt {hijS}. Het slot is niet geforceerd.'
    ],
    moord: [
      'Om {tEind} vond {vinder} het lichaam van {s}, {rolS}, {pIn}. Er is geen wapen gevonden, en de deur stond op een kier.',
      '{S}, {rolS}, is dood. {Vinder} vond {hemS} om {tEind} {pIn}, met het licht nog aan.',
      'Om {tEind} gilde {vinder} het hele gebouw bij elkaar: {s}, {rolS}, lag levenloos {pIn}.'
    ],
    fraude: [
      'Om {tEind} kreeg {s}, {rolS}, een bericht van de bank: {bedrag} is vanaf de computer {pIn} overgemaakt naar een onbekende rekening.',
      '{S}, {rolS}, zag om {tEind} dat er {bedrag} van de rekening van {zaak} verdwenen was. De overboeking kwam van de computer {pIn}.',
      'Een overboeking van {bedrag}, gedaan vanaf de computer {pIn}. {S}, {rolS}, ontdekte het om {tEind} en belde meteen.'
    ],
    chantage: [
      'Om {tEind} vond {s}, {rolS}, {pIn} een envelop zonder afzender. Erin zat een foto en een eis: {bedrag}, anders weet morgen iedereen het.',
      '{S}, {rolS}, wordt gechanteerd. Om {tEind} lag er {pIn} een envelop met een foto en een briefje: {bedrag}, of het komt naar buiten.',
      'Een envelop {pIn}, gevonden door {s} om {tEind}. Een foto, en in plakletters: {bedrag}, anders praat ik.'
    ],
    vermissing: [
      'Sinds {tEind} is {s}, {rolS}, spoorloos. {ZijnS} telefoon lag op de grond {pIn}, en {zijnS} jas hangt nog aan de kapstok.',
      '{S}, {rolS}, is verdwenen. Om {tEind} merkte iemand dat {hijS} er niet meer was; {pIn} lag alleen nog {zijnS} sjaal.',
      'Om {tEind} werd {s}, {rolS}, gemist. Niemand heeft {hemS} zien vertrekken. Het laatste spoor van {hemS} ligt {pIn}.'
    ]
  };

  var AANKOMST = [
    'Je bent net geland als het bureau in Grauwhaven belt.',
    'Het bureau in Grauwhaven stuurt je met de eerste vlucht.',
    'Je hoopte op een rustige week, maar het bureau in Grauwhaven heeft andere plannen.',
    'Een taxi brengt je van het vliegveld rechtstreeks naar het adres.'
  ];

  var AANWEZIG = [
    'Er waren die avond drie mensen in het gebouw: {lijst}. Ze zeggen alle drie dat ze niets weten.',
    'Drie mensen hebben de avond in het gebouw doorgebracht: {lijst}. Niemand van hen wil iets gezien hebben.',
    'Vanaf {tBegin} waren er drie mensen binnen: {lijst}. Ze wachten nu ieder in een andere kamer.',
    'Behalve {lijst} was er die avond niemand binnen. Dat zeggen ze tenminste zelf.'
  ];

  var OPDRACHT = {
    diefstal: ['Zoek uit wie {buitDe} heeft meegenomen, waarom, en met welk bewijs je dat hard maakt.', 'Wie nam {buitDe} mee, waarom, en hoe bewijs je het?'],
    moord: ['Zoek uit wie {s} heeft gedood, waarom, en met welk bewijs je dat hard maakt.', 'Wie is de dader, wat was het motief, en welk bewijs laat geen twijfel?'],
    fraude: ['Zoek uit wie het geld heeft overgemaakt, waarom, en met welk bewijs je dat hard maakt.', 'Wie zat achter die computer, waarom, en hoe bewijs je het?'],
    chantage: ['Zoek uit wie de envelop heeft neergelegd, waarom, en met welk bewijs je dat hard maakt.', 'Wie chanteert {s}, waarom, en hoe bewijs je het?'],
    vermissing: ['Zoek uit wie er achter de verdwijning van {s} zit, waarom, en met welk bewijs je dat hard maakt.', 'Wie weet waar {s} is, waarom, en hoe bewijs je het?']
  };

  var ACHTERGROND = [
    'Werkt al {jaren} jaar als {rol} bij {zaak}. Kent het gebouw als {zijn} broekzak.',
    'Kwam {jaren} jaar geleden als {rol} binnen en is nooit meer weggegaan.',
    'Is pas een halfjaar {rol} hier; daarvoor werkte {hij} in een hotel in de stad.',
    'Groeide op in {stad} en werkt al {jaren} jaar als {rol}. Een bekend gezicht in de buurt.',
    'Werd {jaren} jaar geleden aangenomen als {rol}. Staat bekend om {zijn} lange dagen.',
    'Begon als invaller en is inmiddels {jaren} jaar vaste {rol}.',
    'Is {rol} en woont om de hoek. Komt al {jaren} jaar elke dag te voet naar het werk.',
    'Studeerde in het buitenland en werkt sinds {jaren} jaar als {rol} bij {zaak}.',
    'Werkt als {rol} en doet ’s avonds een opleiding. Is hier sinds {jaren} jaar.'
  ];

  var RELATIE_SLACHTOFFER = {
    eigenaar: ['{S} is {zijn} werkgever.', 'Werkt al jaren voor {s}.', 'Kreeg deze baan van {s}.', 'Valt rechtstreeks onder {s}.', 'Spreekt {s} elke ochtend bij de koffie.'],
    gast: ['Ontving {s} vanavond in het gebouw.', 'Regelde de afspraak met {s}.', 'Liet {s} vanavond binnen.', 'Had {s} al eens eerder ontmoet, zakelijk.', 'Zou {s} vanavond rondleiden.'],
    collega: ['Werkt al jaren met {s} samen.', 'Deelt de koffiepauze vaak met {s}.', 'Is een collega van {s}.', 'Werkte vorige maand nog samen met {s} aan een klus.', 'Kent {s} van de werkvloer.']
  };

  var RELATIE_ANDER = [
    'Werkt al jaren met {x} samen.',
    'Deelt vaak de pauze met {x}.',
    'Had vorige maand een woordenwisseling met {x} over het rooster.',
    'Woont in dezelfde straat als {x}.',
    'Leerde {x} kennen op {zijn} eerste werkdag.',
    'Rijdt soms mee met {x} naar huis.',
    'Vindt {x} een betweter, zeggen collega’s.',
    'Speelt op vrijdag kaart met {x}.',
    'Werkt met {x} in dezelfde ploeg.'
  ];

  /* ---------- Sporen ---------- */

  var KLEDING = [
    'een rode sjaal', 'een gele regenjas', 'een groene pet', 'een lichtblauwe trui', 'een zwart leren jack',
    'een geruite blouse', 'een oranje hesje', 'een witte hoed', 'een paarse das', 'een bruine bodywarmer', 'een zilveren horloge'
  ];

  var BIJNAMEN = ['Kapitein', 'Professor', 'Ster', 'Vos', 'Uil', 'Bliksem', 'Dokter', 'Koning', 'Mus', 'Ridder'];

  var REDENEN = [
    'iets controleren voor de afsluitronde',
    'een map terugleggen',
    'een lamp uitdoen die nog brandde',
    'mijn telefoon ophalen die ik daar had laten liggen',
    'een la dichtdoen die openstond',
    'iets afgeven voor morgen'
  ];

  /*
   * Systemen die een spoor (pasnummer, telefooncode, kledingstuk) vastleggen,
   * en een register dat sporen aan mensen koppelt. Pas samen zeggen ze iets.
   * {k}: het spoor zoals de speler het leest ("4471", "een rode sjaal").
   */
  var SYSTEMEN = {
    pas: {
      spoorSoort: 'pasjeslog',
      registerSoort: 'document',
      spoor: [
        'Het pasjessysteem registreert om {tijd} pas {k} bij de deur van {ruimteDe}.',
        'Om {tijd} opent pas {k} de deur van {ruimteDe}.',
        'Logregel van het toegangssysteem: om {tijd} gaat de deur van {ruimteDe} open met pas {k}.',
        'Volgens het pasjeslog gebruikt iemand om {tijd} pas {k} bij {ruimteDe}.'
      ],
      register: ['De uitgiftelijst van de toegangspassen: {lijst}.', 'Uit de administratie van de passen: {lijst}.'],
      item: 'pas {k} is van {naam}',
      vraag: 'Volgens de uitgiftelijst is pas {k} van u. Hebt u die vanavond aan iemand uitgeleend?',
      wijzer: [
        'Nee, niets vreemds. Maar iedereen hier heeft een pas met een nummer, en er is een lijst van wie welke pas heeft.',
        'Nee. Al gaan alle deuren hier open met een pas, en op kantoor ligt een lijst van wie welk nummer heeft.',
        'Niets bijzonders. Wel houdt het systeem bij welke pas waar naar binnen gaat; de uitgiftelijst zegt van wie elke pas is.'
      ]
    },
    wifi: {
      spoorSoort: 'telefoon',
      registerSoort: 'document',
      spoor: [
        'Het wifipunt {ruimte} ziet om {tijd} een telefoon met code {k}.',
        'Om {tijd} meldt een telefoon met code {k} zich aan op het wifi {ruimte}.',
        'Uit de wifilog: om {tijd} is toestel {k} verbonden met het netwerk {ruimte}.',
        'Om {tijd} pikt het wifipunt {ruimte} toestel {k} op.'
      ],
      register: ['De lijst met telefoons die vanavond op het wifi zaten: {lijst}.', 'Het netwerkbeheer weet welke telefoon van wie is: {lijst}.'],
      item: 'toestel {k} is van {naam}',
      vraag: 'Volgens de wifilijst is toestel {k} uw telefoon. Hebt u die vanavond aan iemand uitgeleend?',
      wijzer: [
        'Nee, niets vreemds. Maar iedereen zit hier op het wifi; het netwerk weet welke telefoon waar is, en er is een lijst van wie welke telefoon heeft.',
        'Nee. Al melden onze telefoons zich overal aan op het wifi, en er bestaat een lijst van wie welk toestel heeft.',
        'Niets bijzonders. Wel onthoudt het wifi elke telefoon, en er is een lijst van wie welke code heeft.'
      ]
    },
    kleding: {
      spoorSoort: 'camera',
      registerSoort: 'getuige',
      spoor: [
        'De camera {ruimte} filmt om {tijd} iemand in {k}. Het gezicht is niet te zien.',
        'Op de camerabeelden van {tijd} loopt iemand in {k} {ruimte}, met de rug naar de camera.',
        'Camerabeeld van {tijd}: iemand in {k}, {ruimte}. Het beeld is te korrelig voor een gezicht.',
        'Om {tijd} komt iemand in {k} in beeld {ruimte}. Wie het is, valt niet te zien.'
      ],
      spoorGetuige: [
        '{Getuige} zag om {tijd} iemand in {k} {ruimte}, maar zag geen gezicht.',
        'Volgens {getuige} liep er om {tijd} iemand in {k} {ruimte}. Het was te donker voor een gezicht.',
        '{Getuige} weet zeker dat er om {tijd} iemand in {k} {ruimte} was. Meer zag die niet.',
        '{Getuige} zag om {tijd} alleen {k} voorbijkomen, {ruimte}.'
      ],
      register: ['{Getuige} weet nog wat iedereen vanavond droeg: {lijst}.', '{Getuige} let altijd op kleding en weet het nog precies: {lijst}.'],
      item: '{naam} droeg {k}',
      vraag: 'Volgens {getuige} droeg u vanavond {k}. Hebt u die aan iemand uitgeleend?',
      wijzer: [
        'Nee, niets vreemds. Maar {getuige} let altijd op wat iedereen aanheeft; vraag het maar na.',
        'Nee. Maar als u wilt weten wie wat droeg, moet u bij {getuige} zijn.',
        'Niets bijzonders. Wel heeft {getuige} vanavond iedereen gezien; die weet nog wie wat aanhad.'
      ]
    }
  };

  var UITGELEEND = [
    'Nee. Die heb ik de hele avond zelf gehad.',
    'Nee, natuurlijk niet.',
    'Nee. Niemand heeft die van me geleend.',
    'Nee. Uitgeleend? Waarom zou ik?'
  ];

  var BEVESTIG_VRAAG = [
    '{Getuige} zegt dat u van {van} tot {tot} {ruimte} was. Klopt dat?',
    'Volgens {getuige} was u van {van} tot {tot} {ruimte}. Klopt dat?'
  ];

  var BEVESTIG = [
    'Ja, dat klopt.',
    'Ja. Dat zei ik toch?',
    'Klopt. We hebben nog even gepraat.',
    'Ja, precies zo.'
  ];

  /* ---------- Het tijdvenster van de misdaad ---------- */

  // W1: voor {t0} was er nog niets aan de hand.
  var VOOR = {
    diefstal: { soort: 'getuige', tekst: ['{Getuige} liep om {t0} langs {pDe}: {buitDe} lag er toen nog.', 'Om {t0} zag {getuige} {buitDe} nog liggen {pIn}.'] },
    moord: { soort: 'telefoon', tekst: ['Om {t0} belde {s} nog met een vriend. Volgens de telefoon was {hijS} toen {pIn}.', 'De telefoon van {s} laat zien dat {hijS} om {t0} nog een bericht verstuurde, {pIn}.'] },
    fraude: { soort: 'financieel', tekst: ['Om {t0} keek {s} nog naar de rekening van {zaak}. Toen klopte alles.', 'Het bankoverzicht van {t0} laat nog geen vreemde overboeking zien.'] },
    chantage: { soort: 'getuige', tekst: ['{Getuige} kwam om {t0} {pIn}. Er lag toen nog geen envelop.', 'Om {t0} ruimde {getuige} {pDe} op. Een envelop lag er toen niet.'] },
    vermissing: { soort: 'telefoon', tekst: ['Om {t0} stuurde {s} nog een bericht, {pIn}: ‘Ben zo terug.’', 'De telefoon van {s} laat zien dat {hijS} om {t0} nog een bericht stuurde, {pIn}.'] }
  };

  // W2: na {b} was het gebeurd.
  var NA = {
    diefstal: { soort: 'getuige', tekst: ['Om {b} zag {getuige} dat de deur van {pDe} openstond.', '{Getuige} liep om {b} weer langs {pDe}. De deur stond toen op een kier.'] },
    alWeg: { soort: 'camera', tekst: ['Een foto die {getuige} om {b} {pIn} maakte, laat een lege plek zien: {buitDe} was toen al weg.', 'Op een foto van {b}, gemaakt door {getuige}, is {pDe} al leeg: {buitDe} ontbreekt.'] },
    moord: { soort: 'document', tekst: ['De patholoog schat dat {s} is overleden tussen {a} en {b}.', 'Volgens de lijkschouwer is {s} gestorven tussen {a} en {b}.'] },
    fraude: { soort: 'financieel', tekst: ['Volgens de bank is de overboeking ingevoerd tussen {a} en {b}.', 'De bank kan alleen zeggen dat de overboeking tussen {a} en {b} is gedaan.'] },
    chantage: { soort: 'getuige', tekst: ['{Getuige} kwam om {b} weer {pIn}. Toen lag de envelop er wel.', 'Om {b} zag {getuige} de envelop al liggen {pIn}.'] },
    vermissing: { soort: 'telefoon', tekst: ['De telefoon van {s} is om {b} voor het laatst actief geweest, {pIn}.', 'Om {b} viel de telefoon van {s} stil, {pIn}.'] }
  };

  var DAAD = {
    diefstal: 'neemt {buitDe} mee',
    moord: 'doodt {s}',
    fraude: 'maakt het geld over',
    chantage: 'legt de envelop neer',
    vermissing: 'zorgt dat {s} verdwijnt'
  };

  /* ---------- Slachtoffer ---------- */

  var SLACHTOFFER = {
    eigenaar: ['{S} is {rol}. {HijS} leidt {zaak} al {jaren} jaar.', '{S} is {rol} en houdt {zaak} al {jaren} jaar draaiende.'],
    gast: ['{S}, {rol}, was vanavond te gast bij {zaak}.', '{S} is {rol} en kwam vanavond langs bij {zaak}.'],
    collega: ['{S} werkt al {jaren} jaar als {rol} bij {zaak}.', '{S} is {rol} bij {zaak}, al {jaren} jaar.']
  };

  var SLACHTOFFER_EXTRA = [
    'Staat bekend als streng maar eerlijk.',
    'Wordt door iedereen gerespecteerd, al is niet iedereen even gesteld op die strenge blik.',
    'Iedereen kent die lach, maar weinigen weten wat erachter zit.',
    'Heeft de laatste maanden opvallend veel veranderd.',
    'Houdt van orde en van cijfers die kloppen.',
    'Kan charmant zijn, en ook heel hard.'
  ];

  /* ---------- Tweede keten: kennen en bezitten ---------- */

  var KENT_SPOOR = [
    'Op de telefoon van {s} staan tientallen gesprekken met een contact dat ‘{bijnaam}’ heet, ook ’s avonds laat.',
    'In de telefoon van {s} staat een contact onder de naam ‘{bijnaam}’, met berichten tot diep in de nacht.'
  ];

  var KENT_KOPPEL = [
    '{Getuige}: ‘{Bijnaam}? Zo noemt iedereen hier {naam}.’',
    'Volgens {getuige} is ‘{bijnaam}’ de bijnaam van {naam}.'
  ];

  var BEZIT_SPOOR = [
    'Achter de koffieautomaat ligt een sleutelbos met label {nr}. Er zit een sleutel van {pDe} aan.',
    'In een jaszak in de gang zit een sleutelbos met label {nr}, met daaraan een sleutel van {pDe}.'
  ];

  var BEZIT_KOPPEL = [
    'Het sleutelboek van {zaak}: sleutelbos {nr} is uitgegeven aan {naam}.',
    'Volgens de sleutellijst van {zaak} hoort sleutelbos {nr} bij {naam}.'
  ];

  var ZAKEN_VRAAG = ['Hoe gaan de zaken eigenlijk?', 'Hoe staat {zaak} ervoor?'];
  var ZAKEN_ANTWOORD = ['Prima. Echt, het gaat goed.', 'Goed. Beter dan ooit, eigenlijk.', 'We redden ons wel. Zoals altijd.'];

  return {
    hoofdletter: hoofdletter,
    klok: klok,
    uur: uur,
    hij: hij,
    zijn: zijn,
    hem: hem,
    vul: vul,
    opsomming: opsomming,
    trek: trek,
    zin: zin,
    stem: stem,
    ontkennen: ontkennen,
    spoorNee: spoorNee,
    uitvlucht: uitvlucht,
    ZINNEN: ZINNEN,
    STEM: STEM,
    TITELS: TITELS,
    GEBEURD: GEBEURD,
    AANKOMST: AANKOMST,
    AANWEZIG: AANWEZIG,
    OPDRACHT: OPDRACHT,
    ACHTERGROND: ACHTERGROND,
    RELATIE_SLACHTOFFER: RELATIE_SLACHTOFFER,
    RELATIE_ANDER: RELATIE_ANDER,
    KLEDING: KLEDING,
    BIJNAMEN: BIJNAMEN,
    REDENEN: REDENEN,
    SYSTEMEN: SYSTEMEN,
    UITGELEEND: UITGELEEND,
    BEVESTIG_VRAAG: BEVESTIG_VRAAG,
    BEVESTIG: BEVESTIG,
    VOOR: VOOR,
    NA: NA,
    DAAD: DAAD,
    SLACHTOFFER: SLACHTOFFER,
    SLACHTOFFER_EXTRA: SLACHTOFFER_EXTRA,
    KENT_SPOOR: KENT_SPOOR,
    KENT_KOPPEL: KENT_KOPPEL,
    BEZIT_SPOOR: BEZIT_SPOOR,
    BEZIT_KOPPEL: BEZIT_KOPPEL,
    ZAKEN_VRAAG: ZAKEN_VRAAG,
    ZAKEN_ANTWOORD: ZAKEN_ANTWOORD,
    BEWERINGSOORTEN: ['plek', 'wanneer', 'met', 'zag', 'kentJa', 'kentNee', 'bezitJa', 'bezitNee']
  };
});
