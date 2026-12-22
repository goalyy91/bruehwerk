# E7 Teil 1 · Annahmen und Prüfergebnis

Auftrag: Julian, 22.12.2026, nach dem Alltagstest (neun Punkte, ein PR gegen
`master`, nicht mergen). Das Audit folgt als Teil 2.

## 1. Shots kennen ihr Getränk

`Shot.getraenkId` (optional), Datenstand 4. Gezählt wird an einer Stelle:
`domain/getrunken.ts`, zusammengesetzt in `bereiche/vorschlag.ts`.

- **A1** Koffein im 20er-Fenster: ein Shot zählt als entkoffeiniert, wenn seine
  Bohne es ist. Seit dem Nachzug vom 22.12.2026 zählen nur Getränke derselben
  Zubereitung, davon die letzten 20 der Person
  (`domain/getrunken.ts::koffeinVorbelegung`, für Bestellung und Schnellweg).
  Inaktive Getränke zählen mit. Ohne Historie in dieser Zubereitung wird
  gefragt, ohne Vorbelegung.
- **A2** Umstellung (`daten/migration/v4.ts`): alte Pour-Over-Shots bekommen das
  aktive Pour-Over-Getränk. Gibt es mehrere, das mitgelieferte. Sicherung vorher,
  auch beim Einspielen alter Dateien.
- **A3** Folge von „nicht raten“: Espresso und Moka lernen erst ab dem ersten
  neuen Shot. Bis dahin kommt der Bohnenvorschlag dort nur aus abgeschlossenen
  Bestellungen. Ohne Vorschlag steht „Bohne noch offen“ in der Kachel, ein
  Tipp auf die Zeile zeigt die passenden.
- **A4** Bezüge einer Bestellung bekommen kein `getraenkId`: ein Bezug kann zwei
  Getränke versorgen, und die Positionen zählen schon.

## 2. Richtige Bohne

- **A5** „Zuletzt genutzt“ meint zuerst die Person selbst, dann alle. Was ein
  Gast nimmt, ändert deinen Vorschlag nicht.
- **A6** Im Bohnenblatt stehen aktive Bohnen mit nicht leerer Packung, für die
  Zubereitung geeignet und mit Rezept dafür. Die Wahl gilt, bis der Bildschirm
  verlassen wird; dauerhaft wird sie durch den Shot.

## 3. und 4. Startkachel und Meldungen

- **A7** Nach „Daneben“ bleibt die Snackbar: man ist dann in der Historie, die
  Kachel ist nicht mehr zu sehen.
- **A8** Nach dem Buchen bleibt die Kachel bei Getränk und Bohne stehen, auch
  wenn sich das Ranking verschiebt.
- **A9** Bestellung: „Rückgängig“ steht nach dem Entfernen als Zeile an der
  Stelle des Getränks, bis man das nächste hinzufügt oder entfernt.
- **A10** Die Snackbar weicht jetzt auch dem Knopf „Fertig“ unter „Was war
  los?“ aus. Sie lag vier Sekunden lang darauf (Fund der Prüfung).

## 5. Begrüßung

Alle Sätze stehen in `domain/begruessung.ts::BEGRUESSUNGSSAETZE`.

- **A11** „Gestern dasselbe Getränk“ vergleicht mit dem Getränk, das die Kachel
  gerade vorschlägt.
- **A12** Ein Kaffeetag beginnt um 5 Uhr. Ein Kaffee um halb eins zählt noch zum
  Abend davor, der Sonntagssatz gilt von 5 bis 14 Uhr.
- **A13** „Neue Packung“ wird nur begrüßt, solange auf ihr noch gar kein Shot ist
  und die Startkachel beim Öffnen gerade diese Bohne vorschlägt (Nachzug
  22.12.2026). Sonst gilt die normale Auswahl, und die Packung bleibt
  unbegrüßt. In der Variante „Bar“ zählt die erste Kachel.
- **A14** „Lange nicht genutzt“ gilt nur für Bohnen, die es schon einmal gab.
- **A15** Ein eingesetzter Name, der den Satz über 40 Zeichen bringt, lässt den
  Satz aus. Sonst würde er bei 360 px dreizeilig.
- **A16** Nach 30 Minuten im Hintergrund zählt die Rückkehr als neues Öffnen:
  neuer Satz, frische Kachel. Android hält die App tagelang im Speicher, und
  „So früh schon?“ stünde sonst abends noch da.

## 6. Neue Packung

- **A17** „Gleiches Röstdatum“ heißt gleicher Kalendertag. Mehrere Teile einer
  Röstung zählen auch im Vergleich der beiden vorigen als eine Packung.
- **A18** Ein Rezept ganz ohne frühere Shots löst nichts aus, es gibt keine
  „zuvor genutzte“ Packung.
- **A19** War der passende Mahlgrad beiden Male gleich, kommt der Satz ohne
  Vergleich.
- **A20** Stufe 2 gilt auch, wenn „Daneben“ aus der Startkachel kommt: im
  Shot-Blatt steht dann „Fertig“ statt „Vorschlag holen“ und öffnet den
  Vorschlag. Nur beim jüngsten Shot des Rezepts.
- **A21** An die KI gehen Packungen als Nummern (1, 2, 3), nie ihre Ids,
  höchstens die letzten vier.
- **A22** Auf einer neuen Packung schweigt der Drift-Hinweis. Er sagt jetzt
  „neue Packung“ statt „neue Charge“.

## 7. bis 9.

- **A23** Kategorie: es gilt die häufigste vorhandene Schreibweise. Bestehende
  Getränke werden nicht umgeschrieben.
- **A24** Tinte gilt für jede Zeile mit Pfeil, auch „Verkostungsbogen
  ausfüllen“ im Shot-Blatt. `--zeile-navigation` ist entfallen.
- **A25** Untere Leiste: der Platz verteilt sich nach Wortlänge, die Schrift
  bleibt bei 12 px.

## Nachzug 22.12.2026 · Dauer der Bestellung

- **A26** Hat auch nur eine beteiligte Zubereitung keine Zeiten, gibt es keine
  Dauer, weder am Knopf noch im Plan. Heute hat keine welche, es steht also
  nirgends eine. Eine offene Bestellung von vorher rechnet neu, sobald man
  „Plan zeigen“ antippt.

## Nebenbei behoben

- In der Bestellung schien die Liste unter „Plan zeigen“ durch.
- Bohnenname in den Kacheln der „Bar“ und die Zeile unter dem Getränk in der
  Bestellung standen in der Systemschrift statt in der Schrift der App.

## Für Teil 2 vorgemerkt

- Gussplan zeigt „rao-spin“ statt „Rao Spin“.
- Pfeile in den Einstellungen sind uneinheitlich groß.
- „Getränk wählen“ bricht in der Variante „Bar“ bei 360 px um.
- Bestellung: ist nur eine Bohne passend und ihre Packung leer, kommt das
  Getränk trotzdem ohne Rückfrage dazu. Erst der Plan sagt, dass eine Packung
  fehlt (war schon vor E7 so).
- Reicht eine Packung nach einem Shot nicht mehr, wird sie als leer markiert.
  Nimmt man den Shot zurück, bleibt sie leer (Fund der Prüfung, seit E3).

## Prüfung

- `npm test`: 1390 Tests grün, Typen ohne Befund, Build läuft.
- `npm run pruefen:mobil`: 204 Prüfungen, 0 Fehler, hell und dunkel. Die KI ist
  darin gemockt.
- Die zwei sporadischen Tests (`ki.test.ts`, `shotAktionen.test.ts`) warten
  jetzt auf den erwarteten Zustand: 20 Läufe unter Last (12 Dauerläufer auf 4
  Kernen) ohne Fehler. Die alte Fassung fiel dabei einmal durch.
- Bilder: `docs/umbau/screenshots/e7/`.
- **Nicht geprüft:** Julians echter Datenbestand (die Testfälle Huila/Limu und
  Entcoffeiniert sind als Tests nachgestellt), das echte Telefon und ein echter
  KI-Aufruf mit dem neuen Kontext.
