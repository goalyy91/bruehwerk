/**
 * Shot zuruecknehmen, loeschen, korrigieren — E3 (Lastenheft E2+E3,
 * Audit F-09, F-10, F-16).
 *
 * Eine Stelle fuer alles, was einen schon geschriebenen Shot veraendert,
 * damit Quittung, Loeschen und Korrektur in Erfassung, Bestellung und
 * Historie gleich funktionieren. Alle Auswertungen (Messreihe, Drift,
 * Vorrat, Ranking) lesen `bestand.shots` — eine Aenderung hier wirkt also
 * sofort ueberall, ohne zweite Buchfuehrung.
 */
import { bestand, chargeStatusAktualisieren, loeschen, schreiben } from './bestand.svelte';
import { melden } from '../muster/snackbar.svelte';
import type { Shot, Tasting, ZielWerte } from '../daten/schema';

/** Rueckgaengig nach dem Loeschen steht 5 s (Lastenheft E3), laenger als die 4 s einer Quittung. */
export const LOESCHEN_DAUER_MS = 5000;

/**
 * Quittung nach jedem geloggten Shot: „Shot gespeichert · Rückgängig“ (F-16).
 * Rueckgaengig loescht genau diesen Shot wieder; `danach` raeumt beim
 * Aufrufer auf (etwa den Bildschirm zurueck auf die Eingabe).
 */
export function quittieren(shot: Shot, danach?: () => void): void {
  melden({
    text: 'Shot gespeichert',
    rueckgaengig: () => {
      void (async () => {
        await shotEntfernen(shot.id);
        danach?.();
      })();
    },
  });
}

/** Loescht einen Shot samt seiner Verkostungen und gibt beides zurueck (fuers Rueckgaengig). */
async function shotEntfernen(shotId: string): Promise<{ shot: Shot; tastings: Tasting[] } | undefined> {
  const shot = bestand.shots.find((s) => s.id === shotId);
  if (!shot) return undefined;
  const kopie = JSON.parse(JSON.stringify(shot)) as Shot;
  const tastings = bestand.tastings.filter((t) => t.shotId === shotId).map((t) => JSON.parse(JSON.stringify(t)) as Tasting);
  for (const t of tastings) await loeschen('tasting', t.id);
  await loeschen('shot', shotId);
  await chargeStatusAktualisieren(shot.kaffeeId);
  return { shot: kopie, tastings };
}

/**
 * Loeschen mit Rueckgaengig (5 s). Rueckgaengig schreibt Shot und
 * Verkostungen unveraendert zurueck — dieselbe Id, derselbe Zeitpunkt.
 */
export async function shotLoeschen(shotId: string): Promise<void> {
  const weg = await shotEntfernen(shotId);
  if (!weg) return;
  melden({
    text: 'Shot gelöscht',
    dauerMs: LOESCHEN_DAUER_MS,
    rueckgaengig: () => {
      void (async () => {
        await schreiben('shot', weg.shot);
        for (const t of weg.tastings) await schreiben('tasting', t);
        await chargeStatusAktualisieren(weg.shot.kaffeeId);
      })();
    },
  });
}

/**
 * Korrigiert Messwerte eines Shots. Die Spur: beim ersten Bearbeiten
 * werden die urspruenglichen Werte festgehalten und bleiben danach stehen —
 * „ursprünglich“ heisst die Werte von damals, nicht die vor der letzten
 * Korrektur.
 */
export async function shotKorrigieren(shot: Shot, ist: ZielWerte, jetzt = Date.now()): Promise<Shot> {
  const urspruenglich = shot.bearbeitet?.urspruenglich ?? shot.ist;
  const neu: Shot = { ...shot, ist, bearbeitet: { am: jetzt, urspruenglich } };
  await schreiben('shot', neu);
  await chargeStatusAktualisieren(shot.kaffeeId);
  return neu;
}
