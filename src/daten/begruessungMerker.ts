/**
 * Was die Begrüßung zuletzt gesagt hat (domain/begruessung.ts::Gemerkt).
 * Liegt im localStorage statt in IndexedDB: es ist eine Laune dieses
 * Geräts, kein Datensatz — im Export hätte es nichts verloren.
 */
import type { Gemerkt } from '../domain/begruessung';

const SCHLUESSEL = 'bruehwerk.begruessung';

const texte = (wert: unknown): string[] => (Array.isArray(wert) ? wert.filter((w): w is string => typeof w === 'string') : []);

export function begruessungGemerkt(): Gemerkt {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '{}') as Record<string, unknown> | null;
    return { saetze: texte(roh?.['saetze']), packungen: texte(roh?.['packungen']) };
  } catch {
    return { saetze: [], packungen: [] };
  }
}

export function begruessungMerken(gemerkt: Gemerkt): void {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(gemerkt));
  } catch {
    // Ohne Speicher wiederholt sich höchstens ein Satz.
  }
}
