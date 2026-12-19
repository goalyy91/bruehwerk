/**
 * Die LLM-Naht — konzept.md:1078-1088, "Die LLM-Naht".
 *
 *   vorschlag(kontext)  ->  { text, begruendung, quelle: 'regel' | 'llm' }
 *
 * E4 (19.12.2026): die LLM-Seite ist gebaut. Die Naht ist geblieben, nur
 * breiter: der Dial-in-Vorschlag kommt als `DialinVorschlag`
 * (domain/ki/dialin.ts) mit genau diesem `quelle: 'regel' | 'llm'`, egal ob
 * die KI oder das Regelwerk ihn liefert — das Blatt kennt keine zwei Faelle.
 * `vorschlag()` hier bleibt die schlanke Regel-Seite ohne Messreihe und
 * ohne K68-Unterdrueckung; `bereiche/ki.svelte.ts::regelDialin` ist die
 * volle, die der Rueckfall nimmt. `alsNaht` bildet jeden Dial-in-Vorschlag
 * auf die alte Form ab.
 */

import { diagnostiziere, type Befund, type Diagnose } from './diagnose';
import type { DialinVorschlag } from './ki/dialin';

export interface VorschlagKontext {
  readonly befunde: readonly Befund[];
}

export interface VorschlagErgebnis {
  readonly text: string;
  readonly begruendung: string;
  readonly quelle: 'regel' | 'llm';
  /** Die volle Diagnose fuer Aufrufer, die den Wert tatsaechlich uebernehmen wollen. */
  readonly diagnose?: Diagnose;
}

export function vorschlag(kontext: VorschlagKontext): VorschlagErgebnis | undefined {
  const diagnose = diagnostiziere(kontext.befunde);
  if (!diagnose) return undefined;
  return {
    text: diagnose.empfehlungstext,
    begruendung: diagnose.diagnose,
    quelle: 'regel',
    diagnose,
  };
}

/** Ein Dial-in-Vorschlag (KI oder Regelwerk) in der Form der Naht. */
export function alsNaht(v: DialinVorschlag): VorschlagErgebnis {
  return {
    text: v.handgriff ?? v.begruendung ?? v.regelText ?? v.diagnose,
    begruendung: v.diagnose,
    quelle: v.quelle,
  };
}
