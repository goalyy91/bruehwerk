/**
 * Die drei kleineren KI-Funktionen — Lastenheft E4, Abschnitte 4.2 bis 4.4:
 * Startwerte neuer Kaffee, Muster ueber die Zeit, Verkostung in Worte.
 *
 * Wie dialin.ts: Kontext bauen und Antwort pruefen, ohne Netz und ohne
 * Datenbank.
 */
import type { MusterAntwort, StartwerteAntwort, VerkostungAntwort } from './antworten';
import type { KaffeeKern, MaschineKern, MuehleKern, PackungKern, RezeptKern, ShotKern, Werte } from './dialin';
import { mahlwertRunden, schrittweiteText, vorausgefuellteWerte } from './dialin';
import { altersTage } from '../vorrat';

const TAG = 86_400_000;

/* ------------------------------------------------------------------ */
/* 4.2 Startwerte                                                      */
/* ------------------------------------------------------------------ */

export interface StartRezept {
  readonly rezeptId: string;
  readonly zubereitung: string;
  readonly muehle?: MuehleKern;
  readonly maschine?: MaschineKern;
}

export interface AehnlichesRezept {
  readonly kaffee: Pick<KaffeeKern, 'name' | 'herkunft' | 'aufbereitung' | 'roestgrad' | 'botanik'>;
  readonly zubereitung: string;
  readonly ziel: Werte;
}

export interface StartwerteEingabe {
  readonly jetzt: number;
  readonly kaffee: KaffeeKern;
  readonly packung?: PackungKern;
  readonly rezepte: readonly StartRezept[];
  readonly aehnliche: readonly AehnlichesRezept[];
}

function muehleText(m: MuehleKern | undefined) {
  if (!m) return undefined;
  return {
    name: m.name,
    skala: m.skala.typ === 'klicks' ? 'Klicks' : 'Mahlgrad-Skala',
    min: m.skala.min,
    max: m.skala.max,
    schrittweite: schrittweiteText(m.skala),
    richtung: (m.richtung ?? 'hoeher-groeber') === 'hoeher-groeber' ? 'höher = gröber' : 'höher = feiner',
    drehzahl: m.rpmEinstellbar ? 'einstellbar' : 'keine',
  };
}

export function baueStartwerteKontext(e: StartwerteEingabe): Record<string, unknown> {
  const k = e.kaffee;
  return {
    kaffee: {
      name: k.name,
      roester: k.roester,
      herkunft: k.herkunft,
      ...(k.aufbereitung ? { aufbereitung: k.aufbereitung } : {}),
      ...(k.varietaet ? { varietaet: k.varietaet } : {}),
      ...(k.botanik ? { arabica: `${k.botanik.arabicaProzent} %`, robusta: `${k.botanik.robustaProzent} %` } : {}),
      ...(k.roestgrad ? { roestgrad: `${k.roestgrad} von 5 (1 hell, 5 dunkel)` } : {}),
      entkoffeiniert: k.entkoffeiniert,
    },
    ...(e.packung ? { packung: { roestdatumVorTagen: altersTage(e.packung.roestdatum, e.jetzt), eingefroren: e.packung.eingefroren } } : {}),
    rezepte: e.rezepte.map((r) => ({
      rezeptId: r.rezeptId,
      zubereitung: r.zubereitung,
      ...(r.muehle ? { muehle: muehleText(r.muehle) } : {}),
      ...(r.maschine
        ? { maschine: { name: r.maschine.name, art: r.maschine.typ, kessel: r.maschine.ktEinstellbar ? 'Wärmetauscher, kt = Kesseltemperatur' : 'keiner' } }
        : {}),
    })),
    eingestellteRezepteAehnlicherKaffees: e.aehnliche.slice(0, 8).map((a) => ({
      kaffee: a.kaffee.name,
      herkunft: a.kaffee.herkunft,
      ...(a.kaffee.aufbereitung ? { aufbereitung: a.kaffee.aufbereitung } : {}),
      ...(a.kaffee.roestgrad ? { roestgrad: a.kaffee.roestgrad } : {}),
      zubereitung: a.zubereitung,
      ziel: a.ziel,
    })),
  };
}

export interface Startwerte {
  readonly rezeptId: string;
  readonly ziel: Werte;
  readonly begruendung?: string;
}

function runde(wert: number, schritt: number, basis = 0): number {
  return Math.round((basis + Math.round((wert - basis) / schritt) * schritt) * 1000) / 1000;
}

/**
 * Prueft je Rezept. Ein Rezept mit unbrauchbaren Werten faellt weg, die
 * anderen bleiben — anders als beim Dial-in gibt es hier kein Regelwerk,
 * das einspringt; „ohne KI: wie heute“ (Lastenheft 4.2).
 */
export function pruefeStartwerte(antwort: StartwerteAntwort, rezepte: readonly StartRezept[]): Startwerte[] {
  const aus: Startwerte[] = [];
  for (const r of antwort.rezepte) {
    const rahmen = rezepte.find((x) => x.rezeptId === r.rezeptId);
    if (!rahmen || aus.some((a) => a.rezeptId === r.rezeptId)) continue;
    const s = rahmen.muehle?.skala;
    const mg = s ? mahlwertRunden(r.mg, s) : r.mg;
    if (s && (mg < s.min - 1e-9 || mg > s.max + 1e-9)) continue;
    if (!(r.input > 0 && r.input < 200 && r.output >= 0 && r.output < 2000 && r.zeit >= 0)) continue;
    const ziel: Werte = {
      input: runde(r.input, 0.1),
      mg,
      output: runde(r.output, 0.1),
      zeit: Math.round(r.zeit),
      ...(rahmen.maschine?.typ === 'espresso' && r.pre !== null && r.pre >= 0 ? { pre: Math.round(r.pre) } : {}),
      ...(rahmen.maschine?.ktEinstellbar && r.kt !== null && r.kt >= 80 && r.kt <= 140 ? { kt: Math.round(r.kt) } : {}),
      ...(rahmen.muehle?.rpmEinstellbar && r.rpm !== null && r.rpm > 0 ? { rpm: Math.round(r.rpm) } : {}),
    };
    aus.push({ rezeptId: r.rezeptId, ziel, begruendung: r.begruendung.trim() || undefined });
  }
  return aus;
}

/* ------------------------------------------------------------------ */
/* 4.3 Muster ueber die Zeit                                           */
/* ------------------------------------------------------------------ */

export const MUSTER_MIN_NEUE_SHOTS = 5;
export const MUSTER_ABSTAND_TAGE = 7;

/**
 * Lastenheft 4.3: einmal pro Woche je aktivem Rezept mit mindestens fuenf
 * neuen Shots seit dem letzten Blick.
 */
export function musterFaellig(letzterBlick: number | undefined, shotTs: readonly number[], jetzt: number): boolean {
  const seit = letzterBlick ?? 0;
  if (letzterBlick !== undefined && jetzt - letzterBlick < MUSTER_ABSTAND_TAGE * TAG) return false;
  return shotTs.filter((ts) => ts > seit && ts <= jetzt).length >= MUSTER_MIN_NEUE_SHOTS;
}

export interface MusterEingabe {
  readonly jetzt: number;
  readonly kaffee: Pick<KaffeeKern, 'name' | 'roester'>;
  readonly packung?: PackungKern;
  readonly rezept: RezeptKern;
  readonly zubereitung: string;
  readonly muehle?: MuehleKern;
  readonly shots: readonly ShotKern[];
}

/** Die letzten vier Wochen, hoechstens 30 Shots. */
export function baueMusterKontext(e: MusterEingabe): Record<string, unknown> {
  const shots = [...e.shots]
    .filter((s) => e.jetzt - s.ts <= 28 * TAG)
    .sort((a, b) => a.ts - b.ts)
    .slice(-30);
  return {
    kaffee: e.kaffee.name,
    ...(e.packung ? { packung: { roestdatumVorTagen: altersTage(e.packung.roestdatum, e.jetzt), eingefroren: e.packung.eingefroren } } : {}),
    rezept: { zubereitung: e.zubereitung, name: e.rezept.name, ziel: e.rezept.ziel, modus: e.rezept.modus === 'dialin' ? 'im Dial-in' : 'eingestellt' },
    ...(e.muehle && (e.muehle.skala.stufen ?? 1) > 1 ? { mahlskala: schrittweiteText(e.muehle.skala) } : {}),
    shots: shots.map((s) => {
      const vor = vorausgefuellteWerte(s, e.rezept.ziel);
      return {
        vorTagen: Math.floor((e.jetzt - s.ts) / TAG),
        output: s.ist.output,
        zeit: s.ist.zeit,
        mg: s.ist.mg,
        urteil: s.urteil === 'daneben' ? 'Daneben' : s.urteil === 'offen' ? 'nicht bewertet' : 'Passt',
        ...(vor.felder.length > 0 ? { [vor.sicher ? 'vorausgefuellt' : 'vermutlichVorausgefuellt']: vor.felder } : {}),
      };
    }),
  };
}

/** Ein Satz oder nichts. Zu lang ist kein Satz mehr, sondern ein Bericht. */
export function pruefeMuster(antwort: MusterAntwort): { satz: string; dialinNeu: boolean } | undefined {
  const satz = antwort.satz?.trim();
  if (!satz || satz.length > 160) return undefined;
  return { satz, dialinNeu: antwort.dialinNeu };
}

/* ------------------------------------------------------------------ */
/* 4.4 Verkostung in Worte                                             */
/* ------------------------------------------------------------------ */

export interface VerkostungEingabe {
  /** Groesse → Wort der Stufe („leicht“, „ausgeprägt“). Nur erhobene. */
  readonly groessen: Readonly<Record<string, string>>;
  readonly auffaelligkeiten: readonly string[];
  readonly aromen: readonly string[];
  readonly stichworte?: string;
  readonly kaffee?: string;
  readonly zubereitung?: string;
}

export function baueVerkostungKontext(e: VerkostungEingabe): Record<string, unknown> {
  return {
    ...(e.kaffee ? { kaffee: e.kaffee } : {}),
    ...(e.zubereitung ? { zubereitung: e.zubereitung } : {}),
    ...(Object.keys(e.groessen).length > 0 ? { geschmack: e.groessen } : {}),
    ...(e.auffaelligkeiten.length > 0 ? { auffaellig: e.auffaelligkeiten } : {}),
    ...(e.aromen.length > 0 ? { aromen: e.aromen } : {}),
    ...(e.stichworte?.trim() ? { stichworte: e.stichworte.trim() } : {}),
  };
}

/** Es gibt etwas zu formulieren, sobald irgendeine Angabe da ist. */
export function verkostungHatInhalt(e: VerkostungEingabe): boolean {
  return Object.keys(e.groessen).length > 0 || e.auffaelligkeiten.length > 0 || e.aromen.length > 0 || !!e.stichworte?.trim();
}

export function pruefeVerkostung(antwort: VerkostungAntwort): string | undefined {
  const notiz = antwort.notiz.trim();
  if (!notiz || notiz.length > 800) return undefined;
  return notiz;
}
