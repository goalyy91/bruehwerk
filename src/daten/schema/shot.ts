/**
 * Shot, Symptom, Tasting, Aromaset — aus docs/konzept.md "Datenmodell",
 * "Dial-in und Alltagskorrektur" und "Die Verkostung".
 */
import { z } from 'zod';
import { Id, Herkunft, Urteil, Staerke, Zeitpunkt } from './common';
import { ZielWerte } from './kaffee';

/** staerke sitzt am Befund, nicht am Shot — ein Shot kann gleichzeitig leicht sauer und deutlich duenn sein. */
export const Befund = z.object({
  symptomId: Id,
  staerke: Staerke,
});
export type Befund = z.infer<typeof Befund>;

/**
 * herkunft ist optional und deckt nur die Felder ab, die die Migration oder
 * eine spaetere Schaetzung tatsaechlich markiert (K54). Fehlt ein Feld, gilt
 * es als gemessen — das ist der Regelfall beim taeglichen Loggen.
 */
export const IstWerteHerkunft = z.record(z.string(), Herkunft).default({});

/**
 * Paket 04 — Regelparameter, den ein Vorschlag oder ein eigener Chip
 * (Weg b, Etappe C) tatsaechlich anwenden kann. Deckungsgleich mit
 * domain/diagnose.ts::RegelParameter — dort ist es die eine Quelle
 * (domain/ darf nichts aus daten/ importieren, siehe CLAUDE.md
 * "Architektur: die Schichten"; die Zuweisung unten haelt beide synchron,
 * wie SpielraumSchema es fuer Spielraum tut).
 */
export const RegelParameter = z.enum(['mg', 'kt', 'output', 'input']);
export type RegelParameter = z.infer<typeof RegelParameter>;
function pruefeRegelParameterTyp(p: RegelParameter): import('../../domain/diagnose').RegelParameter {
  return p;
}
void pruefeRegelParameterTyp;

/** E4 — was die KI aendern darf: die Regelparameter plus Preinfusion und Drehzahl. */
export const KiParameter = z.enum(['mg', 'kt', 'output', 'input', 'pre', 'rpm']);
export type KiParameter = z.infer<typeof KiParameter>;

/**
 * K68 — ein abgelehnter Vorschlag bleibt als gedaempfte Zeile mit Datum und
 * Ring stehen, "doch uebernehmen" bleibt tippbar. Dafuer braucht der
 * Vorschlag Zustand und Zeitpunkt, nicht nur einen Anzeigetext.
 *
 * Altbestand (vor Paket 04) hatte hier einen blanken String — ein
 * preprocess wandelt ihn in die neue Form, kein migrierter oder importierter
 * Shot wird dadurch ungueltig.
 */
export const Vorschlag = z.preprocess(
  (wert) => (typeof wert === 'string' ? { diagnose: wert, zustand: 'offen' } : wert),
  z.object({
    /** Regel-Id aus domain/diagnose.ts, fuer K76 (Rueckkehr bei zwei aufeinanderfolgenden Shots). */
    regelId: z.string().optional(),
    diagnose: z.string().min(1),
    empfehlungstext: z.string().min(1).optional(),
    parameter: RegelParameter.optional(),
    richtung: z.enum(['feiner', 'groeber', 'mehr', 'weniger']).optional(),
    alt: z.number().optional(),
    neu: z.number().optional(),
    zustand: z.enum(['offen', 'uebernommen', 'abgelehnt']).default('offen'),
    ts: Zeitpunkt.optional(),
    /**
     * E4 — woher der Vorschlag kommt. Fehlt bei allem vor E4: dann war es
     * das Regelwerk. 'llm' traegt das Modell mit, damit spaeter
     * nachvollziehbar bleibt, welches Modell was vorgeschlagen hat.
     */
    quelle: z.enum(['regel', 'llm']).optional(),
    modell: z.string().optional(),
    /**
     * E4 — hoechstens zwei Aenderungen (Lastenheft 4.1). Die erste steht
     * zusaetzlich in parameter/alt/neu, damit alles, was vor E4 nur diese
     * Felder las (K68/K76, Historie), unveraendert weiterliest.
     */
    aenderungen: z.array(z.object({ parameter: KiParameter, alt: z.number(), neu: z.number() })).max(2).optional(),
    handgriff: z.string().optional(),
    begruendung: z.string().optional(),
    sicherheit: z.enum(['hoch', 'mittel', 'niedrig']).optional(),
    /**
     * E4 — ein Regelwerk-Vorschlag, der nur kam, weil das Netz fehlte. Ist
     * es wieder da und der Shot noch der letzte des Rezepts, fragt die App
     * die KI nach (Lastenheft 4.1, Punkt 8).
     */
    nachholen: z.boolean().optional(),
  }),
);
export type Vorschlag = z.infer<typeof Vorschlag>;

export const Shot = z.object({
  id: Id,
  ts: z.number().int().nonnegative(),
  kaffeeId: Id,
  chargeId: Id,
  profilId: Id,
  setupId: Id,
  ist: ZielWerte,
  istHerkunft: IstWerteHerkunft,
  /**
   * Ein Bezug, ein bis drei Tassen — der geteilte Bezug ist die Regel, kein
   * Sonderfall. Drei ist die 3er-Bialetti (K18, Durchgang.positionIds
   * erlaubt ebenfalls bis drei) — bei Espresso/Pour Over kommt real nie
   * mehr als zwei vor, das schema erzwingt es hier aber nicht extra.
   */
  portionen: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  urteil: Urteil,
  /**
   * E4 — „Bester bisher“, freiwillig und selten (Lastenheft 5). Ersetzt die
   * Stufen 'sehr gut' und 'referenz': die Umstellung auf Datenstand 3
   * (daten/migration/v3.ts) macht daraus Urteil 'okay' plus Stern.
   */
  stern: z.boolean().optional(),
  /**
   * E4 — gemessene Felder, die beim Loggen unberuehrt im Feld standen
   * ('output', 'pre', 'zeit'). Der Dial-in-Vorschlag gewichtet sie anders:
   * ein vorausgefuellter Wert ist keine Messung.
   */
  vorausgefuellt: z.array(z.enum(['output', 'pre', 'zeit'])).optional(),
  befunde: z.array(Befund).default([]),
  /** K10 — bleibt am Shot bis zum naechsten Shot, keine Vorbelegung (K12). */
  vorschlag: Vorschlag.optional(),
  freitext: z.string().optional(),
  tastingId: Id.optional(),
  durchgangId: Id.optional(),
  /**
   * E7 — welches Getraenk daraus wurde. Setzen Start und Schnellweg immer;
   * ueber den Kaffee geloggt nur, wenn es feststeht oder gewaehlt wurde.
   * Fehlt bei Shots aus einer Bestellung (dort steht es an der Position) und
   * bei Espresso- und Moka-Shots von vor E7: nicht geraten.
   */
  getraenkId: Id.optional(),
  /**
   * E2 — die Muehle, mit der tatsaechlich gemahlen wurde (Rezept-Abweichung
   * eingerechnet). Fehlt bei Shots vor E2: dann gilt die des Rezepts.
   */
  muehleId: Id.optional(),
  /**
   * E3 — Spur einer Korrektur: die Werte vor der ersten Korrektur und der
   * Zeitpunkt der letzten. Wer korrigiert, ueberschreibt nicht still.
   */
  bearbeitet: z
    .object({
      am: Zeitpunkt,
      urspruenglich: ZielWerte,
    })
    .optional(),
});
export type Shot = z.infer<typeof Shot>;

/**
 * Der kleine Regeleditor (Weg b, Etappe C, konzept.md:482-484) — genau drei
 * Felder, mehr nicht: "holzig + deutlich -> KT, runter, 2". Alles darueber
 * hinaus waere eine Programmiersprache in einem Formular.
 */
const Regel = z.object({
  parameter: RegelParameter,
  richtung: z.enum(['feiner', 'groeber', 'mehr', 'weniger']),
  schritte: z.number(),
});

export const Symptom = z.object({
  id: Id,
  label: z.string().min(1),
  /**
   * Geschmack oder Lauf sind die beiden Gruppen im Dial-in-Chip-Bildschirm
   * (konzept.md:427-437). 'auffaelligkeit' ist Paket 05 (K53) — dieselbe
   * Struktur (Label, Staerke, quelle), aber die Chip-Filter der
   * Diagnose (ShotErfassung.svelte) fragen gezielt nach 'geschmack'/'lauf'
   * und sehen diese Gruppe deshalb nie; ein eigener Store waere fuer
   * denselben Aufbau nur Wiederholung.
   */
  gruppe: z.enum(['geschmack', 'lauf', 'auffaelligkeit']).default('geschmack'),
  quelle: z.enum(['system', 'eigen']),
  regel: Regel.optional(),
});
export type Symptom = z.infer<typeof Symptom>;

/** Ein Stab der Treppe (Treppe.svelte) — fuenf benannte Stufen, keine zehn (konzept.md:764). */
const Stufe = z.number().int().min(0).max(4);

/**
 * Sechs gleichrangige Groessen — K52. Bipolar (Mitte ist Ziel) oder
 * einseitig (mehr ist mehr) ist Eigenschaft der Groesse, keine getrennte
 * Struktur mehr. Fuenf Stufen (Index 0..4, Mitte bei 2) statt eines
 * 0-10-Kontinuums, deckungsgleich mit den fuenf Staeben von Treppe.svelte —
 * siehe domain/tasting.ts::GROESSEN fuer die Woerter je Stufe.
 *
 * E3 (Audit F-21): jede Groesse optional. Fehlt sie, wurde sie nicht
 * erhoben — vorher stand der Bogen auf den Idealwerten, und wer nur die
 * Saeure antippte, speicherte fuenf erfundene Angaben mit.
 */
export const Groessen = z.object({
  saeure: Stufe.optional(),
  koerper: Stufe.optional(),
  bitterkeit: Stufe.optional(),
  aroma: Stufe.optional(),
  suesse: Stufe.optional(),
  nachklang: Stufe.optional(),
});
export type Groessen = z.infer<typeof Groessen>;

/** staerke traegt jetzt eine eigene Kraft im Chip — K53. */
export const Auffaelligkeit = z.object({
  id: Id,
  staerke: Staerke,
});

const AromaEintrag = z.object({
  set: z.string().min(1),
  pfad: z.array(z.string().min(1)).min(1),
  /** Nur bei Le Nez du Cafe belegt — die Flaeschchennummer. */
  nummer: z.number().int().positive().optional(),
});

export const Tasting = z.object({
  id: Id,
  shotId: Id,
  groessen: Groessen,
  auffaelligkeiten: z.array(Auffaelligkeit).default([]),
  aromen: z.array(AromaEintrag).default([]),
  freitext: z.string().optional(),
});
export type Tasting = z.infer<typeof Tasting>;

/**
 * Ein Blatt-Aroma im Drill-down (DrillDown.svelte, dritte Ebene). `nummer`
 * ist nur bei einem Le-Nez-artigen Set belegt (vialNummern: true).
 */
const AromaBlatt = z.object({
  id: Id,
  label: z.string().min(1),
  nummer: z.number().int().positive().optional(),
});

/** Zweite Ebene des Drill-downs — eine Untergruppe innerhalb einer SCA-Kategorie. */
const AromaGruppe = z.object({
  id: Id,
  label: z.string().min(1),
  aromen: z.array(AromaBlatt).min(1),
});

/** Erste Ebene — eine der neun SCA-Kategorien. */
const AromaKategorie = z.object({
  id: Id,
  label: z.string().min(1),
  gruppen: z.array(AromaGruppe).min(1),
});

/**
 * Beide Sets leben in denselben neun SCA-Kategorien — K55, kein
 * Rueckgrat-Konstrukt. Drei feste Ebenen (Kategorie -> Gruppe -> Aroma)
 * statt freier Rekursion, deckungsgleich mit dem, was DrillDown.svelte
 * tatsaechlich anzeigt.
 *
 * `platzhalter` markiert ein Set, dessen Inhalte noch nicht die echten
 * Daten sind (Le Nez du Cafe, bis die Liste vom Karton vorliegt — siehe
 * daten/aromen.ts). Jeder Bildschirm, der ein Set anzeigt, kann daran eine
 * ehrliche Zeile anzeigen statt die Platzhalter fuer Daten zu halten.
 */
export const Aromaset = z.object({
  id: Id,
  name: z.string().min(1),
  quelle: z.string().min(1),
  kategorien: z.array(AromaKategorie).min(1),
  vialNummern: z.boolean(),
  platzhalter: z.boolean().default(false),
});
export type Aromaset = z.infer<typeof Aromaset>;
export type AromaKategorie = z.infer<typeof AromaKategorie>;
export type AromaGruppe = z.infer<typeof AromaGruppe>;
export type AromaBlatt = z.infer<typeof AromaBlatt>;
