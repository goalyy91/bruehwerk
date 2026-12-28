/**
 * Was die App vorschlägt und woran sie es festmacht — E7. Die eine Stelle,
 * an der Start, Schnellweg, Bestellung und Erfassung nachsehen, damit
 * nirgends eine eigene Lesart entsteht (genau so kam Limu in den Pour Over:
 * zwei Bildschirme lasen die Positionen ungefiltert).
 *
 * Gerechnet wird in domain/ (getrunken.ts, packung.ts, vorrat.ts), hier
 * kommt nur der Bestand dazu.
 */
import { bestand } from './bestand.svelte';
import { getrunkenes, koffeinVorbelegung, zuletztGenutzteBohne, type Getrunken } from '../domain/getrunken';
import { rangiereGetraenke, type Vorbelegung } from '../domain/ranking';
import { benoetigtProBezug, naechsteAktiveCharge } from '../domain/vorrat';
import { istNeuePackung, letzterWechsel, neuePackungSatz, sucheAufNeuerPackung, type PackungsShot } from '../domain/packung';
import { mahlText } from '../domain/rezept';
import type { BegruessungsLage } from '../domain/begruessung';
import type { Charge, Getraenk, Kaffee, Profil, Shot } from '../daten/schema';

export function ichId(): string | undefined {
  return bestand.personen.find((p) => p.standard)?.id;
}

/** Positionen plus allein geloggte Shots mit Getränk (Ranking, 20er-Fenster, Bohne). */
export function getrunken(): Getrunken[] {
  return getrunkenes({
    positionen: bestand.positionen,
    bestellungen: bestand.bestellungen,
    shots: bestand.shots,
    ichId: ichId(),
    entkoffeinierteIds: new Set(bestand.kaffees.filter((k) => k.entkoffeiniert).map((k) => k.id)),
  });
}

/** Aktive Getränke nach meiner aktuellen Häufigkeit (K25); ohne „Ich“ keine. */
export function rangierteGetraenke(): Getraenk[] {
  const ich = ichId();
  if (!ich) return [];
  return rangiereGetraenke(getrunken(), bestand.getraenke.filter((g) => g.aktiv), ich, Date.now());
}

/** Die Packung, auf die der nächste Shot dieser Bohne geht — oder keine, wenn alle leer sind. */
export function offenePackung(kaffeeId: string): Charge | undefined {
  const verbrauch = bestand.shots.map((s) => ({ chargeId: s.chargeId, ts: s.ts, inputGramm: s.ist.input }));
  const input = bestand.profileVon(kaffeeId).find((p) => p.standard)?.ziel.input;
  return naechsteAktiveCharge(bestand.chargenVon(kaffeeId), verbrauch, (c) => benoetigtProBezug(c, c.id, verbrauch, input));
}

/** Aktive Bohnen mit einer Packung, die nicht leer ist. */
export function brauchbareBohnen(): Kaffee[] {
  return bestand.kaffees.filter((k) => k.aktiv && offenePackung(k.id));
}

/** Die passenden Bohnen für ein Getränk: brauchbar, für die Zubereitung geeignet, mit Rezept dafür. */
export function passendeBohnen(getraenkId: string): Kaffee[] {
  const zubereitung = bestand.getraenke.find((g) => g.id === getraenkId)?.zubereitung;
  if (!zubereitung) return [];
  return brauchbareBohnen().filter((k) => k.geeignetFuer.includes(zubereitung) && bestand.profilFuerZubereitung(k.id, zubereitung));
}

/**
 * Der Bohnenvorschlag für ein Getränk; ohne Person für mich. `nur` engt auf
 * Bohnen ein, die gerade in Frage kommen (Bestellung: mit oder ohne Koffein).
 */
export function bohneFuer(getraenkId: string, personId = ichId(), nur?: ReadonlySet<string>): string | undefined {
  const brauchbar = new Set(brauchbareBohnen().map((k) => k.id).filter((id) => !nur || nur.has(id)));
  return zuletztGenutzteBohne(getrunken(), getraenkId, brauchbar, personId);
}

/** Mit oder ohne Koffein? Gelernt je Getränk, ersatzweise je Zubereitung, für Bestellung und Schnellweg gleich. */
export function koffeinFuer(getraenkId: string, personId: string): Vorbelegung {
  return koffeinVorbelegung(getrunken(), bestand.getraenke, getraenkId, personId);
}

/* ---- Neue Packung ------------------------------------------------------ */

export function packungsShots(profilId: string): PackungsShot[] {
  return bestand.shots
    .filter((s) => s.profilId === profilId)
    .map((s) => ({ ts: s.ts, chargeId: s.chargeId, urteil: s.urteil, mg: s.ist.mg, rpm: s.ist.rpm, muehleId: bestand.muehleVonShot(s)?.id }));
}

/** Stufe 1: der Satz, solange das Rezept auf der aktuellen Packung noch keinen Shot hat. */
export function neuePackungHinweis(profil: Profil): string | undefined {
  const shots = packungsShots(profil.id);
  const packungen = bestand.chargenVon(profil.kaffeeId);
  if (!istNeuePackung(shots, offenePackung(profil.kaffeeId), packungen)) return undefined;
  const muehle = bestand.muehleVonProfil(profil);
  const schritt = letzterWechsel(shots, packungen, { muehleId: muehle?.id, rpm: profil.ziel.rpm, richtung: muehle?.richtung });
  return neuePackungSatz(schritt, (mg) => mahlText(mg, muehle?.skala));
}

/** Stufe 2: dieser Shot sucht noch auf einer neuen Packung — bis zum ersten „Passt“. */
export function suchtAufNeuerPackung(shot: Shot): boolean {
  return sucheAufNeuerPackung(packungsShots(shot.profilId), shot, bestand.chargenVon(shot.kaffeeId));
}

/* ---- Begrüßung --------------------------------------------------------- */

/**
 * Die Packung, die „Frisch aufgemacht“ begrüßen darf: nur die der Bohne, die
 * die Startkachel gerade vorschlägt. Sonst klänge der Satz nach einem Kaffee,
 * der gar nicht dasteht — und die Packung wäre begrüßt, bevor sie dran ist.
 */
function neuePackungDesVorschlags(vorschlagId: string | undefined): string | undefined {
  const kaffeeId = vorschlagId && bohneFuer(vorschlagId);
  const packung = kaffeeId ? offenePackung(kaffeeId) : undefined;
  if (!kaffeeId || !packung || bestand.shots.some((s) => s.chargeId === packung.id)) return undefined;
  const neu = bestand.profileVon(kaffeeId).some((p) => istNeuePackung(packungsShots(p.id), packung, bestand.chargenVon(kaffeeId)));
  return neu ? packung.id : undefined;
}

export function begruessungsLage(vorschlagId: string | undefined): BegruessungsLage {
  const ich = ichId();
  const bohnen = brauchbareBohnen();
  const pourOver = new Set(bestand.profile.filter((p) => bestand.bruehgeraetVonProfil(p)?.typ === 'pourover').map((p) => p.id));
  const letzterShot = new Map<string, number>();
  for (const s of bestand.shots) letzterShot.set(s.kaffeeId, Math.max(letzterShot.get(s.kaffeeId) ?? 0, s.ts));
  return {
    offeneBestellung: !!bestand.offeneBestellung(),
    vorschlagId,
    eigene: [
      ...getrunken().filter((g) => g.personId === ich),
      // Shots von vor E7 kennen ihr Getränk nicht, sind aber trotzdem Kaffees.
      ...bestand.shots.filter((s) => !s.getraenkId && !s.durchgangId).map((s) => ({ ts: s.ts })),
    ],
    shots: bestand.shots.map((s) => ({ ts: s.ts, urteil: s.urteil, stern: s.stern, pourover: pourOver.has(s.profilId) })),
    getraenkName: (id) => bestand.getraenke.find((g) => g.id === id)?.name,
    neuePackung: neuePackungDesVorschlags(vorschlagId),
    bohnen: bohnen.map((k) => ({ name: k.name, letzterShot: letzterShot.get(k.id) })),
  };
}
