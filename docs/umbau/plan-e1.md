# Plan E1 · Neuer Baukasten

Stand: 18.12.2026, Vorschlag, **noch nicht freigegeben**. Grundlage:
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

## Offene Fragen

Siehe Thread; Antworten werden hier eingetragen.
