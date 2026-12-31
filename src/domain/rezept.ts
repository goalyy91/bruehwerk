/**
 * Rezepte und Zubereitungen — E2 des Umbaus (docs/umbau/lastenheft-e2-e3.md).
 *
 * In der Oberflaeche heisst ein Setup **Zubereitung** und ein Profil
 * **Rezept**; intern bleiben die Namen, damit keine Id wechselt. Diese Datei
 * rechnet nur: Namen, wirksame Geraete, Startwerte, Begriffe je Muehle,
 * Blend-Summe. Kein idb, kein Svelte (tests/schichten.test.ts).
 */
import { stufenJeZahl } from './mahlskala';
import { zahl, mitEinheit } from './zahl';
import { alsMinutenSekunden } from './zeit';

/** Das, was diese Datei von einem Rezept (Profil) wissen muss. */
export interface RezeptKern {
  readonly id: string;
  readonly kaffeeId: string;
  readonly setupId: string;
  readonly name?: string;
  readonly muehleId?: string;
  readonly bruehgeraetId?: string;
  readonly reihenfolge?: number;
  readonly standard?: boolean;
}

/** Das, was diese Datei von einer Zubereitung (Setup) wissen muss. */
export interface ZubereitungKern {
  readonly id: string;
  readonly name: string;
  readonly muehleId: string;
  readonly bruehgeraetId: string;
  readonly reihenfolge?: number;
}

export interface GeraetKern {
  readonly id: string;
  readonly name: string;
  readonly kurzname?: string;
}

export type SkalaTyp = 'numerisch' | 'klicks';
export type BruehTyp = 'espresso' | 'moka' | 'pourover' | 'coldbrew';

export const BRUEHTYP_LABEL: Readonly<Record<BruehTyp, string>> = {
  espresso: 'Espresso',
  moka: 'Moka',
  pourover: 'Pour Over',
  coldbrew: 'Cold Brew',
};

/** Ein Rezept ohne eigenen Namen heisst wie seine Zubereitung (Lastenheft 2). */
export function rezeptName(rezept: Pick<RezeptKern, 'name'>, zubereitung: Pick<ZubereitungKern, 'name'> | undefined): string {
  return rezept.name ?? zubereitung?.name ?? 'Rezept';
}

export function istVariante(rezept: Pick<RezeptKern, 'name'>): boolean {
  return rezept.name !== undefined && rezept.name.trim() !== '';
}

/** Standard der Zubereitung, ausser das Rezept weicht ausdruecklich ab. */
export function wirksameGeraete(
  rezept: Pick<RezeptKern, 'muehleId' | 'bruehgeraetId'>,
  zubereitung: Pick<ZubereitungKern, 'muehleId' | 'bruehgeraetId'> | undefined,
): { muehleId: string | undefined; bruehgeraetId: string | undefined; muehleAbweichend: boolean; bruehgeraetAbweichend: boolean } {
  const muehleAbweichend = rezept.muehleId !== undefined && rezept.muehleId !== zubereitung?.muehleId;
  const bruehgeraetAbweichend = rezept.bruehgeraetId !== undefined && rezept.bruehgeraetId !== zubereitung?.bruehgeraetId;
  return {
    muehleId: muehleAbweichend ? rezept.muehleId : zubereitung?.muehleId,
    bruehgeraetId: bruehgeraetAbweichend ? rezept.bruehgeraetId : zubereitung?.bruehgeraetId,
    muehleAbweichend,
    bruehgeraetAbweichend,
  };
}

export function kurzname(geraet: GeraetKern | undefined): string {
  return geraet?.kurzname ?? geraet?.name ?? '?';
}

/**
 * Die Marke einer Rezeptzeile (Lastenheft 3.5): bei abweichendem Geraet das
 * Kuerzel der wirksamen Geraete („V60 · K6“), sonst bei einer Variante
 * „Variante“, sonst nichts.
 */
export function rezeptMarke(
  rezept: Pick<RezeptKern, 'name' | 'muehleId' | 'bruehgeraetId'>,
  zubereitung: ZubereitungKern | undefined,
  geraete: { muehlen: readonly GeraetKern[]; bruehgeraete: readonly GeraetKern[] },
): string | undefined {
  const w = wirksameGeraete(rezept, zubereitung);
  if (w.muehleAbweichend || w.bruehgeraetAbweichend) {
    const b = geraete.bruehgeraete.find((g) => g.id === w.bruehgeraetId);
    const m = geraete.muehlen.find((g) => g.id === w.muehleId);
    return `${kurzname(b)} · ${kurzname(m)}`;
  }
  return istVariante(rezept) ? 'Variante' : undefined;
}

/* ------------------------------------------------------------------ */
/* Begriffe und Einheiten folgen der Muehle (Lastenheft 3.4)           */
/* ------------------------------------------------------------------ */

export interface SkalaKern {
  readonly typ: SkalaTyp;
  readonly min: number;
  readonly max: number;
  readonly schritt: number;
  /** Nur Klickmuehlen: Stufen je Zahl, 3 = 15,0 · 15,1 · 15,2 · 16,0 (domain/mahlskala.ts). Fehlt = ganze Klicks. */
  readonly stufen?: number;
}

/** „Klicks“ an der Klickmuehle (K6), „Mahlgrad“ an der stufenlosen Skala (Sculptor). */
export function mahlLabel(typ: SkalaTyp | undefined): string {
  return typ === 'klicks' ? 'Klicks' : 'Mahlgrad';
}

/** Startbelegung einer neuen Muehle — bewusst weit, keine Herstellerangabe. */
const GRUNDSKALA: Readonly<Record<SkalaTyp, Omit<SkalaKern, 'typ'>>> = {
  numerisch: { min: 0, max: 10, schritt: 0.1 },
  klicks: { min: 0, max: 200, schritt: 1 },
};

export function grundskala<T extends SkalaTyp>(typ: T): { typ: T; min: number; max: number; schritt: number } {
  return { typ, ...GRUNDSKALA[typ] };
}

/** Julians Klickmuehle: 15,0 · 15,1 · 15,2 · 16,0. */
export const STUFEN_VORGABE = 3;

/**
 * Raeumt eine Klickskala auf, die noch Werte der Dezimalskala traegt (Julian,
 * 31.12.2026: „Die Klickzahl laesst sich nicht durch Plus und Minus
 * veraendern“). Wer eine Muehle neu anlegte und auf „Klicks“ stellte, behielt
 * Schritt 0,1 und Maximum 10: jeder Schritt wurde auf den alten Klick
 * zurueckgerundet. Ein Schritt unter 1 heisst an einer Klickmuehle, dass es
 * zwischen den Zahlen Stufen gibt. Eine Dezimalskala bleibt, wie sie ist.
 */
export function skalaBereinigt<T extends SkalaKern>(skala: T): T {
  if (skala.typ !== 'klicks') return skala;
  const schritt = Math.max(1, Math.round(skala.schritt));
  const { min, max } = skala.max <= GRUNDSKALA.numerisch.max ? GRUNDSKALA.klicks : skala;
  const stufen = skala.stufen ?? (skala.schritt < 1 ? STUFEN_VORGABE : undefined);
  if (schritt === skala.schritt && min === skala.min && max === skala.max && stufen === skala.stufen) return skala;
  return { ...skala, min, max, schritt, ...(stufen !== undefined ? { stufen } : {}) };
}

/** Nachkommastellen der Skala: ganze Klicks 0, Klicks mit Stufen 1, sonst so fein wie die Schrittweite (0,05 → 2). */
export function mahlStellen(skala: Pick<SkalaKern, 'typ' | 'schritt' | 'stufen'> | undefined): number {
  if (stufenJeZahl(skala) > 1) return 1;
  if (!skala || skala.typ === 'klicks') return 0;
  return String(skala.schritt).split('.')[1]?.length ?? 0;
}

/** „2,55“, „65 Klicks“ bzw. „15,0 Klicks“ — immer mit den Stellen der Skala. */
export function mahlText(mg: number, skala: Pick<SkalaKern, 'typ' | 'schritt' | 'stufen'> | undefined, mitWort = false): string {
  const text = zahl(mg, { stellen: mahlStellen(skala), fest: skala?.typ !== 'klicks' || stufenJeZahl(skala) > 1 });
  return mitWort && skala?.typ === 'klicks' ? `${text} Klicks` : text;
}

/**
 * Diagnose- und Empfehlungstexte sprechen vom Mahlgrad. An einer Klickmuehle
 * heisst feiner „weniger Klicks“ — dieselbe Regel, das Wort der Muehle.
 */
export function fuerMuehle(text: string, typ: SkalaTyp | undefined): string {
  if (typ !== 'klicks') return text;
  return text
    .replace(/Mahlgrad feiner/g, 'weniger Klicks (feiner)')
    .replace(/Mahlgrad gröber/g, 'mehr Klicks (gröber)')
    .replace(/Mahlgradwechsel/g, 'Klickwechsel')
    .replace(/Mahlgrad lassen/g, 'Klicks lassen')
    .replace(/Mahlgrad/g, 'Klicks');
}

/* ------------------------------------------------------------------ */
/* Zielwerte in einer Zeile (Rezeptliste)                              */
/* ------------------------------------------------------------------ */

export interface ZielKern {
  readonly input: number;
  readonly mg: number;
  readonly output: number;
  readonly zeit: number;
  readonly pre?: number;
  readonly kt?: number;
  readonly rpm?: number;
  readonly temperatur?: number;
}

/** Zeit wie man sie liest: „30 s“, „3:00“, „16 h“. */
export function zeitText(sekunden: number): string {
  if (sekunden >= 3600) return mitEinheit(sekunden / 3600, 'h', { stellen: 1 });
  if (sekunden >= 120) return alsMinutenSekunden(sekunden);
  return mitEinheit(sekunden, 's', { stellen: 0 });
}

/** „18 g → 36 g · 0:30 · 2,55“ — Output vor Zeit (K5), Mahlgrad bzw. Klicks zuletzt. */
export function zielZeile(ziel: ZielKern, skala: Pick<SkalaKern, 'typ' | 'schritt'> | undefined): string {
  return [
    `${mitEinheit(ziel.input, 'g', { stellen: 1 })} → ${mitEinheit(ziel.output, 'g', { stellen: 1 })}`,
    zeitText(ziel.zeit),
    mahlText(ziel.mg, skala, true),
  ].join(' · ');
}

/* ------------------------------------------------------------------ */
/* Startwerte (Lastenheft 3.2, Audit F-12)                             */
/* ------------------------------------------------------------------ */

export interface StartKandidat {
  readonly rezeptId: string;
  readonly setupId: string;
  readonly ziel: ZielKern;
  /** Roestgrad des Kaffees, zu dem das Rezept gehoert (1–5). */
  readonly roestgrad?: number;
  /** Juengster Shot dieses Rezepts, sonst undefined. */
  readonly zuletztGenutzt?: number;
}

/**
 * Das aehnlichste bisherige Rezept derselben Zubereitung: gleiche
 * Zubereitung, dann der naechste Roestgrad (unbekannt zaehlt als weit weg),
 * dann zuletzt genutzt. Rezepte ohne einen einzigen Shot sind selbst nur
 * Startwerte und taugen nicht als Quelle.
 */
export function aehnlichstesRezept(
  setupId: string,
  roestgrad: number | undefined,
  kandidaten: readonly StartKandidat[],
): StartKandidat | undefined {
  const abstand = (k: StartKandidat) =>
    roestgrad === undefined || k.roestgrad === undefined ? 2.5 : Math.abs(k.roestgrad - roestgrad);
  return kandidaten
    .filter((k) => k.setupId === setupId && k.zuletztGenutzt !== undefined)
    .sort((a, b) => abstand(a) - abstand(b) || (b.zuletztGenutzt ?? 0) - (a.zuletztGenutzt ?? 0))[0];
}

export interface ZubereitungStart {
  readonly typ: BruehTyp | undefined;
  readonly startwerte?: Partial<ZielKern>;
  readonly skala?: SkalaKern;
  readonly ktEinstellbar?: boolean;
  /** Juengster eingestellter Mahlgrad an derselben Muehle, falls es einen gibt. */
  readonly letzterMahlgrad?: number;
  /** Kesselwerte der Temperatur-Referenz, fuer die Mitte. */
  readonly ktReferenz?: readonly number[];
}

/** Gattungswerte je Bruehgeraet — nur der Rueckfall, wenn die Zubereitung selbst keine traegt. */
const GATTUNG: Readonly<Record<BruehTyp, Omit<ZielKern, 'mg'>>> = {
  espresso: { input: 18, output: 36, zeit: 30 },
  pourover: { input: 15, output: 250, zeit: 180, temperatur: 94 },
  moka: { input: 15, output: 60, zeit: 180 },
  coldbrew: { input: 60, output: 900, zeit: 16 * 3600 },
};

function aufSchritt(wert: number, schritt: number): number {
  return Number((Math.round(wert / schritt) * schritt).toFixed(4));
}

/**
 * Startwerte aus der Zubereitung — nie 0 (Audit F-12). Reihenfolge je Wert:
 * was die Zubereitung selbst traegt, sonst die Gattung des Bruehgeraets;
 * beim Mahlgrad der juengste an derselben Muehle, sonst die Mitte der Skala.
 */
export function startwerteAusZubereitung(z: ZubereitungStart): ZielKern {
  const gattung = GATTUNG[z.typ ?? 'espresso'];
  const s = z.startwerte ?? {};
  const skala = z.skala;
  const mittelMg = skala ? aufSchritt((skala.min + skala.max) / 2, skala.schritt) : 1;
  const mg = s.mg ?? z.letzterMahlgrad ?? mittelMg;
  const kt =
    s.kt ??
    (z.ktEinstellbar
      ? z.ktReferenz && z.ktReferenz.length > 0
        ? z.ktReferenz[Math.floor(z.ktReferenz.length / 2)]
        : 120
      : undefined);
  const ziel: ZielKern = {
    input: s.input ?? gattung.input,
    mg: mg === 0 ? (skala?.schritt ?? 1) : mg,
    output: s.output ?? gattung.output,
    zeit: s.zeit ?? gattung.zeit,
    ...(s.pre !== undefined ? { pre: s.pre } : {}),
    ...(kt !== undefined ? { kt } : {}),
    ...((s.temperatur ?? gattung.temperatur) !== undefined ? { temperatur: s.temperatur ?? gattung.temperatur } : {}),
  };
  return ziel;
}

/* ------------------------------------------------------------------ */
/* Blend (Lastenheft 3.8)                                              */
/* ------------------------------------------------------------------ */

/** „Summe 100 %“, „fehlen 5 %“, „5 % zu viel“ — oder nichts, solange kein Anteil eingetragen ist. */
export function komponentenSumme(anteile: readonly (number | undefined)[]): { summe: number; satz: string; stimmt: boolean } | undefined {
  const gesetzt = anteile.filter((a): a is number => a !== undefined);
  if (gesetzt.length === 0) return undefined;
  const summe = Number(gesetzt.reduce((a, b) => a + b, 0).toFixed(1));
  if (Math.abs(summe - 100) < 1e-9) return { summe, satz: 'Summe 100\u00a0%', stimmt: true };
  if (summe < 100) return { summe, satz: `fehlen ${zahl(100 - summe, { stellen: 1 })}\u00a0%`, stimmt: false };
  return { summe, satz: `${zahl(summe - 100, { stellen: 1 })}\u00a0% zu viel`, stimmt: false };
}

/* ------------------------------------------------------------------ */
/* Umstellung: ist dieser Profilname nur der Name der Zubereitung?      */
/* ------------------------------------------------------------------ */

function normal(text: string): string {
  return text.trim().toLocaleLowerCase('de');
}

/**
 * Lastenheft 5: „Profilname = Name der Zubereitung → kein eigener Name.“
 * Als gleich gilt: der ganze Name der Zubereitung, ein Abschnitt davon
 * („Espresso“ in „Espresso · Sculptor · Mozzafiato“, „V60“ in „Pour Over ·
 * Sculptor · V60“) oder das Wort fuer die Art des Bruehgeraets („Moka“).
 */
export function istZubereitungsName(name: string, zubereitungName: string, typ: BruehTyp | undefined): boolean {
  const n = normal(name);
  if (n === '') return true;
  if (n === normal(zubereitungName)) return true;
  if (zubereitungName.split('·').some((teil) => normal(teil) === n)) return true;
  return typ !== undefined && n === normal(BRUEHTYP_LABEL[typ]);
}
