/*
 * Tests voor de checker. Draaien met:  node --test tests/
 *
 * De nep-zaken in tests/nepzaken/ zijn verzonnen testzaken (geen spoilers).
 * Elke fout-*.json is een kopie van goed.json met één bewuste fout.
 * Echte zaken uit data/zaken/ worden alleen op geslaagd/gefaald getest;
 * hun inhoud komt nooit in de testuitvoer.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const checker = require('../js/checker/checker.js');

const NEP = path.join(__dirname, 'nepzaken');
const opties = checker.nodeOpties();

function laadNep(naam) {
  return JSON.parse(fs.readFileSync(path.join(NEP, naam + '.json'), 'utf8'));
}

function gefaaldeRegels(uitslag) {
  return checker.REGELS.filter((r) => uitslag.regels[r] === false);
}

test('het schema is geldige JSON en beschrijft een zaak', () => {
  assert.equal(opties.schema.type, 'object');
  for (const veld of ['id', 'titel', 'inleiding', 'verdachten', 'waarheid', 'bewijs', 'verklaringen', 'oplossing']) {
    assert.ok(opties.schema.required.includes(veld), 'verplicht veld ontbreekt in schema: ' + veld);
  }
});

test('de goede nep-zaak slaagt voor alle regels', () => {
  const uitslag = checker.controleer(laadNep('goed'), opties);
  assert.deepEqual(uitslag.fouten, []);
  assert.equal(uitslag.geslaagd, true);
});

// Per nep-zaak: welke regels in elk geval moeten falen.
const VERWACHT = {
  'fout-formaat': ['formaat'],
  'fout-verwijzing': ['formaat'],
  'fout-niet-oplosbaar': ['uniek-oplosbaar'],
  'fout-twee-mogelijke-daders': ['uniek-oplosbaar', 'geen-valse-dader'],
  'fout-leugen-niet-te-ontmaskeren': ['leugens-ontmaskerbaar'],
  'fout-verkeerde-weerlegging': ['leugens-ontmaskerbaar'],
  'fout-twee-plekken-tegelijk': ['waarheid-klopt'],
  'fout-ware-bewering-klopt-niet': ['waarheid-klopt'],
  'fout-onschuldige-liegt-over-daad': ['geen-valse-dader'],
  'fout-agent-onschuldige-liegt': ['level-klopt'],
  'fout-level': ['level-klopt'],
  'fout-motief': ['uniek-oplosbaar'],
  'fout-realistisch': ['realistisch'],
  'fout-tekst': ['tekst-af'],
  'fout-bewijs-onbereikbaar': ['bewijs-bereikbaar'],
  'fout-vrijdoor-verwijzing': ['formaat'],
  'fout-geen-startbewijs': ['bewijs-bereikbaar']
};

test('er is voor elke nep-zaak een verwachting, en andersom', () => {
  const bestanden = fs.readdirSync(NEP)
    .filter((f) => f.startsWith('fout-') && f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''))
    .sort();
  assert.deepEqual(bestanden, Object.keys(VERWACHT).sort());
});

for (const [naam, regels] of Object.entries(VERWACHT)) {
  test('de checker keurt ' + naam + ' af op ' + regels.join(' en '), () => {
    const uitslag = checker.controleer(laadNep(naam), opties);
    assert.equal(uitslag.geslaagd, false);
    const gefaald = gefaaldeRegels(uitslag);
    for (const regel of regels) {
      assert.ok(gefaald.includes(regel), 'regel ' + regel + ' had moeten falen, gefaald: ' + gefaald.join(', '));
    }
  });
}

test('een fout formaat slaat de andere regels over in plaats van te crashen', () => {
  const uitslag = checker.controleer(laadNep('fout-formaat'), opties);
  assert.equal(uitslag.regels.formaat, false);
  assert.equal(uitslag.regels['uniek-oplosbaar'], null);
});

test('zonder schema faalt het formaat', () => {
  const uitslag = checker.controleer(laadNep('goed'), {});
  assert.equal(uitslag.regels.formaat, false);
});

test('rommel in plaats van een zaak geeft een nette afkeuring', () => {
  for (const rommel of [null, 42, 'tekst', [], {}]) {
    const uitslag = checker.controleer(rommel, opties);
    assert.equal(uitslag.geslaagd, false);
    assert.equal(uitslag.regels.formaat, false);
  }
});

test('realistisch: met bouwstenen keurt hij een misdaad af die niet bij de plek past', () => {
  const zaak = laadNep('goed');
  const metBouwstenen = Object.assign({}, opties, {
    bouwstenen: { plekken: { Testkantoor: { misdaden: ['fraude'] } } }
  });
  const uitslag = checker.controleer(zaak, metBouwstenen);
  assert.ok(gefaaldeRegels(uitslag).includes('realistisch'));
});

test('realistisch: een gegenereerde zaak op een onbekende plek faalt', () => {
  const zaak = laadNep('goed');
  zaak.soort = 'gegenereerd';
  zaak.seed = 12345;
  const uitslag = checker.controleer(zaak, Object.assign({}, opties, { bouwstenen: { plekken: {} } }));
  assert.equal(uitslag.naam, '#12345');
  assert.ok(gefaaldeRegels(uitslag).includes('realistisch'));
});

test('tijden na middernacht horen bij dezelfde zaakdag', () => {
  const zaak = laadNep('goed');
  // Schuif de hele avond vier uur op, zodat alles over middernacht loopt.
  const schuif = (t) => {
    const [u, m] = t.split(':').map(Number);
    return String((u + 4) % 24).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  };
  const verschuif = (f) => { if (f) { f.van = schuif(f.van); f.tot = schuif(f.tot); } };
  zaak.waarheid.forEach(verschuif);
  zaak.bewijs.forEach((b) => verschuif(b.feit));
  zaak.verklaringen.forEach((v) => v.beweringen.forEach((b) => verschuif(b.feit)));
  zaak.bewijs.forEach((b) => { b.tekst = b.tekst.replace(/\d\d:\d\d/g, schuif); });
  zaak.verklaringen.forEach((v) => v.doorvragen.forEach((d) => { d.vraag = d.vraag.replace(/\d\d:\d\d/g, schuif); }));
  const uitslag = checker.controleer(zaak, opties);
  assert.deepEqual(uitslag.fouten, []);
});

test('vrijDoor: bewijs komt vrij door onderzoek of door een doorvraag', () => {
  const zaak = laadNep('goed');
  const begin = checker.vrijBewijs(zaak, [], []);
  assert.ok(!begin.includes('b3') && !begin.includes('b4'), 'verdiend bewijs ligt al klaar');
  assert.ok(checker.vrijBewijs(zaak, ['b2'], []).includes('b3'), 'onderzoek maakt geen bewijs vrij');
  assert.ok(checker.vrijBewijs(zaak, [], ['v1:0']).includes('b4'), 'een doorvraag maakt geen bewijs vrij');
  const alles = checker.bereikbaar(zaak);
  assert.equal(alles.geopend.length, zaak.bewijs.length);
});

test('meldingen bevatten geen inhoud van de zaak', () => {
  const zaak = laadNep('fout-twee-mogelijke-daders');
  const uitslag = checker.controleer(zaak, opties);
  const tekst = JSON.stringify(uitslag.fouten);
  for (const v of zaak.verdachten) {
    assert.ok(!tekst.includes(v.naam), 'een naam lekt in de meldingen');
    assert.ok(!tekst.includes('"' + v.id + '"') && !new RegExp('\\b' + v.id + '\\b').test(tekst), 'een verdachte-id lekt in de meldingen');
  }
  assert.ok(!tekst.includes(zaak.oplossing.motief), 'het motief lekt in de meldingen');
});

// Echte zaken: alleen geslaagd of gefaald, met het zaak-id. Nooit de inhoud.
for (const pad of checker.verhaalzaakBestanden()) {
  const id = path.basename(pad, '.json');
  test('zaak ' + id + ' slaagt voor de checker', () => {
    const uitslag = checker.controleerBestand(pad, opties);
    const gefaald = gefaaldeRegels(uitslag);
    assert.ok(uitslag.geslaagd, id + ': gefaald (' + gefaald.join(', ') + ')');
  });
}
