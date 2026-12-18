/**
 * Haptik — eine kurze Vibration (8 ms) bei Auswahl, Urteil, Umsortieren und
 * Stepper (Lastenheft E1, Abschnitt 3). Bausteine rufen `tippen()`, nie
 * `navigator.vibrate` direkt: so gibt es genau einen Schalter.
 *
 * Die Einstellung „Vibration beim Tippen“ ist eine Geräte-Einstellung
 * (Julian, 18.12.2026): sie liegt im localStorage, nicht in IndexedDB —
 * also nicht im Export und ohne Schemaänderung. Standard an.
 *
 * `navigator.vibrate` gibt es in Chrome auf Android, nicht in Safari. Fehlt
 * es, passiert nichts (Zwei Türen: keine Chrome-Abhängigkeit ohne Not).
 */

export const HAPTIK_SCHLUESSEL = 'bruehwerk.vibration';
export const HAPTIK_DAUER_MS = 8;

function gespeichert(): boolean {
  try {
    return globalThis.localStorage?.getItem(HAPTIK_SCHLUESSEL) !== 'aus';
  } catch {
    return true;
  }
}

export const haptik = $state({ an: gespeichert() });

export function haptikSetzen(an: boolean): void {
  haptik.an = an;
  try {
    globalThis.localStorage?.setItem(HAPTIK_SCHLUESSEL, an ? 'an' : 'aus');
  } catch {
    // Privater Modus o. ä.: gilt dann nur bis zum Neuladen.
  }
}

/** Kurzer Tipp-Impuls. Respektiert die Einstellung und fehlende Unterstützung. */
export function tippen(): void {
  if (!haptik.an) return;
  const nav = globalThis.navigator as (Navigator & { vibrate?: (m: number) => boolean }) | undefined;
  try {
    nav?.vibrate?.(HAPTIK_DAUER_MS);
  } catch {
    // Manche Browser werfen ohne vorherige Nutzergeste — dann eben still.
  }
}
