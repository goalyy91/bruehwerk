# UX- und Design-Arbeitsregeln — Brühwerk

Diese Regeln beschreiben **wie** gestaltet wird, nicht **was** gebaut wird. Die
fachlichen Regeln — Bündelung, Spielraum, Herkunftszeichen, Sprache — stehen weiter in
`docs/konzept.md` und `CLAUDE.md`. Bei Widerspruch gewinnt `docs/konzept.md`, und dann
gehört dieses Dokument korrigiert.

Ziel ist nicht, möglichst viele Designideen einzubauen, sondern eine **ruhige,
konsistente, im Alltag schnelle App**, die sich wie eine persönliche Werkstatt anfühlt —
nicht wie ein Dashboard.

Grundlage sind die neunundsiebzig Gestaltungspunkte (`K1`–`K79`) aus den sechs
Design-Sitzungen, das Tokenblatt `src/muster/tokens.css` und der Baukasten in
`src/muster/` (seit E1 des Umbaus, Dezember 2026, siehe Regel 6). Diese Regeln ändern daran nichts — sie legen fest, in welcher
Reihenfolge man denkt, wenn ein neuer Bildschirm oder eine neue Informationshierarchie
entsteht.

---

## 1. Drei Perspektiven vor jeder größeren UI-Änderung

Bei neuen Bildschirmen, neuen Mustern, oder einer Änderung an der Informationshierarchie
eines bestehenden Bildschirms werden immer drei Abschnitte durchlaufen — als benannte
Abschnitte **in einer Antwort**, ohne eigene Subagenten dafür zu starten (die würden
Konzept und Muster kalt neu erarbeiten müssen, siehe `~/.claude/CLAUDE.md`,
Effizienz-Vorgaben). Bei reinen Textänderungen oder Bugfixes entfällt der Durchlauf.

**Perspektive 1 — UX.** Nur die Frage: funktioniert dieser Screen intuitiv und
effizient? Was will der Nutzer hier hauptsächlich tun, ist die Aktion sofort erkennbar,
was kann verborgen bleiben, gibt es unnötige Taps oder Entscheidungen, ist die
Hierarchie eindeutig, funktioniert die Bedienung einhändig auf dem Telefon? Kein Code.

**Perspektive 2 — Brühwerk-Design.** Fühlt sich der Screen wie Brühwerk an? Geprüft
werden Hierarchie, Typografie, Abstände, Dichte, die vorhandenen Muster (Karten, Buttons,
Segment, Einzelauswahl, Übergänge), Konsistenz mit bestehenden Bildschirmen. Auch hier
kein Code.

**Perspektive 3 — Synthese/Umsetzung.** Erst hier wird entschieden und implementiert:
welche Vorschläge bringen wirklich etwas, was ist mit geringem Aufwand machbar, was wäre
Overengineering, welche vorhandene Komponente lässt sich wiederverwenden.

Das verzahnt sich mit dem allgemeinen Plan-Mode-Vorgehen aus `~/.claude/CLAUDE.md`:
Perspektive 1 und 2 gehören **in den Plan** (vor deiner Freigabe), Perspektive 3 ist das,
was nach der Freigabe passiert. Es entstehen keine drei konkurrierenden Prozesse,
sondern eine feste Reihenfolge:

**UX prüfen → Brühwerk-Design prüfen → sinnvollste Lösung synthetisieren → erst dann
implementieren.**

---

## 2. Progressive Disclosure — je Bildschirm neu entschieden

Brühwerk zeigt zuerst, was in der jeweiligen Situation wichtig ist. Auf jedem Bildschirm
wird in Perspektive 1 die Frage gestellt: **was ist jetzt wirklich relevant?**

Das Ergebnis dieser Prüfung ist **nicht vorentschieden**. Zwei Ausgänge sind beide
gültig:

- **Dichte bleibt, visueller Lärm sinkt.** Für die dichten Bildschirme aus den
  Design-Sitzungen (Shot-Erfassung, Gussplan-Editor) war Dichte eine bewusste
  Entscheidung — alles auf einen Blick, kein Blättern während des Bezugs. Hier heißt die
  Prüfung: gleiche Information, ruhigere Darstellung.
- **Progressive Disclosure.** Wo Dichte nicht aus Tempo-Gründen gewählt wurde (z. B.
  Kaffeeblatt, Einstellungen), darf Information tiefer gelegt werden.

Grundregel, wenn Progressive Disclosure der Ausgang ist:

**Wichtig jetzt → sichtbar. Wichtig manchmal → erreichbar. Selten benötigt →
versteckt.**

Beispiel mit echten Feldern: Ein Kaffee-Detail zeigt zuerst Name, Profil-Modus
(`dialin`/`eingefahren`, `daten/schema/kaffee.ts:222`), letzter Shot und die primäre
Aktion. Herkunft, komplette Shot-Historie und Charge dürfen tiefer liegen.

---

## 3. Eine dominante Primäraktion pro Screen

Jeder Screen hat möglichst eine klar erkennbare Hauptaktion: Shot loggen, Bestellung
aufnehmen, Guss hinzufügen, Urteil geben. Sekundäre Funktionen dürfen die Primäraktion
nicht visuell konkurrenzieren — keine zwei gleich stark dargestellten Buttons.

---

## 4. Sekundäraktionen aus der Hauptoberfläche entfernen

Aktionen wie bearbeiten, duplizieren, exportieren, archivieren, zurücksetzen, löschen
müssen nicht permanent sichtbar sein.

**Regel:** Was regelmäßig gebraucht wird, bleibt sichtbar. Was nur gelegentlich
gebraucht wird, wandert ins **`⋯`-Kontextmenü** in der Kopfzeile.

Wichtig: das ist eine Regel pro **Aktion**, nicht pro Bildschirm — "mehr als eine
Sekundäraktion" heißt nicht automatisch "alles ins Menü". Ein Bildschirm mit
Bearbeiten (häufig) und Löschen (selten, destruktiv) zeigt beides gleichzeitig: das
Stift-Symbol (`src/muster/BearbeitenKnopf.svelte`) direkt in `Kopfzeile.svelte`
(`aktion`-Snippet-Slot), das `⋯`-Menü (`src/muster/Kontextmenue.svelte`) daneben nur
noch für das seltene Löschen. Genau das ist zuerst bei Kaffee/Getränk gebaut worden
(dort mit Aktiv/Inaktiv statt Löschen als zweiter häufiger Aktion, `AktivKnopf.svelte`)
und wurde am 2026-09-11 auf Setup/Mühle/Brühgerät nachgezogen, wo "bearbeiten" bis
dahin noch hinter dem Menü versteckt war. Erst wenn eine Aktion für sich genommen
selten ist, wandert *sie* ins Menü — nicht weil eine zweite Aktion existiert, sondern
weil sie selbst es rechtfertigt.

**Bearbeiten und Auswählen öffnen ein Sheet** (`Sheet.svelte`, seit E1). Die frühere
Regel „bewusst kein Bottom Sheet“ ist aufgehoben (Julian, 18.12.2026): Formulare, die
mitten in der Seite aufklappen, waren einer der Gründe für den Eindruck „anfängermäßig“.
Ein Sheet legt genau einen Verlaufseintrag an, die Zurück-Geste schließt es. Ausnahme
bleibt der Schnellweg der Bar: dort wäre ein Sheet ein Tipp mehr (Regel 7), deshalb
bleibt `Einzelauswahl.svelte` eine Chipreihe.

**Wischen schließt, es löscht nie** (K44). Ein Sheet darf man nach unten wegziehen;
keine Zeile, kein Schritt und kein Gerät verschwindet durch eine Wischgeste — auch
nicht, wenn eine Referenz-App das so macht. Einen Schritt mitten im Aufguss
wegzuwischen bemerkt man zu spät.

---

## 5. Auswahl statt Formular

Bei wenigen klar definierten Zuständen (etwa zwei bis fünf) keine Dropdowns oder
unnötigen Formulare — stattdessen die vorhandenen Auswahl-Muster:

| Muster | Wofür |
| --- | --- |
| `Segment.svelte` | gleich breite Auswahl-Leiste, z. B. Stärke `leicht · deutlich` |
| `Einzelauswahl.svelte` | einzelne Option aus wenigen |
| `Urteil.svelte` | Shot-Urteil `daneben · okay · sehr gut` |
| `Schalter.svelte` | Ein/Aus, z. B. Koffein `normal · entkoffeiniert` |
| `Auswahlchips.svelte` | Einzel- oder Mehrfachauswahl aus wenigen Werten als Chipreihe |
| `Auswahl.svelte` | längere Listen: ein Feld, das ein Sheet mit der Liste öffnet. **Ersetzt jedes `<select>`** |

**Sprachlich wichtig:** `Chips.svelte` ist die **Auffälligkeit mit Stärke** (K53,
z. B. „deutlich papierig“), die durch mehrfaches Tippen wechselt. `Auswahlchips.svelte`
ist die reine Zustandsauswahl ohne Stärke. Für beide gilt: **die Position eines Chips
ist fest** — Auswählen ändert den Zustand, nie die Reihenfolge (Audit F-35, Julian
18.12.2026). Ein Chip, der beim Antippen an den Anfang springt, ist ein Fehler.

---

## 6. Das vorhandene Design-System — nicht neu erfinden

Brühwerk hat einen verbindlichen Baukasten, seit E1 des Umbaus (Dezember 2026,
`docs/umbau/lastenheft-e1.md`, Designrichtung „Werkstatt warm“). Neue Varianten
entstehen nur, wenn eine konkrete Aufgabe mit dem Vorhandenen nicht lösbar ist. Alles
steht im **Musterblatt** (Einstellungen → Musterblatt), mit jedem Zustand, hell und
dunkel.

**Tokens** (`src/muster/tokens.css`), Rollen statt Farbwerten:

- Flächen: `--grund` (Seite) · `--blatt` (Karten, Sheets, Felder) · `--gedrueckt` ·
  `--linie`. Karten und Sheets heben sich mit leichtem **Schatten** ab
  (`--schatten-karte`), die frühere Regel „keine Schatten“ ist aufgehoben.
- Text: `--tinte` · `--gedaempft`. Felder: `--feldrand` (sichtbare Grenze, ≥ 3:1) —
  außer in einer Formularkarte (Anordnung „links“, E1b): dort 44 px, Fläche `--grund`
  statt Rand, Fokus 2 px Akzent; das Label links bleibt immer sichtbar.
- Akzent: `--akzent`, `--akzent-flaeche`, `--auf-akzent`; Zustände `--gut`,
  `--achtung`, `--kritisch` je mit Fläche. Jedes Text-Hintergrund-Paar ist in beiden
  Themes auf WCAG AA geprüft (`tests/tokens-kontrast.test.ts`).
- Schrift (Nachzug E1b, Julian 18.12.2026): **Source Serif 4 trägt den Inhalt** —
  Titel, große Anzeigezahlen, Begrüßung, Kaffee- und Getränkenamen, Sätze und
  Notizen. **Source Sans 3 trägt die Bedienung** — Labels, Knöpfe, Felder, Chips,
  Werte in Formularen, Navigation. Objektname in einer Karte: Serif `--fs-name`
  (18 px), 500. Gruppenköpfe und Kachel-Labels normal geschrieben (keine Versalien,
  keine Sperrung), 14 px, 600, gedämpft. Größen nur in rem, nie in px.
  `tests/bildsprache/schrift.ts` hält beide Richtungen fest.
- Maße: `--tap` 44 px Mindest-Tippfläche, `--zeile` 52 px Zeilenhöhe, Radien
  `--r-feld` 14 · `--r-karte` 18 · `--r-sheet` 24. Die früheren harten Kanten sind
  aufgehoben.
- Bewegung: Druck skaliert auf 0,96 in 120 ms (`.druck`), Sheet 260 ms, Snackbar
  220 ms; `prefers-reduced-motion` schaltet alles ab. Vibration 8 ms beim Tippen,
  abschaltbar unter Einstellungen → Verhalten (`haptik.svelte.ts`).
- Zahlen immer über `domain/zahl.ts` (`zahl`, `mitEinheit`, `liesZahl`): deutsches
  Komma, geschütztes Leerzeichen vor der Einheit, nie `toFixed` im Bild.

**Bausteine** (`src/muster/`), die wichtigsten:

| Baustein | Wofür |
| --- | --- |
| `Feld` | jedes Eingabefeld: Label sichtbar, Einheit im Feld, Fehlertext darunter. Zwei Modi: `sofort` speichert beim Verlassen, `formular` liefert nur den Wert — gespeichert wird über den Knopf des Bildschirms. **Kein Mischzustand** je Bildschirm |
| `Stepper` | Zahl mit − / +, gedrückt halten wiederholt, Wert antippen öffnet die Ziffern |
| `Wertkachel` · `Messzeile` | Wert zeigen (Antippen öffnet den Stepper im Sheet) · gemessenen Wert gegen das Ziel, Abweichung als Satz |
| `Sheet` | Ebene von unten für Bearbeiten und Auswahl |
| `Auswahl` · `Auswahlchips` | Auswahl aus einer Liste (Sheet) · aus wenigen Werten (Chips) |
| `Zeile` · `Blattliste` | Listenzeile ≥ 52 px · Karte, die Zeilen gruppiert |
| `Schalter` | Ein/Aus, 51 × 31, als `role="switch"` |
| `Segment` | zwei bis vier gleichwertige Ansichten |
| `Knopf` | Primär (einer je Bildschirm), Sekundär, Text, Kritisch; deaktiviert bleibt lesbar. **Knopftext beginnt groß** („Speichern“, „Durchgang starten“, „Später“) — seit E5 app-weit, die frühere Regel „Handlungen klein“ entfällt; `tests/bildsprache/basis.ts` prüft es |
| `Kopfzeile` | Titel mit sichtbarem Rückweg |
| `Snackbar` | Bestätigung nach Speichern oder Löschen, 4 s, optional „Rückgängig“; hebt sich über Urteilsknöpfe und feste Knöpfe unten (`use:untereAktion`) |
| `SternKnopf` | „Bester bisher“ oben rechts in der Kopfzeile, 44 px; gesperrt bei „Daneben“ mit Hinweis statt halber Deckkraft |
| `Sortierliste` | Reihenfolge per Ziehgriff, Antippen bearbeitet im Sheet |
| `Leerzustand` | was hier hingehört und wie es dahin kommt |

Dazu die Fachmuster aus den Design-Sitzungen (`Chips`, `Urteil`, `Herkunft`,
`DrillDown`, `Rangliste`, `Treppe`, `Verlaufskurve`, `VorbelegteFrage`, `Vorschlag`,
`Ablaufliste`, `BausteinListe`, …).

**Erzwungen, nicht angemahnt** (`tests/bildsprache.test.ts` mit den Regeln in
`tests/bildsprache/`): kein `<select>` und kein eigenes Eingabefeld in `src/bereiche`,
Eingaben in `src/muster` nur in den Eingabebausteinen und immer beschriftet, keine
Schriftgröße in px, keine Serif auf einem Bedienelement, jedes antippbare Element mit
Mindesthöhe aus einem Maß-Token, Chips nie sortiert, deaktiviert nie über halbe
Deckkraft. Die Sperrklinke `ALTLASTEN` ist seit E1 leer.

Vor jedem neuen Baustein: passt einer der vorhandenen mit kleiner Anpassung? Erst wenn
das nachweislich nicht geht, entsteht ein neuer — und er gehört ins Musterblatt
(Paket 01b, K74).

---

## 7. Der Zwei-Tap-Alltagspfad ist heilig

**App auf → Getränk antippen (steht wegen des Decay-Rankings oben) → „Wie war er?"
antippen, fertig.** Neue Funktionen dürfen zusätzliche Tiefe schaffen, aber diesen Pfad
nicht verlängern. Komplexität gehört hinter den schnellen Einstieg, nicht davor.

---

## 8. Keine Tabellen- und Formular-Optik

Das gilt der **Darstellung**, nicht der **Informationsmenge** — die dichten Bildschirme
aus Regel 2 bleiben davon unberührt. Bevor eine Tabelle, eine Formularliste oder eine
technische Property-Ansicht entsteht, prüfen: lässt sich dieselbe Information als
lesbare Zeile mit Label und Einheit darstellen (`Werteliste.svelte`,
`IstGegenZiel.svelte`) statt als Zellenraster?

---

## 9. Kontext vor Vollständigkeit

Dieselbe Entität darf je nach Kontext unterschiedlich dargestellt werden. Beim Shot sind
**Input · Mahlgrad · Output · Zeit** relevant; im Kaffeeblatt eher Herkunft, Röster,
Aufbereitung. Keine universelle Karte bauen, die überall alles zeigt.

---

## 10. Leidenschaft sichtbar machen — außerhalb des Alltagspfads

Kaffees sollen sich wie eine persönliche Sammlung anfühlen. Erkenntnisse, Historie,
besondere Shots und die Entwicklung eines Kaffees dürfen erzählerischer dargestellt
werden als reine Stammdaten — in **Historie**, **Kaffeeblatt** und **Erkenntnissen**.

Grenzen, die aus dem Konzept bereits gelten und hier nicht verhandelt werden:

- **Keine Gamification** — präzisiert am 2026-09-18, nachdem der Aromaschule-
  Ende-Screen einen ehrlichen Meilenstein-Satz bekam (domain/meilenstein.ts) und
  sich zeigte, dass die bisherige Formulierung zu pauschal war, um diesen Fall
  einzuordnen. **Verboten bleiben:** Punkte, Ränge, Serien/Streaks, Abzeichen zum
  Sammeln, Fortschrittsbalken — jede Mechanik, die einen Zähler führt, der bei
  Null stehenbleibt und dadurch wie ein Vorwurf wirkt (siehe
  domain/begruessung.ts, dort ausführlich begründet). **Erlaubt ist** ehrliche,
  aus echten Ereignissen nachprüfbare persönliche Rückmeldung im Rückblick,
  außerhalb des Alltagspfads, die bei Misserfolg schweigt statt zu trösten oder
  zu mahnen.
  **Eine bewusste, eng begrenzte Ausnahme** (2026-11-08, auf ausdrücklichen Wunsch):
  das Raster aller 60 Fläschchen in der Aromaschule-Statistik („Wie weit du bist").
  Es steht nie offen da, sondern ist **ausklappbar** hinter dem Lernstand-Satz, trägt
  keine Zahl („12 von 60"), keinen Balken, keinen Zähler — nur die Fläschchen selbst,
  noch nicht kennengelernte blass, kennengelernte mit einem Rand in der Familienfarbe,
  dessen Stärke die Lernstufe zeigt. Der Satz darüber bleibt die Hauptauskunft.
- **Ausklappbar statt einklappbar.** Wo ein Bildschirm Zusätzliches anbietet
  („Mehr Zahlen", das Fläschchen-Raster), ist es anfangs zu und öffnet sich auf
  Wunsch — nicht anfangs offen zum Wegklappen.
- **Keine neuen Farben für Zustände** (K69) — kein „bald fällig"-Rot, keine
  Fortschrittsbalken.
- **Nicht im Alltagspfad.** K57/K58 gelten weiter: kein Urteil unter Zeitdruck, kein
  Abschluss-Bildschirm in der Bestellung. Erzählung passiert nachträglich in der
  Historie, nicht zwischen den zwei Taps.

---

## 11. Funktion vor Dekoration

Jedes visuelle Element erfüllt mindestens eine Aufgabe: Hierarchie schaffen, Orientierung
geben, Zustand zeigen, Bedienung erleichtern, Inhalte strukturieren, Persönlichkeit
erzeugen. Dekoration ohne Funktion bleibt die Ausnahme.

---

## 12. Konsistenz schlägt die perfekte Einzellösung

Erfüllt eine bestehende Komponente eine Aufgabe gut genug, wird sie wiederverwendet
statt eine theoretisch perfekte Speziallösung zu bauen. Neunzig Prozent gute, aber
konsistente Komponenten schlagen zehn individuell perfekte, die sich widersprechen.

---

## Umgang mit externen Designreferenzen

Apps wie Things, Crouton, SmartGym, Mela, Craft, Day One, Sofa, Structured, Bear,
Flighty dienen als **Referenzbibliothek**, nicht als Anforderung. Kein Screen wird
kopiert. Stattdessen: welches Problem löst das Pattern, ist dieses Problem auch in
Brühwerk vorhanden, passt die Lösung zur bestehenden Logik, geht es einfacher mit
vorhandenen Mustern?

**Zwei Brühwerk-spezifische Einschränkungen dabei:**

- Diese Apps sind überwiegend **iOS-first**. Referenzgerät für Brühwerk ist
  Android/Chrome (`CLAUDE.md`, *Zwei Türen*) — ein iOS-typisches Pattern zu übernehmen
  ist kein Grund, eine Chrome-eigene Abhängigkeit oder iOS-Testaufwand einzugehen.
- iOS-typische Patterns wie **Wischaktionen zum Löschen** oder **Bottom Sheets als
  Hauptnavigation** stehen gegen bestehende Entscheidungen (K44, Regel 4 oben) und
  werden deshalb nicht automatisch übernommen, nur weil eine Referenz-App sie nutzt.
  Sheets für Bearbeiten und Auswahl sind seit E1 Teil des Baukastens.

Eine externe Inspiration wird erst Teil von Brühwerk, wenn sie den Drei-Perspektiven-
Prozess bestanden hat.

---

## Entscheidungsregel bei Unsicherheit

- Einfachere vs. komplexere Lösung ohne deutlichen Mehrwert der komplexeren →
  **die einfachere wählen.**
- Änderung sichert nur theoretische Zukunftsmöglichkeiten ab, macht den heutigen Ablauf
  komplizierter → **nicht bauen.**
- Funktion wird selten gebraucht → **tiefer legen statt dauerhaft zeigen.**
- Information lässt sich automatisch ableiten → **nicht zusätzlich abfragen.**
- Bestehendes Pattern funktioniert → **wiederverwenden statt neu erfinden.**

Ziel ist nicht maximale Funktionalität pro Screen, sondern **maximale Klarheit bei der
jeweils aktuellen Aufgabe.**

Das deckt sich mit dem Abschnitt *Was bewusst nicht gebaut wird* in `CLAUDE.md` — dort
stehen die bereits getroffenen Anwendungsfälle dieser Regel (kein Timer, kein Urteil in
der Bestellung, keine Ressourcen/Rüstzeiten in der Oberfläche).
