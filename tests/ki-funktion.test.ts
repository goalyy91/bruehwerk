import { describe, it, expect, beforeEach } from 'vitest';
import {
  bearbeite,
  Drossel,
  schluesselStimmt,
  MAX_ANFRAGEN_JE_STUNDE,
  MAX_FEHLVERSUCHE_JE_STUNDE,
  SCHLUESSEL_HEADER,
  type Abhaengigkeiten,
  type ModellAnfrage,
} from '../api/ki';

/**
 * Die Vercel-Funktion /api/ki (Lastenheft E4, Abschnitt 3) — ohne echte API:
 * `fragen` ist eine Attrappe. `npm test` ruft nie die Claude-API.
 */

const DIALIN_OK = {
  diagnose: 'Läuft zu schnell, sauer — unterextrahiert.',
  aenderungen: [{ parameter: 'mg', alt: 4, neu: 3.9 }],
  handgriff: null,
  begruendung: 'Zwei Shots in Folge zu kurz.',
  sicherheit: 'hoch',
};
const NUTZUNG = { modell: 'claude-opus-5-5', eingabe: 8000, ausgabe: 400, cacheSchreiben: 0, cacheLesen: 1200 };

let gefragt: ModellAnfrage[];
let logs: string[];
let antwort: unknown;
let jetzt: number;

function abh(env: Abhaengigkeiten['env'] = { ANTHROPIC_API_KEY: 'sk-test', BRUEHWERK_KI_SCHLUESSEL: 'geheim' }): Abhaengigkeiten {
  return {
    env,
    jetzt: () => jetzt,
    fragen: async (a) => {
      gefragt.push(a);
      return { ergebnis: antwort, nutzung: NUTZUNG };
    },
    log: (c) => logs.push(c),
  };
}

function anfrage(body: unknown, schluessel: string | null = 'geheim', adresse = '1.2.3.4'): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-forwarded-for': adresse };
  if (schluessel !== null) headers[SCHLUESSEL_HEADER] = schluessel;
  return new Request('https://bruehwerk.test/api/ki', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
}

const DIALIN = { funktion: 'dialin', modell: 'claude-opus-5-5', kontext: { rezept: { name: 'Espresso' } } };

beforeEach(() => {
  gefragt = [];
  logs = [];
  antwort = DIALIN_OK;
  jetzt = 1_700_000_000_000;
});

describe('Zugangsschutz', () => {
  it('ohne Schluessel → 401, das Modell wird nicht gefragt', async () => {
    const r = await bearbeite(anfrage(DIALIN, null), abh(), new Drossel());
    expect(r.status).toBe(401);
    expect(gefragt).toHaveLength(0);
  });

  it('falscher Schluessel → 401', async () => {
    const r = await bearbeite(anfrage(DIALIN, 'falsch'), abh(), new Drossel());
    expect(r.status).toBe(401);
    expect(gefragt).toHaveLength(0);
  });

  it('ohne eingerichteten Schluessel in Vercel → 503, nie offen', async () => {
    const r = await bearbeite(anfrage(DIALIN, ''), abh({ ANTHROPIC_API_KEY: 'sk' }), new Drossel());
    expect(r.status).toBe(503);
    expect(gefragt).toHaveLength(0);
  });

  it('nach 20 Fehlversuchen derselben Adresse ist auch der richtige Schluessel eine Stunde gesperrt', async () => {
    const d = new Drossel();
    for (let i = 0; i < MAX_FEHLVERSUCHE_JE_STUNDE; i++) await bearbeite(anfrage(DIALIN, 'falsch'), abh(), d);
    expect((await bearbeite(anfrage(DIALIN), abh(), d)).status).toBe(429);
    expect((await bearbeite(anfrage(DIALIN, 'geheim', '9.9.9.9'), abh(), d)).status).toBe(200);
    jetzt += 3_600_001;
    expect((await bearbeite(anfrage(DIALIN), abh(), d)).status).toBe(200);
  });

  it('vergleicht in konstanter Zeit auch bei ungleicher Laenge', () => {
    expect(schluesselStimmt('geheim', 'geheim')).toBe(true);
    expect(schluesselStimmt('geheim-und-mehr', 'geheim')).toBe(false);
    expect(schluesselStimmt(null, 'geheim')).toBe(false);
  });

  it('nur POST', async () => {
    const r = await bearbeite(new Request('https://bruehwerk.test/api/ki'), abh(), new Drossel());
    expect(r.status).toBe(405);
  });
});

describe('Pruefaufruf', () => {
  it('meldet verbunden, ohne das Modell zu fragen', async () => {
    const r = await bearbeite(anfrage({ funktion: 'pruefen' }), abh(), new Drossel());
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ verbunden: true });
    expect(gefragt).toHaveLength(0);
  });

  it('ohne ANTHROPIC_API_KEY ist die KI nicht verbunden', async () => {
    const r = await bearbeite(anfrage({ funktion: 'pruefen' }), abh({ BRUEHWERK_KI_SCHLUESSEL: 'geheim' }), new Drossel());
    expect(r.status).toBe(503);
  });
});

describe('Anfrage und Antwort', () => {
  it('gibt Ergebnis und Nutzung zurueck', async () => {
    const r = await bearbeite(anfrage(DIALIN), abh(), new Drossel());
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ergebnis: DIALIN_OK, nutzung: NUTZUNG });
    expect(gefragt).toEqual([{ funktion: 'dialin', modell: 'claude-opus-5-5', kontext: { rezept: { name: 'Espresso' } } }]);
  });

  it('eine Antwort, die nicht zum Schema passt → 502 mit Nutzung, nichts Halbes', async () => {
    antwort = { diagnose: 'x' };
    const r = await bearbeite(anfrage(DIALIN), abh(), new Drossel());
    expect(r.status).toBe(502);
    expect(await r.json()).toEqual({ fehler: 'antwort', nutzung: NUTZUNG });
    expect(logs).toEqual(['antwort-ungueltig dialin schema']);
  });

  it('unbekannte Funktion, unbekanntes Modell, kaputtes JSON → 400', async () => {
    const d = new Drossel();
    expect((await bearbeite(anfrage({ ...DIALIN, funktion: 'chat' }), abh(), d)).status).toBe(400);
    expect((await bearbeite(anfrage({ ...DIALIN, modell: 'gpt' }), abh(), d)).status).toBe(400);
    expect((await bearbeite(anfrage('{kaputt'), abh(), d)).status).toBe(400);
    expect(gefragt).toHaveLength(0);
  });

  it('zu grosser Kontext → 413', async () => {
    const r = await bearbeite(anfrage({ ...DIALIN, kontext: { x: 'a'.repeat(120_000) } }), abh(), new Drossel());
    expect(r.status).toBe(413);
  });

  it('drosselt nach 60 Anfragen je Stunde', async () => {
    const d = new Drossel();
    for (let i = 0; i < MAX_ANFRAGEN_JE_STUNDE; i++) expect((await bearbeite(anfrage(DIALIN), abh(), d)).status).toBe(200);
    expect((await bearbeite(anfrage(DIALIN), abh(), d)).status).toBe(429);
    jetzt += 3_600_001;
    expect((await bearbeite(anfrage(DIALIN), abh(), d)).status).toBe(200);
  });

  it('ein Fehler der API → 503, geloggt wird nur der Code, kein Inhalt', async () => {
    const a = abh();
    const r = await bearbeite(anfrage(DIALIN), { ...a, fragen: async () => Promise.reject(new Error('Espresso-Inhalt')) }, new Drossel());
    expect(r.status).toBe(503);
    expect(logs).toEqual(['api-fehler dialin netz']);
    expect(logs.join()).not.toContain('Espresso');
  });
});
