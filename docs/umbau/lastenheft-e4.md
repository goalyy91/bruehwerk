# Lastenheft E4 · Dial-in mit KI

Stand 19.12.2026. Entschieden mit Julian im Chat. Grundlage: Konzeptdokument
„Brühwerk – Umbau-Konzept“, Mockup-Reihe **E4 · Dial-in mit KI** im Canvas
„Brühwerk – neuer Baukasten“ (Bildschirme `A-E4-Dialin`, `A-E4-Naechster`,
`A-E4-KI`; Screenshots legt der Koordinator unter `docs/umbau/screenshots/` ab,
falls nötig).

Das Mockup entstand vor zwei späteren Entscheidungen und zeigt noch drei
Urteile („Daneben/Okay/Sehr gut“) und den Auslöser nach jedem Shot, der nicht
„Sehr gut“ war. **Bei Abweichungen gilt dieses Lastenheft** (Abschnitte 2, 5, 6).

Arbeitsweise wie E2+E3: **kein Plan zur Freigabe, direkt bauen.** Annahmen,
die beim Bauen nötig werden, kommen nach `docs/umbau/annahmen-e4.md`. Ein
Thread. Am Ende PR gegen `master`, nicht mergen.

Diese Etappe hebt die CLAUDE.md-Regel „Kein LLM-Aufruf“ auf. Die Bedingung
dafür (Modellwahl, Auslösefrequenz, gerechnete Monatskosten) ist erfüllt, siehe
Abschnitt 2. **CLAUDE.md wird im selben PR angepasst**: Abschnitt „Was bewusst
nicht gebaut wird → Kein LLM-Aufruf“ ersetzen durch einen kurzen Abschnitt
„KI“, der auf dieses Lastenheft verweist.

---

## 1. Ziel

Julian soll fürs Dial-in nicht mehr in den Claude-Chat wechseln. Nach einem
Shot, der nicht passt, bekommt er in Brühwerk einen Vorschlag, der seine
eigenen Daten kennt (Kaffee, Packung, Rezept, Geräte, Verlauf), und übernimmt
ihn mit einem Tipp.

## 2. Entscheidungen (nicht neu verhandeln)

| Thema | Entscheidung |
| --- | --- |
| Anbieter | Nur Claude-API (Anthropic). Kein zweiter, kein kostenloser Anbieter. |
| Modelle | Dial-in-Vorschlag: **Opus 5.5**. Startwerte neuer Kaffee und Muster über die Zeit: **Sonnet 5.5**. Verkostung in Worte: **Haiku 5.5**. Je Funktion in den Einstellungen umstellbar. Modell-IDs zentral als Konstante (`claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`). |
| Grundlage Modellwahl | Blindtest mit 8 echten Dial-in-Fällen am 19.12.2026: Opus traf am häufigsten und als einziges Modell nie die falsche Richtung. |
| Schalter | Jede KI-Funktion einzeln ein/aus. Aus = Regelwerk übernimmt (Dial-in) bzw. Funktion ist nicht sichtbar (die anderen). |
| Auslöser Dial-in | **Rezept im Dial-in:** automatisch nach jedem Shot mit Urteil „Daneben“. **Rezept eingestellt:** nur auf Knopfdruck („Vorschlag holen“). Einstellung unter KI → Dial-in-Vorschlag: „nach dem Dial-in: nur auf Knopfdruck“ (Standard) oder „automatisch bei Daneben“. |
| Urteile | **Zwei statt drei: „Passt“ und „Daneben“.** Dazu ein optionaler **Stern** („Bester bisher“) am Shot. „Offen“ aus E3 bleibt. |
| Dial-in beenden | Regel, keine KI: zwei Shots in Folge „Passt“ und im Spielraum → Frage „Sitzt. Als Ausgangswert behalten?“ mit „Weiter einstellen“ / „Eingestellt“, keiner vorbelegt (K12). |
| Kosten | Console-Limit 15 $ pro Monat (setzt Julian). App-Limit **8 € pro Monat**, Anzeige in Euro über festen, in den Einstellungen änderbaren Kurs (Startwert 0,86 € je $). Bei Erreichen: Regelwerk bis Monatsende, Hinweis einmal. |
| Wording | **Barista-Sprache**, siehe Abschnitt 6. Gilt für Oberfläche und KI-Antworten. |

Gerechnete Monatskosten (Annahme, wird in der App gemessen): 6.000–12.000
Tokens Eingabe je Dial-in-Anfrage plus Denk- und Antwort-Tokens. Realistisch
3–5 $ pro Monat, ungünstig bis 15 $. Preise je Million Tokens Eingabe/Ausgabe:
Opus 5.5 4/20 $, Sonnet 5.5 2/10 $, Haiku 5.5 0,10/0,50 $ (Stand 19.12.2026,
platform.claude.com/docs/en/about-claude/pricing). Preise als Tabelle im Code,
damit sie an einer Stelle gepflegt werden.

## 3. Architektur

```
App (PWA)  ──POST /api/ki──▶  Vercel-Funktion  ──▶  Claude-API
   ▲   Kontext + Funktion          Schlüssel nur hier
   └── Ergebnis (JSON) + Nutzung (Tokens, Modell)
```

- **Vercel-Funktion `api/ki.ts`.** Einzige Stelle mit dem API-Schlüssel
  (`ANTHROPIC_API_KEY`, Umgebungsvariable in Vercel). Nimmt `funktion`
  (`dialin` | `startwerte` | `muster` | `verkostung`), `modell` und den
  Kontext, baut den Prompt, ruft die API, prüft die Antwort gegen ein
  zod-Schema und gibt Ergebnis plus `usage` zurück.
- **Absicherung der Funktion (Pflicht).** Das Repo ist öffentlich, die
  Adresse also bekannt. Ohne Schutz könnte jeder das Guthaben verbrauchen.
  Die Funktion verlangt einen Zugangsschlüssel (`BRUEHWERK_KI_SCHLUESSEL`,
  Umgebungsvariable in Vercel) im Header. In der App wird er einmal unter
  Einstellungen → KI eingetragen und liegt wie der Cloud-Token **nur im
  localStorage, nie in IndexedDB und nie im Export**. Falscher Schlüssel →
  401, die App zeigt „KI nicht verbunden“ und nutzt das Regelwerk.
  Zusätzlich eine einfache Drossel in der Funktion (z. B. höchstens 60
  Anfragen pro Stunde).
- **Schichten bleiben.** `domain/` baut den Kontext und wertet Antworten aus
  (rein, testbar). Der Netzaufruf liegt in `daten/ki.ts`. `domain/vorschlag.ts`
  ist die vorhandene Naht (`quelle: 'regel' | 'llm'`) und wird genutzt, nicht
  ersetzt. `tests/schichten.test.ts` muss grün bleiben.
- **`npm test` ruft nie die echte API.** Tests arbeiten mit festen
  Antwort-Attrappen.
- **Strukturierte Antwort.** Das Modell liefert JSON nach festem Schema
  (über Tool-Use bzw. strukturierte Ausgabe der API). Ungültige Antwort →
  Regelwerk, Fehler protokolliert, kein Absturz.
- **Prompt-Caching** für den festen Teil (Rolle, Regeln, Gerätewissen),
  wenn die API es für das Modell anbietet. Optional, aber gewünscht.
- **Nutzung messen.** Jede Antwort liefert `usage`. Brühwerk speichert je
  Anfrage Datum, Funktion, Modell, Tokens ein/aus (inkl. Cache-Anteile) und
  rechnet daraus Dollar und Euro. Speicherort entscheidet der Koordinator
  (Annahme dokumentieren); die Summen müssen einen Export überleben.

## 4. Funktionen

### 4.1 Dial-in-Vorschlag (Opus)

**Kontext an das Modell:** Kaffee (Röster, Herkunft, Aufbereitung,
Arabica/Robusta, Röstgrad, entkoffeiniert, Erkenntnisse), aktuelle Packung
(Röstdatum, eingefroren ja/nein, Alter in Tagen), Rezept (Zielwerte,
Spielraum, Modus), Zubereitung mit Geräten aus dem Rezept (Mühle mit Skala,
Schrittweite und Richtung „höher = gröber“; Maschine; bei Wärmetauscher der
Hinweis Kessel − 27 K geschätzt), die letzten **15 Shots dieses Rezepts** mit
Werten, Herkunft der Werte (gemessen/übernommen/geschätzt), Urteil, Befunden,
Stern, Notiz, und frühere Vorschläge samt Zustand (übernommen/abgelehnt).
Shots, deren Werte nur vorausgefüllt und nicht verändert wurden, sind als
solche markiert. Im Blindtest war genau das entscheidend.

**Antwort (Schema):**

```json
{
  "diagnose": "ein Satz",
  "aenderungen": [{ "parameter": "mg", "alt": 4.0, "neu": 4.1 }],
  "handgriff": "optional, sonst null",
  "begruendung": "höchstens zwei Sätze",
  "sicherheit": "hoch | mittel | niedrig"
}
```

Höchstens zwei Änderungen, besser eine. Erlaubte Parameter: `mg`, `kt`,
`output`, `input`, `pre`, `rpm` (nur wenn die Mühle Drehzahl hat). Neue Werte
müssen auf der Skala der Mühle liegen; die App rundet auf die Schrittweite und
verwirft Werte außerhalb der Skala (dann Regelwerk).

**Ablauf (Mockup `A-E4-Dialin`):**
1. Urteil „Daneben“ → Shot ist sofort gespeichert (wie heute). Die Chips
   „Was war los?“ erscheinen.
2. Unten der Knopf „Fertig“. Antippen löst die Anfrage aus (im Dial-in) bzw.
   zeigt „Vorschlag holen“ (eingestellt, Standard).
3. Blatt von unten: erst „Schaue mir deine letzten Shots an …“ mit
   „Später ansehen“, dann Diagnose, Änderung groß (`4,00 → 4,10`),
   Begründung, Sicherheit in Worten („ziemlich sicher“ / „unsicher“).
4. Zwei gleichwertige Knöpfe **„Nicht jetzt“** und **„Übernehmen“**. Keiner
   hervorgehoben oder vorbelegt (K12).
5. Übernehmen → neuer Ausgangswert im Rezept, Snackbar mit Rückgängig,
   Bestätigungskarte „Nächster Shot startet mit Mahlgrad 4,10“.
6. Nur Handgriff ohne Wertänderung → ein Knopf „Verstanden“.
7. Wer vorher geht oder „Später ansehen“ tippt: Der Vorschlag hängt am Shot
   (`shot.vorschlag`, Zustand `offen`) und erscheint beim nächsten Shot
   dieses Rezepts oben.
8. Ohne Netz, KI aus, Limit erreicht oder Fehler → Regelwerk-Vorschlag mit
   Kennzeichnung „Regelwerk“. Ist später wieder Netz da und der Shot noch der
   letzte des Rezepts, wird der KI-Vorschlag nachgeholt.

**Nächster Shot (Mockup `A-E4-Naechster`):** Die übernommenen Werte stehen
vorausgefüllt, markiert „aus Vorschlag“. Eine schmale Zeile darüber erklärt,
warum („Letzter Shot: 38 s, bitter. Mahlgrad deshalb auf 4,10“).

**Zwei-Tap-Pfad bleibt unberührt:** App auf → Getränk → „Passt“. Nach
„Passt“ kommt nie ein Blatt, außer der Dial-in-Ende-Frage (Regel oben).

### 4.2 Startwerte neuer Kaffee (Sonnet)

Beim Anlegen eines Kaffees (E2-Formular) schlägt die KI je Rezept
Startwerte vor, aus Herkunft, Aufbereitung, Röstgrad, Röstdatum, Botanik und
den eingestellten Rezepten ähnlicher Kaffees. Anzeige als Vorschlag im
Rezept mit „Übernehmen“/„Nicht jetzt“, Werte gelten als **geschätzt**
(K54-Darstellung). Ohne KI: wie heute.

### 4.3 Muster über die Zeit (Sonnet)

Einmal pro Woche je aktivem Rezept mit mindestens 5 neuen Shots (ausgelöst
beim App-Start, wenn fällig). Ergebnis höchstens **ein Satz** pro Rezept, nur
wenn es etwas Wahres zu sagen gibt (Regel wie `meilenstein.ts`: sonst
schweigen). Typischer Fall: Die Packung altert, die Shots laufen seit Tagen
schneller → „Läuft seit einer Woche 3 s schneller. Dial-in neu starten?“ mit
Knopf. Anzeige im Kaffee/Rezept, nicht als Unterbrechung.

### 4.4 Verkostung in Worte (Haiku)

In der Verkostung ein Knopf „In Worte fassen“: Aus Chips und Stichworten
wird eine kurze Notiz formuliert, die Julian bearbeiten kann, bevor sie
gespeichert wird. Nie automatisch gespeichert.

## 5. Urteile: Umstellung auf „Passt“ / „Daneben“ + Stern

- Oberfläche: zwei Urteilsknöpfe „Daneben“ und „Passt“ (in dieser Reihenfolge
  wie heute links negativ). „Offen“ bleibt für Shots aus Bestellungen.
- Daten: Der gespeicherte Wert `okay` bleibt und heißt in der Oberfläche
  „Passt“ (Prinzip A1 aus E2: Bezeichner bleiben, Oberfläche spricht neu).
  Das Schema kennt heute `'offen' | 'daneben' | 'okay' | 'sehr gut' |
  'referenz'`. Der Stern bildet ab, was `sehr gut` und `referenz` heute
  meinen. Ob er als eigenes Feld (`stern: boolean`, Urteil dann `okay`) oder
  über das vorhandene `referenz` umgesetzt wird, entscheidet der Koordinator
  nach dem, was `drift.ts` und `tasting.ts` mit `referenz` tun (Annahme
  dokumentieren). In Julians Daten gibt es kein „sehr gut“; der Code muss es
  trotzdem verlustfrei umstellen. Migration idempotent, mit Test, Snapshot
  vorher wie in E2.
- Stern setzen: in der Historie (Shot-Blatt) und direkt nach dem Loggen in
  der Snackbar „Gespeichert · ☆ Bester bisher“. Der Stern ist selten und
  freiwillig.
- Alle Stellen, die „sehr gut“ auswerten (Ranking, Drift, Meilenstein,
  Rückblick, Auswertung, Bericht), prüfen und anpassen. Tests anpassen, nicht
  löschen.

## 6. Wording: Barista-Sprache (Grundanforderung)

So reden, wie ein Barista an der Theke redet: kurz, konkret, mit den Wörtern,
die Baristas wirklich benutzen. Keine Lehrbuchsätze, keine konstruierten
Fachwörter, keine Technik der App im Text.

- **Gut:** „Läuft zu schnell“, „zieht zu lang“, „mahl gröber“, „2 Klicks
  feiner“, „channelt“, „Puck sauber verteilen“, „Ratio länger, 1:2,2“,
  „sauer, also unterextrahiert“, „sitzt“.
- **Nicht:** „Die Durchlaufzeit überschreitet den Spielraum“, „Befund“,
  „Extraktionsdefizit“, „Parameteranpassung“, „Regel achse-unterextraktion“.
- Die festgelegten Begriffe aus CLAUDE.md (Input, Output, Preinfusion,
  Durchgang, Nachklang, Zubereitung, Rezept, Packung, Klicks) gelten weiter.
  Wo ein festgelegter Begriff am Tresen unnatürlich klingt (z. B.
  „Auffälligkeit“ in einer Frage), formuliert der Satz drumherum natürlich
  („Was war los?“), ohne den Begriff im Code zu ändern.
- Der System-Prompt der KI enthält diese Regel mit den Beispielen oben und
  verlangt Deutsch in der Du-Form.
- Alle neuen und in E4 geänderten Texte stehen am Ende in
  `docs/umbau/annahmen-e4.md` als Liste. Julian liest sie gegen.

## 7. Einstellungen → KI (Mockup `A-E4-KI`)

- Oben: Kosten dieses Monats in Euro, Balken bis zum App-Limit, Satz zur
  Umrechnung und was bei Erreichen passiert.
- Funktionen: Dial-in-Vorschlag, Startwerte neuer Kaffee, Muster über die
  Zeit, Verkostung in Worte. Je Zeile Name, Modell und Kosten des Monats,
  rechts Schalter. Antippen öffnet ein Blatt mit Modellwahl (Haiku, Sonnet,
  Opus mit einer Zeile Einordnung) und – nur beim Dial-in – der Wahl „nach
  dem Dial-in: nur auf Knopfdruck / automatisch bei Daneben“.
- Grenzen: Monatslimit (€), Kurs (€ je $), „Ohne Netz: Regelwerk“.
- Verbindung: Zugangsschlüssel eintragen, Zustand „verbunden“ / „nicht
  verbunden“ nach einem Testaufruf.
- Satz unten: „Das Modell lernt nicht mit. Brühwerk schickt bei jeder Anfrage
  nur Rezept, Kaffee und die letzten Shots.“
- Baukasten aus E1/E1b, `Feld` im passenden Modus (Bildschirm ohne
  Speichern-Knopf → `sofort`).

## 8. Regelwerk als Rückfall

Das bestehende Regelwerk (`domain/diagnose.ts`) bleibt der Rückfall und muss
je Zubereitung richtig rechnen: Mahlgrad vs. Klicks und die Richtung „höher
= gröber“ aus der Mühle, nicht fest im Code. Wo es heute falsch rechnet
(Audit-Befunde zum Dial-in), wird es korrigiert. Wenn das zu groß wird: als
Annahme notieren und melden, nicht still weglassen.

## 9. Datenschutz und Sicherheit

- Schlüssel nur in Vercel-Umgebungsvariablen. Nie im Repo, nie im Client,
  nie im Export, nie in Logs.
- An die API geht nur, was die Funktion braucht. Keine Personennamen aus
  Bestellungen, keine Aromaschul-Daten.
- Die Funktion loggt keine Inhalte, nur Fehlercodes.

## 10. Was Julian selbst tut (nicht Teil des PR)

1. Konto in der Claude Console, 5 $ Guthaben, Monatslimit 15 $.
2. API-Schlüssel erzeugen und in Vercel als `ANTHROPIC_API_KEY` eintragen.
3. Einen eigenen Zugangsschlüssel ausdenken, in Vercel als
   `BRUEHWERK_KI_SCHLUESSEL` eintragen und in der App unter Einstellungen →
   KI eingeben.

Der Chat führt ihn dabei Schritt für Schritt. Bis dahin läuft alles mit dem
Regelwerk; die App muss ohne Schlüssel vollständig funktionieren.

## 11. Abnahme

- `npm test` grün (vitest, svelte-check, build); Schichten- und
  Bildsprache-Test grün; neue Tests für Kontextbau, Antwortprüfung, Rundung
  auf die Skala, Rückfall, Kostenrechnung, Urteil-Umstellung, Dial-in-Ende-
  Regel, Zugangsschutz der Funktion.
- Ohne Schlüssel: alles bedienbar, Regelwerk-Vorschläge mit Kennzeichnung.
- Mit Schlüssel auf der Vercel-Vorschau: ein Dial-in-Vorschlag kommt an, wird
  übernommen, der nächste Shot startet mit dem neuen Wert; Kosten erscheinen
  in Euro.
- Zwei-Tap-Pfad unverändert (App auf → Getränk → „Passt“).
- Julian liest die Textliste in `annahmen-e4.md` gegen (Barista-Sprache).
- Nach zwei Wochen Nutzung: echte Kosten gegen die Schätzung, Modellwahl
  bestätigen oder ändern (eigener kurzer Rückblick im Chat, nicht Teil des
  PR).
