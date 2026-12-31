/**
 * Zahlen und Einheiten, deutsch — die eine Stelle dafür (Lastenheft E1,
 * Abschnitt 3; Audit F-30: „2.6 statt 2,55“, „17.8 g“, „250g“ neben „250 g“).
 *
 * Wer eine Zahl anzeigt, nimmt `zahl()` oder `mitEinheit()`, nie
 * `toFixed()` oder eine Template-Interpolation. Wer eine Zahl einliest,
 * nimmt `liesZahl()` — sie versteht Komma und Punkt, weil die
 * Zifferntastatur je nach Gerät das eine oder das andere anbietet.
 */

/** Geschütztes Leerzeichen: „17,8 g“ bricht nie zwischen Zahl und Einheit. */
export const EINHEIT_ABSTAND = '\u00A0';

/** Einheiten, die ohne Abstand an der Zahl stehen. */
const OHNE_ABSTAND = new Set(['%', '×', '°']);

export interface ZahlOptionen {
  /** Höchstens so viele Nachkommastellen (Standard 2). */
  stellen?: number;
  /** Mindestens so viele Nachkommastellen; Standard 0, `fest` setzt sie gleich `stellen`. */
  mindestens?: number;
  /** Nachkommastellen immer zeigen: 2,50 statt 2,5. */
  fest?: boolean;
  /** Tausenderpunkt (Standard aus: 1250 g liest sich an der Waage so). */
  gruppieren?: boolean;
  /** Vorzeichen auch bei positiven Werten: „+2“. */
  vorzeichen?: boolean;
}

const formatierer = new Map<string, Intl.NumberFormat>();

function formatiererFuer(o: Required<Omit<ZahlOptionen, 'fest'>>): Intl.NumberFormat {
  const schluessel = `${o.stellen}|${o.mindestens}|${o.gruppieren}|${o.vorzeichen}`;
  let f = formatierer.get(schluessel);
  if (!f) {
    f = new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: o.stellen,
      minimumFractionDigits: o.mindestens,
      useGrouping: o.gruppieren,
      signDisplay: o.vorzeichen ? 'exceptZero' : 'auto',
    });
    formatierer.set(schluessel, f);
  }
  return f;
}

/** „2,55“. Nicht endliche Werte ergeben „–“, nie „NaN“. */
export function zahl(wert: number, optionen: ZahlOptionen = {}): string {
  if (!Number.isFinite(wert)) return '–';
  const stellen = optionen.stellen ?? 2;
  const mindestens = optionen.fest ? stellen : Math.min(optionen.mindestens ?? 0, stellen);
  const text = formatiererFuer({
    stellen,
    mindestens,
    gruppieren: optionen.gruppieren ?? false,
    vorzeichen: optionen.vorzeichen ?? false,
  }).format(wert);
  // Intl schreibt das Minus als Bindestrich-Minus; das typografische Minus
  // ist gleich breit wie die Ziffern (tabular-nums) und springt nicht.
  return text.replace('-', '−');
}

/** „17,8 g“, „93 °C“, „60 %“. */
export function mitEinheit(wert: number, einheit: string, optionen: ZahlOptionen = {}): string {
  const z = zahl(wert, optionen);
  if (!einheit) return z;
  return OHNE_ABSTAND.has(einheit) ? `${z}${einheit}` : `${z}${EINHEIT_ABSTAND}${einheit}`;
}

/**
 * Grenzen eines Steppers beim aktuellen Wert. Liegt der Wert selbst schon
 * ausserhalb, ist die Grenze falsch, nicht der Wert (die Skalen der Muehlen
 * sind nicht gemessen): sonst waere „+“ gesperrt, und „−“ spraenge von 24
 * auf das Maximum 10. Nach unten bleibt bei 0 Schluss.
 */
export function wirksameGrenzen(wert: number | null | undefined, min?: number, max?: number): { min?: number; max?: number } {
  if (wert === null || wert === undefined) return { min, max };
  return {
    min: min !== undefined && wert < min ? Math.min(0, wert) : min,
    max: max !== undefined && wert > max ? undefined : max,
  };
}

/**
 * Liest „2,55“, „2.55“, „ 17,8 “ und „−3“. Leer oder unlesbar → `null`,
 * nie 0: ein leeres Feld ist kein Messwert (K64).
 * Tausenderpunkte werden nicht erkannt — „1.250“ ist hier 1,25. In einem
 * Zahlfeld mit Zifferntastatur tippt niemand Tausenderpunkte, ein Punkt
 * ist dort immer das Komma der Tastatur.
 */
export function liesZahl(text: string): number | null {
  const sauber = text.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.');
  if (sauber === '' || sauber === '-' || sauber === '.') return null;
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(sauber)) return null;
  const wert = Number(sauber);
  return Number.isFinite(wert) ? wert : null;
}
