/**
 * Umstellung der Datenbank beim Start — E2 + E3 (Lastenheft Abschnitt 5).
 *
 * Laeuft genau einmal: solange `einstellungen.datenstand` unter dem
 * aktuellen Stand liegt. Davor legt sie eine Sicherung im Geraet an, wie vor
 * jeder Aktualisierung (daten/schnappschuss.ts); scheitert die, wird nicht
 * umgestellt — die App laeuft dann auf dem alten Stand weiter, und der
 * naechste Start versucht es erneut.
 *
 * Umgestellt wird ueber denselben Weg wie ein Datei-Import: vollstaendiger
 * Export, umstellen (daten/migration/v2.ts), Import „ersetzen“ in einer
 * Transaktion. Schlaegt die Pruefung fehl, wird nichts geschrieben.
 */
import { lesen } from './ablage';
import { exportiere, importiere, EXPORT_SCHEMA_VERSION } from './export';
import { schnappschussAnlegen } from './schnappschuss';
import { stelleAufV2, DATENSTAND_AKTUELL, type UmstellungsBericht } from './migration/v2';
import { EINSTELLUNGEN_ID } from './schema';

export const UMSTELLUNG_ANLASS = 'vor der Umstellung auf Zubereitungen und Rezepte';

export async function umstellungNoetig(): Promise<boolean> {
  const einstellungen = await lesen('einstellungen', EINSTELLUNGEN_ID);
  return !!einstellungen && (einstellungen.datenstand ?? 1) < DATENSTAND_AKTUELL;
}

/** Stellt um, falls noetig. Gibt den Bericht zurueck, oder undefined, wenn nichts zu tun war. */
export async function bestandUmstellen(): Promise<UmstellungsBericht | undefined> {
  if (!(await umstellungNoetig())) return undefined;
  await schnappschussAnlegen(UMSTELLUNG_ANLASS);
  const datei = await exportiere();
  const { sammlungen, bericht } = stelleAufV2(datei.sammlungen as unknown as Record<string, unknown[]>);
  await importiere({ ...datei, schemaVersion: EXPORT_SCHEMA_VERSION, sammlungen }, { modus: 'ersetzen' });
  return bericht;
}
