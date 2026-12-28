/**
 * Globale App-Einstellungen — ein Singleton-Datensatz mit fester Id
 * 'global'. Bis zur Korrekturrunde gab es dafuer keinen Platz im
 * Datenmodell; Begruendungsschalter und Sammel-Schaeumen standen faelschlich
 * am Setup (Geraete-Kombination), obwohl mit "Setup" im Konzept die
 * allgemeinen Einstellungen gemeint waren, nicht die Geraete-Entitaet.
 *
 * K24/K31 — die zwei Begruendungsschalter steuern, ob die App zeigt, worauf
 * sie sich bei automatischen Entscheidungen stuetzt (Reihenfolge, Vorschlag,
 * Aenderung), z. B. "7 von 8 zuletzt" neben einer vorbelegten Koffein-Frage.
 * Getrennt nach Koffein/Bohne, weil man die eine Begruendung kennen kann und
 * die andere nicht.
 *
 * sammelSchaeumen: ob Milch fuer mehrere Getraenke im selben Durchgang
 * gesammelt oder je Getraenk einzeln geschaeumt wird — bewusst dir
 * ueberlassen, die App entscheidet das nicht selbst.
 */
import { z } from 'zod';
import { Id } from './common';

export const AppEinstellungen = z.object({
  id: Id,
  begruendungKoffein: z.boolean().default(true),
  begruendungBohne: z.boolean().default(true),
  sammelSchaeumen: z.enum(['einzeln', 'gesammelt']).default('einzeln'),
  /**
   * Redesign v2, Etappe 2 — Schwellen fuer die Bestandsverwaltung
   * (domain/vorrat.ts::brauchtAufmerksamkeit). Julians Vorgabe als Default:
   * "knapp" unter 2 Bezuegen, "sollte bald raus" ab 8 Wochen frisch bzw. 8
   * Monaten eingefroren — bewusst hier statt als Konstante in domain/, damit
   * sie in den Einstellungen aenderbar sind.
   */
  bestandKnappBezuege: z.number().int().positive().default(2),
  bestandFrischWochen: z.number().positive().default(8),
  bestandEingefrorenMonate: z.number().positive().default(8),
  /**
   * Hell, dunkel oder wie das Telefon (2026-09-08).
   *
   * Die Werte heissen genau wie die Selektoren in muster/tokens.css
   * (`[data-theme='hell']` / `[data-theme='dunkel']`), damit die Einstellung
   * ohne Uebersetzungsschritt an das Wurzelelement geschrieben werden kann.
   * `system` setzt gar kein Attribut — dann greift die Media-Abfrage
   * `:root:not([data-theme])`, und das Telefon entscheidet.
   */
  thema: z.enum(['system', 'hell', 'dunkel']).default('system'),
  /**
   * E5 (Lastenheft E5+E6, 4.1) — welcher Startbildschirm: „Mein nächster
   * Kaffee“ (`naechster`, Standard) oder die Bar wie bisher (`bar`).
   * Optional statt mit Default: ältere Dateien und Datensätze kennen das
   * Feld nicht, und „nicht gesetzt“ heißt „Standard“ (domain/start.ts).
   */
  startbildschirm: z.enum(['naechster', 'bar']).optional(),
  /**
   * Aromapaket, Etappe 8 — Zielfrequenz fürs Aroma-Training in Durchgängen
   * je Woche. Steuert ausschließlich den Abgleich-Hinweis auf der
   * Übungsmodus-Übersicht ("Ziel 4×/Woche, faktisch 1,8× — Ziel anpassen?"),
   * nie die Leitner-Intervalle oder die Zusammenstellung eines Durchgangs
   * (Lastenheft Abschnitt 7: "für Erinnerungen, nicht für den Algorithmus").
   * Optional statt mit Default: ungesetzt heißt "noch keine Zielfrequenz
   * gewählt", nicht "0× pro Woche gewollt".
   */
  uebungZielProWoche: z.number().positive().optional(),
  /**
   * Aromapaket, Nachschärfung — welche Abschnitte der Übungsmodus-Statistik
   * ausgeblendet sind (Schlüssel aus UebungsAuswertung.svelte). Bewusst die
   * AUSGEBLENDETEN gespeichert, nicht die sichtbaren: "Feld nicht gesetzt"
   * bedeutet dann "alles sichtbar", und ein später ergänzter Abschnitt
   * erscheint von selbst statt stillschweigend zu fehlen.
   */
  uebungStatistikAus: z.array(z.string()).optional(),
  /**
   * E2 + E3 — welche Umstellung des Bestands schon gelaufen ist
   * (daten/migration/v2.ts). Fehlt = Stand 1 (vor Zubereitungen/Rezepten).
   * Steht hier, weil dieser Datensatz mit exportiert wird: eine Datei traegt
   * ihren Stand damit selbst mit, und ein Zurueckspielen setzt ihn zurueck.
   */
  datenstand: z.number().int().positive().optional(),
  /**
   * E4 — Einstellungen → KI (Lastenheft 7). Alles optional: was fehlt,
   * nimmt die Vorgabe aus domain/ki/einstellungen.ts (KI_VORGABE). Der
   * Zugangsschluessel steht bewusst NICHT hier — dieser Datensatz wird
   * exportiert; der Schluessel liegt nur im localStorage (daten/ki.ts).
   */
  ki: z
    .object({
      funktionen: z
        .record(
          z.enum(['dialin', 'startwerte', 'muster', 'verkostung']),
          z.object({
            an: z.boolean().optional(),
            /** 28.12.2026 — an, fragt aber nie von selbst. */
            knopf: z.boolean().optional(),
            modell: z.enum(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']).optional(),
          }),
        )
        .optional(),
      dialinAusloeser: z.enum(['knopf', 'automatisch']).optional(),
      limitEuro: z.number().nonnegative().optional(),
      kursEuroJeDollar: z.number().positive().optional(),
      ohneNetzRegelwerk: z.boolean().optional(),
    })
    .optional(),
});
export type AppEinstellungen = z.infer<typeof AppEinstellungen>;

export const EINSTELLUNGEN_ID = 'global';
