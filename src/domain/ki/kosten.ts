/**
 * KI-Kosten — Lastenheft E4, Abschnitt 2 und 3 („Nutzung messen“).
 *
 * Gespeichert werden je Anfrage nur Tokens (daten/schema/kinutzung.ts); Dollar
 * und Euro werden bei jeder Anzeige gerechnet, wie Balance und Gesamt in der
 * Verkostung (K54: gerechnet, nie gespeichert). Der Kurs ist fest und in den
 * Einstellungen aenderbar, kein Wechselkursdienst.
 */
import { PREISE, istModell, type KiFunktion, type Nutzung } from './modelle';

/** Dollar fuer eine Anfrage. Ein unbekanntes Modell wird zum Opus-Preis gerechnet — lieber zu hoch als zu niedrig. */
export function kostenDollar(n: Nutzung): number {
  const p = istModell(n.modell) ? PREISE[n.modell] : PREISE['claude-opus-5-5'];
  return (n.eingabe * p.eingabe + n.ausgabe * p.ausgabe + n.cacheSchreiben * p.cacheSchreiben + n.cacheLesen * p.cacheLesen) / 1_000_000;
}

export function inEuro(dollar: number, kursEuroJeDollar: number): number {
  return dollar * kursEuroJeDollar;
}

export interface NutzungsEintrag extends Nutzung {
  readonly ts: number;
  readonly funktion: KiFunktion;
}

/** Erster Augenblick des Kalendermonats von `jetzt`, in Ortszeit. */
export function monatsBeginn(jetzt: number): number {
  const d = new Date(jetzt);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

export interface Monatskosten {
  readonly dollar: number;
  readonly euro: number;
  readonly jeFunktion: Readonly<Record<KiFunktion, number>>;
  readonly anfragen: number;
}

export function monatskosten(eintraege: readonly NutzungsEintrag[], jetzt: number, kurs: number): Monatskosten {
  const ab = monatsBeginn(jetzt);
  const jeFunktion: Record<KiFunktion, number> = { dialin: 0, startwerte: 0, muster: 0, verkostung: 0 };
  let dollar = 0;
  let anfragen = 0;
  for (const e of eintraege) {
    if (e.ts < ab || e.ts > jetzt) continue;
    const d = kostenDollar(e);
    dollar += d;
    jeFunktion[e.funktion] += inEuro(d, kurs);
    anfragen += 1;
  }
  return { dollar, euro: inEuro(dollar, kurs), jeFunktion, anfragen };
}

/** Lastenheft 2: bei Erreichen des App-Limits Regelwerk bis Monatsende. */
export function limitErreicht(kosten: Pick<Monatskosten, 'euro'>, limitEuro: number): boolean {
  return kosten.euro >= limitEuro;
}
