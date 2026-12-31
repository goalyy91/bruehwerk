/**
 * Dial-in-Vorschlag — Lastenheft E4, Abschnitt 4.1.
 *
 * Reine Rechnerei, ohne Netz und ohne Datenbank: aus dem Bestand wird der
 * Kontext gebaut, der an die KI geht, und eine Antwort der KI wird hier
 * geprueft, gerundet und in dieselbe Form gebracht wie ein Vorschlag des
 * Regelwerks. Wer den Vorschlag anzeigt, muss nicht wissen, woher er kommt —
 * ausser fuer die Kennzeichnung „Regelwerk“.
 *
 * Eigene Typen statt Importe aus daten/schema (Schichtenregel, siehe
 * diagnose.ts): die Bildschirme reichen die Datensaetze herein, die passen
 * strukturell.
 */
import type { DialinAntwort, KiParameter } from './antworten';
import { KI_PARAMETER } from './antworten';
import { altersTage } from '../vorrat';
import { passte, sucheAufNeuerPackung } from '../packung';
import { pruefeSpielraum, type Spielraum } from '../spielraum';
import { zahl } from '../zahl';
import { aufStufe, stufenBeispiel, stufenJeZahl } from '../mahlskala';
import { mahlText } from '../rezept';
import { MODELL_INFO, istModell } from './modelle';
import type { Diagnose } from '../diagnose';

/* ------------------------------------------------------------------ */
/* Eingaben                                                            */
/* ------------------------------------------------------------------ */

export type Richtung = 'hoeher-groeber' | 'hoeher-feiner';

export interface MuehleKern {
  readonly name: string;
  readonly skala: { readonly typ: 'numerisch' | 'klicks'; readonly min: number; readonly max: number; readonly schritt: number; readonly stufen?: number };
  readonly rpmEinstellbar: boolean;
  readonly rpmBereich?: { readonly min: number; readonly max: number; readonly schritt: number };
  /** Fehlt: hoeher = groeber (alle Muehlen im Bestand). */
  readonly richtung?: Richtung;
}

export interface MaschineKern {
  readonly name: string;
  readonly typ: 'espresso' | 'moka' | 'pourover' | 'coldbrew';
  readonly ktEinstellbar: boolean;
  readonly fuehrungswert: 'output' | 'durchlaufzeit' | null;
}

export interface Werte {
  readonly input: number;
  readonly mg: number;
  readonly output: number;
  readonly zeit: number;
  readonly pre?: number;
  readonly kt?: number;
  readonly rpm?: number;
}

export interface KaffeeKern {
  readonly name: string;
  readonly roester: string;
  readonly art: 'single' | 'blend';
  readonly herkunft: readonly string[];
  readonly varietaet?: string;
  readonly aufbereitung?: string;
  readonly botanik?: { readonly arabicaProzent: number; readonly robustaProzent: number };
  readonly roestgrad?: number;
  readonly roestgradRoester?: string;
  readonly entkoffeiniert: boolean;
  readonly erkenntnisse: readonly { readonly ts: number; readonly text: string }[];
  readonly komponenten?: readonly { readonly herkunft: string; readonly aufbereitung?: string; readonly anteil?: number }[];
}

export interface PackungKern {
  readonly roestdatum: number;
  readonly eingefroren: boolean;
}

export interface RezeptKern {
  readonly name: string;
  readonly ziel: Werte;
  readonly spielraum: Spielraum;
  readonly modus: 'dialin' | 'eingefahren';
}

export interface VorschlagSpur {
  readonly diagnose: string;
  readonly zustand: 'offen' | 'uebernommen' | 'abgelehnt';
  readonly aenderungen?: readonly { readonly parameter: string; readonly alt?: number; readonly neu?: number }[];
  readonly parameter?: string;
  readonly alt?: number;
  readonly neu?: number;
  readonly handgriff?: string;
  readonly quelle?: 'regel' | 'llm';
}

export interface ShotKern {
  readonly ts: number;
  readonly ist: Werte;
  /** Gemessene Felder, die beim Loggen unberuehrt im Feld standen (seit E4 erfasst). */
  readonly vorausgefuellt?: readonly string[];
  readonly istHerkunft?: Readonly<Record<string, string>>;
  readonly urteil: string;
  readonly stern?: boolean;
  readonly befunde: readonly { readonly label: string; readonly staerke: string }[];
  readonly notiz?: string;
  readonly vorschlag?: VorschlagSpur;
  /** E7 — auf welcher Packung und mit welcher Mühle. Die Ids bleiben hier, an die KI geht nur eine Nummer. */
  readonly packungId?: string;
  readonly muehleId?: string;
}

export interface DialinEingabe {
  readonly jetzt: number;
  readonly kaffee: KaffeeKern;
  readonly packung?: PackungKern;
  /** E7 — alle Packungen dieses Kaffees, für den Packungswechsel. */
  readonly packungen?: readonly (PackungKern & { readonly id: string })[];
  readonly rezept: RezeptKern;
  readonly zubereitung: string;
  readonly muehle?: MuehleKern;
  readonly maschine?: MaschineKern;
  /** Alle Shots dieses Rezepts, beliebige Reihenfolge — gekuerzt wird hier. */
  readonly shots: readonly ShotKern[];
}

/** Lastenheft 4.1: die letzten 15 Shots dieses Rezepts. */
export const SHOTS_IM_KONTEXT = 15;

const URTEIL_WORT: Readonly<Record<string, string>> = {
  daneben: 'Daneben',
  okay: 'Passt',
  'sehr gut': 'Passt',
  referenz: 'Passt',
  offen: 'nicht bewertet',
};

const GEMESSEN = ['output', 'zeit', 'pre'] as const;

/**
 * Welche gemessenen Werte eines Shots nur vorausgefuellt waren. Seit E4
 * haelt die Erfassung das fest; aeltere Shots kennen es nicht — dort gilt
 * ein Wert, der genau dem heutigen Ziel entspricht, als „vermutlich
 * vorausgefuellt“ (im Blindtest war genau diese Unterscheidung entscheidend).
 */
export function vorausgefuellteWerte(shot: ShotKern, ziel: Werte): { felder: string[]; sicher: boolean } {
  if (shot.vorausgefuellt) return { felder: [...shot.vorausgefuellt], sicher: true };
  const felder = GEMESSEN.filter((f) => shot.ist[f] !== undefined && shot.ist[f] === ziel[f]);
  return { felder, sicher: false };
}

function werteText(w: Werte): Record<string, number> {
  const aus: Record<string, number> = { input: w.input, mg: w.mg, output: w.output, zeit: w.zeit };
  if (w.pre !== undefined) aus['pre'] = w.pre;
  if (w.kt !== undefined) aus['kt'] = w.kt;
  if (w.rpm !== undefined) aus['rpm'] = w.rpm;
  return aus;
}

function vorschlagText(v: VorschlagSpur): Record<string, unknown> {
  const aenderungen =
    v.aenderungen ?? (v.parameter ? [{ parameter: v.parameter, alt: v.alt, neu: v.neu }] : []);
  return {
    diagnose: v.diagnose,
    aenderungen,
    ...(v.handgriff ? { handgriff: v.handgriff } : {}),
    von: v.quelle === 'llm' ? 'KI' : 'Regelwerk',
    zustand: v.zustand === 'uebernommen' ? 'übernommen' : v.zustand === 'abgelehnt' ? 'abgelehnt' : 'offen',
  };
}

/** So viele Packungen gehen höchstens mit — ältere sagen über die aktuelle nichts mehr. */
const PACKUNGEN_IM_KONTEXT = 4;

/**
 * E7, Punkt 6: was ein Packungswechsel ist und was er letztes Mal verlangt
 * hat. Packungen heißen im Kontext „1, 2, 3“ in der Reihenfolge ihrer ersten
 * Nutzung mit diesem Rezept; dieselbe Nummer steht an jedem Shot.
 */
function packungsKontext(e: DialinEingabe): { felder: Record<string, unknown>; nummer: (s: ShotKern) => number | undefined } {
  const shots = [...e.shots].sort((a, b) => a.ts - b.ts);
  const ids = [...new Set(shots.map((s) => s.packungId))].filter((id): id is string => !!e.packungen?.some((p) => p.id === id));
  const nummer = (s: ShotKern) => (s.packungId && ids.includes(s.packungId) ? ids.indexOf(s.packungId) + 1 : undefined);
  const letzter = shots.at(-1);
  if (!letzter?.packungId || !ids.includes(letzter.packungId)) return { felder: {}, nummer };

  const kerne = shots.flatMap((s) => (s.packungId ? [{ ts: s.ts, chargeId: s.packungId, urteil: s.urteil, mg: s.ist.mg }] : []));
  const ersterHier = shots.findIndex((s) => s.packungId === letzter.packungId);
  const davor = shots[ersterHier - 1];
  const vorige = davor && e.packungen?.find((p) => p.id === davor.packungId);
  const letzterAuf = (id: string) => shots.filter((s) => s.packungId === id).at(-1)!;
  return {
    nummer,
    felder: {
      packungswechsel: sucheAufNeuerPackung(kerne, { ts: letzter.ts, chargeId: letzter.packungId }, e.packungen ?? []) ? 'ja' : 'nein',
      ...(vorige ? { vorigePackung: { nr: nummer(davor)!, roestalterBeimLetztenShotTage: altersTage(vorige.roestdatum, letzterAuf(vorige.id).ts) } } : {}),
      packungen: ids.slice(-PACKUNGEN_IM_KONTEXT).map((id) => {
        // Nur dieselbe Mühle: 3,7 am Sculptor und 65 Klicks sind nicht vergleichbar.
        const passender = shots.filter((s) => s.packungId === id && passte(s.urteil) && s.muehleId === letzter.muehleId).at(-1);
        return {
          nr: ids.indexOf(id) + 1,
          ...(id === letzter.packungId ? { aktuell: true } : {}),
          letzterPassenderMahlgrad: passender?.ist.mg ?? 'noch keiner',
        };
      }),
    },
  };
}

/** Schrittweite fuer das Modell; bei Stufen das Beispiel, sonst laese es 15.2 als Dezimalzahl. */
export function schrittweiteText(s: MuehleKern['skala']): number | string {
  const stufen = stufenJeZahl(s);
  return stufen > 1 ? `${stufen} Stufen je Zahl, keine Dezimalzahl: ${stufenBeispiel(stufen)}` : s.schritt;
}

/**
 * Der Kontext an das Modell (Lastenheft 4.1). Keine Personennamen, keine
 * Aromaschul-Daten (Abschnitt 9) — die Eingabe kennt beides gar nicht.
 */
export function baueDialinKontext(e: DialinEingabe): Record<string, unknown> {
  const shots = [...e.shots].sort((a, b) => a.ts - b.ts).slice(-SHOTS_IM_KONTEXT);
  const k = e.kaffee;
  const packungen = packungsKontext(e);
  return {
    kaffee: {
      name: k.name,
      roester: k.roester,
      art: k.art === 'blend' ? 'Blend' : 'Single Origin',
      herkunft: k.herkunft,
      ...(k.komponenten && k.komponenten.length > 0 ? { komponenten: k.komponenten } : {}),
      ...(k.varietaet ? { varietaet: k.varietaet } : {}),
      ...(k.aufbereitung ? { aufbereitung: k.aufbereitung } : {}),
      ...(k.botanik ? { arabica: `${k.botanik.arabicaProzent} %`, robusta: `${k.botanik.robustaProzent} %` } : {}),
      ...(k.roestgrad ? { roestgrad: `${k.roestgrad} von 5 (1 hell, 5 dunkel)` } : {}),
      ...(k.roestgradRoester ? { roestgradLautRoester: k.roestgradRoester } : {}),
      entkoffeiniert: k.entkoffeiniert,
      erkenntnisse: k.erkenntnisse.map((x) => x.text),
    },
    ...(e.packung
      ? {
          packung: {
            roestdatumVorTagen: altersTage(e.packung.roestdatum, e.jetzt),
            eingefroren: e.packung.eingefroren,
          },
        }
      : {}),
    ...packungen.felder,
    rezept: {
      name: e.rezept.name,
      zubereitung: e.zubereitung,
      modus: e.rezept.modus === 'dialin' ? 'im Dial-in' : 'eingestellt',
      ziel: werteText(e.rezept.ziel),
      spielraum: {
        output: `± ${zahl(e.rezept.spielraum.output)} g`,
        [e.maschine?.fuehrungswert === 'durchlaufzeit' ? 'durchlaufzeit' : 'zeit']: `± ${zahl(
          e.maschine?.fuehrungswert === 'durchlaufzeit' ? e.rezept.spielraum.durchlaufzeit : e.rezept.spielraum.zeit,
        )} s`,
      },
    },
    ...(e.muehle
      ? {
          muehle: {
            name: e.muehle.name,
            skala: e.muehle.skala.typ === 'klicks' ? 'Klicks' : 'Mahlgrad-Skala',
            min: e.muehle.skala.min,
            max: e.muehle.skala.max,
            schrittweite: schrittweiteText(e.muehle.skala),
            richtung: (e.muehle.richtung ?? 'hoeher-groeber') === 'hoeher-groeber' ? 'höher = gröber' : 'höher = feiner',
            drehzahl: e.muehle.rpmEinstellbar
              ? e.muehle.rpmBereich
                ? `einstellbar ${e.muehle.rpmBereich.min}–${e.muehle.rpmBereich.max} rpm`
                : 'einstellbar'
              : 'keine',
          },
        }
      : {}),
    ...(e.maschine
      ? {
          maschine: {
            name: e.maschine.name,
            art: e.maschine.typ,
            ...(e.maschine.ktEinstellbar
              ? { kessel: 'Wärmetauscher: kt ist Kesseltemperatur, Brühtemperatur grob Kessel − 27 K (geschätzt)' }
              : {}),
            fuehrungswert: e.maschine.fuehrungswert ?? 'keiner',
          },
        }
      : {}),
    shots: shots.map((s, i) => {
      const vor = vorausgefuellteWerte(s, e.rezept.ziel);
      const herkunft = Object.entries(s.istHerkunft ?? {})
        .filter(([, h]) => h !== 'gemessen')
        .map(([f, h]) => `${f}: ${h}`);
      return {
        nr: i + 1,
        vorTagen: Math.max(0, Math.floor((e.jetzt - s.ts) / 86_400_000)),
        ...(packungen.nummer(s) ? { packung: packungen.nummer(s) } : {}),
        werte: werteText(s.ist),
        ...(vor.felder.length > 0 ? { [vor.sicher ? 'vorausgefuellt' : 'vermutlichVorausgefuellt']: vor.felder } : {}),
        ...(herkunft.length > 0 ? { herkunft } : {}),
        urteil: URTEIL_WORT[s.urteil] ?? s.urteil,
        ...(s.stern || s.urteil === 'sehr gut' || s.urteil === 'referenz' ? { stern: true } : {}),
        ...(s.befunde.length > 0 ? { wasWarLos: s.befunde.map((b) => (b.staerke === 'deutlich' ? `${b.label} (deutlich)` : b.label)) } : {}),
        ...(s.notiz ? { notiz: s.notiz } : {}),
        ...(s.vorschlag ? { vorschlag: vorschlagText(s.vorschlag) } : {}),
      };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Antwort pruefen                                                     */
/* ------------------------------------------------------------------ */

export interface Aenderung {
  readonly parameter: KiParameter;
  readonly alt: number;
  readonly neu: number;
}

/** Ein Vorschlag, egal woher — so steht er am Shot und im Blatt. */
export interface DialinVorschlag {
  readonly quelle: 'regel' | 'llm';
  readonly diagnose: string;
  readonly aenderungen: readonly Aenderung[];
  readonly handgriff?: string;
  readonly begruendung?: string;
  readonly sicherheit?: 'hoch' | 'mittel' | 'niedrig';
  readonly regelId?: string;
  /** Nur Regelwerk: der Regeltext, fuer die Historie (Shot.vorschlag.empfehlungstext). */
  readonly regelText?: string;
}

export interface Rahmen {
  readonly ziel: Werte;
  readonly muehle?: MuehleKern;
  readonly maschine?: MaschineKern;
}

/** Feste Schrittweiten der Werte ausserhalb der Muehle. */
const SCHRITT: Readonly<Record<Exclude<KiParameter, 'mg' | 'rpm'>, number>> = {
  kt: 1,
  output: 0.1,
  input: 0.1,
  pre: 1,
};

/** Auf eine Stellung, die es an der Muehle gibt: Stufe (15,2 → 16,0) oder Schrittweite. */
export function mahlwertRunden(wert: number, s: MuehleKern['skala']): number {
  return stufenJeZahl(s) > 1 ? aufStufe(wert, s) : runde(wert, s.schritt, s.min);
}

function runde(wert: number, schritt: number, basis = 0): number {
  const r = basis + Math.round((wert - basis) / schritt) * schritt;
  return Math.round(r * 1000) / 1000;
}

export type Pruefung = { ok: true; vorschlag: DialinVorschlag } | { ok: false; grund: string };

/**
 * Lastenheft 4.1: hoechstens zwei Aenderungen, nur erlaubte Parameter, Werte
 * auf die Schrittweite gerundet, Werte ausserhalb der Skala verworfen —
 * dann gilt das Regelwerk. `alt` kommt immer aus dem Rezept, nie aus der
 * Antwort: das Modell kann sich verlesen, das Rezept nicht.
 */
export function pruefeDialinAntwort(antwort: DialinAntwort, rahmen: Rahmen): Pruefung {
  if (!antwort.diagnose.trim()) return { ok: false, grund: 'Diagnose fehlt' };
  if (antwort.aenderungen.length > 2) return { ok: false, grund: 'mehr als zwei Änderungen' };
  const gesehen = new Set<string>();
  const aenderungen: Aenderung[] = [];
  for (const a of antwort.aenderungen) {
    if (!KI_PARAMETER.includes(a.parameter)) return { ok: false, grund: `Parameter ${a.parameter} unbekannt` };
    if (gesehen.has(a.parameter)) return { ok: false, grund: `${a.parameter} doppelt` };
    gesehen.add(a.parameter);
    if (!Number.isFinite(a.neu)) return { ok: false, grund: `${a.parameter} ohne Zahl` };
    let neu: number;
    switch (a.parameter) {
      case 'mg': {
        const s = rahmen.muehle?.skala;
        if (!s) return { ok: false, grund: 'keine Mühle' };
        neu = mahlwertRunden(a.neu, s);
        if (neu < s.min - 1e-9 || neu > s.max + 1e-9) return { ok: false, grund: 'Mahlgrad außerhalb der Skala' };
        break;
      }
      case 'rpm': {
        const m = rahmen.muehle;
        if (!m?.rpmEinstellbar) return { ok: false, grund: 'Mühle ohne Drehzahl' };
        const b = m.rpmBereich;
        neu = runde(a.neu, b?.schritt ?? 1, b?.min ?? 0);
        if (b && (neu < b.min || neu > b.max)) return { ok: false, grund: 'Drehzahl außerhalb des Bereichs' };
        if (neu <= 0) return { ok: false, grund: 'Drehzahl nicht positiv' };
        break;
      }
      case 'kt':
        if (!rahmen.maschine?.ktEinstellbar) return { ok: false, grund: 'Maschine ohne Kessel' };
        neu = runde(a.neu, SCHRITT.kt);
        if (neu < 80 || neu > 140) return { ok: false, grund: 'Kesseltemperatur unplausibel' };
        break;
      case 'pre':
        if (rahmen.maschine?.typ !== 'espresso') return { ok: false, grund: 'Preinfusion nur am Siebträger' };
        neu = runde(a.neu, SCHRITT.pre);
        if (neu < 0 || neu > 60) return { ok: false, grund: 'Preinfusion unplausibel' };
        break;
      default:
        neu = runde(a.neu, SCHRITT[a.parameter]);
        if (neu <= 0) return { ok: false, grund: `${a.parameter} nicht positiv` };
    }
    const alt = rahmen.ziel[a.parameter] ?? 0;
    if (Math.abs(neu - alt) < 1e-9) continue; // gerundet keine Aenderung mehr
    aenderungen.push({ parameter: a.parameter, alt, neu });
  }
  const handgriff = antwort.handgriff?.trim() || undefined;
  if (aenderungen.length === 0 && !handgriff) return { ok: false, grund: 'weder Änderung noch Handgriff' };
  return {
    ok: true,
    vorschlag: {
      quelle: 'llm',
      diagnose: antwort.diagnose.trim(),
      aenderungen,
      handgriff,
      begruendung: antwort.begruendung.trim() || undefined,
      sicherheit: antwort.sicherheit,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Regelwerk in derselben Form                                         */
/* ------------------------------------------------------------------ */

/**
 * Ein Regelwerk-Vorschlag (domain/diagnose.ts) in der Form der KI-Antwort.
 * `neu` steht schon fest: gerechnet vom Ist des Shots (Audit F-06), nicht
 * vom Ziel.
 */
export function regelVorschlag(diagnose: Diagnose, alt: number | undefined, neu: number | undefined): DialinVorschlag {
  const parameter = diagnose.aenderung?.parameter;
  return {
    quelle: 'regel',
    regelId: diagnose.regelId,
    diagnose: diagnose.diagnose,
    aenderungen: parameter && alt !== undefined && neu !== undefined && alt !== neu ? [{ parameter, alt, neu }] : [],
    // Mit Aenderung sagt die grosse Zeile (`4,00 → 4,10`) schon alles; der
    // Regeltext („Mahlgrad feiner, Schrittweite nach Stärke“) waere nur die
    // Regel noch einmal in Worten. Ohne Aenderung ist er der Handgriff.
    handgriff: diagnose.aenderung ? undefined : diagnose.empfehlungstext,
    regelText: diagnose.empfehlungstext,
  };
}

/* ------------------------------------------------------------------ */
/* Worte                                                               */
/* ------------------------------------------------------------------ */

export const PARAMETER_NAME: Readonly<Record<KiParameter, string>> = {
  mg: 'Mahlgrad',
  kt: 'Kessel',
  output: 'Output',
  input: 'Input',
  pre: 'Preinfusion',
  rpm: 'Drehzahl',
};

export function parameterName(p: KiParameter, skalaTyp?: 'numerisch' | 'klicks'): string {
  return p === 'mg' && skalaTyp === 'klicks' ? 'Klicks' : PARAMETER_NAME[p];
}

/** „4,00 → 4,10“, „36 g → 38 g“, „93 °C“ — so steht die Aenderung gross im Blatt. */
export function wertText(p: KiParameter, wert: number, skala?: MuehleKern['skala']): string {
  switch (p) {
    case 'mg':
      if (skala?.typ === 'klicks') return mahlText(wert, skala);
      return zahl(wert, { stellen: nachkomma(skala?.schritt ?? 0.01), fest: true });
    case 'kt':
      return `${zahl(wert, { stellen: 0 })}\u00A0°C`;
    case 'output':
    case 'input':
      return `${zahl(wert, { stellen: 1 })}\u00A0g`;
    case 'pre':
      return `${zahl(wert, { stellen: 0 })}\u00A0s`;
    case 'rpm':
      return `${zahl(wert, { stellen: 0 })}\u00A0rpm`;
  }
}

function nachkomma(schritt: number): number {
  return String(schritt).split('.')[1]?.length ?? 0;
}

export function sicherheitWort(s: DialinVorschlag['sicherheit']): string | undefined {
  if (s === 'hoch') return 'sicher';
  if (s === 'mittel') return 'ziemlich sicher';
  if (s === 'niedrig') return 'unsicher';
  return undefined;
}

/**
 * Lastenheft 4.1, Bestaetigungskarte: „Nächster Shot startet mit Mahlgrad 4,10“.
 */
export function naechsterShotSatz(v: DialinVorschlag, skala?: MuehleKern['skala']): string | undefined {
  if (v.aenderungen.length === 0) return undefined;
  const teile = v.aenderungen.map((a) => `${parameterName(a.parameter, skala?.typ)} ${wertText(a.parameter, a.neu, skala)}`);
  return `Nächster Shot startet mit ${teile.join(' und ')}.`;
}

/**
 * Die schmale Zeile ueber dem naechsten Shot (Mockup `A-E4-Naechster`):
 * „Letzter Shot: 38 s, bitter. Mahlgrad deshalb auf 4,10.“
 */
export function warumZeile(
  letzter: {
    readonly ist: Werte;
    readonly befunde: readonly { readonly label: string }[];
    /** Stand die Zeit nur vorausgefuellt im Feld, ist sie keine Messung und bleibt weg. */
    readonly zeitVorausgefuellt?: boolean;
  },
  v: DialinVorschlag,
  skala?: MuehleKern['skala'],
  durchlaufzeit = false,
): string | undefined {
  if (v.aenderungen.length === 0) return undefined;
  const zeit = letzter.zeitVorausgefuellt
    ? undefined
    : durchlaufzeit
      ? `${Math.floor(letzter.ist.zeit / 60)}:${String(Math.round(letzter.ist.zeit % 60)).padStart(2, '0')}`
      : `${zahl(letzter.ist.zeit, { stellen: 0 })}\u00A0s`;
  const befund = letzter.befunde.map((b) => b.label.replace(/^zu /, '')).join(', ');
  const was = v.aenderungen.map((a) => `${parameterName(a.parameter, skala?.typ)} deshalb auf ${wertText(a.parameter, a.neu, skala)}`).join(', ');
  const teile = [zeit, befund].filter((t) => t);
  return teile.length > 0 ? `Letzter Shot: ${teile.join(', ')}. ${was}.` : `${was}.`;
}

/* ------------------------------------------------------------------ */
/* Dial-in beenden (Regel, keine KI)                                   */
/* ------------------------------------------------------------------ */

export interface EndeShot {
  readonly ts: number;
  readonly urteil: string;
  readonly ist: { readonly output: number; readonly zeit: number };
}

/**
 * Lastenheft 2: zwei Shots in Folge „Passt“ und im Spielraum → Frage
 * „Sitzt. Als Ausgangswert behalten?“. Nur im Dial-in. `abTs`: nach
 * „Weiter einstellen“ zaehlen erst Shots danach — sonst kaeme die Frage beim
 * naechsten Shot sofort wieder.
 */
export function dialinSitzt(
  shots: readonly EndeShot[],
  rezept: Pick<RezeptKern, 'ziel' | 'spielraum' | 'modus'>,
  fuehrungswert: 'output' | 'durchlaufzeit' | null | undefined,
  abTs = 0,
): boolean {
  if (rezept.modus !== 'dialin') return false;
  const letzte = [...shots].filter((s) => s.ts > abTs).sort((a, b) => a.ts - b.ts).slice(-2);
  if (letzte.length < 2) return false;
  const zeitGroesse = fuehrungswert === 'durchlaufzeit' ? 'durchlaufzeit' : 'zeit';
  return letzte.every(
    (s) =>
      (s.urteil === 'okay' || s.urteil === 'sehr gut' || s.urteil === 'referenz') &&
      pruefeSpielraum('output', rezept.ziel.output, s.ist.output, rezept.spielraum).innerhalb &&
      pruefeSpielraum(zeitGroesse, rezept.ziel.zeit, s.ist.zeit, rezept.spielraum).innerhalb,
  );
}

/* ------------------------------------------------------------------ */
/* Historie: ein gespeicherter KI-Vorschlag (Nachzug E4b)              */
/* ------------------------------------------------------------------ */

/** Was am Shot steht — dieselben Felder wie daten/schema/shot.ts::Vorschlag, ohne den Typ zu importieren. */
export interface GespeicherterVorschlag {
  readonly quelle?: 'regel' | 'llm';
  readonly modell?: string;
  readonly diagnose: string;
  readonly aenderungen?: readonly Aenderung[];
  readonly parameter?: KiParameter;
  readonly alt?: number;
  readonly neu?: number;
  readonly handgriff?: string;
  readonly begruendung?: string;
  readonly sicherheit?: 'hoch' | 'mittel' | 'niedrig';
  readonly zustand: 'offen' | 'uebernommen' | 'abgelehnt';
  readonly ts?: number;
}

export interface KiVorschlagAnzeige {
  readonly modell: string;
  readonly diagnose: string;
  readonly aenderungen: readonly { parameter: KiParameter; name: string; alt: string; neu: string }[];
  readonly handgriff?: string;
  readonly begruendung?: string;
  readonly sicherheit?: string;
  readonly zustand: 'offen' | 'uebernommen' | 'abgelehnt';
  readonly datum?: string;
}

/**
 * Nachzug E4b (Julian 19.12.): im Shot-Blatt der Historie steht bei einem
 * KI-Vorschlag genau das, was die KI gesagt hat — keine neu gerechnete
 * Regelwerk-Diagnose darüber. Liefert nichts für Regelwerk-Vorschläge, die
 * bleiben, wie sie waren.
 */
export function kiVorschlagAnzeige(v: GespeicherterVorschlag | undefined, skala?: MuehleKern['skala']): KiVorschlagAnzeige | undefined {
  if (!v || v.quelle !== 'llm') return undefined;
  const liste: readonly Aenderung[] =
    v.aenderungen ?? (v.parameter && v.alt !== undefined && v.neu !== undefined ? [{ parameter: v.parameter, alt: v.alt, neu: v.neu }] : []);
  return {
    modell: v.modell && istModell(v.modell) ? MODELL_INFO[v.modell].name : 'KI',
    diagnose: v.diagnose,
    aenderungen: liste.map((a) => ({
      parameter: a.parameter,
      name: parameterName(a.parameter, skala?.typ),
      alt: wertText(a.parameter, a.alt, skala),
      neu: wertText(a.parameter, a.neu, skala),
    })),
    handgriff: v.handgriff,
    begruendung: v.begruendung,
    sicherheit: sicherheitWort(v.sicherheit),
    zustand: v.zustand,
    datum: v.ts !== undefined ? new Date(v.ts).toLocaleDateString('de-DE') : undefined,
  };
}
