import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { kiAnfrage, zugangPruefen, zugangLesen, zugangEntfernen, _kiUmgebungSetzen, KI_SCHLUESSEL_HEADER, KI_PFAD } from './ki';

/**
 * Der Netzaufruf (Lastenheft E4, Abschnitt 3) mit einer fetch-Attrappe —
 * kein Test ruft die echte Funktion oder die API.
 */

let speicher: Map<string, string>;
let aufrufe: { url: string; init: RequestInit }[];
let antworten: (() => Response | Promise<Response>)[];
let online: boolean;

beforeEach(() => {
  speicher = new Map();
  aufrufe = [];
  antworten = [];
  online = true;
  _kiUmgebungSetzen({
    fetch: (async (url: string, init: RequestInit) => {
      aufrufe.push({ url, init });
      const naechste = antworten.shift();
      if (!naechste) throw new TypeError('Netz weg');
      return naechste();
    }) as typeof fetch,
    speicher: { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => void speicher.set(k, v), removeItem: (k) => void speicher.delete(k) },
    online: () => online,
  });
});
afterEach(() => _kiUmgebungSetzen(undefined));

const json = (status: number, body: unknown) => () => new Response(JSON.stringify(body), { status });
const DIALIN = { diagnose: 'Läuft zu schnell.', aenderungen: [{ parameter: 'mg', alt: 4, neu: 3.9 }], handgriff: null, begruendung: 'Sauer.', sicherheit: 'mittel' };
const NUTZUNG = { modell: 'claude-opus-5-5', eingabe: 9000, ausgabe: 500, cacheSchreiben: 0, cacheLesen: 0 };

describe('Zugangsschluessel', () => {
  it('liegt nur im localStorage, nach erfolgreichem Test als verbunden', async () => {
    antworten.push(json(200, { verbunden: true }));
    expect(await zugangPruefen(' geheim ')).toEqual({ verbunden: true });
    expect(aufrufe[0]!.url).toBe(KI_PFAD);
    expect((aufrufe[0]!.init.headers as Record<string, string>)[KI_SCHLUESSEL_HEADER]).toBe('geheim');
    expect(zugangLesen()).toMatchObject({ schluessel: 'geheim', verbunden: true });
  });

  it('falscher Schluessel → nicht verbunden', async () => {
    antworten.push(json(401, { fehler: 'schluessel' }));
    expect(await zugangPruefen('falsch')).toEqual({ verbunden: false, grund: 'nicht-verbunden' });
    expect(zugangLesen()?.verbunden).toBe(false);
  });

  it('leer entfernt den Zugang', async () => {
    speicher.set('bruehwerk.ki.zugang', JSON.stringify({ schluessel: 'x', verbunden: true }));
    await zugangPruefen('  ');
    expect(zugangLesen()).toBeUndefined();
    zugangEntfernen();
  });
});

describe('kiAnfrage', () => {
  beforeEach(() => speicher.set('bruehwerk.ki.zugang', JSON.stringify({ schluessel: 'geheim', verbunden: true })));

  it('liefert Ergebnis und Nutzung', async () => {
    antworten.push(json(200, { ergebnis: DIALIN, nutzung: NUTZUNG }));
    const r = await kiAnfrage('dialin', 'claude-opus-5-5', { a: 1 });
    expect(r).toEqual({ art: 'ok', ergebnis: DIALIN, nutzung: NUTZUNG });
    expect(JSON.parse(aufrufe[0]!.init.body as string)).toEqual({ funktion: 'dialin', modell: 'claude-opus-5-5', kontext: { a: 1 } });
  });

  it('ohne Zugang wird gar nicht gefragt', async () => {
    speicher.clear();
    expect(await kiAnfrage('dialin', 'claude-opus-5-5', {})).toEqual({ art: 'fehler', grund: 'nicht-verbunden' });
    expect(aufrufe).toHaveLength(0);
  });

  it('offline wird gar nicht gefragt', async () => {
    online = false;
    expect(await kiAnfrage('dialin', 'claude-opus-5-5', {})).toEqual({ art: 'fehler', grund: 'offline' });
    expect(aufrufe).toHaveLength(0);
  });

  it('Netzfehler, 401, 429, 502 und kaputtes JSON sind Fehler, keine Ausnahme', async () => {
    expect((await kiAnfrage('dialin', 'claude-opus-5-5', {})).art).toBe('fehler'); // keine Antwort hinterlegt → Netz weg
    antworten.push(json(429, {}));
    expect(await kiAnfrage('dialin', 'claude-opus-5-5', {})).toEqual({ art: 'fehler', grund: 'gedrosselt' });
    antworten.push(json(502, {}));
    expect(await kiAnfrage('dialin', 'claude-opus-5-5', {})).toEqual({ art: 'fehler', grund: 'antwort' });
    antworten.push(() => new Response('{kaputt', { status: 200 }));
    expect(await kiAnfrage('dialin', 'claude-opus-5-5', {})).toEqual({ art: 'fehler', grund: 'antwort' });
    antworten.push(json(401, {}));
    expect(await kiAnfrage('dialin', 'claude-opus-5-5', {})).toEqual({ art: 'fehler', grund: 'nicht-verbunden' });
    expect(zugangLesen()?.verbunden).toBe(false);
  });

  it('eine Antwort, die nicht zum Schema passt, ist ein Fehler', async () => {
    antworten.push(json(200, { ergebnis: { diagnose: 'x' }, nutzung: NUTZUNG }));
    expect(await kiAnfrage('dialin', 'claude-opus-5-5', {})).toEqual({ art: 'fehler', grund: 'antwort' });
  });
});
