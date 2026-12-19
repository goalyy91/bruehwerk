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
  /** Die zuletzt für dieses Getränk genommene, noch aktive Bohne — sonst offen. */
  readonly kaffeeId?: string;
  /** Wie oft dieses Getränk unter den letzten Positionen war (Fenster wie K25). */
  readonly anzahl: number;
  readonly fenster: number;
}

/** Dasselbe Fenster wie die Vorbelegung (domain/ranking.ts, K25). */
export const NAECHSTER_FENSTER = 20;

/**
 * „Mein nächster Kaffee“ (E5, Lastenheft 4.1): erfindet nichts Neues. Die
 * Reihenfolge kommt aus dem Decay-Ranking (rangiereGetraenke, K12/K25),
 * die Bohne ist die zuletzt für dieses Getränk genommene — genau wie der
 * Schnellweg der Bar sie schon heute nimmt. Neu ist nur, dass der erste
 * Kandidat groß steht und die nächsten als „Oder lieber …“ darunter.
 *
 * `positionen` sind die eigenen, gezählten Positionen (beliebige
 * Reihenfolge). Eine Bohne, die nicht mehr aktiv ist, wird nicht
 * vorgeschlagen — dann fragt der Schnellweg wie bisher nach.
 */
export function naechsteKandidaten(
  rangiert: readonly { readonly id: string }[],
  positionen: readonly { readonly getraenkId: string; readonly kaffeeId: string; readonly ts: number }[],
  aktiveKaffeeIds: ReadonlySet<string>,
  anzahl = 4,
): NaechsterKandidat[] {
  const chronologisch = [...positionen].sort((a, b) => b.ts - a.ts);
  const fenster = chronologisch.slice(0, NAECHSTER_FENSTER);
  return rangiert.slice(0, anzahl).map((g) => {
    const juengste = chronologisch.find((p) => p.getraenkId === g.id && aktiveKaffeeIds.has(p.kaffeeId));
    return {
      getraenkId: g.id,
      kaffeeId: juengste?.kaffeeId,
      anzahl: fenster.filter((p) => p.getraenkId === g.id).length,
      fenster: fenster.length,
    };
  });
}
