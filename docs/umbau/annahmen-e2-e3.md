# Annahmen E2 + E3

Wo das Lastenheft (`lastenheft-e2-e3.md`) offen war, habe ich die naheliegendste
Annahme getroffen und gebaut, statt zu fragen. Je Annahme: **was**, **warum**,
**wie man es später ändert**. Echte Blocker gibt es keine; die offenen Fragen an
Julian stehen am Ende.

Stand: 18.12.2026, Branch `umbau/e2-e3`.

---

## Begriffe und Daten

**A1 · Im Code bleiben `Setup`, `Profil`, `Charge`.** Die Oberfläche sagt
Zubereitung, Rezept, Packung. *Warum:* ein Umbenennen der Sammlungen hätte die
IndexedDB-Stores, den Export und jeden Test berührt, ohne für dich etwas zu
ändern. *Ändern:* eigener Umbau-Schritt mit Store-Migration; die Wortliste in
`CLAUDE.md` („Sprache“) hält die Zuordnung fest.

**A2 · Rezeptname.** Ein Hauptrezept hat keinen eigenen Namen und heißt wie seine
Zubereitung; nur Varianten tragen einen („Ristretto“). In der Historie heißt das
Hauptrezept nach seiner Art („Espresso“, „Pour Over“), weil der volle
Zubereitungsname dort zu lang ist. *Ändern:* `domain/rezept.ts::rezeptName`,
`historie/Historie.svelte::getraenkName`.

**A3 · Zubereitungsnamen bleiben, wie sie sind.** „Espresso · Sculptor ·
Mozzafiato“ ist als Rezepttitel lang (siehe Screenshots). Das Lastenheft sagt
„Name bleibt“. *Ändern:* du benennst sie unter Einstellungen → Zubereitungen um
(z. B. „Espresso“, „V60 Sculptor“); alle Rezepte folgen sofort.

**A4 · „Startwert“ wird gerechnet, nicht gespeichert:** ein Rezept ist Startwert,
solange kein Shot darauf geloggt ist (`bereiche/rezepte.ts::istStartwert`). In
der Rezeptliste steht dann „≈“ vor den Zielwerten, im Rezept „Startwerte, noch
kein Shot“. *Warum:* ein gespeichertes Merkmal könnte veralten; der erste Shot
beendet den Zustand von selbst.

**A5 · Startwerte für ein neues Rezept:** zuerst das ähnlichste Rezept derselben
Zubereitung (Röstgrad am nächsten, bei Gleichstand das zuletzt genutzte; nur
Rezepte, auf die schon ein Shot geloggt ist). Sonst die Startwerte der
Zubereitung (neu im Zubereitungsformular), sonst Gattungswerte des Brühgeräts
(Espresso 18 → 36 g · 30 s, Pour Over 15 → 250 g · 3:00 · 94 °C, Moka 15 → 60 g ·
3:00, Cold Brew 60 → 900 g · 16 h). Mahlgrad: der letzte an dieser Mühle, sonst
die Mitte der Skala. Nie 0. *Ändern:* `domain/rezept.ts::startwerteAusZubereitung`
und `GATTUNG`.

**A6 · Sculptor-Skala 0–10, Schritt 0,05.** Hinterlegt waren 3,60–4,00. Deine
echten Werte (Notion-Stand) liegen bei 2,55–3,90 für Espresso, 7,80 für Pour
Over und 9,50 für Cold Brew. 0–10 deckt alles ab und begrenzt den Stepper nicht
falsch. Die Umstellung korrigiert die Skala nur, wenn sie noch genau 3,60–4,00
ist. *Ändern:* Einstellungen → Geräte → Sculptor, oder `daten/stammdaten.ts`.

**A7 · Kurznamen der Geräte** für die Marke „V60 · K6“: Sculptor, K6,
Mozzafiato, Bialetti 1, Bialetti 3, V60, Karaffe. *Ändern:* Feld `kurzname` am
Gerät (noch ohne Bedienung; fehlt er, steht der volle Gerätename).

**A8 · Mühlenwechsel im Rezept setzt den Mahlgrad neu.** 7,20 an der Sculptor
wären 7 Klicks am K6, eine Zahl ohne Bedeutung. Neuer Zielwert: vom zuletzt
genutzten Rezept derselben Art an dieser Mühle, sonst aus den Startwerten der
passenden Zubereitung, sonst Skalenmitte. Die Shots behalten ihre Werte und
ihre Mühle (`shot.muehleId`, neu). *Ändern:* `Profilblatt.svelte::mahlgradFuerMuehle`.

**A9 · Geräteauswahl im Rezept ohne Sheet.** Das Lastenheft nennt ein Sheet; ich
habe die Auswahlzeile aus E1 genommen (`Auswahl form="zeile"`), weil E1 die
Einzelauswahl bewusst ohne Sheet gebaut hat (Zwei-Tap-Regel). *Ändern:* ein
Sheet mit `AuswahlListe` an derselben Stelle.

**A10 · Abwählen einer Zubereitung am Kaffee löscht kein Rezept**, es wird nur
ausgeblendet und kommt beim Wiederanhaken mit allen Werten zurück. *Warum:*
Datenrichtigkeit vor Ordnung, ein Haken ist schnell versehentlich gesetzt.

## Formular, Kaffeeblatt

**A11 · Ein Formular für Anlegen und Bearbeiten** (`KaffeeBearbeiten.svelte`,
`KaffeeNeu.svelte` entfällt). Beim Anlegen: erste Packung (Röstdatum heute
vorbelegt wie bei „+ Packung“, Menge 250 g, eingefroren). Bewertung und Botanik
erscheinen nur beim Bearbeiten, weil ein neuer Kaffee noch keine hat. Bei
„Blend“ ersetzen die Komponenten die Felder Herkunft, Varietät, Aufbereitung;
die Herkunftszeile des Kaffees folgt den Komponenten, damit Liste und Suche
etwas zeigen. Aufbereitung einer Komponente ist Freitext (bei Single Origin
bleibt die Auswahl).

**A12 · Abnahme „≤ 5 Taps“:** bei ausgefülltem Formular sind es 5: Zubereitung
anhaken, anlegen, Rezept antippen, Shot loggen, Urteil. In der Vorschau
nachgeklickt, ohne Sackgasse.

**A13 · Kaffeeblatt-Reihenfolge:** Kopf, Packungen, Rezepte, Cold-Brew-Ansätze,
Bohne. Die Bohnen-Angaben (Herkunft, Komponenten …) stehen jetzt unten, weil
Packungen und Rezepte das sind, wofür man das Blatt öffnet.

## Korrigieren und Bewerten

**A14 · Shot-Sheet aus der Historie** mit Urteil (Segment, inkl. „offen“),
Werten (Stepper) und „Shot löschen“. Diagnose und Verkostung bleiben auf dem
bisherigen Shotblatt, einen Tap weiter („Diagnose und Verkostung“). Werte werden
beim Schließen geschrieben, einmal, mit Spur; das Urteil sofort.

**A15 · Die Spur hält die Werte vom ersten Loggen fest**, nicht die vor der
letzten Korrektur. Eine Urteilsänderung ist keine Korrektur und erzeugt keine
Spur.

**A16 · Löschen nimmt die Verkostung des Shots mit**, Rückgängig bringt beide
mit derselben Id zurück. Ein Durchgang einer Bestellung zeigt danach auf einen
fehlenden Shot; nach Rückgängig stimmt es wieder.

**A17 · Rückgängig nach dem Loggen** in der Shot-Erfassung führt auf die Eingabe
zurück, auch wenn Diagnose oder Übernahme-Frage gerade offen sind. In der
Bestellung nimmt es zusätzlich das Abhaken des Durchgangs zurück.

**A18 · Verkostungsbogen ohne Vorbelegung:** was du nicht antippst, gilt als
nicht erhoben. Alte Bögen bleiben, wie sie sind.

## Umstellung deiner Daten

**A19 · Wann die Umstellung läuft:** beim ersten Start nach dem Update, einmal,
mit automatischer Sicherung davor (unter Einstellungen → Sicherungen, Anlass
„vor der Umstellung auf Zubereitungen und Rezepte“). Merker: `einstellungen.datenstand = 2`.
Scheitert sie, bleibt alles, wie es war, und sie versucht es beim nächsten Start.

**A20 · Welcher Profilname wegfällt:** wenn er die Zubereitung nennt (ganzer
Name, ein Teil davon wie „Espresso“, oder die Art), oder wenn er ein Getränk
dieser Art nennt („Cappuccino“ am Siebträger) und das Profil das Standardprofil
der Gruppe ist. Alle anderen bleiben als Variante. Die PR-Beschreibung listet,
was das bei dir bedeutet.

**A21 · Profile am falschen Setup werden umgehängt.** Nennt der Name eine andere
Art als das Setup („Pour Over“ am Espresso-Setup), zieht das Profil samt Shots
auf eine Zubereitung dieser Art mit derselben Mühle; gibt es keine, bleibt die
Mühle als Abweichung im Rezept. *Warum:* das ist ein Erbe der Notion-Migration,
die das Setup aus dem Mahlgrad riet; ohne Umhängen würde „Pour Over“ eine
Variante deines Espressos, mit Kessel und Preinfusion. *Ändern:* im Rezept die
Zubereitung zurückstellen (Rezept bearbeiten → Zubereitung).

**A22 · „Geeignet für“ ohne passendes Profil** bekommt ein neues Rezept bei der
ersten Zubereitung dieser Art (Startwerte wie A5).

**A23 · Bestellungs-Shots:** „okay“ wird „offen“, wenn der Shot aus einer
Bestellung stammt und sonst nichts trägt. Hat er Befunde, einen Vorschlag,
eine Notiz oder eine Verkostung, bleibt „okay“ (dann hast du ihn vermutlich
bewusst bewertet). Shots aus dem Notion-Import tragen keinen Durchgang und
bleiben unverändert.

**A24 · Bestehende Blends:** der bisherige Herkunftstext wird die erste
Komponente, ohne Anteil.

**A25 · Cloud-Sicherung:** ein Gerät mit altem Stand, das eine Sicherung von
Stand 2 holt, liest sie erst nach seinem eigenen Update. Eine Datei von Stand 1
(Export, Cloud) wird beim Import umgestellt.

---

## Offene Fragen an Julian

1. **Zubereitungsnamen kürzen?** (A3) Vorschlag: „Espresso“, „V60 Sculptor“,
   „V60 K6“, „Moka klein“, „Moka groß“, „Cold Brew“.
2. **Sculptor-Bereich:** stimmt 0–10 als Grenze? (A6)
3. **Umhängen** (A21): bei deinem Notion-Stand betrifft es drei Profile (Liste
   im PR). Hast du die auf dem Telefon schon von Hand umgestellt, passiert nichts.
4. **Kimbo Espresso Barista Decaf, Manaresi Caffè Arabica** haben im
   Notion-Stand weder „Geeignet für“ noch ein Profil. Sie bekommen kein Rezept,
   bis du eine Zubereitung anhakst.
5. **Wie viele Bestellungs-Shots** hast du seit September geloggt und schon in
   der Historie bewertet? Bewertete mit „okay“ kann die Umstellung nicht von
   Platzhaltern unterscheiden und setzt sie auf „offen“ (A23). Es geht nichts
   verloren, du siehst sie unter „Noch offen“ und tippst sie einmal an.
