# Brühwerk · E2 + E3 · Nachricht an den Koordinator

E1 und E1b sind gemergt. Nächste Etappe ist **E2 + E3 zusammen** (Objektmodell, Korrigieren und Bewerten). Der Etappenplan ändert sich: E5 und E6 werden ebenfalls zusammengelegt. Bitte `docs/umbau/ueberblick.md` entsprechend anpassen.

**Was du jetzt tust:**
1. Lege den Abschnitt „Lastenheft E2 + E3“ unten als `docs/umbau/lastenheft-e2-e3.md` an.
2. **Kein Plan zur Freigabe, direkt bauen.** Wo das Lastenheft offen ist, triffst du die sinnvollste Annahme und dokumentierst sie in `docs/umbau/annahmen-e2-e3.md` (je Annahme: was, warum, wie man es später ändert). Echte Blocker, die du nicht sinnvoll annehmen kannst, ebenfalls dort.
3. **Ein Thread, nacheinander, nicht parallel** (sparsamer Verbrauch). Branch `umbau/e2-e3`, ein PR, Vorschau, dann stoppen. Gemergt wird erst nach Prüfung und Julians Ja; bis dahin berührt nichts seine echten Daten.

---

## Lastenheft E2 + E3

### 1. Ziel
Julian pflegt heute dasselbe mehrfach: einen Profilnamen, einen Setup-Namen, eine Setup-Auswahl und ein Symbol pro Kaffee und Zubereitung. Nach E2 legt er Zubereitungen einmal zentral fest, und jeder Kaffee bekommt daraus automatisch seine Rezepte. Nach E3 lassen sich Shots korrigieren, löschen und offen bewerten, und die Historie zeigt Werte und Offenes.

Referenz ist Julians freigegebenes Mockup (Reihe „E2 + E3“ im Prototyp, für dich nicht abrufbar; alles Verbindliche steht hier).

### 2. Begriffe (Oberfläche)
| Neu in der Oberfläche | Heute im Code | Bedeutung |
|---|---|---|
| **Zubereitung** | `Setup` | Espresso, V60, Moka, Cold Brew … mit Standardgeräten (Brühgerät, Mühle, Sieb/Zubehör, Ablauf). Einmal zentral festgelegt. |
| **Rezept** | `Profil` | Ein Kaffee × eine Zubereitung mit Zielwerten, Spielraum, ggf. Gussplan. Hat **keinen Pflichtnamen**. |
| **Variante** | `Profil` mit Namen | Zweites Rezept derselben Zubereitung, z. B. „Ristretto“. Nur hier gibt es einen Namen. |

Interne Namen (`Setup`, `Profil`, Sammlungen, IDs) **dürfen bleiben**, wenn das die Migration sicherer macht. Entscheidend ist die Oberfläche und dass keine ID wechselt, auf die Shots, Positionen oder Durchgänge zeigen.

### 3. Objektmodell (E2)
1. **Zubereitungen zentral** (Einstellungen → „Zubereitungen“): Liste mit Name und Standardgeräten. Anlegen, bearbeiten, sortieren, löschen (Löschen nur, wenn kein Rezept sie nutzt, sonst Hinweis).
2. **Rezepte entstehen automatisch:** Hakt Julian beim Kaffee „Geeignet für“ eine Zubereitung an, entsteht dafür ein Rezept mit Startwerten. Startwerte kommen vom ähnlichsten bisherigen Rezept derselben Zubereitung (gleiche Zubereitung, ähnlicher Röstgrad, zuletzt genutzt) und sind als „Startwert“ gekennzeichnet, bis der erste Shot geloggt ist. Gibt es keins: aus der Zubereitung. **Nie 0** (Audit F-12).
3. **Gerät im Rezept abweichend wählbar:** Jede Gerätezeile im Rezept zeigt den Standard der Zubereitung. Antippen öffnet eine Auswahl (Sheet). Eine Abweichung wird mit der Marke „abweichend“ angezeigt und in der Rezeptliste als Kürzel („V60 · K6“).
4. **Einheiten und Begriffe folgen dem Gerät:** Mahlgrad mit Skala bei numerischer Mühle (Sculptor: „2,55“, Schritt 0,05), „Klicks“ bei Klick-Mühle (K6, Schritt 1). Gilt überall: Rezept, Shot loggen, Historie, Diagnose-Texte. Brühgerät ohne Kessel/KT blendet diese Werte aus. Die Skala der Sculptor im Stammdatensatz korrigieren (Audit F-12: hinterlegt 3,60–4,00, echte Werte um 2,55; mit Julian im Plan klären).
5. **Rezeptliste am Kaffee:** Packungen oben, darunter Rezepte als Sortierliste (Baustein aus E1, Ziehgriff, Vibration). Jede Zeile: Name (Zubereitung oder Variante), Kürzelmarke bei abweichendem Gerät oder „Variante“, Zielwerte in einer Zeile. „Variante hinzufügen“. Antippen öffnet das Rezept.
6. **Rezept-Bildschirm:** Geräte (Zeilen mit Auswahl), Zielwerte als Kacheln mit Stepper (Dosis, Mahlgrad bzw. Klicks, Output, Zeit, Preinfusion, Kessel – je nach Gerät), Spielraum, Gussplan-Verweis bei Pour Over. „Stand“ bleibt in E2 als einfache Zeile; der Dial-in-Modus wird in E4 neu gedacht, **nicht in E2 umbauen**.
7. **Kaffee anlegen in einem Formular** (Audit F-11, Julians Liste): Name, Röster, Art (Single Origin / Blend), Herkunft, Varietät, Aufbereitung, Röstgrad, entkoffeiniert, Geeignet für, **erste Packung** (Röstdatum, Menge, eingefroren). Danach ist der Kaffee sofort loggbar. Speichern über einen Knopf (Formularmodus).
8. **Blend mit Komponenten:** Bei „Blend“ eine Liste von Komponenten (Herkunft, optional Varietät/Aufbereitung, Anteil in %), „Komponente hinzufügen“, Summe sichtbar („Summe 100 %“ bzw. „fehlen 5 %“). Bestehende Blends: der bisherige Text bleibt als erste Komponente ohne Anteil erhalten.
9. **Kein Symbol mehr wählen** (Audit F-48): das Symbol folgt der Zubereitung.

### 4. Korrigieren und Bewerten (E3)
1. **Urteil „offen“** als eigener Zustand. Shots aus der Bestellung bekommen „offen“ statt „okay“ (Audit F-10). Bestehende Bestellungs-Shots, die nachweislich den Platzhalter tragen, werden bei der Migration auf „offen“ gesetzt; im Zweifel unverändert lassen und im PR auflisten.
2. **Historie:** Segment „Alle / Noch offen (n)“. Gruppiert nach Tag. Zeile: Uhrzeit, Getränk · Bohne (Serif), Werte (Output · Zeit · Mahlgrad bzw. Klicks), Urteil als farbige Marke (offen, Daneben, Okay, Sehr gut).
3. **Shot-Blatt als Sheet:** Werte korrigierbar per Stepper, Urteil setzen (inkl. offen), Löschen mit Snackbar „Rückgängig“ (5 s). Korrigierte Shots behalten eine **Spur**: ursprüngliche Werte und Zeitpunkt der Änderung, sichtbar als Zeile „Bearbeitet am … · ursprünglich …“.
4. **Quittung nach dem Loggen:** Snackbar „Shot gespeichert · Rückgängig“ an jeder Stelle, an der geloggt wird (Audit F-16).
5. Korrigierte oder gelöschte Shots wirken sofort auf alle Auswertungen (Vorrat, Drift, Totzone, Ranking).
6. Der Verkostungsbogen ist nicht mehr mit Idealwerten vorbelegt (Audit F-21): nicht angefasste Größen gelten als „nicht erhoben“.

### 5. Migration (heikelster Teil)
- **Vor der Migration:** automatische Gerätesicherung (wie beim Update).
- Bestehende Setups werden Zubereitungen; Name bleibt, Duplikate gleicher Geräte werden **nicht** zusammengelegt, sondern im PR gelistet (Julian entscheidet).
- Bestehende Profile werden Rezepte. Profilname = Name der Zubereitung → kein eigener Name. Sonst wird er Variantenname.
- **IDs bleiben stabil.** Shots, Positionen, Durchgänge, Gusspläne zeigen danach auf dasselbe wie vorher.
- Export-Schema auf Version 2. Import von Version-1-Dateien bleibt möglich (wird beim Import migriert).
- Migration idempotent, mit Tests auf drei Datenständen: leer, Beispielbestand, und ein Bestand im Format der echten Notion-Migration (8 Kaffees, Profile mit Getränkenamen, Platzhalter-Chargen).
- Im PR: Liste, was die Migration bei Julians echten Daten voraussichtlich tut. Was du nicht sicher weißt, als Frage.

### 6. Was E2 + E3 nicht tut
Keine KI, kein neuer Dial-in-Ablauf (E4). Keine Neugestaltung von Bar, Einstellungen-Startseite, Gussplan-Editor, Aromaschule, Bestellung (E5). Bestehende Bildschirme, die Profile/Setups zeigen, werden auf die neuen Begriffe angepasst, aber nicht neu gestaltet.

### 7. Abnahme
- [ ] `npm test` grün, inkl. Migrationstests auf drei Datenständen und Roundtrip Export v2 → Import.
- [ ] Neuer Kaffee mit erster Packung bis zum ersten geloggten Shot in höchstens 5 Taps (Formular ausgefüllt vorausgesetzt), ohne Sackgasse.
- [ ] Rezept mit abweichender Mühle zeigt überall Klicks statt Mahlgrad.
- [ ] Historie: Filter „Noch offen“, Shot korrigieren mit Spur, Löschen mit Rückgängig funktionieren.
- [ ] Vorschau mit Beispielbestand; Screenshots der neuen Bildschirme im PR.
- [ ] Julian prüft am Telefon; Merge erst nach seinem Ja. Danach spielt er das Update ein, die Migration läuft mit Sicherung davor.
