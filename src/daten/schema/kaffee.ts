/**
 * Kaffee, Charge, Profil, Gussplan — aus docs/konzept.md "Datenmodell".
 */
import { z } from 'zod';
import type { Spielraum } from '../../domain/spielraum';
import { Id, Herkunft, Zeitpunkt } from './common';

/**
 * Getraenkename (klein geschrieben) -> Zubereitung, fuer die Namen der
 * Startgetraenke (daten/stammdaten-getraenke.ts; schema.test.ts haelt beide
 * deckungsgleich). Steht hier statt dort, weil das Schema sonst die
 * Stammdaten importieren muesste, die ihrerseits das Schema importieren.
 */
export const GETRAENK_ZU_ZUBEREITUNG: Readonly<Record<string, string>> = {
  espresso: 'espresso',
  doppio: 'espresso',
  'espresso macchiato': 'espresso',
  cappuccino: 'espresso',
  'latte macchiato': 'espresso',
  'long black': 'espresso',
  'pour over': 'pourover',
  moka: 'moka',
  'cold brew': 'coldbrew',
};

/**
 * Idempotent: eine Zubereitung bildet auf sich selbst ab, Unbekanntes bleibt
 * unveraendert stehen (lieber sichtbar falsch als still geloescht), Doppelte
 * fallen zusammen. Kein Array -> unveraendert weiter an die Validierung.
 */
function normalisiereGeeignetFuer(wert: unknown): unknown {
  if (!Array.isArray(wert)) return wert;
  const ergebnis: unknown[] = [];
  for (const eintrag of wert) {
    const normal = typeof eintrag === 'string' ? (GETRAENK_ZU_ZUBEREITUNG[eintrag.trim().toLowerCase()] ?? eintrag) : eintrag;
    if (!ergebnis.includes(normal)) ergebnis.push(normal);
  }
  return ergebnis;
}

export const Aufbereitung = z.enum([
  'washed',
  'honey',
  'natural',
  'anaerob',
  'wet-hulled',
  'sonstige',
]);
export type Aufbereitung = z.infer<typeof Aufbereitung>;

export const Entkoffeinierung = z.enum(['swiss-water', 'co2', 'ea', 'mc', 'unbekannt']);

/** Prozente von Arabica und Robusta muessen sich zu 100 summieren — sonst ist "70/40" gueltig. */
export const Botanik = z
  .object({ arabicaProzent: z.number().min(0).max(100), robustaProzent: z.number().min(0).max(100) })
  .refine((b) => Math.abs(b.arabicaProzent + b.robustaProzent - 100) < 1e-9, {
    message: 'arabicaProzent + robustaProzent muss 100 ergeben',
  });

export const Erkenntnis = z.object({
  ts: z.number().int().nonnegative(),
  text: z.string().min(1),
  herkunft: Herkunft,
  shotId: Id.optional(),
});

/** E2 — eine Komponente eines Blends. */
export const Komponente = z.object({
  herkunft: z.string(),
  varietaet: z.string().optional(),
  aufbereitung: z.string().optional(),
  anteil: z.number().min(0).max(100).optional(),
});
export type Komponente = z.infer<typeof Komponente>;

/**
 * Roestgrad und Bewertung sind feste fuenfstufige Skalen (Bohnen bzw. Sterne
 * in der Oberflaeche) — kein Freitext, keine vereinfachte Ersatzform im
 * Leerzustand (siehe CLAUDE.md K79-Verweis im Musterblatt).
 */
/**
 * roestgrad, aufbereitung, botanik und status stehen im Konzept ohne "?",
 * sind hier aber bewusst optional: die Notion-Migration (Paket 02) liefert
 * sie nicht — dort standen sie nie strukturiert, nur in Fliesstext. Sie
 * "raten" waere genau das Platzhalter-Problem aus CLAUDE.md "Offen — noch
 * nicht geliefert". Das Kaffeeblatt (Paket 03, K51) traegt sie nach.
 */
export const Kaffee = z.object({
  id: Id,
  name: z.string().min(1),
  roester: z.string().min(1),
  aktiv: z.boolean(),
  art: z.enum(['single', 'blend']),
  /** Laender-Liste, deckt Blends mehrfach ab. */
  herkunft: z.array(z.string().min(1)).default([]),
  varietaet: z.string().optional(),
  anbauhoehe: z.number().positive().optional(),
  aufbereitung: Aufbereitung.optional(),
  botanik: Botanik.optional(),
  roestgrad: z.number().int().min(1).max(5).optional(),
  roestgradRoester: z.string().optional(),
  entkoffeiniert: z.boolean(),
  entkoffeinierung: Entkoffeinierung.optional(),
  /**
   * K46 — die Bohnen-Seite der Kopplung an Getraenke.zubereitung.
   * Beim Lesen normalisiert (Audit F-05): die Notion-Migration schrieb den
   * Getraenkenamen aus „Best Fit“ („Cappuccino“), das Formular schreibt die
   * Zubereitung („espresso“), und bohnenSchnittmenge vergleicht exakt — mit
   * migrierten Kaffees fand die Bestellung fuer kein Getraenk eine Bohne.
   */
  geeignetFuer: z.preprocess(normalisiereGeeignetFuer, z.array(z.string().min(1))).default([]),
  chargeIds: z.array(Id).default([]),
  /**
   * UX-2: kein eigener Kaffee-Status mehr (offen/angebrochen/leer) — doppelt
   * gefuehrt neben Charge.leer, dafuer reicht dieser eine Zeiger.
   *
   * Redesign v2, Rueckmeldung 2026-09-04: urspruenglich ging dieses Feld von
   * "in der Praxis nie zwei offene Chargen gleichzeitig" aus — eine neue
   * Charge markierte die vorherige automatisch als leer. Das war falsch:
   * Julian friert Kaffees portionsweise vor und legt die neue Charge an,
   * BEVOR die alte aufgebraucht ist. Jetzt FIFO — welche Charge "aktuell"
   * ist, wird ausschliesslich von
   * `bereiche/bestand.svelte.ts::chargeStatusAktualisieren` bestimmt
   * (Roestdatum, aelteste nicht ausgeschiedene Charge gewinnt,
   * domain/vorrat.ts::naechsteAktiveCharge) — keine Bildschirm-Logik setzt
   * dieses Feld sonst noch direkt.
   */
  aktuelleChargeId: Id.optional(),
  bewertung: z.number().min(0).max(5).optional(),
  erkenntnisse: z.array(Erkenntnis).default([]),
  /**
   * E2 — „Geeignet für“ als Zubereitungen (Setup-Ids). Je angehakter
   * Zubereitung gibt es mindestens ein Rezept (bereiche/rezepte.ts). Ein
   * Abhaken versteckt das Rezept nur, geloescht wird nichts.
   * `geeignetFuer` (Bruehgeraet-Typen) bleibt daneben die Kopplung an die
   * Getraenke und wird beim Speichern aus diesen Zubereitungen abgeleitet.
   */
  zubereitungIds: z.array(Id).default([]),
  /**
   * E2 — Blend-Komponenten. Anteil optional: ein migrierter Blend traegt
   * seinen bisherigen Text als erste Komponente ohne Anteil.
   */
  komponenten: z.array(Komponente).default([]),
});
export type Kaffee = z.infer<typeof Kaffee>;

/**
 * K61 — bewusst ohne Packungsnummer als Pflichtfeld, die wurde nie gepflegt.
 *
 * Redesign v2, Etappe 2 — vier neue, bewusst optionale Felder fuer die
 * Bestandsverwaltung (docs/design/offene-punkte-redesign.md). Optional, weil
 * bestehende/migrierte Chargen (daten/migration/migrieren.ts) keinen Wert
 * haben und das auch nicht nachtraeglich erfinden sollen — fehlende Einwaage
 * bedeutet "kein Bestand anzeigen", nicht "0 g" oder ein geratener Wert.
 *
 * `korrektur` ist eine Restatement-Korrektur, kein additives Delta: "ich hab
 * nachgewogen, es sind jetzt X Gramm" ersetzt die Rechenbasis vollstaendig,
 * statt einen Betrag draufzuaddieren — intuitiver fuers manuelle Nachtragen
 * und selbstkorrigierend (domain/vorrat.ts::restGramm).
 */
export const Charge = z.object({
  id: Id,
  kaffeeId: Id,
  /**
   * Rückmeldung 2026-09-04: keine Bedienung mehr für die Nummer — „Röstdatum
   * reicht komplett aus als Chargenbezeichnung". Optional statt entfernt,
   * damit bestehende/migrierte Chargen mit Nummer gültig bleiben; kein
   * Bildschirm fragt sie noch ab.
   */
  nummer: z.string().min(1).optional(),
  roestdatum: z.number().int().nonnegative(),
  leer: z.boolean(),
  einwaage: z.number().positive().optional(),
  eingefroren: z.boolean().default(false),
  portionsgroesse: z.number().positive().optional(),
  korrektur: z
    .object({
      gramm: z.number().nonnegative(),
      ts: z.number().int().nonnegative(),
    })
    .optional(),
});
export type Charge = z.infer<typeof Charge>;

/**
 * Ziel und Ist teilen dieselbe Form. Reihenfolge im Objekt folgt K5:
 * Output vor Preinfusion vor Zeit. input/mg stehen davor, weil sie
 * eingestellt statt gemessen werden.
 */
export const ZielWerte = z.object({
  input: z.number().positive(),
  mg: z.number(),
  rpm: z.number().optional(),
  kt: z.number().optional(),
  /**
   * Pour-Over-Zieltemperatur des Wassers, direkt aus der Schwanenhalskanne
   * — anders als `kt` keine Wärmetauscher-Einstellung, deshalb keine K54-
   * Umrechnung (kesselZuGruppe) noetig: der Wert IST schon die Brühtemperatur.
   * Nur bei bruehgeraet.typ === 'pourover' angezeigt (Profilblatt.svelte).
   */
  temperatur: z.number().optional(),
  output: z.number().nonnegative(),
  pre: z.number().nonnegative().optional(),
  zeit: z.number().nonnegative(),
});
export type ZielWerte = z.infer<typeof ZielWerte>;

/**
 * Deckungsgleich mit domain/spielraum.ts::Spielraum — importiert statt neu
 * getippt. `pruefeSpielraumTyp` haelt beide Definitionen synchron: weicht
 * das Zod-Schema vom domain-Typ ab, nimmt die Zuweisung darin keinen
 * Typecheck mehr und der Build bricht.
 */
export const SpielraumSchema = z.object({
  zeit: z.number().positive(),
  output: z.number().positive(),
  durchlaufzeit: z.number().positive(),
});
function pruefeSpielraumTyp(s: z.infer<typeof SpielraumSchema>): Spielraum {
  return s;
}
void pruefeSpielraumTyp;

/**
 * Acht typisierte Bausteine (Ventil und Ziehen kamen mit dem Hario Switch) — "Pour Over: der Gussplan" in docs/konzept.md,
 * Abschnitt "Bausteine mit Notizzeile". Jeder traegt zusaetzlich `notiz`
 * fuer das, was kein Feld abdeckt.
 *
 * `frei` ist die alte, generische Form (menge/dauer/rolle/text) und bleibt
 * gueltig, weil das Notion-Format `[50g | 30s] Bloom: Beschreibung` genau
 * diese Form hat — die Migration (Paket 02) uebersetzt eins zu eins dorthin.
 * Kein importierter Plan wird durch die Typisierung ungueltig.
 */
const BausteinVorbereiten = z.object({
  typ: z.literal('vorbereiten'),
  filterSpuelen: z.boolean(),
  gefaessVorwaermen: z.boolean(),
  notiz: z.string().optional(),
});

const BausteinBloom = z.object({
  typ: z.literal('bloom'),
  menge: z.number().nonnegative(),
  dauer: z.number().nonnegative(),
  notiz: z.string().optional(),
});

export const GussMuster = z.enum(['zentrum', 'spirale', 'aussen']);

const BausteinGuss = z.object({
  typ: z.literal('guss'),
  zielmenge: z.number().nonnegative(),
  dauer: z.number().nonnegative().optional(),
  muster: GussMuster.optional(),
  /** Nur belegt, wenn dieser Guss von der Kannen-Temperatur abweicht. */
  temperaturAbweichend: z.number().optional(),
  notiz: z.string().optional(),
});

export const AgitationArt = z.enum(['schwenken', 'rao-spin', 'ruehren', 'klopfen']);

const BausteinAgitation = z.object({
  typ: z.literal('agitation'),
  art: AgitationArt,
  notiz: z.string().optional(),
});

const BausteinWarten = z.object({
  typ: z.literal('warten'),
  modus: z.enum(['bis-durchgelaufen', 'feste-dauer']),
  dauer: z.number().nonnegative().optional(),
  notiz: z.string().optional(),
});

const BausteinBypass = z.object({
  typ: z.literal('bypass'),
  menge: z.number().nonnegative(),
  temperatur: z.number().optional(),
  notiz: z.string().optional(),
});

/** Hario Switch (28.12.2026): Ventil im Tropfer. Zu = Immersion, auf = Durchlauf. */
const BausteinVentil = z.object({
  typ: z.literal('ventil'),
  stellung: z.enum(['zu', 'auf']),
  notiz: z.string().optional(),
});

/** Ziehen lassen bei geschlossenem Ventil — anders als `warten` immer mit Dauer. */
const BausteinZiehen = z.object({
  typ: z.literal('ziehen'),
  dauer: z.number().nonnegative(),
  notiz: z.string().optional(),
});

/** Altbestand — Notion-Migration und alles vor der Typisierung. */
const BausteinFrei = z.object({
  typ: z.literal('frei'),
  menge: z.number().nonnegative(),
  dauer: z.number().nonnegative().optional(),
  rolle: z.string().min(1),
  text: z.string().optional(),
});

export const GussBaustein = z.discriminatedUnion('typ', [
  BausteinVorbereiten,
  BausteinBloom,
  BausteinGuss,
  BausteinAgitation,
  BausteinWarten,
  BausteinBypass,
  BausteinVentil,
  BausteinZiehen,
  BausteinFrei,
]);
export type GussBaustein = z.infer<typeof GussBaustein>;

export const Gussplan = z.object({
  id: Id,
  name: z.string().min(1),
  gesamtwasser: z.number().positive(),
  lesart: z.enum(['kumulativ', 'inkrementell']),
  bausteine: z.array(GussBaustein).default([]),
});
export type Gussplan = z.infer<typeof Gussplan>;

const AnsatzCold = z.object({
  verhaeltnis: z.string().min(1),
  ziehzeit: z.number().positive(),
  ort: z.string().min(1),
  filtern: z.boolean(),
});

/**
 * E2 — in der Oberflaeche ein **Rezept**: ein Kaffee × eine Zubereitung
 * (`setupId`). Ohne `name` heisst es wie seine Zubereitung; mit `name` ist es
 * eine **Variante** („Ristretto“). `muehleId`/`bruehgeraetId` sind nur
 * gesetzt, wenn das Rezept vom Standardgeraet der Zubereitung abweicht
 * (domain/rezept.ts::wirksameGeraete).
 */
export const Profil = z.object({
  id: Id,
  kaffeeId: Id,
  setupId: Id,
  name: z.string().min(1).optional(),
  muehleId: Id.optional(),
  bruehgeraetId: Id.optional(),
  reihenfolge: z.number().optional(),
  standard: z.boolean(),
  ziel: ZielWerte,
  /** K6, K34, K56 — je Groesse pflegbar. Input und Mahlgrad haben keinen. */
  spielraum: SpielraumSchema,
  gussplanId: Id.optional(),
  ansatz: AnsatzCold.optional(),
  modus: z.enum(['dialin', 'eingefahren']),
  /**
   * E4 — nach „Weiter einstellen“ auf die Frage „Sitzt. Als Ausgangswert
   * behalten?“ zaehlen erst Shots nach diesem Zeitpunkt (domain/ki/dialin.ts
   * ::dialinSitzt). Sonst kaeme die Frage beim naechsten Shot sofort wieder.
   */
  dialinEndeAb: Zeitpunkt.optional(),
  /**
   * E4, Lastenheft 4.2 — Startwerte der KI fuer ein neues Rezept, bis
   * „Übernehmen“ oder „Nicht jetzt“. Uebernommen gelten sie als geschaetzt.
   */
  kiStartwerte: z
    .object({
      ziel: ZielWerte,
      begruendung: z.string().optional(),
      zustand: z.enum(['offen', 'uebernommen', 'abgelehnt']),
      ts: Zeitpunkt,
      modell: z.string().optional(),
    })
    .optional(),
  /**
   * E4 — Herkunft der Zielwerte (K54): 'geschaetzt' nach uebernommenen
   * Startwerten der KI, bis das Rezept eingestellt ist. Fehlt = gemessen.
   */
  zielHerkunft: z.record(z.string(), Herkunft).optional(),
  /**
   * E4, Lastenheft 4.3 — der letzte Blick auf die Muster dieses Rezepts.
   * `satz` fehlt, wenn es nichts Wahres zu sagen gab.
   */
  kiMuster: z
    .object({
      ts: Zeitpunkt,
      satz: z.string().optional(),
      dialinNeu: z.boolean().optional(),
      gesehen: z.boolean().optional(),
    })
    .optional(),
  hinweise: z.string().optional(),
  /**
   * Redesign v2 — Profil-Icon-Raster (Kaffeeblatt.svelte). Bleibt undefined,
   * solange niemand aktiv ein Icon gewaehlt hat — die Oberflaeche leitet es
   * dann live aus Bruehgeraet.typ her, statt einen Anfangswert
   * einzufrieren. Nur eine bewusste, vom Geraet abweichende Wahl (z. B.
   * Fuellstand statt Geraet) wird tatsaechlich gespeichert.
   */
  icon: z.enum(['siebtraeger', 'moka', 'pourover', 'coldbrew', 'ristretto', 'espresso', 'lungo']).optional(),
  /**
   * Rückmeldung 2026-09-19 — Link zum Claude-Chat, in dem dieses Rezept
   * besprochen wird. Am Profil statt am Kaffee: eine Bohne wird in sehr
   * verschiedenen Zubereitungen besprochen (Espresso vs. Mokka), ein Chat
   * aber immer entlang einer Zubereitungsrichtung. Nur http/https zugelassen
   * — ein `javascript:`-Link waere beim Antippen ausfuehrbarer Code.
   */
  chatLink: z
    .string()
    .url()
    .refine((url) => url.startsWith('http://') || url.startsWith('https://'), {
      message: 'nur http(s)-Links',
    })
    .optional(),
});
export type Profil = z.infer<typeof Profil>;
