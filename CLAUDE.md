# Brühwerk

Ein Laborbuch für Kaffee. PWA, offline-first, für ein Telefon, für einen Menschen.

Live: **https://bruehwerk.vercel.app** — Vercel baut aus `master`.

Dieses Dokument enthält nur, was man dem Projekt nicht ansieht. Allgemeine
Arbeitsregeln stehen in `~/.claude/CLAUDE.md` und werden hier nicht wiederholt.

**Die sieben Anthropic-Strategien** (Paket 00, spätester Termin vor der ersten
Zeile Anwendungscode) sind mit `~/.claude/CLAUDE.md` bereits umgesetzt — dort
stehen sie als Arbeitsregeln, nicht hier noch einmal dupliziert.

---

## Wo die Wahrheit steht

**`docs/konzept.md` ist die Quelle, nicht dieses Dokument.** Fassung 9, 20.08.2026,
mit 79 eingearbeiteten Gestaltungspunkten (`K1`–`K79`). Jede Zahl, jede Regel und
jede Formel unten steht dort ausführlich begründet. Bei Widerspruch gewinnt das
Konzept — und dann gehört dieses Dokument korrigiert.

`docs/konzept-nachzug.md` ist das Register: welcher K-Punkt an welcher Stelle im
Konzept seine Hauptstelle hat. Nützlich, wenn im Code ein `K42` auftaucht und
unklar ist, worauf es sich bezieht.

**Code-Kommentare verweisen auf K-Nummern.** Das ist Absicht: eine Regel, deren
Herkunft man nachschlagen kann, wird seltener aus Versehen wegoptimiert.

---

## Datenquelle

Es gibt **keine API und kein Backend als Wahrheit.**

- **IndexedDB ist die Wahrheit.** Schreiben ist sofort und offline. Es gibt
  keinen Zustand, in dem ein Netzfehler das Loggen blockiert.
- **Cloud-Backup ist entkoppelt** und darf ausfallen, ohne dass die Bedienung
  es merkt. Seit 14.11.2026: ein **privates GitHub-Repo** (`daten/cloud.ts`),
  beschrieben direkt aus der App über die Contents-API mit einem Token, der nur
  dieses eine Repo darf. Gewählt, weil kostenlos, ohne Stilllegung bei
  Inaktivität (Supabase legt kostenlose Projekte nach 7 Tagen still) und ohne
  eigenen Server — jede Sicherung ist ein Commit. Zugang und Zustand liegen im
  **localStorage, nie in IndexedDB**, sonst stünde der Token in jedem Export.
  Zwei Schutzregeln, beide getestet: ein neues Gerät sichert erst nach der
  Entscheidung „holen oder überschreiben", und ein anderes Gerät wird nie
  still überschrieben (`sha`-Prüfung → Konflikt → „zusammenführen", dabei
  gilt dieses Gerät). In der Bar erscheint „Sicherung wartet" erst nach
  **drei Tagen** ohne gelungene Sicherung (ersetzt K77s „ab dem zweiten
  Versuch"). **Abholen** (Nachzug 14.11.2026, `abholen`): beim Start und bei
  jeder Rückkehr in die App holt ein Gerät den Stand eines anderen still —
  aber nur, wenn es selbst nichts Ungesichertes hat; sonst Konflikt. Ohne das
  sicherte das Tablet nur und zeigte nie, was am Telefon geloggt wurde.
  Echter Abgleich je Datensatz für parallele Geräte ist Stufe 2 und noch
  nicht gebaut: Löschungen kommen beim Zusammenführen zurück.
- **Der Speicher wird angefordert, nicht angenommen.** `daten/speicher.ts` bittet
  beim Start um `navigator.storage.persist()`. Ohne das gilt IndexedDB dem
  Browser als *best effort* — bei Speicherdruck darf Chrome die Datenbank
  räumen, ohne Rückfrage. Chrome kann die Bitte ablehnen, deshalb steht die
  Antwort als Satz in den Einstellungen unter „Daten": „nicht dauerhaft" soll
  ein sichtbarer Zustand sein und keine stille Annahme.
- **Manueller Datei-Export** ist der zweite, anbieterfreie Backup-Weg. Er muss
  auch dann noch funktionieren, wenn der Cloud-Dienst eingestellt wird.
- **Notion fließt genau einmal hinein** (Paket 02) und wird danach nicht mehr
  gebraucht. **Dieses Repo bekommt nie einen `NOTION_TOKEN`.** Die Migration
  läuft aus dem Velora-Repo und erzeugt eine Seed-Datei.

Das Velora-Repo ist reine Rezept-Referenz. Nichts wird geteilt, nichts
transplantiert — außer den Daten, einmalig.

### Die PWA-Hülle

Seit dem 08.09.2026 gibt es sie überhaupt erst: Manifest, Service Worker und
Icon kamen über `vite-plugin-pwa` (`vite.config.ts`). Davor war Brühwerk trotz
des eigenen Untertitels keine PWA — die *Daten* lagen offline, die *App* nicht,
und ohne Netz blieb der Bildschirm leer.

Die Icons liegen als Paket in `public/icons` (mit eigener `README.txt`) und
kommen von Julian, nicht aus dem Code. Zwei Fassungen, und der Unterschied ist
kein Zufall: die `any`-Icons tragen den Schriftzug, das `maskable` nur die
Tasse. Android schneidet das Icon in seine eigene Form, und ein Wort am Rand
wäre das erste, was dabei wegfällt.

**Die App fragt, bevor sie sich austauscht** (`registerType: 'prompt'`).
`Aktualisierung.svelte` zeigt zwischen Inhalt und Tab-Leiste einen Hinweis mit
„Jetzt aktualisieren“ und „später“ und sieht stündlich selbst nach. Ein
stilles Update zöge den Boden unter einer halb ausgefüllten Shot-Erfassung
weg — und vor allem gäbe es keinen Moment, in dem feststeht, dass gleich
aktualisiert wird. Genau den braucht die Sicherung:

**Vor jeder Aktualisierung legt die App eine Sicherung an**
(`daten/schnappschuss.ts`) — denselben vollständigen Bestand, den auch der
Datei-Export schreibt, nur im Gerät, ohne Dialog. Die letzten drei bleiben
liegen und stehen in den Einstellungen unter „Daten“ zum Zurückspielen.
Schlägt das Sichern fehl, wird **nicht** aktualisiert.

Der Store `schnappschuss` liegt bewusst **außerhalb von `SAMMLUNGEN`**. Läge
er drin, wäre er Teil des Exports (Sicherungen in Sicherungen) und würde beim
Zurückspielen überschrieben — ausgerechnet das, was man dann noch braucht,
wenn auch der erste Versuch danebenging. `daten/schnappschuss.test.ts` hält
beides fest.

### Was die Migration reparieren muss

In Notion stehen 14 Dial-in-Shots als `### Shot 1…14`, die App schrieb sie
später als `####`. Sobald ein `heading_4` existierte, las der alte Parser jedes
`###` als Variantennamen — die 14 Shots waren unsichtbar. **Der Import muss
beide Formate lesen.** Ein Prüflauf meldet jeden nicht eindeutig zuordenbaren
Datensatz, statt ihn stillschweigend fallen zu lassen.

Ebenfalls aus der Migration: `MG` bedeutet je Kaffee etwas anderes (3,70 =
Timemore Sculptor, 65 = KINGrinder-K6-Klicks). Das Setup wird aus dem
Wertebereich erschlossen: `3,x` → Sculptor, `60–70` → K6.

---

## Architektur: die Schichten

```
src/
  domain/     reines TypeScript. Planer, Spielraum, Diagnose, Ranking, ki/.
  daten/      IndexedDB, zod-Schemata, Sync, Export, ki.ts (Netz zur KI).
  muster/     der Baukasten (E1, Dezember 2026) samt Fachmustern und tokens.css.
  bereiche/   Alltag · Bestellung · Kaffees · Historie · Einstellungen.
api/
  ki.ts       Vercel-Funktion, einzige Stelle mit dem API-Schlüssel (E4).
```

**`domain/` und `daten/` importieren nichts von Svelte.** `domain/` kennt
zusätzlich nicht einmal `idb` — es rechnet, es speichert nicht.

Das ist die zentrale Entscheidung des Projekts, nicht die Wahl des Frameworks.
Die teuren Teile — Bündelung, Totzonen, Spielraum-Logik, Ranking — sind damit
ohne Bildschirm testbar, und ein Framework-Wechsel ließe genau den Teil stehen,
der Arbeit war.

**Die Regel wird erzwungen, nicht angemahnt:** `tests/schichten.test.ts` liest
die Import-Spezifizierer und bricht den Build. Nachweislich — die Gegenprobe
mit einem eingeschmuggelten `import { mount } from 'svelte'` schlägt fehl.

**Dasselbe gilt seit dem 07.09.2026 für die Bildsprache.**
`tests/bildsprache.test.ts` schlägt an, sobald ein Bildschirm lokal nachbaut,
was es zentral gibt — eigenes `.panel` statt `muster/Blattliste.svelte`,
eigener Gruppenkopf statt des globalen `h2`, eigene Feldkopie statt
`muster/Feld.svelte`, Formularzeilen ohne Karte, Serif auf einem Bedienelement.
Seit dem Nachzug E1b gilt auch die Gegenrichtung: Begrüßung, Kaffee- und
Getränkenamen und Notizen **müssen** Serif tragen (`tests/bildsprache/schrift.ts`)
— E1 hatte sie auf Sans gestellt, und der Charakter ging verloren.

Seit E1 des Umbaus (Dezember 2026) liegen die Regeln einzeln in
`tests/bildsprache/` und gelten auch für `src/muster`: kein `<select>` und kein
rohes `<input>` in `src/bereiche` (alles über `Feld`, `Auswahl`, `Stepper`),
Eingaben in `src/muster` nur in den Eingabebausteinen und immer beschriftet,
keine Schriftgröße in px, jedes antippbare Element mit einer Mindesthöhe aus
einem Maß-Token (≥ 44 px), Chips nie sortiert (F-35), deaktiviert nie über
halbe Deckkraft. Kontraste aller Token-Paare prüft `tests/tokens-kontrast.test.ts`
in beiden Themes.

Der Test führt die noch nicht aufgeräumten Dateien namentlich als
`ALTLASTEN` und wirkt als **Sperrklinke**: eine Verletzung außerhalb der Liste
lässt ihn scheitern, und eine Datei *auf* der Liste, die inzwischen sauber
ist, ebenfalls. Die Zahl kann damit nur fallen — sie ist die ehrliche Auskunft
darüber, wie viele Bildschirme noch fehlen. Anlass war der Befund, dass drei
nacheinander gemeldete Optikfehler allesamt lokale Kopien waren, keine
Gestaltungsfehler.

Passend dazu: die Domäne weiß nichts von einem Nutzer, nichts von einem Gerät,
nichts von Chrome. Das ist keine Zukunftsplanung, sondern eine Liste von
Dingen, die man *unterlässt* (siehe *Zwei Türen* unten).

---

## Kritische Business-Logik

Diese Regeln sehen aus wie Details und sind es nicht. Wer sie beim Umbauen
„vereinfacht", zerstört genau das, was die App von einem Notizbuch unterscheidet.

### Bündelung und Verschnitt — `domain/plan.ts`

Je **zwei Halb-Bezug-Getränke mit derselben Bohne und demselben Profil** ergeben
einen Bezug. Eines übrig ergibt ebenfalls einen — mit Verschnitt.

| Bestellung | Bezüge | Verschnitt |
| --- | --- | --- |
| 1 × Cappuccino | 1 | 9 g |
| 1 × Cappuccino + Extra Shot | 1 | — |
| 2 × Cappuccino | 1 | — |
| 3 × Cappuccino | 2 | 9 g |
| 2 × Cappuccino, einer mit Extra Shot | 2 | 9 g |

Die letzte Zeile ist die wichtige: **ein Extra Shot löst den Verschnitt nur bei
ungerader Anzahl auf — bei gerader erzeugt er ihn.** Die App redet ihn niemandem
ein. Und sie *warnt* nicht vor Verschnitt, sie rechnet ihn mit: drei Cappuccino
sind zwei Bezüge und ein halber Shot in den Ausguss, und das ist eine bewusste
Entscheidung, keine Panne.

Ein **Bohnenwechsel ist definitionsgemäß ein neuer Durchgang.** Deshalb steckt
die Bohne im Bündelungs-Schlüssel und die Frage „darf gebündelt werden" stellt
sich nie.

Der Verschnitt gehört ins Modell, weil sonst der **Bohnenverbrauch dauerhaft
falsch** ist — wer nur Tassen zählt, unterschätzt bei ungerader Anzahl um
9 g pro Fall.

### Spielraum — `domain/spielraum.ts` (K6, K34, K56)

**Nicht jeder Unterschied zwischen Ziel und Ist ist eine Abweichung.** Zwei
Sekunden und vier Zehntel Gramm sind Streuung. Gemeldet wird erst außerhalb
des Spielraums, und dann **als Satz, nicht als Zahl**.

Vorgabe: `zeit ± 2 s` · `output ± 0,4 g` · `durchlaufzeit ± 5 s`, je Profil
pflegbar.

**Input und Mahlgrad haben keinen Spielraum** — die stellt man ein, statt sie
zu messen; dort ist jede Änderung Absicht und nie ein Befund. Eine Abweichung
dort läuft über die Übernahme-Frage im Alltagspfad, nicht über die
Abweichungsmeldung.

Der Grund für das Ganze: eine App, die jede Streuung meldet, erzeugt täglich
ein Alarmsignal ohne Inhalt und trainiert an, Meldungen zu überlesen.

### Ranking und Vorbelegung — `domain/ranking.ts` (K12, K25, K56)

**Zwei verschiedene Mechaniken, die man nicht verwechseln darf.**

Getränke-Reihenfolge ist ein **exponentiell abklingender Zähler**, kein Sortieren
nach Summe:

```
score  =  Σ 2^(−Δt / H)          H = Halbwertszeit = 60 Tage
score  ←  score · 2^(−Δt / H) + 1     inkrementell, konstante Zeit
```

**Gezählt werden Positionen und Shots** (E7, `domain/getrunken.ts`): Positionen
abgeschlossener Bestellungen plus Shots mit `getraenkId`. Ein Shot mit
`durchgangId` steckt schon als Position drin und zählt nicht noch einmal; ein
Shot ohne Bestellung gilt als „Ich“. Wer nur `positionen` liest, übersieht
alles, was allein geloggt wurde, und abgebrochene Bestellungen zählen dann mit.
Ranking, 20er-Fenster und Bohne kommen deshalb nur aus `bereiche/vorschlag.ts`.
**Bohnenvorschlag:** die zuletzt für dieses Getränk genutzte aktive Bohne mit
nicht leerer Packung, überall dieselbe.

Vorbelegte Fragen (Koffein, Kännchen, Bohne, Extra Shot) laufen dagegen über
ein **festes Fenster der letzten 20 Positionen**, nicht über Decay — Koffein ist
eine Gewohnheit, die sich ändert. **Koffein zählt genau dieses Getränk**
(`domain/getrunken.ts::koffeinVorbelegung`, Julian 28.12.2026); nur wer es noch
nie trank, wird an seinen Getränken derselben Zubereitung gemessen. In der
Bestellung öffnet jedes Getränk sein Blatt, für „Ich“ wie für alle: auch bei
≤ 40 % steht die Wahl sichtbar da („Mit Koffein“ gewählt), nichts landet
ungefragt in der Liste.

| Anteil über 20 Positionen | Verhalten |
| --- | --- |
| ≥ 60 % | fragen, mit Ja vorbelegt |
| > 40 % und < 60 % | fragen, **ohne** Vorbelegung |
| ≤ 40 % | gar nicht fragen |

**Die mittlere Zeile ist die wichtigste.** Bei 50/50 zu raten liegt die Hälfte
der Zeit falsch, und ausgerechnet dieser Fehler fällt erst beim Trinken auf und
kostet dann ein ganzes Getränk. Nicht zu raten ist dort die bessere Funktion.

### Vorbelegung hat eine Grenze — K12

**Fragen ohne Eingriff werden vorbelegt** (Koffein, Kännchen, Bohnenvorschlag).
**Fragen, die eine Rezeptur ändern, nie** — „Als neuen Ausgangswert übernehmen?"
und der Diagnosevorschlag haben keine Voreinstellung. Eine vorbelegte
Rezepturänderung ist eine, die man versehentlich bestätigt und Wochen später
als unerklärliche Drift wiederfindet.

### Ein Getränk ist ein Rezept, keine Mengenrechnung

Hier stand bis zum 07.09.2026 die Regel **„Füllmenge ist die Konstante, nicht
die Milchmenge"** (`Milch = Füllmenge − Σ Shots`), samt einer Mindestmenge je
Ausgleichszutat, aus der die App errechnete, wann ein Extra Shot verschwinden
muss. **Beides ist entfallen** — auf ausdrückliche Entscheidung: *„ich habe
meine Standardtassen und weiß, was worein kommt, und alles was Kaffeemenge ist
richtet sich immer nach dem Kaffeerezept."*

Weggefallen sind damit `fuellmenge`, `mindestAusgleich`, `gefaess` und
`reihenfolge`. Die ersten beiden trugen ausschließlich die
Extra-Shot-Entscheidung, die das Getränk jetzt mit
**`extraShotMoeglich`** direkt beantwortet; die letzten beiden hat
nachweislich nie jemand gelesen.

**Die Folge gehört gekannt, bevor jemand sie zurückbaut:** die App kennt keine
Getränkemengen mehr. Sie kann daher weder eine Milchmenge rechnen noch vor
einer zu kleinen Tasse warnen — und ohne Neuerfassung aller Getränke ist das
nicht umkehrbar. Wer die Rechnung wiederhaben will, führt nicht ein Feld
zurück, sondern eine Datenerhebung.

Geblieben sind Milch und Heißwasser mit Textur und Temperatur: das stellt man
an der Maschine tatsächlich ein, das ist keine Abstraktion.

### Neue Packung — `domain/packung.ts` (E7)

Auslöser: das Rezept hat noch keinen Shot auf der aktuellen Packung, **und**
deren Röstdatum weicht von der zuvor genutzten ab. Ein eingefrorener Teil
derselben Röstung ist keine neue Packung. Nie beim Anlegen.

- **Stufe 1** ist ein Satz in Startkachel und Erfassung, ohne KI: wohin der
  passende Mahlgrad beim letzten Wechsel gewandert ist, nur bei gleicher Mühle
  und Drehzahl. Ohne Vergleich rät sie **keine** Richtung (der alte
  Chargenhinweis riet immer „feiner“). Das Rezept ändert sich dadurch nie.
- **Stufe 2:** bis zum ersten „Passt“ auf der Packung kommt der
  Dial-in-Vorschlag nach „Daneben“ von selbst, auch bei eingestellten
  Rezepten — außer die KI steht auf „Auf Knopfdruck“.

### Begrüßung — `domain/begruessung.ts` (E7)

Barista zu seinem Stammkunden. Alle Sätze stehen in `BEGRUESSUNGSSAETZE`, und
**nur Julian ergänzt sie** — keine dazuerfinden. Jeder hängt an einem Anlass,
der wirklich stimmen muss. Vorrang: offene Bestellung, dann neue Packung
(einmal je Packung, und nur wenn die Startkachel gerade
diese Bohne vorschlägt), sonst zufällig, etwa halb Daten, halb Tageszeit, nie einer
der letzten drei. Der Merker liegt im localStorage. Die Aromaschule hat eigene
Sätze.

### Herkunft — drei Zeichen, nicht vier (K54, K13)

| Zeichen | Bedeutung | Darstellung |
| --- | --- | --- |
| gefüllter Punkt | gemessen **oder gerechnet** | voll, alle Stellen |
| Ring | übernommen | voll, alle Stellen |
| gestrichelter Ring | geschätzt | Tilde, gedämpft, eine Stelle weniger |

**Gerechnete Werte bekommen kein eigenes Zeichen** — sie sind so sicher wie
ihre Eingaben. Balance, Komplexität und Gesamt werden bei jeder Anzeige
gerechnet und **nie gespeichert**.

Ein geschätzter Wert, der aussieht wie ein gemessener, wäre schlechter als gar
keiner. Deshalb: `≈ 93 °C` statt `93,4 °C`, solange die Herkunft *geschätzt* ist.
Die Legende erscheint **nur außerhalb des Alltagspfads**.

### Kesseltemperatur ≠ Brühtemperatur

Die Rocket Mozzafiato ist ein **Wärmetauscher**. `KT 121` ist eine
Maschineneinstellung, keine Brühtemperatur. Jede Röster-Empfehlung nennt aber
die Brühtemperatur. Ohne die Referenztabelle je Brühgerät sind beide Welten
nicht vergleichbar.

Startbelegung: **Kessel − 27 K**, Herkunft *geschätzt*. Das ist eine
Gattungsregel für Wärmetauscher, **keine Messung an dieser Maschine** — deshalb
gedämpft dargestellt. Zwischenwerte werden linear interpoliert, außerhalb der
Messreihe **nicht extrapoliert** (dort steht „außerhalb der Messreihe").

### Drehzahl ist die zweite Mahlachse

`rpm` sitzt neben `mg`, nicht neben dem Gussplan — sie verändert die
Partikelverteilung, nicht das Gießen. Folge, die wirklich etwas ändert: **die
Totzonen-Karte ist je Drehzahl gültig.** Ändert sich die Drehzahl innerhalb
eines Profils, sagt die App „die Mahlgrad-Historie dieses Profils gilt dafür
nicht", statt stillschweigend weiterzuvergleichen.

**Keine Regel darüber, in welche Richtung RPM wirkt.** Für die Timemore-Serie
widersprechen sich die Berichte je nach Mahlwerk. Die App loggt und zeigt
irgendwann die eigene Korrelation — langsamer als eine eingebaute Regel, aber
wahr.

Das RPM-Feld erscheint nur, wenn die gebundene Mühle eine Drehzahl hat
(`Muehle.rpmEinstellbar`). Eine Handmühle hat keine, und ein leeres Feld wäre
kein Zustand, sondern eine offene Frage.

### Klicks mit Stufen — `domain/mahlskala.ts` (31.12.2026)

Julians Klickmühle hat drei Stufen je Zahl: 15,0 · 15,1 · 15,2 · **16,0**.
„15,2“ ist eine Stellung, keine Dezimalzahl. Gespeichert wird, was am
Einstellring steht; die Stufenzahl steht an der Mühle (`skala.stufen`, fehlt =
ganze Klicks). **Wer mit Mahlwerten rechnet, geht über `mahlLinear` und
`ausLinear`**, nie `mg + schritt`: sonst entstehen 15,3 bis 15,9, die es nicht
gibt, und in der Verlaufskurve eine Lücke vor jeder ganzen Zahl.

### Übungsmodus: verdecktes Ziehen, keine offene Nummer — `domain/leitner.ts`, `domain/uebung.ts` (Aromapaket Etappe 6)

**Die App gibt den Kandidatenkreis eines Übungsdurchgangs zu keinem Zeitpunkt
preis.** Ein Übungsdurchgang besteht aus zwölf verdeckt bereitgelegten
Fläschchen — acht werden abgefragt, vier Zusatzfläschchen nie geöffnet. Die
Nummer eines gezogenen Fläschchens erscheint **immer erst nach der Antwort**,
über die volle, unsortierte Liste aller 60 — nie über eine Liste, die nur die
zwölf enthält. Wer das „vereinfacht" (etwa: Auswahl aus den zwölf Namen statt
aus allen 60), macht ab dem zweiten Item ein Ausschlussverfahren aus der
Übung, keine Geruchsfrage mehr — genau der Fehler, den dieser Neubau der
ersten Fassung des Übungsmodus behoben hat (die zeigte die Nummer *vor* der
Antwort).

Zwei eng begrenzte Ausnahmen sind bewusst und stehen nicht zur Disposition:

- **Stufe B** (Aroma innerhalb der selbst gewählten Familie) grenzt auf 3–16
  Kandidaten ein — die Einschränkung kommt aus der eigenen Antwort, nicht aus
  der Zusammenstellung des Durchgangs.
- **Der Kontrastdurchgang** nennt vor dem Riechen beide Namen des Paares
  („dieser Durchgang: Mandel oder Haselnuss"). Ohne das wäre die Übung ein
  freier Abruf, zufällig auf zwei Fläschchen verengt — die eigentliche
  Leistung, zwei ähnliche Gerüche direkt gegeneinander abzuwägen, fände nicht
  statt.

**Erst nachfragen, dann werten** (Nachzug 15.11.2026, `pruefeNummer`): eine
abgelesene Nummer außerhalb der bereitgelegten Fläschchen (Kontrast: außerhalb
des Paares) oder eine in diesem Durchgang schon gezogene löst vor der Wertung
die Rückfrage „Stimmt die Nummer?“ aus — „andere Nummer“ oder „stimmt so“.
Sonst bewegt ein Tippfehler die Box eines falschen Aromas oder führt es unter
falschem Namen ein.

**Kontrast nach Zustand, nicht per Zufall** (Nachzug 27.11.2026,
`frischeVerwechslungspaare`, `waehleDurchgangsart`): „durchgang starten" wird
ein Kontrastdurchgang, sobald ein Verwechslungspaar wieder dran ist — nie zwei
hintereinander. **Frei riechen** (Sammlung `riechprotokoll`) wirkt bewusst
auf nichts: ein Ausschluss aus dem nächsten Durchgang verriete den
Kandidatenkreis.

**Leitner mit fünf Boxen, Intervalle fix — nicht an die Trainingshäufigkeit
angepasst:**

| Box | Nächste Fälligkeit |
| --- | --- |
| 1 | sofort |
| 2 | +2 Tage |
| 3 | +5 Tage |
| 4 | +12 Tage |
| 5 | +30 Tage |

Richtig → eine Box hoch. Falsch → zurück auf 1. **Teilerfolg (Familie
richtig, Aroma falsch) → nur eine Box runter, nicht auf Null.** Wer die
Familie trifft, hat den Geruch grundsätzlich verortet; das auf Null zu
setzen würde echten Teil-Fortschritt verwerfen.

**Gewertet wird gegen die Stufe des gezogenen Aromas, nie gegen die gezeigte
Form** (`werteAntwortAus`, Nachzug 08.11.2026). Die Form eines Platzes steht
vor dem blinden Griff fest und gehört fast nie zum gezogenen Aroma. Ein
Treffer in einer *leichteren* Form als die Stufe beweist nichts
(`ohneAussage`: Box und Fälligkeit bleiben stehen) — wer das „vereinfacht",
lässt Aromen auf Stufe C für eine richtige Familie aufsteigen. Ein
Stufenaufstieg setzt die Box auf 2, statt die Box der Vorstufe zu erben.

**Freiwillig mitbenennen** (Nachzug 14.11.2026): Plätze in Familienform
bieten optional die Aroma-Frage aus Stufe B an. Ein Aroma auf Stufe A, das
beim Namen getroffen wird (nicht „eher geraten“), geht **direkt auf B** —
und nie weiter: die zwei zeitlich getrennten Treffer für B → C bleiben,
dieser zählt nur als erster.

**Die Intervalle bleiben absichtlich stur.** Eine App, die eine faule Woche
als Präferenz läse und die Intervalle streckt, löst eine Abwärtsspirale aus:
weniger Erinnerungen, noch weniger Training. Was sich stattdessen anpasst,
ist die **Einführung neuer Aromen** — sie stoppt, sobald 30 % der bereits
eingeführten Aromen in Box 1–2 stehen. Der Boxenzustand ist der bessere
Regler als der Kalender, und braucht die tatsächliche Trainingsfrequenz dafür
nicht zu kennen.

### Meilenstein-Satz am Ende-Screen ist kein Zähler — `domain/meilenstein.ts` (2026-09-18)

Der Ende-Screen eines Übungsdurchgangs zeigt höchstens **einen** Satz, und nur,
wenn er wahr ist: „Fehlerfrei — alle acht.", „Bester Durchgang bisher." oder
„„Erdbeere" zum ersten Mal getroffen." Bei einem schwachen Durchgang bleibt die
Stelle **leer** — kein Trost, kein Ansporn, kein Countdown zum nächsten
Erfolg. Das ist mit Absicht kein Widerspruch zu „keine Gamification"
(`docs/ux-regeln.md`, Regel 10): dort verboten sind Punkte, Ränge, Serien und
alles, was einen Zähler führt, der bei Null stehenbleibt und dadurch wie ein
Vorwurf wirkt — genau das Muster, das `domain/begruessung.ts` für die
Begrüßungssätze schon verwirft. Ein Satz, der nur bei echtem Anlass erscheint
und sonst schweigt, führt keinen Zähler.

**Wer das „vereinfacht" zu einem Fehlerfrei-Zähler oder einer Trefferserie,
baut die Regel zurück, die dieser Abschnitt gerade erst zieht.** Die Kandidaten
sind ausschließlich aus `uebungsantwort` rekonstruiert, nie aus einem
mitgeführten Zustand — bewusst **kein** „sitzt jetzt sicher" (Box-Aufstieg),
weil der Box-Stand vor dem Durchgang nirgends gespeichert ist.

Darunter steht seit 08.11.2026 ein **Rückblick** (`domain/rueckblick.ts`):
höchstens drei Sätze, wie sich die Nase entwickelt — „frei benannt“, „sitzt
wieder“, „die Richtung stimmte“, eine wiederholte Verwechslung. Dieselben
Regeln wie beim Meilenstein, plus: **keine Technik im Text** (keine Boxen,
Stufen, Fälligkeiten), und der Vergleich mit dem eigenen Schnitt erscheint
**nur nach oben**. Bewusst disjunkt zum Meilenstein, damit nichts doppelt
steht.

### Zurück in der Aromaschule — `Uebungsmodus.svelte` (08.11.2026)

Zurück aus einer Aktivität führt **auf die Übersicht der Aromaschule, nie
direkt auf den Startbildschirm**. Der Fallstrick: `Rahmen.svelte` remountet
bei jedem Routenwechsel, und die Wiederaufnahme sucht beim Mount nach einem
laufenden Durchgang. Leert das Verlassen `durchgang`, bevor das asynchrone
`history.back()` greift, sah der Effekt „nichts läuft“ und schickte ein
**zweites** Zurück hinterher. Der Riegel `verlassen` verhindert das; „Reverse
üben“ ohne Vorschlag (noch kein Durchgang in der Datenbank) wird über eine
Modul-Variable über den Remount gereicht. Ende → „zur Statistik“ **ersetzt**
die Aktivität im Verlauf, damit Zurück aus der Statistik auf der Übersicht
landet statt erneut auf dem Ende-Bildschirm.

---

## Was bewusst nicht gebaut wird

Diese Liste ist so wichtig wie die Feature-Liste. Wer sie nicht kennt, „ergänzt"
irgendwann etwas, das mit Absicht fehlt.

- **Kein Timer.** Nicht als Option, nicht als Schalter. Am Siebträger wird nach
  Auswaage gefahren, beim Pour Over steht die Zeit auf der Waage. Eine
  mitlaufende Uhr erzeugt Druck. Zeit erscheint an genau zwei Stellen: als
  Ergebniswert im Shot und als Vorabschätzung einer Bestellung — beides Zahlen
  zum Ansehen, keine, die laufen.

  **Ausdrückliche Ausnahme: die Riechpause im Übungsmodus** (`domain/leitner.ts`,
  Aromapaket Etappe 6). Zwischen zwei Fläschchen erzwingt die App 25 Sekunden
  Pause — seit 08.11.2026 als Ring, der sich schließt, der „weiter"-Knopf zeigt
  keine Sekunden mehr. Das ist kein Widerspruch zur Regel oben,
  sondern ihr Zweck gespiegelt: die Uhr dort erzeugt Tempo, diese hier verhindert
  es — ohne Pause sinkt die Wahrnehmungsschärfe der Nase messbar, und die App
  würde Ermüdung statt Können messen. Keine andere Stelle der App bekommt einen
  Timer aus dieser Ausnahme heraus.
- **Kein Urteil *während* der Bestellung** (K57, K58), **kein
  Abschluss-Bildschirm**, **kein Personengitter**. Wenn fünf Getränke fertig
  sind und Leute warten, ist das der schlechteste Moment für ein Urteil.
  Bewertet wird in der **Historie**, am einzelnen Shot — und seit E6
  (19.12.2026, Julians Entscheidung) das **eigene** Getränk danach über die
  Karte „Dein Cappuccino von eben · Wie war er?“ im Startbildschirm
  (`domain/bestellung.ts::bewertungsKarte`). Sie zeigt auf den Shot des Bezugs,
  „×“ lässt ihn offen, nach 12 Stunden verschwindet sie. Ohne eigenes Getränk
  keine Karte.
- **Keine Ressourcen, Rüstzeiten, Standzeiten oder Aufräumschritte in der
  Oberfläche** (K48). Das Rechenmodell dahinter bleibt und trägt die geschätzte
  Dauer und die Bündelung — es erscheint nur an keiner Stelle im Bild. Fehlen
  einer beteiligten Zubereitung die Zeiten, steht **keine** Dauer da, nie „ca. 1 Min“.
- **Keine Ansagen im Plan** (K47). Kein „500er Kännchen nehmen", keine
  Standzeit, kein „Espresso zuletzt". Das Kännchen wird gerechnet, damit die
  Dauer stimmt, aber nicht angesagt. Ein Plan mit drei Hinweisen pro Bestellung
  wird nach einer Woche überblättert.
- **Abgehakt wird nur auf Durchgangs- und Positionsebene** (K2, K37). Handgriffe
  hakt niemand ab.
- **Keine Vollflächen in Familienfarben** (K36, seit Redesign v2 gelockert): neun
  gedämpfte Kategoriefarben nur als Punkt und dünner Rand, im Aromarad und — seit
  08.11.2026 — in der Aromaschule, dort **nie vor der Antwort** (die Farbe verriete die
  Familie).
- **Keine Wischgeste zum Löschen** im Gussplan-Editor (K44) — einen Schritt
  mitten im Aufguss wegzuwischen bemerkt man zu spät.
- **Keine Personenzuordnung je Tasse außerhalb der Bestellung** (K34).
- **Keine Umgebungsdaten.** Ein Wetterdienst misst außen, die Mühle steht innen.
- **Keine Tageszeit-Abhängigkeit** bei der Koffein-Vorbelegung — sie würde die
  Historie halbieren.

---

## KI

Seit E4 (19.12.2026) gibt es einen KI-Aufruf — die frühere Regel „Kein
LLM-Aufruf“ ist aufgehoben, weil Modellwahl, Auslöser und Monatskosten
vorlagen. Alles Weitere steht in `docs/umbau/lastenheft-e4.md`, die beim Bauen
getroffenen Annahmen in `docs/umbau/annahmen-e4.md`. Was man nicht
„vereinfachen“ darf:

- **Nur über `api/ki.ts`.** Der Schlüssel (`ANTHROPIC_API_KEY`) liegt nur in
  den Vercel-Umgebungsvariablen — nie im Repo, nie im Client, nie im Export,
  nie in Logs. Die Funktion verlangt den Zugangsschlüssel
  (`BRUEHWERK_KI_SCHLUESSEL`), der in der App nur im localStorage liegt.
- **Das Regelwerk bleibt der Rückfall** (`domain/diagnose.ts`) — ohne Netz,
  ohne Schlüssel, bei Limit oder ungültiger Antwort. Die App muss ohne KI
  vollständig funktionieren. Es rechnet vom Ist des Shots und in der Richtung
  der Mühle (`Muehle.richtung`), nie fest „höher = gröber“.
- **Die Antwort wird geprüft, bevor sie etwas darf** (`domain/ki/dialin.ts`):
  höchstens zwei Änderungen, Werte auf der Skala und Schrittweite der Mühle,
  `alt` immer aus dem Rezept. Durchgefallen → Regelwerk.
- **Drei Zustände je Funktion** (Julian, 28.12.2026, `kiModus`): automatisch,
  auf Knopfdruck, aus. „Auf Knopfdruck“ fragt **nie** von selbst, auch nicht im
  Dial-in oder auf neuer Packung; der Knopf steht am Shot bzw. im Rezept.
- **Kein Vorschlag ist vorbelegt** (K12): „Nicht jetzt“ und „Übernehmen“ sind
  gleichwertig. Nach „Passt“ kommt nie ein Blatt — außer der Frage „Sitzt.
  Als Ausgangswert behalten?“ im Dial-in.
- **An die API geht nur, was die Funktion braucht** — keine Personen, keine
  Bestellungen, keine Aromaschule. `npm test` ruft nie die echte API.
- **Nutzung wird gemessen** (Sammlung `kinutzung`, Teil des Exports), Kosten
  werden aus der Preistabelle in `domain/ki/modelle.ts` gerechnet, nie
  gespeichert. App-Limit Standard 8 € im Monat.

---

## Sprache

Diese Wörter sind entschieden. Sie stehen so im Code, in der Oberfläche und in
Commits.

| Nutze | Nicht |
| --- | --- |
| **Input** | Dose |
| **Output** | Yield, Ertrag |
| **Preinfusion** | Vorbrühen |
| **Bestellung** | Runde |
| **Durchgang** | Bezugsgruppe, Batch |
| **Nachklang** | Abgang |
| **Auffälligkeit** | Defekt, Fehler |
| **Übungsdurchgang** (Aroma-Training) | Session, Runde, Übung |
| **verdeckt bereitlegen** (Aroma-Training) | in den Beutel legen, in die Box legen |
| **Zusatzfläschchen** (Aroma-Training) | Distraktor |
| **Zubereitung** (Oberfläche; im Code `Setup`) | Setup |
| **Rezept**, **Variante** (Oberfläche; im Code `Profil`) | Profil |
| **Packung** (Oberfläche; im Code `Charge`) | Charge |
| **Klicks** (an einer Klickmühle) | Mahlgrad |
| **Passt** (im Code `okay`), **Daneben** | Okay, Sehr gut |
| **Bester bisher**, Stern (im Code `stern`) | Referenz |

**Knöpfe beginnen groß** („Speichern“, „Später“, „Durchgang starten“), seit
E5 app-weit und in `tests/bildsprache/basis.ts` geprüft.

Die zwei Zeilen zu den Urteilen kamen mit E4: zwei Urteile statt drei, „sehr
gut“ und „referenz“ wurden bei der Umstellung auf Datenstand 3 zu „Passt“ mit
Stern (`daten/migration/v3.ts`). Über den Chips fragt die App „Was war los?“ —
im Code heißen sie weiter Befunde.

Die vier Zeilen zu Zubereitung, Rezept, Packung und Klicks kamen mit E2
(`docs/umbau/lastenheft-e2-e3.md`): die Oberfläche spricht so, die Bezeichner
im Code blieben, damit Stores und Export nicht umziehen mussten
(`docs/umbau/annahmen-e2-e3.md`, A1). Ob „Mahlgrad“ oder „Klicks“ dasteht,
entscheidet die Mühle (`domain/rezept.ts::mahlLabel`, `fuerMuehle`) — nie
fest im Bildschirm.

Die Zeilen davor zum Übungsmodus: „Übungsdurchgang" ist die neue
Sitzungseinheit — weder „Runde" (schon oben an Bestellung vergeben) noch „Übung"
(schon der Trefferstand je Aroma, `daten/schema/uebung.ts`). „Verdeckt
bereitlegen" und „Zusatzfläschchen" formulieren die Anforderung, nicht das
Hilfsmittel — die App legt sich weder auf Beutel noch Box fest.

Feste Reihenfolge überall, wo Werte nebeneinander stehen:
**Output → Preinfusion → Zeit** (K5).

**Bezeichner sind deutsch** — `spielraum`, `durchgang`, `verschnittGramm`. Die
Domäne spricht die Sprache des Konzepts; eine Übersetzungsschicht zwischen
Dokument und Code wäre eine dauernde Fehlerquelle. Umlaute in Bezeichnern
werden aufgelöst (`groesse`, `fuehrungswert`), in Strings und Kommentaren nicht.

---

## Gestaltung

Wie UI-Entscheidungen getroffen werden, steht in `docs/ux-regeln.md` — das regelt
**wie** gestaltet wird, nicht **was** gebaut wird (das bleibt `docs/konzept.md`).

Drei Dinge daraus, auch ohne Nachschlagen wichtig:

- Vor jedem neuen Bildschirm oder jeder neuen Informationshierarchie: erst UX
  betrachten, dann Brühwerk-Design, erst danach implementieren — als drei
  Abschnitte im Plan, nicht als Subagenten.
- Der **Zwei-Tap-Alltagspfad** (App auf → Getränk antippen → „Wie war er?"
  antippen) darf durch nichts Neues länger werden.
  Seit E5 gibt es zwei Startbildschirme (Einstellungen → Darstellung):
  „Mein nächster Kaffee“ (`bar/StartNaechster.svelte`, Standard: App auf →
  „Passt“ auf dem Vorschlag) und „Bar“ (`bar/StartBar.svelte`, Kacheln).
  Beide halten den Pfad bei zwei Taps; der Code bleibt getrennt, bis Julian
  eine Variante streicht.
- Kein neuer Baustein, solange ein vorhandener (`src/muster/`, alle im
  Musterblatt unter Einstellungen) die Aufgabe mit kleiner Anpassung lösen kann.
- **Feld hat zwei Modi, je Bildschirm nur einer** (Julian, 18.12.2026): wo ein
  Bildschirm einen Speichern- oder Anlegen-Knopf hat, liefert `Feld` nur den
  Formularwert (`modus="formular"`); sonst speichert es beim Verlassen
  (`modus="sofort"`). Ein Bildschirm, der beides mischt, lässt offen, was schon
  gespeichert ist. Der Wechsel auf „sofort“ je Bildschirm ist E5.
- **Kupfer ist für Aktionen** („Datei exportieren“). Eine Zeile mit Pfeil steht
  in beiden Themes in Tinte (E7, ersetzt die Regel aus E5c).
- **Zahlen im Bild nur über `domain/zahl.ts`** — deutsches Komma, geschütztes
  Leerzeichen vor der Einheit, kein `toFixed`.
- `docs/design/` ist seit E1 überholt und bleibt nur als Geschichte liegen;
  gültig sind `docs/ux-regeln.md`, `docs/umbau/lastenheft-e1.md` und das
  Musterblatt.

---

## Zwei Türen, die offen bleiben

Kosten heute fast nichts, wären später teuer. **Beides ist eine Liste von
Dingen, die man unterlässt — nichts davon wird gebaut.**

- **Anderes Gerät.** Android/Chrome ist das Referenzgerät, **aber keine
  Abhängigkeit davon ohne Not.** Keine Chrome-eigene Fähigkeit ohne Grund,
  Safe-Area-Abstände von Anfang an, und jeder Bildschirm hat einen sichtbaren
  Rückweg statt sich auf die Android-Geste zu verlassen. Kein iOS-Testaufwand.
  *(Diese Regel weicht bewusst von Velora ab, wo „kein iOS/Safari annehmen" steht.)*
- **Zweiter Mensch.** Nichts im Datenmodell setzt einen einzelnen Nutzer voraus
  — Setups, Profile, Kaffees, Personen sind durchgehend Sammlungen. Kein Login,
  keine Konten, keine Rechteverwaltung.

---

## Verifikation

**Ein Befehl:**

```
npm test
```

Er läuft in drei Stufen, schnellste zuerst, und bricht bei der ersten ab:

| Stufe | Befehl | Was sie fängt |
| --- | --- | --- |
| 1 | `vitest run` | Business-Logik, die Schichtentrennung **und** die Bildsprache |
| 2 | `svelte-check` | Typfehler in `.ts` und `.svelte` |
| 3 | `vite build` | alles, was erst beim Bündeln auffällt |

Gemessen: **~20 s** für den vollen Durchlauf (warmer `node_modules`-Stand,
20.08.2026). Der interne `vitest`-Lauf selbst braucht unter einer Sekunde —
den Rest kosten Node-Start, `svelte-check` und `vite build`.

Ein **PostToolUse-Hook** in `.claude/settings.json` führt `npm test` nach jeder
Änderung an `src/`, `tests/` oder den Config-Dateien automatisch aus. Das ist
Absicht: eine Verifikation, die man von Hand anstoßen muss, läuft genau so
lange, bis es eilig wird.

**Tests prüfen die Zahlen aus dem Konzept, nicht meine Erinnerung daran.** Die
Bündelungstabelle und die Decay-Werte stehen als Erwartungswerte in
`plan.test.ts` und `ranking.test.ts`. Ändert sich das Konzept, schlagen sie an —
und das ist der gewünschte Weg herum.

**Zweiter Befehl, vor jedem PR, der Bildschirme anfasst** (seit E5c):

```
npm run pruefen:mobil
```

Playwright bei 360 × 780, hell und dunkel, mit Beispielbestand: meldet jeden
Text, der aus seiner Karte, Kachel oder seinem Knopf läuft (auch mit „…“
abgeschnitten), und fährt die Klickwege aus E5c und E7 ab (`werkzeuge/pruefen-mobil.cjs`).
Bewusst nicht in `npm test` — braucht einen Browser und gut eine Minute.

**Was `npm test` nicht prüft:** ob es am Telefon gut aussieht und ob es sich gut
bedient. Dafür gibt es keinen Befehl. Das Musterblatt (Paket 01b) wird auf dem
echten Gerät geöffnet, nicht im Desktop-Browser beurteilt.

---

## Umsetzungsreihenfolge

Die Pakete stehen im Konzept. Zwei Punkte daraus, die den Ablauf steuern:

- **Paket 01b — Musterblatt vor dem ersten Bildschirm.** Die 15 Muster als
  Bauteile, alle auf einer Seite, beide Themes, geöffnet auf dem echten Telefon.
  Token-, Abstands- und Trefferflächenfehler fängt man einmal statt fünfzehnmal.
- **Historie (Paket 05) vor der Bestellung (Paket 06).** Seit K57 jede Bewertung
  dorthin verlegt, ist sie Voraussetzung dafür, dass die Bestellung nicht
  bewertet.

---

## Offen — noch nicht geliefert

Nicht raten, nicht mit Platzhaltern füllen, die später wie Daten aussehen:

- **Die Temperatur-Referenztabelle** — existiert bereits, wird befüllt statt
  gemessen. Bis dahin: Kessel − 27 K, Herkunft *geschätzt*, gedämpft.
- **Le-Nez-Nummern und ihre SCA-Kategoriezuordnung** — 60 Aromen, bis Paket 05.
  Zahlen in Entwürfen sind Beispiele, nicht die echte Liste.
- **Die Milliliter-Angaben der neun Getränke** — im Konzept Vorschläge, keine
  Messungen. Vor Paket 06 einmal gegenprüfen.
- **Cold-Brew-Mahlgrad** — bewusst unbeziffert. Deutlich gröber als 65 Klicks
  am K6; die Zahl liefert der erste Ansatz.
