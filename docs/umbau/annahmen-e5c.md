# Nachzug E5c · Annahmen und Prüfergebnis

Auftrag: Julian, 20.12.2026 nach dem Test am Handy (elf Punkte, ein PR gegen
`master`, nicht mergen). Gebaut auf `master` 4f734e0 (E5+E6 gemergt).

## Was gebaut ist, Punkt für Punkt

1. **Hell wie vor E5, Dunkel wie E5.** Drei neue Rollen in `tokens.css`, je
   Thema belegt: `--navigation-aktiv` (Hell Kupfer, Dunkel Tinte),
   `--zeile-navigation` (Navigationszeilen mit Chevron: Hell Kupfer, Dunkel
   Tinte), `--schalter-an` (Hell Akzent, Dunkel Primärfläche). Die Zeilen, die
   vor E5 Kupfer trugen, tragen wieder `akzent` (Einstellungen, Daten,
   Cloud-Versionen, Aromaschule-Statistik, Musterblatt). Die E5-Regel
   „Navigationszeile im Akzent statt in Tinte“ ist samt Gegenprobe entfallen —
   im Hellen ist Kupfer dort jetzt wieder gewollt.
   - *Annahme A1:* Die Schalterfarbe war im Hellen schon vor diesem Nachzug
     dieselbe (Primär und Akzent sind dort beide `#8b4a26`). Sichtbar
     verändert hatten sich im Hellen nur Navigation und Listenlabels. Die
     Schalter hängen jetzt trotzdem ausdrücklich am Akzent.
   - *A2:* Form und Größe der Navigationsleiste (Kapsel, 12 px, fett) bleiben
     wie in E5 — der Auftrag nennt die Farbe.
2. **Startbildschirm „Mein nächster Kaffee“.** Werte in einer Zeile
   (Input · Mahlgrad · Output, K5). „Oder lieber …“ ist jetzt die zugeklappte
   Zeile „Anderes Getränk“; aufgeklappt die Kandidaten als Chips in fester
   Reihenfolge (der gezeigte ist gewählt), als letzter Chip „Alle Getränke …“
   mit einem Blatt aller aktiven Getränke. „Für mehrere“ darunter, kleiner
   (Sekundärknopf in eigener Breite). Ganz unten die Statistik: meistgenutzte
   Bohne (30 Tage, volle Breite), Bezüge diese Woche und eine wechselnde
   Kennzahl (`domain/hinweise.ts::startKennzahlen`). Neu im Pool:
   „Ø Shotzeit diese Woche“ und „Röstalter im Schnitt · 30 Tage“.
   - *A3:* Die Ø-Zeit nimmt nur Espresso und nur gemessene Zeiten — eine aus
     dem Rezept vorausgefüllte Zeit ist keine Messung, und ein Mittel über
     Pour Over und Espresso sagt nichts. Beide Kennzahlen erst ab drei Werten.
   - *A4:* Ein Getränk aus „Alle Getränke …“ wird zur Karte (nichts gebucht),
     mit der zuletzt dafür genommenen Bohne; ohne bekannte Bohne fragt
     „Zubereiten“ wie bisher nach.
   - Zwei-Tap-Pfad: „Passt“ steht ohne Scrollen über der Tab-Leiste (geprüft).
3. **Aromaschule.** „Verwechselt“ steht über die volle Breite; `Wertkachel`
   bricht lange Werte und Labels grundsätzlich um. Überschrift ist die
   Kopfzeile wie bei Historie und Kaffees (Serif, groß). Die Prüfung fand dazu
   „Zartbitterschokolade“ in „Zuletzt kennengelernt“, das aus der Karte lief —
   bricht jetzt mit Trennung um.
4. **Suche beim Riechen über der Tastatur.** Das Blatt folgt dem
   `visualViewport` (Chrome auf Android verkleinert bei offener Tastatur nur
   den): Ebene = sichtbarer Bereich, Blatt darin unten. Blätter mit Suchfeld
   haben von Anfang an volle Höhe (`Sheet hoch`), damit das Feld nicht mit der
   Trefferzahl springt; die Liste scrollt in sich.
   - *A5:* Kein `interactive-widget=resizes-content` im Viewport-Meta — das
     hätte die ganze App samt Tab-Leiste über jede Tastatur geschoben. Der
     Weg über `visualViewport` wirkt nur auf Blätter und braucht keine
     Chrome-eigene Fähigkeit.
5. **Statistik „Gesamt / Nach Tageszeit“.** Umschalter oben; „Gesamt“ ist die
   bisherige Auswertung, unverändert. „Nach Tageszeit“: Trefferquote je
   Morgen (5–11 Uhr), Mittag (11–14), Nachmittag (14–18), Abend (18–5) aus
   `uebungsantwort.zeitstempel`, ein Block erst ab 30 Antworten, sonst
   „Noch zu wenig Daten“. Darüber ein Satz, wenn zwei Blöcke Daten haben:
   „Am sichersten riechst du morgens.“ (ab 10 Prozentpunkten Abstand) oder
   „Deine Nase ist zu jeder Tageszeit ungefähr gleich gut.“
   - *A6:* Gezählt wird jede gewertete Antwort außer „reverse“
     (Selbsteinschätzung). Teilerfolge zählen nicht als Treffer, stehen aber
     als „x-mal stimmte die Richtung“ dabei.
6. **Bohnenwahl in der Bestellung.** Ursache: das Bohnenblatt liegt im
   Positionsblatt, und das eine Zurück beim Schließen erreichte beide Blätter —
   das äußere ging mit zu und verwarf den Entwurf. `Sheet` führt jetzt einen
   Stapel; auf ein Zurück reagiert nur das oberste. Wirkt für alle
   verschachtelten Blätter.
   - *A7:* Nach der Bohnenwahl bleibt das Positionsblatt offen, „Hinzufügen“
     legt die Position an — so war der Weg gedacht. Die Bohne allein bucht
     nichts.
7. **Werte je Bezug im Plan.** Unter jeder Durchgangskarte eine Zeile je
   Bezug („Werte erfassen“ bzw. „Bezug 2 · Werte“). Sie öffnet ein Blatt mit
   Output, Preinfusion, Zeit, Input, Mahlgrad, vorausgefüllt aus dem Rezept
   (oder aus dem schon gebuchten Shot). „Speichern“ legt bei Bedarf den Shot
   des Bezugs an (hakt ihn damit ab) und schreibt die Werte an ihn. Urteil
   bleibt „offen“. Unberührte Felder bleiben „vorausgefüllt“, wie in der
   Shot-Erfassung.
8. **Stern in der Historie.** Das Shot-Blatt der Historie (Sheet aus der
   Liste) hatte noch die Schalter-Zeile. Jetzt wie im Shot-Bildschirm:
   Stern-Knopf oben rechts, Marke „★ Bester bisher“ unter dem Titel, gesperrt
   solange das Urteil nicht „Passt“ ist.
9. **„Diagnose und Verkostung“ führte zurück.** Ursache: das Blatt navigierte
   sofort, und sein eigenes, verspätetes `history.back()` nahm den neuen
   Bildschirm gleich wieder weg. Jetzt erst schließen, dann navigieren.
10. **Neues Getränk.** Einstellungen → Getränke hat oben „+ Getränk“. Leeres
    Getränk mit Siebträger, ganzer Bezug, kein Ausgleich, Extra Shot möglich,
    Frische „normal“. Name und Kategorie sind Pflicht (Satz statt Fehler).
11. **`npm run pruefen:mobil`** (`werkzeuge/pruefen-mobil.cjs`), siehe unten.

## Prüfergebnis `npm run pruefen:mobil`

Playwright/Chromium, 360 × 780 px, hell und dunkel, Beispielbestand
(`docs/umbau/beispielbestand.json`, Mara als „Das bin ich“, dazu ein
verwechseltes Paar mit den zwei längsten Aromanamen). Letzter Lauf vor dem PR:

**106 geprüft, 0 Fehler.**

- Gegenprobe des Detektors (je Thema): Karte mit zu langer Zeile und mit „…“
  abgeschnittene Zeile werden beide gemeldet.
- 18 Bildschirme je Thema ohne überlaufenden Text: Start (beide Varianten),
  Kaffees, Kaffee, Rezept, Historie, Shot-Blatt, Aromaschule, Statistik
  (Gesamt und Tageszeit), Einstellungen, Getränke, Getränk, Personen,
  Zubereitungen, Geräte, Bestellung — dazu jeder Zwischenschritt der Klickwege.
- Klickwege 2, 4, 6, 7, 9, 10 grün, dazu 8 (Stern-Knopf, keine Schalter-Zeile).
- Gegenprobe gegen den alten Stand (`Sheet`, `ShotSheet`, `Wertkachel`,
  `Uebungsmodus`, `Auswahl` zurückgesetzt): Punkte 3, 4, 6, 8 und 9 schlagen
  an, wie sie sollen.

Grenze: Die Tastatur ist simuliert (visualViewport auf 480 px), Desktop-Chromium
hat keine. Ob es auf dem Galaxy genauso aussieht, zeigt erst das Telefon.

`npm test`: 71 Dateien, 1318 Tests grün, svelte-check 0 Fehler, Build ok.

Bilder: `docs/umbau/screenshots/e5c/`.
