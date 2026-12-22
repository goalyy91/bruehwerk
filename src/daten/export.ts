/**
 * Manueller Datei-Export — der zweite, anbieterfreie Backup-Weg (siehe
 * CLAUDE.md "Datenquelle"). Ein Tap, vollstaendiger Bestand, kein Backend
 * beteiligt. Funktioniert auch dann noch, wenn ein spaeterer Cloud-Dienst
 * eingestellt wird.
 *
 * Die Datei-Auswahl selbst (Download, Dateidialog) gehoert in die
 * Oberflaeche — hier entsteht nur die Funktion darunter.
 */
import { z, type ZodError } from 'zod';
import type { IDBPTransaction } from 'idb';
import { SAMMLUNGEN, oeffneDB, type Sammlung, type BruehwerkSchema } from './db';
import { alle, schreiben, SCHEMA_FUER, type SammlungWert } from './ablage';
import { aenderungMelden } from './aenderung';
import { STAMM_V1, stelleAufV2, type UmstellungsBericht } from './migration/v2';
import { stelleAufV3 } from './migration/v3';
import { stelleAufV4 } from './migration/v4';

/**
 * 2 seit E2 + E3: Rezepte ohne Pflichtnamen, Zubereitungen am Kaffee, Urteil
 * „offen“. 3 seit E4: „Passt“ und Stern statt „sehr gut“, Sammlung
 * `kinutzung`. 4 seit E7: Getraenk am Shot. Eine aeltere Datei wird beim
 * Import umgestellt (daten/migration/v2.ts, v3.ts, v4.ts) — alte Sicherungen bleiben einspielbar.
 */
export const EXPORT_SCHEMA_VERSION = 4;
/** Ab hier kennt eine Datei Zubereitungen und Rezepte (Stand 2). */
const SCHEMA_VERSION_V2 = 2;

export type ExportSammlungen = { [S in Sammlung]: SammlungWert[S][] };

export interface ExportDatei {
  schemaVersion: number;
  erzeugtAm: number;
  sammlungen: ExportSammlungen;
}

// Eigene generische Huelle statt der Zuweisung direkt in einer for-of-Schleife:
// innerhalb einer Schleife ueber SAMMLUNGEN ist die Laufvariable vom Typ
// Sammlung (die ganze Union), und TS kann dann nicht mehr beweisen, dass
// alle(s) fuer *dieses* s denselben Werttyp liefert wie sammlungen[s]
// erwartet. Ueber einen eigenen Typparameter S je Aufruf bleibt die
// Korrelation erhalten, ganz ohne Cast.
// `ziel` wird hier ueber Record<Sammlung, unknown> statt Partial<ExportSammlungen>
// indiziert: TS berechnet den Zugriff eines Mapped Type ueber einen
// generischen Schluessel S als seltsame Schnittmenge aller Zweige statt als
// den einen passenden — ein bekanntes Limit, kein Bug in diesem Code. Der
// Typparameter S haelt trotzdem die Korrelation zwischen `s` und dem
// geschriebenen Wert exakt — nur die Zielseite braucht die Nachhilfe.
async function ladeInSammlung<S extends Sammlung>(ziel: Partial<ExportSammlungen>, s: S): Promise<void> {
  (ziel as Record<Sammlung, unknown>)[s] = await alle(s);
}

/** Ein JSON-Objekt mit allen Sammlungen. Liest ueber ablage.alle() — validiert also denselben Bestand, der auch beim Lesen im Betrieb geprueft wuerde. */
export async function exportiere(): Promise<ExportDatei> {
  const sammlungen: Partial<ExportSammlungen> = {};
  for (const s of SAMMLUNGEN) {
    await ladeInSammlung(sammlungen, s);
  }
  return { schemaVersion: EXPORT_SCHEMA_VERSION, erzeugtAm: Date.now(), sammlungen: sammlungen as ExportSammlungen };
}

const AUSSENSCHEMA = z.object({
  schemaVersion: z.number().int().positive(),
  erzeugtAm: z.number().int().nonnegative(),
  sammlungen: z.record(z.string(), z.array(z.unknown())),
});

export interface ImportEinzelfehler {
  readonly sammlung: Sammlung;
  readonly index: number;
  readonly ursache: ZodError;
}

export class ImportFehler extends Error {
  constructor(public readonly einzelfehler: readonly ImportEinzelfehler[]) {
    super(
      `Import abgelehnt: ${einzelfehler.length} Datensatz/Datensätze entsprechen nicht dem Schema — ` +
        einzelfehler.map((e) => `${e.sammlung}[${e.index}]`).join(', '),
    );
    this.name = 'ImportFehler';
  }
}

/**
 * Validiert die komplette Datei, BEVOR irgendetwas geschrieben wird, und
 * schreibt dann in einer Transaktion ueber alle betroffenen Stores. Ein
 * halb eingespieltes Backup waere schlimmer als ein abgelehntes — deshalb
 * kein Store wird angefasst, solange auch nur ein Datensatz nicht passt.
 */
/** Siehe ladeInSammlung oben — derselbe Grund fuer die generische Huelle statt einer Schleife ueber die Union. */
function pruefeSammlung<S extends Sammlung>(
  ziel: Partial<ExportSammlungen>,
  einzelfehler: ImportEinzelfehler[],
  sammlung: S,
  roh: readonly unknown[],
): void {
  const schema = SCHEMA_FUER[sammlung];
  const eintraege: SammlungWert[S][] = [];
  roh.forEach((eintrag, index) => {
    const ergebnis = schema.safeParse(eintrag);
    if (!ergebnis.success) {
      einzelfehler.push({ sammlung, index, ursache: ergebnis.error });
    } else {
      eintraege.push(ergebnis.data);
    }
  });
  (ziel as Record<Sammlung, unknown>)[sammlung] = eintraege;
}

/**
 * Bringt eine aeltere Datei auf den heutigen Stand, bevor sie geprueft wird.
 * Eine Datei von heute geht unveraendert durch. `kontext` sind die Stamm-
 * daten zur Zeit der Datei (fuer v2), `heute` die dieses Geraets (fuer v4).
 */
export function aufAktuellenStand(
  aussen: z.infer<typeof AUSSENSCHEMA>,
  kontext: Record<string, unknown[]> = {},
  heute: Record<string, unknown[]> = {},
): {
  aussen: z.infer<typeof AUSSENSCHEMA>;
  bericht?: UmstellungsBericht;
} {
  if (aussen.schemaVersion >= EXPORT_SCHEMA_VERSION) return { aussen };
  let sammlungenAussen = aussen.sammlungen;
  let bericht: UmstellungsBericht | undefined;
  if (aussen.schemaVersion < SCHEMA_VERSION_V2) {
    // Eine Datei ohne Geraete (der Beispielbestand, eine Teilsicherung) wird
    // gegen die Geraete dieses Geraets umgestellt — sonst wuesste die
    // Umstellung nicht, wie die Zubereitung eines Rezepts heisst.
    const v2 = stelleAufV2({ ...kontext, ...aussen.sammlungen });
    bericht = v2.bericht;
    const zurueck: Record<string, unknown[]> = {};
    for (const [name, eintraege] of Object.entries(v2.sammlungen)) {
      if (name in aussen.sammlungen || name === 'profil' || name === 'kaffee') zurueck[name] = eintraege;
    }
    sammlungenAussen = zurueck;
  }
  // E4: „sehr gut“ wird „Passt“ mit Stern. Beruehrt nur Shots und den
  // Datenstand, ergaenzt keine Sammlung.
  const v3 = stelleAufV3(sammlungenAussen).sammlungen;
  // E7: alte Pour-Over-Shots bekommen ihr Getraenk.
  const v4 = stelleAufV4(v3, heute).sammlungen;
  return { aussen: { ...aussen, schemaVersion: EXPORT_SCHEMA_VERSION, sammlungen: v4 }, bericht };
}

/** Was die Umstellung einer alten Datei aus diesem Geraet wissen muss. */
const KONTEXT_SAMMLUNGEN = ['setup', 'muehle', 'bruehgeraet', 'getraenk'] as const;

function pruefeSammlungen(roh: z.infer<typeof AUSSENSCHEMA>): Partial<ExportSammlungen> {
  const { aussen } = aufAktuellenStand(roh);
  const einzelfehler: ImportEinzelfehler[] = [];
  const geparst: Partial<ExportSammlungen> = {};
  for (const sammlung of SAMMLUNGEN) {
    pruefeSammlung(geparst, einzelfehler, sammlung, aussen.sammlungen[sammlung] ?? []);
  }
  if (einzelfehler.length > 0) throw new ImportFehler(einzelfehler);
  return geparst;
}

/**
 * Prueft eine Datei vollstaendig, ohne zu schreiben, und nennt, was drin ist
 * — fuer die Rueckfrage vor dem Import (Audit F-07). Wirft wie importiere().
 */
export function pruefeImport(datei: unknown): { erzeugtAm: number; shots: number; kaffees: number } {
  const aussen = AUSSENSCHEMA.parse(datei);
  const geparst = pruefeSammlungen(aussen);
  return { erzeugtAm: aussen.erzeugtAm, shots: geparst.shot?.length ?? 0, kaffees: geparst.kaffee?.length ?? 0 };
}

/**
 * Wie die Datei auf den Bestand trifft:
 *
 * - `ueberschreiben` (bisheriges Verhalten, Vorgabe): jeder Datensatz der
 *   Datei ersetzt den mit derselben Id, alles andere bleibt.
 * - `ersetzen`: danach liegt in jeder Sammlung, die die Datei mitbringt,
 *   genau das, was in der Datei steht — auch Geloeschtes bleibt geloescht
 *   (Audit F-14, F-07). Sammlungen, die eine aeltere Datei noch gar nicht
 *   kannte, bleiben unangetastet: ueber sie sagt die Datei nichts.
 * - `ergaenzen`: was hier fehlt, kommt dazu; gibt es einen Datensatz auf
 *   beiden Seiten, gewinnt der mit dem neueren `ts`, bei Gleichstand oder
 *   ohne `ts` der auf diesem Geraet (Audit F-07). Grenze: `ts` ist bei den
 *   meisten Datensaetzen der Entstehungszeitpunkt, kein Aenderungszeitpunkt.
 */
export type ImportModus = 'ueberschreiben' | 'ersetzen' | 'ergaenzen';

export async function importiere(datei: unknown, optionen: { modus?: ImportModus } = {}): Promise<void> {
  const modus = optionen.modus ?? 'ueberschreiben';
  const aussen = AUSSENSCHEMA.parse(datei); // wirft ZodError bei kaputter Grundstruktur — bewusst ungefangen, das ist ein Programmierfehler des Aufrufers, kein erwarteter Fall

  const kontext: Record<string, unknown[]> = {};
  if (aussen.schemaVersion < SCHEMA_VERSION_V2) {
    for (const name of KONTEXT_SAMMLUNGEN) {
      if (name in aussen.sammlungen) continue;
      const hier = (await alle(name)) as unknown[];
      // Muehlen und Zubereitungen gelten so, wie sie zur Zeit der Datei
      // aussahen (Stamm vor E2), ergaenzt um eigene dieses Geraets — die
      // umgestellten Stammgeraete hier wuerden der Umstellung vorgaukeln,
      // der Geraetepark sei schon neu (migration/v2.ts::STAMM_V1).
      if (name === 'muehle' || name === 'setup') {
        const stamm = STAMM_V1[name];
        const stammIds = new Set(stamm.map((e) => e['id']));
        const stammHeute = new Set(name === 'muehle' ? ['muehle-c5-pro'] : []);
        kontext[name] = [
          ...stamm,
          ...hier.filter((e) => !stammIds.has((e as { id: string }).id) && !stammHeute.has((e as { id: string }).id)),
        ];
      } else {
        kontext[name] = hier;
      }
    }
  }
  const heute: Record<string, unknown[]> = {};
  if (aussen.schemaVersion < EXPORT_SCHEMA_VERSION) {
    for (const name of ['getraenk', 'profil', 'setup', 'bruehgeraet'] as const) heute[name] = (await alle(name)) as unknown[];
  }
  const umgestellt = aufAktuellenStand(aussen, kontext, heute).aussen;
  const geparst = pruefeSammlungen(umgestellt);

  const db = await oeffneDB();
  const tx = db.transaction(SAMMLUNGEN, 'readwrite');
  // Nach der Umstellung, denn sie kann Sammlungen ergaenzen (Rezepte).
  const vorhandenInDatei = new Set(Object.keys(umgestellt.sammlungen));
  const arbeit: Promise<unknown>[] = [];
  for (const sammlung of SAMMLUNGEN) {
    const eintraege = geparst[sammlung] ?? [];
    if (modus === 'ersetzen' && vorhandenInDatei.has(sammlung)) {
      arbeit.push(tx.objectStore(sammlung).clear(), ...schreibeAlle(tx, sammlung, eintraege));
    } else if (modus === 'ergaenzen') {
      arbeit.push(ergaenzeSammlung(tx, sammlung, eintraege));
    } else {
      arbeit.push(...schreibeAlle(tx, sammlung, eintraege));
    }
  }
  await Promise.all([...arbeit, tx.done]);
  aenderungMelden();
}

function zeitstempel(eintrag: unknown): number | undefined {
  const ts = (eintrag as { ts?: unknown }).ts;
  return typeof ts === 'number' ? ts : undefined;
}

/** `ergaenzen` fuer eine Sammlung: fehlt hier -> dazu; auf beiden Seiten -> der neuere `ts`, bei Gleichstand dieses Geraet. */
async function ergaenzeSammlung<S extends Sammlung>(
  tx: SchreibTransaktion,
  sammlung: S,
  eintraege: readonly SammlungWert[S][],
): Promise<void> {
  const store = tx.objectStore(sammlung);
  for (const eintrag of eintraege) {
    const hier = await store.get((eintrag as { id: string }).id);
    if (hier !== undefined) {
      const tsDatei = zeitstempel(eintrag);
      const tsHier = zeitstempel(hier);
      if (tsDatei === undefined || tsHier === undefined || tsDatei <= tsHier) continue;
    }
    await store.put(eintrag);
  }
}

type SchreibTransaktion = IDBPTransaction<BruehwerkSchema, typeof SAMMLUNGEN, 'readwrite'>;

/** Wieder die generische Huelle (siehe ladeInSammlung) statt eines Casts an store.put(). */
function schreibeAlle<S extends Sammlung>(
  tx: SchreibTransaktion,
  sammlung: S,
  eintraege: readonly SammlungWert[S][],
): Promise<string>[] {
  const store = tx.objectStore(sammlung);
  return eintraege.map((eintrag) => store.put(eintrag));
}

// schreiben() bleibt fuer Einzelschreibvorgaenge importiert nutzbar, falls
// spaeter ein selektiver Wiederherstellungspfad gebraucht wird.
export { schreiben as _schreibenEinzeln };
