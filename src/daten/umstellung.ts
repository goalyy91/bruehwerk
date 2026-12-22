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
import { stelleAufV2, DATENSTAND_V2, type UmstellungsBericht } from './migration/v2';
import { stelleAufV3, DATENSTAND_V3, type UmstellungsBerichtV3 } from './migration/v3';
import { stelleAufV4, DATENSTAND_AKTUELL, type UmstellungsBerichtV4 } from './migration/v4';
import { EINSTELLUNGEN_ID } from './schema';

export const UMSTELLUNG_ANLASS = 'vor der Umstellung auf Zubereitungen und Rezepte';
export const UMSTELLUNG_ANLASS_V3 = 'vor der Umstellung auf „Passt“ und Stern';
export const UMSTELLUNG_ANLASS_V4 = 'vor der Umstellung auf Getränke am Shot';

export async function umstellungNoetig(): Promise<boolean> {
  const einstellungen = await lesen('einstellungen', EINSTELLUNGEN_ID);
  return !!einstellungen && (einstellungen.datenstand ?? 1) < DATENSTAND_AKTUELL;
}

/**
 * Stellt um, falls noetig, Schritt fuer Schritt: erst Stand 2 (E2 + E3),
 * dann Stand 3 (E4, „Passt“ und Stern), dann Stand 4 (E7, Getraenk am
 * Shot). Gibt die Berichte zurueck, oder undefined, wenn nichts zu tun war.
 */
export async function bestandUmstellen(): Promise<{ v2?: UmstellungsBericht; v3?: UmstellungsBerichtV3; v4: UmstellungsBerichtV4 } | undefined> {
  if (!(await umstellungNoetig())) return undefined;
  const stand = (await lesen('einstellungen', EINSTELLUNGEN_ID))?.datenstand ?? 1;
  await schnappschussAnlegen(
    stand < DATENSTAND_V2 ? UMSTELLUNG_ANLASS : stand < DATENSTAND_V3 ? UMSTELLUNG_ANLASS_V3 : UMSTELLUNG_ANLASS_V4,
  );
  const datei = await exportiere();
  let sammlungen = datei.sammlungen as unknown as Record<string, unknown[]>;
  let v2: UmstellungsBericht | undefined;
  if (stand < DATENSTAND_V2) {
    const ergebnis = stelleAufV2(sammlungen);
    sammlungen = ergebnis.sammlungen;
    v2 = ergebnis.bericht;
  }
  let v3: UmstellungsBerichtV3 | undefined;
  if (stand < DATENSTAND_V3) {
    const ergebnis = stelleAufV3(sammlungen);
    sammlungen = ergebnis.sammlungen;
    v3 = ergebnis.bericht;
  }
  const { sammlungen: neu, bericht: v4 } = stelleAufV4(sammlungen);
  await importiere({ ...datei, schemaVersion: EXPORT_SCHEMA_VERSION, sammlungen: neu }, { modus: 'ersetzen' });
  return { v2, v3, v4 };
}
