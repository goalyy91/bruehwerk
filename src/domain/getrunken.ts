/**
 * Was getrunken wurde — E7, Punkt 1 und 2.
 *
 * Bis E7 lernten Ranking, 20er-Fenster und Bohnenvorschlag nur aus
 * Positionen einer Bestellung. Wer allein für sich einen Shot loggt (der
 * Regelfall), kam darin nicht vor. Hier entsteht die eine Liste, aus der
 * alle drei lesen:
 *
 *   - Positionen abgeschlossener Bestellungen (Audit F-45,
 *     ranking.ts::gezaehltePositionen),
 *   - Shots mit `getraenkId`, die zu keiner Bestellung gehören. Ein Shot mit
 *     `durchgangId` steckt schon als Position drin und zählte sonst doppelt.
 *     Allein geloggt heißt: für mich.
 */
import { gezaehltePositionen, vorbelegung, vorbelegteAntwort, type Vorbelegung } from './ranking';

export type Koffein = 'normal' | 'entkoffeiniert';

export interface Getrunken {
  /** Fehlt bei Positionen ohne Personenzuordnung (alter Mengen-Modus). */
  readonly personId?: string;
  readonly getraenkId: string;
  readonly kaffeeId: string;
  readonly koffein: Koffein;
  readonly ts: number;
}

interface PositionKern extends Getrunken {
  readonly id: string;
}

interface ShotKern {
  readonly ts: number;
  readonly kaffeeId: string;
  readonly getraenkId?: string;
  readonly durchgangId?: string;
}

export function getrunkenes(e: {
  readonly positionen: readonly PositionKern[];
  readonly bestellungen: Parameters<typeof gezaehltePositionen>[1];
  readonly shots: readonly ShotKern[];
  readonly ichId?: string;
  readonly entkoffeinierteIds: ReadonlySet<string>;
}): Getrunken[] {
  const ausShots = e.shots.flatMap((s): Getrunken[] =>
    s.getraenkId && !s.durchgangId
      ? [
          {
            personId: e.ichId,
            getraenkId: s.getraenkId,
            kaffeeId: s.kaffeeId,
            koffein: e.entkoffeinierteIds.has(s.kaffeeId) ? 'entkoffeiniert' : 'normal',
            ts: s.ts,
          },
        ]
      : [],
  );
  return [...gezaehltePositionen(e.positionen, e.bestellungen), ...ausShots].sort((a, b) => a.ts - b.ts);
}

/**
 * Der Bohnenvorschlag, überall derselbe (Start, Schnellweg, Bestellung): die
 * zuletzt für dieses Getränk genutzte Bohne, erst von der Person selbst,
 * dann überhaupt. `brauchbar` sind die Bohnen, die jetzt in Frage kommen —
 * aktiv und mit einer Packung, die nicht leer ist.
 */
export function zuletztGenutzteBohne(
  getrunken: readonly Getrunken[],
  getraenkId: string,
  brauchbar: ReadonlySet<string>,
  personId?: string,
): string | undefined {
  let eigene: Getrunken | undefined;
  let irgendeine: Getrunken | undefined;
  for (const g of getrunken) {
    if (g.getraenkId !== getraenkId || !brauchbar.has(g.kaffeeId)) continue;
    if (!irgendeine || g.ts >= irgendeine.ts) irgendeine = g;
    if (personId !== undefined && g.personId === personId && (!eigene || g.ts >= eigene.ts)) eigene = g;
  }
  return (eigene ?? irgendeine)?.kaffeeId;
}

/**
 * Koffein-Vorbelegung (K25) — aus den letzten 20 Malen, die die Person genau
 * dieses Getränk trank (Julian, 28.12.2026: „die meistgetrunkene Variante
 * innerhalb dieses Getränks“). Trank sie es noch nie, zählen ihre Getränke
 * derselben Zubereitung. Andere Zubereitungen nie: wer Espresso-Getränke
 * entkoffeiniert und Pour Over mit Koffein trinkt, hat zwei Gewohnheiten.
 *
 * `getraenke` sind alle, auch inaktive — sonst fiele deren Historie weg.
 */
export function koffeinVorbelegung(
  getrunken: readonly Getrunken[],
  getraenke: readonly { readonly id: string; readonly zubereitung: string }[],
  getraenkId: string,
  personId: string,
): Vorbelegung {
  const zubereitung = getraenke.find((g) => g.id === getraenkId)?.zubereitung;
  const gleiche = new Set(getraenke.filter((g) => g.zubereitung === zubereitung).map((g) => g.id));
  const eigene = getrunken.filter((g) => g.personId === personId && gleiche.has(g.getraenkId)).sort((a, b) => a.ts - b.ts);
  const genauDieses = eigene.filter((g) => g.getraenkId === getraenkId);
  return vorbelegung((genauDieses.length > 0 ? genauDieses : eigene).map((g) => g.koffein === 'entkoffeiniert'));
}

/**
 * Welches Getränk zu einem Shot gehört, der über den Kaffee statt über ein
 * Getränk geloggt wird:
 *
 *   - passt genau eines zur Zubereitung, ist es das — ohne Frage,
 *   - sonst stehen die passenden zur Wahl; vorbelegt ist eines nur, wenn es
 *     mindestens 60 % der letzten 20 passenden Getränke ausmacht (K25).
 */
export function getraenkZumShot(
  passende: readonly { readonly id: string }[],
  eigene: readonly { readonly getraenkId: string; readonly ts: number }[],
): { readonly fest?: string; readonly vorschlag?: string } {
  if (passende.length === 1) return { fest: passende[0]!.id };
  const ids = new Set(passende.map((g) => g.id));
  const chronologisch = eigene.filter((g) => ids.has(g.getraenkId)).sort((a, b) => a.ts - b.ts);
  if (chronologisch.length === 0) return {};
  const treffer = passende.find((p) => vorbelegteAntwort(vorbelegung(chronologisch.map((g) => g.getraenkId === p.id))) === true);
  return { vorschlag: treffer?.id };
}
