# Überblick Umbau

Ziel: Brühwerk soll sich in der Hand anfühlen wie eine Platz-1-App: optisch, in der Handhabung und in der Intuitivität, mit eigenem Charakter. Rangfolge: Datenrichtigkeit vor Erlebnis, Erlebnis vor neuen Funktionen.

Etappen (jede mit eigener Abnahme durch Julian):

| Etappe | Inhalt |
| --- | --- |
| E0 | Sofort-Fixes aus dem Audit (separat, vor diesem Projekt) |
| E1 | Neuer Baukasten: Tokens und Bausteine nach Designrichtung A |
| E2 + E3 | Gemeinsam gebaut, ein PR (Lastenheft `lastenheft-e2-e3.md`). **E2 Objektmodell:** Zubereitungen zentral, Rezepte automatisch je Kaffee, Blend-Komponenten, Kaffee anlegen in einem Formular. **E3 Korrigieren und Bewerten:** Rückgängig, Shot bearbeiten/löschen, Urteil „offen“, Historie mit Werten |
| E4 | Dial-in neu mit KI über die Claude-API (Dial-in, Startwerte, Muster, Verkostung, Dial-in-Modus); Regelwerk als Offline-Rückfall |
| E5 + E6 | Zusammengelegt zu einer Etappe: Bildschirme im neuen Baukasten (Bar in zwei Varianten, umschaltbar; Einstellungen, Gussplan-Editor, Aromaschule, Verkostung) und die Bestellung als Nebenweg, fortsetzbar |
| E7 | Abschluss-Audit gegen Platz-1-Maßstab |

Stand 18.12.2026: E0, E1 und der Nachzug E1b sind gemergt. E2 + E3 liegen als ein PR von `umbau/e2-e3` vor; Annahmen dazu in `annahmen-e2-e3.md`. Gemergt wird erst nach Julians Ja.

Getroffene Entscheidungen (18.12.2026): Designrichtung A „Werkstatt warm“. Neuer Baukasten ersetzt die bisherigen Basis-Bausteine; der Bildsprache-Test bleibt und wacht über die neuen. KI direkt in der App über eine Vercel-Funktion, Schlüssel nie im Client. Objektmodell: Zubereitungen mit Standardgeräten zentral, je Kaffee automatisch ein Rezept pro Zubereitung ohne eigenen Namen, Geräte im Rezept abweichend wählbar, Begriffe und Einheiten folgen dem Gerät. Bar in zwei Varianten, Standard „Mein nächster Kaffee“.

Arbeitsweise: Etappe für Etappe. Nichts bauen, was nicht im Lastenheft der laufenden Etappe steht. Bestehende Daten auf Julians Telefon bleiben unverändert lesbar. Nach UI-Änderungen das Audit web-design-guidelines laufen lassen, falls in dieser Umgebung installierbar (npx skills add vercel-labs/agent-skills --skill web-design-guidelines); sonst die Regeln aus diesem Lastenheft prüfen und das sagen.
