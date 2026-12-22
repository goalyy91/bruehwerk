/**
 * Drift — die siebte Regelzeile aus "Die Regeln dahinter" (konzept.md:514).
 *
 * Feuert, OHNE dass etwas gemeldet wird, allein aus der Laufzeit des
 * Rezepts. Ausdruecklich eine Alltagskorrektur, kein Dial-in-Vorschlag: der
 * Hinweis aendert keine Rezeptur von selbst, er sagt nur, dass ein Schritt
 * feiner naheliegt. Der Hinweis zum Packungswechsel steht seit E7 in
 * domain/packung.ts.
 */

import { pruefeSpielraum, type Spielraum } from './spielraum';

export interface DriftShot {
  readonly zeit: number;
  readonly urteil: string;
  /** E4: „Bester bisher“ — vorher Urteil 'sehr gut'. */
  readonly stern?: boolean;
}

/**
 * Siebte Regelzeile, konzept.md:514: "läuft schneller als die eigene
 * Historie, Urteil ok" -> "Drift oder neue Packung" -> "einen Schritt feiner
 * — als Alltagskorrektur, nicht als Dial-in".
 *
 * Seit Audit 18.12.2026 (F-08) erst, wenn die **letzten zwei Shots in Folge**
 * schneller liefen als Ziel minus Spielraum, und beide "okay" waren. Vorher
 * reichte ein einzelner Shot, der schneller war als jeder bisherige — auch
 * nach "sehr gut", samt Pflicht-Tap. Das war genau das Alarmsignal ohne
 * Inhalt, das K6 vermeiden will: ein Shot ist Streuung, zwei sind eine
 * Richtung. Nach "sehr gut" nie — ein schneller Shot, der sehr gut
 * schmeckt, ist kein Grund, etwas zu aendern. Bei "daneben" uebernimmt die
 * Diagnose. Der Spielraum kommt aus domain/spielraum.ts (eine Quelle, F-46).
 *
 * `shots` chronologisch, aelteste zuerst, inklusive des juengsten.
 */
export function driftHinweis(
  shots: readonly DriftShot[],
  zielZeit: number,
  groesse: 'zeit' | 'durchlaufzeit',
  spielraum: Spielraum,
): string | undefined {
  const letzteZwei = shots.slice(-2);
  if (letzteZwei.length < 2) return undefined;
  const alleSchnell = letzteZwei.every((s) => {
    // E4: „Passt“ ist 'okay'; der Stern steht fuer das fruehere „sehr gut“.
    if (s.urteil !== 'okay' || s.stern) return false;
    const befund = pruefeSpielraum(groesse, zielZeit, s.zeit, spielraum);
    return !befund.innerhalb && befund.richtung === 'unter';
  });
  if (!alleSchnell) return undefined;
  return 'Drift oder neue Packung — die letzten zwei Shots liefen schneller als geplant. Einen Schritt feiner, als Alltagskorrektur.';
}
