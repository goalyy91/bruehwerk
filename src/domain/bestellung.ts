/**
 * Lebenslauf einer Bestellung — Audit 18.12.2026, F-13 und F-24.
 * Reine Rechnung, geschrieben wird in den Bildschirmen.
 */

import type { Bestellung } from '../daten/schema/bestellung';

/**
 * Wohin „Fortsetzen“ fuehrt (F-13). Nach „abarbeiten“ tragen alle Positionen
 * einen Durchgang, der Plan zeigt nur unverplante — eine Bildschirmsperre an
 * der Maschine fuehrte zurueck in die Aufnahme, von dort in einen leeren
 * Plan mit gesperrtem „abarbeiten“. Sobald ein Durchgang existiert, ist die
 * Bestellung in der Abarbeitung, und dorthin geht es weiter.
 */
export function fortsetzenBei(bestellung: Pick<Bestellung, 'durchgangIds'>): 'aufnehmen' | 'abarbeiten' {
  return bestellung.durchgangIds.length > 0 ? 'abarbeiten' : 'aufnehmen';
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
