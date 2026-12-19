/**
 * KI — Modelle, Preise, Funktionen (Lastenheft E4, Abschnitt 2).
 *
 * Eine Stelle fuer Modell-IDs und Preise, damit eine Preisaenderung genau
 * hier gepflegt wird. Diese Datei wird auch von der Vercel-Funktion
 * (api/ki.ts) gelesen — deshalb importiert sie nichts ausser Typen und
 * schreibt relative Importe mit `.js` (Node-ESM auf Vercel braucht die
 * Endung, Vite loest sie auf die .ts-Datei auf).
 */

export const KI_FUNKTIONEN = ['dialin', 'startwerte', 'muster', 'verkostung'] as const;
export type KiFunktion = (typeof KI_FUNKTIONEN)[number];

export const MODELLE = {
  opus: 'claude-opus-5-5',
  sonnet: 'claude-sonnet-5-5',
  haiku: 'claude-haiku-5-5',
} as const;
export type ModellId = (typeof MODELLE)[keyof typeof MODELLE];
export const MODELL_IDS: readonly ModellId[] = [MODELLE.haiku, MODELLE.sonnet, MODELLE.opus];

/** Lastenheft 2: Opus fuer den Dial-in (Blindtest 19.12.2026), Sonnet fuer Startwerte und Muster, Haiku fuer die Verkostung. */
export const STANDARD_MODELL: Readonly<Record<KiFunktion, ModellId>> = {
  dialin: MODELLE.opus,
  startwerte: MODELLE.sonnet,
  muster: MODELLE.sonnet,
  verkostung: MODELLE.haiku,
};

export const MODELL_INFO: Readonly<Record<ModellId, { name: string; einordnung: string }>> = {
  [MODELLE.haiku]: { name: 'Haiku', einordnung: 'schnell und sehr günstig, für kurze Sätze' },
  [MODELLE.sonnet]: { name: 'Sonnet', einordnung: 'ausgewogen, für Startwerte und Muster' },
  [MODELLE.opus]: { name: 'Opus', einordnung: 'am genauesten, für den Dial-in' },
};

export function istModell(wert: unknown): wert is ModellId {
  return typeof wert === 'string' && (MODELL_IDS as readonly string[]).includes(wert);
}

/**
 * Preise in Dollar je Million Tokens (Stand 19.12.2026,
 * platform.claude.com/docs/en/about-claude/pricing). Cache schreiben kostet
 * das 1,25-Fache der Eingabe (5 Minuten Haltezeit), Cache lesen ist eigens
 * ausgewiesen.
 */
export const PREISE: Readonly<Record<ModellId, { eingabe: number; ausgabe: number; cacheSchreiben: number; cacheLesen: number }>> = {
  [MODELLE.opus]: { eingabe: 4, ausgabe: 20, cacheSchreiben: 5, cacheLesen: 0.2 },
  [MODELLE.sonnet]: { eingabe: 2, ausgabe: 10, cacheSchreiben: 2.5, cacheLesen: 0.1 },
  [MODELLE.haiku]: { eingabe: 0.1, ausgabe: 0.5, cacheSchreiben: 0.125, cacheLesen: 0.01 },
};

/** Was eine Antwort an Tokens gekostet hat — so, wie die API es in `usage` meldet. */
export interface Nutzung {
  readonly modell: string;
  readonly eingabe: number;
  readonly ausgabe: number;
  readonly cacheSchreiben: number;
  readonly cacheLesen: number;
}
