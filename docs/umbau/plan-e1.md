# Plan E1 · Neuer Baukasten

Stand: 18.12.2026, **freigegeben** von Julian am 18.12.2026 (Antworten unten). Grundlage:
[`lastenheft-e1.md`](lastenheft-e1.md), Audit `audit/AUDIT.md` (Branch `audit/2026-12`),
E0 in `master` (PR #61, `ca021cb`).

## Ziel, wie ich es verstehe

Jeder Baustein in `src/muster/` fühlt sich in der Hand an wie eine Platz-1-App, und
weil alle 30 Bildschirme diese Bausteine nutzen, sieht man das ab dem Merge überall,
ohne dass ein Bildschirmablauf sich ändert. Hervorragend ist E1, wenn (1) Julian das
Musterblatt am Telefon bedient und es besser findet als Prototyp A, (2) kein
Bildschirm mehr ein rohes Feld, ein `<select>`, eine px-Schrift oder ein Ziel unter
44 px hat, und (3) der Bildsprache-Test genau das für immer festhält.

## Bestandsaufnahme (gemessen)

| Was | Zahl |
| --- | --- |
| Bausteine in `src/muster/` | 35 Dateien, `tokens.css` 524 Zeilen |
| Meistgenutzte | Kopfzeile 35 Dateien, Blattliste 30, Knopf 24, Schalter 16, Segment 11, AuswahlListe 11 |
| Rohe `<input>` in Bildschirmen | rund 60 in 17 Dateien, meist mit globaler Klasse `.eingabefeld-text` (65 Stellen) |
| `<select>` | 1, in `Einzelauswahl.svelte` (Baustein, nicht Bildschirm) |
| `font-size` in px | 16 Stellen in `.svelte`/`.css`, dazu alle Größen-Tokens |
| Vibration | heute nirgends |

## Reihenfolge und Parallelität

Die Engstellen sind drei Dateien, die jeder Strang anfassen würde: `tokens.css`,
`Musterblatt.svelte`, `tests/bildsprache.test.ts`. Schritt 1 zerlegt sie so, dass
danach jeder Strang nur eigene Dateien schreibt.

Alle Stränge arbeiten gegen einen Sammelbranch `umbau/e1`. `master` bleibt bis zu
Julians Abnahme unberührt; Vercel baut für `umbau/e1` eine Vorschau, auf der Julian
das Musterblatt am Telefon bedient.

### Schritt 1 · Fundament (ein Strang, zuerst)

- Tokens hell nach Lastenheft, Dunkel-Vorschlag mit denselben Kontrastregeln,
  Größen in rem, Radien, Bewegung, Tap-Maße. Alte Token-Namen bleiben als Verweise
  auf die neuen stehen, damit kein Bildschirm bricht.
- Zentrale Zahlformatierung (`Intl.NumberFormat('de-DE')`) mit Tests, rein, ohne Svelte.
- Haptik: eine Funktion `tippen()`, schaltbar, Standard an.
- Musterblatt zerlegt: `Musterblatt.svelte` wird ein Rahmen (hell/dunkel nebeneinander
  umschaltbar), jeder Baustein-Strang bekommt eine eigene Abschnittsdatei.
- `bildsprache.test.ts` zerlegt: Regeln als Liste je Datei, damit Stränge Regeln
  ergänzen, ohne sich zu überschreiben. Neue Regeln: keine px-Schrift, kein
  `<select>` in `bereiche/`, Textschlüssel in `{#each}` (aus E0) bleiben.
- Schrift: Source Serif 4 600 und Source Sans 3 400/600 sind schon installiert.

### Schritt 2 · drei Stränge parallel

| Strang | Bausteine | Eigene Dateien |
| --- | --- | --- |
| A · Eingabe | Feld (Text, Zahl, Datum), Stepper, Wertkachel, Messzeile | neue `Feld`, `Stepper`, `Wertkachel`, `Messzeile`; ersetzt `Parameterkachel`, `IstGegenZiel`, `Suchfeld` im Aussehen |
| B · Ebenen | Sheet, Auswahl, Snackbar, Sortierliste | neue `Sheet`, `Auswahl`, `Snackbar`, `Sortierliste`; ersetzt `AuswahlListe`, `Einzelauswahl`, `Kontextmenue` im Verhalten |
| C · Bedienung und Listen | Knopf, Kopfzeile, Zeile, Schalter, Segment, Chips, Leerzustand | bestehende `Knopf`, `Kopfzeile`, `Blattliste`, `Blattzeile`, `Schalter`, `Segment`, `Chips` neu; `Leerzustand` neu |

Grundsatz: ein ersetzter Baustein behält seine Schnittstelle, wo es geht. Dann wirkt
er ohne Bildschirmänderung überall. Wo nicht, passt der Strang die betroffenen
Bildschirme minimal an und führt sie im PR auf.

Abhängigkeit: Messzeile (A) und Wertkachel (A) öffnen Stepper im Sheet (B). A baut
zuerst Stepper und Feld, B zuerst Sheet; der Einbau „Wertkachel öffnet Sheet“ kommt
in Schritt 3.

### Schritt 3 · Anschluss (ein Strang, zuletzt)

- Rohe Eingabefelder in den 17 Bildschirmen auf `Feld` umstellen.
- Wertkachel → Sheet verdrahten, Einstellung „Vibration beim Tippen“ einbauen.
- Bildsprache-Test schärfen: kein eigenes Eingabefeld außerhalb von `Feld`, keine
  Serif auf Bedienelementen, Mindestmaße in Bausteinen. ALTLASTEN-Liste leer oder
  jede Zeile begründet.
- Doku: `CLAUDE.md`, `docs/ux-regeln.md` auf den neuen Baukasten, `docs/design/`
  als abgelöst markiert.
- Abnahme-Durchlauf: axe-core auf dem Musterblatt, Durchlauf aller sieben
  Bildschirme in 390 × 844 mit Screenshots, web-design-guidelines, `npm test`.
- Ein PR `umbau/e1` → `master`, gemergt erst nach Julians Abnahme.

## Bewusste Abweichungen von bisherigen Regeln

Das Lastenheft hebt einige Festlegungen aus `docs/ux-regeln.md` auf. Ich behandle
das Lastenheft als neuere Entscheidung und passe die Dokumente in Schritt 3 an:
„bewusst kein Bottom Sheet“, „keine Schatten“, harte Kanten (`--radius-feld: 0`),
`AuswahlListe` als zuklappbares Feld. K44 (keine Wischgeste zum Löschen) bleibt:
Wischen schließt nur das Sheet, es löscht nie.

## Entscheidungen (Julian, 18.12.2026)

1. Schritt 2 läuft parallel in drei Threads. Kommt ein Nutzungslimit, werden
   Threads pausiert und später fortgesetzt — nichts abbrechen, nichts neu anfangen.
2. Neue Bausteine ohne heutiges Gegenstück (Stepper, Wertkachel, Messzeile,
   Sheet, Snackbar, Sortierliste, Leerzustand) kommen in E1 nur aufs
   Musterblatt. Ersatzbausteine (Feld, Auswahl, Zeile, Knopf, Kopfzeile,
   Schalter, Segment, Chips) wirken sofort überall.
3. **Kein Mischzustand beim Speichern.** `Feld` kennt zwei Modi: *sofort*
   (speichert beim Verlassen) und *Formular* (liefert nur den Wert). Wo ein
   Bildschirm einen Speichern- oder Anlegen-Knopf hat, läuft das Feld im
   Formularmodus und speichert erst über den Knopf. Der Wechsel auf *sofort*
   kommt je Bildschirm in E5.
4. `Chips` bleibt „Auffälligkeit mit Stärke“, neu kommt `Auswahlchips` für
   Einzel- und Mehrfachauswahl. **Die feste Position gilt für beide** — Audit
   F-35 (gewählte Diagnose-Chips springen an den Anfang) ist in E1 behoben.
5. „Vibration beim Tippen“ ist eine Geräte-Einstellung im localStorage.
6. Aufgehoben: „kein Bottom Sheet“, „keine Schatten“, harte Kanten.
   K44 bleibt: Wischen schließt nur, es löscht nie.
7. Für den Bildschirm-Durchlauf wird ein realistischer Beispielbestand per
   Import eingespielt; die Abnahme beschreibt, wie Julian ihn auf der Vorschau
   lädt. Ist die Vorschau durch Vercel-Login geschützt, wird das vor der
   Abnahme gesagt.
8. Nach E1 stoppen und auf Julians Abnahme warten.

## Stand Schritt 1 · Fundament (erledigt)

- `src/muster/tokens.css`: neue Rollen (`--blatt`, `--feldrand`, `--akzent`,
  `--akzent-flaeche`, `--auf-akzent`, `--gedrueckt`, `--schalter-aus`, `--gut`,
  `--gut-flaeche`, `--achtung`, `--kritisch`, `--kritisch-flaeche`,
  `--snackbar*`, `--schleier`), hell nach Lastenheft, dunkel als Vorschlag.
  Schrift `--fs-titel-gross` · `--fs-abschnitt` · `--fs-text` · `--fs-neben` ·
  `--fs-klein` (rem). Maße `--tap` 44, `--zeile` 52, `--feld-hoehe` 52,
  `--primaer-hoehe` 54, `--icon-kachel` 30, Schalter 51 × 31. Radien `--r-feld`
  14, `--r-karte` 18, `--r-sheet` 24. Bewegung `--druck-skala`, `--t-druck`,
  `--t-sheet`, `--e-sheet`, `--t-snackbar`. Klasse `.druck` für Druck-Feedback.
  Alte Namen bleiben als Verweise. Body ist jetzt Sans.
- `tests/tokens-kontrast.test.ts`: rechnet alle Text- und Grenzkontraste in
  beiden Themes nach.
- `src/domain/zahl.ts`: `zahl()`, `mitEinheit()`, `liesZahl()` (de-DE).
- `src/muster/haptik.svelte.ts`: `tippen()`, `haptik.an`, `haptikSetzen()`;
  Schalter „Vibration beim Tippen“ unter Einstellungen · Verhalten.
- Musterblatt als Rahmen mit Umschalter hell/dunkel (setzt das App-Theme) und
  Abschnittsdateien unter `src/bereiche/musterblatt/`.
- `tests/bildsprache.test.ts` liest Regeln aus `tests/bildsprache/*.ts`,
  prüft jetzt auch `src/muster/`. Neu: keine px-Schrift (alle 15 Stellen
  umgestellt), kein `<select>` in Bildschirmen.

## Schritt 2 · Arbeitsanweisung für alle drei Stränge

Gemeinsam für A, B, C:

- **Basis ist der Branch `umbau/e1`.** Jeder Strang arbeitet auf seinem eigenen
  Branch und öffnet einen PR **nach `umbau/e1`**, nicht nach `master`.
- **Nur die eigenen Dateien schreiben** (Tabelle oben plus): eigener
  Musterblatt-Abschnitt `src/bereiche/musterblatt/<Strang>.svelte`, eigene
  Regeldatei `tests/bildsprache/<strang>.ts`, eigener Block am Ende von
  `tokens.css`. Nicht anfassen: `Musterblatt.svelte`, `Tokens.svelte`,
  `Fachmuster.svelte`, `tests/bildsprache.test.ts`, `basis.ts`, die Rollen
  oben in `tokens.css`, `domain/`, `daten/`.
- **Ersatzbausteine behalten ihre Schnittstelle**, wo es geht. Muss sie sich
  ändern, werden die Aufrufer minimal angepasst (nur die Aufrufzeilen) und im
  PR aufgeführt. Kein Umbau von Bildschirmabläufen.
- **Neue Bausteine** nur aufs Musterblatt, nicht in Bildschirme.
- Werte nur aus Tokens (keine Hexfarben, `tests/tokens.test.ts`), Schrift nur
  `--fs-*`, Tap-Ziele ≥ `--tap`, Zeilen ≥ `--zeile`. Zahlen über
  `domain/zahl.ts`, Vibration über `tippen()` aus `muster/haptik.svelte.ts`,
  Druck-Feedback über die Klasse `.druck` (Zeilen färben sich stattdessen in
  `--gedrueckt`). `prefers-reduced-motion` respektieren.
- **Zustände im Musterblatt**: normal, gedrückt, gewählt, deaktiviert, Fehler,
  leer — je Zustand ein Beispiel mit `<div class="zustand"><span
  class="zustand-name">gedrückt</span>…</div>`. Den gedrückten Zustand zeigt ein
  Vorfahr mit `data-vorschau="gedrueckt"`; Bausteine stylen dafür
  `:active` und `:global([data-vorschau='gedrueckt']) .klasse` gleich.
- Bisherige Beispiele im eigenen Abschnitt durch die neuen ersetzen.
- Barrierefreiheit: jedes Bedienelement hat einen zugänglichen Namen, Fokus
  sichtbar (2 px Akzent), Rollen und `aria-*` korrekt.
- Vor dem PR: `npm test` grün, Musterblatt im 390 × 844-Viewport hell und
  dunkel angesehen, Screenshots im PR.
- Kommentare auf Deutsch, Bezeichner deutsch (Umlaute aufgelöst), Verweise
  auf `docs/umbau/lastenheft-e1.md` statt auf den alten Handoff.

### Strang A · Eingabe

- **Feld** (`muster/Feld.svelte`, neu): Text, Zahl, Datum. Label immer sichtbar
  über dem Feld, 52 px, Rand `--feldrand`, Fokus 2 px Akzent, Einheit im Feld,
  Fehlerzustand mit Satz darunter. Zahlfelder: `inputmode="decimal"`, Anzeige
  und Lesen über `zahl()`/`liesZahl()`. Zwei Modi: `sofort` (ruft
  `onSpeichern(wert)` beim Verlassen, nie mit eigenem Bestätigen-Knopf) und
  `formular` (bindbarer Wert, speichert nichts selbst). Optionale schmale
  Variante für eine Formularzeile (Label links) bleibt möglich, solange das
  Label sichtbar ist.
- **Stepper** (neu): Minus · Wert groß (Serif, tabellarisch) · Plus, Knöpfe
  44 px auf `--akzent-flaeche`, Schrittweite je Wert, Grenzen, gedrückt
  halten wiederholt (beschleunigt), `tippen()` je Schritt, Wert antippen
  öffnet Zifferneingabe (Feld im Zahlmodus an Ort und Stelle).
- **Wertkachel** (neu, Nachfolger von `Parameterkachel`): Label, Wert (Serif,
  tabellarisch), Unterzeile; `onOeffnen`-Ereignis. Das Öffnen des Steppers im
  Sheet verdrahtet Schritt 3 — Strang A liefert nur das Ereignis.
  `Parameterkachel` bekommt das neue Aussehen bei gleicher Schnittstelle.
- **Messzeile** (neu, Nachfolger der Ist-Zeile in `IstGegenZiel`): großer
  Stepper mit Label und Abweichung darunter: „2 g mehr als Ziel“ in
  `--achtung`, „im Rahmen“/„genau im Ziel“ in `--gut`; Formulierung nach
  Größe (mehr/weniger, länger/kürzer). Spielraum-Entscheidung über
  `domain/spielraum.ts` (`pruefeSpielraum`), nicht selbst rechnen (F-46).
- Neues Aussehen bei gleicher Schnittstelle: `IstGegenZiel`, `Werteliste`,
  `Suchfeld`, `DoppelteEinheit`.
- Eigene Dateien: `Feld`, `Stepper`, `Wertkachel`, `Messzeile`,
  `Parameterkachel`, `IstGegenZiel`, `Werteliste`, `Suchfeld`,
  `DoppelteEinheit`; `musterblatt/Eingabe.svelte`; `tests/bildsprache/eingabe.ts`.
- Regeln (eingabe.ts): mindestens „Feld ohne sichtbares Label“ und
  „Zahlfeld ohne inputmode“ in `muster/`. Die Regel „kein eigenes
  Eingabefeld außerhalb von Feld“ kommt in Schritt 3, wenn die Bildschirme
  umgestellt sind.

### Strang B · Ebenen

- **Sheet** (`muster/Sheet.svelte`, neu): von unten (260 ms ease-out),
  Radius 24 oben, Griff in `--schalter-aus`, Titel, Inhalt (scrollbar),
  „Fertig“. Schließen per Wischen nach unten, Tippen auf den Schleier,
  „Fertig“ und Zurück-Taste (Verlaufseintrag, damit die Android-Geste
  schließt statt die Seite zu verlassen — mit `bereiche/navigation.svelte.ts`
  abstimmen, nur lesen/aufrufen, dort nichts umbauen). Fokus bleibt im Sheet
  und kehrt beim Schließen zum Auslöser zurück. `role="dialog"`,
  `aria-modal`, Safe Area unten. Wischen schließt nur, es löscht nie (K44).
- **Auswahl** (neu, ersetzt `AuswahlListe` und `Einzelauswahl` im Verhalten):
  Zeile zeigt Label und aktuellen Wert, Antippen öffnet ein Sheet mit
  Optionen, Radio rechts, `tippen()` bei Wahl, Sheet schließt nach Wahl.
  `AuswahlListe` und `Einzelauswahl` behalten ihre Schnittstelle und nutzen
  innen die neue Auswahl (dann wirkt es sofort in allen Bildschirmen). Die
  Herkunftssymbole (`symbol: 'punkt' | 'ring' | 'gestrichelt'`) bleiben.
- **Snackbar** (neu): unten über der Tab-Leiste, 4 s, optional „Rückgängig“,
  blendet ein (220 ms), `role="status"`. Zentrale Funktion
  `melden({ text, rueckgaengig? })` in `muster/snackbar.svelte.ts` plus eine
  Ausgabestelle. Einbau in die App (Rahmen) und in Bildschirme erst in
  E3/Schritt 3 — in E1 nur Musterblatt.
- **Sortierliste** (neu): Ziehgriff rechts, ziehen mit Finger oder Maus
  (Pointer Events), Nachbarn weichen weich aus, `tippen()` bei jedem
  Platzwechsel, Antippen der Zeile öffnet die Bearbeitung im Sheet, per
  Tastatur sortierbar (zugängliche Alternative). Nur Musterblatt;
  `BausteinListe` im Gussplan bleibt bis E5.
- `Kontextmenue`: neues Aussehen; als Sheet statt Klappmenü, wenn es mit
  gleicher Schnittstelle geht.
- Eigene Dateien: `Sheet`, `Auswahl`, `Snackbar`, `snackbar.svelte.ts`,
  `Sortierliste`, `AuswahlListe`, `Einzelauswahl`, `Kontextmenue`;
  `musterblatt/Ebenen.svelte`; `tests/bildsprache/ebenen.ts`.

### Strang C · Bedienung und Listen

- **Knopf**: Primär (Akzent, 54 px), Sekundär (Rand), Text, Kritisch;
  `.druck`; deaktiviert bleibt lesbar. Bestehende Stufen (`primaer`,
  `sekundaer`, `still`, `kritisch`) behalten ihre Namen.
- **Kopfzeile**: Zurück/Schließen 44 px, großer Serif-Titel, Untertitel in
  `--gedaempft`, rechts optional eine Aktion als Pill („+ Schritt“). Gleiche
  Schnittstelle (35 Aufrufer), neue Teile optional.
- **Zeile** (Nachfolger von `Blattzeile`/`Blattliste`): Icon-Kachel 30 px auf
  `--akzent-flaeche`, Titel, Wert rechts in `--gedaempft`, Pfeil; Trennlinie
  beginnt nach dem Icon; Varianten mit Schalter, Zähler-Badge, Statuspunkt;
  Gruppen mit kleinem Titel darüber; gedrückt = `--gedrueckt`; ≥ 52 px.
  `Blattzeile`/`Blattliste` bekommen das Aussehen bei gleicher Schnittstelle.
- **Schalter**: 51 × 31, an = Akzent, Griff mit Schatten, ganze Zeile bedient,
  `role="switch"` mit `aria-checked`, `tippen()`.
- **Segment**: Bahn `--gedrueckt`, gewählte Option auf `--blatt` mit leichtem
  Schatten, ≥ 44 px, `tippen()`.
- **Chips** (Auffälligkeit mit Stärke) und **Auswahlchips** (neu, Einzel- und
  Mehrfachauswahl): feste Position, Auswählen ändert nur den Zustand, nie die
  Reihenfolge — **F-35 beheben** (heute wandern gewählte Chips nach vorn).
  Gewählt = `--akzent-flaeche`/`--akzent` oder `--akzent`/`--auf-akzent`.
  Sans, nie Serif (F-36). `tippen()`.
- **Leerzustand** (neu): kurzer Satz, was hierher gehört, und eine Aktion.
- `Urteil`: Aussehen an Knopf/Chips angleichen (daneben `--kritisch-flaeche`,
  sehr gut `--gut-flaeche`), `tippen()`. `Kaffeekarte`, `BearbeitenKnopf`,
  `AktivKnopf`, `ChatKnopf`: neues Aussehen, Tap ≥ 44.
- Eigene Dateien: `Knopf`, `Kopfzeile`, `Zeile`, `Blattzeile`, `Blattliste`,
  `Schalter`, `Segment`, `Chips`, `Auswahlchips`, `Leerzustand`, `Urteil`,
  `Kaffeekarte`, `BearbeitenKnopf`, `AktivKnopf`, `ChatKnopf`;
  `musterblatt/Bedienung.svelte`; `tests/bildsprache/bedienung.ts`.
- Regeln (bedienung.ts): mindestens „Serif auf Bedienelement“ in `muster/`
  (Chips, Knöpfe) und eine Mindestmaß-Prüfung (`min-height` ≥ `--tap` bei
  Bedienelementen in Bausteinen, soweit statisch prüfbar).

## Schritt 3 · Anschluss (nach dem Merge aller drei Stränge)

Wie oben, dazu: Eingabefelder in Bausteinen (`Chips`-Freitext, `Suchfeld`,
`Werteliste`, `Parameterkachel`, `AuswahlListe`, `IstGegenZiel`) und in den 17
Bildschirmen auf `Feld` (Formularmodus, wo ein Knopf speichert), Regel „kein
eigenes Eingabefeld außerhalb von Feld“, Zahlen in Bildschirmen über
`domain/zahl.ts` (F-30), Beispielbestand und Abnahme-Durchlauf.

## Stand Schritt 3 · Anschluss und Abnahme-Durchlauf (erledigt, 18.12.2026)

- Alle Eingabefelder in den Bildschirmen laufen über `Feld` (Formularmodus, wo
  ein Knopf speichert; sofort sonst). Einziges rohes `<input>` in `bereiche`:
  der verborgene Dateiwähler in `Backup.svelte`.
- Bildsprache-Regeln gelten für alle Bausteine (Vermerk `@bedienbaustein`
  entfällt), neu: kein rohes Eingabefeld in `bereiche`, Eingaben in `muster`
  nur in Eingabebausteinen, jedes Eingabefeld beschriftet. `ALTLASTEN` leer.
- Musterblatt: Wertkachel öffnet den Stepper im Sheet.
- Zahlen im Bild über `domain/zahl.ts` (Restmengen, Gussplan, Kessel,
  Mahlgrad, Brühgruppe, Übungsquoten).
- Befund Strang B behoben: Zurück auf denselben Pfad (Sheet, Datenblatt)
  lässt Scroll und Seitenübergang stehen.
- Beispielbestand: `docs/umbau/beispielbestand.json`, erzeugt von
  `werkzeuge/beispielbestand.ts`, geprüft von `tests/beispielbestand.test.ts`.
- axe-core (WCAG 2.1 AA) auf Musterblatt und neun Bildschirmen mit
  Beispielbestand, hell und dunkel: 0 Verstöße.
- Screenshots 390 × 844: `docs/umbau/screenshots/abnahme/`.
- Bewusst offen für E5: Serif auf Namen in Karten und Listen (Inhalt, kein
  Bedienelement); Wertkachel ist auf den Bildschirmen noch nicht im Einsatz
  (Parameterkachel bleibt bis E5).
