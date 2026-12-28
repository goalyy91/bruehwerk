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
import { neueId } from '../daten/id';
import { istAusErfassung } from '../domain/erfassung';
import type { Profil, Shot, Tasting, Urteil, ZielWerte } from '../daten/schema';

/** Rueckgaengig nach dem Loeschen steht 5 s (Lastenheft E3), laenger als die 4 s einer Quittung. */
export const LOESCHEN_DAUER_MS = 5000;

/**
 * Quittung nach jedem geloggten Shot: „Shot gespeichert · Rückgängig“ (F-16).
 * Rueckgaengig loescht genau diesen Shot wieder; `danach` raeumt beim
 * Aufrufer auf (etwa den Bildschirm zurueck auf die Eingabe).
 */
export function quittieren(shot: Shot, danach?: () => void): void {
  melden({
    text: shot.urteil === 'okay' ? 'Gespeichert' : 'Shot gespeichert',
    // E4 (Lastenheft 5): nach „Passt“ der freiwillige Stern, selten und ohne Nachfrage.
    zweite: shot.urteil === 'okay' && !shot.stern ? { text: '☆ Bester bisher', aktion: () => void sternSetzen(shot.id, true) } : undefined,
    rueckgaengig: () => {
      void (async () => {
        await shotEntfernen(shot.id);
        danach?.();
      })();
    },
  });
}

/**
 * E4 — Stern setzen oder nehmen („Bester bisher“). Liest den Shot frisch
 * aus dem Bestand, damit eine Diagnose, die inzwischen am Shot steht, nicht
 * ueberschrieben wird.
 */
export async function sternSetzen(shotId: string, stern: boolean): Promise<void> {
  const aktuell = bestand.shots.find((s) => s.id === shotId);
  if (!aktuell) return;
  const { stern: _alt, ...rest } = aktuell;
  await schreiben('shot', stern ? { ...rest, stern: true } : rest);
}

/**
 * E5 (Lastenheft 3) — Stern über den Knopf oben rechts: setzt oder nimmt
 * ihn und meldet es mit Rückgängig. Nur bei „Passt“; sonst erklärt die
 * Snackbar, warum nicht.
 */
export async function sternUmschalten(shotId: string, an: boolean): Promise<void> {
  await sternSetzen(shotId, an);
  melden({
    text: an ? 'Als bester bisher markiert' : 'Stern entfernt',
    rueckgaengig: () => void sternSetzen(shotId, !an),
  });
}

export function sternGesperrt(): void {
  melden({ text: 'Den Stern gibt es nur bei „Passt“' });
}

/** Loescht einen Shot samt seiner Verkostungen und gibt beides zurueck (fuers Rueckgaengig, auch in der Startkachel). */
export async function shotEntfernen(shotId: string): Promise<{ shot: Shot; tastings: Tasting[] } | undefined> {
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

/**
 * Ein Shot mit den Werten des Rezepts, ohne Erfassungsbildschirm — E5
 * („Mein nächster Kaffee“: „Passt“ direkt auf der Karte) und E6 (Abhaken
 * eines Durchgangs, Urteil „offen“). Die gemessenen Werte gelten als
 * vorausgefüllt (`vorausgefuellt`), nicht als Messung: so liest sie auch
 * der Dial-in-Vorschlag (E4, A15).
 *
 * Wie in der Erfassung: die Chargenrotation laeuft VOR dem Buchen (Audit
 * F-03) und danach noch einmal (FIFO). Ohne Packung wird nichts
 * geschrieben — dann `'keineCharge'`, der Aufrufer zeigt den Weg dorthin.
 */
export async function shotMitRezeptwerten(
  profil: Profil,
  urteil: Urteil,
  extra: { readonly chargeId?: string; readonly portionen?: 1 | 2 | 3; readonly durchgangId?: string; readonly getraenkId?: string } = {},
): Promise<Shot | 'keineCharge'> {
  try {
    await chargeStatusAktualisieren(profil.kaffeeId, profil.ziel.input);
  } catch {
    // Zeiger nicht lesbar — dann gilt der bisherige.
  }
  const chargeId = extra.chargeId ?? bestand.kaffees.find((k) => k.id === profil.kaffeeId)?.aktuelleChargeId;
  if (!chargeId) return 'keineCharge';
  const z = profil.ziel;
  const shot: Shot = {
    id: neueId(),
    ts: Date.now(),
    kaffeeId: profil.kaffeeId,
    chargeId,
    profilId: profil.id,
    setupId: profil.setupId,
    muehleId: bestand.muehleVonProfil(profil)?.id,
    ist: istAusErfassung({ input: z.input, mg: z.mg, rpm: z.rpm, kt: z.kt, temperatur: z.temperatur }, {}, z),
    istHerkunft: {},
    vorausgefuellt: ['output', 'pre', 'zeit'],
    portionen: extra.portionen ?? 1,
    urteil,
    befunde: [],
    ...(extra.durchgangId ? { durchgangId: extra.durchgangId } : {}),
    ...(extra.getraenkId ? { getraenkId: extra.getraenkId } : {}),
  };
  await schreiben('shot', shot);
  await chargeStatusAktualisieren(profil.kaffeeId, profil.ziel.input);
  return shot;
}
