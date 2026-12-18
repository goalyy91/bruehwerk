# Audit Brühwerk · Dezember 2026

Unabhängiges Audit der App im Stand `master` @ `47544a8` (18.12.2026), lokal als Produktions-Build (`vite build` + `vite preview`) geprüft, per Playwright/Chromium im Handy-Viewport 390 × 844 mit Touch. Rollen: UX-Research, UI/Interaction, Barista, QA, Frontend, Barrierefreiheit.

**Notenskala:** Schulnoten, 1 = sehr gut, 5 = mangelhaft. **Schwere:** Nielsen 0–4 (4 = Katastrophe, muss vor allem anderen behoben werden). **Aufwand:** S < ½ Tag, M ≤ 2 Tage, L > 2 Tage.

Alle Screenshots liegen unter [`screens/`](screens/). Belege der Form `Datei:Zeile` beziehen sich auf `src/`.

---

## 1. Kurzfazit

Brühwerk ist gestalterisch und architektonisch weit über dem, was man von einer Ein-Personen-App erwartet: ruhige, konsistente Bildsprache, eine saubere Trennung von Rechenlogik und Oberfläche, 931 grüne Tests, verlustfreier Export, funktionierender Offline-Betrieb. Im täglichen Gebrauch untergraben aber mehrere **stille Logikfehler** genau das, was die App von einem Notizbuch unterscheiden soll: Der Schnellweg lernt nicht mit und fragt nie nach Koffein. Die Chargenrotation bucht Shots auf eine alte Packung. Eine geänderte Preinfusion wird nicht gespeichert. Die Totzonen-Karte erklärt den eigenen Sweet Spot zum toten Bereich, und die Diagnose empfiehlt bei „sauer + bitter“ feiner zu mahlen. Dazu kommen ein reproduzierbarer **Absturz der Bar-Meldungen**, eine **nicht fortsetzbare unterbrochene Bestellung** und Datenwege (Import, Cloud mit zwei Geräten), die neuere Änderungen still überschreiben oder Gelöschtes zurückbringen. Die Fehler sind fast alle klein zu beheben. Ihr Gewicht entsteht daraus, dass die App ihnen vertraut und sie dem Nutzer als Wahrheit zeigt.

| # | Dimension | Note | Ein Satz |
| --- | --- | --- | --- |
| 1 | Erster Eindruck | 3 | Schön und ruhig, aber ohne roten Faden. Der Einstiegshinweis ist falsch (Charge fehlt). |
| 2 | Effizienz Kernaufgaben | 3 | Zwei-Tap-Pfad existiert, lernt aber nicht und kostet bei Abweichung Extra-Taps. Neuanlage braucht ~17 Taps mit Sackgasse. |
| 3 | Informationsarchitektur | 3 | Shot-Erfassung springt in den Kaffees-Tab, „und 9 weitere“ führt nirgendwohin, Aromaschule liegt unter `/einstellungen`. |
| 4 | Layout und Hierarchie | 2 | Klare Hierarchie. Historie zeigt aber keine Werte, und der Plan verschweigt, wer was bekommt. |
| 5 | Design-Konsistenz | 2 | Sehr konsistent. Ausnahmen: „Ziel/Ergebnis“ vs. „Parameter/Ziel“, Serifenschrift auf Chips, `250g` vs. `250 g`. |
| 6 | Mobile-Ergonomie | 3 | Viele Ziele < 44 px (Zurück 38, Eingaben 26–38). Chips springen beim Antippen um. |
| 7 | Interaktion und Feedback | 3 | Keine Bestätigung und kein Rückgängig nach dem Loggen. Shots sind weder korrigier- noch löschbar. |
| 8 | Texte und Begriffe | 2 | Starker Ton. Entwicklertext in der Oberfläche, „Dein Espresso“ über Cold Brew, Dezimalpunkt statt Komma. |
| 9 | Leer-, Fehler-, Sonderzustände | 3 | Falscher Leerzustand in Kaffees, Sackgasse „keine Charge“, Mahlgrad-Startwert 0. |
| 10 | Funktion und Logik | 4 | Sieben belegte Fachfehler (Kap. 4). Die Bündelungs- und Decay-Rechnung selbst stimmt. |
| 11 | Daten | 3 | Export verlustfrei. Import ohne Rückfrage/Sicherung, Löschungen kehren über zweites Gerät zurück. |
| 12 | Performance | 2 | Lighthouse Mobile 85. Ein 820-KB-Bundle (243 KB gzip) inkl. 290 KB Aroma-Datenblätter beim Start. |
| 13 | Barrierefreiheit | 3 | Lighthouse 94, aber 8–23 Kontrastverstöße je Bildschirm, 10,5-px-Überschriften, px-Schriftgrößen. |
| 14 | PWA | 2 | Offline und Update-Prompt mit Vorab-Sicherung vorbildlich. Splash-Hintergrund passt nicht zum Theme. |
| 15 | Sicherheit und Datenschutz | 2 | Kein `{@html}`, Chat-Links auf http(s) begrenzt. Notion-Seed mit IDs liegt öffentlich im Bundle. |
| 16 | Überflüssiges | 3 | Migrationsblock, „keine Rüstzeiten“, Symbolwahl, Status-Satz der Datenblätter; Mengen-Modus als zweiter Aufnahmeweg (nicht durchgespielt). |
| 17 | Wartbarkeit | 3 | Domänenlogik doppelt (Spielraum), tote Domänenfunktion, Absturzklasse „doppelter Schlüssel“ zum dritten Mal. |

---

## 2. Erstkontakt-Notiz (Schritt 1, unverändert)

> Vorbehalt: Die Projekt-`CLAUDE.md` wurde beim Sessionstart automatisch in meinen Kontext geladen. Ich habe sie nicht gezielt gelesen, aber ganz blind war der Erstkontakt nicht. Die Notiz unten beschreibt nur, was die Oberfläche selbst sagt.

1. Der Startbildschirm ist eine Begrüßung („Der Nachmittag hat noch Platz für einen Cappuccino.“) mit zwei Kacheln, Cappuccino und Cold Brew, und einem großen Knopf „Getränk wählen“. Ich glaube: Das ist eine persönliche Kaffee-App, in der man Getränke protokolliert. Die Tab-Leiste (Bar, Kaffees, Historie, Aromaschule) deutet auf ein Kaffee-Logbuch mit Bohnenverwaltung und Geruchstraining hin.
2. Als Erstes würde ich „Cappuccino“ antippen, weil der Satz ihn vorschlägt. Es passiert aber wenig: Es erscheint nur „Entkoffeiniert? Ja/Nein“, und der Begrüßungssatz wechselt dabei zu einem anderen. Nichts wird geloggt, und ich weiß nicht, ob ich etwas bewirkt habe.
3. Unklar: Die Überschrift „Dein Espresso“ steht über Cappuccino und Cold Brew, also über zwei Getränken, die beide kein Espresso sind. Unklar ist auch, warum Cappuccino weiß und Cold Brew beige gefüllt ist (ausgewählt? Vorschlag? deaktiviert?).
4. Der Hinweis „Noch kein Shot geloggt. Loggen geht ab einem Kaffee mit Profil — unter ‚Kaffees‘“ verrät, dass ich zuerst einen Kaffee mit „Profil“ anlegen muss. Was ein Profil ist, sagt mir niemand, und „unter Kaffees“ ist kein Link.
5. „Getränk wählen“ führt in eine „Bestellung“ mit „Personen / Mengen“ und „Für mich / für jemand anderen“. Das ist offenbar ein Bestellplaner für mehrere Leute, nicht das Protokoll, das ich erwartet hatte. Der Knopf-Text verspricht etwas Kleineres, als dahinter liegt.
6. Unter „Kaffees“ zeigt der leere Bestand „Kein Kaffee passt zur Auswahl.“, als hätte ich gefiltert. Suche, Sortierung und ein Schalter „nur aktive“ stehen schon da, obwohl es nichts zu suchen gibt.
7. Die Aromaschule („60 Aromen warten — fang irgendwo an.“) ist ein Geruchstraining. Was ich dafür brauche (ein Aromaset mit nummerierten Fläschchen?), steht nirgends.
8. In den Einstellungen steht unter „Daten“ ein Block „Migration aus Notion“ mit einer Collection-ID, „über den Notion-Connector in dieser Session gezogen“ und „siehe CLAUDE.md“. Das ist Entwicklertext in der Oberfläche, und ich weiß nicht, ob ich „Import ausführen“ drücken soll oder darf.
9. Gesamteindruck: ruhig und hochwertig gestaltet (Serifenschrift, warme Töne), klar für eine Person, die schon weiß, was sie tut. Für den ersten Start fehlt ein roter Faden: Erst einen Kaffee anlegen, dann ein Profil, dann loggen. Das muss ich mir aus einem Nebensatz erschließen.

Belege: [01](screens/01-erststart.png) · [02](screens/02-blind-cappuccino.png) · [03](screens/03-blind-getraenk-waehlen.png) · [04](screens/04-blind-kaffees.png) · [06](screens/06-blind-aromaschule.png) · [07](screens/07-blind-einstellungen.png)

---

## 3. Kernaufgaben

Abgeleitet aus Code und Konzept. Die Tap-Zahlen sind im Browser **gezählt**, nicht geschätzt, außer wo „geschätzt“ steht. Texteingaben zählen nicht als Taps.

**Prüfbestand:** einmal leer (Erststart), einmal realistisch: die echte Notion-Migration der App (8 Kaffees, 44 Shots), über „Datei importieren“ ergänzt um 48 Shots vom 05.11. bis 17.12.2026, 6 Verkostungen, 41 Bestellpositionen in 30 Bestellungen für drei Personen und neue Chargen mit Einwaage (Generator: Python, Ergebnis per App-Import validiert, 297 Datensätze).

### A · Den täglichen Shot loggen (täglich, mehrmals)

| | Weg | Taps |
| --- | --- | --- |
| **Ist** | Bar → Kachel „Cappuccino“ → „okay“ → zurück in der Bar | **2** |
| Ist, mit Abweichung | + je geändertem Wert: Feld, tippen, Tastatur zu. Bei schnellerem Lauf zusätzlich „fertig“ ([A4](screens/A4-nach-okay.png)) | 3–8 |
| Ist, erster Gebrauch eines Getränks | Kachel → „Entkoffeiniert?“ → (Bohne, falls mehrere passen) → Urteil | 3–4 |
| **Ideal** | Kachel → Urteil, die Bohnen- und Koffeinfrage richtig vorbelegt, danach eine Quittung mit „rückgängig“ | **2** |

Reibungspunkte:
- Die Kachel nimmt immer die Bohne der **letzten Bestellposition** und fragt nie nach Koffein ([A1](screens/A1-bar.png): nachmittags „Cappuccino · Bio Espresso DECAF“, ein Tap loggt am nächsten Morgen wieder entkoffeiniert). → F-01
- Der Schnellweg schreibt **keine Position**, das Ranking und die Kachel-Bohne lernen also nie aus dem Schnellweg. → F-01
- Der Bildschirm springt in den Tab „Kaffees“ ([A2](screens/A2-shot-erfassung.png)). Danach kommt keine Quittung und kein Rückgängig. → F-15, F-16
- Eine geänderte Preinfusion wird verworfen. → F-04
- Ein einzelner schneller Shot erzeugt „Einen Schritt feiner“ samt Pflicht-Tap „fertig“, auch nach „sehr gut“. → F-08

### B · Neue Packung / neuen Kaffee bis zum ersten Shot (wöchentlich)

| | Weg | Taps |
| --- | --- | --- |
| **Ist** | Kaffees → + → Name/Röster tippen → „Espresso“ → anlegen → + Profil → Name tippen → „wählen …“ → Setup → anlegen → Shot loggen → okay → **„Nicht gespeichert: keine aktuelle Charge“** ([B6](screens/B6-fehler-ohne-charge.png)) → Shot verwerfen → zurück → + Charge → Datum/Gramm → anlegen → Profil → Shot loggen → okay | **~17** + Sackgasse |
| **Ideal** | Kaffees → + „Neue Packung“ (Name, Röster, Röstdatum, Gramm, Zubereitung in *einem* Formular; Profil und Startwerte vom ähnlichsten bisherigen Kaffee) → „Ersten Shot loggen“ → Urteil | **~5** |

Reibungspunkte: Die Charge ist Pflicht, wird aber nirgends verlangt (F-11). Der Startwert für den Mahlgrad ist `0` statt eines geschätzten Werts ([B4](screens/B4-nach-profil-anlegen.png), F-12). Der Profilname ist Freitext, und sein Standardfall „Espresso“ triggert F-02. Die Symbolwahl ist ein zusätzlicher Schritt ohne Nutzen für die Aufgabe.

### C · Bestellung für zwei Personen aufnehmen und abarbeiten (mehrmals pro Woche)

| | Weg | Taps |
| --- | --- | --- |
| **Ist** | Getränk wählen → Cappuccino → hinzufügen → für jemand anderen → Lena → Cappuccino → hinzufügen → weiter zum Plan → abarbeiten → weiter → Bestellung abschließen | **11** (gemessen) |
| Ist, unterbrochen | Bildschirmsperre beim Abarbeiten → „Fortsetzen“ landet in der Aufnahme → Plan leer, „abarbeiten“ gesperrt ([C16](screens/C16-plan-nach-unterbrechung.png)) | **Sackgasse** |
| **Ideal** | Personen-Chips und Getränke-Chips auf einem Bildschirm (Person antippen = „für wen“, Getränk antippen = hinzufügen) → abarbeiten → je Durchgang „fertig“ | **~6** |

Reibungspunkte: Mit migrierten Kaffees gibt es **keine passende Bohne** (F-05). „für jemand anderen“ lässt erst „Julian“ ausgewählt ([C10](screens/C10-andere-person.png)). Der Plan nennt keine Personen und zeigt „keine Rüstzeiten“ ([C12](screens/C12-plan.png)). Schon das bloße Ansehen von „Getränk wählen“ legt eine offene Bestellung an ([C0](screens/C0-bar-fortsetzen-nach-blossem-ansehen.png)). Shots aus der Bestellung werden als „okay“ gespeichert (F-10).

### D · Einen Shot nachträglich bewerten und verkosten (mehrmals pro Woche)

| | Weg | Taps |
| --- | --- | --- |
| **Ist** | Historie → Shot suchen (Liste ohne Uhrzeit/Werte) → Shot → Urteil → Verkostungsbogen → 6 Größen → Aromen → speichern | **~12** + Suchen |
| **Ideal** | Historie mit Filter „noch offen“ → Shot (Zeile zeigt Uhrzeit, Output/Zeit) → Urteil → Bogen ohne Vorbelegung → speichern | **~10**, ohne Suchen |

Reibungspunkte: Es gibt keinen Filter „unbewertet“, und Bestellungs-Shots sehen bewertet aus (F-10). Der Bogen ist mit Idealwerten vorbelegt ([D3](screens/D3-verkostungsbogen.png), F-21). Ein Shot ist nicht korrigier- und nicht löschbar ([D2](screens/D2-shotblatt.png), F-09).

### E · Übungsdurchgang Aromaschule (2–3× pro Woche)

| | Weg | Taps |
| --- | --- | --- |
| **Ist** | Aromaschule → durchgang starten → liegt bereit → je Fläschchen: Familie wählen … → Familie → weiter → Nummer → auflösen → (25 s Pause) → weiter | 3 + **~6 je Fläschchen**, ≈ 51 für 8 (erstes Fläschchen gemessen, Rest geschätzt) |
| **Ideal** | Familie direkt als 9 Chips statt Dropdown (spart 1 Tap je Fläschchen) | ≈ 43 |

Reibungspunkte: Die Familienwahl ist ein Aufklappmenü vor neun festen Optionen ([E2](screens/E2-schritt.png), [E3](screens/E3-familie-liste.png)). Ein unterbrochener Durchgang wird von der Übersicht aus nicht angeboten, „durchgang starten“ bricht ihn still ab (F-25). Die Nummernkreise beim Bereitlegen sehen aus wie Knöpfe ([E1](screens/E1-start.png)).

### F · Sicherung (monatlich)

Einstellungen → „Datei exportieren“: **2 Taps**, Roundtrip verlustfrei (siehe F-07 für den Rückweg).

---

## 4. Top 10

Sortiert nach Nutzen für den Alltag. Jeder Punkt hat den „stärksten Einwand“-Check durchlaufen (Schritt 7). Das Ergebnis steht jeweils unter **Gegenprobe**.

### 1. Der Schnellweg lernt nicht und überspringt die Koffeinfrage (F-01) · Schwere 3
Kachel antippen → Shot. Dabei entsteht **keine Bestellposition**: gemessen 41 Positionen vor und nach dem Loggen. Ranking (`rangiereGetraenke`) und Kachel-Bohne (`juengsteBohneIdFuerGetraenk`, Bar.svelte:131) lesen aber nur Positionen. Wer hauptsächlich die Kachel nutzt, bekommt Reihenfolge und Bohne aus der letzten *Bestellung*, nicht aus dem eigenen Alltag. Die Kachel-Bohne wird ohne Prüfung von `aktiv` übernommen (Bar.svelte:386–412), und die Koffeinfrage entfällt ganz, auch im Fall 40–60 %, den CLAUDE.md „die wichtigste Zeile“ nennt.
**Gegenprobe:** Das Weglassen der Koffeinfrage ist eine dokumentierte Nutzerentscheidung (Backlog 14.09.). Sie setzt aber voraus, dass die Kachel-Bohne aktuell ist, und genau das stellt der fehlende Positionseintrag nicht sicher. Der Befund bleibt.
**Ideal:** Der Schnellweg schreibt eine Position (Person = Standard, Getränk, Bohne, Koffein). Die Kachel zeigt die Bohne aus `vorbelegung()` über die letzten 20 eigenen Positionen, und im 40–60-%-Fall stehen zwei Kacheln da („Cappuccino · Red Honey“ / „Cappuccino · Decaf“) statt einer Frage. Das bleibt bei zwei Taps.

### 2. Die Bar verliert Meldungen und Kennzahlen durch einen Absturz (F-02) · Schwere 4
`{#each meldungen.sichtbar as eintrag (eintrag.art + eintrag.name)}` (Bar.svelte:548) nutzt bei „Dial-in offen“ den **Profilnamen** als Schlüssel (Bar.svelte:265). Zwei aktive Kaffees mit je einem Profil „Espresso“ im Dial-in und ≥ 5 Shots ergeben denselben Schlüssel. Svelte wirft `each_key_duplicate`, und Meldungen und Kennzahlen verschwinden ([I1](screens/I1-bar-absturz-doppelter-schluessel.png), [10](screens/10-real-bar.png)). Der Fehler ist mit dem Prüfbestand reproduzierbar. In Produktion bleibt er stumm.
**Gegenprobe:** Er tritt nur auf, wenn genau diese zwei Meldungen die sichtbaren sind. Mit realen Daten ist das ein Normalzustand: Profile heißen nach der Zubereitung. Das ist dieselbe Fehlerklasse wie im Backlog vom 17.09. (`Verlaufskurve`, `Backup`), also systemisch.
**Ideal:** Schlüssel aus IDs (`art + kaffeeId/profilId`), dazu ein Test, der alle `{#each … (key)}` mit Textschlüsseln findet, analog zu `bildsprache.test.ts`.

### 3. Die Chargenrotation bucht auf die alte Packung (F-03) · Schwere 3
Nach jedem Shot setzt `chargeStatusAktualisieren` (bestand.svelte.ts:220) die **älteste nicht ausgeschiedene** Charge als aktuell (FIFO, vorrat.ts:164). Eine Charge ohne Einwaage scheidet nie aus. Belegt: Die neue Packung „L-1120“ (Röstung 20.11., 250 g) war aktuell. Nach dem ersten Shot sprang die App auf die Migrations-Platzhaltercharge (20.08., ohne Einwaage), und alle weiteren Shots landen dort. Die Bar meldet dann „Restmenge unbekannt“, und das Röstalter stimmt nicht mehr.
**Gegenprobe:** FIFO ist gewollt, weil Julian einfriert. Das gilt aber nur für Chargen mit bekannter Restmenge. Für Chargen ohne Einwaage ist „älteste zuerst“ ein Dauerzustand, kein Rotationsschritt. Der Befund bleibt.
**Ideal:** Rotation nur unter Chargen mit Einwaage. Eine neu angelegte Charge fragt einmal: „Die alte Packung (20.08.) ist leer?“ Ja / Nein, eingefroren.

### 4. Eine geänderte Preinfusion geht verloren (F-04) · Schwere 3
Die Shot-Erfassung zeigt Preinfusion als änderbares Feld, schreibt aber `pre: profil.ziel.pre` (ShotErfassung.svelte:256). Gemessen: Eingabe 9 s, gespeichert 6 s. Der Kommentar in Zeile 77 kennt das, die Oberfläche nicht.
**Gegenprobe:** keine. Ein Eingabefeld, das ignoriert wird, ist ein Fehler.
**Ideal:** `pre: istWerte.pre ?? profil.ziel.pre`. Oder das Feld ist nur lesbar.

### 5. Die Diagnose rät fachlich falsch (F-06) · Schwere 3
Am Shot nachgeprüft ([A8](screens/A8-diagnose-sauer-bitter.png)) und im Regelwerk (diagnose.ts:213–245, ShotErfassung.svelte:209):
- **„sauer + bitter“ → „Unterextraktion, feiner“.** Das ist bei Espresso das klassische Bild ungleichmäßiger Extraktion (Channeling): Ein Teil ist über-, ein Teil unterextrahiert. Feiner zu mahlen verschärft meist das Channeling. Ursache: Gleichstand der Achsen wird per Priorität zugunsten „Unterextraktion“ entschieden. Dasselbe gilt für „bitter + zu schnell“.
- **„zu stark“ → „KT zu hoch, KT −1“.** „Zu stark“ ist ein Konzentrationsbefund (Ratio zu kurz) und gehört zu „mehr Output“, das Gegenstück zu „flach → weniger Output“. Diese Achse fehlt ganz.
- **Der neue Wert wird vom Ziel aus gerechnet, nicht vom Ist.** Hast du für diesen Shot schon 2,50 statt 2,55 gemahlen und er war trotzdem sauer, schlägt die App 2,55 → 2,50 vor, also genau das, was gerade nicht gereicht hat.
- Der Vorschlag nennt keinen Zielwert („Mahlgrad feiner, Schrittweite nach Stärke“). „Übernehmen“ ändert also ein Rezept, ohne zu sagen, auf welchen Wert.

**Gegenprobe:** Die Regeln stammen aus dem Konzept, das ist eine bewusste Zusammenstellung. Die Tabelle dort enthält aber keine Zeile für „sauer + bitter“. Das Verhalten entsteht erst durch die Gleichstandsregel und ist damit nicht entschieden, sondern Nebenwirkung.
**Ideal:** Gleichstand Über/Unter → „Verteilung“. „zu stark“ → Output +2 g. Ausgangswert ist das Ist. Der Text lautet „Mahlgrad 2,55 → 2,50“.

### 6. Die Totzonen-Karte erklärt den Sweet Spot zum toten Bereich (F-07a) · Schwere 3
`findeTotzonen` (totzone.ts:31) bildet Cluster nur aus `daneben`-Shots. Ob im selben Bereich gute Shots liegen, prüft die Funktion nicht, schreibt aber „3× getestet, alle daneben“. Im Prüfbestand liegen in 2,5–2,6 über 40 okay/sehr-gut-Shots und 3 daneben, und genau dort steht die schraffierte Totzone ([H2](screens/H2-profilblatt-2.png)).
**Gegenprobe:** Mit reinen Dial-in-Daten (wenige Shots je Wert) stimmt die Aussage öfter. Mit wachsender Historie wird sie aber zwangsläufig falsch, und die Karte ist für genau diese Historie gebaut.
**Ideal:** Eine Totzone nur, wenn im Band ≥ 3 Shots liegen **und** der Anteil daneben ≥ 80 % ist. Der Satz nennt das Verhältnis („3 von 3 daneben“).

### 7. Shots sind nicht korrigierbar, Bestellungs-Shots sehen bewertet aus (F-09, F-10, F-16) · Schwere 3
Das Shotblatt erlaubt nur das Urteil. Werte ändern oder den Shot löschen geht nicht (Shotblatt.svelte, kein Lösch- oder Bearbeitungspfad). Ein falsch getippter Output bleibt für immer in Messreihe, Drift-Regel, Totzone und Vorrat. Shots aus der Bestellung bekommen `urteil: 'okay'` als Platzhalter (BestellungAbarbeiten.svelte:95) und sind von echten „okay“ nicht zu unterscheiden. Die Historie, laut Konzept „der einzige Ort, an dem bewertet wird“, kann also nicht zeigen, was noch zu bewerten ist. Nach dem Loggen gibt es weder Quittung noch Rückgängig.
**Gegenprobe:** K4 (Quittung) wurde bewusst entfernt. Das Rückgängig ist aber eine andere Funktion als die Quittung, und ohne Löschen gibt es gar keinen Rückweg.
**Ideal:** Kurze Zeile „Geloggt · rückgängig“ für 5 s in der Bar. Shotblatt mit ⋯ → bearbeiten/löschen. Urteil `offen` als vierter Zustand, und Filter „noch offen“ in der Historie.

### 8. Eine unterbrochene Bestellung ist nicht fortsetzbar (F-13) · Schwere 3
Nach „abarbeiten“ haben die Positionen einen `durchgangId`. Der Plan zeigt nur unverplante Positionen (BestellungPlan.svelte:29), und „Fortsetzen“ führt in die Aufnahme. Folge: Plan leer, „abarbeiten“ gesperrt ([C16](screens/C16-plan-nach-unterbrechung.png)). Der einzige Ausweg ist, die Bestellung abzubrechen und neu aufzunehmen, mit Leuten, die warten.
**Gegenprobe:** keine. Eine Bildschirmsperre beim Abarbeiten ist der Normalfall an der Maschine.
**Ideal:** „Fortsetzen“ führt zur Abarbeitung, sobald ein Durchgang existiert.

### 9. Datenwege überschreiben still (F-07, F-14) · Schwere 3
- **Import** schreibt per `put` über bestehende Datensätze, ohne Rückfrage und **ohne Gerätesicherung vorher** (Backup.svelte:67). Belegt: Profil-Mahlgrad 2,7 (neu) → nach Import einer älteren Datei 2,55, der neue Shot bleibt. Ein Mischstand ohne Hinweis, und der Speicher `schnappschuss` blieb leer.
- **Cloud mit zwei Geräten:** Beim stillen Abholen (`abholen`, cloud.ts:455) wird gemischt statt ersetzt. Was Gerät A gelöscht hat, lädt Gerät B wieder hoch. Belegt per Test (Szenario: B synchron, A löscht K6, B kommt zurück → Cloud enthält K6 wieder, ohne Konflikt). CLAUDE.md nennt das nur für „zusammenführen“, es passiert aber schon im konfliktfreien Normalfall.
**Gegenprobe:** Der Mehrgeräte-Abgleich ist als „Stufe 2, nicht gebaut“ markiert. Der Abholweg verspricht aber „holt still den Stand eines anderen“, und das ist für Löschungen falsch.
**Ideal:** Import mit Rückfrage („ersetzen“ oder „ergänzen“) und Gerätesicherung davor, wie bei der Aktualisierung. Beim konfliktfreien Abholen den Cloud-Stand **ersetzen**, nicht mischen, oder Löschmarken einführen.

### 10. Der erste Start führt in eine Sackgasse (F-11, F-05) · Schwere 3
Der Hinweis in der Bar sagt „Loggen geht ab einem Kaffee mit Profil“ (Bar.svelte:461). Es braucht aber auch eine Charge, die beim Anlegen nicht verlangt wird. Der erste Shot endet in „Nicht gespeichert · keine aktuelle Charge am Kaffee hinterlegt · nochmal speichern“, und „nochmal speichern“ kann nie gelingen ([B6](screens/B6-fehler-ohne-charge.png)). Dieselbe Einstiegslücke hat die Migration: `geeignetFuer` enthält dort Getränkenamen („Cappuccino“, migrieren.ts:130), das Formular speichert Zubereitungen („espresso“), und `bohnenSchnittmenge` (getraenk.ts:37) vergleicht exakt. Mit migrierten Kaffees findet die Bestellung **für kein Getränk** eine Bohne ([C3](screens/C3-nach-koffein.png)).
**Gegenprobe:** Ob das Live-Gerät die Kaffees inzwischen von Hand korrigiert hat, kann ich nicht prüfen. Der Code-Fehler bleibt.
**Ideal:** Das Kaffee-Formular legt eine Charge mit an (Röstdatum, Gramm), und der Erststart-Faden K62 wird tatsächlich gezeigt. `geeignetFuer` wird beim Laden normalisiert (Getränk → Zubereitung).

---

## 5. Alle Befunde

| ID | Dim. | Stelle | Beobachtung | Warum es stört | Schwere | Beleg | Lösungsvorschlag | Alternativen | Aufwand |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | 2, 10 | Bar, Kachel | Schnellweg schreibt keine Position, nimmt die Bohne der letzten Bestellposition (auch inaktive), fragt nie nach Koffein | Ranking friert ein, ein Tap loggt die falsche Bohne | 3 | Bar.svelte:131, :386–412; DB: 41 Positionen vorher/nachher; [A1](screens/A1-bar.png) | Position schreiben, Bohne über `vorbelegung()`, im 40–60-%-Fall zwei Kacheln | Kachel zeigt „Bohne ▾“ als zweite Zeile zum Wechseln | M |
| F-02 | 10, 17 | Bar, Meldungen | `each`-Schlüssel `art + name`, doppelte Profilnamen → `each_key_duplicate`, Meldungen und Kennzahlen fehlen | Dashboard leer, stumm in Produktion | 4 | Bar.svelte:548, :265; [I1](screens/I1-bar-absturz-doppelter-schluessel.png) | ID-Schlüssel; Test gegen Textschlüssel | Index als Schlüssel | S |
| F-03 | 10, 11 | Chargenrotation | FIFO wählt die älteste Charge ohne Einwaage, neue Packung wird verdrängt | Verbrauch, Röstalter und Restmenge falsch | 3 | bestand.svelte.ts:220–241, vorrat.ts:164; DB-Auszug im Text | Rotation nur mit bekannter Restmenge; „alte Packung leer?“ beim Anlegen | Neueste statt älteste, wenn Einwaage fehlt | S |
| F-04 | 10, 11 | Shot-Erfassung | Preinfusion editierbar, aber nicht gespeichert | Stiller Datenverlust | 3 | ShotErfassung.svelte:256; Messung 9 s → 6 s | `istWerte.pre` speichern | Feld schreibgeschützt | S |
| F-05 | 10 | Migration → Bestellung | `geeignetFuer` = Getränkename statt Zubereitung | Bestellung findet keine migrierte Bohne | 3 | migrieren.ts:130, getraenk.ts:37; [C3](screens/C3-nach-koffein.png) | Normalisieren beim Laden + Migrationstest | Vergleich case-insensitiv über Getränk→Zubereitung | S |
| F-06 | 10 | Diagnose | sauer+bitter → feiner; „zu stark“ → KT; Basis Ziel statt Ist; kein Zielwert im Text | Fachlich falsche Rezeptänderung | 3 | diagnose.ts:213–245, ShotErfassung.svelte:209; [A8](screens/A8-diagnose-sauer-bitter.png) | Gleichstand → Verteilung; Konzentrationsachse; Ist als Basis; „2,55 → 2,50“ | Bei Gleichstand gar keinen Vorschlag | M |
| F-07a | 10 | Profilblatt, Verlauf | Totzone aus nur daneben-Shots, Satz „alle daneben“ falsch | Sweet Spot wird als tot markiert | 3 | totzone.ts:31–57; [H2](screens/H2-profilblatt-2.png) | Anteil ≥ 80 % bei ≥ 3 Shots im Band | Nur die letzten 30 Tage | S |
| F-07 | 11 | Einstellungen, Import | Import ohne Rückfrage, ohne Gerätesicherung, mischt alt über neu | Neuere Änderungen still zurückgesetzt | 3 | Backup.svelte:67, export.ts `importiere`; Test 2,7 → 2,55; [G1](screens/G1-import-ohne-rueckfrage.png) | Rückfrage „ersetzen/ergänzen“ + `schnappschussAnlegen` | Neuere `ts` gewinnt | S |
| F-08 | 10, 7 | Shot-Erfassung, Drift | Ein einzelner Shot schneller als die Historie → „Einen Schritt feiner“ + Pflicht-Tap, auch nach „sehr gut“; ohne Übernehmen-Knopf | Alarm ohne Inhalt, widerspricht K6/K68 | 2 | drift.ts:68–73, ShotErfassung.svelte:285; [A4](screens/A4-nach-okay.png) | Erst bei 2 Shots in Folge außerhalb Spielraum; nicht nach „sehr gut“; nicht blockierend | Als Zeile im Profilblatt statt im Pfad | S |
| F-09 | 7, 11 | Historie, Shotblatt | Shot weder bearbeit- noch löschbar | Fehler bleiben in allen Auswertungen | 3 | Shotblatt.svelte (kein Pfad); [D2](screens/D2-shotblatt.png) | ⋯ → bearbeiten / löschen mit Bestätigung | „Ausblenden“ statt löschen | M |
| F-10 | 10, 3 | Bestellung → Historie | Platzhalter-Urteil „okay“ für Bestellungs-Shots | Unbewertet nicht auffindbar, Statistik verzerrt | 3 | BestellungAbarbeiten.svelte:95 | Urteil `offen`; Historie-Filter „noch offen“ | Flag `urteilVorlaeufig` | M |
| F-11 | 1, 9 | Kaffee anlegen | Keine Charge beim Anlegen, Shot endet in „nochmal speichern“-Schleife; Einstiegssatz nennt Charge nicht | Erster Gebrauch scheitert | 3 | KaffeeNeu.svelte, ShotErfassung.svelte:235–240; [B6](screens/B6-fehler-ohne-charge.png) | Charge im Anlegeformular; Fehlertext mit Link „Charge anlegen“ | Platzhalter-Charge (gekennzeichnet) | S |
| F-12 | 9, 10 | Profil anlegen | Mahlgrad-Start `0`, Kessel leer, Werte nicht als geschätzt gekennzeichnet (K64 nicht umgesetzt); Sculptor-Skala 3,6–4,0, echte Werte 2,55 | Startwert unbrauchbar, Skala widerspricht Daten | 2 | Kaffeeblatt.svelte:326; stammdaten.ts:21; [B4](screens/B4-nach-profil-anlegen.png) | Startwerte vom ähnlichsten Profil, als „≈“ markiert; Skala korrigieren | Leer statt 0 | S |
| F-13 | 3, 7 | Bestellung | Unterbrochenes Abarbeiten nicht fortsetzbar | Sackgasse mit wartenden Gästen | 3 | BestellungPlan.svelte:29; [C16](screens/C16-plan-nach-unterbrechung.png) | „Fortsetzen“ → Abarbeiten, wenn Durchgänge existieren | Plan zeigt auch verplante Durchgänge | S |
| F-14 | 11 | Cloud-Sicherung, 2 Geräte | Abholen mischt statt zu ersetzen, Löschungen kehren zurück (auch ohne Konflikt) | Gelöschtes taucht wieder auf | 3 | cloud.ts:437–470; Test `audit-cloud.test.ts` (nicht im Repo) | Konfliktfrei ersetzen; Löschmarken | Löschen erst nach „überall gelöscht“ | M |
| F-15 | 3 | Shot-Erfassung | Aus der Bar geöffnet, aktiv ist der Tab „Kaffees“ | Ortsgefühl bricht | 1 | [A2](screens/A2-shot-erfassung.png) | Tab aus Herkunft ableiten | Eigene Route unter `/bar` | S |
| F-16 | 7 | Nach dem Loggen | Keine Quittung, kein Rückgängig | Fehl-Tap unbemerkt und unumkehrbar | 2 | K4 aufgehoben; [A1](screens/A1-bar.png) | 5-s-Zeile „Geloggt · rückgängig“ | — | S |
| F-17 | 10 | Shot-Erfassung, Spielraum | Gleitkomma-Vergleich ohne Epsilon: Ziel 25,2 / Ist 25,6 gilt als außerhalb (169 Fälle 25–60 g) | Falscher Alarm am Rand | 2 | IstGegenZiel.svelte:66; `domain/spielraum.ts` hat Epsilon, wird aber nicht genutzt | `pruefeSpielraum` aus der Domäne verwenden | — | S |
| F-18 | 6 | Global | Zurück 38×38, Textfelder 26–38 px hoch, Ist-Felder 61×34 | Unter 44 px, Fehltaps an der Maschine | 2 | Messung in a1/b1 (Tabelle Kap. 8) | Mindesthöhe 44 px | — | S |
| F-19 | 13 | Global | Kontrast `#8a8175` auf `#f1ebe1` = 3,23:1 bei 10,5–12 px; Akzent `#a2643b` 4:1 bei 11 px | WCAG-AA-Verstoß, 8–23 Stellen je Bildschirm | 2 | axe-core: Bar 14, Historie 23, Shot 12 | `--gedaempft` auf ≥ 4,5:1, Gruppenkopf ≥ 12 px | — | S |
| F-20 | 13 | Global | Alle Schriftgrößen in px; Root 200 % ändert nichts | Systemschriftgröße wird ggf. ignoriert | 2 | tokens.css:158ff.; [F3](screens/F3-root-200prozent.png), [F4](screens/F4-zoom150.png) (150 % schneidet Kacheln/Tabs ab) | rem-Tokens, Layout bei 200 % prüfen | — | M |
| F-21 | 10 | Verkostungsbogen | Mit Idealwerten vorbelegt (saftig, rund, präsent); Speichern ohne Berührung = „ideal“ | Daten driften zum Ideal, K12-Logik gespiegelt | 2 | [D3](screens/D3-verkostungsbogen.png) | Ohne Vorbelegung; nicht angefasste Größen = nicht erhoben | „wie letztes Mal“ als expliziter Knopf | S |
| F-22 | 13 | Shot-Erfassung | Ist-Felder ohne Label (axe *critical*) | Screenreader liest „Eingabefeld“ | 2 | axe `label` ×3 | `aria-label` aus Zeilenlabel | — | S |
| F-23 | 3, 9 | Bar | „und 9 weitere“ ist kein Link | Meldungen unerreichbar | 2 | Bar.svelte:575; [11](screens/11-bar-nur-migration.png) | Antippbar → Liste aller Meldungen | — | S |
| F-24 | 2 | Bar | „Getränk wählen“ legt sofort eine offene Bestellung an | Bloßes Ansehen erzeugt „Fortsetzen ×“ | 2 | Bar.svelte:348; [C0](screens/C0-bar-fortsetzen-nach-blossem-ansehen.png) | Bestellung erst mit erster Position anlegen | — | S |
| F-25 | 7 | Aromaschule | Übersicht bietet laufenden Durchgang nicht an; „durchgang starten“ bricht ihn still ab | Unterbrochene Übung verloren | 2 | Uebungsmodus.svelte:350–358; DB: `abgebrochen`, `laufend` | „Fortsetzen (3 von 8)“ auf der Übersicht | — | S |
| F-26 | 8, 16 | Einstellungen | Migrationsblock mit Collection-ID, „siehe CLAUDE.md“, „in dieser Session gezogen“ | Entwicklertext; Knopf mit Datenrisiko auf frischem Gerät | 2 | [07](screens/07-blind-einstellungen.png); Migration.svelte | Block entfernen (Migration ist erledigt) | Hinter „Entwickler“ | S |
| F-27 | 15 | Bundle | Notion-Seed (Seiten-URLs, Collection-ID, Notizen) im öffentlichen JS-Bundle; Repo öffentlich | Persönliche Arbeitsbereichs-IDs öffentlich | 1 | Migration.svelte:20; `grep e8d341c9 dist/assets/*.js` | Seed aus dem Bundle nehmen | — | S |
| F-28 | 10, 11 | Migration | Setup nur nach Mühle: Pour-Over-Profil → Espresso-Setup, Cold Brew → Espresso, Filter → Moka; Röstdatum aller Chargen = Migrationstag; Ziel-MG 3,9 im eigenen „toten Bereich“ 3,75–3,90 | Platzhalter sehen aus wie Daten (Verstoß gegen eigene Regel); „alt“-Meldungen | 2 | migrieren.ts:136, :183, :282 | Prüfbericht ergänzen; Platzhalter als „unbekannt“ | — | S |
| F-29 | 8 | Bar | „Dein Espresso“ über Cappuccino/Cold Brew/Pour Over | Begriff falsch | 1 | Bar.svelte:469 | „Dein Kaffee“ oder ohne Überschrift | — | S |
| F-30 | 8 | Global | Dezimalpunkt statt Komma („2.6 statt 2.55“, „17.8 g“) | Uneinheitlich mit „0,4 g“, deutsch falsch | 1 | [A5](screens/A5-alltagskorrektur.png) | `Intl.NumberFormat('de-DE')` überall | — | S |
| F-31 | 8 | Verkostung | „Namen vollständig, 57 von 60 Datenblättern mit Volltext“; „bipolar/einseitig“ als Erklärtext | Projektstatus und Fachjargon im Bogen | 1 | aromen.ts:336; [D3](screens/D3-verkostungsbogen.png) | Entfernen; Erklärung als Bild statt Text | — | S |
| F-32 | 8, 16 | Plan | „keine Rüstzeiten“ als einziger Satz über dem Plan | Erklärt etwas, das K48 bewusst nicht zeigt | 1 | BestellungPlan.svelte:261; [C12](screens/C12-plan.png) | Entfernen; stattdessen geschätzte Dauer | — | S |
| F-33 | 4 | Plan/Abarbeiten | Keine Personennamen je Durchgang, Verschnitt ohne Gramm, „verwerfen“ mehrdeutig | Wer bekommt welche Tasse? Was wird verworfen? | 2 | [C12](screens/C12-plan.png), [C13](screens/C13-abarbeiten.png) | „Lena · Cappuccino + Extra“, „9 g Verschnitt“, „Rest weggießen“ | — | S |
| F-34 | 5 | Shot vs. Abarbeiten | Gleiche Werte heißen „Parameter/Ziel“ bzw. „Ziel/Ergebnis“ | Was ist Ziel, was ist Ist? | 2 | [A2](screens/A2-shot-erfassung.png) vs. [C13](screens/C13-abarbeiten.png) | Einheitlich „Eingestellt“ / „Gemessen“, Ziel als Meta | — | S |
| F-35 | 6, 7 | Diagnose-Chips | Ausgewählte Chips springen an den Anfang | Ziele verschieben sich unter dem Daumen | 2 | [A6](screens/A6-diagnose-chips.png) → [A8](screens/A8-diagnose-sauer-bitter.png) | Feste Position, nur Zustand ändert sich | — | S |
| F-36 | 5 | Chips | Serifenschrift auf Bedienelementen (Chips) | Widerspricht eigener Regel, `bildsprache.test` fängt es nicht | 1 | Chips.svelte:197, :240 | Sans | — | S |
| F-37 | 9 | Kaffees leer | „Kein Kaffee passt zur Auswahl.“ beim Erststart, dazu Suche/Sortierung für 0 Einträge | Falscher Leerzustand | 1 | [04](screens/04-blind-kaffees.png) | Leerzustand „Noch kein Kaffee · + anlegen“ | — | S |
| F-38 | 1 | Erststart | K62-Startkette (Kaffee · Getränk · Gerät) fehlt | Kein roter Faden | 2 | [01](screens/01-erststart.png) | K62 bauen oder Hinweis als Link | — | M |
| F-39 | 4 | Historie | Liste ohne Uhrzeit und Werte, Urteile nur grauer Text | Für ein Laborbuch fehlt das Wichtigste | 2 | [D1](screens/D1-historie.png) | Zeile: Uhrzeit · Output/Zeit · MG, Urteil farbig | — | S |
| F-40 | 10 | Vorrat | `Math.round` für Bezüge: 27 g / 18 g → „2 Bezüge“ | Überschätzt, „knapp“ kommt zu spät | 1 | vorrat.ts:84 | `Math.floor` | — | S |
| F-41 | 12 | Bundle | Ein Chunk 820 KB (243 KB gzip), Datenblätter 290 KB beim Start; Precache 1,6 MB inkl. kyrillisch/griechisch/vietnamesisch | FCP 3,0 s (Lighthouse Mobile), unnötiger Speicher | 2 | `ls dist/assets`; Lighthouse 85 | Datenblätter lazy laden, nur Latin-Fonts | — | S |
| F-42 | 14 | Manifest | `background_color #23140d` (dunkel) zu hellem Theme `#f1ebe1` | Dunkler Splash vor heller App | 1 | vite.config.ts:46 | Gleiche Farbe wie `--grund` | — | S |
| F-43 | 2 | Personen | Enter legt keine Person an | Tastatur-„Fertig“ tut nichts | 1 | [C7](screens/C7-person-anlegen.png) | Enter = anlegen | — | S |
| F-44 | 6 | Bestellung | „für jemand anderen“ lässt „Julian“ gewählt | Erwartung: Personenauswahl leer | 1 | [C10](screens/C10-andere-person.png) | Auswahl leeren, Liste offen | — | S |
| F-45 | 10 | Bestellung | Positionen abgebrochener Bestellungen zählen ins Ranking | Verzerrte Vorbelegung | 1 | `rangiereGetraenke` ohne Statusfilter | Nur abgeschlossene zählen | — | S |
| F-46 | 17 | Domäne | `pruefeSpielraum` getestet, aber ungenutzt; UI rechnet selbst (ohne Epsilon); deutsche Sätze dort mit „ae“ | Doppelte Logik, Tests schützen das Falsche | 2 | spielraum.ts:58ff., IstGegenZiel.svelte:66 | Eine Quelle | — | S |
| F-47 | 17 | Test-Lücke | Absturzklasse „Text als `each`-Schlüssel“ zum dritten Mal | Wiederkehrend, in Produktion stumm | 2 | Backlog 17.09.; F-02 | Lint-Test analog `bildsprache.test.ts` + Fehlergrenze mit Meldung | — | S |
| F-48 | 16 | Profil anlegen | Symbolwahl (7 Symbole) im Anlegeformular | Extra-Schritt ohne Funktion | 1 | [B3](screens/B3-profil-neu.png) | Symbol aus Setup ableiten | — | S |
| F-49 | 7 | Aromaschule | Nummernkreise beim Bereitlegen sehen aus wie Knöpfe, sind aber keine | Falsche Affordanz | 1 | [E1](screens/E1-start.png) | Als Text/Liste darstellen | — | S |
| F-50 | 2 | Aromaschule | Familie per Aufklappmenü statt 9 Chips | +1 Tap je Fläschchen | 1 | [E2](screens/E2-schritt.png) | Chips | — | S |
| F-51 | 8 | Bestand | `250g` vs. `250 g` | Inkonsistent | 0 | [B8](screens/B8-mit-charge.png) | Leerzeichen | — | S |

---

## 6. Grundsatzfragen

1. **„Kein Rückgängig, keine Quittung“ (K4 aufgehoben) zusammen mit „Shot nicht editierbar“.** Einzeln vertretbar, zusammen nicht: Jeder Fehl-Tap ist endgültig und vergiftet die Kurven, die das Konzept als „das Interessanteste“ bezeichnet. Ein Laborbuch braucht Korrektur, und zwar mit Spur (bearbeitet am …), nicht ohne.
2. **Fastway ohne Koffeinfrage (Backlog 14.09.) gegen K56.** Die 40–60-%-Regel ist die stärkste Idee im Ranking. Der Schnellweg, also der häufigste Weg, setzt sie außer Kraft. Vorschlag: Die Regel nicht als Frage umsetzen, sondern als zwei Kacheln. Das hält zwei Taps und rät trotzdem nicht.
3. **„Bewertet wird nur in der Historie“ (K57) ohne Inbox.** Wenn die Historie der einzige Bewertungsort ist, muss sie zeigen, was offen ist. Sonst wird K57 zu „es wird nicht bewertet“.
4. **Diagnose als festes Regelwerk mit sechs Zeilen.** Gleichstände, fehlende Konzentrationsachse und die Ziel-statt-Ist-Basis zeigen, dass das Regelwerk ohne Testfälle aus Barista-Sicht gewachsen ist. Vorschlag: eine Tabelle „Befund → erwarteter Vorschlag“ mit 20 realen Kombinationen als Test, gegen die jede Regeländerung läuft.
5. **Spielraum „nur als Satz, nicht als Zahl“.** Der Satz lautet heute „mehr als das Ziel, außerhalb des Spielraums (± 2 s)“, ist also doch eine Zahl und wirkt formelhaft. Konsequenter wäre „lief 4 s länger“: kurz, konkret, und genau die Information, die man an der Maschine braucht.
6. **Mengen-Modus und Personen-Modus nebeneinander.** Zwei Aufnahmewege für dieselbe Aufgabe verdoppeln Bedien- und Fehlerflächen. Den Mengen-Modus habe ich nicht durchgespielt. Schon der Personen-Modus allein zeigt drei Reibungen (F-24, F-44, F-13). Prüfenswert ist ein Bildschirm mit optionalen Personen-Chips und Getränke-Chips für beide Fälle.
7. **„Keine Gamification“, aber Aromaschule als Haupt-Tab mit Wochenziel-Meldung in der Bar.** Konsistent begründet, aber der Bar-Platz ist knapp (max. 2 Meldungen). Eine Trainingserinnerung kann eine Bohnen-Meldung verdrängen. Prüfenswert: Trainingsmeldung nur, wenn keine Kaffee-Meldung offen ist.
8. **Kesseltemperatur `−27 K` als geschätzte Brühtemperatur.** Fachlich als Gattungsregel vertretbar. Die Anzeige „≈93 °C“ beim Profil (Mozzafiato, KT 120) erscheint aber ohne erkennbaren Hinweis auf die Quelle. Die Herkunft ist nur über das Tildezeichen erkennbar. Eine Legende habe ich auf dem Profilblatt nicht gefunden (nicht systematisch gesucht).

---

## 7. Stärken, die bleiben sollen

- **Schichtentrennung mit Test-Erzwingung** (`tests/schichten.test.ts`, `bildsprache.test.ts` als Sperrklinke). Das ist selten und wertvoll.
- **Bündelung und Verschnitt:** Die Tabelle aus CLAUDE.md ist nachgerechnet und stimmt in allen fünf Zeilen (`plan.ts`). Mitrechnen statt Warnen ist die richtige Haltung.
- **Vorbelegung mit Begründung** („11 von 20 zuletzt“) und die Nicht-Vorbelegung bei 40–60 %, sichtbar in der Bestellung ([C2](screens/C2-cappuccino-gewaehlt.png)).
- **K12 bei Rezeptänderungen:** „Als neuen Ausgangswert übernehmen?“ ohne Vorauswahl ([A5](screens/A5-alltagskorrektur.png)).
- **Export:** verlustfreier Roundtrip (297 Datensätze, sortiert identisch), Schema-Validierung vor dem Schreiben, alles-oder-nichts-Transaktion.
- **Update-Prompt mit Gerätesicherung davor** und dem Schnappschuss-Speicher bewusst außerhalb des Exports.
- **Offline:** Service Worker aktiv, App lädt ohne Netz vollständig ([F5](screens/F5-offline-reload.png)).
- **Bildsprache:** ruhig, warm, sehr konsistent. Der Dunkelmodus ist sauber umgesetzt ([F1](screens/F1-dunkel-bar.png)).
- **Kein Timer, keine Ansagen, keine Gamification:** Die Liste „bewusst nicht gebaut“ ist die beste Produktentscheidung des Projekts.
- **Aromaschule:** Verdecktes Ziehen mit Zusatzfläschchen, Auflösung über alle 60 Nummern und ein Leitner-System mit sturen Intervallen sind didaktisch durchdacht.
- **Sicherheit:** kein `{@html}`, Chat-Links nur http(s) (Schema), Token nur im localStorage und nie im Export.

---

## 8. Nicht geprüft

| Was | Warum |
| --- | --- |
| Echtes Telefon (Galaxy S25), Haptik, Tastaturverhalten, Safe Areas, Installation als PWA | Nur Chromium-Emulation verfügbar. Die Installation (`beforeinstallprompt`) ist headless nicht auslösbar. |
| Android-Systemschriftgröße | Nur über Root-Schriftgröße und CSS-`zoom` simuliert ([F3](screens/F3-root-200prozent.png), [F4](screens/F4-zoom150.png)), nicht über die echte Chrome-Textskalierung. |
| Cloud-Sicherung gegen echtes GitHub | Kein Token und keine Freigabe. Geprüft nur mit der Test-Attrappe aus `cloud.test.ts` (Szenario F-14 als eigener Test im Scratchpad, nicht eingecheckt). |
| Update-Ablauf mit echter neuer Version | Erfordert zwei Deployments. Nur der Code (`Aktualisierung.svelte`, `schnappschuss.ts`) wurde gelesen. |
| `navigator.storage.persist()` | Headless verweigert. Dass der Hinweis „könnte das Gerät deine Daten löschen“ erscheint, ist daher erwartbar, nicht beurteilbar. |
| Screenreader (TalkBack) | Nur axe-core und Lighthouse, kein echter Screenreader. |
| Kompletter Übungsdurchgang über 8 Fläschchen, Kontrast- und Reverse-Durchgang, 25-s-Pause | Erstes Fläschchen bis zur Auflösung geprüft. Die übrigen Taps sind geschätzt. |
| Gussplan-Editor, Cold-Brew-Ansätze, Temperatur-Referenztabelle, Beobachtungen, Werkstattbericht | Aus Zeitgründen nicht durchgespielt. |
| Live-Datenbestand auf deinem Gerät | Ob F-05/F-28 dort schon von Hand korrigiert sind, ist von hier aus nicht prüfbar. |
| Lighthouse gegen die Vercel-Produktion | Ausgehendes Netz zu `vercel.app` in dieser Umgebung gesperrt. Gemessen wurde lokal (`vite preview`, simuliertes Mobilnetz). |

**Messwerte im Überblick:** Lighthouse Mobile (lokal): Performance 85, Barrierefreiheit 94, Best Practices 100; FCP 3,0 s, LCP 3,4 s, TBT 140 ms, CLS 0. axe-core (WCAG 2 A/AA + Best Practice): ausschließlich `color-contrast` (8–23 je Bildschirm) und `label` (3 auf der Shot-Erfassung). Unit-Tests: 45 Dateien, 931 Tests, grün.
