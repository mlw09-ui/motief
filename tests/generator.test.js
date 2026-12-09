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
  if (zaak.slachtoffer) t.push(zaak.slachtoffer.beschrijving);
  zaak.verdachten.forEach((v) => { t.push(v.achtergrond); (v.relaties || []).forEach((r) => t.push(r.tekst)); });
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

test('iedereen vertelt een verhaal van dezelfde vorm', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const zaak = generator.genereer(seed, bouwstenen);
    const n = zaak.verklaringen.map((v) => v.beweringen.length);
    const q = zaak.verklaringen.map((v) => v.doorvragen.length);
    const slot = zaak.verklaringen.map((v) => v.doorvragen.filter((d) => d.nodig !== null).length);
    assert.equal(new Set(n).size, 1, '#' + seed + ' gefaald: aantal beweringen verschilt');
    assert.equal(new Set(q).size, 1, '#' + seed + ' gefaald: aantal doorvragen verschilt');
    assert.equal(new Set(slot).size, 1, '#' + seed + ' gefaald: aantal vragen op slot verschilt');
  }
});

test('elke leugen vraagt minstens twee bewijsstukken', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const zaak = generator.genereer(seed, bouwstenen);
    zaak.verklaringen.forEach((v) => v.beweringen.forEach((b) => {
      if (b.klopt) return;
      assert.ok(checker.kleinsteWeerlegging(zaak, b.feit, 1) > 1, '#' + seed + ' gefaald: leugen in één stap');
    }));
  }
});

test('misdaden, leugens en wendingen komen allemaal voor', () => {
  const gezien = { misdaad: new Set(), leugen: new Set(), tweede: new Set(), wending: new Set() };
  for (let seed = 1; seed <= 500; seed++) {
    const meta = {};
    generator.genereer(seed, bouwstenen, { meta });
    Object.keys(gezien).forEach((k) => gezien[k].add(String(meta[k])));
  }
  ['diefstal', 'fraude', 'chantage', 'moord', 'vermissing'].forEach((m) => assert.ok(gezien.misdaad.has(m), 'misdaad ontbreekt: ' + m));
  ['waar', 'wanneer', 'met'].forEach((m) => assert.ok(gezien.leugen.has(m), 'leugensoort ontbreekt: ' + m));
  ['kent', 'bezit', 'null'].forEach((m) => assert.ok(gezien.tweede.has(m), 'tweede leugen ontbreekt: ' + m));
  ['null', 'beschermt', 'al-weg', 'zelf'].forEach((m) => assert.ok(gezien.wending.has(m), 'wending ontbreekt: ' + m));
});

test('wendingen zitten niet in elke zaak', () => {
  let met = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const meta = {};
    generator.genereer(seed, bouwstenen, { meta });
    if (meta.wending) met++;
  }
  assert.ok(met > 15 && met < 150, 'wendingen: ' + met + ' van 300');
});

test('variatie over 500 seeds: genoeg sjablonen en motieven, geen enkele te vaak', () => {
  const teller = {};
  const motieven = {};
  for (let seed = 1; seed <= 500; seed++) {
    const meta = {};
    generator.genereer(seed, bouwstenen, { teller, meta });
    meta.motieven.forEach((m) => { motieven[m] = (motieven[m] || 0) + 1; });
  }
  sjablonen.BEWERINGSOORTEN.forEach((soort) => {
    assert.ok(sjablonen.ZINNEN[soort].length >= 8, 'te weinig sjablonen voor ' + soort);
    assert.ok(teller[soort], 'sjablonen voor ' + soort + ' nooit gebruikt');
  });
  Object.keys(teller).forEach((familie) => {
    const lijst = teller[familie];
    const totaal = lijst.reduce((a, b) => a + b, 0);
    if (totaal < 40) return;
    const verwacht = totaal / lijst.length;
    assert.ok(Math.max(...lijst) <= verwacht * 2.5, 'sjabloon te vaak gebruikt in ' + familie);
  });
  assert.ok(bouwstenen.motieven.length >= 15, 'minder dan 15 motieven');
  const totaal = Object.values(motieven).reduce((a, b) => a + b, 0);
  const verwacht = totaal / bouwstenen.motieven.length;
  assert.ok(Object.keys(motieven).length >= 15, 'minder dan 15 motieven gebruikt');
  Object.values(motieven).forEach((n) => assert.ok(n <= verwacht * 2, 'een motief komt te vaak voor'));
});

test('het motief staat niet in de briefing', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const uitslag = checker.controleer(generator.genereer(seed, bouwstenen), opties);
    assert.ok(!uitslag.fouten.some((f) => /motief staat al/.test(f.melding)), '#' + seed + ' gefaald: motief in briefing');
  }
});

test('elke zaak heeft een scène, een slachtoffer en mensen met een achtergrond', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const zaak = generator.genereer(seed, bouwstenen);
    assert.ok(zaak.inleiding.split('\n\n').length >= 3, '#' + seed + ' gefaald: inleiding te kort');
    assert.ok(zaak.slachtoffer, '#' + seed + ' gefaald: geen slachtoffer');
    zaak.verdachten.forEach((v) => {
      assert.ok(v.achtergrond, '#' + seed + ' gefaald: geen achtergrond');
      assert.ok(v.relaties && v.relaties.length >= 1, '#' + seed + ' gefaald: geen relaties');
    });
  }
});

test('persoonlijkheid is te horen: een prater praat langer dan een kortaf iemand', () => {
  const lengte = { prater: [], kortaf: [] };
  for (let seed = 1; seed <= 300; seed++) {
    const zaak = generator.genereer(seed, bouwstenen);
    zaak.verdachten.forEach((v) => {
      const stijl = persoonlijkheid.stijlVan(v);
      if (!lengte[stijl]) return;
      const vk = zaak.verklaringen.find((x) => x.verdachte === v.id);
      vk.doorvragen.forEach((d) => lengte[stijl].push(d.antwoord.length));
    });
  }
  const gem = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(gem(lengte.prater) > gem(lengte.kortaf) * 1.3, 'stijl niet te horen');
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

test('confronteren werkt pas met de hele keten', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const zaak = generator.genereer(seed, bouwstenen);
    zaak.verklaringen.forEach((v) => v.beweringen.forEach((b) => {
      if (b.klopt) return;
      const [eerste, tweede] = b.weerlegdDoor;
      assert.ok(!checker.tegenstrijdig(zaak, b, eerste, [eerste]), '#' + seed + ' gefaald: één stuk is al genoeg');
      assert.ok(checker.tegenstrijdig(zaak, b, eerste, [eerste, tweede]), '#' + seed + ' gefaald: de keten werkt niet');
    }));
    zaak.verklaringen.forEach((v) => v.beweringen.forEach((b) => {
      if (!b.klopt) return;
      zaak.bewijs.forEach((bw) => assert.ok(!checker.tegenstrijdig(zaak, b, bw.id, zaak.bewijs.map((x) => x.id)), '#' + seed + ' gefaald: ware bewering lijkt tegenstrijdig'));
    }));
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

test('doorvragen: 1000 seeds, elk antwoord past bij de vraag en elke verwijzing bestaat', () => {
  const fouten = {};
  for (let seed = 1; seed <= 1000; seed++) {
    const uitslag = checker.controleer(generator.genereer(seed, bouwstenen), opties);
    ['antwoord-past', 'verwijzing-bestaat'].forEach((r) => { if (uitslag.regels[r] === false) fouten[r] = (fouten[r] || 0) + 1; });
  }
  assert.deepEqual(fouten, {});
});

test('getuigen bestaan: elke getuige heeft een naam en een eigen verklaring', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const z = generator.genereer(seed, bouwstenen);
    assert.ok(z.getuigen.length >= 1, '#' + seed + ': geen getuigen');
    z.getuigen.forEach((g) => assert.ok(z.bewijs.some((b) => b.getuige === g.id), '#' + seed + ': getuige zonder verklaring'));
  }
});

test('persoonlijkheid wordt getoond, niet aangekondigd', () => {
  const labels = /\b(ik praat|praat graag|stop me|ben (zo )?nerveus|ben zenuwachtig|ik ben (een )?(prater|precies|kortaf|charmant|eerlijk)|zo ben ik)\b/i;
  const stukken = [];
  Object.values(sjablonen.STEM).forEach((s) => stukken.push(...s.voor, ...s.na));
  stukken.forEach((t) => assert.ok(!labels.test(t), 'een stem-zin kondigt een eigenschap aan'));
  for (let seed = 1; seed <= 200; seed++) {
    zichtbareTeksten(generator.genereer(seed, bouwstenen)).forEach((t) => {
      assert.ok(!labels.test(t), '#' + seed + ': een zin kondigt een eigenschap aan');
    });
  }
});
