/**
 * Snackbar — Rückmeldung nach jeder speichernden oder löschenden Aktion,
 * optional mit „Rückgängig“ (Lastenheft E1, Abschnitt 4).
 *
 * Eine zentrale Funktion `melden()`, eine Ausgabestelle (Snackbar.svelte).
 * Bildschirme rufen nur `melden`, sie bauen keine eigene Meldung. Es steht
 * immer höchstens eine Meldung im Bild; eine neue ersetzt die alte.
 *
 * Dauer 4 s. Solange der Finger oder der Fokus auf der Meldung liegt, läuft
 * die Zeit nicht weiter (WCAG 2.2.1: wer „Rückgängig“ ansteuert, soll es
 * auch erreichen).
 *
 * Seit E3 im Rahmen eingebaut: Quittung nach jedem geloggten Shot
 * („Shot gespeichert · Rückgängig“, F-16) und Löschen mit Rückgängig (5 s,
 * Lastenheft E2+E3, `dauerMs`).
 */

export const SNACKBAR_DAUER_MS = 4000;

export interface Meldung {
  /** Fortlaufend; Svelte-Schlüssel, damit eine neue Meldung neu einblendet. */
  nummer: number;
  text: string;
  /** Beschriftung der Aktion, Standard „Rückgängig“. */
  aktionText?: string;
  rueckgaengig?: () => void;
  /**
   * E4 — eine zweite, freiwillige Aktion vor „Rückgängig“: „☆ Bester
   * bisher“ nach einem Shot mit „Passt“ (Lastenheft 5). Läuft genau einmal
   * und nimmt die Meldung weg.
   */
  zweite?: { text: string; aktion: () => void };
}

export const snackbar = $state<{ aktuell: Meldung | null }>({ aktuell: null });

let zaehler = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let restMs = SNACKBAR_DAUER_MS;
let gestartet = 0;

function zeitStarten(ms: number): void {
  clearTimeout(timer);
  restMs = ms;
  gestartet = Date.now();
  timer = setTimeout(verwerfen, ms);
}

/** Zeigt eine Meldung. Gibt ihre Nummer zurück. */
export function melden(meldung: {
  text: string;
  rueckgaengig?: () => void;
  aktionText?: string;
  zweite?: { text: string; aktion: () => void };
  dauerMs?: number;
}): number {
  zaehler += 1;
  const { dauerMs, ...rest } = meldung;
  snackbar.aktuell = { nummer: zaehler, ...rest };
  zeitStarten(dauerMs ?? SNACKBAR_DAUER_MS);
  return zaehler;
}

/** Nimmt die Meldung weg (Ablauf, Wischen, nach der Aktion). */
export function verwerfen(): void {
  clearTimeout(timer);
  timer = undefined;
  snackbar.aktuell = null;
}

/** Löst „Rückgängig“ aus und nimmt die Meldung weg — genau einmal. */
export function rueckgaengigAusloesen(): void {
  const aktion = snackbar.aktuell?.rueckgaengig;
  verwerfen();
  aktion?.();
}

/** Löst die zweite Aktion aus und nimmt die Meldung weg — genau einmal. */
export function zweiteAusloesen(): void {
  const aktion = snackbar.aktuell?.zweite?.aktion;
  verwerfen();
  aktion?.();
}

/** Finger oder Fokus auf der Meldung: Zeit anhalten. */
export function anhalten(): void {
  if (!timer) return;
  clearTimeout(timer);
  timer = undefined;
  restMs = Math.max(0, restMs - (Date.now() - gestartet));
}

/** Finger oder Fokus wieder weg: Restzeit weiterlaufen lassen (mindestens 1 s). */
export function fortsetzen(): void {
  if (timer || !snackbar.aktuell) return;
  zeitStarten(Math.max(1000, restMs));
}
