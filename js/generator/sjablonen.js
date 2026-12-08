/*
 * Motief – sjablonen.js
 * Nederlandse zinnen voor de generator. Elke functie krijgt `kies` (een
 * functie die met de seed een element uit een lijst kiest), zodat dezelfde
 * seed altijd dezelfde zinnen geeft.
 *
 * Regels: elke zin begint met een hoofdletter en eindigt met een leesteken;
 * de/het en hij/zij komen uit de bouwstenen en de verdachte; geen lege plekken.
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

  // Vult {naam}, {schuld}, {zijn}, {hij}. Gooit een fout als er iets leeg blijft.
  function vul(tekst, waarden) {
    var uit = tekst.replace(/\{(\w+)\}/g, function (_, sleutel) {
      if (waarden[sleutel] === undefined) throw new Error('Sjabloon mist waarde: ' + sleutel);
      return waarden[sleutel];
    });
    return uit;
  }

  // "A (rol), B (rol) en C (rol)"
  function opsomming(delen) {
    if (delen.length === 1) return delen[0];
    return delen.slice(0, -1).join(', ') + ' en ' + delen[delen.length - 1];
  }

  /* ---------- Titel en inleiding ---------- */

  function titel(buit) {
    return hoofdletter(buit.lidwoord) + ' verdwenen ' + buit.kort;
  }

  function inleiding(kies, plek, buit, verdachten) {
    var lijst = opsomming(verdachten.map(function (v) { return v.naam + ' (' + v.rol + ')'; }));
    return [
      plek.stad + ', ' + kies(plek.momenten) + '. ' + kies(plek.sfeer),
      'Het bureau in Grauwhaven stuurt je naar ' + plek.gebouw + '. Daar is vanavond ' + buit.de +
        ' gestolen, ter waarde van ' + buit.waarde + '. ' + kies(plek.ontdekt),
      'Er waren die avond drie mensen in het gebouw: ' + lijst + '. Alle drie zeggen ze dat ze niets met de diefstal te maken hebben.',
      'Zoek uit wie ' + buit.de + ' heeft gestolen, waarom, en met welk bewijs je dat hard maakt.'
    ].join('\n\n');
  }

  /* ---------- Verklaringen ---------- */

  // "De hele avond hier": voor de dader een leugen, voor een onschuldige de waarheid.
  function heleAvond(kies, v, stijl, ruimte, van, tot) {
    var varianten = {
      precies: ['Ik heb van ' + klok(van) + ' tot ' + uur(tot) + ' ' + ruimte.in + ' gewerkt, zonder pauze.',
        'Van ' + klok(van) + ' tot ' + uur(tot) + ' was ik ' + ruimte.in + '. Ik ben er niet weggegaan.'],
      prater: ['Ik zat de hele avond ' + ruimte.in + '. Er moest nog van alles af, dus ik ben gewoon doorgegaan.',
        'De hele avond ' + ruimte.in + ', echt de hele avond. Ik had het druk, en eerlijk gezegd vond ik dat wel prima.'],
      nerveus: ['Ik was… ik was gewoon ' + ruimte.in + '. De hele avond, echt waar.',
        'Ik ben de hele avond ' + ruimte.in + ' gebleven. Dat weet ik zeker. Denk ik.'],
      kortaf: ['Ik was ' + ruimte.in + '. De hele avond.',
        ruimte.in.charAt(0).toUpperCase() + ruimte.in.slice(1) + '. De hele avond. Verder nog iets?'],
      berekenend: ['Ik was de hele avond ' + ruimte.in + ', van het begin van mijn dienst tot nu.',
        'Mijn hele dienst heb ik ' + ruimte.in + ' doorgebracht. Dat is gewoon mijn werkplek.'],
      opschepper: ['Ik was de hele avond ' + ruimte.in + '. Zonder mij loopt hier niets, dus ik had wel wat beters te doen.',
        'Waar ik was? ' + hoofdletter(ruimte.in) + ', de hele avond. Iemand moet hier het echte werk doen.'],
      charmant: ['Ik was de hele avond ' + ruimte.in + '. Rustig, gezellig, niets bijzonders.',
        'De hele avond ' + ruimte.in + ', met een kop thee en mijn werk. Een heerlijk saaie avond, eigenlijk.'],
      gewoon: ['Ik was de hele avond ' + ruimte.in + '.',
        'Ik heb de hele avond ' + ruimte.in + ' gewerkt.']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  // Een onschuldige met een pauze: drie beweringen.
  function metPauze(kies, stijl, thuis, pauze, van, p1, p2, tot) {
    var precies = stijl === 'precies';
    return [
      precies
        ? 'Van ' + klok(van) + ' tot ' + uur(p1) + ' zat ik ' + thuis.in + '.'
        : 'Tot ongeveer ' + uur(p1) + ' zat ik ' + thuis.in + '.',
      precies
        ? 'Om ' + uur(p1) + ' ben ik ' + pauze.in + ' gaan zitten voor mijn pauze, tot ' + uur(p2) + '.'
        : kies(['Daarna heb ik even pauze gehouden ' + pauze.in + '.', 'Toen ben ik even ' + pauze.in + ' gaan zitten, voor een pauze.']),
      precies
        ? 'Vanaf ' + uur(p2) + ' was ik weer ' + thuis.in + ', tot het einde.'
        : 'Rond ' + uur(p2) + ' was ik weer ' + thuis.in + '.'
    ];
  }

  // Een prater vertelt ongevraagd iets over een ander.
  function zagIemand(kies, ander, ruimte, moment) {
    return kies([
      'O, en om ' + uur(moment) + ' zag ik ' + ander.naam + ' nog ' + ruimte.in + ', voor het geval u dat wilt weten.',
      'Ik zag ' + ander.naam + ' trouwens om ' + uur(moment) + ' ' + ruimte.in + '.'
    ]);
  }

  /* ---------- Doorvragen ---------- */

  function vraagBevestigen(ruimte) {
    return 'Wie kan bevestigen dat u ' + ruimte.in + ' was?';
  }

  function niemand(kies, stijl) {
    var varianten = {
      nerveus: ['Niemand… ik was alleen. Is dat erg?', 'Eh, niemand. Ik was alleen. Dat is toch niet verboden?'],
      kortaf: ['Niemand. Ik werk liever alleen.', 'Niemand. Volgende vraag.'],
      berekenend: ['Niemand, vrees ik. Op dit uur werk ik altijd alleen.', 'Niemand. Maar dat geldt voor de meeste mensen die hier werken.'],
      opschepper: ['Niemand. Maar iedereen hier weet hoe hard ik werk.', 'Niemand, en dat hoeft ook niet. Mijn werk spreekt voor zich.'],
      charmant: ['Helaas niemand. Maar u mag mij op mijn woord geloven.', 'Niemand, jammer genoeg. Ik had graag gezelschap gehad.'],
      precies: ['Niemand. Ik was alleen, van begin tot eind.', 'Niemand. Ik was de enige in die ruimte.'],
      prater: ['Niemand, nee. Het was stil vanavond, heel anders dan normaal. Meestal loopt hier van alles rond.', 'Niemand, helaas. Normaal kletst er altijd wel iemand mee, maar vanavond niet.'],
      gewoon: ['Niemand, ik was alleen.', 'Niemand. Ik werkte alleen.']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  function getuigeNoemen(kies, stijl, getuige) {
    var basis = 'Vraag het maar aan ' + getuige + '.';
    var varianten = {
      nerveus: [basis + ' Die… die heeft me gezien, echt.'],
      kortaf: [basis],
      precies: [basis + ' Die was er de hele tijd bij.'],
      prater: [basis + ' We hebben nog lang staan praten, over van alles.'],
      gewoon: [basis + ' Die heeft me gezien.']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  function vraagWaarRond(moment) {
    return 'Waar was u rond ' + uur(moment) + '?';
  }

  function antwoordPauze(kies, stijl, pauze) {
    var varianten = {
      nerveus: ['Ik… ik had pauze. ' + hoofdletter(pauze.in) + '. Dat mag toch?'],
      kortaf: [hoofdletter(pauze.in) + '. Pauze.'],
      precies: ['Ik hield pauze ' + pauze.in + ', zoals elke avond rond dat tijdstip.'],
      prater: ['Ik had pauze ' + pauze.in + '. Even een luchtje scheppen, even mijn hoofd leegmaken.'],
      gewoon: ['Ik hield pauze ' + pauze.in + '.']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  function vraagPlaatsDelict(ruimte) {
    return 'Bent u vanavond ' + ruimte.in + ' geweest?';
  }

  function ontkennen(kies, stijl) {
    var varianten = {
      nerveus: ['Nee! Nee, daar kom ik nooit. Waarom vraagt u dat?'],
      kortaf: ['Nee.', 'Nee. Daar heb ik niets te zoeken.'],
      berekenend: ['Nee. Daar had ik vanavond niets te doen.'],
      opschepper: ['Nee. Ik heb wel belangrijker werk dan daar rondlopen.'],
      charmant: ['Nee hoor. Ik was waar ik al zei dat ik was.'],
      precies: ['Nee. Daar ben ik vanavond niet geweest.'],
      prater: ['Nee, helemaal niet. Daar kom ik eigenlijk nooit, het is er altijd koud en het ruikt er muf.'],
      gewoon: ['Nee, daar ben ik niet geweest.']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  // Confronteren met het sleutelbewijs.
  function vraagSleutel(soort, ruimte, moment, getuige) {
    if (soort === 'pasjeslog') return 'Uw pas is om ' + uur(moment) + ' gebruikt bij ' + ruimte.de + '. Hoe verklaart u dat?';
    if (soort === 'camera') return 'Een camera filmde u om ' + uur(moment) + ' ' + ruimte.in + '. Hoe verklaart u dat?';
    return hoofdletter(getuige) + ' zag u om ' + uur(moment) + ' ' + ruimte.in + '. Hoe verklaart u dat?';
  }

  function uitvlucht(kies, stijl, soort) {
    var perSoort = {
      pasjeslog: {
        nerveus: 'Mijn pas? Die… die ligt vaak op mijn bureau. Iedereen kan hem hebben gepakt.',
        kortaf: 'Iemand heeft mijn pas gebruikt. Zoek die maar.',
        berekenend: 'Een pas zegt wie hem bezit, niet wie hem gebruikt. Die van mij hangt overdag aan een haakje.',
        opschepper: 'Denkt u nou echt dat ik zo dom zou zijn om mijn eigen pas te gebruiken?',
        charmant: 'Dan heeft iemand mijn pas geleend, vrees ik. Ik ben daar nogal slordig mee.',
        precies: 'Dat kan niet kloppen. Misschien loopt het systeem achter.',
        prater: 'Mijn pas? O, die raak ik zo vaak kwijt. Vorige week lag hij nog in de kantine, en de week daarvoor in de wasbak.',
        gewoon: 'Iemand moet mijn pas hebben gepakt.'
      },
      camera: {
        nerveus: 'Dat… dat kan ik niet zijn. Die beelden zijn toch heel vaag?',
        kortaf: 'Dat ben ik niet.',
        berekenend: 'Op zulke beelden lijkt iedereen op iedereen. Ik zou daar niet te veel op bouwen.',
        opschepper: 'Iedereen wil op mij lijken, kennelijk. Maar dat ben ik niet.',
        charmant: 'Een vleiende gelijkenis, maar dat ben ik echt niet.',
        precies: 'De tijd op die camera’s klopt nooit. Ik was op dat moment ergens anders.',
        prater: 'Op die camera? Die dingen zijn zo slecht, je ziet er nauwelijks iets op. Vorig jaar dachten ze ook al dat ik iemand anders was.',
        gewoon: 'Dat moet iemand anders zijn.'
      },
      getuige: {
        nerveus: 'Dan vergist die zich! Het was donker, echt.',
        kortaf: 'Die vergist zich.',
        berekenend: 'Mensen zien wat ze verwachten te zien. Zeker in het donker.',
        opschepper: 'Iedereen kent mij hier. Dan denk je al snel dat je mij ziet.',
        charmant: 'Wat aardig dat ze aan mij denken. Maar ze hebben zich vergist.',
        precies: 'Dat moet een vergissing zijn. Ik was op dat tijdstip niet daar.',
        prater: 'O, die ziet altijd van alles. Vorige maand zag die nog een tijger in de tuin.',
        gewoon: 'Dan heeft die zich vergist.'
      }
    };
    var lijst = perSoort[soort] || perSoort.getuige;
    return lijst[stijl] || lijst.gewoon;
  }

  function vraagMotief(onderwerp) {
    return 'Hoe zit het met ' + onderwerp + '?';
  }

  function motiefDader(kies, stijl) {
    var varianten = {
      nerveus: ['Dat… dat is privé. Dat heeft hier niets mee te maken.'],
      kortaf: ['Dat gaat u niets aan.'],
      berekenend: ['Dat klopt. Maar een zorg is nog geen bekentenis.'],
      opschepper: ['Dat los ik zelf wel op. Ik heb uw medelijden niet nodig.'],
      charmant: ['Ach, wie heeft er nou geen zorgen? Daarom steel ik nog niet.'],
      precies: ['Dat klopt. Maar daar had ik al een regeling voor getroffen.'],
      prater: ['Ja, dat is een lang verhaal. Het begon allemaal vorig jaar, en sindsdien loopt het een beetje uit de hand. Maar stelen? Nee.'],
      gewoon: ['Dat is waar. Maar ik heb niets gestolen.']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  function vraagReden(buit) {
    return 'Had u een reden om ' + buit.de + ' mee te nemen?';
  }

  function reden(kies, stijl, toegeven) {
    var staart = {
      nerveus: ' Maar ik zou nooit… nooit iets stelen.',
      kortaf: ' Verder gaat het u niets aan.',
      berekenend: ' Maar dat geldt voor de helft van de mensen hier.',
      opschepper: ' Maar ik heb dit soort dingen niet nodig.',
      charmant: ' Maar daar steel je toch niet voor?',
      precies: ' Maar ik heb niets meegenomen.',
      prater: ' Maar dat is echt een ander verhaal, en daar wil ik u niet mee vervelen.',
      gewoon: ' Maar ik heb niets gestolen.'
    };
    return toegeven + (staart[stijl] || staart.gewoon);
  }

  // De dader ontkent een reden te hebben.
  function geenReden(kies, stijl) {
    var varianten = {
      nerveus: ['Nee! Waarom zou ik? Ik heb echt nergens geld voor nodig.'],
      kortaf: ['Nee.'],
      berekenend: ['Niet meer dan iedereen hier. Geld kan iedereen gebruiken.'],
      opschepper: ['Ik? Ik verdien genoeg. Dit soort dingen heb ik niet nodig.'],
      charmant: ['Een reden? Ik heb alles wat ik nodig heb, dank u.'],
      precies: ['Nee. Mijn zaken zijn op orde.'],
      prater: ['Nee, helemaal niet. Ik heb het prima naar mijn zin hier, al is het werk soms zwaar en de koffie slecht.'],
      gewoon: ['Nee, waarom zou ik?']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  function vraagGezien() {
    return 'Heeft u vanavond iets vreemds gezien of gehoord?';
  }

  function nietsGezien(kies, stijl) {
    var varianten = {
      nerveus: ['Nee… of ja, misschien een deur? Ik weet het niet meer.'],
      kortaf: ['Nee.'],
      berekenend: ['Niets wat ik zeker weet. En ik ga niet gokken.'],
      opschepper: ['Als er iets vreemds was gebeurd, had ik het gemerkt.'],
      charmant: ['Niets bijzonders, helaas. Ik had graag geholpen.'],
      precies: ['Nee. Het was een avond als alle andere.'],
      prater: ['Vreemd? Nou, de verwarming maakte weer van die geluiden, en ergens sloeg een deur. Maar dat gebeurt hier zo vaak.'],
      gewoon: ['Nee, niets bijzonders.']
    };
    return kies(varianten[stijl] || varianten.gewoon);
  }

  /* ---------- Bewijs ---------- */

  function bewijsMoment(soort, naam, ruimte, moment, getuige) {
    if (soort === 'pasjeslog') return 'Het slot van ' + ruimte.de + ' registreert om ' + uur(moment) + ' de pas van ' + naam + '.';
    if (soort === 'camera') return 'Een beveiligingscamera filmt ' + naam + ' om ' + uur(moment) + ' ' + ruimte.in + '.';
    if (soort === 'telefoon') return 'Het belregister laat zien dat ' + naam + ' om ' + uur(moment) + ' belde met de vaste lijn ' + ruimte.in + '.';
    return hoofdletter(getuige) + ' zag ' + naam + ' om ' + uur(moment) + ' ' + ruimte.in + '.';
  }

  function bewijsPeriode(soort, naam, ruimte, van, tot, getuige) {
    if (soort === 'telefoon') return 'Het belregister laat zien dat ' + naam + ' van ' + klok(van) + ' tot ' + uur(tot) + ' belde met de vaste lijn ' + ruimte.in + '.';
    if (soort === 'camera') return 'Een beveiligingscamera laat zien dat ' + naam + ' van ' + klok(van) + ' tot ' + uur(tot) + ' ' + ruimte.in + ' was.';
    return hoofdletter(getuige) + ' zegt dat ' + naam + ' van ' + klok(van) + ' tot ' + uur(tot) + ' ' + ruimte.in + ' was.';
  }

  return {
    hoofdletter: hoofdletter,
    klok: klok,
    uur: uur,
    hij: hij,
    zijn: zijn,
    vul: vul,
    titel: titel,
    inleiding: inleiding,
    heleAvond: heleAvond,
    metPauze: metPauze,
    zagIemand: zagIemand,
    vraagBevestigen: vraagBevestigen,
    niemand: niemand,
    getuigeNoemen: getuigeNoemen,
    vraagWaarRond: vraagWaarRond,
    antwoordPauze: antwoordPauze,
    vraagPlaatsDelict: vraagPlaatsDelict,
    ontkennen: ontkennen,
    vraagSleutel: vraagSleutel,
    uitvlucht: uitvlucht,
    vraagMotief: vraagMotief,
    motiefDader: motiefDader,
    vraagReden: vraagReden,
    reden: reden,
    geenReden: geenReden,
    vraagGezien: vraagGezien,
    nietsGezien: nietsGezien,
    bewijsMoment: bewijsMoment,
    bewijsPeriode: bewijsPeriode
  };
});
