/**
 * Neue Packung — E7, Punkt 6. Ersetzt den alten chargenHinweis, der nur auf
 * schnellere Shots reagierte und immer „feiner“ riet.
 *
 * Der Auslöser gilt überall gleich (Startkachel, Erfassung, Begrüßung): das
 * Rezept hat noch keinen Shot auf der aktuellen Packung, und deren
 * Röstdatum weicht von dem der zuvor genutzten ab. Ein eingefrorener Teil
 * derselben Röstung ist keine neue Packung in diesem Sinn — er schmeckt und
 * mahlt wie der Teil davor.
 *
 * Das Rezept ändert sich hier nie. Stufe 1 sagt einen Satz, Stufe 2
 * entscheidet nur, ob nach „Daneben“ der Dial-in-Vorschlag von selbst kommt.
 */

export interface PackungsShot {
  readonly ts: number;
  readonly chargeId: string;
  readonly urteil: string;
  readonly mg: number;
  readonly rpm?: number;
  readonly muehleId?: string;
}

export interface Packung {
  readonly id: string;
  readonly roestdatum: number;
}

/** Zwei Packungen vom selben Rösttag sind dieselbe Röstung. */
export function gleicheRoestung(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function passte(urteil: string): boolean {
  return urteil === 'okay' || urteil === 'sehr gut' || urteil === 'referenz';
}

const chronologisch = <S extends { readonly ts: number }>(shots: readonly S[]) => [...shots].sort((a, b) => a.ts - b.ts);

/**
 * Der Auslöser. `shots` sind alle Shots eines Rezepts. Ohne einen früheren
 * Shot gibt es keine „zuvor genutzte“ Packung, also auch keine neue.
 */
export function istNeuePackung(shots: readonly PackungsShot[], aktuelle: Packung | undefined, packungen: readonly Packung[]): boolean {
  if (!aktuelle || shots.some((s) => s.chargeId === aktuelle.id)) return false;
  const letzter = chronologisch(shots).at(-1);
  const zuvor = letzter && packungen.find((p) => p.id === letzter.chargeId);
  return !!zuvor && !gleicheRoestung(zuvor.roestdatum, aktuelle.roestdatum);
}

/** Der letzte „Passt“-Shot je Röstung, in der Reihenfolge der letzten Nutzung (älteste zuerst). */
function letztePassende(shots: readonly PackungsShot[], packungen: readonly Packung[]): { letzterPassender?: PackungsShot }[] {
  const reihe: { roestdatum: number; letzterPassender?: PackungsShot }[] = [];
  for (const s of chronologisch(shots)) {
    const p = packungen.find((x) => x.id === s.chargeId);
    if (!p) continue;
    const i = reihe.findIndex((r) => gleicheRoestung(r.roestdatum, p.roestdatum));
    const eintrag = i >= 0 ? reihe.splice(i, 1)[0]! : { roestdatum: p.roestdatum };
    if (passte(s.urteil)) eintrag.letzterPassender = s;
    reihe.push(eintrag);
  }
  return reihe;
}

export interface MahlgradSchritt {
  readonly von: number;
  readonly nach: number;
  readonly richtung: 'gröber' | 'feiner';
}

/**
 * Was der letzte Packungswechsel am Mahlgrad verlangt hat: der letzte
 * passende Mahlgrad der vorletzten gegen den der letzten Packung. Nur bei
 * derselben Mühle und Drehzahl, die das Rezept auch jetzt hat — sonst sind
 * es zwei verschiedene Skalen.
 */
export function letzterWechsel(
  shots: readonly PackungsShot[],
  packungen: readonly Packung[],
  rezept: { readonly muehleId?: string; readonly rpm?: number; readonly richtung?: 'hoeher-groeber' | 'hoeher-feiner' },
): MahlgradSchritt | undefined {
  const [davor, zuletzt] = letztePassende(shots, packungen).slice(-2);
  const von = davor?.letzterPassender;
  const nach = zuletzt?.letzterPassender;
  if (!von || !nach || von.mg === nach.mg) return undefined;
  if ([von, nach].some((s) => s.muehleId !== rezept.muehleId || s.rpm !== rezept.rpm)) return undefined;
  const hoeher = nach.mg > von.mg;
  const groeber = rezept.richtung === 'hoeher-feiner' ? !hoeher : hoeher;
  return { von: von.mg, nach: nach.mg, richtung: groeber ? 'gröber' : 'feiner' };
}

/** Stufe 1: der Satz in Startkachel und Erfassung. */
export function neuePackungSatz(schritt: MahlgradSchritt | undefined, mahlgrad: (mg: number) => string): string {
  return schritt
    ? `Neue Packung. Letztes Mal musstest du ${schritt.richtung}: ${mahlgrad(schritt.von)} → ${mahlgrad(schritt.nach)}.`
    : 'Neue Packung. Achte beim ersten Shot auf die Zeit.';
}

/**
 * Stufe 2: steht dieser Shot am Anfang einer neuen Packung, auf der noch
 * nichts gepasst hat? Dann kommt der Vorschlag nach „Daneben“ von selbst.
 * Gilt bis zum ersten „Passt“ auf dieser Packung.
 */
export function sucheAufNeuerPackung(
  shots: readonly PackungsShot[],
  shot: Pick<PackungsShot, 'ts' | 'chargeId'>,
  packungen: readonly Packung[],
): boolean {
  const packung = packungen.find((p) => p.id === shot.chargeId);
  const bisher = chronologisch(shots).filter((s) => s.ts <= shot.ts);
  const erster = bisher.findIndex((s) => s.chargeId === shot.chargeId);
  if (erster < 0 || !istNeuePackung(bisher.slice(0, erster), packung, packungen)) return false;
  return !bisher.some((s) => s.chargeId === shot.chargeId && passte(s.urteil));
}
