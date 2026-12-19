# Annahmen E4 · Dial-in mit KI

Wo das Lastenheft (`lastenheft-e4.md`) offen war, habe ich die naheliegendste
Annahme getroffen und gebaut, statt zu fragen. Je Annahme: **was**, **warum**,
**wie man es später ändert**. Echte Blocker gibt es keine; die offenen Fragen
stehen am Ende, danach die Liste aller neuen und geänderten Texte zum
Gegenlesen (Lastenheft 6).

Stand: 19.12.2026, Branch `claude/project-thread-ogs1hv`.

---

## Urteile: „Passt“, „Daneben“ und Stern

**A1 · Der Stern ist ein eigenes Feld** (`shot.stern`), das Urteil dahinter ist
`okay`. *Warum:* `drift.ts` und `tasting.ts` behandelten `referenz` schon
genauso wie „sehr gut“; ein eigenes Feld lässt sich setzen und nehmen, ohne
das Urteil zu ändern, und „Bester bisher“ ist keine dritte Bewertung, sondern
eine Markierung. Das Schema kennt `sehr gut` und `referenz` weiter, damit alte
Dateien lesbar bleiben; vergeben werden sie nicht mehr. *Ändern:*
`daten/migration/v3.ts`, `domain/tasting.ts::hatStern`.

**A2 · Umstellung auf Datenstand 3 beim Start, mit Sicherung vorher**
(„vor der Umstellung auf „Passt“ und Stern“), idempotent, getestet
(`daten/migration/v3.test.ts`). Importierte Dateien mit Stand 1 oder 2 laufen
durch dieselbe Umstellung; der Export schreibt jetzt Version 3.

**A3 · Was „sehr gut“ früher auslöste, löst jetzt der Stern aus.** Drift-Hinweis
(`domain/drift.ts`): nie nach einem Shot mit Stern (vorher: nie nach „sehr
gut“). Verlaufskurve im Rezept: „Passt“ ist jetzt grün, nur „offen“ bleibt in
der Mitte (vorher war „okay“ die Mitte und „sehr gut“ grün). Werkstattbericht:
„Passt ★“ statt des Rohwerts.

**A4 · Stern setzen** an zwei Stellen, wie im Lastenheft: in der Snackbar nach
„Passt“ („Gespeichert · ☆ Bester bisher · Rückgängig“) und im Shot-Blatt der
Historie als Schalter. Nach „Daneben“ gibt es keinen Stern; wer ein Urteil auf
„Daneben“ ändert, verliert ihn.

## Dial-in-Ablauf

**A5 · Wann gefragt wird.** Rezept im Dial-in: „Fertig“ unter „Was war los?“
öffnet sofort das Blatt. Eingestellt (Standard „nur auf Knopfdruck“): erst ein
Zwischenschritt „Gespeichert. Soll ich mir die letzten Shots ansehen?“ mit
„Vorschlag holen“ und „Fertig“. Steht die Einstellung auf „automatisch bei
Daneben“, verhält sich ein eingestelltes Rezept wie eines im Dial-in.

**A6 · Das Regelwerk läuft im selben Blatt** wie die KI, gekennzeichnet mit
„Regelwerk“ und dem Grund in einem Halbsatz („KI nicht verbunden.“, „Kein Netz
— …“, „KI-Limit für diesen Monat erreicht.“). Ist die Funktion bewusst
ausgeschaltet, steht kein Grund dabei. *Änderung gegenüber vorher:* der
Regelwerk-Vorschlag stand bisher direkt unter den Chips und wechselte bei jedem
Tipp; jetzt kommt er erst nach „Fertig“, wie der KI-Vorschlag.

**A7 · Im Blatt steht beim Regelwerk kein Regeltext mehr** („Mahlgrad feiner,
Schrittweite nach Stärke“) — die große Zeile `7,20 → 7,15` sagt dasselbe. Am
Shot bleibt er für die Historie (`vorschlag.empfehlungstext`).

**A8 · Nur ein Handgriff:** ein reiner
Handgriff (Verteilung/channelt) zeigt nur „Verstanden“; das gilt als abgelehnt
im Sinne von K68 (der Vorschlag kehrt erst bei wiederholtem Befund zurück).

**A9 · „Später ansehen“ und jedes andere Schließen** legen den Vorschlag offen
an den Shot. Kommt die Antwort erst nach dem Schließen, wird sie noch
abgelegt. Beim nächsten Shot dieses Rezepts steht oben eine Karte „Vorschlag
vom letzten Shot“; Antippen öffnet dasselbe Blatt. Wer dort übernimmt, sieht
die neuen Werte sofort in den Feldern.

**A10 · „aus Vorschlag“ und die Warum-Zeile** erscheinen, solange der letzte
Shot des Rezepts einen übernommenen Vorschlag trägt. Die Marke steht unter dem
Wert der Kachel (neben dem Label war sie zu eng). Die Zeit erscheint in der
Warum-Zeile nur, wenn sie gemessen war — eine nur vorausgefüllte Zeit wäre
eine Behauptung.

**A11 · Nachholen** (Lastenheft 4.1, Punkt 8): nur für Regelwerk-Vorschläge, die
wegen fehlenden Netzes, Zeitüberschreitung oder Serverfehler kamen; beim
App-Start und sobald das Netz zurückkommt; nur für den letzten Shot eines
Rezepts und nur, solange der Vorschlag offen ist. Der KI-Vorschlag ersetzt den
des Regelwerks still.

**A12 · „Ohne Netz: Regelwerk“ aus** heißt: ohne Netz kommt gar kein Vorschlag
(und nichts wird nachgeholt). Die Einstellung war im Lastenheft nur genannt;
das ist die einzige Bedeutung, die ich gefunden habe, die etwas ändert.

**A13 · Dial-in-Ende inline, nicht als Blatt.** „Sitzt. Als Ausgangswert
behalten?“ steht nach dem Speichern an der Stelle, an der früher die
Alltagskorrektur stand. „Eingestellt“ übernimmt Input, Mahlgrad, Drehzahl und
Kessel des letzten Shots als Ziel (Output und Zeit sind Ziele, keine
Einstellungen) und stellt das Rezept auf „eingestellt“. „Weiter einstellen“
merkt sich den Zeitpunkt (`profil.dialinEndeAb`); gezählt werden dann nur
Shots danach. Ein „Daneben“ dazwischen unterbricht die Folge.

**A14 · Alltagskorrektur (K12) nach jedem „Passt“ mit verstelltem Mahlgrad.**
Vorher nur nach „sehr gut“, das es nicht mehr gibt. Sie erscheint nur, wenn man
selbst am Mahlgrad gedreht hat — der Zwei-Tap-Pfad bleibt unberührt. Die
Dial-in-Ende-Frage hat Vorrang.

**A15 · Vorausgefüllte Werte.** Neue Shots merken sich, welche gemessenen Werte
(Output, Preinfusion, Zeit) unberührt im Feld standen (`shot.vorausgefuellt`).
Ältere Shots kennen das nicht; dort gilt ein Wert, der genau dem heutigen Ziel
entspricht, als „vermutlich vorausgefüllt“ — so steht es auch im Kontext.

## KI-Anbindung

**A16 · Was an die API geht** (Lastenheft 9): Kaffee (Name, Röster, Art,
Herkunft, Komponenten, Varietät, Aufbereitung, Botanik, Röstgrad,
entkoffeiniert, Erkenntnisse), Packung (Alter in Tagen, eingefroren), Rezept
(Name, Zubereitung, Modus, Ziel, Spielraum), Mühle (Skala, Schrittweite,
Richtung, Drehzahl), Maschine, die letzten 15 Shots des Rezepts (Alter in
Tagen statt Datum, Werte, Herkunft, Urteil, Stern, „Was war los?“, Notiz,
frühere Vorschläge mit Zustand). **Nicht:** Ids, Personen, Bestellungen,
Aromaschule, Verkostungen anderer Shots, der Cloud-Token.

**A17 · Modellaufruf.** Strukturierte Ausgabe über das SDK (`messages.parse`
mit zod-Schema), die App prüft die Antwort ein zweites Mal. Denktiefe
(`effort`): Dial-in hoch, Startwerte und Muster mittel, Verkostung niedrig.
Für Opus und Sonnet ist der Ersatz bei Ablehnung durch die Sicherheitsfilter
eingeschaltet (`fallbacks: 'default'`, ein Beta-Schalter der API) — bei
Kaffeefragen praktisch nie nötig, kostet nichts extra. Prompt-Caching liegt auf
dem System-Prompt; ist er kürzer als die Mindestlänge des Modells, greift es
einfach nicht.

**A18 · Nicht geprüft, weil von hier nicht möglich:** ein echter Aufruf der
Claude-API (kein Schlüssel hier, und `npm test` ruft sie absichtlich nie) und
die Funktion auf Vercel selbst (vercel.app ist von hier gesperrt). Die
Funktion ist mit Attrappen getestet (`tests/ki-funktion.test.ts`). Zusätzlich
habe ich sie wie Vercel Datei für Datei übersetzt und unter Node gestartet: die
Importe laufen, Zugangsschutz und Testaufruf antworten richtig (503 ohne
Einrichtung, 401 mit falschem Schlüssel, 200 beim Prüfen), und ein Dial-in mit
einem Platzhalter-Schlüssel erreicht die Claude-API und bekommt dort das
erwartete 401. Ob das Modell mit genau diesen Parametern antwortet, zeigt
erst dein erster Dial-in nach dem Eintragen der Schlüssel.

**A19 · Zugangsschutz.** Header `x-bruehwerk-schluessel`, verglichen über
SHA-256 in konstanter Zeit. Falscher Schlüssel → 401; ab 20 Fehlversuchen pro
Stunde und Adresse → 429. Drossel 60 Anfragen pro Stunde. Beide Zähler liegen
im Speicher der Funktion und fangen bei einem Kaltstart neu an — die harte
Grenze ist das Console-Limit von 15 $. Kontext höchstens 100 kB. Die Funktion
loggt nur Statuscodes, nie Inhalte.

**A20 · Nutzung als eigene Sammlung `kinutzung`** (IndexedDB, Teil des Exports
und der Cloud-Sicherung): je Anfrage Zeit, Funktion, Modell, Tokens ein/aus,
Cache schreiben/lesen. Euro und Dollar werden gerechnet, nie gespeichert —
Preise ändern sich an einer Stelle (`domain/ki/modelle.ts`). Cache-Preise als
Annahme: Schreiben 1,25 × Eingabe, Lesen wie in der Preisliste (Opus 0,20 $,
Sonnet 0,10 $, Haiku 0,01 $ je Million). Auch eine Antwort, die die Prüfung
nicht besteht, wird gebucht — gekostet hat sie trotzdem.

**A21 · Einstellungen der KI** liegen in `einstellungen.ki` (exportiert), der
Zugangsschlüssel nur im localStorage (`bruehwerk.ki.zugang`), wie der
Cloud-Token. Ein offline eingetragener Schlüssel wird beim nächsten Start mit
Netz geprüft. Der Limit-Hinweis erscheint einmal je Monat als Snackbar.

**A22 · Startwerte** kommen nach dem Anlegen eines Kaffees im Hintergrund, nur
für Rezepte ohne Shot. „Ähnliche Kaffees“ = eingestellte Rezepte anderer
Kaffees mit derselben Zubereitung (höchstens 12). Übernommen gelten die Werte
als geschätzt (`profil.zielHerkunft`, „≈“ in den Zielkacheln), bis man sie von
Hand ändert oder „Eingestellt“ wählt.

**A23 · Muster** laufen beim App-Start für Rezepte aktiver Kaffees. Der Satz
steht im Rezept, bis „Verstanden“; „Dial-in neu starten“ nur bei eingestellten
Rezepten.

**A24 · Verkostung in Worte:** der Text landet im Feld „Etwas anderes“ des
Bogens, dort bearbeitbar; gespeichert wird er erst mit „Verkostung speichern“.

## Regelwerk (Lastenheft 8, Audit F-06)

**A25 · Korrigiert:** der neue Wert rechnet vom Ist des Shots, nicht vom Ziel
(wer schon feiner gemahlen hatte, bekam denselben Schritt noch einmal); die
Richtung kommt aus der Mühle (`Muehle.richtung`, neu im Mühlenformular,
Standard „höher = gröber“ — so zählen Sculptor, C5 Pro und K6); der Wert bleibt
auf der Skala der Mühle; „zu stark“ allein heißt jetzt „Ratio länger, Output
+2 g“ statt „KT −1“; bei Gleichstand zwischen sauer und bitter schlägt das
Regelwerk „Verteilung“ (channelt) vor statt einer willkürlichen Richtung. Auch
die nachträgliche Diagnose in der Historie rechnet so.

**A26 · Regeltexte in Barista-Sprache** (Nachzug nach Julians Antwort
19.12.): „Sauer und zu schnell – unterextrahiert“, „Bitter und zu langsam –
überextrahiert“, „Channelt“. Ohne Vorgabe, gleich gebaut: „Sauer und salzig –
stark unterextrahiert“ (vorher „starke Unterextraktion“). Die Konzentrations-
und Kesselregeln („Extraktion ok, Konzentration zu niedrig“ usw.) bleiben, sie
waren nicht gefragt. Der Prompt bittet die KI um denselben Ton. Bereits am Shot
gespeicherte Vorschläge behalten ihren alten Text.

## Oberfläche

**A27 · Funktionszeilen in Einstellungen → KI:** der Baustein `Zeile` kann jetzt
`onKlick` und `onSchalter` zugleich (Text öffnet das Blatt, rechts der
Schalter) — kleine Erweiterung statt eines neuen Bausteins. Die Modellwahl im
Blatt sind Zeilen mit „✓ gewählt“.

**A28 · Knopfwörter großgeschrieben, wie im Lastenheft** (von Julian 19.12. bestätigt) („Nicht jetzt“,
„Übernehmen“, „Verstanden“, „Fertig“, „Weiter einstellen“, „Eingestellt“, „In
Worte fassen“). Die Wording-Regel vom 08.09.2026 sagt eigentlich: klein, außer
es beginnt mit einem Hauptwort. Ich habe die Lastenheft-Wörter in die
Ausnahmeliste von `tests/bildsprache/basis.ts` eingetragen. Siehe Frage 1.

**A29 · „Was war los?“** ersetzt „Was stört?“ über den Chips (Lastenheft 6),
darunter „Bleibt am Shot, auch ohne Auswahl.“

**A30 · Die Naht aus `domain/vorschlag.ts` bleibt** und ist breiter geworden:
KI und Regelwerk liefern beide einen `DialinVorschlag` mit `quelle: 'regel' |
'llm'`; `alsNaht()` bildet ihn auf die alte Form ab (daraus entsteht der Text
am Shot). `vorschlag()` selbst ist unverändert.

**A31 · Beobachtung, nicht geändert:** die Snackbar liegt auf kleinen
Bildschirmen über den Urteilsknöpfen, solange sie steht (4 s, länger, solange
der Finger darauf liegt). Das war schon in E3 so; mit „☆ Bester bisher“ ist sie
jetzt etwas breiter. Gehört eher zu E5.

---

## Fragen an Julian — beantwortet 19.12.

1. **Knopfwörter** bleiben groß.
2. **Regeltexte** in Barista-Sprache, siehe A26.
3. **Dial-in-Ende** bleibt inline.
4. **Alltagskorrektur** bleibt wie gebaut.
5. Zusätzlich: **Sicherheitsstufen** „sicher“ · „ziemlich sicher“ · „unsicher“
   (vorher „ziemlich sicher“ · „recht sicher“ · „unsicher“).

---

## Nachzug E4b · KI-Vorschlag in der Historie (19.12.)

Im Shot-Blatt der Historie steht bei „Daneben“ ein gespeicherter
KI-Vorschlag so, wie er kam: Modell und Sicherheit, Diagnose, Änderungen
alt → neu, Handgriff, Begründung, Zustand mit Datum
(`domain/ki/dialin.ts::kiVorschlagAnzeige`, `historie/KiVorschlagKarte.svelte`).
Das Regelwerk rechnet dort nicht mehr darüber. Regelwerk-Vorschläge laufen
wie bisher.

**A32 · Offen** zeigt dieselben zwei gleichwertigen Knöpfe wie das
Dial-in-Blatt („Nicht jetzt“ / „Übernehmen“, nur Handgriff: „Verstanden“).
**Abgelehnt** zeigt „abgelehnt · Datum“ und „doch übernehmen“ (K68), ein
reiner Handgriff „gesehen · Datum“ ohne Knopf. **Übernommen** zeigt
„übernommen · Datum“.

**A33 · Die Chips bleiben bedienbar.** Was dort geändert wird, speichert
die nächste Entscheidung am Vorschlag mit — wie beim Regelwerk-Vorschlag.

---

## Neue und geänderte Texte (zum Gegenlesen)

### Shot-Erfassung
- Über den Chips: **„Was war los?“** · darunter **„Bleibt am Shot, auch ohne Auswahl.“** · Knopf **„Fertig“**
- Eingestelltes Rezept nach „Fertig“: **„Gespeichert.“** · **„Soll ich mir die letzten Shots ansehen?“** · **„Vorschlag holen“** · **„Fertig“**
- Dial-in-Ende: **„Sitzt.“** · **„Als Ausgangswert behalten?“** · **„Weiter einstellen“** · **„Eingestellt“**
- Alltagskorrektur: **„3,70 statt 3,65 — und er passt.“** (vorher „… und er war sehr gut.“) · „Als neuen Ausgangswert übernehmen?“ · „Ja“ / „Nein“
- Oben beim nächsten Shot: **„Vorschlag vom letzten Shot“** + Diagnose
- Warum-Zeile: **„Letzter Shot: 38 s, bitter. Mahlgrad deshalb auf 4,10.“** (ohne Zeit, wenn sie nicht gemessen war)
- Marke an der Kachel: **„aus Vorschlag“**
- Urteilsknöpfe: **„Daneben“** · **„Passt“**
- Snackbar: **„Gespeichert“** · **„☆ Bester bisher“** · „Rückgängig“ (nach Daneben weiter „Shot gespeichert“)

### Dial-in-Blatt
- Titel: **„Moment“** (während es lädt) · **„Vorschlag“** · **„Kein Vorschlag“**
- Laden: **„Schaue mir deine letzten Shots an …“** · Kopfknopf **„Später ansehen“**, nach einer Entscheidung **„Fertig“**
- Quelle: **„Opus“ / „Sonnet“ / „Haiku“** bzw. **„Regelwerk“**
- Gründe beim Regelwerk: **„KI nicht verbunden.“** · **„Kein Netz — die KI schaut nach, sobald es wieder da ist.“** · **„KI-Limit für diesen Monat erreicht.“** · **„KI gerade ausgelastet.“** · **„Die KI hat zu lange gebraucht.“** · **„Die KI hat keine brauchbare Antwort geliefert.“**
- Änderung: **„Mahlgrad“ / „Klicks“ / „Kessel“ / „Output“ / „Input“ / „Preinfusion“ / „Drehzahl“** und groß **„7,20 → 7,15“**
- Sicherheit: **„sicher“** · **„ziemlich sicher“** · **„unsicher“**
- Knöpfe: **„Nicht jetzt“** · **„Übernehmen“** · **„Verstanden“**
- Bestätigung: **„Nächster Shot startet mit Mahlgrad 4,10.“**
- Snackbar: **„Übernommen“** · „Rückgängig“
- Kein Vorschlag: **„Dazu hab ich keinen Vorschlag. Was du angetippt hast, bleibt am Shot.“** · **„Das kam beim letzten Mal schon. Wenn es beim nächsten Shot wieder so ist, sag ich's nochmal.“** · **„Der Wert liegt außerhalb von allem, was du bisher gezogen hast. Da rate ich nicht.“** · **„Kein Netz, also kein Vorschlag. Was du angetippt hast, bleibt am Shot.“**

### Rezept
- Startwerte: **„Startwerte · geschätzt“** · „≈ Input 18,0 g · Mahlgrad 3,70 · …“ · Begründung der KI · **„Nicht jetzt“** · **„Übernehmen“** · Snackbar **„Startwerte übernommen“**
- Muster: Satz der KI · **„Dial-in neu starten“** · **„Verstanden“** · Snackbar **„Zurück im Dial-in“**

### Verkostung
- Knopf **„In Worte fassen“**, während es läuft **„formuliere …“**, sonst einer der Gründe oben oder **„Gerade nicht möglich.“**

### Historie
- Urteile im Shot-Blatt: **„offen“ · „Daneben“ · „Passt“**, Schalter **„☆ Bester bisher“**; in der Liste „Passt ★“

### Einstellungen → KI
- Eintrag in Einstellungen: **„KI“**
- **„Diesen Monat“** · „0,42 € von 8,00 €“ · **„3 Anfragen. Umgerechnet mit 0,86 € je $. Ist das Limit erreicht, schlägt bis Monatsende das Regelwerk vor.“** (erreicht: **„Limit erreicht: bis Monatsende schlägt das Regelwerk vor.“**)
- **„Funktionen“**: **„Dial-in-Vorschlag“ · „Startwerte neuer Kaffee“ · „Muster über die Zeit“ · „Verkostung in Worte“**, darunter „Opus · 0,42 €“ · Satz **„Dial-in aus: das Regelwerk schlägt vor. Die anderen aus: sie erscheinen nicht.“**
- Blatt: **„Modell“** · **„Haiku — schnell und sehr günstig, für kurze Sätze“** · **„Sonnet — ausgewogen, für Startwerte und Muster“** · **„Opus — am genauesten, für den Dial-in“** · **„✓ gewählt“** · **„Nach dem Dial-in“** · **„nur auf Knopfdruck“ („Vorschlag holen“ nach einem Daneben)** · **„automatisch bei Daneben“ (wie im Dial-in)** · **„Im Dial-in fragt Brühwerk nach jedem Daneben von selbst.“**
- **„Grenzen“**: **„Monatslimit“** (€) · **„Kurs“** (€ je $) · **„Ohne Netz: Regelwerk“** mit **„Ohne Netz schlägt das Regelwerk vor; die KI schaut nach, sobald es wieder da ist.“** / **„Ohne Netz kommt kein Vorschlag.“**
- **„Verbindung“**: **„Zugangsschlüssel“** · **„verbunden“ / „nicht verbunden“ / „prüfe …“** · **„nochmal prüfen“** · **„Schlüssel entfernen“** · Fehler **„Schlüssel passt nicht.“ / „Kein Netz — geprüft wird, sobald es wieder da ist.“ / „Die Funktion antwortet gerade nicht.“** · **„Den Schlüssel legst du selbst in Vercel fest (BRUEHWERK_KI_SCHLUESSEL). Er bleibt nur auf diesem Gerät, nie in einer Export-Datei.“**
- Unten: **„Das Modell lernt nicht mit. Brühwerk schickt bei jeder Anfrage nur Rezept, Kaffee und die letzten Shots.“**
- Limit-Snackbar: **„KI-Limit für diesen Monat erreicht. Bis Monatsende schlägt das Regelwerk vor.“**

### Mühle
- **„Richtung“**: **„höher = gröber“ · „höher = feiner“**

### Umstellung
- Sicherung: **„vor der Umstellung auf „Passt“ und Stern“**

### KI-Prompts (`src/domain/ki/prompt.ts`)
Die vier System-Prompts stehen wörtlich in der Datei; der Sprachteil gilt für
alle vier: Deutsch, Du-Form, kurz und konkret wie an der Theke, mit den
Beispielen aus dem Lastenheft („Läuft zu schnell“, „mahl gröber“, „2 Klicks
feiner“, „channelt“, „Ratio länger, 1:2,2“, „sitzt“), ohne „Befund“,
„Extraktionsdefizit“, „Parameteranpassung“ oder App-Technik, mit den festen
Wörtern aus CLAUDE.md und deutschem Komma.
