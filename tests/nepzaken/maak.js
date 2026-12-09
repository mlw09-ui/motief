/*
 * Bouwt de nep-zaken voor de tests: goed.json en elke fout-*.json als kopie
 * van goed.json met één bewuste fout. Alles is verzonnen (geen spoilers).
 *
 * Draaien:  node tests/nepzaken/maak.js
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

function goed() {
  return {
    id: 'nep-goed',
    titel: 'Testzaak: de verdwenen nietmachine',
    inleiding: 'Dit is een nep-zaak voor de tests.\n\nOp het testkantoor is de nietmachine uit het archief verdwenen.\n\nDrie collega\'s waren die avond in het gebouw.',
    soort: 'verhaal',
    seed: null,
    level: 'agent',
    misdaad: 'diefstal',
    locatie: 'Testkantoor',
    slachtoffer: {
      naam: 'Testpersoon Sjef',
      geslacht: 'm',
      rol: 'directeur',
      beschrijving: 'De directeur van het testkantoor en de eigenaar van de nietmachine.'
    },
    verdachten: [
      {
        id: 'v1', naam: 'Testpersoon Aart', geslacht: 'm', rol: 'boekhouder',
        bigFive: { O: 40, C: 60, E: 30, A: 35, N: 50 },
        darkTriad: { narcisme: 20, machiavellisme: 60, psychopathie: 20 },
        motief: 'schulden', geheim: null,
        achtergrond: 'Werkt al tien jaar op het testkantoor.',
        relaties: [{ met: 's', tekst: 'Zijn baas.' }, { met: 'v2', tekst: 'Collega.' }]
      },
      {
        id: 'v2', naam: 'Testpersoon Bea', geslacht: 'v', rol: 'kok',
        bigFive: { O: 55, C: 50, E: 70, A: 60, N: 40 },
        darkTriad: { narcisme: 30, machiavellisme: 20, psychopathie: 10 },
        motief: 'jaloezie', geheim: null,
        achtergrond: 'Kookt sinds vorig jaar in de kantine.',
        relaties: [{ met: 's', tekst: 'Haar baas.' }, { met: 'v3', tekst: 'Collega.' }]
      },
      {
        id: 'v3', naam: 'Testpersoon Cas', geslacht: 'm', rol: 'receptionist',
        bigFive: { O: 45, C: 70, E: 50, A: 65, N: 30 },
        darkTriad: { narcisme: 15, machiavellisme: 25, psychopathie: 10 },
        motief: 'wraak', geheim: null,
        achtergrond: 'Zit al twintig jaar achter de balie.',
        relaties: [{ met: 's', tekst: 'Zijn baas.' }, { met: 'v1', tekst: 'Collega.' }]
      }
    ],
    waarheid: [
      { van: '20:00', tot: '21:00', wie: 'v1', waar: 'kantoor', wat: 'werkt aan de boekhouding' },
      { van: '21:00', tot: '21:20', wie: 'v1', waar: 'archief', wat: 'pakt de nietmachine', daad: true },
      { van: '21:20', tot: '23:00', wie: 'v1', waar: 'kantine', wat: 'eet in de kantine' },
      { van: '20:00', tot: '21:30', wie: 'v2', waar: 'kantine', wat: 'kookt' },
      { van: '21:30', tot: '23:00', wie: 'v2', waar: 'receptie', wat: 'brengt eten rond' },
      { van: '20:00', tot: '21:30', wie: 'v3', waar: 'receptie', wat: 'bemant de balie' },
      { van: '21:30', tot: '23:00', wie: 'v3', waar: 'kantoor', wat: 'ruimt het kantoor op' },
      { soort: 'koppeling', kenmerk: 'pas-4471', wie: 'v1', wat: 'pas 4471 is van de boekhouder' },
      { soort: 'koppeling', kenmerk: 'pas-2210', wie: 'v2', wat: 'pas 2210 is van de kok' }
    ],
    bewijs: [
      {
        id: 'b1', soort: 'pasjeslog',
        tekst: 'Pas 4471 is om 21:10 bij het archief gebruikt.',
        feit: { kenmerk: 'pas-4471', waar: 'archief', van: '21:10', tot: '21:10' }
      },
      {
        id: 'b2', soort: 'document',
        tekst: 'Het pasjesregister: pas 4471 is van Aart en pas 2210 van Bea.',
        feit: [
          { soort: 'koppeling', kenmerk: 'pas-4471', wie: 'v1' },
          { soort: 'koppeling', kenmerk: 'pas-2210', wie: 'v2' }
        ],
        vrijDoor: ['v2:0']
      },
      {
        id: 'b3', soort: 'camera',
        tekst: 'De camera filmt Bea om 21:05 in de kantine.',
        feit: { wie: 'v2', waar: 'kantine', van: '21:05', tot: '21:05' }
      },
      {
        id: 'b4', soort: 'getuige',
        tekst: 'Een bezoeker zag Cas van 21:00 tot 21:30 bij de receptie.',
        feit: { wie: 'v3', waar: 'receptie', van: '21:00', tot: '21:30' },
        vrijDoor: ['b3']
      },
      {
        id: 'b5', soort: 'financieel',
        tekst: 'Aart heeft een betalingsachterstand.',
        feit: null,
        vrijDoor: ['v1:1']
      }
    ],
    verklaringen: [
      {
        verdachte: 'v1',
        beweringen: [
          { id: 'v1-1', tekst: 'Van acht tot negen zat ik op het kantoor.', feit: { wie: 'v1', waar: 'kantoor', van: '20:00', tot: '21:00' }, klopt: true, liegtOver: null, weerlegdDoor: [] },
          { id: 'v1-2', tekst: 'Daarna zat ik tot elf uur in de kantine.', feit: { wie: 'v1', waar: 'kantine', van: '21:00', tot: '23:00' }, klopt: false, liegtOver: 'daad', weerlegdDoor: ['b1', 'b2'] }
        ],
        doorvragen: [
          { vraag: 'Wie kan dat bevestigen?', antwoord: 'Niemand, ik was alleen.', nodig: null },
          { vraag: 'Hoe kan je pas dan bij het archief zijn gebruikt?', antwoord: 'Ik ben mijn pas een tijdje kwijt geweest.', nodig: 'v1-2' }
        ]
      },
      {
        verdachte: 'v2',
        beweringen: [
          { id: 'v2-1', tekst: 'Tot half tien stond ik in de kantine te koken.', feit: { wie: 'v2', waar: 'kantine', van: '20:00', tot: '21:30' }, klopt: true, liegtOver: null, weerlegdDoor: [] },
          { id: 'v2-2', tekst: 'Daarna bracht ik eten naar de receptie.', feit: { wie: 'v2', waar: 'receptie', van: '21:30', tot: '23:00' }, klopt: true, liegtOver: null, weerlegdDoor: [] }
        ],
        doorvragen: [
          { vraag: 'Wie houdt de pasjes bij?', antwoord: 'Daar is een register van, ik haal het even.', nodig: null },
          { vraag: 'Klopt dit camerabeeld?', antwoord: 'Ja, dat ben ik.', nodig: 'b3' }
        ]
      },
      {
        verdachte: 'v3',
        beweringen: [
          { id: 'v3-1', tekst: 'Tot half tien zat ik achter de balie.', feit: { wie: 'v3', waar: 'receptie', van: '20:00', tot: '21:30' }, klopt: true, liegtOver: null, weerlegdDoor: [] },
          { id: 'v3-2', tekst: 'Daarna ruimde ik het kantoor op.', feit: { wie: 'v3', waar: 'kantoor', van: '21:30', tot: '23:00' }, klopt: true, liegtOver: null, weerlegdDoor: [] }
        ],
        doorvragen: [
          { vraag: 'Was het druk?', antwoord: 'Er kwam één bezoeker langs.', nodig: null },
          { vraag: 'Herkent u deze bezoeker?', antwoord: 'Ja, die stond een halfuur aan de balie.', nodig: 'b4' }
        ]
      }
    ],
    oplossing: { daders: ['v1'], motief: 'schulden', sleutelbewijs: ['b1', 'b2', 'b5'] }
  };
}

function bewering(z, id) {
  for (const v of z.verklaringen) for (const b of v.beweringen) if (b.id === id) return b;
  throw new Error('onbekende bewering ' + id);
}
function bewijs(z, id) {
  return z.bewijs.find((b) => b.id === id);
}

// Elke fout: een aanpassing op een verse kopie van goed().
const FOUTEN = {
  'fout-formaat': (z) => { delete z.oplossing; },
  'fout-verwijzing': (z) => { bewering(z, 'v1-2').weerlegdDoor = ['b1', 'b99']; },
  'fout-niet-oplosbaar': (z) => { Object.assign(bewijs(z, 'b1').feit, { waar: 'kantoor', van: '20:30', tot: '20:30' }); },
  'fout-twee-mogelijke-daders': (z) => {
    z.bewijs.push({ id: 'b6', soort: 'camera', tekst: 'De camera filmt Cas om 21:15 bij het archief.', feit: { wie: 'v3', waar: 'archief', van: '21:15', tot: '21:15' } });
  },
  'fout-leugen-niet-te-ontmaskeren': (z) => { bewijs(z, 'b1').feit.waar = 'kantine'; },
  'fout-verkeerde-weerlegging': (z) => { bewering(z, 'v1-2').weerlegdDoor = ['b3', 'b2']; },
  'fout-twee-plekken-tegelijk': (z) => { z.waarheid.push({ van: '21:00', tot: '21:20', wie: 'v2', waar: 'receptie', wat: 'staat ook bij de receptie' }); },
  'fout-ware-bewering-klopt-niet': (z) => { bewering(z, 'v2-1').feit.waar = 'archief'; },
  'fout-onschuldige-liegt-over-daad': (z) => {
    Object.assign(bewering(z, 'v2-2'), { feit: { wie: 'v2', waar: 'kantoor', van: '21:30', tot: '23:00' }, klopt: false, liegtOver: 'daad', weerlegdDoor: [] });
  },
  'fout-agent-onschuldige-liegt': (z) => {
    z.verdachten[2].geheim = 'speelt stiekem kaart';
    Object.assign(bewering(z, 'v3-2'), { feit: { wie: 'v3', waar: 'kantine', van: '21:30', tot: '23:00' }, klopt: false, liegtOver: 'geheim', weerlegdDoor: [] });
  },
  'fout-level': (z) => { z.level = 'rechercheur'; },
  'fout-motief': (z) => { z.oplossing.motief = 'jaloezie'; },
  'fout-realistisch': (z) => { z.verdachten[2].naam = z.verdachten[1].naam; },
  'fout-tekst': (z) => { bewering(z, 'v2-1').tekst = 'Tot half tien stond {naam} in de kantine.'; },
  'fout-bewijs-onbereikbaar': (z) => { bewijs(z, 'b4').vrijDoor = ['b5']; bewijs(z, 'b5').vrijDoor = ['b4']; },
  'fout-vrijdoor-verwijzing': (z) => { bewijs(z, 'b4').vrijDoor = ['b99']; },
  'fout-geen-startbewijs': (z) => { z.bewijs.forEach((b) => { if (b.id !== 'b2') b.vrijDoor = ['v2:0']; }); },
  'fout-leugen-in-een-stap': (z) => { bewijs(z, 'b1').feit = { wie: 'v1', waar: 'archief', van: '21:10', tot: '21:10' }; },
  'fout-vorm-verraadt-dader': (z) => {
    z.verklaringen[0].beweringen.push({ id: 'v1-3', tekst: 'Om half negen zat ik zeker op het kantoor.', feit: { wie: 'v1', waar: 'kantoor', van: '20:30', tot: '20:30' }, klopt: true, liegtOver: null, weerlegdDoor: [] });
  },
  'fout-motief-in-briefing': (z) => { z.inleiding += ' Iedereen weet dat er op het kantoor schulden zijn.'; },
  'fout-liegende-getuige-niet-weerlegd': (z) => {
    z.bewijs.push({ id: 'b6', soort: 'getuige', tekst: 'Een bezorger zegt dat hij Bea om 20:30 op het kantoor zag.', feit: { wie: 'v2', waar: 'kantoor', van: '20:30', tot: '20:30' }, klopt: false });
  },
  'fout-zinsoort-verraadt-dader': (z) => { bewering(z, 'v1-2').onderwerp = 'wanneer'; },
  'fout-nodig-onbekende-bewering': (z) => { z.verklaringen[1].doorvragen[1].nodig = 'v2-9'; },
  'fout-antwoord-past-niet': (z) => { Object.assign(z.verklaringen[0].doorvragen[0], { soort: 'janee', antwoordSoort: 'persoon' }); },
  'fout-verwijst-naar-niemand': (z) => { z.verklaringen[0].doorvragen[0].verwijst = ['g9']; }
};

function schrijf(naam, zaak) {
  fs.writeFileSync(path.join(__dirname, naam + '.json'), JSON.stringify(zaak, null, 2) + '\n');
}

if (require.main === module) {
  schrijf('goed', goed());
  for (const [naam, pas] of Object.entries(FOUTEN)) {
    const z = goed();
    pas(z);
    schrijf(naam, z);
  }
  console.log('Nep-zaken geschreven: 1 goed, ' + Object.keys(FOUTEN).length + ' fout.');
}

module.exports = { goed, FOUTEN };
