/**
 * Was die Shot-Erfassung als `ist` in den Shot schreibt — aus
 * ShotErfassung.svelte herausgezogen, damit es ohne Bildschirm testbar ist.
 */

export interface Eingestellt {
  readonly input: number;
  readonly mg: number;
  readonly rpm?: number;
  readonly kt?: number;
  /** Wassertemperatur, nur am Pour Over. */
  readonly temperatur?: number;
}

export interface Gemessen {
  readonly output?: number;
  readonly pre?: number;
  readonly zeit?: number;
}

export interface ZielGemessen {
  readonly output: number;
  readonly pre?: number;
  readonly zeit: number;
}

/**
 * Preinfusion: der eingegebene Wert, nicht das Ziel (Audit F-04 — vorher
 * stand hier `ziel.pre`, eine Eingabe von 9 s wurde als 6 s gespeichert).
 * Ausnahme: hat das Profil keine Preinfusion, zeigt das Feld 0 als
 * Platzhalter; eine unberuehrte 0 ist dann keine Messung und bleibt leer.
 */
function preinfusion(gemessen: number | undefined, ziel: number | undefined): number | undefined {
  if (gemessen === undefined) return ziel;
  if (ziel === undefined && gemessen === 0) return undefined;
  return gemessen;
}

export function istAusErfassung(eingestellt: Eingestellt, gemessen: Gemessen, ziel: ZielGemessen) {
  return {
    input: eingestellt.input,
    mg: eingestellt.mg,
    rpm: eingestellt.rpm,
    kt: eingestellt.kt,
    temperatur: eingestellt.temperatur,
    output: gemessen.output ?? ziel.output,
    pre: preinfusion(gemessen.pre, ziel.pre),
    zeit: gemessen.zeit ?? ziel.zeit,
  };
}
