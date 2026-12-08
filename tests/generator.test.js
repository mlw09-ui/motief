/*
 * Tests voor de generator. Draaien met:  node --test tests/
 *
 * Gegenereerde zaken worden alleen op geslaagd/gefaald getest. Meldingen
 * noemen alleen de seed en de soort fout, nooit inhoud van een zaak.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const checker = require('../js/checker/checker.js');
const generator = require('../js/generator/generator.js');
const persoonlijkheid = require('../js/generator/persoonlijkheid.js');
const sjablonen = require('../js/generator/sjablonen.js');

const opties = checker.nodeOpties();
const bouwstenen = {
  plekken: opties.bouwstenen.plekken,
  motieven: JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'bouwstenen', 'motieven.json'), 'utf8'))
};

function gefaaldeRegels(uitslag) {
  return checker.REGELS.filter((r) => uitslag.regels[r] === false);
}

// Alleen de teksten die de speler te zien krijgt.
function zichtbareTeksten(zaak) {
  const t = [zaak.titel, zaak.inleiding];
  zaak.bewijs.forEach((b) => t.push(b.tekst));
  zaak.verklaringen.forEach((v) => {
    v.beweringen.forEach((b) => t.push(b.tekst));
    v.doorvragen.forEach((d) => t.push(d.vraag, d.antwoord));
  });
  return t;
}

test('seeds 1 t/m 50 slagen allemaal voor de checker', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const uitslag = checker.controleer(generator.genereer(seed, bouwstenen), opties);
    assert.ok(uitslag.geslaagd, '#' + seed + ' gefaald: ' + gefaaldeRegels(uitslag).join(', '));
  }
});

test('300 willekeurige seeds slagen voor de checker', () => {
  const rng = generator.maakRng(20261208);
  for (let i = 0; i < 300; i++) {
    const seed = 1 + Math.floor(rng() * 999999);
    const uitslag = checker.controleer(generator.genereer(seed, bouwstenen), opties);
    assert.ok(uitslag.geslaagd, '#' + seed + ' gefaald: ' + gefaaldeRegels(uitslag).join(', '));
  }
});

test('dezelfde seed geeft precies dezelfde zaak', () => {
  for (const seed of [1, 77, 4821, 999999]) {
    const a = JSON.stringify(generator.genereer(seed, bouwstenen));
    const b = JSON.stringify(generator.genereer(seed, bouwstenen));
    assert.ok(a === b, '#' + seed + ' is niet herhaalbaar');
  }
});

test('verschillende seeds geven verschillende zaken', () => {
  const gezien = new Set();
  for (let seed = 1; seed <= 200; seed++) gezien.add(JSON.stringify(generator.genereer(seed, bouwstenen).verklaringen));
  assert.equal(gezien.size, 200);
});

test('id, soort, seed en level kloppen', () => {
  const zaak = generator.genereer(123, bouwstenen);
  assert.equal(zaak.id, 'dienst-123');
  assert.equal(zaak.soort, 'gegenereerd');
  assert.equal(zaak.seed, 123);
  assert.equal(zaak.level, 'agent');
});

test('de dader zit niet altijd op dezelfde plek', () => {
  const tel = {};
  for (let seed = 1; seed <= 300; seed++) {
    const d = generator.genereer(seed, bouwstenen).oplossing.daders[0];
    tel[d] = (tel[d] || 0) + 1;
  }
  assert.equal(Object.keys(tel).length, 3, 'de dader moet over v1, v2 en v3 verdeeld zijn');
  Object.keys(tel).forEach((k) => assert.ok(tel[k] > 50, 'verdeling te scheef'));
});

test('teksten zijn af: geen gaten, hoofdletter aan het begin, leesteken aan het eind', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const zaak = generator.genereer(seed, bouwstenen);
    zichtbareTeksten(zaak).forEach((tekst, i) => {
      assert.ok(!/undefined|null|NaN|[{}]| {2}/.test(tekst), '#' + seed + ' gefaald: tekst ' + i + ' heeft een gat');
      assert.ok(/^[A-ZÀ-Þ‘’“'"]/.test(tekst), '#' + seed + ' gefaald: tekst ' + i + ' begint zonder hoofdletter');
      if (i > 0) assert.ok(/[.?!…’”"]$/.test(tekst), '#' + seed + ' gefaald: tekst ' + i + ' eindigt zonder leesteken');
      assert.ok(!/\b(\w+) \1\b/i.test(tekst), '#' + seed + ' gefaald: tekst ' + i + ' heeft een dubbel woord');
    });
  }
});

test('elke zaak heeft startbewijs en verborgen bewijs', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const zaak = generator.genereer(seed, bouwstenen);
    const vrij = zaak.bewijs.filter((b) => !b.vrijDoor).length;
    assert.ok(vrij >= 1 && vrij < zaak.bewijs.length, '#' + seed + ' gefaald: verdeling startbewijs');
  }
});

test('genereerGeldig vindt een zaak en meldt de seed', () => {
  const uit = generator.genereerGeldig(500, bouwstenen, checker, opties);
  assert.equal(uit.zaak.id, 'dienst-' + uit.seed);
  assert.ok(uit.seed >= 500);
});

test('persoonlijkheid: elke stijl komt terug uit zijn eigen scores', () => {
  const rng = generator.maakRng(42);
  persoonlijkheid.STIJLEN.forEach((stijl) => {
    for (let i = 0; i < 50; i++) {
      const scores = persoonlijkheid.maakScores(rng, stijl);
      const alle = Object.values(scores.bigFive).concat(Object.values(scores.darkTriad));
      alle.forEach((s) => assert.ok(Number.isInteger(s) && s >= 0 && s <= 100, 'score buiten 0–100'));
      assert.equal(persoonlijkheid.stijlVan(scores), stijl);
    }
  });
});

// Sjablonen met verzonnen gegevens (geen zaakinhoud).
test('sjablonen: hij/zij en zijn/haar volgen het geslacht', () => {
  assert.equal(sjablonen.hij({ geslacht: 'm' }), 'hij');
  assert.equal(sjablonen.hij({ geslacht: 'v' }), 'zij');
  assert.equal(sjablonen.zijn({ geslacht: 'm' }), 'zijn');
  assert.equal(sjablonen.zijn({ geslacht: 'v' }), 'haar');
});

test('sjablonen: tijden en invullen', () => {
  assert.equal(sjablonen.klok(21 * 60 + 5), '21.05');
  assert.equal(sjablonen.klok(24 * 60 + 30), '00.30');
  assert.equal(sjablonen.vul('Hallo {naam}.', { naam: 'Testpersoon' }), 'Hallo Testpersoon.');
  assert.throws(() => sjablonen.vul('Hallo {naam}.', {}));
});

test('checker: rollen als objecten in de bouwstenen worden herkend', () => {
  const nep = JSON.parse(fs.readFileSync(path.join(__dirname, 'nepzaken', 'goed.json'), 'utf8'));
  const plek = { misdaden: [nep.misdaad], rollen: nep.verdachten.map((v) => ({ rol: v.rol, ruimte: 'x' })) };
  const eigen = Object.assign({}, opties, { bouwstenen: { plekken: { [nep.locatie]: plek } } });
  assert.equal(checker.controleer(nep, eigen).regels.realistisch, true);

  plek.rollen = plek.rollen.slice(1);
  assert.equal(checker.controleer(nep, eigen).regels.realistisch, false);
});

test('checker: een gegenereerde zaak buiten de bouwstenen faalt op realistisch', () => {
  const nep = JSON.parse(fs.readFileSync(path.join(__dirname, 'nepzaken', 'goed.json'), 'utf8'));
  nep.soort = 'gegenereerd';
  nep.seed = 1;
  const eigen = Object.assign({}, opties, { bouwstenen: { plekken: {} } });
  assert.equal(checker.controleer(nep, eigen).regels.realistisch, false);
});
