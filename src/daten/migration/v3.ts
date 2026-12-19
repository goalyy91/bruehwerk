/**
 * Umstellung des Bestands auf Stand 3 — E4 (docs/umbau/lastenheft-e4.md,
 * Abschnitt 5): zwei Urteile statt drei, dazu ein Stern.
 *
 * - Urteil 'sehr gut' und das alte 'referenz' werden 'okay' (in der
 *   Oberflaeche „Passt“) **mit Stern** (`shot.stern`). Verlustfrei: der
 *   Stern traegt genau das, was beide Stufen meinten — „besser als nur gut“.
 * - Alles andere bleibt, wie es ist.
 *
 * Arbeitet wie v2.ts auf den rohen Sammlungen einer Export-Datei: dieselbe
 * Funktion stellt beim Start die Datenbank um (mit Sicherung davor,
 * daten/umstellung.ts) und eine aeltere Datei beim Import (export.ts).
 *
 * Idempotent: ein zweiter Lauf findet kein 'sehr gut' und kein 'referenz'
 * mehr und aendert nichts.
 */
export const DATENSTAND_V3 = 3;

type Roh = Record<string, unknown>;
export type RohSammlungen = Record<string, unknown[]>;

export interface UmstellungsBerichtV3 {
  /** Shots, die von 'sehr gut' oder 'referenz' auf 'okay' mit Stern gingen. */
  readonly sterne: number;
}

const ALT_MIT_STERN = new Set(['sehr gut', 'referenz']);

export function stelleAufV3(eingang: RohSammlungen): { sammlungen: RohSammlungen; bericht: UmstellungsBerichtV3 } {
  const sammlungen: RohSammlungen = { ...eingang };
  let sterne = 0;
  if (eingang['shot']) {
    sammlungen['shot'] = (eingang['shot'] as Roh[]).map((s) => {
      if (typeof s['urteil'] === 'string' && ALT_MIT_STERN.has(s['urteil'])) {
        sterne += 1;
        return { ...s, urteil: 'okay', stern: true };
      }
      return s;
    });
  }
  if (eingang['einstellungen']) {
    sammlungen['einstellungen'] = (eingang['einstellungen'] as Roh[]).map((e) => ({
      ...e,
      datenstand: Math.max(typeof e['datenstand'] === 'number' ? e['datenstand'] : 1, DATENSTAND_V3),
    }));
  }
  return { sammlungen, bericht: { sterne } };
}

/** Der Stand, auf dem die App heute rechnet. */
export const DATENSTAND_AKTUELL = DATENSTAND_V3;
