/**
 * KI in Brühwerk (Lastenheft E4) — die Stelle, an der Bestand, Domäne und
 * Netz zusammenkommen. Bildschirme rufen nur von hier.
 *
 *   domain/ki/*   baut den Kontext, prüft die Antwort (rein, testbar)
 *   daten/ki.ts   schickt die Anfrage an /api/ki (ohne Svelte)
 *   hier          liest den Bestand, entscheidet KI oder Regelwerk, bucht
 *                 die Nutzung und schreibt das Ergebnis an Shot oder Rezept
 *
 * Das Regelwerk (domain/diagnose.ts) bleibt der Rückfall für den Dial-in
 * und läuft über dieselbe Form (DialinVorschlag), damit das Blatt nicht
 * zwei Fälle kennt — die Naht aus domain/vorschlag.ts (`quelle`).
 */
import { bestand, schreiben } from './bestand.svelte';
import { melden } from '../muster/snackbar.svelte';
import { suchtAufNeuerPackung } from './vorschlag';
import { neueId } from '../daten/id';
import type { ModellId } from '../domain/ki/modelle';
import { kiAnfrage, istOnline, zugangBeobachten, zugangLesen, zugangPruefen, type KiFehlergrund, type KiZugang } from '../daten/ki';
import type { Shot, Vorschlag } from '../daten/schema';
import type { SammlungWert } from '../daten/ablage';
import { kiEinstellungen, kiWeg, dialinAutomatisch, type KiEinstellungen, type KiWeg, kiModus, type KiModus } from '../domain/ki/einstellungen';
import { monatskosten, limitErreicht, monatsBeginn, type Monatskosten } from '../domain/ki/kosten';
import type { KiFunktion, Nutzung } from '../domain/ki/modelle';
import {
  baueDialinKontext,
  pruefeDialinAntwort,
  regelVorschlag,
  type DialinVorschlag,
  type KaffeeKern,
  type MaschineKern,
  type MuehleKern,
  type RezeptKern,
  type ShotKern,
  type VorschlagSpur,
  type Werte,
} from '../domain/ki/dialin';
import {
  baueStartwerteKontext,
  pruefeStartwerte,
  musterFaellig,
  baueMusterKontext,
  pruefeMuster,
  baueVerkostungKontext,
  pruefeVerkostung,
  type StartRezept,
  type VerkostungEingabe,
} from '../domain/ki/weitere';
import { ermittleDiagnose, berechneNeuenWert, type RegelParameter } from '../domain/diagnose';
import { bildeMessreihe } from '../domain/messreihe';
import { alsNaht } from '../domain/vorschlag';

type Profil = SammlungWert['profil'];
type Kaffee = SammlungWert['kaffee'];

/* ------------------------------------------------------------------ */
/* Lage: Zugang, Netz, Einstellungen, Kosten                           */
/* ------------------------------------------------------------------ */

export const kiLage = $state<{ zugang: KiZugang | undefined; online: boolean }>({
  zugang: undefined,
  online: true,
});

let gestartet = false;

/** Einmal beim App-Start (Rahmen): Zugang lesen, Netz beobachten, Liegengebliebenes nachholen. */
export function kiStarten(): void {
  if (gestartet || typeof window === 'undefined') return;
  gestartet = true;
  kiLage.zugang = zugangLesen();
  kiLage.online = istOnline();
  zugangBeobachten((z) => (kiLage.zugang = z));
  window.addEventListener('online', () => {
    kiLage.online = true;
    void nachholen();
  });
  window.addEventListener('offline', () => (kiLage.online = false));
  // Ein Schlüssel, der offline eingetragen wurde, ist noch ungeprüft.
  const z = kiLage.zugang;
  if (z && !z.verbunden && kiLage.online) void zugangPruefen(z.schluessel).then(() => (kiLage.zugang = zugangLesen()));
}

export function kiEinstellungenJetzt(): KiEinstellungen {
  return kiEinstellungen(bestand.einstellungen?.ki);
}

export function kostenJetzt(jetzt = Date.now()): Monatskosten {
  return monatskosten(bestand.kinutzung, jetzt, kiEinstellungenJetzt().kursEuroJeDollar);
}

export function wegFuer(funktion: KiFunktion): KiWeg {
  const e = kiEinstellungenJetzt();
  return kiWeg(e, funktion, {
    verbunden: !!kiLage.zugang?.verbunden,
    online: kiLage.online,
    limitErreicht: limitErreicht(kostenJetzt(), e.limitEuro),
  });
}

/** Ist die Funktion überhaupt sichtbar? Aus = nicht sichtbar (Lastenheft 2, außer Dial-in). */
export function funktionAn(funktion: KiFunktion): boolean {
  return kiEinstellungenJetzt().funktionen[funktion].an;
}

/** Automatisch, auf Knopfdruck oder aus (domain/ki/einstellungen.ts). */
export function modusFuer(funktion: KiFunktion): KiModus {
  return kiModus(kiEinstellungenJetzt(), funktion);
}

export async function kiEinstellungenAendern(aenderung: (e: KiEinstellungen) => KiEinstellungen): Promise<void> {
  const einst = bestand.einstellungen;
  if (!einst) return;
  const neu = aenderung(kiEinstellungenJetzt());
  await schreiben('einstellungen', { ...einst, ki: { ...neu, funktionen: { ...neu.funktionen } } });
}

const LIMIT_HINWEIS = 'bruehwerk.ki.limitHinweis';

/** Lastenheft 2, Kosten: „Bei Erreichen: Regelwerk bis Monatsende, Hinweis einmal.“ */
function limitHinweisEinmal(): void {
  const monat = String(monatsBeginn(Date.now()));
  try {
    if (localStorage.getItem(LIMIT_HINWEIS) === monat) return;
    localStorage.setItem(LIMIT_HINWEIS, monat);
  } catch {
    return;
  }
  melden({ text: 'KI-Limit für diesen Monat erreicht. Bis Monatsende schlägt das Regelwerk vor.', dauerMs: 6000 });
}

async function nutzungBuchen(funktion: KiFunktion, n: Nutzung): Promise<void> {
  try {
    await schreiben('kinutzung', { id: neueId(), ts: Date.now(), funktion, ...n });
  } catch {
    // Die Buchung darf den Vorschlag nicht verhindern.
  }
  const e = kiEinstellungenJetzt();
  if (limitErreicht(kostenJetzt(), e.limitEuro)) limitHinweisEinmal();
}

/* ------------------------------------------------------------------ */
/* Bestand → Kern (nur, was die Funktion braucht — Lastenheft 9)        */
/* ------------------------------------------------------------------ */

function kaffeeKern(k: Kaffee): KaffeeKern {
  return {
    name: k.name,
    roester: k.roester,
    art: k.art,
    herkunft: k.herkunft,
    varietaet: k.varietaet,
    aufbereitung: k.aufbereitung,
    botanik: k.botanik,
    roestgrad: k.roestgrad,
    roestgradRoester: k.roestgradRoester,
    entkoffeiniert: k.entkoffeiniert,
    erkenntnisse: k.erkenntnisse.map((e) => ({ ts: e.ts, text: e.text })),
    komponenten: k.komponenten,
  };
}

function muehleKern(m: SammlungWert['muehle'] | undefined): MuehleKern | undefined {
  if (!m) return undefined;
  return { name: m.name, skala: m.skala, rpmEinstellbar: m.rpmEinstellbar, rpmBereich: m.rpmBereich, richtung: m.richtung };
}

function maschineKern(b: SammlungWert['bruehgeraet'] | undefined): MaschineKern | undefined {
  if (!b) return undefined;
  return { name: b.name, typ: b.typ, ktEinstellbar: b.ktEinstellbar, fuehrungswert: b.fuehrungswert };
}

function rezeptKern(p: Profil): RezeptKern {
  return { name: bestand.rezeptName(p), ziel: p.ziel as Werte, spielraum: p.spielraum, modus: p.modus };
}

function zubereitungName(p: Profil): string {
  return bestand.setups.find((s) => s.id === p.setupId)?.name ?? '';
}

function shotKern(s: Shot): ShotKern {
  const symptom = (id: string) => bestand.symptome.find((x) => x.id === id)?.label ?? id;
  const v = s.vorschlag;
  return {
    ts: s.ts,
    ist: s.ist as Werte,
    vorausgefuellt: s.vorausgefuellt,
    istHerkunft: s.istHerkunft as Record<string, string>,
    urteil: s.urteil,
    stern: s.stern,
    befunde: s.befunde.map((b) => ({ label: symptom(b.symptomId), staerke: b.staerke })),
    notiz: s.freitext,
    vorschlag: v ? (v as VorschlagSpur) : undefined,
    packungId: s.chargeId,
    muehleId: bestand.muehleVonShot(s)?.id,
  };
}

/** Die Packung des Shots, sonst die aktuelle der Bohne — nach dem letzten Bezug einer Packung sind das zwei verschiedene. */
function packungVon(k: Kaffee, chargeId = k.aktuelleChargeId) {
  const c = bestand.chargen.find((x) => x.id === chargeId);
  return c ? { roestdatum: c.roestdatum, eingefroren: c.eingefroren } : undefined;
}

/* ------------------------------------------------------------------ */
/* 4.1 Dial-in                                                         */
/* ------------------------------------------------------------------ */

export type DialinErgebnis =
  | { readonly art: 'vorschlag'; readonly vorschlag: DialinVorschlag; readonly modell?: string; readonly rueckfall?: RueckfallGrund }
  | {
      readonly art: 'keiner';
      readonly grund: 'keine-regel' | 'schon-gezeigt' | 'ausserhalb-messreihe' | 'ohne-netz';
      readonly rueckfall?: RueckfallGrund;
    };

export type RueckfallGrund = Exclude<KiWeg, { weg: 'ki' }>['grund'] | KiFehlergrund;

/**
 * Wann der Vorschlag nach „Daneben“ von selbst kommt — Rezept im Dial-in,
 * die Einstellung sagt „automatisch“, oder (E7, Stufe 2) der Shot sucht noch
 * auf einer neuen Packung. Woher er kommt, entscheiden weiter KI-Schalter,
 * Limit und Rueckfall (dialinVorschlagHolen). Modus „auf Knopfdruck“: nie.
 */
export function dialinFragtAutomatisch(profil: Profil, shot: Shot): boolean {
  if (modusFuer('dialin') === 'knopf') return false;
  return dialinAutomatisch(profil.modus, kiEinstellungenJetzt()) || suchtAufNeuerPackung(shot);
}

/** Schrittweite fuer das Regelwerk: Mahlgrad aus der Muehle, sonst 1. */
function schrittFuer(parameter: RegelParameter, muehle: SammlungWert['muehle'] | undefined): number {
  return parameter === 'mg' && muehle ? muehle.skala.schritt : 1;
}

/**
 * Das Regelwerk als Rückfall (Lastenheft 8). Rechnet vom Ist des Shots
 * (Audit F-06: vorher vom Ziel — wer schon feiner gemahlen hatte, bekam
 * denselben Schritt noch einmal vorgeschlagen) und in der Richtung der
 * Mühle.
 */
export function regelDialin(shot: Shot): DialinErgebnis {
  const profil = bestand.profile.find((p) => p.id === shot.profilId);
  if (!profil) return { art: 'keiner', grund: 'keine-regel' };
  const geraet = bestand.bruehgeraetVonProfil(profil);
  const muehle = bestand.muehleVonShot(shot);
  const vorherige = bestand.shots
    .filter((s) => s.profilId === shot.profilId && s.id !== shot.id)
    .map((s) => ({ ts: s.ts, vorschlagRegelId: s.vorschlag?.regelId, vorschlagZustand: s.vorschlag?.zustand }));
  const { ergebnis, unterdrueckt } = ermittleDiagnose(shot.befunde, bestand.symptome, shot.ts, vorherige, !!geraet?.ktEinstellbar);
  if (!ergebnis) return { art: 'keiner', grund: 'keine-regel' };
  if (unterdrueckt) return { art: 'keiner', grund: 'schon-gezeigt' };
  const a = ergebnis.aenderung;
  if (!a) return { art: 'vorschlag', vorschlag: regelVorschlag(ergebnis, undefined, undefined) };

  // K67/K75: liegt das Ist ausserhalb der bisherigen Messreihe, entfaellt der Vorschlag.
  const reihe = bildeMessreihe(
    bestand.shots
      .filter((s) => s.profilId === shot.profilId && s.id !== shot.id)
      .map((s) => s.ist[a.parameter])
      .filter((w): w is number => w !== undefined),
  );
  const ist = shot.ist[a.parameter];
  if (reihe && ist !== undefined && (ist < reihe.min || ist > reihe.max)) return { art: 'keiner', grund: 'ausserhalb-messreihe' };

  const basis = ist ?? profil.ziel[a.parameter] ?? 0;
  let neu = berechneNeuenWert(a, basis, schrittFuer(a.parameter, muehle), muehle?.richtung !== 'hoeher-feiner');
  if (a.parameter === 'mg' && muehle) neu = Math.min(muehle.skala.max, Math.max(muehle.skala.min, neu));
  return { art: 'vorschlag', vorschlag: regelVorschlag(ergebnis, profil.ziel[a.parameter], neu) };
}

/**
 * Lastenheft 4.1: KI, wenn sie darf und antwortet; sonst das Regelwerk mit
 * Grund. Eine Antwort, die die Prüfung nicht besteht (Skala, Parameter),
 * zählt als Fehler — dann ebenfalls das Regelwerk.
 */
export async function dialinVorschlagHolen(shot: Shot, signal?: AbortSignal): Promise<DialinErgebnis> {
  const profil = bestand.profile.find((p) => p.id === shot.profilId);
  const kaffee = bestand.kaffees.find((k) => k.id === shot.kaffeeId);
  if (!profil || !kaffee) return regelDialin(shot);
  const weg = wegFuer('dialin');
  if (weg.weg === 'regel') {
    if (weg.grund === 'limit') limitHinweisEinmal();
    // Einstellung „Ohne Netz: Regelwerk“ aus: ohne Netz kein Vorschlag.
    if (weg.grund === 'offline' && !kiEinstellungenJetzt().ohneNetzRegelwerk) return { art: 'keiner', grund: 'ohne-netz' };
    return mitRueckfall(regelDialin(shot), weg.grund);
  }
  const muehle = muehleKern(bestand.muehleVonShot(shot));
  const maschine = maschineKern(bestand.bruehgeraetVonProfil(profil));
  const kontext = baueDialinKontext({
    jetzt: Date.now(),
    kaffee: kaffeeKern(kaffee),
    packung: packungVon(kaffee, shot.chargeId),
    packungen: bestand.chargenVon(kaffee.id).map((c) => ({ id: c.id, roestdatum: c.roestdatum, eingefroren: c.eingefroren })),
    rezept: rezeptKern(profil),
    zubereitung: zubereitungName(profil),
    muehle,
    maschine,
    shots: bestand.shots.filter((s) => s.profilId === profil.id && s.ts <= shot.ts).map(shotKern),
  });
  const antwort = await kiAnfrage('dialin', weg.modell, kontext, signal);
  if (antwort.art === 'fehler') {
    if (antwort.nutzung) await nutzungBuchen('dialin', antwort.nutzung);
    return mitRueckfall(regelDialin(shot), antwort.grund);
  }
  await nutzungBuchen('dialin', antwort.nutzung);
  const geprueft = pruefeDialinAntwort(antwort.ergebnis, { ziel: profil.ziel as Werte, muehle, maschine });
  if (!geprueft.ok) {
    console.warn('KI-Vorschlag verworfen:', geprueft.grund);
    return mitRueckfall(regelDialin(shot), 'antwort');
  }
  return { art: 'vorschlag', vorschlag: geprueft.vorschlag, modell: antwort.nutzung.modell };
}

function mitRueckfall(e: DialinErgebnis, grund: RueckfallGrund): DialinErgebnis {
  return { ...e, rueckfall: grund };
}

/** Der Satz zum Rückfall, so kurz wie möglich. */
export function rueckfallSatz(grund: RueckfallGrund | undefined): string | undefined {
  switch (grund) {
    case 'aus':
      return undefined; // ausgeschaltet ist kein Ereignis
    case 'nicht-verbunden':
      return 'KI nicht verbunden.';
    case 'offline':
      return 'Kein Netz — die KI schaut nach, sobald es wieder da ist.';
    case 'limit':
      return 'KI-Limit für diesen Monat erreicht.';
    case 'gedrosselt':
      return 'KI gerade ausgelastet.';
    case 'zeit':
      return 'Die KI hat zu lange gebraucht.';
    case 'antwort':
    case 'server':
      return 'Die KI hat keine brauchbare Antwort geliefert.';
    default:
      return undefined;
  }
}

const REGEL_PARAMETER = ['mg', 'kt', 'output', 'input'] as const;

/** DialinVorschlag → Form am Shot. Die erste Aenderung steht zusaetzlich in parameter/alt/neu (K68/K76, Historie). */
export function alsShotVorschlag(
  v: DialinVorschlag,
  zustand: 'offen' | 'uebernommen' | 'abgelehnt',
  extra: { modell?: string; nachholen?: boolean } = {},
): Vorschlag {
  const erste = v.aenderungen[0];
  const regelParameter = erste && (REGEL_PARAMETER as readonly string[]).includes(erste.parameter) ? (erste.parameter as RegelParameter) : undefined;
  return {
    regelId: v.regelId,
    diagnose: v.diagnose,
    // Die Naht aus domain/vorschlag.ts: ein Text, egal woher der Vorschlag kommt.
    empfehlungstext: alsNaht(v).text,
    parameter: regelParameter,
    alt: regelParameter ? erste?.alt : undefined,
    neu: regelParameter ? erste?.neu : undefined,
    zustand,
    ts: Date.now(),
    quelle: v.quelle,
    modell: extra.modell,
    aenderungen: v.aenderungen.length > 0 ? v.aenderungen.map((a) => ({ ...a })) : undefined,
    handgriff: v.handgriff,
    begruendung: v.begruendung,
    sicherheit: v.sicherheit,
    nachholen: extra.nachholen || undefined,
  };
}

/** Shot.vorschlag → DialinVorschlag (fuer Blatt und naechsten Shot). Vorschlaege vor E4 kennen nur parameter/alt/neu. */
export function ausShotVorschlag(v: Vorschlag): DialinVorschlag {
  const aenderungen =
    v.aenderungen ??
    (v.parameter && v.alt !== undefined && v.neu !== undefined ? [{ parameter: v.parameter, alt: v.alt, neu: v.neu }] : []);
  return {
    quelle: v.quelle ?? 'regel',
    diagnose: v.diagnose,
    aenderungen,
    handgriff: v.handgriff ?? (aenderungen.length === 0 ? v.empfehlungstext : undefined),
    // Vor E4 und beim Regelwerk ist empfehlungstext der Regeltext — keine Begruendung.
    begruendung: v.begruendung,
    sicherheit: v.sicherheit,
    regelId: v.regelId,
    regelText: v.quelle === 'llm' ? undefined : v.empfehlungstext,
  };
}

/** Haengt den Vorschlag an den Shot (Zustand offen) — „Später ansehen“ und jedes Verlassen. */
export async function vorschlagAmShotAblegen(shotId: string, e: DialinErgebnis & { art: 'vorschlag' }): Promise<void> {
  const shot = bestand.shots.find((s) => s.id === shotId);
  if (!shot) return;
  // Ein Rückfall des Regelwerks überschreibt keine schon getroffene Entscheidung.
  if (e.vorschlag.quelle === 'regel' && shot.vorschlag && shot.vorschlag.zustand !== 'offen') return;
  const nachholen = e.vorschlag.quelle === 'regel' && (e.rueckfall === 'offline' || e.rueckfall === 'zeit' || e.rueckfall === 'server');
  await schreiben('shot', { ...shot, vorschlag: alsShotVorschlag(e.vorschlag, 'offen', { modell: e.modell, nachholen }) });
}

/**
 * „Übernehmen“: die Änderungen werden neuer Ausgangswert im Rezept, der
 * Vorschlag am Shot gilt als übernommen. Snackbar mit Rückgängig.
 */
export async function vorschlagUebernehmen(shotId: string, v: DialinVorschlag, modell?: string): Promise<boolean> {
  const shot = bestand.shots.find((s) => s.id === shotId);
  const profil = shot && bestand.profile.find((p) => p.id === shot.profilId);
  if (!shot || !profil) return false;
  const zielNeu = { ...profil.ziel };
  for (const a of v.aenderungen) (zielNeu as Record<string, number | undefined>)[a.parameter] = a.neu;
  const vorherProfil = profil;
  const vorherShot = shot;
  try {
    await schreiben('profil', { ...profil, ziel: zielNeu });
    await schreiben('shot', { ...shot, vorschlag: alsShotVorschlag(v, 'uebernommen', { modell }) });
  } catch {
    return false;
  }
  melden({
    text: 'Übernommen',
    rueckgaengig: () => {
      void (async () => {
        await schreiben('profil', vorherProfil);
        const aktuell = bestand.shots.find((s) => s.id === shotId);
        if (aktuell) await schreiben('shot', { ...aktuell, vorschlag: vorherShot.vorschlag ?? alsShotVorschlag(v, 'offen', { modell }) });
      })();
    },
  });
  return true;
}

/** „Nicht jetzt“ / „Verstanden“: der Vorschlag bleibt am Shot, abgelehnt (K68). */
export async function vorschlagAblehnen(shotId: string, v: DialinVorschlag, modell?: string): Promise<void> {
  const shot = bestand.shots.find((s) => s.id === shotId);
  if (!shot) return;
  await schreiben('shot', { ...shot, vorschlag: alsShotVorschlag(v, 'abgelehnt', { modell }) });
}

/**
 * Lastenheft 4.1, Punkt 8: „Ist später wieder Netz da und der Shot noch der
 * letzte des Rezepts, wird der KI-Vorschlag nachgeholt.“ Nur offene
 * Regelwerk-Vorschläge mit Merker, nur wenn die KI jetzt darf.
 */
let holtNach = false;
export async function nachholen(): Promise<void> {
  if (holtNach || wegFuer('dialin').weg !== 'ki') return;
  holtNach = true;
  try {
    const letzteJeRezept = new Map<string, Shot>();
    for (const s of bestand.shots) {
      const bisher = letzteJeRezept.get(s.profilId);
      if (!bisher || s.ts > bisher.ts) letzteJeRezept.set(s.profilId, s);
    }
    for (const shot of letzteJeRezept.values()) {
      if (!shot.vorschlag?.nachholen || shot.vorschlag.zustand !== 'offen') continue;
      const e = await dialinVorschlagHolen(shot);
      const aktuell = bestand.shots.find((s) => s.id === shot.id);
      if (!aktuell || aktuell.vorschlag?.zustand !== 'offen') continue; // inzwischen entschieden
      if (e.art === 'vorschlag' && e.vorschlag.quelle === 'llm') {
        await schreiben('shot', { ...aktuell, vorschlag: alsShotVorschlag(e.vorschlag, 'offen', { modell: e.modell }) });
      }
    }
  } finally {
    holtNach = false;
  }
}

/** Der offene Vorschlag, der beim naechsten Shot dieses Rezepts oben steht — nur vom letzten Shot. */
export function offenerVorschlag(profilId: string): { shot: Shot; vorschlag: DialinVorschlag } | undefined {
  const letzter = letzterShot(profilId);
  if (!letzter?.vorschlag || letzter.vorschlag.zustand !== 'offen') return undefined;
  return { shot: letzter, vorschlag: ausShotVorschlag(letzter.vorschlag) };
}

/** Der uebernommene Vorschlag des letzten Shots — fuer „aus Vorschlag“ und die Warum-Zeile. */
export function uebernommenerVorschlag(profilId: string): { shot: Shot; vorschlag: DialinVorschlag } | undefined {
  const letzter = letzterShot(profilId);
  if (!letzter?.vorschlag || letzter.vorschlag.zustand !== 'uebernommen') return undefined;
  const v = ausShotVorschlag(letzter.vorschlag);
  return v.aenderungen.length > 0 ? { shot: letzter, vorschlag: v } : undefined;
}

function letzterShot(profilId: string): Shot | undefined {
  let letzter: Shot | undefined;
  for (const s of bestand.shots) if (s.profilId === profilId && (!letzter || s.ts > letzter.ts)) letzter = s;
  return letzter;
}

/* ------------------------------------------------------------------ */
/* 4.2 Startwerte neuer Kaffee                                         */
/* ------------------------------------------------------------------ */

/** Was eine angeforderte Anfrage gebracht hat: etwas, nichts, oder den Grund, warum sie nicht lief. */
export type KiAusgang = 'ok' | 'nichts' | RueckfallGrund;

/**
 * Nach dem Anlegen eines Kaffees: je Rezept Startwerte, als offener
 * Vorschlag am Rezept (profil.kiStartwerte). Läuft im Hintergrund; ohne KI
 * passiert nichts („Ohne KI: wie heute“). Mit `nurProfilId` nur für ein
 * Rezept — der Knopf im Rezept (Modus „auf Knopfdruck“).
 */
export async function startwerteHolen(kaffeeId: string, nurProfilId?: string): Promise<KiAusgang> {
  const weg = wegFuer('startwerte');
  if (weg.weg !== 'ki') {
    if (weg.grund === 'limit' && nurProfilId) limitHinweisEinmal();
    return weg.grund;
  }
  const kaffee = bestand.kaffees.find((k) => k.id === kaffeeId);
  if (!kaffee) return 'nichts';
  const profile = bestand.profileVon(kaffeeId).filter((p) => !nurProfilId || p.id === nurProfilId);
  if (profile.length === 0) return 'nichts';
  const rezepte: StartRezept[] = profile.map((p) => ({
    rezeptId: p.id,
    zubereitung: zubereitungName(p),
    muehle: muehleKern(bestand.muehleVonProfil(p)),
    maschine: maschineKern(bestand.bruehgeraetVonProfil(p)),
  }));
  // Aehnliche: eingestellte Rezepte anderer Kaffees mit gleicher Zubereitung.
  const setupIds = new Set(profile.map((p) => p.setupId));
  const aehnliche = bestand.profile
    .filter((p) => p.kaffeeId !== kaffeeId && p.modus === 'eingefahren' && setupIds.has(p.setupId))
    .slice(0, 12)
    .flatMap((p) => {
      const k = bestand.kaffees.find((x) => x.id === p.kaffeeId);
      return k
        ? [{ kaffee: { name: k.name, herkunft: k.herkunft, aufbereitung: k.aufbereitung, roestgrad: k.roestgrad, botanik: k.botanik }, zubereitung: zubereitungName(p), ziel: p.ziel as Werte }]
        : [];
    });
  const kontext = baueStartwerteKontext({ jetzt: Date.now(), kaffee: kaffeeKern(kaffee), packung: packungVon(kaffee), rezepte, aehnliche });
  const antwort = await kiAnfrage('startwerte', weg.modell, kontext);
  if (antwort.art === 'fehler') {
    if (antwort.nutzung) await nutzungBuchen('startwerte', antwort.nutzung);
    return antwort.grund;
  }
  await nutzungBuchen('startwerte', antwort.nutzung);
  let geschrieben = false;
  for (const s of pruefeStartwerte(antwort.ergebnis, rezepte)) {
    const p = bestand.profile.find((x) => x.id === s.rezeptId);
    if (!p || bestand.shots.some((x) => x.profilId === p.id)) continue; // schon geloggt — zu spaet fuer Startwerte
    await schreiben('profil', {
      ...p,
      kiStartwerte: { ziel: s.ziel, begruendung: s.begruendung, zustand: 'offen', ts: Date.now(), modell: antwort.nutzung.modell },
    });
    geschrieben = true;
  }
  return geschrieben ? 'ok' : 'nichts';
}

/** „Übernehmen“: Startwerte werden Ziel, Herkunft geschätzt (K54). */
export async function startwerteUebernehmen(profil: Profil): Promise<void> {
  const sw = profil.kiStartwerte;
  if (!sw) return;
  const herkunft = Object.fromEntries(Object.keys(sw.ziel).map((k) => [k, 'geschaetzt' as const]));
  const vorher = profil;
  await schreiben('profil', { ...profil, ziel: { ...profil.ziel, ...sw.ziel }, zielHerkunft: herkunft, kiStartwerte: { ...sw, zustand: 'uebernommen' } });
  melden({ text: 'Startwerte übernommen', rueckgaengig: () => void schreiben('profil', vorher) });
}

export async function startwerteAblehnen(profil: Profil): Promise<void> {
  if (!profil.kiStartwerte) return;
  await schreiben('profil', { ...profil, kiStartwerte: { ...profil.kiStartwerte, zustand: 'abgelehnt' } });
}

/* ------------------------------------------------------------------ */
/* 4.3 Muster über die Zeit                                            */
/* ------------------------------------------------------------------ */

let musterLaeuft = false;

/** Ein Blick auf ein Rezept: fragt, bucht, legt den Satz (oder keinen) ab. */
async function musterFuer(p: Profil, kaffee: SammlungWert['kaffee'], modell: ModellId, jetzt: number): Promise<KiAusgang> {
  const kontext = baueMusterKontext({
    jetzt,
    kaffee: { name: kaffee.name, roester: kaffee.roester },
    packung: packungVon(kaffee),
    rezept: rezeptKern(p),
    zubereitung: zubereitungName(p),
    shots: bestand.shots.filter((s) => s.profilId === p.id).map(shotKern),
  });
  const antwort = await kiAnfrage('muster', modell, kontext);
  if (antwort.art === 'fehler') {
    if (antwort.nutzung) await nutzungBuchen('muster', antwort.nutzung);
    return antwort.grund;
  }
  await nutzungBuchen('muster', antwort.nutzung);
  const m = pruefeMuster(antwort.ergebnis);
  const aktuell = bestand.profile.find((x) => x.id === p.id);
  if (!aktuell) return 'nichts';
  await schreiben('profil', { ...aktuell, kiMuster: { ts: jetzt, satz: m?.satz, dialinNeu: m?.dialinNeu || undefined } });
  return m?.satz ? 'ok' : 'nichts';
}

/** Der Knopf im Rezept (Modus „auf Knopfdruck“) — ohne Wochenabstand. */
export async function musterHolen(profil: Profil): Promise<KiAusgang> {
  const weg = wegFuer('muster');
  if (weg.weg !== 'ki') {
    if (weg.grund === 'limit') limitHinweisEinmal();
    return weg.grund;
  }
  const kaffee = bestand.kaffees.find((k) => k.id === profil.kaffeeId);
  return kaffee ? musterFuer(profil, kaffee, weg.modell, Date.now()) : 'nichts';
}

/** Beim App-Start: je aktivem Rezept höchstens einmal pro Woche. Still, keine Unterbrechung. */
export async function musterPruefen(jetzt = Date.now()): Promise<void> {
  if (musterLaeuft || modusFuer('muster') !== 'automatisch') return;
  const weg = wegFuer('muster');
  if (weg.weg !== 'ki') return;
  musterLaeuft = true;
  try {
    for (const p of bestand.profile) {
      const kaffee = bestand.kaffees.find((k) => k.id === p.kaffeeId);
      if (!kaffee?.aktiv) continue;
      const shots = bestand.shots.filter((s) => s.profilId === p.id);
      if (!musterFaellig(p.kiMuster?.ts, shots.map((s) => s.ts), jetzt)) continue;
      if (wegFuer('muster').weg !== 'ki') return; // Limit kann unterwegs fallen
      const ausgang = await musterFuer(p, kaffee, weg.modell, jetzt);
      if (ausgang !== 'ok' && ausgang !== 'nichts') return;
    }
  } finally {
    musterLaeuft = false;
  }
}

export async function musterGesehen(profil: Profil): Promise<void> {
  if (!profil.kiMuster) return;
  await schreiben('profil', { ...profil, kiMuster: { ...profil.kiMuster, gesehen: true } });
}

/** „Dial-in neu starten?“ — Rezept zurück in den Dial-in, der Satz ist erledigt. */
export async function dialinNeuStarten(profil: Profil): Promise<void> {
  const vorher = profil;
  await schreiben('profil', { ...profil, modus: 'dialin', dialinEndeAb: Date.now(), kiMuster: profil.kiMuster ? { ...profil.kiMuster, gesehen: true } : undefined });
  melden({ text: 'Zurück im Dial-in', rueckgaengig: () => void schreiben('profil', vorher) });
}

/* ------------------------------------------------------------------ */
/* 4.4 Verkostung in Worte                                             */
/* ------------------------------------------------------------------ */

/** Ein Notizvorschlag oder der Grund, warum keiner kam. Nie gespeichert — das tut der Bogen. */
export async function inWorteFassen(e: VerkostungEingabe): Promise<{ notiz: string } | { grund: RueckfallGrund }> {
  const weg = wegFuer('verkostung');
  if (weg.weg !== 'ki') {
    if (weg.grund === 'limit') limitHinweisEinmal();
    return { grund: weg.grund };
  }
  const antwort = await kiAnfrage('verkostung', weg.modell, baueVerkostungKontext(e));
  if (antwort.art === 'fehler') {
    if (antwort.nutzung) await nutzungBuchen('verkostung', antwort.nutzung);
    return { grund: antwort.grund };
  }
  await nutzungBuchen('verkostung', antwort.nutzung);
  const notiz = pruefeVerkostung(antwort.ergebnis);
  return notiz ? { notiz } : { grund: 'antwort' };
}
