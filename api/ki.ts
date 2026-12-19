/**
 * Vercel-Funktion `/api/ki` — E4, Lastenheft Abschnitt 3.
 *
 * Die einzige Stelle mit dem Claude-API-Schluessel (`ANTHROPIC_API_KEY`,
 * Umgebungsvariable in Vercel). Nimmt Funktion, Modell und Kontext von der
 * App, baut den Prompt, fragt das Modell mit strukturierter Ausgabe, prueft
 * die Antwort gegen das Schema und gibt Ergebnis plus Tokens zurueck.
 *
 * Absicherung (Pflicht, das Repo ist oeffentlich und die Adresse bekannt):
 * - Zugangsschluessel `BRUEHWERK_KI_SCHLUESSEL` im Header
 *   `x-bruehwerk-schluessel`, verglichen in konstanter Zeit. Falsch → 401.
 * - Drossel: hoechstens 60 Anfragen je Stunde, und hoechstens 20
 *   Fehlversuche je Stunde und Adresse. Die Zaehler leben im Speicher der
 *   Funktion — eine einfache Bremse, keine Abrechnung (das harte Limit setzt
 *   die Console, 15 $ im Monat).
 * - Kontext hoechstens 100 KB.
 *
 * Datenschutz (Abschnitt 9): diese Funktion loggt keine Inhalte, nur
 * Fehlercodes.
 *
 * Relative Importe mit `.js`: Vercel fuehrt die Funktion als Node-ESM aus,
 * und dort braucht ein relativer Import die Endung.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { ANTWORT_SCHEMA } from '../src/domain/ki/antworten.js';
import { KI_FUNKTIONEN, MODELLE, MODELL_IDS, type KiFunktion, type ModellId, type Nutzung } from '../src/domain/ki/modelle.js';
import { SYSTEM_PROMPT, nutzerNachricht } from '../src/domain/ki/prompt.js';

export const SCHLUESSEL_HEADER = 'x-bruehwerk-schluessel';
export const MAX_ANFRAGEN_JE_STUNDE = 60;
export const MAX_FEHLVERSUCHE_JE_STUNDE = 20;
export const MAX_KONTEXT_BYTES = 100_000;
const STUNDE = 3_600_000;

/** Wie gruendlich jede Funktion nachdenkt — Dial-in gruendlich, die Notiz knapp. */
export const AUFWAND: Readonly<Record<KiFunktion, 'low' | 'medium' | 'high'>> = {
  dialin: 'high',
  startwerte: 'medium',
  muster: 'medium',
  verkostung: 'low',
};

const MAX_TOKENS: Readonly<Record<KiFunktion, number>> = {
  dialin: 16000,
  startwerte: 16000,
  muster: 8000,
  verkostung: 4000,
};

const Anfrage = z.discriminatedUnion('funktion', [
  z.object({ funktion: z.literal('pruefen') }),
  z.object({
    funktion: z.enum(KI_FUNKTIONEN),
    modell: z.enum(MODELL_IDS as [ModellId, ...ModellId[]]),
    kontext: z.record(z.string(), z.unknown()),
  }),
]);

export interface ModellAnfrage {
  readonly funktion: KiFunktion;
  readonly modell: ModellId;
  readonly kontext: Record<string, unknown>;
}

/** Ergebnis eines Modellaufrufs — `ergebnis` undefined heisst: unbrauchbare Antwort. */
export interface ModellAntwort {
  readonly ergebnis: unknown;
  readonly nutzung: Nutzung;
  /** Warum unbrauchbar, fuers Log — nie Inhalt. */
  readonly stop?: string;
}

export interface Abhaengigkeiten {
  readonly env: { readonly ANTHROPIC_API_KEY?: string; readonly BRUEHWERK_KI_SCHLUESSEL?: string };
  readonly jetzt: () => number;
  readonly fragen: (anfrage: ModellAnfrage, apiKey: string) => Promise<ModellAntwort>;
  readonly log: (code: string) => void;
}

/* ------------------------------------------------------------------ */
/* Drossel                                                             */
/* ------------------------------------------------------------------ */

export class Drossel {
  private anfragen: number[] = [];
  private fehlversuche = new Map<string, number[]>();

  private static frisch(liste: number[], jetzt: number): number[] {
    return liste.filter((t) => jetzt - t < STUNDE);
  }

  /** true = diese Anfrage darf durch (und wird gezaehlt). */
  anfrage(jetzt: number): boolean {
    this.anfragen = Drossel.frisch(this.anfragen, jetzt);
    if (this.anfragen.length >= MAX_ANFRAGEN_JE_STUNDE) return false;
    this.anfragen.push(jetzt);
    return true;
  }

  gesperrt(adresse: string, jetzt: number): boolean {
    const liste = Drossel.frisch(this.fehlversuche.get(adresse) ?? [], jetzt);
    this.fehlversuche.set(adresse, liste);
    return liste.length >= MAX_FEHLVERSUCHE_JE_STUNDE;
  }

  fehlversuch(adresse: string, jetzt: number): void {
    const liste = Drossel.frisch(this.fehlversuche.get(adresse) ?? [], jetzt);
    liste.push(jetzt);
    this.fehlversuche.set(adresse, liste);
    if (this.fehlversuche.size > 1000) this.fehlversuche.clear();
  }
}

/* ------------------------------------------------------------------ */
/* Kern                                                                */
/* ------------------------------------------------------------------ */

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/** Vergleich in konstanter Zeit — ueber Hashes, damit auch die Laenge nichts verraet. */
export function schluesselStimmt(gegeben: string | null, erwartet: string): boolean {
  if (!gegeben) return false;
  const a = createHash('sha256').update(gegeben).digest();
  const b = createHash('sha256').update(erwartet).digest();
  return timingSafeEqual(a, b);
}

function adresseVon(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unbekannt';
}

export async function bearbeite(request: Request, d: Abhaengigkeiten, drossel: Drossel): Promise<Response> {
  if (request.method !== 'POST') return json(405, { fehler: 'methode' });
  const jetzt = d.jetzt();
  const erwartet = d.env.BRUEHWERK_KI_SCHLUESSEL;
  if (!erwartet) {
    d.log('nicht-eingerichtet');
    return json(503, { fehler: 'nicht-eingerichtet' });
  }
  const adresse = adresseVon(request);
  if (drossel.gesperrt(adresse, jetzt)) return json(429, { fehler: 'gedrosselt' });
  if (!schluesselStimmt(request.headers.get(SCHLUESSEL_HEADER), erwartet)) {
    drossel.fehlversuch(adresse, jetzt);
    return json(401, { fehler: 'schluessel' });
  }

  const text = await request.text();
  if (text.length > MAX_KONTEXT_BYTES) return json(413, { fehler: 'zu-gross' });
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    return json(400, { fehler: 'anfrage' });
  }
  const anfrage = Anfrage.safeParse(roh);
  if (!anfrage.success) return json(400, { fehler: 'anfrage' });

  const apiKey = d.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    d.log('ohne-api-schluessel');
    return json(503, { fehler: 'nicht-eingerichtet' });
  }
  if (anfrage.data.funktion === 'pruefen') return json(200, { verbunden: true });
  if (!drossel.anfrage(jetzt)) return json(429, { fehler: 'gedrosselt' });

  const { funktion, modell, kontext } = anfrage.data;
  let antwort: ModellAntwort;
  try {
    antwort = await d.fragen({ funktion, modell, kontext }, apiKey);
  } catch (fehler) {
    const status = fehler instanceof Anthropic.APIError ? fehler.status : undefined;
    d.log(`api-fehler ${funktion} ${status ?? 'netz'}`);
    if (status === 429) return json(429, { fehler: 'gedrosselt' });
    return json(503, { fehler: 'api' });
  }
  const geprueft = ANTWORT_SCHEMA[funktion].safeParse(antwort.ergebnis);
  if (!geprueft.success) {
    d.log(`antwort-ungueltig ${funktion} ${antwort.stop ?? 'schema'}`);
    // Auch eine unbrauchbare Antwort hat Tokens gekostet — die App soll sie zaehlen koennen.
    return json(502, { fehler: 'antwort', nutzung: antwort.nutzung });
  }
  return json(200, { ergebnis: geprueft.data, nutzung: antwort.nutzung });
}

/* ------------------------------------------------------------------ */
/* Der echte Modellaufruf                                              */
/* ------------------------------------------------------------------ */

/**
 * Strukturierte Ausgabe statt Tool-Use: Opus 5.5 und Sonnet 5.5 nehmen kein
 * erzwungenes Werkzeug mehr. Der System-Prompt ist fuer jede Funktion fest
 * und wird zwischengespeichert (`cache_control`). Fuer Opus und Sonnet ist
 * der serverseitige Ersatz bei einer Ablehnung eingeschaltet
 * (`fallbacks: 'default'`) — bei Kaffeefragen praktisch nie noetig, kostet
 * aber nichts, solange er nicht greift.
 */
export async function frageClaude(anfrage: ModellAnfrage, apiKey: string): Promise<ModellAntwort> {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 85_000 });
  const mitErsatz = anfrage.modell !== MODELLE.haiku;
  const antwort = await client.beta.messages.parse({
    model: anfrage.modell,
    max_tokens: MAX_TOKENS[anfrage.funktion],
    ...(mitErsatz ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
    system: [{ type: 'text', text: SYSTEM_PROMPT[anfrage.funktion], cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: nutzerNachricht(anfrage.funktion, anfrage.kontext) }],
    output_config: {
      effort: AUFWAND[anfrage.funktion],
      format: betaZodOutputFormat(ANTWORT_SCHEMA[anfrage.funktion]),
    },
  });
  const u = antwort.usage;
  const nutzung: Nutzung = {
    modell: antwort.model,
    eingabe: u.input_tokens,
    ausgabe: u.output_tokens,
    cacheSchreiben: u.cache_creation_input_tokens ?? 0,
    cacheLesen: u.cache_read_input_tokens ?? 0,
  };
  if (antwort.stop_reason !== 'end_turn') return { ergebnis: undefined, nutzung, stop: antwort.stop_reason ?? 'unbekannt' };
  return { ergebnis: antwort.parsed_output, nutzung };
}

const drossel = new Drossel();

export async function POST(request: Request): Promise<Response> {
  return bearbeite(
    request,
    {
      env: { ANTHROPIC_API_KEY: process.env['ANTHROPIC_API_KEY'], BRUEHWERK_KI_SCHLUESSEL: process.env['BRUEHWERK_KI_SCHLUESSEL'] },
      jetzt: () => Date.now(),
      fragen: frageClaude,
      log: (code) => console.error(`ki: ${code}`),
    },
    drossel,
  );
}
