# Motief – Bouwplan

## Wat is Motief

Motief is een Nederlandstalige detective-site waarop je leert hoe mensen denken en liegen, en daarna eindeloos zaken oplost. De training is optioneel: je kunt ook meteen zaken doen.

| Onderdeel | Keuze |
| --- | --- |
| Naam | Motief |
| Taal | Nederlands |
| Voor wie | Alleen voor jezelf, donkere inhoud mag |
| Jij | Een naamloze rechercheur |
| Setting | Overal ter wereld, van een dorpje in Zimbabwe tot een juwelier in Dubai; thuisbasis is het bureau in Grauwhaven |
| Misdaden | Meerdere soorten: moord, diefstal, fraude, vermissing, chantage |
| Zaken | Een verhaalcampagne geschreven door Claude Code, plus een eindeloze generator |
| Verhoren | Eerst de verklaring, daarna doorvragen op wat verdacht is |
| Speurwerk | Notitieboek, confronteren met bewijs, tijdlijn, bewijsbord |
| Training | Echt diep (uni-niveau), met spel erbij |
| Moeilijkheid | Levels en rangen |
| Bouwen | Claude Code, op GitHub Pages zoals je andere sites |

Thuisbasis: Grauwhaven, een verzonnen Nederlandse havenstad. Vanuit het bureau daar word je overal ter wereld op zaken gestuurd.

## Stijl: strak dossier

Motief moet voelen als een goede detectiveserie: sfeervoller dan Formulary, rustiger dan Quantum Lab.

| Element | Keuze |
| --- | --- |
| Achtergrond | Antraciet, #1C1F24 |
| Papier (kaarten, dossiers) | Crème, #F2EBDD |
| Tekst op papier | Bijna zwart, #2A2A2A |
| Accent | Donkerrood, #8B1E1E (stempels, het rode touwtje) |
| Gedempt | Grijs, #6B7280 (labels, tijden) |
| Verklaringen en dossiers | Courier Prime, alsof het getypt is |
| Koppen | Source Serif 4 |
| Knoppen en menu's | Inter |

- Kleine details: een stempel OPGELOST bij een gekraakte zaak, polaroids van verdachten als silhouet met initialen, paperclips op bewijs.
- Animaties kort en subtiel: een kaart die openschuift, een stempel die neerkomt.
- Niet doen: neon, explosies, grote XP-balken (te game) of witte zakelijke kaarten (te Formulary).

## Opbouw van de site

Alles begint op **Het Bureau**, de hub met vijf deuren.

1. **De Academie** (optioneel): de training.
   - *Het Brein*: het detective-verhaal waarin je zelf in de biases trapt.
   - *Mensen lezen*: scenes waarin je persoonlijkheid (Big Five + dark triad) en motief herkent.
   - *Leugens*: welke 'leugensignalen' mythes zijn, en wat wél werkt: tegenstrijdigheden en details.
2. **De Campagne**: verhaalzaken van Claude Code, met een rode draad door de zaken heen.
3. **Dienst draaien**: de generator, eindeloze losse zaken.
4. **Dossierkast**: opgeloste zaken, je rang, statistieken en de export/import van je save.
5. **Naslag**: alle biases en persoonlijkheden als opzoekpagina's, die vrijkomen zodra je de training doet.

### Levels en rangen

| Rang | Verdachten | Wat er moeilijker wordt |
| --- | --- | --- |
| Agent | 3 | Alleen de dader liegt, één duidelijke tegenstrijdigheid |
| Rechercheur | 4 | Onschuldigen liegen over hun eigen geheim |
| Inspecteur | 5 | Subtiele leugens en valse sporen |
| Hoofdinspecteur | 6 | Twee daders die elkaar dekken |

Een beschuldiging bestaat uit drie delen: wie, welk motief en welk bewijs. Je krijgt punten per goed onderdeel, en een verkeerde beschuldiging kost punten. Zo stijg je in rang.

## Het zaak-formaat

Elke zaak, of hij nu met de hand geschreven is of gegenereerd, gebruikt exact hetzelfde JSON-formaat. Dit is de belangrijkste beslissing van het project: speler, generator en checker bouwen er allemaal op.

De kern: een verklaring is geen lap tekst, maar een rij losse **beweringen**. Elke bewering heeft naast de zin ook een gestructureerd **feit** (wie, waar, van, tot). Daardoor kan de computer zelf tegenstrijdigheden vinden en een tijdlijn bouwen.

```json
{
  "id": "campagne-01",
  "titel": "Het lege lijstwerk",
  "inleiding": "Grauwhaven, kwart over elf. De telefoon gaat...",
  "soort": "verhaal",
  "seed": null,
  "level": "agent",
  "misdaad": "diefstal",
  "locatie": "Museum aan de Gracht",
  "verdachten": [
    {
      "id": "v1",
      "naam": "Mark de Wit",
      "geslacht": "m",
      "rol": "nachtbewaker",
      "bigFive": { "O": 30, "C": 70, "E": 40, "A": 25, "N": 60 },
      "darkTriad": { "narcisme": 20, "machiavellisme": 75, "psychopathie": 30 },
      "motief": "gokschulden",
      "geheim": null
    }
  ],
  "waarheid": [
    { "van": "22:00", "tot": "22:40", "wie": "v1", "waar": "zaal-3", "wat": "neemt het schilderij mee", "daad": true }
  ],
  "bewijs": [
    { "id": "b1", "soort": "pasjeslog", "tekst": "Pasje van Mark gebruikt bij zaal 3 om 22:05", "feit": { "wie": "v1", "waar": "zaal-3", "van": "22:05", "tot": "22:05" } }
  ],
  "verklaringen": [
    {
      "verdachte": "v1",
      "beweringen": [
        {
          "id": "v1-1",
          "tekst": "Ik zat de hele avond in de meldkamer.",
          "feit": { "wie": "v1", "waar": "meldkamer", "van": "21:00", "tot": "23:00" },
          "klopt": false,
          "liegtOver": "daad",
          "weerlegdDoor": ["b1"]
        }
      ],
      "doorvragen": [
        { "vraag": "Wie kan dat bevestigen?", "antwoord": "Niemand, ik werk alleen.", "nodig": null },
        { "vraag": "Hoe verklaar je dit pasje-log?", "antwoord": "Iemand moet mijn pasje gepakt hebben.", "nodig": "b1" }
      ]
    }
  ],
  "oplossing": { "daders": ["v1"], "motief": "gokschulden", "sleutelbewijs": ["b1"] }
}
```

- `titel` en `inleiding` zijn de naam van de zaak en de briefing die de speler als eerste leest.
- `daad: true` markeert de regels in `waarheid` die de misdaad zelf zijn; daaruit weet de checker waar en wanneer het gebeurde. Andere regels laten `daad` weg.
- `bewijs[].feit` mag `null` zijn voor bewijs zonder plek en tijd, zoals een bankafschrift dat een motief laat zien.
- Tijden zijn `"UU:MM"`. Een zaak speelt op één zaakdag die loopt van 06:00 tot 06:00: tijden vóór 06:00 horen bij de nacht ná de avond (01:30 komt dus na 23:00).
- Het precieze formaat staat als JSON-schema in `data/zaken/schema.json`.
- `liegtOver` is `"daad"` (de dader verbergt de misdaad), `"geheim"` (een onschuldige verbergt iets anders) of `null`.
- `doorvragen` met `nodig` gaat pas open als je dat bewijs hebt; zo werkt confronteren.
- `bewijs[].vrijDoor` (optioneel) zegt hoe je een bewijsstuk verdient. Zonder dit veld ligt het vanaf het begin klaar. Anders is het een lijst met bronnen, waarvan er één genoeg is: een bewijs-id (`"b2"`: komt vrij als je dat bewijsstuk onderzoekt) of een doorvraag als `"v1:0"` (verdachte `v1`, doorvraag 0, tellend vanaf 0; komt vrij als je die vraag stelt). Voorbeeld: `"vrijDoor": ["b2", "v3:1"]`. De checker test dat al het bewijs zo bereikbaar is.
- `seed` is het nummer van een gegenereerde zaak; voor verhaalzaken blijft het `null`.
- Persoonlijkheid zijn scores van 0 tot 100, geen labels.

## De generator

De generator bouwt eerst de waarheid en laat daarna pas iedereen praten. Zo klopt de zaak altijd van binnenuit.

1. Kies een plek ergens ter wereld en daarna een misdaad die daar realistisch is. Elke plek in de bouwstenen weet welke gebouwen, beroepen, namen, bedragen en misdaden er passen: een grachtenpand hoort in Amsterdam, niet in Kaapstad. De schaal hangt af van de mensen en de plek: een boer in een dorp mist geen 500 miljoen, een juwelier in Dubai kan wel voor miljoenen bestolen worden.
2. Maak de verdachten: naam, rol, Big Five- en dark triad-scores, een motief en soms een geheim.
3. Kies de dader (of twee) en bouw de echte tijdlijn.
4. Leg bewijs neer dat stukjes van die waarheid vastlegt: camera, pasjeslog, telefoon, getuige, sporen.
5. Laat iedereen verklaren. Iedereen vertelt de waarheid, behalve waar hij iets te verbergen heeft: de dader zijn daad, een onschuldige zijn geheim.
6. Laat de persoonlijkheid bepalen hoe iemand praat en liegt (tabel hieronder).
7. Voeg op hogere levels valse sporen toe.
8. Zet alles om in zinnen via Nederlandse sjablonen die rekening houden met de/het, hij/zij en werkwoordstijden.
9. Haal de zaak door de checker. Afgekeurd? Dan opnieuw genereren.

Elke zaak krijgt een **seed**: een nummer waarmee je precies dezelfde zaak opnieuw maakt. Is er iets mis met zaak #48213, dan geef je Claude Code alleen dat nummer, zonder dat jij de inhoud hoeft te zien.

### Persoonlijkheid stuurt gedrag

| Hoge score op | Hoe iemand praat en liegt |
| --- | --- |
| Narcisme | Overdrijft zijn eigen rol, wordt fel bij kritiek, liegt om zijn imago |
| Machiavellisme | Kalm en consistent, liegt strategisch, geeft precies genoeg informatie |
| Psychopathie | Charmant en zelfverzekerd, toont weinig spijt, liegt zonder zichtbare spanning |
| Neuroticisme | Nerveus, spreekt zichzelf tegen over kleine dingen, ook als hij onschuldig is |
| Consciëntieusheid | Noemt precieze tijden en details |
| Extraversie | Praat veel en geeft ongevraagd extra informatie |
| Lage vriendelijkheid | Kortaf, wil niet meewerken, maakt zich daardoor verdacht |

De nerveuze onschuldige en de kalme leugenaar zijn bewuste vallen: lichaamstaal bewijst niets, de inhoud wel.

## De checker

De checker test elke zaak automatisch, zodat jij nooit hoeft te spieken. Hij draait op alle verhaalzaken na elke wijziging, en op elke gegenereerde zaak voordat je hem te zien krijgt.

- **Uniek oplosbaar**: met het bewijs en de verklaringen is precies één dader (of één duo) aan te wijzen.
- **Elke leugen van de dader is te ontmaskeren**: hij botst met minstens één bewijsstuk of de bewering van iemand anders.
- **Geen onschuldige wordt de dader**: geen bewijs wijst ten onrechte naar iemand anders.
- **De waarheid klopt**: niemand is op hetzelfde moment op twee plekken.
- **Realistisch**: gebouwen, beroepen, namen, bedragen en de misdaad passen bij de plek en de mensen.
- **Het level klopt**: het aantal denkstappen past bij Agent, Rechercheur, Inspecteur of Hoofdinspecteur.
- **De tekst is af**: geen lege plekken zoals `{naam}` en geen kapotte zinnen.
- **Al het bewijs is bereikbaar**: via `vrijDoor` en `nodig` kun je vanaf het begin elk bewijsstuk en elke doorvraag bereiken, zonder kringetjes.

Claude Code meldt alleen *geslaagd* of *gefaald* met het zaak-id of de seed, nooit de inhoud of de oplossing.

## Mappenstructuur

Gewone HTML, CSS en JavaScript zonder framework, zodat het zonder buildstap op GitHub Pages draait.

```
motief/
├── index.html
├── CLAUDE.md                ← vaste regels voor Claude Code
├── css/
│   ├── basis.css            ← kleuren, letters, layout
│   └── dossier.css          ← papier, stempels, polaroids
├── js/
│   ├── app.js               ← navigatie tussen schermen
│   ├── opslag.js            ← save, export en import
│   ├── zaak/
│   │   ├── speler.js        ← een zaak spelen en beschuldigen
│   │   ├── notitieboek.js
│   │   ├── confronteren.js
│   │   ├── tijdlijn.js
│   │   └── bewijsbord.js
│   ├── generator/
│   │   ├── generator.js
│   │   ├── persoonlijkheid.js
│   │   └── sjablonen.js     ← Nederlandse zinnen
│   ├── checker/
│   │   └── checker.js
│   └── academie/
│       ├── brein.js
│       ├── mensen.js
│       └── leugens.js
├── data/
│   ├── zaken/               ← SPOILERS: nooit openen
│   ├── bouwstenen/          ← namen, locaties, misdaden, bewijssoorten
│   └── academie/            ← biases, persoonlijkheden, bronnen
└── tests/
    └── checker.test.js
```

`CLAUDE.md` is het bestand dat Claude Code bij elke sessie leest. Zet daar de regels in die altijd gelden: Nederlands, het zaak-formaat, de stijl, en nooit oplossingen laten zien.

## Bouwfases

Bouw de zaken eerst en de training daarna: een spelbare zaak houdt je gemotiveerd, en de training wordt beter als je weet wat het spel nodig heeft. Ga pas door naar de volgende fase als de huidige aan zijn "klaar als" voldoet.

1. **Fundament**: `CLAUDE.md`, mappen, stijl, het zaak-formaat en opslag met export/import.
   - Klaar als: een lege Bureau-hub in dossierstijl staat online.
2. **Eerste zaak speelbaar**: één verhaalzaak, verklaringen, doorvragen, notitieboek, confronteren, beschuldigen, plus de checker.
   - Klaar als: je speelt zaak 1 zonder te spieken en de checker keurt hem goed.
3. **Generator v1**: alleen Agent-level, 3 verdachten, één soort leugen, met seeds.
   - Klaar als: 20 gegenereerde zaken op rij komen door de checker en voelen speelbaar.
4. **Tijdlijn, rangen en dossierkast**: punten, rangen, statistieken.
   - Klaar als: je rang blijft bewaard na herladen en na export/import.
5. **Academie: Het Brein**: het biases-verhaal, met bronnen.
   - Klaar als: alle hoofdstukken speelbaar zijn en elke bron te controleren is.
6. **Academie: Mensen lezen en Leugens**: Big Five, dark triad, motieven, en de persoonlijkheidstabel in de generator.
   - Klaar als: je aan gegenereerde verdachten merkt welke persoonlijkheid ze hebben.
7. **Generator: hogere levels**: geheimen, valse sporen, twee daders.
   - Klaar als: alle vier de rangen zaken opleveren die de checker goedkeurt.
8. **Bewijsbord, campagne en afwerking**: het bewijsbord, meer verhaalzaken, de Naslag en details zoals stempels.

Daarna: nieuwe verhaalzaken als "seizoenen" en nieuwe bouwstenen voor de generator.

## Valkuilen

- **Alles in versie 1 willen.** Versie 1 is fase 1 en 2. Nieuwe ideeën komen onderaan dit plan en worden later gebouwd.
- **Zaken los in de code zetten.** Alles gaat via het zaak-formaat. Wil je ervan afwijken, pas dan eerst het formaat aan.
- **Spoilers.** Laat nooit de inhoud van bestanden in `data/zaken/` zien, ook niet in diffs, samenvattingen of foutmeldingen.
- **Kapot Nederlands uit de generator.** Sjablonen houden rekening met de/het, hij/zij en werkwoordstijden; de checker test op lege plekken.
- **Verzonnen bronnen.** In de Academie alleen bekende, controleerbare studies met bron (zoals Kahneman & Tversky).
- **Save kwijt.** localStorage verdwijnt als de browser wordt leeggemaakt; daarom is er export/import.
- **Persoonlijkheid als label.** Altijd scores, nooit "hij IS een psychopaat".
- **Lichaamstaal als bewijs.** Nerveus of rustig zegt niets over schuld. Alleen inhoud, details en tegenstrijdigheden tellen.
