# Annahmen E5 + E6 · Bildschirme, Look und Bestellung

Wo das Lastenheft (`lastenheft-e5-e6.md`) offen war, habe ich die
naheliegendste Annahme getroffen und gebaut, statt zu fragen. Je Annahme:
**was**, **warum**, **wie man es später ändert**. Danach die Prüfung gegen die
Web Interface Guidelines (`datei:zeile`), die offenen Fragen und die Liste
aller neuen und geänderten Texte zum Gegenlesen (Lastenheft 2, Barista-Sprache).

Stand: 19.12.2026, Branch `claude/project-thread-zrk1yn`. E5 und E6 liegen in
einem PR: E6 hängt am Startbildschirm aus E5 (Karten 5.3/5.4, „Für mehrere“),
getrennt hätte der erste PR einen Knopf ohne Ziel gehabt.

---

## Look (Lastenheft 2)

**A1 · Primärfläche ist eine eigene Token-Rolle** (`--primaer`,
`--auf-primaer`), in beiden Themes. Hell bleibt farblich gleich (`#8b4a26` /
`#fff8f1`, die bisherigen Werte), Dunkel bekommt `#9c5a33` / `#fff3e8`.
`--fuellung`, `--auf-fuellung` und `--schalter-an` zeigen jetzt auf die
Primärfläche, damit alte Stellen ohne Umbau mitziehen. Knopf „primaer“,
starke Chips und Schalter „an“ nutzen die neue Rolle. *Ändern:*
`src/muster/tokens.css`, Abschnitt Rohfarben.

**A2 · Kontrasttest** um drei Paare erweitert: Schrift auf Primärfläche
(≥ 4,5:1), Primärfläche gegen Blatt und gegen Grund (≥ 3:1, Nicht-Text-Kontrast
eines Knopfs). Beide Themes. `tests/tokens-kontrast.test.ts`.

**A3 · „Weniger Kupfer“ wird geprüft, nicht nur gebaut:** neue Regel in
`tests/bildsprache/basis.ts` — eine `Zeile`/`Blattzeile` mit Chevron darf
nicht `akzent` sein. Akzent bleibt für Aktionen ohne Chevron („Datei
exportieren“, „+ Packung“). Gegenprobe in `tests/bildsprache-regeln.test.ts`.

**A4 · Navigationsleiste Variante a** mit eigenen Tokens (`--fs-navigation`
0,75 rem, `--gw-navigation` 500/700, Kapsel 56 × 32, Tab ≥ 56 px). Aktiver Tab
trägt `aria-current="page"`.

**A5 · Knöpfe groß, geprüft in beide Richtungen.** Die Regel in `basis.ts`
gilt jetzt für `src/bereiche` und `src/muster` und schlägt bei kleinem
Anfangsbuchstaben an; die E4-Ausnahmeliste ist weg. 82 Knopftexte umgestellt,
dazu Texte in Ternären und Kontextmenüs, die der Test nicht sieht
(„Löschen“, „Neu als Kopie“, „Verbinden“ …). Gegenprobe in
`tests/bildsprache-regeln.test.ts`. `docs/ux-regeln.md` angepasst.

**A6 · Orange Hervorhebungssätze** in der Aromaschule entfallen (Einordnungs-
und Zielfrequenzsatz). Der Zielfrequenz-Hinweis lebt als Unterzeile der
Kachel „Diese Woche“ weiter („Ziel anpassen?“ statt „Ziel ändern“).

## Stern (Lastenheft 3)

**A7 · Ein Baustein `muster/SternKnopf.svelte`** für Shotblatt und Erfassung:
44 px rund, an = Akzent-Fläche mit gefülltem Stern, gesperrt = gestrichelter
Rand (nie halbe Deckkraft), Tippen im gesperrten Zustand meldet „Den Stern
gibt es nur bei „Passt““. Logik in `bereiche/shotAktionen.ts::sternUmschalten`.

**A8 · Wechsel von „Passt“ auf „Daneben“ nimmt den Stern weg**, der Wechsel
zurück setzt ihn nicht wieder (wie E4). In der Erfassung erscheint der Knopf
erst, wenn der Shot mit „Passt“ gespeichert ist.

## Startbildschirm (4.1)

**A9 · Einstellung `startbildschirm`** (`'naechster' | 'bar'`, optional,
Standard „Mein nächster Kaffee“), Umschalter unter Einstellungen →
Darstellung. `domain/start.ts::startbildschirmVon` mit Tests.

**A10 · Code getrennt:** `bar/Bar.svelte` ist nur noch der Rahmen (Kopf,
Bestellung läuft, Bewertungskarte, Hinweise, Kennzahlen); die Varianten sind
`bar/StartNaechster.svelte` und `bar/StartBar.svelte`, der gemeinsame
Schnellweg steckt in `bar/Schnellweg.svelte`. Fällt eine Variante weg, wird
eine Datei gelöscht und eine Zeile in `Bar.svelte`.

**A11 · „Mein nächster Kaffee“ rechnet mit dem bestehenden Ranking**
(`rangiereGetraenke`, Decay K12) und der zuletzt genommenen Bohne über die
letzten 20 eigenen Positionen (`domain/start.ts::naechsteKandidaten`). Die
Marke „6 von 7 zuletzt“ nennt, wie oft genau diese Kombination in dem Fenster
vorkam. Nichts Neues erfunden.

**A12 · Zwei-Tap-Pfad in „Mein nächster Kaffee“:** App auf → „Passt“ auf der
Karte bucht den Shot mit den Rezeptwerten (wie der Schnellweg, Werte als
vorausgefüllt markiert). „Daneben“ bucht ebenso und öffnet das Shot-Blatt mit
den Chips und „Vorschlag holen“ (E4-Dial-in). „Werte anpassen“ führt in die
volle Erfassung. In der Variante „Bar“ bleibt der Weg wie bisher (Kachel →
Erfassung → Urteil). Beide: zwei Taps bis zum Urteil.

**A13 · Variante „Bar“:** vier Kacheln, darunter „Getränk wählen“ als
Hauptaktion; das Blatt zeigt alle aktiven Getränke in Ranking-Reihenfolge.

## Einstellungen (4.2)

**A14 · Gruppen ohne Symbole.** Das Artboard zeigt keine; die Zeilen tragen
Wert rechts und Chevron. „Vibration beim Tippen“ wanderte von „Verhalten“
nach Darstellung (es ist eine Geräteeinstellung, keine Bestandsregel).
Erscheinungsbild und Startbildschirm sind `Auswahl` in Zeilenform (öffnet ein
Blatt), Wochenziel öffnet `einstellungen/WochenzielBlatt.svelte` — dasselbe
Blatt wie die Kachel in der Aromaschule.

**A15 · Feld „sofort“ (4.6)** war schon überall dort gesetzt, wo kein
Speichern-Knopf steht (Verhalten, KI, Personen, Gussplan). Bildschirme mit
Formularwert sind ausschließlich Anlege-/Bearbeiten-Formulare mit eigenem
Knopf (Kaffee, Mühle, Brühgerät, Zubereitung, Getränk, Packung anlegen). Kein
Bildschirm mischt beides.

## Gussplan-Editor (4.3)

**A16 · Kopf mit drei Kacheln** (Kaffee, Wasser, Verhältnis) und darunter
„Gesamtmenge | Je Guss“ als Segment — so im Artboard. „Gesamtmenge“ aus dem
Lastenheft ist damit die Lesart, keine vierte Kachel. Wasser = Gesamtwasser
inkl. Bypass (`domain/gussplan.ts::gesamtwasser`).

**A17 · Schlüssel je Schritt nur im Editor.** Bausteine haben im Schema keine
ID; der Editor vergibt Sitzungsschlüssel, die beim Umsortieren mitwandern.
Gespeichert wird nur, was `nurUmgestellt` als reine Umstellung erkennt —
kein Schritt verloren, keiner doppelt. Test: `domain/gussplan.test.ts`
(„Gussplan umsortieren“).

**A18 · Neuer Schritt öffnet sofort sein Blatt.** Ein neuer Guss startet bei
„Gesamtwasser + 50 g“ (kumulativ) bzw. 50 g (je Guss). Blatt ohne
„Abbrechen“: „Fertig“ schließt nur, alles gilt schon.

## Aromaschule (4.4)

**A19 · Tageszeit-Zeile** = der Begrüßungssatz aus
`domain/begruessung.ts::uebungsBegruessung`, eine Zeile, abgeschnitten mit
„…“. Label und Satz zusammen ergaben zwei Gedankenstriche, deshalb nur der
Satz.

**A20 · „ca. 6 Min“ ist gerechnet:** je Fläschchen Riechpause (25 s) plus
20 s für Riechen und Antworten (`durchgangsMinuten`). Vorabschätzung, keine
Uhr.

**A21 · Fokus-Satz** aus `fokusSatz`: wie viele Aromen wieder dran sind und ob
Neues dazukommt (Einführungssperre). Ohne Boxen/Stufen im Text, getestet.

**A22 · Kacheln:** „Sicher“ = Stufe C ab Box 4 (dieselbe Schwelle wie
„Sicher gelernt“ in der Statistik). „Diese Woche“ zählt abgeschlossene
normale Durchgänge der letzten sieben Tage; ohne Ziel steht nur die Zahl und
„Ziel setzen“. „Verwechselt“ = häufigstes Paar aus den Antworten, ab zwei
Verwechslungen; sonst entfällt die Kachel und die anderen teilen die Breite.

## Bestellung (E6)

**A23 · Aufnahme ohne Raten:** Antippen fügt sofort hinzu, wenn Koffein
(60/40-Tabelle, K25) und Bohne feststehen. Sagt die Tabelle „fragen, ohne
Vorbelegung“ oder gibt es keine eindeutige Bohne, öffnet sich zuerst das
Blatt und die Position entsteht mit „Hinzufügen“. Bohne = zuletzt für dieses
Getränk von dieser Person genommen, sonst von irgendwem, sonst die einzige
passende. Extra Shot nie vorbelegt.

**A24 · Getränke-Chips je Person einmal sortiert**, dann eingefroren, solange
der Bildschirm offen ist — sonst spränge die Reihenfolge nach jedem Antippen
(F-35).

**A25 · „Ich“ ist die Standard-Person.** Gibt es keine (der Beispielbestand
hat keine), steht die erste Person vorne, mit ihrem Namen.

**A26 · Plan wird beim Öffnen neu gerechnet** für alles, was noch nicht
abgehakt ist (`bestellungPlanen.ts::durchgaengeSchreiben`). So landen zwei
halbe Cappuccini aus zwei Anläufen doch in einem Bezug. Abgehakte Durchgänge
bleiben unangetastet (K49).

**A27 · Eine Karte je Bohne und Rezept**, nicht je Bezug: „2 Bezüge · Kenia“
fasst die Durchgänge derselben Bohne mit demselben Rezept zusammen, wie im
Artboard. Abhaken der Karte legt je Bezug einen Shot mit den Rezeptwerten an
(Urteil offen, `durchgangId` gesetzt), Snackbar mit Rückgängig; erneutes
Antippen nimmt den Haken zurück und löscht die noch unbewerteten Shots.

**A28 · Verschnitt-Angebot entfällt.** Der frühere Block „Double Shot sinnvoll
verwenden“ mit vier Wegen war eine Ansage (K47). Verschnitt wird weiter
gerechnet und in `bestellung.verschnitt` gespeichert; die Extra-Shot-Frage
stellt das Blatt der Position. `BestellungAbarbeiten.svelte` ist entfallen,
die alte Adresse `/bar/bestellung/abarbeiten` führt auf den Plan.

**A29 · „Fertig“ erst, wenn alles abgehakt ist.** Vorher heißt der Knopf
„Später weitermachen“ und führt zurück, die Bestellung bleibt offen. „Fertig“
setzt `status: 'abgeschlossen'` und `abgeschlossenAm`; beide Wege springen an
den Anfang des Verlaufs (`navigation.zurueckZumStart`), damit Zurück nicht in
den Plan führt.

**A30 · Bewertungskarte** (`domain/bestellung.ts::bewertungsKarte`): jüngste
abgeschlossene Bestellung der letzten 12 h, erste eigene Position, deren
Bezug-Shot noch offen ist. „Passt“ schreibt das Urteil und bietet „☆ Bester
bisher“ an; „Daneben“ schreibt das Urteil und öffnet das Shot-Blatt (Chips,
„Vorschlag holen“); „×“ setzt `bewertungVerworfen`, der Shot bleibt offen.
Teilen sich zwei Getränke einen Bezug, gilt das Urteil für den Bezug.

**A31 · Fehlende Packung oder fehlendes Rezept** stehen im Plan als Satz mit
nächstem Schritt („… hat keine offene Packung mehr — unter „Kaffees“ eine
neue anlegen oder im Blatt eine andere Bohne wählen“). Die Position bleibt
in der Bestellung.

## Snackbar (4.5)

**A32 · Untere Aktionsfläche als Muster** (`muster/untereAktion.ts`):
Urteilsknöpfe (`muster/Urteil.svelte`) und die festen Knöpfe unten in
Aufnahme und Plan melden sich an; die Snackbar hebt sich über sie, sobald sie
in ihren Bereich ragen. Rechnung getestet (`untereAktion.test.ts`).

---

## Prüfung gegen die Web Interface Guidelines

Geprüft: `bar/BestellungAufnehmen.svelte`, `bar/BestellungPlan.svelte`,
`bar/Bar.svelte`, `bar/StartNaechster.svelte`, `bar/StartBar.svelte`,
`kaffees/GussplanEditor.svelte`, `einstellungen/Einstellungen.svelte`,
`einstellungen/Uebungsmodus.svelte` (Kopf), `muster/SternKnopf.svelte`,
`muster/Snackbar.svelte`, `Rahmen.svelte`.

Behoben:

- `src/bereiche/bar/BestellungPlan.svelte:271` — lange „für …“-Zeile brach
  nicht um → `overflow-wrap: anywhere`.
- `src/bereiche/bar/BestellungAufnehmen.svelte:517` — dasselbe für die
  Meta-Zeile einer Position.
- `src/bereiche/bar/BestellungAufnehmen.svelte` (`dauerMin`) — „ca. 1 Min“
  stand auch, wenn nichts planbar war → ohne Durchgang keine Dauer.
- `src/bereiche/bar/bestellungPlanen.ts` — Fehlersätze ohne nächsten Schritt →
  mit Weg („unter „Kaffees“ …“).
- `src/bereiche/einstellungen/Uebungsmodus.svelte` (`tageszeitZeile`) — zwei
  Gedankenstriche in einer Zeile → nur der Satz.

Begründet offen:

- `src/muster/Snackbar.svelte:30`, `src/muster/untereAktion.ts:39` — Layout
  lesen (`getBoundingClientRect`) bei Scroll. Nur solange eine Meldung steht
  (höchstens 4 s), Listener passiv; anders lässt sich nicht feststellen, ob
  ein Knopf unter der Meldung liegt.
- `src/muster/Auswahl.svelte:139` — Zeilenform zeigt „›“ als Zeichen, `Zeile`
  ein SVG-Chevron; in Darstellung stehen beide untereinander und sehen leicht
  verschieden aus. Betrifft einen Baustein aus E1, nicht diesen Umbau —
  Vorschlag für E7.
- `src/domain/gussplan.ts:77` — Agitation zeigt den Rohwert („rao-spin“)
  statt „Rao Spin“. Steht so seit dem Gussplan-Paket, wirkt auch in
  `Gussplanansicht`; Vorschlag für E7.
- Title Case (Guidelines, Content & Copy) gilt nicht fürs Deutsche;
  Knopfwörter beginnen groß, der Rest folgt der Rechtschreibung.
- Hover-Zustände: die App ist für Touch gebaut, Druckzustand über `.druck`
  und `--gedrueckt`; Fokus global über `:focus-visible` in `tokens.css`.

---

## Julians Antworten (20.12.2026), nachgezogen im selben PR

1. **„Wer bist du?“** — beim ersten „Für mehrere“ fragt die Aufnahme einmal
   mit Personen-Chips (+ Person legt einen selbst an). Gespeichert als
   Standard-Person; ändern unter Einstellungen → Personen, der Schalter heißt
   jetzt „Das bin ich“. Ersetzt A25.
2. **Eine Karte je Bohne** (A27) bleibt.
3. **Verschnitt leise zurück** (ersetzt A28): in der Karte einer Bohne steht
   „½ Shot übrig · als Extra Shot für“ mit Chips der Getränke, die ihn nehmen
   können — keine Warnfarbe, „×“ legt die Zeile für diese Bestellung weg
   (`bestellung.verschnittVerworfen`). Wer infrage kommt, rechnet
   `domain/plan.ts::verschnittNehmer`: bei ungerader Zahl halber Getränke
   derselben Bohne und desselben Rezepts jedes davon, das einen Extra Shot
   zulässt und noch nicht abgehakt ist (dann gehen die übrigen paarweise auf,
   der Verschnitt ist weg; getestet). Gleiche Person mit gleichem Getränk
   erscheint einmal. Antippen setzt den Extra Shot, plant neu, Snackbar mit
   Rückgängig. Die frühere „Bohne wechseln“- und „Noch ein Getränk“-Wege
   kommen nicht zurück.

## Neue und geänderte Texte (Barista-Sprache)

Startbildschirm: „Dein nächster Kaffee“ · „Gemacht? Wie war er?“ · „Werte
anpassen“ · „Zubereiten“ · „Oder lieber …“ · „Bohne offen“ · „x von 20
zuletzt“ · „Für mehrere“ · „Getränk wählen“ · „Deine Getränke“ ·
„Bestellung läuft · 1 von 2 fertig“ · „Fortsetzen“ · „Dein Cappuccino von
eben“ · „Wie war er?“ · „Bleibt offen in der Historie“ · „Gespeichert“.

Stern: „Als bester bisher markiert“ · „Stern entfernt“ · „Den Stern gibt es
nur bei „Passt““ · „★ Bester bisher“ · „Vorschlag holen“.

Einstellungen: „Bar & Bestand“ · „Ausrüstung“ · „Darstellung“ ·
„Erscheinungsbild“ · „Startbildschirm“ · „Mein nächster Kaffee“ · „Bar“ ·
„Vibration beim Tippen“ · „Dial-in mit KI“ · „Sicherungen auf dem Gerät“ ·
„Wochenziel“ · „Übungsdurchgänge pro Woche. Das Ziel steuert nur die
Hinweise, nicht, wann ein Aroma wieder dran ist.“

Gussplan: „Gesamtmenge“ · „Je Guss“ · „Kaffee“ · „Wasser“ · „Verhältnis“ ·
„Bis Gesamtmenge“ · „Menge dieses Gusses“ · „Wie lange?“ · „Bis
durchgelaufen“ · „Feste Dauer“ · „Außen halten“ · „Schritt löschen“ ·
„Schritt gelöscht“ · „+ Schritt“ · „Schritt hinzufügen“ · „Vorquellen“ ·
„Wasser bis Zielmenge“ · „Schwenken, Rühren“ · „Durchlaufen lassen“ ·
„Wasser nachgießen“ · „Spülen, vorwärmen“ · „Antippen zum Bearbeiten · am
Griff ziehen zum Umsortieren“ · „Gussplan anlegen“.

Aromaschule: „Nächster Durchgang“ · „8 Fläschchen · ca. 6 Min“ · „Erst
festigen: 3 Aromen sind wieder dran, nichts Neues.“ · „1 Aroma ist wieder
dran, dazu Neues.“ · „Nichts ist dran — Zeit für neue Gerüche.“ · „Der erste
Durchgang: lauter neue Gerüche.“ · „Sicher“ · „Diese Woche“ · „Ziel ändern“ ·
„Ziel setzen“ · „Ziel anpassen?“ · „Verwechselt“.

Bestellung: „Für wen?“ · „+ Person“ · „Person anlegen“ · „Was trinkst
du?“ / „Was trinkt Lena?“ · „Bestellt · 3 Getränke“ · „Noch nichts. Tipp eine
Person und ein Getränk an.“ · „Cappuccino für Lena“ · „Cappuccino entfernt“ ·
„Mit Koffein“ · „Entkoffeiniert“ · „Extra Shot“ · „Hinzufügen“ · „Schon
abgehakt — der Bezug ist gemacht.“ · „Plan zeigen · 3 Getränke · ca. 5 Min“ · „Wer bist du?“ · „Einmal, damit die App weiß, welches Getränk deins ist. Ändern geht unter Einstellungen → Personen.“ · „Das bin ich“ · „½ Shot übrig · als Extra Shot für“ · „Mich“ · „Extra Shot: Cappuccino für Lena“ ·
„Verwerfen“ · „Bestellung verworfen“ · „Plan“ · „2 Durchgänge · ca. 5 Min ·
geht weiter, auch wenn du die App schließt“ · „2 Bezüge · Kenia Kiambu AA“ ·
„… fertig“ · „Später weitermachen“ · „Fertig“ · „Noch nichts zu planen.“

Knöpfe (Auswahl der Umstellung auf groß): „Speichern“ · „Abbrechen“ ·
„Anlegen“ · „Löschen“ · „Neu als Kopie“ · „Ignorieren“ · „Verbinden“ ·
„Zusammenführen“ · „Auf dieses Gerät holen“ · „Wirklich überschreiben?“ ·
„Jetzt sichern“ · „Weniger“ · „Ersetzen“ · „Ergänzen“.
