/**
 * Rezepte am Kaffee — E2 (Lastenheft Abschnitt 3). Die Rechnung steht in
 * domain/rezept.ts; hier nur das, was dafuer den Bestand liest und schreibt.
 *
 * Grundregel: je angehakter Zubereitung (`kaffee.zubereitungIds`) gibt es
 * mindestens ein Rezept. Es entsteht mit Startwerten vom aehnlichsten
 * bisherigen Rezept derselben Zubereitung, sonst aus der Zubereitung — nie
 * mit 0 (Audit F-12). „Startwert“ heisst es, bis der erste Shot geloggt ist;
 * das ist kein gespeicherter Zustand, sondern „hat noch keinen Shot“.
 */
import { bestand, schreiben } from './bestand.svelte';
import { neueId } from '../daten/id';
import { SPIELRAUM_VORGABE } from '../domain/spielraum';
import { aehnlichstesRezept, startwerteAusZubereitung, type StartKandidat } from '../domain/rezept';
import type { Kaffee, Profil } from '../daten/schema';

type Ziel = Profil['ziel'];

/** Startwerte fuer ein neues Rezept dieser Zubereitung an diesem Kaffee. */
export function startwerteFuer(kaffee: Pick<Kaffee, 'roestgrad'>, setupId: string): { ziel: Ziel; spielraum: Profil['spielraum']; ansatz?: Profil['ansatz'] } {
  const letzter = new Map<string, number>();
  for (const s of bestand.shots) letzter.set(s.profilId, Math.max(letzter.get(s.profilId) ?? 0, s.ts));
  const kandidaten: StartKandidat[] = bestand.profile.map((p) => ({
    rezeptId: p.id,
    setupId: p.setupId,
    ziel: p.ziel,
    roestgrad: bestand.kaffees.find((k) => k.id === p.kaffeeId)?.roestgrad,
    zuletztGenutzt: letzter.get(p.id),
  }));
  const aehnlich = aehnlichstesRezept(setupId, kaffee.roestgrad, kandidaten);
  const vorlage = aehnlich ? bestand.profile.find((p) => p.id === aehnlich.rezeptId) : undefined;
  const setup = bestand.setups.find((s) => s.id === setupId);
  const bruehgeraet = bestand.bruehgeraete.find((b) => b.id === setup?.bruehgeraetId);
  if (vorlage) {
    return {
      ziel: { ...vorlage.ziel },
      spielraum: { ...vorlage.spielraum },
      ansatz: vorlage.ansatz ? { ...vorlage.ansatz } : bruehgeraet?.typ === 'coldbrew' ? coldbrewAnsatz() : undefined,
    };
  }
  const muehle = bestand.muehlen.find((m) => m.id === setup?.muehleId);
  const letzterMahlgrad = [...bestand.shots]
    .sort((a, b) => b.ts - a.ts)
    .find((s) => bestand.muehleVonShot(s)?.id === muehle?.id && s.ist.mg !== 0)?.ist.mg;
  const ziel = startwerteAusZubereitung({
    typ: bruehgeraet?.typ,
    startwerte: setup?.startwerte,
    skala: muehle?.skala,
    ktEinstellbar: bruehgeraet?.ktEinstellbar,
    ktReferenz: bruehgeraet?.tempReferenz.map((t) => t.kt),
    letzterMahlgrad,
  });
  return { ziel: { ...ziel }, spielraum: SPIELRAUM_VORGABE, ansatz: bruehgeraet?.typ === 'coldbrew' ? coldbrewAnsatz() : undefined };
}

/** Startwerte aus konzept.md:944-951 — beim Mahlgrad gibt es bewusst keinen. */
function coldbrewAnsatz(): NonNullable<Profil['ansatz']> {
  return { verhaeltnis: '1:15', ziehzeit: 16, ort: 'Kühlschrank', filtern: true };
}

/** Ein Rezept ist „Startwert“, solange noch kein Shot darauf geloggt ist. */
export function istStartwert(profilId: string): boolean {
  return !bestand.shots.some((s) => s.profilId === profilId);
}

/** Bruehgeraet-Typen der angehakten Zubereitungen — die Kopplung an die Getraenke (K46). */
export function geeignetFuerAus(zubereitungIds: readonly string[]): string[] {
  const typen: string[] = [];
  for (const id of zubereitungIds) {
    const setup = bestand.setups.find((s) => s.id === id);
    const typ = bestand.bruehgeraete.find((b) => b.id === setup?.bruehgeraetId)?.typ;
    if (typ && !typen.includes(typ)) typen.push(typ);
  }
  return typen;
}

/**
 * Die sichtbaren Rezepte eines Kaffees, in seiner Reihenfolge: die der
 * angehakten Zubereitungen. Ein Kaffee ohne Angabe (Umstellung nicht
 * gelaufen) zeigt alle.
 */
export function rezepteVon(kaffee: Pick<Kaffee, 'id' | 'zubereitungIds'>): Profil[] {
  const alle = bestand.profileVon(kaffee.id);
  const sichtbar = kaffee.zubereitungIds.length === 0 ? alle : alle.filter((p) => kaffee.zubereitungIds.includes(p.setupId));
  const rang = (p: Profil) => bestand.setups.find((s) => s.id === p.setupId)?.reihenfolge ?? 0;
  return [...sichtbar].sort(
    (a, b) =>
      (a.reihenfolge ?? Infinity) - (b.reihenfolge ?? Infinity) ||
      rang(a) - rang(b) ||
      Number(a.name !== undefined) - Number(b.name !== undefined),
  );
}

/** Legt fuer jede angehakte Zubereitung ohne Rezept eins an. Gibt die neuen zurueck. */
export async function rezepteAbgleichen(kaffee: Kaffee): Promise<Profil[]> {
  const vorhanden = bestand.profileVon(kaffee.id);
  const neue: Profil[] = [];
  let reihenfolge = Math.max(-1, ...vorhanden.map((p) => p.reihenfolge ?? -1));
  for (const setupId of kaffee.zubereitungIds) {
    if (vorhanden.some((p) => p.setupId === setupId)) continue;
    const start = startwerteFuer(kaffee, setupId);
    const rezept: Profil = {
      id: neueId(),
      kaffeeId: kaffee.id,
      setupId,
      standard: vorhanden.length + neue.length === 0,
      reihenfolge: ++reihenfolge,
      ziel: start.ziel,
      spielraum: start.spielraum,
      ansatz: start.ansatz,
      modus: 'dialin',
    };
    await schreiben('profil', rezept);
    neue.push(rezept);
  }
  return neue;
}

/** Ein zweites Rezept derselben Zubereitung mit Namen („Ristretto“), Startwerte vom Hauptrezept. */
export async function varianteAnlegen(kaffee: Kaffee, setupId: string, name: string): Promise<Profil> {
  const vorhanden = bestand.profileVon(kaffee.id);
  const haupt = vorhanden.find((p) => p.setupId === setupId && p.name === undefined) ?? vorhanden.find((p) => p.setupId === setupId);
  const start = haupt ? { ziel: { ...haupt.ziel }, spielraum: { ...haupt.spielraum }, ansatz: haupt.ansatz } : startwerteFuer(kaffee, setupId);
  const variante: Profil = {
    id: neueId(),
    kaffeeId: kaffee.id,
    setupId,
    name: name.trim(),
    muehleId: haupt?.muehleId,
    bruehgeraetId: haupt?.bruehgeraetId,
    standard: false,
    reihenfolge: Math.max(-1, ...vorhanden.map((p) => p.reihenfolge ?? -1)) + 1,
    ziel: start.ziel,
    spielraum: start.spielraum,
    ansatz: start.ansatz,
    modus: 'dialin',
  };
  await schreiben('profil', variante);
  if (!kaffee.zubereitungIds.includes(setupId)) {
    await schreiben('kaffee', { ...kaffee, zubereitungIds: [...kaffee.zubereitungIds, setupId], geeignetFuer: geeignetFuerAus([...kaffee.zubereitungIds, setupId]) });
  }
  return variante;
}

/** Neue Reihenfolge der Rezeptliste schreiben (nur, was sich geaendert hat). */
export async function rezepteSortieren(neu: readonly Profil[]): Promise<void> {
  for (const [i, p] of neu.entries()) {
    if (p.reihenfolge !== i) await schreiben('profil', { ...wertKopie(p), reihenfolge: i });
  }
}

/** Zubereitungen sortieren (Einstellungen → Zubereitungen). */
export async function zubereitungenSortieren(neu: readonly { id: string }[]): Promise<void> {
  for (const [i, eintrag] of neu.entries()) {
    const setup = bestand.setups.find((s) => s.id === eintrag.id);
    if (setup && setup.reihenfolge !== i) await schreiben('setup', { ...wertKopie(setup), reihenfolge: i });
  }
}

/** Ein reaktives Objekt als schlichten Wert — ohne Svelte-Rune in einer .ts-Datei. */
function wertKopie<T>(wert: T): T {
  return JSON.parse(JSON.stringify(wert)) as T;
}
