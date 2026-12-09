# Motief – vaste regels voor Claude Code

Motief is een Nederlandstalige detective-site in gewone HTML, CSS en JavaScript, zonder framework en zonder buildstap, gehost op GitHub Pages. Het volledige plan staat in `PLAN.md`; lees dat bij twijfel. Bouw fase voor fase (zie "Bouwfases" in `PLAN.md`) en begin pas aan de volgende fase als de gebruiker daarom vraagt.

## 1. Geen spoilers (belangrijkste regel)

De gebruiker speelt de zaken zelf. Laat de gebruiker **nooit** de inhoud of de oplossing van een zaak zien.

- Dat geldt voor alles wat de gebruiker te zien krijgt: antwoorden, samenvattingen, foutmeldingen, logregels, testuitvoer, commitberichten, PR-teksten, diffs en codecommentaar.
- Inhoud van een zaak is onder meer: namen en rollen van verdachten, motieven, geheimen, de locatie, verklaringen, doorvraag-antwoorden, bewijs, de tijdlijn (`waarheid`) en de `oplossing`.
- Bestanden in `data/zaken/` mag je lezen en schrijven om je werk te doen, maar citeer ze niet en toon er geen diff van. Voer geen commando's uit die hun inhoud naar het scherm schrijven.
- Meld over een zaak alleen **geslaagd** of **gefaald**, met het zaak-id (bijv. `campagne-01`) of de seed (bijv. `#48213`). Mag de gebruiker weten wat er mis is, beschrijf dan alleen de soort fout zonder inhoud, bijvoorbeeld "gefaald: regel 'uniek oplosbaar'".
- Foutmeldingen in de code (checker, generator, speler) volgen dezelfde regel: id of seed plus de naam van de geschonden regel, nooit namen, zinnen of de oplossing.
- Ook in de site zelf verschijnt de oplossing pas nadat de speler heeft beschuldigd.

## 2. Alles in het Nederlands

- Alle tekst op de site is Nederlands: knoppen, menu's, meldingen, zaken en training.
- Code gebruikt Nederlandse namen waar dat natuurlijk is (`opslag.js`, `laad()`, `verdachten`), net als het zaak-formaat.
- Schrijf ook je antwoorden aan de gebruiker in het Nederlands.
- Gegenereerde zinnen moeten kloppen: de/het, hij/zij en werkwoordstijden. Geen lege plekken zoals `{naam}`.

## 3. Het zaak-formaat

Elke zaak, met de hand geschreven of gegenereerd, gebruikt exact het JSON-formaat uit `PLAN.md` ("Het zaak-formaat"). Speler, generator en checker bouwen er allemaal op.

- Het precieze formaat staat als JSON-schema in `data/zaken/schema.json`; dat schema en `PLAN.md` blijven altijd gelijk.
- Velden: `id`, `titel`, `inleiding`, `soort` (`verhaal` of `gegenereerd`), `seed` (`null` bij verhaalzaken), `level` (`agent`, `rechercheur`, `inspecteur`, `hoofdinspecteur`), `misdaad`, `locatie`, `verdachten`, `waarheid`, `bewijs`, `verklaringen`, `oplossing`.
- In `waarheid` hebben de regels van de misdaad zelf `"daad": true`.
- Tijden zijn `"UU:MM"` op één zaakdag van 06:00 tot 06:00 (01:30 komt na 23:00).
- Een verklaring is een rij losse **beweringen**, elk met een gestructureerd `feit` (`wie`, `waar`, `van`, `tot`), plus `klopt`, `liegtOver` (`"daad"`, `"geheim"` of `null`) en `weerlegdDoor`.
- `doorvragen` met `nodig` opent pas als de speler dat bewijsstuk heeft (confronteren).
- Feiten zijn `plek` (met optioneel `met`), `kent`, `bezit` of `koppeling`; een feit kan een `kenmerk` (spoor) hebben in plaats van `wie`, dat pas via een koppeling een persoon wordt. `bewijs[].feit` mag een lijst zijn (register). `klopt: false` alleen bij een liegende getuige.
- Optioneel: `slachtoffer` (in feiten `"s"`), en per verdachte `achtergrond` en `relaties`; gegenereerde zaken hebben ze altijd. Het motief staat nooit in de briefing.
- `weerlegdDoor` = de stukken die samen weerleggen. Geen leugen mag met één bewijsstuk te ontmaskeren zijn (regel `redeneerketen`: Agent 2, Rechercheur 3, Inspecteur 3, Hoofdinspecteur 4). `doorvraag.nodig` mag ook een bewerings-id zijn (opent na ontmaskeren).
- De dader mag niet te herkennen zijn aan de vorm van zijn verhaal (regel `geen-verraad`).
- Doorvragen hebben (bij gegenereerde zaken altijd) `soort` en `antwoordSoort`; het antwoord beantwoordt eerst de vraag (regel `antwoord-past`). `verwijst` noemt de personen in het antwoord; die moeten bestaan: een verdachte, `s` of een getuige uit `getuigen` met een eigen verklaring in het bewijs (regel `verwijzing-bestaat`).
- Persoonlijkheid toon je in gedrag (uitweiden, zichzelf verbeteren, kortaf), nooit met een aankondiging als "ik praat graag".
- `bewijs[].vrijDoor` (optioneel): lijst met bronnen waardoor een bewijsstuk vrijkomt, een bewijs-id (`"b2"`, onderzoeken) of een doorvraag (`"v1:0"`, stellen). Zonder dit veld ligt het bewijs vanaf het begin klaar. De checker-regel `bewijs-bereikbaar` test dat alles te bereiken is.
- In de speler heeft de speler per zaak 3 geloofwaardigheid; een confrontatie zonder echte tegenstrijdigheid kost 1. Bij 0 kan hij alleen nog beschuldigen.
- Persoonlijkheid is altijd een score van 0 tot 100 (Big Five: `O C E A N`; dark triad: `narcisme`, `machiavellisme`, `psychopathie`), nooit een label.
- Zet geen zaken los in de code. Moet het formaat anders, pas dan eerst `PLAN.md` en deze regels aan.
- Elke zaak moet door de checker (zie "De checker" in `PLAN.md`) voordat de speler hem ziet.

## Checker en tests

- `node js/checker/checker.js` controleert alle verhaalzaken in `data/zaken/` en meldt per zaak alleen `geslaagd` of `gefaald (regels)`. Met `--uitleg` komen de meldingen erbij; die noemen alleen de soort fout, nooit inhoud.
- `node --test tests/` draait de tests: nep-zaken in `tests/nepzaken/` (verzonnen, geen spoilers) en alle verhaalzaken op geslaagd/gefaald.
- Draai beide na elke wijziging aan een zaak, de checker of het schema.
- De speler test je in de browser met `tests/nepzaken/goed.json` (via `Motief.speler.speel(zaak, { schema })`). Echte zaken test je alleen met tellingen en ja/nee-uitkomsten: geen screenshots, `read_page`, `get_page_text` of `navigate` naar `#zaak/<echte-id>`, want die tonen inhoud of de titel.
- `tests/generator.test.js` laat honderden seeds door de checker gaan en test herhaalbaarheid, taal en persoonlijkheid. Meldingen noemen alleen de seed en de soort fout. Draai de tests na elke wijziging aan de generator, sjablonen of bouwstenen.
- Gegenereerde zaken (`#zaak/dienst-<seed>`) zijn echte zaken: test ze alleen met tellingen en ja/nee-uitkomsten, net als verhaalzaken.
- Nep-zaken worden gemaakt door `node tests/nepzaken/maak.js`. Nieuwe fout-nep-zaak? Voeg hem toe aan `FOUTEN` in `maak.js`, draai het script en voeg de verwachte regel toe aan `VERWACHT` in `tests/checker.test.js`.

## 4. Stijl: strak dossier

Een goede detectiveserie: sfeervol en rustig.

| Element | Waarde |
| --- | --- |
| Achtergrond | Antraciet `#1C1F24` |
| Papier (kaarten, dossiers) | Crème `#F2EBDD` |
| Tekst op papier | Bijna zwart `#2A2A2A` |
| Accent (stempels, rode touwtje) | Donkerrood `#8B1E1E` |
| Gedempt (labels, tijden) | Grijs `#6B7280` |
| Verklaringen en dossiers | Courier Prime |
| Koppen | Source Serif 4 |
| Knoppen en menu's | Inter |

- De kleuren staan als CSS-variabelen in `css/basis.css`; gebruik die variabelen, geen losse kleurcodes.
- Details: stempels (OPGELOST, BINNENKORT), polaroids van verdachten als silhouet met initialen, paperclips op bewijs.
- Animaties kort en subtiel (een kaart die openschuift, een stempel die neerkomt) en uit bij `prefers-reduced-motion`.
- Niet doen: neon, explosies, grote XP-balken, witte zakelijke kaarten.

## 5. Inhoud

- Lichaamstaal is nooit bewijs; alleen inhoud, details en tegenstrijdigheden tellen.
- In de Academie alleen bekende, controleerbare studies met bron. Verzin geen bronnen.

## 6. Techniek

- Gewone `<script>`-bestanden (geen ES-modules, geen bundler), zodat de site ook werkt als `index.html` los wordt geopend. Alles hangt onder het globale object `window.Motief`.
- Voortgang staat in `localStorage` via `js/opslag.js` (sleutel `motief.save`). Andere code leest en schrijft de save alleen via `Motief.opslag`, niet rechtstreeks.
- Rangen volgen de punten (drempels in `opslag.js`) en zakken nooit; zaken afsluiten gaat via `Motief.opslag.sluitZaak`.
- Verhoog `VERSIE` in `opslag.js` en schrijf een migratie als de vorm van de save verandert, zodat oude exports blijven werken.
- Lege mappen hebben een `.gitkeep`, zodat Git ze bewaart.
