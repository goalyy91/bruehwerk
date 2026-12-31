/**
 * Klickmuehlen mit Stufen zwischen den Zahlen (Julian, 31.12.2026: „Meine
 * Muehle hat immer drei Schritte: 15.0, 15.1, 15.2, 16.0“).
 *
 * „15,2“ ist hier keine Dezimalzahl, sondern eine Stellung: Zahl 15, Stufe 2.
 * Die naechste ist 16,0. Gespeichert wird, was am Einstellring steht — so
 * bleiben alte ganze Werte gueltig (15 ist 15,0). Wer damit rechnet, muss
 * vorher auf die gleichmaessige Achse (`mahlLinear`: 15,1 → 15⅓) und danach
 * zurueck (`ausLinear`): sonst waere der Weg von 15,2 auf 16,0 achtmal so
 * weit wie der von 15,1 auf 15,2.
 *
 * Fuer jede andere Skala geben beide Funktionen den Wert unveraendert zurueck.
 */
import type { SkalaKern } from './rezept';

export type StufenSkala = Pick<SkalaKern, 'typ' | 'schritt' | 'stufen'>;

/** Stufen je Zahl; 1 = ganze Klicks oder eine Dezimalskala. */
export function stufenJeZahl(skala: Pick<SkalaKern, 'typ' | 'stufen'> | undefined): number {
  return skala?.typ === 'klicks' ? (skala.stufen ?? 1) : 1;
}

/** Zahl und Stufe zu einem Wert; eine Stufe, die es nicht gibt (15,7), wird die letzte. */
function zerlegt(mg: number, stufen: number): { zahl: number; stufe: number } {
  const zehntel = Math.round(mg * 10);
  const zahl = Math.floor(zehntel / 10);
  return { zahl, stufe: Math.min(stufen - 1, zehntel - zahl * 10) };
}

export function mahlLinear(mg: number, skala: StufenSkala | undefined): number {
  const stufen = stufenJeZahl(skala);
  if (stufen === 1) return mg;
  const { zahl, stufe } = zerlegt(mg, stufen);
  return zahl + stufe / stufen;
}

/** Zurueck auf die naechste Stellung, die es an der Muehle gibt. */
export function ausLinear(linear: number, skala: StufenSkala | undefined): number {
  const stufen = stufenJeZahl(skala);
  if (stufen === 1) return linear;
  const gesamt = Math.round(linear * stufen);
  const zahl = Math.floor(gesamt / stufen);
  return Number((zahl + (gesamt - zahl * stufen) / 10).toFixed(1));
}

/** Kleinster Schritt auf der gleichmaessigen Achse. */
export function linearerSchritt(skala: StufenSkala | undefined): number {
  const stufen = stufenJeZahl(skala);
  return stufen === 1 ? (skala?.schritt ?? 1) : 1 / stufen;
}

/** Eingetippte oder vorgeschlagene Werte auf eine Stellung bringen, die es gibt. Andere Skalen bleiben, wie sie sind. */
export function aufStufe(mg: number, skala: StufenSkala | undefined): number {
  return ausLinear(mahlLinear(mg, skala), skala);
}

/** Eine Stellung weiter: 15,2 → 16,0 und zurueck. */
export function naechsteStufe(mg: number, richtung: 1 | -1, skala: StufenSkala | undefined): number {
  return ausLinear(mahlLinear(mg, skala) + richtung * linearerSchritt(skala), skala);
}

/** „15,0 · 15,1 · 15,2 · 16,0“ — zeigt im Formular und der KI, was die Stufen bedeuten. */
export function stufenBeispiel(stufen: number): string {
  return [...Array.from({ length: stufen }, (_, i) => `15,${i}`), '16,0'].join(' · ');
}
