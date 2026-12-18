/**
 * Abweichung als Satz — die eine Formulierung für Messzeile und
 * IstGegenZiel (Lastenheft E1, Abschnitt 4 „Messzeile“).
 *
 * Ob etwas eine Abweichung ist, entscheidet allein `pruefeSpielraum` aus der
 * Domäne (K6, Audit F-17/F-46: vorher rechnete die Ist-Zeile selbst und
 * kannte das Epsilon nicht). Hier entsteht nur der Satz dazu: „2 g mehr als
 * Ziel“, „3 s kürzer als Ziel“, „im Rahmen“, „genau im Ziel“ — nach der
 * Größe formuliert (mehr/weniger für Gramm, länger/kürzer für Zeiten), nie
 * als nackte Zahl mit Vorzeichen.
 *
 * Reines TypeScript ohne Svelte, damit es ohne Bildschirm testbar bleibt.
 */
import { pruefeSpielraum, SPIELRAUM_VORGABE, type GemesseneGroesse } from '../domain/spielraum';
import { mitEinheit } from '../domain/zahl';

export type AbweichungsTon = 'gut' | 'achtung';

export interface Abweichung {
  /** gut = „im Rahmen“/„genau im Ziel“, achtung = außerhalb des Spielraums. */
  ton: AbweichungsTon;
  satz: string;
  innerhalb: boolean;
}

const WORT: Record<GemesseneGroesse, { mehr: string; weniger: string }> = {
  output: { mehr: 'mehr', weniger: 'weniger' },
  zeit: { mehr: 'länger', weniger: 'kürzer' },
  durchlaufzeit: { mehr: 'länger', weniger: 'kürzer' },
};

export interface AbweichungOptionen {
  /** Spielraum dieser Größe; ohne Angabe die Vorgabe aus dem Konzept. */
  spielraum?: number;
  /** Einheit im Satz, z. B. „g“ oder „s“. */
  einheit: string;
  /** Nachkommastellen der genannten Differenz (Standard 1). */
  stellen?: number;
}

export function beschreibeAbweichung(
  groesse: GemesseneGroesse,
  ziel: number,
  ist: number,
  { spielraum, einheit, stellen = 1 }: AbweichungOptionen,
): Abweichung {
  const befund = pruefeSpielraum(groesse, ziel, ist, {
    ...SPIELRAUM_VORGABE,
    ...(spielraum === undefined ? {} : { [groesse]: spielraum }),
  });
  const delta = ist - ziel;
  // „genau“ heißt: in der angezeigten Genauigkeit nicht unterscheidbar.
  // 36,0 g gegen 36,04 g zeigt dieselbe Zahl — dann wäre „0 g mehr“ Unsinn.
  const genau = Math.abs(delta) < 0.5 * 10 ** -stellen;
  if (befund.innerhalb) {
    return { ton: 'gut', satz: genau ? 'genau im Ziel' : 'im Rahmen', innerhalb: true };
  }
  const wort = delta > 0 ? WORT[groesse].mehr : WORT[groesse].weniger;
  return {
    ton: 'achtung',
    satz: `${mitEinheit(Math.abs(delta), einheit, { stellen })} ${wort} als Ziel`,
    innerhalb: false,
  };
}
