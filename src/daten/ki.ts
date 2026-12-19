/**
 * Der Netzaufruf zur KI — E4, Lastenheft Abschnitt 3.
 *
 * Die App spricht nie selbst mit der Claude-API. Sie schickt Funktion,
 * Modell und Kontext an die eigene Vercel-Funktion (`/api/ki`, api/ki.ts),
 * und nur dort liegt der API-Schluessel. Damit nicht jeder, der die Adresse
 * kennt, das Guthaben verbraucht, verlangt die Funktion einen eigenen
 * Zugangsschluessel im Header.
 *
 * Dieser Zugangsschluessel liegt wie der Cloud-Token **nur im localStorage,
 * nie in IndexedDB** — sonst stuende er in jedem Export und jeder
 * Cloud-Sicherung (CLAUDE.md „Datenquelle“).
 *
 * Kein Fehler wirft hier: jede Antwort ist ein Ergebnis, und jedes
 * Fehlergebnis heisst fuer den Aufrufer dasselbe — Regelwerk.
 */
import { ANTWORT_SCHEMA } from '../domain/ki/antworten';
import type { KiFunktion, ModellId, Nutzung } from '../domain/ki/modelle';

export const KI_PFAD = '/api/ki';
export const KI_SCHLUESSEL_HEADER = 'x-bruehwerk-schluessel';
const SPEICHER_SCHLUESSEL = 'bruehwerk.ki.zugang';
/** Opus mit Nachdenken braucht schon mal eine Minute; laenger wartet niemand an der Maschine. */
export const KI_ZEITLIMIT_MS = 90_000;

export interface KiZugang {
  readonly schluessel: string;
  /** Ergebnis des letzten Testaufrufs bzw. der letzten Anfrage. */
  readonly verbunden: boolean;
  readonly geprueftAm?: number;
}

export interface KiUmgebung {
  readonly fetch: typeof globalThis.fetch;
  readonly speicher: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | undefined;
  readonly online: () => boolean;
}

function standardUmgebung(): KiUmgebung {
  return {
    fetch: (...a) => globalThis.fetch(...a),
    speicher: typeof localStorage === 'undefined' ? undefined : localStorage,
    online: () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false),
  };
}

let umgebung: KiUmgebung | undefined;
function u(): KiUmgebung {
  return (umgebung ??= standardUmgebung());
}
/** Nur fuer Tests. */
export function _kiUmgebungSetzen(neu: KiUmgebung | undefined): void {
  umgebung = neu;
  beobachter.forEach((b) => b(zugangLesen()));
}

const beobachter = new Set<(z: KiZugang | undefined) => void>();
/** Meldet jede Aenderung am Zugang (Einstellungen → KI, nach einer Anfrage). Gibt das Abmelden zurueck. */
export function zugangBeobachten(f: (z: KiZugang | undefined) => void): () => void {
  beobachter.add(f);
  return () => beobachter.delete(f);
}

export function zugangLesen(): KiZugang | undefined {
  try {
    const roh = u().speicher?.getItem(SPEICHER_SCHLUESSEL);
    if (!roh) return undefined;
    const z = JSON.parse(roh) as Partial<KiZugang>;
    if (typeof z.schluessel !== 'string' || !z.schluessel) return undefined;
    return { schluessel: z.schluessel, verbunden: z.verbunden === true, geprueftAm: z.geprueftAm };
  } catch {
    return undefined;
  }
}

function zugangSchreiben(z: KiZugang | undefined): void {
  try {
    if (z) u().speicher?.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(z));
    else u().speicher?.removeItem(SPEICHER_SCHLUESSEL);
  } catch {
    // Privater Modus o. ae.: dann eben ohne KI.
  }
  beobachter.forEach((b) => b(z));
}

export function zugangEntfernen(): void {
  zugangSchreiben(undefined);
}

export function istOnline(): boolean {
  return u().online();
}

export type KiFehlergrund = 'offline' | 'nicht-verbunden' | 'gedrosselt' | 'antwort' | 'server' | 'zeit';

export type KiErgebnis<T> =
  | { readonly art: 'ok'; readonly ergebnis: T; readonly nutzung: Nutzung }
  | { readonly art: 'fehler'; readonly grund: KiFehlergrund; readonly nutzung?: Nutzung };

async function senden(body: unknown, schluessel: string, signal?: AbortSignal): Promise<Response | KiFehlergrund> {
  if (!u().online()) return 'offline';
  const zeit = new AbortController();
  const timer = setTimeout(() => zeit.abort(), KI_ZEITLIMIT_MS);
  const abbruch = () => zeit.abort();
  signal?.addEventListener('abort', abbruch);
  try {
    return await u().fetch(KI_PFAD, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [KI_SCHLUESSEL_HEADER]: schluessel },
      body: JSON.stringify(body),
      signal: zeit.signal,
    });
  } catch {
    return zeit.signal.aborted && !signal?.aborted ? 'zeit' : 'offline';
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abbruch);
  }
}

function grundAusStatus(status: number): KiFehlergrund {
  if (status === 401) return 'nicht-verbunden';
  if (status === 429) return 'gedrosselt';
  if (status === 502) return 'antwort';
  return 'server';
}

/**
 * Prueft einen Zugangsschluessel mit einem Testaufruf, der kein Modell
 * fragt und nichts kostet, und speichert ihn mit dem Ergebnis.
 */
export async function zugangPruefen(schluessel: string): Promise<{ verbunden: boolean; grund?: KiFehlergrund }> {
  const s = schluessel.trim();
  if (!s) {
    zugangEntfernen();
    return { verbunden: false, grund: 'nicht-verbunden' };
  }
  const antwort = await senden({ funktion: 'pruefen' }, s);
  if (typeof antwort === 'string') {
    // Offline sagt nichts ueber den Schluessel — er bleibt, Zustand unbekannt.
    zugangSchreiben({ schluessel: s, verbunden: false, geprueftAm: Date.now() });
    return { verbunden: false, grund: antwort };
  }
  const verbunden = antwort.ok;
  zugangSchreiben({ schluessel: s, verbunden, geprueftAm: Date.now() });
  return verbunden ? { verbunden } : { verbunden, grund: grundAusStatus(antwort.status) };
}

type Ergebnis<F extends KiFunktion> = (typeof ANTWORT_SCHEMA)[F]['_output'];

/**
 * Eine Anfrage an die KI. Die Antwort wird hier ein zweites Mal gegen das
 * Schema geprueft (die Funktion tut es schon) — eine App, die sich auf
 * fremdes JSON verlaesst, stuerzt an der ersten Abweichung.
 */
export async function kiAnfrage<F extends KiFunktion>(
  funktion: F,
  modell: ModellId,
  kontext: unknown,
  signal?: AbortSignal,
): Promise<KiErgebnis<Ergebnis<F>>> {
  const zugang = zugangLesen();
  if (!zugang) return { art: 'fehler', grund: 'nicht-verbunden' };
  const antwort = await senden({ funktion, modell, kontext }, zugang.schluessel, signal);
  if (typeof antwort === 'string') return { art: 'fehler', grund: antwort };
  if (!antwort.ok) {
    const grund = grundAusStatus(antwort.status);
    // 502: das Modell hat geantwortet, aber nicht im Schema — gekostet hat es trotzdem.
    if (antwort.status === 502) {
      const n = await antwort
        .json()
        .then((r: { nutzung?: Partial<Nutzung> }) => r.nutzung)
        .catch(() => undefined);
      if (n && typeof n.modell === 'string') return { art: 'fehler', grund, nutzung: nutzungAus(n) };
    }
    if (grund === 'nicht-verbunden' && zugang.verbunden) zugangSchreiben({ ...zugang, verbunden: false, geprueftAm: Date.now() });
    if (antwort.status >= 500 && antwort.status !== 502) console.warn('KI-Funktion antwortet mit', antwort.status);
    return { art: 'fehler', grund };
  }
  let roh: unknown;
  try {
    roh = await antwort.json();
  } catch {
    return { art: 'fehler', grund: 'antwort' };
  }
  const r = roh as { ergebnis?: unknown; nutzung?: Partial<Nutzung> };
  const geprueft = ANTWORT_SCHEMA[funktion].safeParse(r.ergebnis);
  const n = r.nutzung;
  if (!geprueft.success || !n || typeof n.modell !== 'string') {
    console.warn('KI-Antwort passt nicht zum Schema', funktion);
    return { art: 'fehler', grund: 'antwort' };
  }
  if (!zugang.verbunden) zugangSchreiben({ ...zugang, verbunden: true, geprueftAm: Date.now() });
  return {
    art: 'ok',
    ergebnis: geprueft.data as Ergebnis<F>,
    nutzung: nutzungAus(n),
  };
}

function nutzungAus(n: Partial<Nutzung>): Nutzung {
  return {
    modell: String(n.modell),
    eingabe: zahl(n.eingabe),
    ausgabe: zahl(n.ausgabe),
    cacheSchreiben: zahl(n.cacheSchreiben),
    cacheLesen: zahl(n.cacheLesen),
  };
}

function zahl(w: unknown): number {
  return typeof w === 'number' && Number.isFinite(w) && w >= 0 ? Math.round(w) : 0;
}
