/**
 * Lebenslauf einer Bestellung — Audit 18.12.2026, F-13 und F-24.
 * Reine Rechnung, geschrieben wird in den Bildschirmen.
 */

import type { Bestellung } from '../daten/schema/bestellung';

/**
 * Wohin „Fortsetzen“ fuehrt (F-13; seit E6 heisst das Ziel „Plan“ — die
 * Abarbeitung ist im Plan aufgegangen, Lastenheft E5+E6, 5.2). Nach „abarbeiten“ tragen alle Positionen
 * einen Durchgang, der Plan zeigt nur unverplante — eine Bildschirmsperre an
 * der Maschine fuehrte zurueck in die Aufnahme, von dort in einen leeren
 * Plan mit gesperrtem „abarbeiten“. Sobald ein Durchgang existiert, ist die
 * Bestellung in der Abarbeitung, und dorthin geht es weiter.
 */
export function fortsetzenBei(bestellung: Pick<Bestellung, 'durchgangIds'>): 'aufnehmen' | 'plan' {
  return bestellung.durchgangIds.length > 0 ? 'plan' : 'aufnehmen';
}

/**
 * Positionen an die offene Bestellung haengen — oder, wenn es keine gibt,
 * die Bestellung erst jetzt anlegen (F-24). Vorher legte schon das blosse
 * Oeffnen von „Getränk wählen“ eine leere Bestellung an, und die Bar zeigte
 * danach „Fortsetzen ×“ fuer etwas, das nie bestellt wurde.
 */
export function mitPositionen(
  offen: Bestellung | undefined,
  positionIds: readonly string[],
  neu: { readonly id: string; readonly ts: number },
): Bestellung {
  if (offen) return { ...offen, positionIds: [...offen.positionIds, ...positionIds] };
  return {
    id: neu.id,
    ts: neu.ts,
    positionIds: [...positionIds],
    durchgangIds: [],
    dauerGeschaetzt: 0,
    verschnitt: 0,
    status: 'offen',
  };
}

/**
 * „Bestellung läuft · 1 von 2 fertig“ (E6, Lastenheft 5.3). Gezählt werden
 * Durchgänge, nicht Getränke: abgehakt wird je Durchgang (K2, K37).
 */
export function bestellFortschritt(
  bestellung: Pick<Bestellung, 'durchgangIds' | 'positionIds'>,
  durchgaenge: readonly { readonly id: string; readonly erledigt: boolean }[],
): { readonly fertig: number; readonly gesamt: number } {
  const eigene = bestellung.durchgangIds
    .map((id) => durchgaenge.find((d) => d.id === id))
    .filter((d): d is NonNullable<typeof d> => !!d);
  return { fertig: eigene.filter((d) => d.erledigt).length, gesamt: eigene.length };
}

/** Wie lange die Bewertungskarte nach „Fertig“ steht (Lastenheft 5.4). */
export const BEWERTUNG_FENSTER_MS = 12 * 60 * 60 * 1000;

export interface BewertungsKarte {
  readonly bestellungId: string;
  readonly shotId: string;
  readonly getraenkId: string;
}

/**
 * E6, Lastenheft 5.4 (Entscheidung Julian 19.12.2026): war ein Getränk der
 * Bestellung für ihn selbst, fragt der Startbildschirm danach „Dein
 * Cappuccino von eben · Wie war er?“. Das Urteil gilt dem Bezug, aus dem
 * sein Getränk kam — also dem Shot des Durchgangs seiner Position.
 *
 * Die Karte steht nur, solange
 *  - die Bestellung mit „Fertig“ abgeschlossen ist (nicht abgebrochen),
 *  - „Fertig“ höchstens 12 Stunden her ist,
 *  - sie nicht mit „×“ weggelegt wurde,
 *  - der Shot noch „offen“ ist (ein Urteil, auch aus der Historie, beendet sie).
 * Ohne eigenes Getränk gibt es keine Karte. Bei mehreren: die jüngste
 * Bestellung, darin das erste eigene Getränk.
 */
export function bewertungsKarte(eingabe: {
  readonly bestellungen: readonly Pick<Bestellung, 'id' | 'status' | 'positionIds' | 'abgeschlossenAm' | 'bewertungVerworfen'>[];
  readonly positionen: readonly { readonly id: string; readonly personId?: string; readonly getraenkId: string; readonly durchgangId?: string }[];
  readonly durchgaenge: readonly { readonly id: string; readonly shotId?: string }[];
  readonly shots: readonly { readonly id: string; readonly urteil: string }[];
  readonly eigenePersonId: string | undefined;
  readonly jetzt: number;
}): BewertungsKarte | undefined {
  const { eigenePersonId, jetzt } = eingabe;
  if (!eigenePersonId) return undefined;
  const kandidaten = eingabe.bestellungen
    .filter(
      (b) =>
        b.status === 'abgeschlossen' &&
        !b.bewertungVerworfen &&
        b.abgeschlossenAm !== undefined &&
        jetzt - b.abgeschlossenAm >= 0 &&
        jetzt - b.abgeschlossenAm < BEWERTUNG_FENSTER_MS,
    )
    .sort((a, b) => (b.abgeschlossenAm ?? 0) - (a.abgeschlossenAm ?? 0));
  for (const b of kandidaten) {
    for (const posId of b.positionIds) {
      const pos = eingabe.positionen.find((p) => p.id === posId);
      if (!pos || pos.personId !== eigenePersonId || !pos.durchgangId) continue;
      const shotId = eingabe.durchgaenge.find((d) => d.id === pos.durchgangId)?.shotId;
      const shot = shotId ? eingabe.shots.find((s) => s.id === shotId) : undefined;
      if (shot && shot.urteil === 'offen') return { bestellungId: b.id, shotId: shot.id, getraenkId: pos.getraenkId };
    }
  }
  return undefined;
}
