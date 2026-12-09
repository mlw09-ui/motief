/*
 * Tests voor de save (rangen, migratie, export/import) en de tijdlijn-logica.
 * Draait in Node met een kleine nep-browser (localStorage en window).
 * De tijdlijn wordt getest met de verzonnen nep-zaak tests/nepzaken/goed.json.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function nepBrowser() {
  const opslag = {};
  global.window = {
    localStorage: {
      getItem: (k) => (k in opslag ? opslag[k] : null),
      setItem: (k, v) => { opslag[k] = String(v); },
      removeItem: (k) => { delete opslag[k]; }
    },
    addEventListener: () => {},
    dispatchEvent: () => {},
    Motief: { dom: { el: () => null } }
  };
  global.CustomEvent = function () {};
  for (const f of ['../js/opslag.js', '../js/zaak/tijdlijn.js']) {
    delete require.cache[require.resolve(f)];
    require(f);
  }
  return { M: global.window.Motief, ruw: opslag };
}

test('rangen volgen de punten en zakken nooit', () => {
  const { M } = nepBrowser();
  const o = M.opslag;
  assert.equal(o.rangVoorPunten(0), 'agent');
  assert.equal(o.rangVoorPunten(o.DREMPELS.rechercheur), 'rechercheur');
  assert.equal(o.rangVoorPunten(99999), 'hoofdinspecteur');

  o.wijzig((s) => { s.punten = o.DREMPELS.rechercheur - 50; });
  const r = o.sluitZaak('nep-1', { opgelost: true, punten: 100, keuze: { daders: ['v1'], motief: 'x', bewijs: [] }, soort: 'verhaal', misdaad: 'fraude', level: 'agent', titel: 'Nep', onderdelen: { wie: true, motief: true, bewijs: true } });
  assert.deepEqual(r, { oudeRang: 'agent', nieuweRang: 'rechercheur' });
  assert.equal(o.laad().rang, 'rechercheur');

  // Dezelfde zaak telt geen tweede keer.
  assert.equal(o.sluitZaak('nep-1', { opgelost: true, punten: 100 }), null);

  // Een verkeerde beschuldiging kost punten, maar de rang blijft.
  o.sluitZaak('nep-2', { opgelost: false, punten: -25, soort: 'gegenereerd', misdaad: 'moord', level: 'agent' });
  const s = o.laad();
  assert.equal(s.rang, 'rechercheur');
  assert.equal(s.punten, o.DREMPELS.rechercheur + 50 - 25);
});

test('statistieken tellen zaken, onderdelen, soorten en reeksen', () => {
  const { M } = nepBrowser();
  const o = M.opslag;
  o.sluitZaak('a', { opgelost: true, punten: 100, soort: 'verhaal', misdaad: 'fraude', onderdelen: { wie: true, motief: true, bewijs: false } });
  o.sluitZaak('b', { opgelost: false, punten: -25, soort: 'gegenereerd', misdaad: 'moord', onderdelen: { wie: false, motief: false, bewijs: false } });
  o.sluitZaak('c', { opgelost: true, punten: 75, soort: 'gegenereerd', misdaad: 'moord', onderdelen: { wie: true, motief: false, bewijs: true } });
  const st = o.statistiek(o.laad());
  assert.equal(st.totaal, 3);
  assert.equal(st.opgelost, 2);
  assert.equal(st.onderdelen.wie, 2);
  assert.equal(st.perSoort.gegenereerd.totaal, 2);
  assert.equal(st.perMisdaad.moord.opgelost, 1);
  assert.equal(st.reeks, 1);
  assert.equal(st.besteReeks, 1);
  assert.equal(o.volgendeRang(o.laad()).rang, 'rechercheur');
});

test('een save van versie 3 wordt netjes versie 4', () => {
  const { M } = nepBrowser();
  const oud = {
    app: 'motief', versie: 3, aangemaakt: '2026-01-01T10:00:00.000Z', bijgewerkt: '2026-01-02T10:00:00.000Z',
    rang: 'agent', punten: 450,
    zaken: { 'dienst-7': { status: 'opgelost', punten: 100, datum: '2026-01-02T10:00:00.000Z', keuze: null } },
    lopend: { 'nep-x': { geopend: ['b1'], gevraagd: [], ontmaskerd: [], markeringen: [], notities: '', misslagen: 1 } },
    academie: {}, naslag: []
  };
  const s = M.opslag.controleer(oud);
  assert.equal(s.versie, 4);
  assert.equal(s.zaken['dienst-7'].soort, 'gegenereerd');
  assert.deepEqual(s.lopend['nep-x'].verhoord, []);
  assert.equal(s.lopend['nep-x'].misslagen, 1);
  // 450 punten is genoeg voor Rechercheur: de rang wordt bijgewerkt.
  assert.equal(s.rang, 'rechercheur');
});

test('de rang blijft na export en import', () => {
  const { M } = nepBrowser();
  const o = M.opslag;
  o.wijzig((s) => { s.punten = 1200; s.rang = 'inspecteur'; });
  const export1 = JSON.stringify(o.laad());
  const { M: M2 } = nepBrowser();
  const terug = M2.opslag.controleer(JSON.parse(export1));
  assert.equal(terug.rang, 'inspecteur');
  assert.equal(terug.punten, 1200);
  M2.opslag.bewaar(terug);
  assert.equal(M2.opslag.laad().rang, 'inspecteur');
});

test('tijdlijn: alleen wat gelezen of onderzocht is, en geen markering van botsingen', () => {
  const { M } = nepBrowser();
  const zaak = JSON.parse(fs.readFileSync(path.join(__dirname, 'nepzaken', 'goed.json'), 'utf8'));
  const leeg = M.tijdlijn.bouw(zaak, { verhoord: [], geopend: [], ontmaskerd: [] });
  assert.equal(leeg.rijen.length, 0);

  const een = M.tijdlijn.bouw(zaak, { verhoord: [zaak.verdachten[0].id], geopend: [], ontmaskerd: [] });
  assert.ok(een.rijen.length >= 1);
  assert.ok(een.rijen.every((r) => r.items.every((i) => i.bron === 'verklaring')));
  assert.ok(een.vakken.length >= 1);

  const alles = M.tijdlijn.bouw(zaak, {
    verhoord: zaak.verdachten.map((v) => v.id),
    geopend: zaak.bewijs.map((b) => b.id),
    ontmaskerd: []
  });
  const items = alles.rijen.reduce((n, r) => n + r.items.length, 0);
  assert.ok(items > een.rijen.reduce((n, r) => n + r.items.length, 0));
  assert.ok(alles.rijen.some((r) => r.items.some((i) => i.bron === 'bewijs')));
  // Er is geen veld dat een botsing aanwijst.
  alles.rijen.forEach((r) => r.items.forEach((i) => assert.equal(i.botsing, undefined)));
});

test('tijdlijn: tijden na middernacht komen na de avond', () => {
  const { M } = nepBrowser();
  assert.ok(M.tijdlijn.minuten('01:30') > M.tijdlijn.minuten('23:00'));
  assert.equal(M.tijdlijn.klok(M.tijdlijn.minuten('01:30')), '01:30');
});
