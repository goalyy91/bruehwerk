# Lastenheft E1 · Neuer Baukasten

## 1. Ziel

Die Basis-Bausteine in src/muster/ und die Tokens werden so neu gebaut, dass jede Bedienung den Mustern guter Apps folgt und sich hochwertig anfühlt. Weil alle Bildschirme diese Bausteine nutzen, wirkt E1 sofort überall. Bildschirme werden in E1 nicht umgebaut (das ist E5); sie müssen nur weiter funktionieren und dürfen dabei schon besser aussehen.

Warum: Das Audit gab dem Design Note 2, Julian empfindet die App als „anfängermäßig“. Die Ursache sitzt in den Bausteinen selbst: Eingabefelder ohne sichtbare Grenze und ohne Fokus, rohe Systemauswahl, Formulare, die mitten in der Seite aufklappen, große leere Einstellungszeilen, Chips, die beim Antippen springen, zu kleine Tap-Ziele, Kontraste unter 4,5:1, Schriftgrößen in px.

## 2. Referenz: Prototyp A

Julian hat im Prototyp „Brühwerk – neuer Baukasten“ Variante A gewählt (Bildschirme Einstellungen, Gussplan-Editor, Kaffee anlegen, Shot loggen, Bar). Der Prototyp ist für dich nicht abrufbar; alle verbindlichen Werte stehen hier.

## 3. Tokens (hell)

| Token | Wert | Verwendung |
| --- | --- | --- |
| Grund | #F3EEE6 | Hintergrund |
| Blatt | #FFFDF9 | Karten, Sheets, Listen, Felder |
| Tinte | #1E1A16 | Text |
| Gedämpft | #675D52 | Nebentext (5,6:1 auf Grund) |
| Linie | #E8DFD3 | Trennlinien in Listen |
| Feldrand | #958571 | Grenze von Eingabefeldern (3,5:1 auf Blatt) |
| Akzent | #8B4A26 | Primäraktion, Auswahl, Links (6,7:1 auf Blatt) |
| Akzent-Fläche | #F2E4D8 | Stepper-Knöpfe, Icon-Kacheln, gewählte Chips |
| Auf Akzent | #FFF8F1 | Text auf Akzent |
| Gedrückt | #EFE6DA | Zeile gedrückt, Segment-Bahn |
| Schalter aus | #D8CCBD | Schalterbahn aus, Griff des Sheets |
| Gut / Fläche | #3E6A38 / #E3EBDB | „im Ziel“, „sehr gut“ |
| Achtung | #85570F | außerhalb Spielraum, Hinweise |
| Kritisch / Fläche | #9A3A2C / #F4E0DA | Löschen, „daneben“ |
| Snackbar | #2A231D, Text weiß, Aktion #F3C9A4 | Rückmeldung mit Rückgängig |

- Dunkel: aus der bestehenden Dunkel-Palette abgeleitet, gleiche Kontrastregeln (Text ≥ 4,5:1, Bedienelement-Grenzen ≥ 3:1). Vorschlag im Musterblatt zeigen; Julian nimmt ab.
- Schrift: Überschriften Source Serif 4 (600), Bedienung und Text Source Sans 3 (400/600). Serif nur für Überschriften und große Zahlen, nie auf Bedienelementen. Zahlen tabellarisch (tabular-nums).
- Größen in rem, Basis 16 px: Titel 2,125 rem, Abschnittstitel 1,25 rem, Text 1 rem, Nebentext 0,875 rem, Kleinstes 0,8125 rem. Layout bleibt bei 200 % Systemschrift benutzbar.
- Radien: Felder und Knöpfe 14 px, Karten 18 px, Sheets 24 px oben.
- Tap-Ziele: mindestens 44 × 44 px, Zeilen mindestens 52 px hoch.
- Zahlen und Einheiten deutsch über eine zentrale Funktion (Intl.NumberFormat('de-DE')): „2,55“, „17,8 g“, „250 g“.
- Bewegung: Druck-Feedback (Skalierung 0,96, 120 ms), Sheet fährt von unten (260 ms, ease-out), Snackbar blendet ein (220 ms). Alles respektiert prefers-reduced-motion.
- Haptik: kurze Vibration (8 ms) bei Auswahl, Urteil, Umsortieren und Stepper, zentral schaltbar („Vibration beim Tippen“ in den Einstellungen, Standard an).

## 4. Bausteine

Bestehende Bausteine werden neu gestaltet, wo nötig ersetzt; neue kommen dazu. Namen darfst du anpassen, wenn du es begründest.

| Baustein | Verhalten |
| --- | --- |
| Feld (Text, Zahl, Datum) | Label immer sichtbar über dem Feld, 52 px hoch, Rand Feldrand, Fokus 2 px Akzent. Einheit im Feld. Speichert sofort beim Verlassen, nie mit eigenem Bestätigen-Knopf. Zahlfelder öffnen die Zifferntastatur mit Komma. |
| Stepper | Minus-Knopf, Wert groß in der Mitte, Plus-Knopf (je 44 px, Akzent-Fläche). Schrittweite je Wert (z. B. Mahlgrad 0,05, Output 1 g, Wasser 10 g). Gedrückt halten wiederholt. Wert antippen öffnet Zifferneingabe. |
| Sheet (Bottom Sheet) | Für Bearbeiten und Auswählen statt aufklappender Formulare. Griff oben, Titel, Inhalt, „Fertig“. Schließen per Wischen nach unten, Tippen daneben oder „Fertig“. Fokus bleibt im Sheet, Zurück-Taste schließt. |
| Auswahl | Ersetzt jede rohe Systemauswahl (`<select>`): Zeile zeigt den aktuellen Wert, Antippen öffnet ein Sheet mit Optionen (Radio rechts). |
| Zeile (Liste, Einstellungen) | Icon-Kachel 30 px (Akzent-Fläche), Titel, aktueller Wert rechts in Gedämpft, Pfeil. Trennlinie beginnt nach dem Icon. Varianten: mit Schalter, mit Zähler-Badge, mit Statuspunkt. Gruppen mit kleinem Titel darüber. |
| Schalter | 51 × 31 px, an = Akzent, Griff mit Schatten, Bedienung über die ganze Zeile. |
| Segment | Bahn in Gedrückt, gewählte Option auf Blatt mit leichtem Schatten. |
| Chips | Einzel- und Mehrfachauswahl. Feste Position: Auswählen ändert nur den Zustand, nie die Reihenfolge. Gewählt = Akzent-Fläche/Akzent oder Akzent/Auf Akzent. |
| Snackbar | Unten über der Navigation, 4 s, optional „Rückgängig“. Nach jeder speichernden oder löschenden Aktion. |
| Sortierliste | Ziehgriff rechts, ziehen mit Finger oder Maus, Vibration bei jedem Platzwechsel, Nachbarn weichen weich aus. Antippen der Zeile öffnet die Bearbeitung im Sheet. |
| Knopf | Primär (Akzent, 54 px), Sekundär (Rand), Text, Kritisch. Nur ein Primärknopf je Bildschirm. Deaktiviert bleibt lesbar; besser: aktiv lassen und sagen, was fehlt. |
| Kopfzeile | Zurück/Schließen 44 px, großer Serif-Titel, Untertitel in Gedämpft, rechts optional eine Aktion als Pill („+ Schritt“). |
| Wertkachel | Kleine Kachel: Label, Wert (Serif, tabellarisch), Unterzeile. Antippen öffnet Stepper im Sheet. |
| Messzeile | Stepper groß mit Label und Abweichung darunter: „2 g mehr als Ziel“ in Achtung, „im Rahmen“/„genau im Ziel“ in Gut. Formulierung nach Größe (mehr/weniger, länger/kürzer). |
| Leerzustand | Kurzer Satz, was hierher gehört, und eine Aktion („Noch kein Kaffee · Kaffee anlegen“). Keine Suche oder Filter bei 0 Einträgen. |

## 5. Musterblatt

src/bereiche/Musterblatt.svelte zeigt jeden Baustein in allen Zuständen (normal, gedrückt, gewählt, deaktiviert, Fehler, leer), hell und dunkel, und ist in der App erreichbar (wie heute). Es ist die Abnahmefläche für E1.

## 6. Schutz gegen Rückfall

tests/bildsprache.test.ts wird auf die neuen Bausteine umgestellt und erweitert: Kein `<select>` in src/bereiche/, kein eigenes Eingabefeld außerhalb von „Feld“, keine Schriftgröße in px, keine Serif auf Bedienelementen, keine Tap-Ziele unter 44 px in Bausteinen (soweit statisch prüfbar), Textschlüssel in {#each} bleiben verboten (aus E0). Die ALTLASTEN-Sperrklinke bleibt.

## 7. Was E1 nicht tut

Kein Umbau von Bildschirmabläufen, kein neues Objektmodell, keine KI, keine Änderung an Domänenlogik oder Datenschema. Wo ein Bildschirm einen alten Baustein auf eine Weise nutzt, die der neue nicht mehr kennt, wird er minimal angepasst und im PR aufgeführt.

## 8. Doku

CLAUDE.md und docs/ux-regeln.md beschreiben danach den neuen Baukasten statt des alten Handoffs (kurz, nur Projektspezifisches). Alte Design-Dokumente unter docs/design/ werden als abgelöst markiert, nicht gelöscht.

## 9. Abnahme E1

- ☐ Musterblatt zeigt alle Bausteine aus Abschnitt 4 in allen Zuständen, hell und dunkel.
- ☐ axe-core auf dem Musterblatt: 0 Verstöße bei Kontrast und Labels.
- ☐ vitest run und Build grün, inklusive erweitertem Bildsprache-Test.
- ☐ Alle bestehenden Bildschirme funktionieren weiter (Durchlauf im Handy-Viewport 390 × 844: Bar, Shot loggen, Kaffee anlegen, Gussplan, Bestellung, Aromaschule, Einstellungen), Screenshots im PR.
- ☐ UI gegen web-design-guidelines geprüft, Befunde behoben oder begründet offen gelassen.
- ☐ Julian bedient das Musterblatt auf seinem Telefon und sagt: fühlt sich an wie der Prototyp A oder besser.
