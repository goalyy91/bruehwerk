# Lastenheft E5 + E6 · Bildschirme, Look und Bestellung

Stand 19.12.2026. Entschieden mit Julian im Chat. Grundlage: Konzeptdokument
„Brühwerk – Umbau-Konzept“ und der Canvas „Brühwerk – neuer Baukasten“:

| Thema | Artboard(s) |
| --- | --- |
| Look (Dunkel, Schalter, Listenzeilen) | `A-E5-Look` (Stand „nachher“, Schalter „kupfer“) |
| Navigationsleiste | `A-E5-Nav` (Variante **a**) |
| Stern „Bester bisher“ | `A-E5-Stern` (Variante **a**) |
| Aromaschule oben | `A-E5-Aroma` (Stand „nachher“) **plus** kleine Tageszeit-Zeile über dem Titel |
| Bestellung | `A-E6-Bestellung` |
| Startbildschirm, zwei Varianten | `A-Bar-neu` („Mein nächster Kaffee“), `A-Bar-heute` (Bar wie heute) |
| Einstellungen | `Main` (A · Einstellungen) |
| Gussplan-Editor | `A-Gussplan` |

Die älteren Artboards zeigen noch drei Urteile und alte Farben. **Es gelten die
zwei Urteile aus E4 („Daneben“/„Passt“) und der Look aus `A-E5-Look`.** Bei
Abweichungen gilt dieses Lastenheft.

Arbeitsweise wie E4: **kein Plan zur Freigabe, direkt bauen.** Annahmen nach
`docs/umbau/annahmen-e5-e6.md`, am Ende Screenshots aller geänderten
Bildschirme hell und dunkel unter `docs/umbau/screenshots/e5-e6/`. Ein Thread,
PR gegen `master`, nicht mergen. Wenn es zu groß wird: in zwei PRs teilen
(E5 Look + Bildschirme, dann E6 Bestellung), nicht still kürzen.

---

## 1. Ziel

Jeder Bildschirm fühlt sich an wie eine Platz-1-App und trägt den Charakter
von „Werkstatt warm“. Nach E5 + E6 steht kein Bildschirm mehr auf der
`ALTLASTEN`-Liste des Bildsprache-Tests, und keiner fühlt sich
„anfängermäßig“ an.

## 2. Look (gilt für die ganze App)

**Farben Dunkel** (`tokens.css`, nur die Rollen, keine Rohwerte in Bildschirmen):

| Rolle | heute | neu |
| --- | --- | --- |
| Primärfläche (`--fuellung`) | `#E0A574` mit dunkler Schrift | **`#9C5A33`** mit Schrift **`#FFF3E8`** (4,9:1) |
| Akzent für Text, Links, Auswahl (`--akzent`) | `#E0A574` | **`#CF9B77`** (6,8:1 auf Blatt) |
| Akzent-Fläche | `#3A2B20` | **`#2E241C`** |
| Schalter an | Akzent | **Primärfläche `#9C5A33`** |

Primärfläche und Akzent sind damit im Dunkeln zwei Rollen. Wo heute
`--fuellung` auf `--akzent` zeigt, bekommt das Dunkel-Theme einen eigenen
Wert. Kontrasttest (`tests/tokens-kontrast.test.ts`) um die neuen Paare
erweitern. Hell bleibt farblich, wie es ist.

**Weniger Kupfer, beide Themes:**
- Listen- und Einstellungszeilen (`Blattzeile`, `Zeile`) schreiben ihr Label
  in **Tinte**, nicht im Akzent. Die Variante `akzent` bleibt nur für echte
  Aktionen wie „+ Packung“ oder „+ Variante hinzufügen“.
- Kupfer bleibt für: die eine Hauptaktion je Bildschirm, Auswahl, Links,
  aktive Navigation (nur das Symbol, siehe unten), den Stern.
- Hervorgehobene orange Sätze (z. B. „Faktisch 0,9× pro Woche …“) gibt es
  nicht mehr. Hinweise stehen gedämpft oder als Kachel.

**Navigationsleiste (Variante a):** Beschriftung Source Sans 3, `12px`-Äquivalent
als rem-Token, Gewicht 500, aktiv 700 in **Tinte**. Das aktive Symbol sitzt
in einer Kapsel (Akzent-Fläche, 56 × 32, Radius 16) und ist kupfern, die
inaktiven Symbole gedämpft. Trefferfläche je Tab ≥ 56 px hoch.

**Knöpfe großgeschrieben, app-weit.** „Speichern“, „Abbrechen“, „Durchgang
starten“, „Getränk wählen“, „Weiter“, „Später“ … Die Wording-Regel vom
08.09.2026 („Handlungen klein“) entfällt. `tests/bildsprache/basis.ts` prüft
künftig die Gegenrichtung (Knopftext beginnt mit Großbuchstaben), die
Ausnahmeliste aus E4 wird damit überflüssig. `docs/ux-regeln.md` anpassen.

**Barista-Sprache** (Lastenheft E4, Abschnitt 6) gilt für alle Texte, die in
E5 + E6 neu entstehen oder geändert werden. Liste wie in E4 in den Annahmen.

## 3. Stern „Bester bisher“ (Variante a)

- Im Shot-Blatt der Historie und in der Shot-Erfassung nach „Passt“: ein
  runder Knopf **oben rechts in der Kopfzeile** (44 px) mit Stern-Umriss.
  Antippen füllt ihn kupfern, Snackbar „Als bester bisher markiert“ mit
  Rückgängig. Unter dem Titel erscheint die Marke „★ Bester bisher“.
- Bei „Daneben“ ist der Stern deaktiviert (Hinweis per Snackbar, nicht über
  halbe Deckkraft, Regel der Bildsprache).
- Die Zeile mit Schalter aus E4 entfällt. Die Snackbar nach „Passt“ behält
  „☆ Bester bisher“ als schnellen Weg.
- In Listen (Historie) bleibt „Passt ★“.

## 4. Bildschirme (E5)

### 4.1 Startbildschirm: zwei Varianten, umschaltbar

- Einstellungen → Darstellung → **Startbildschirm**: „Mein nächster Kaffee“
  (Standard, `A-Bar-neu`) oder „Bar“ (`A-Bar-heute`).
- „Mein nächster Kaffee“ schlägt das wahrscheinlichste Getränk mit Bohne vor
  (Ranking K12/K25, nichts Neues erfinden), zeigt die eingestellten Werte und
  führt mit „Gemacht?“ in den Zwei-Tap-Pfad. Darunter „Oder lieber …“ mit den
  nächsten Kandidaten.
- **Zwei-Tap-Pfad bleibt** in beiden Varianten: App auf → Getränk/Vorschlag →
  „Passt“.
- Beide Varianten haben den Knopf **„Für mehrere“** (Einstieg Bestellung,
  E6) und zeigen die Karten aus 5.4 und 5.5.
- Nach vier Wochen entscheidet Julian, ob eine Variante wegfällt. Bis dahin
  bleibt der Code für beide sauber getrennt.

### 4.2 Einstellungen (`Main`)

Kompakte Gruppen wie im Artboard: Bar & Bestand · Ausrüstung · Darstellung ·
KI · Daten · Aromaschule. Zeilen mit Wert rechts und Chevron, Labels in
Tinte. Erscheinungsbild und Wochenziel öffnen ein Blatt statt eines eigenen
Bildschirms. `Feld` überall im Modus `sofort`.

### 4.3 Gussplan-Editor (`A-Gussplan`)

Julians Störpunkte: Werte müssen bestätigt werden, Werte gehen verloren,
Schritte nicht verschiebbar, passt nicht in die Breite.

- Schritte als Liste. Antippen öffnet den Schritt im Blatt mit Steppern;
  jede Änderung gilt sofort, **kein Bestätigen**, „Fertig“ schließt nur.
- **Ziehen am Griff zum Umsortieren** (`Sortierliste`), mit Haptik.
- Nichts geht verloren: Abbrechen eines Blatts verwirft nichts, was schon
  gilt; Löschen nur über den Knopf im Blatt mit Snackbar „Schritt gelöscht ·
  Rückgängig“. **Keine Wischgeste** (K44).
- Kopf mit Kaffee, Wasser, Verhältnis, Gesamtmenge; nichts ragt über die
  Breite von 360 px hinaus.
- Gussplan-Logik (`domain/gussplan.ts`) bleibt; nur die Bedienung ist neu.

### 4.4 Aromaschule oben (`A-E5-Aroma` + Tageszeit-Zeile)

- Kleine Tageszeit-Zeile über dem Titel (eine Zeile, gedämpft, z. B.
  „Später Abend — kurz geht immer.“). Die Sätze aus `domain/begruessung.ts`
  wiederverwenden, auf eine Zeile gekürzt.
- Titel „Aromaschule“, darunter **eine Karte** „Nächster Durchgang ·
  8 Fläschchen · ca. 6 Min“ mit einem Fokus-Satz und dem Knopf
  „Durchgang starten“.
- **Drei Kacheln:** Sicher (x / 60) · Diese Woche (x von Ziel, „Ziel ändern“
  öffnet das Blatt) · Verwechselt (häufigstes Paar). Ohne Paar: Kachel
  entfällt, die anderen zwei teilen die Breite.
- „Zuletzt kennengelernt“ und „Mehr üben“ wie heute, im neuen Look.
- Keine Technik im Text (Boxen, Stufen), wie bisher.

### 4.5 Verkostung, Historie, Kaffees, Rezept

Im neuen Baukasten nachziehen, wo sie noch auf `ALTLASTEN` stehen. Keine
neuen Funktionen. Die Snackbar darf die Urteilsknöpfe nicht verdecken
(Annahme A31 aus E4): sie steht über der unteren Aktionsfläche.

### 4.6 Feld: Modus „sofort“

Wie in CLAUDE.md angekündigt: je Bildschirm genau ein Modus. Bildschirme
ohne Speichern-Knopf speichern beim Verlassen eines Felds.

## 5. Bestellung als Nebenweg (E6, `A-E6-Bestellung`)

### 5.1 Ein Bildschirm zum Aufnehmen

- Einstieg: **„Für mehrere“** im Startbildschirm.
- Oben „Für wen?“: Personen als Chips (feste Reihenfolge, nie sortiert),
  „+ Person“ öffnet ein Blatt. Vorausgewählt ist „Ich“.
- Darunter „Was trinkt Lena?“ / „Was trinkst du?“: Getränke als Chips.
  Antippen fügt sofort eine Position hinzu, Snackbar mit Rückgängig.
- Liste „Bestellt · 3 Getränke“: je Position Getränk (Serif), „für Lena ·
  Bohne“, × zum Entfernen (mit Rückgängig).
- **Position antippen** öffnet ein Blatt mit **Bohne, koffeinfrei, Extra
  Shot** (und was ein Getränk heute schon fragt). Vorbelegung nach den
  bestehenden Regeln (K12, K25, 60/40-Tabelle) — nichts davon ändern.
  Verschiedene Bohnen in einer Bestellung sind erlaubt; eine andere Bohne ist
  ein eigener Durchgang (`domain/plan.ts`).
- Unten fest: **„Plan zeigen · 3 Getränke · ca. 5 Min“**.

### 5.2 Plan im selben Fluss

- Titel „Plan“, eine Zeile: Durchgänge, geschätzte Dauer, „geht weiter, auch
  wenn du die App schließt“.
- Je Durchgang eine Karte: „2 Bezüge · Chevere Koffeinfrei“, darunter für wen.
  **Abhaken nur je Durchgang oder Position** (K2, K37). Keine Ansagen, keine
  Handgriffe, keine Rüstzeiten (K47, K48). Verschnitt wird gerechnet, nicht
  angesagt.
- Unten „Später weitermachen“ bzw. „Fertig“, wenn alles abgehakt ist.

### 5.3 Fortsetzen

Die laufende Bestellung ist gespeichert (Neustart, Update, Absturz). Im
Startbildschirm oben die Karte **„Bestellung läuft · 1 von 2 fertig ·
Fortsetzen“**. „Verwerfen“ im Aufnahme-Bildschirm mit Rückgängig.

### 5.4 Bewertung danach (neu, ersetzt K57/K58 teilweise)

**Entscheidung Julian 19.12.2026:** Wenn ein Getränk der Bestellung **für
ihn** war, will er es bewerten. Nicht in der Bestellung, sondern danach:

- Nach „Fertig“ steht im Startbildschirm oben die Karte **„Dein Cappuccino
  von eben · Wie war er?“** mit „Daneben“ und „Passt“. Zwei Taps, nichts
  blockiert, solange noch serviert wird.
- Das Urteil gilt für den **Bezug**, aus dem sein Getränk kam (der Shot ist
  heute schon `offen`). „Daneben“ führt in den Dial-in-Ablauf aus E4
  (Chips, Vorschlag).
- Die Karte verschwindet nach dem Urteil oder mit „×“ (Shot bleibt dann
  `offen` in der Historie). Nach 12 Stunden verschwindet sie von selbst.
- Ohne Getränk für ihn: keine Karte.
- **K57/K58 anpassen:** In `CLAUDE.md` („Was bewusst nicht gebaut wird“) und
  in `docs/konzept.md` steht dann: kein Urteil *während* der Bestellung, kein
  Abschlussbildschirm, kein Personengitter; das eigene Getränk wird danach
  über die Karte im Startbildschirm bewertet.

### 5.5 Was wegfällt

Der Segment-Umschalter „Personen / Mengen“ und „für jemand anderen“ als
eigener Schritt. Was davon fachlich gebraucht wird, steckt in 5.1.

## 6. Tests und Abnahme

- `npm test` grün. `ALTLASTEN` im Bildsprache-Test für alle angefassten
  Bildschirme leer, Zahl gesamt sinkt; Ziel: 0.
- Neue Tests: Startbildschirm-Umschaltung, Knopftext-Regel, Kontraste der
  neuen Dunkel-Paare, Bestellung fortsetzen nach Neuladen, Bewertungskarte
  (nur bei eigenem Getränk, Urteil am richtigen Shot, verschwindet nach 12 h),
  Gussplan-Umsortieren ohne Datenverlust.
- UI gegen **web-design-guidelines** geprüft, Befunde behoben oder begründet
  offen gelassen (`datei:zeile` in den Annahmen).
- Screenshots hell und dunkel aller geänderten Bildschirme.
- Zwei-Tap-Pfad in beiden Startbildschirm-Varianten unverändert.
- Julian prüft am Handy: Dunkel nicht mehr orange, Navigation, Stern,
  Gussplan-Editor, Aromaschule, eine echte Bestellung mit Bewertung danach.
