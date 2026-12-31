/**
 * Die Totzonen-Karte — K40, konzept.md:518-526.
 *
 * "Bereiche, die mehrfach schlecht abschnitten, werden markiert — und nicht
 * mehr vorgeschlagen." Gezeichnet wird das nicht als eigene Karte, sondern
 * als schraffierter Streifen in der Verlaufskurve (Muster 14) — diese Datei
 * liefert nur die Bereiche und den Satz, der darunter steht.
 */

export interface Totzone {
  readonly von: number;
  readonly bis: number;
  /** Shots daneben im Band. */
  readonly anzahl: number;
  /** Alle Shots im Band, gleich welches Urteil (Audit F-07a). */
  readonly gesamt: number;
  readonly satz: string;
}

export interface MgPunkt {
  readonly mg: number;
  readonly daneben: boolean;
}

/** "Dreimal getestet" — konzept.md:522, Espresso-Entcoffeiniert-Beispiel. */
const SCHWELLE = 3;

/**
 * Anteil daneben, ab dem ein Band tot ist — Audit 18.12.2026, F-07a. Vorher
 * zaehlten nur die daneben-Shots: in 2,5–2,6 lagen ueber 40 gute und 3
 * daneben, und genau dort stand "3× getestet, alle daneben" — der eigene
 * Sweet Spot als toter Bereich. Mit wachsender Historie wird das
 * zwangslaeufig falsch, und die Karte ist fuer genau diese Historie gebaut.
 */
const ANTEIL_DANEBEN = 0.8;

/**
 * Gruppiert die *daneben*-Mahlgrade zu Baendern: zwei Werte gehoeren
 * zusammen, wenn ihr Abstand nicht groesser als `toleranz` ist (typischerweise
 * ein paar Muehle-Schritte). Ein Band zaehlt erst ab SCHWELLE Treffern als
 * Totzone — ein einzelner daneben-Shot ist noch kein toter Bereich.
 */
export function findeTotzonen(punkte: readonly MgPunkt[], toleranz: number, format: (wert: number) => string = formatiere): readonly Totzone[] {
  const werte = punkte
    .filter((p) => p.daneben)
    .map((p) => p.mg)
    .sort((a, b) => a - b);

  // Epsilon gegen Fliesskomma-Ungenauigkeit (3.9 - 3.8 wird in JS zu
  // 0.10000000000000009, ein blankes <= toleranz wuerde bei einer Toleranz
  // von genau 0.1 zufaellig durchfallen).
  const EPSILON = 1e-9;
  const cluster: number[][] = [];
  for (const mg of werte) {
    const letztesCluster = cluster[cluster.length - 1];
    const letzterWert = letztesCluster?.[letztesCluster.length - 1];
    if (letztesCluster && letzterWert !== undefined && mg - letzterWert <= toleranz + EPSILON) {
      letztesCluster.push(mg);
    } else {
      cluster.push([mg]);
    }
  }

  // Das Band kommt aus den daneben-Shots; gezaehlt werden darin alle Shots,
  // gleich welches Urteil. Tot ist es erst ab SCHWELLE Shots und
  // ANTEIL_DANEBEN — und der Satz nennt das Verhaeltnis statt "alle".
  return cluster.flatMap((c) => {
    const von = c[0]!;
    const bis = c[c.length - 1]!;
    const gesamt = punkte.filter((p) => p.mg >= von - EPSILON && p.mg <= bis + EPSILON).length;
    if (gesamt < SCHWELLE || c.length < ANTEIL_DANEBEN * gesamt - EPSILON) return [];
    const bereich = von === bis ? format(von) : `${format(von)}–${format(bis)}`;
    return [{ von, bis, anzahl: c.length, gesamt, satz: `${bereich}: ${c.length} von ${gesamt} daneben` }];
  });
}

/** Deutsches Komma, hoechstens zwei Stellen, ohne Nullen am Ende. */
function formatiere(wert: number): string {
  return Number.isInteger(wert) ? String(wert) : wert.toFixed(2).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
}

/** true, wenn ein Mahlgrad in eine der gefundenen Totzonen faellt — fuer "nicht mehr vorschlagen". */
export function inTotzone(mg: number, totzonen: readonly Totzone[]): boolean {
  const EPSILON = 1e-9;
  return totzonen.some((z) => mg >= z.von - EPSILON && mg <= z.bis + EPSILON);
}
