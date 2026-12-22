/**
 * Umstellung des Bestands auf Stand 4 — E7, Punkt 1: Shots kennen ihr
 * Getränk (`shot.getraenkId`).
 *
 * Nachgetragen wird nur, was feststeht: ein Shot am Pour-Over-Gerät war ein
 * Pour Over. Aus einem Espresso kann ein Cappuccino oder ein Long Black
 * geworden sein — dort (und bei Moka und Cold Brew) bleibt das Feld leer,
 * statt eine Historie zu erfinden, die es nicht gab. Gibt es mehrere
 * Pour-Over-Getränke, gilt das mitgelieferte; fehlt es, bleibt es ebenfalls
 * leer.
 *
 * Shots aus einer Bestellung bleiben unberührt: ihr Getränk steht an der
 * Position.
 *
 * Arbeitet wie v2.ts und v3.ts auf den rohen Sammlungen einer Export-Datei.
 * `kontext` liefert Zubereitungen, Geräte, Rezepte und Getränke dieses
 * Geräts, wenn eine Datei sie nicht selbst mitbringt.
 *
 * Idempotent: ein zweiter Lauf findet nur noch Shots, die schon ein Getränk
 * tragen oder keines bekommen.
 */
import type { RohSammlungen } from './v3';

export const DATENSTAND_V4 = 4;

type Roh = Record<string, unknown>;

export interface UmstellungsBerichtV4 {
  /** Shots, die ihr Getränk (Pour Over) bekommen haben. */
  readonly nachgetragen: number;
}

const POUR_OVER_ID = 'getraenk-pourover';

export function stelleAufV4(eingang: RohSammlungen, kontext: RohSammlungen = {}): { sammlungen: RohSammlungen; bericht: UmstellungsBerichtV4 } {
  const sammlungen: RohSammlungen = { ...eingang };
  const liste = (name: string) => (eingang[name] ?? kontext[name] ?? []) as Roh[];
  let nachgetragen = 0;

  const pourOver = liste('getraenk').filter((g) => g['zubereitung'] === 'pourover');
  const getraenkId = pourOver.length === 1 ? pourOver[0]!['id'] : pourOver.find((g) => g['id'] === POUR_OVER_ID)?.['id'];

  if (eingang['shot'] && getraenkId !== undefined) {
    const nachId = (name: string) => new Map(liste(name).map((e) => [e['id'], e]));
    const profile = nachId('profil');
    const setups = nachId('setup');
    const geraete = nachId('bruehgeraet');
    const istPourOver = (s: Roh) => {
      const profil = profile.get(s['profilId']);
      const setup = setups.get(profil?.['setupId'] ?? s['setupId']);
      return geraete.get(profil?.['bruehgeraetId'] ?? setup?.['bruehgeraetId'])?.['typ'] === 'pourover';
    };
    sammlungen['shot'] = (eingang['shot'] as Roh[]).map((s) => {
      if (s['getraenkId'] || s['durchgangId'] || !istPourOver(s)) return s;
      nachgetragen += 1;
      return { ...s, getraenkId };
    });
  }
  if (eingang['einstellungen']) {
    sammlungen['einstellungen'] = (eingang['einstellungen'] as Roh[]).map((e) => ({
      ...e,
      datenstand: Math.max(typeof e['datenstand'] === 'number' ? e['datenstand'] : 1, DATENSTAND_V4),
    }));
  }
  return { sammlungen, bericht: { nachgetragen } };
}

/** Der Stand, auf dem die App heute rechnet. */
export const DATENSTAND_AKTUELL = DATENSTAND_V4;
