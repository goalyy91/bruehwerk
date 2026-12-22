/**
 * Startbildschirm (E5, Lastenheft E5+E6, 4.1): zwei Varianten, umschaltbar.
 * Reine Rechnung, damit die Umschaltung ohne Bildschirm testbar ist.
 */

export type Startbildschirm = 'naechster' | 'bar';

/** Ungesetzt heißt Standard: „Mein nächster Kaffee“. */
export function startbildschirmVon(einstellungen: { readonly startbildschirm?: Startbildschirm } | undefined): Startbildschirm {
  return einstellungen?.startbildschirm ?? 'naechster';
}

export const STARTBILDSCHIRM_NAMEN: Record<Startbildschirm, string> = {
  naechster: 'Mein nächster Kaffee',
  bar: 'Bar',
};

export interface NaechsterKandidat {
  readonly getraenkId: string;
  /** Die zuletzt für dieses Getränk genutzte, noch brauchbare Bohne — sonst offen. */
  readonly kaffeeId?: string;
}

/**
 * „Mein nächster Kaffee“ (E5, Lastenheft 4.1): erfindet nichts Neues. Die
 * Reihenfolge kommt aus dem Decay-Ranking (rangiereGetraenke, K12/K25), die
 * Bohne aus dem gemeinsamen Vorschlag (getrunken.ts::zuletztGenutzteBohne,
 * E7) — derselbe wie im Schnellweg und in der Bestellung.
 */
export function naechsteKandidaten(
  rangiert: readonly { readonly id: string }[],
  bohneFuer: (getraenkId: string) => string | undefined,
  anzahl = 4,
): NaechsterKandidat[] {
  return rangiert.slice(0, anzahl).map((g) => ({ getraenkId: g.id, kaffeeId: bohneFuer(g.id) }));
}
