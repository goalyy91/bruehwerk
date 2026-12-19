/**
 * Die Verkostung — K52, K38, K54, "Die Verkostung" in docs/konzept.md.
 *
 * Reine Rechnerei auf den sechs Groessen: kein idb, kein Svelte
 * (tests/schichten.test.ts erzwingt das). Balance, Komplexitaet und Gesamt
 * werden nie gespeichert (K38) — sie werden bei jeder Anzeige aus dem
 * Tasting bzw. dem Shot-Urteil gerechnet, hier und nur hier.
 *
 * Wortwahl fuer Balance/Komplexitaet ist bewusst keine Konzeptzahl wie
 * Spielraum oder Decay-Halbwertszeit, sondern eine Gestaltungsentscheidung
 * dieses Pakets: "Sprache fuehrt, Werte begleiten" (Haltung, konzept.md:1213)
 * gilt fuer Gerechnetes genauso wie fuer Spielraum-Meldungen (K6). Die
 * Bucket-Grenzen sind frei anpassbar, ohne dass sich an der Bedeutung von
 * `Groessen` etwas aendert.
 */
import type { Urteil } from '../daten/schema/common';

/**
 * Fuenf benannte Stufen, keine zehn (konzept.md:764) — deckungsgleich mit
 * den fuenf Staeben von Treppe.svelte. Index 0..4, Mitte bei 2. Ganzzahliges
 * `number` statt eines Literal-Unions: zod (daten/schema/shot.ts::Groessen)
 * kann den Wertebereich pruefen, aber keinen Literal-Union inferieren — die
 * Grenzen 0..4 durchzusetzen ist Aufgabe des Schemas, nicht dieser Datei.
 */
export type Stufe = number;

export type GroessenArt = 'bipolar' | 'einseitig';

export interface GroesseDef {
  readonly id: 'saeure' | 'koerper' | 'bitterkeit' | 'aroma' | 'suesse' | 'nachklang';
  readonly titel: string;
  readonly art: GroessenArt;
  readonly woerter: readonly [string, string, string, string, string];
}

/** Sechs gleichrangige Groessen, in Bogen-Reihenfolge (konzept.md:755-762). */
export const GROESSEN: readonly GroesseDef[] = [
  { id: 'saeure', titel: 'Säure', art: 'bipolar', woerter: ['flach', 'zurückhaltend', 'saftig', 'lebhaft', 'spitz'] },
  { id: 'koerper', titel: 'Körper', art: 'bipolar', woerter: ['wässrig', 'schlank', 'rund', 'satt', 'schwer'] },
  { id: 'bitterkeit', titel: 'Bitterkeit', art: 'bipolar', woerter: ['fehlt', 'dezent', 'präsent', 'kräftig', 'beißend'] },
  { id: 'aroma', titel: 'Aroma-Intensität', art: 'einseitig', woerter: ['kaum', 'verhalten', 'klar', 'ausgeprägt', 'intensiv'] },
  { id: 'suesse', titel: 'Süße', art: 'einseitig', woerter: ['keine', 'angedeutet', 'spürbar', 'deutlich', 'üppig'] },
  { id: 'nachklang', titel: 'Nachklang', art: 'einseitig', woerter: ['weg', 'kurz', 'trägt', 'lang', 'sehr lang'] },
] as const;

const BIPOLARE_GROESSEN = ['saeure', 'koerper', 'bitterkeit'] as const;
export type BipolareGroesse = (typeof BIPOLARE_GROESSEN)[number];

/**
 * Die drei bipolaren Groessen — Mitte (Index 2) ist das Ziel. Seit E3
 * (Audit F-21) darf jede fehlen: nicht erhoben, nicht „Mitte“.
 */
export type BipolareWerte = Partial<Record<BipolareGroesse, Stufe | undefined>>;

const MITTE: Stufe = 2;

const BALANCE_STUFEN: readonly { bis: number; wort: string }[] = [
  { bis: 0.5, wort: 'ausgewogen' },
  { bis: 1.0, wort: 'leicht betont' },
  { bis: 1.5, wort: 'deutlich betont' },
  { bis: Infinity, wort: 'weit vom Ziel' },
];

/**
 * Balance aus dem mittleren Abstand der drei bipolaren Groessen zu ihrer
 * Mitte (konzept.md:776). 0 = alle drei genau auf der Mitte, 2 = alle drei
 * an einem Rand.
 */
export function balanceAbstand(werte: BipolareWerte): number | undefined {
  const abstaende = BIPOLARE_GROESSEN.map((g) => werte[g])
    .filter((w): w is number => w !== undefined)
    .map((w) => Math.abs(w - MITTE));
  if (abstaende.length === 0) return undefined;
  return abstaende.reduce((summe, a) => summe + a, 0) / abstaende.length;
}

/** undefined, wenn keine der drei Groessen erhoben ist — dann gibt es keine Balance. */
export function berechneBalance(werte: BipolareWerte): string | undefined {
  const abstand = balanceAbstand(werte);
  return abstand === undefined ? undefined : BALANCE_STUFEN.find((s) => abstand <= s.bis)!.wort;
}

const KOMPLEXITAET_STUFEN: readonly { bis: number; wort: string }[] = [
  { bis: 0, wort: 'keine Aromen' },
  { bis: 2, wort: 'einfach' },
  { bis: 5, wort: 'vielschichtig' },
  { bis: Infinity, wort: 'komplex' },
];

/** Komplexitaet aus der Zahl der gefundenen Aromen (konzept.md:777). */
export function berechneKomplexitaet(anzahlAromen: number): string {
  return KOMPLEXITAET_STUFEN.find((s) => anzahlAromen <= s.bis)!.wort;
}

/**
 * Gesamt kommt aus dem Shot-Urteil, es gibt keine zweite Note (K38) — diese
 * Funktion uebersetzt das gespeicherte Urteil in das Wort, das im Bild steht.
 *
 * Seit 2026-09-08 kennt die Bedienung nur noch drei Stufen. 'referenz' kann
 * nicht mehr neu entstehen, steht aber in aelteren Shots — und wird hier auf
 * 'sehr gut' abgebildet. Ein Wort anzuzeigen, das es im Umschalter nicht mehr
 * gibt, waere eine Stufe, die man sieht und nicht mehr treffen kann.
 *
 * Wird NICHT mehr im Verkostungsbogen selbst gezeigt (Rueckmeldung
 * 2026-08-26 — das Urteil ist keine Ausgabe des Bogens, sondern eine eigene
 * Entscheidung aus der Shot-Erfassung bzw. Historie). Bleibt exportiert,
 * weil Shotblatt.svelte dieselbe Umschrift fuer die dortige Urteil-Anzeige
 * braucht.
 */
export function berechneGesamt(urteil: Urteil): string {
  if (urteil === 'daneben') return 'Daneben';
  if (urteil === 'offen') return 'offen';
  // E4: 'okay' heisst in der Oberflaeche „Passt“; alte 'sehr gut'/'referenz'
  // sind „Passt“ mit Stern (daten/migration/v3.ts) — den Stern zeigt der Aufrufer.
  return 'Passt';
}

/** Alte Stufen, die heute „Passt“ mit Stern bedeuten (vor der Umstellung auf Stand 3). */
export function hatStern(shot: { readonly urteil: Urteil; readonly stern?: boolean }): boolean {
  return shot.stern === true || shot.urteil === 'sehr gut' || shot.urteil === 'referenz';
}

/** E3/E4 — die Stufe fuer den Urteil-Schalter: 'offen' hat dort keine Wahl, alles Gute ist „Passt“. */
export function urteilStufe(urteil: Urteil): 'daneben' | 'okay' | undefined {
  if (urteil === 'offen') return undefined;
  return urteil === 'daneben' ? 'daneben' : 'okay';
}

/**
 * Die kurze Zusammenfassung am Ende des Bogens (Rueckmeldung 2026-08-26,
 * ersetzt die vormaligen Balance/Komplexitaet/Gesamt-Einzelzeilen). Sprache
 * fuehrt, Werte begleiten (Haltung, konzept.md:1213) — ein Satz statt drei
 * Zahlen.
 */
export function zusammenfassung(werte: BipolareWerte, anzahlAromen: number, anzahlAuffaelligkeiten: number): string {
  const balance = berechneBalance(werte);
  const satzanfang = balance ? `${balance}, ${berechneKomplexitaet(anzahlAromen)}` : berechneKomplexitaet(anzahlAromen);
  const kern = satzanfang.charAt(0).toUpperCase() + satzanfang.slice(1);
  if (anzahlAuffaelligkeiten === 0) return `${kern}.`;
  const nebensatz = anzahlAuffaelligkeiten === 1 ? 'eine Auffälligkeit notiert' : `${anzahlAuffaelligkeiten} Auffälligkeiten notiert`;
  return `${kern} — ${nebensatz}.`;
}
