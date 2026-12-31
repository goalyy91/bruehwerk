/**
 * Der Gussplan — "Pour Over: der Gussplan" in docs/konzept.md.
 *
 * Drei Rechnungen, alle reines TypeScript (kein Import aus daten/schema,
 * siehe CLAUDE.md "Architektur: die Schichten" — die Typen hier bilden nur
 * nach, was diese Datei tatsaechlich braucht, wie domain/plan.ts es tut):
 *
 *  - Summen: Input, Gesamtwasser, Verhaeltnis — mitlaufend, fuer die Kopf-
 *    zeile "Gussplan · V60 02 · 18 g · 300 g · 1:16,7".
 *  - Lesart-Umrechnung kumulativ <-> inkrementell. Gespeichert wird nur
 *    eine Lesart (K73) — der Umschalter wechselt die Sprache derselben
 *    Daten, nicht ihren Umfang.
 *  - Die lesbare Zeile je Baustein ("auf 150 g · Spirale · 30 s") — geteilt
 *    zwischen dem Editor (GussplanEditor.svelte, dort bearbeitbar) und der
 *    reinen Ansicht beim Shot-Loggen (Gussplanansicht.svelte, nur lesend),
 *    damit beide Bildschirme dieselbe Formatierung tragen (ux-regeln.md
 *    Regel 6/12) statt sie zweimal nachzubauen.
 *
 * Nur Bausteine vom Typ 'guss' sind lesart-abhaengig ("gieße auf 150 g"
 * gegen "gib 50 g dazu"). Bloom, Bypass und die alte generische Form
 * ('frei') tragen immer eine absolute Zugabemenge, unabhaengig von der
 * Lesart — das Notion-Format war schon immer inkrementell pro Zeile.
 */

import { zahl } from './zahl';
import { alsMinutenSekunden } from './zeit';

export type Lesart = 'kumulativ' | 'inkrementell';

export type GussMuster = 'zentrum' | 'spirale' | 'aussen';
export type AgitationArt = 'schwenken' | 'rao-spin' | 'ruehren' | 'klopfen';
export type WartenModus = 'bis-durchgelaufen' | 'feste-dauer';

// Alle Anzeigefelder ausser der jeweils sinngebenden Menge sind hier
// optional, obwohl das Schema (daten/schema/kaffee.ts) sie teils verlangt —
// dieselbe bewusste Lockerung wie beim Rest der Datei: nur nachbilden, was
// diese Datei tatsaechlich braucht, nicht die Formvorschrift des Schemas
// verdoppeln. bausteinZeile() unten faengt jeden fehlenden Wert lesbar ab.
export type GussplanBaustein =
  | { readonly typ: 'vorbereiten'; readonly filterSpuelen?: boolean; readonly gefaessVorwaermen?: boolean; readonly notiz?: string }
  | { readonly typ: 'bloom'; readonly menge: number; readonly dauer?: number; readonly notiz?: string }
  | { readonly typ: 'guss'; readonly zielmenge: number; readonly dauer?: number; readonly muster?: GussMuster; readonly temperaturAbweichend?: number; readonly notiz?: string }
  | { readonly typ: 'agitation'; readonly art?: AgitationArt; readonly notiz?: string }
  | { readonly typ: 'warten'; readonly modus?: WartenModus; readonly dauer?: number; readonly notiz?: string }
  | { readonly typ: 'bypass'; readonly menge: number; readonly temperatur?: number; readonly notiz?: string }
  | { readonly typ: 'ventil'; readonly stellung: 'zu' | 'auf'; readonly notiz?: string }
  | { readonly typ: 'ziehen'; readonly dauer: number; readonly notiz?: string }
  | { readonly typ: 'frei'; readonly menge: number; readonly dauer?: number; readonly rolle?: string };

/** Regel 8/Sprache: lesbare Labels statt der rohen Typ-Werte im Zeilenkopf. */
export const BAUSTEIN_LABEL: Record<GussplanBaustein['typ'], string> = {
  vorbereiten: 'Vorbereiten',
  bloom: 'Bloom',
  guss: 'Guss',
  agitation: 'Agitation',
  warten: 'Warten',
  bypass: 'Bypass',
  ventil: 'Ventil',
  ziehen: 'Ziehen lassen',
  frei: 'Frei (Migration)',
};

/**
 * Die Kopfzeile eines Bausteins — "50 g · 30 s", "auf 150 g · Spirale". Bei
 * `warten` steht immer nur "bis" (+ Notiz, wenn vorhanden) — deine
 * Entscheidung 2026-09-08, zweite Runde: erst blieb der Modus-Text
 * ("bis durchgelaufen"/"45 s") als Rueckfall ohne Notiz, das war noch zu
 * viel Zustand in der Zeile. Der Umschalter bis-durchgelaufen/feste-Dauer
 * bleibt im Editor-Formular bestehen, steuert aber nicht mehr, was hier
 * steht. Die Notiz ist damit bei `warten` der Wert selbst — ein Aufrufer
 * zeigt sie deshalb nicht zusaetzlich als eigene Notizzeile an.
 */
export function bausteinZeile(b: GussplanBaustein, lesart: Lesart): string {
  switch (b.typ) {
    case 'vorbereiten':
      // Nur eine Notiz, nichts angehakt: dann ist die Notiz der Inhalt, kein „—“ darueber.
      return [b.filterSpuelen && 'Filter spülen', b.gefaessVorwaermen && 'Gefäß vorwärmen'].filter(Boolean).join(' · ') || (b.notiz ? '' : '—');
    case 'bloom':
      return `${zahl(b.menge)} g${b.dauer !== undefined ? ` · ${zahl(b.dauer)} s` : ''}`;
    case 'guss':
      return `${lesart === 'kumulativ' ? 'auf' : '+'} ${zahl(b.zielmenge)} g${b.dauer ? ` · ${zahl(b.dauer)} s` : ''}${b.muster ? ` · ${b.muster}` : ''}${b.temperaturAbweichend !== undefined ? ` · ${zahl(b.temperaturAbweichend)} °C` : ''}`;
    case 'agitation':
      return b.art ?? '—';
    case 'warten':
      // Rueckmeldung 2026-09-08: nie mehr der Modus-Text ("bis durchgelaufen"/
      // "45 s") als Rueckfall — die Zeile heisst immer "bis", die Notiz haengt
      // sich nur an, wenn sie da ist. Der Umschalter bis-durchgelaufen/
      // feste-Dauer bleibt im Editor-Formular bestehen, steuert aber nicht
      // mehr, was hier steht.
      return b.notiz ? `bis ${b.notiz}` : 'bis';
    case 'bypass':
      return `${zahl(b.menge)} g${b.temperatur ? ` · ${zahl(b.temperatur)} °C` : ''}`;
    case 'ventil':
      return b.stellung === 'zu' ? 'schließen' : 'öffnen';
    case 'ziehen':
      return b.dauer < 60 ? `${zahl(b.dauer)} s` : `${alsMinutenSekunden(b.dauer)} min`;
    case 'frei':
      return `${b.rolle ?? 'Baustein'}${b.menge ? ` · ${zahl(b.menge)} g` : ''}${b.dauer ? ` · ${zahl(b.dauer)} s` : ''}`;
  }
}

/** Gesamtwasser = die laufende Summe nach dem letzten Baustein. */
export function gesamtwasser(bausteine: readonly GussplanBaustein[], lesart: Lesart): number {
  let laufsumme = 0;
  for (const b of bausteine) {
    if (b.typ === 'bloom' || b.typ === 'bypass' || b.typ === 'frei') {
      laufsumme += b.menge;
    } else if (b.typ === 'guss') {
      laufsumme = lesart === 'kumulativ' ? b.zielmenge : laufsumme + b.zielmenge;
    }
  }
  return laufsumme;
}

/** "1:16,7" — eine Nachkommastelle, deutsches Komma. */
export function verhaeltnis(input: number, gesamtwasser: number): string {
  if (input <= 0) return '—';
  return `1:${zahl(gesamtwasser / input, { stellen: 1, fest: true })}`;
}

/**
 * Rechnet die Guss-Bausteine zwischen den Lesarten um. Bloom/Bypass/frei
 * bleiben unveraendert — sie tragen die laufende Summe nur mit, sie
 * werden von ihr nicht selbst umgerechnet.
 */
export function umrechnen<T extends GussplanBaustein>(bausteine: readonly T[], von: Lesart, nach: Lesart): T[] {
  if (von === nach) return [...bausteine];

  let laufsumme = 0;
  return bausteine.map((b) => {
    if (b.typ === 'bloom' || b.typ === 'bypass' || b.typ === 'frei') {
      laufsumme += b.menge;
      return b;
    }
    if (b.typ !== 'guss') return b;

    if (von === 'kumulativ') {
      // gespeichert als laufende Summe -> Zuwachs seit dem letzten Stand
      const zuwachs = b.zielmenge - laufsumme;
      laufsumme = b.zielmenge;
      return { ...b, zielmenge: zuwachs };
    }
    // gespeichert als Zuwachs -> neue laufende Summe
    laufsumme += b.zielmenge;
    return { ...b, zielmenge: laufsumme };
  });
}

/**
 * Umsortieren im Gussplan-Editor (E5, Lastenheft 4.3: „Nichts geht
 * verloren“). Verschiebt einen Baustein von `von` nach `nach`; jeder
 * Baustein bleibt mit allen Feldern erhalten, nur die Reihenfolge ändert
 * sich. Gespeichert wird in der Lesart des Plans — „auf 150 g“ bleibt
 * „auf 150 g“, auch wenn der Guss jetzt woanders steht.
 */
export function bausteinVerschieben<T>(bausteine: readonly T[], von: number, nach: number): T[] {
  if (von < 0 || von >= bausteine.length) return [...bausteine];
  const ziel = Math.max(0, Math.min(bausteine.length - 1, nach));
  const neu = [...bausteine];
  const [weg] = neu.splice(von, 1);
  neu.splice(ziel, 0, weg!);
  return neu;
}

/** Prüft, dass `neu` dieselben Bausteine enthält wie `alt` — nur umgestellt, keiner verloren oder doppelt. */
export function nurUmgestellt<T>(alt: readonly T[], neu: readonly T[]): boolean {
  if (alt.length !== neu.length) return false;
  const rest = [...alt];
  for (const b of neu) {
    const i = rest.indexOf(b);
    if (i < 0) return false;
    rest.splice(i, 1);
  }
  return true;
}

/** Löschen mit Rückgängig: entfernt den Baustein und liefert, was zum Wiedereinsetzen nötig ist. */
export function bausteinEntfernen<T>(bausteine: readonly T[], index: number): { bausteine: T[]; wieder: (aktuell: readonly T[]) => T[] } {
  const weg = bausteine[index];
  const neu = bausteine.filter((_, i) => i !== index);
  return {
    bausteine: neu,
    wieder: (aktuell) => (weg === undefined ? [...aktuell] : [...aktuell.slice(0, index), weg, ...aktuell.slice(index)]),
  };
}
