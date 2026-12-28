import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { _datenbankZuruecksetzen } from '../daten/db';
import { alle } from '../daten/ablage';
import { _kiUmgebungSetzen } from '../daten/ki';
import { bestand, schreiben } from './bestand.svelte';
import { kiLage, dialinVorschlagHolen, regelDialin, vorschlagUebernehmen, vorschlagAblehnen, ausShotVorschlag, uebernommenerVorschlag, offenerVorschlag, vorschlagAmShotAblegen, nachholen, dialinFragtAutomatisch, musterHolen, musterPruefen } from './ki.svelte';
import { snackbar, rueckgaengigAusloesen, verwerfen } from '../muster/snackbar.svelte';
import { MUEHLE_SCULPTOR, BRUEHGERAET_MOZZAFIATO, SETUP_ESPRESSO, SYMPTOME_STAMM } from '../daten/stammdaten';
import type { Shot, Profil, Kaffee } from '../daten/schema';

/**
 * E4 — die Stelle, an der KI und Regelwerk zusammenkommen: Rueckfall mit
 * Grund, Rechnen vom Ist in der Richtung der Muehle (F-06), Buchen der
 * Nutzung, Uebernehmen mit Rueckgaengig, Nachholen. Das Netz ist eine
 * Attrappe — `npm test` ruft nie die echte API (Lastenheft 3).
 */
const T0 = new Date('2026-12-19T08:00:00+01:00').getTime();

const PROFIL: Profil = {
  id: 'p1',
  kaffeeId: 'k1',
  setupId: SETUP_ESPRESSO.id,
  name: 'Espresso',
  standard: true,
  ziel: { input: 18, mg: 2.6, output: 36, pre: 5, zeit: 28, kt: 121 },
  spielraum: { zeit: 2, output: 0.4, durchlaufzeit: 5 },
  modus: 'dialin',
} as Profil;

const KAFFEE = {
  id: 'k1',
  name: 'Huila',
  roester: 'Röster',
  aktiv: true,
  art: 'single',
  herkunft: ['Kolumbien'],
  entkoffeiniert: false,
  erkenntnisse: [],
  komponenten: [],
  chargeIds: [],
} as unknown as Kaffee;

function shot(id: string, ts: number, extra: Partial<Shot> = {}): Shot {
  return {
    id,
    ts,
    kaffeeId: 'k1',
    chargeId: 'c1',
    profilId: 'p1',
    setupId: SETUP_ESPRESSO.id,
    ist: { input: 18, mg: 2.55, output: 36, pre: 5, zeit: 22, kt: 121 },
    istHerkunft: {},
    portionen: 1,
    urteil: 'daneben',
    befunde: [
      { symptomId: 'sauer', staerke: 'leicht' },
      { symptomId: 'duenn', staerke: 'leicht' },
      { symptomId: 'schnell', staerke: 'leicht' },
    ],
    ...extra,
  };
}

let anfragen = 0;
function kiAntwortet(ergebnis: unknown, status = 200) {
  anfragen = 0;
  const speicher = new Map<string, string>([['bruehwerk.ki.zugang', JSON.stringify({ schluessel: 'geheim', verbunden: true })]]);
  _kiUmgebungSetzen({
    fetch: async () => {
      anfragen += 1;
      return new Response(
        JSON.stringify({ ergebnis, nutzung: { modell: 'claude-opus-5-5', eingabe: 8000, ausgabe: 600, cacheSchreiben: 0, cacheLesen: 0 } }),
        { status },
      );
    },
    speicher: { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => void speicher.set(k, v), removeItem: (k) => void speicher.delete(k) },
    online: () => true,
  });
  kiLage.zugang = { schluessel: 'geheim', verbunden: true };
  kiLage.online = true;
}

const GUTE_ANTWORT = {
  diagnose: 'Läuft zu schnell, sauer — unterextrahiert.',
  aenderungen: [{ parameter: 'mg', alt: 2.6, neu: 2.52 }],
  handgriff: null,
  begruendung: 'Eine Stufe feiner, dann zieht er länger.',
  sicherheit: 'hoch',
};

describe('KI im Dial-in (E4)', () => {
  beforeEach(async () => {
    await _datenbankZuruecksetzen();
    bestand.shots = [];
    bestand.kinutzung = [];
    bestand.einstellungen = undefined;
    bestand.kaffees = [KAFFEE];
    bestand.profile = [];
    bestand.setups = [SETUP_ESPRESSO];
    bestand.muehlen = [MUEHLE_SCULPTOR];
    bestand.bruehgeraete = [BRUEHGERAET_MOZZAFIATO];
    bestand.symptome = [...SYMPTOME_STAMM];
    bestand.chargen = [];
    await schreiben('profil', PROFIL);
    kiLage.zugang = undefined;
    kiLage.online = true;
    verwerfen();
  });

  afterEach(() => _kiUmgebungSetzen(undefined));

  it('ohne Verbindung: Regelwerk, gerechnet vom Ist des Shots (F-06), mit Grund', async () => {
    await schreiben('shot', shot('s1', T0));
    const e = await dialinVorschlagHolen(bestand.shots[0]!);
    expect(e.art).toBe('vorschlag');
    if (e.art !== 'vorschlag') return;
    expect(e.rueckfall).toBe('nicht-verbunden');
    expect(e.vorschlag.quelle).toBe('regel');
    // Ist 2,55, einen Schritt (0,05) feiner → 2,50 — nicht vom Ziel 2,60 aus.
    expect(e.vorschlag.aenderungen).toEqual([{ parameter: 'mg', alt: 2.6, neu: 2.5 }]);
  });

  it('Regelwerk: eine Mühle, die andersherum zählt, dreht die Richtung (Lastenheft 8)', async () => {
    bestand.muehlen = [{ ...MUEHLE_SCULPTOR, richtung: 'hoeher-feiner' }];
    await schreiben('shot', shot('s1', T0, { ist: { input: 18, mg: 2.5, output: 36, pre: 5, zeit: 22, kt: 121 } }));
    const e = regelDialin(bestand.shots[0]!);
    // feiner heisst hier: hoehere Zahl — 2,50 → 2,55
    expect(e.art === 'vorschlag' && e.vorschlag.aenderungen[0]?.neu).toBe(2.55);
  });

  it('mit KI: Vorschlag gerundet auf die Skala, Nutzung gebucht', async () => {
    kiAntwortet(GUTE_ANTWORT);
    await schreiben('shot', shot('s1', T0));
    const e = await dialinVorschlagHolen(bestand.shots[0]!);
    expect(anfragen).toBe(1);
    expect(e.art === 'vorschlag' && e.vorschlag.quelle).toBe('llm');
    // 2,52 liegt zwischen zwei Stufen der Sculptor (0,05) → 2,50.
    expect(e.art === 'vorschlag' && e.vorschlag.aenderungen).toEqual([{ parameter: 'mg', alt: 2.6, neu: 2.5 }]);
    expect(bestand.kinutzung).toHaveLength(1);
    expect((await alle('kinutzung'))[0]).toMatchObject({ funktion: 'dialin', modell: 'claude-opus-5-5', eingabe: 8000 });
  });

  it('Antwort außerhalb der Skala → Regelwerk, die Nutzung zählt trotzdem', async () => {
    kiAntwortet({ ...GUTE_ANTWORT, aenderungen: [{ parameter: 'mg', alt: 2.6, neu: 12 }] });
    await schreiben('shot', shot('s1', T0));
    const e = await dialinVorschlagHolen(bestand.shots[0]!);
    expect(e.art === 'vorschlag' && e.vorschlag.quelle).toBe('regel');
    expect(e.rueckfall).toBe('antwort');
    expect(bestand.kinutzung).toHaveLength(1);
  });

  it('Antwort im falschen Schema (502): Regelwerk, die mitgeschickte Nutzung wird gebucht', async () => {
    kiAntwortet({ falsch: true }, 502);
    await schreiben('shot', shot('s1', T0));
    const e = await dialinVorschlagHolen(bestand.shots[0]!);
    expect(e.rueckfall).toBe('antwort');
    expect(bestand.kinutzung).toHaveLength(1);
  });

  it('Fehler der Funktion (401) → Regelwerk mit „nicht verbunden“', async () => {
    kiAntwortet({}, 401);
    await schreiben('shot', shot('s1', T0));
    const e = await dialinVorschlagHolen(bestand.shots[0]!);
    expect(e.rueckfall).toBe('nicht-verbunden');
    expect(e.art === 'vorschlag' && e.vorschlag.quelle).toBe('regel');
  });

  it('Monatslimit erreicht → Regelwerk, keine Anfrage', async () => {
    kiAntwortet(GUTE_ANTWORT);
    // 8 € bei 0,86 €/$ ≈ 9,30 $ — eine Million Ausgabe-Tokens Opus sind 20 $.
    await schreiben('kinutzung', { id: 'n1', ts: Date.now(), funktion: 'dialin', modell: 'claude-opus-5-5', eingabe: 0, ausgabe: 1_000_000, cacheSchreiben: 0, cacheLesen: 0 });
    await schreiben('shot', shot('s1', T0));
    const e = await dialinVorschlagHolen(bestand.shots[0]!);
    expect(anfragen).toBe(0);
    expect(e.rueckfall).toBe('limit');
  });

  it('Übernehmen: neuer Ausgangswert, Vorschlag übernommen, Rückgängig stellt beides zurück', async () => {
    await schreiben('shot', shot('s1', T0));
    const v = { quelle: 'llm' as const, diagnose: 'zu schnell', aenderungen: [{ parameter: 'mg' as const, alt: 2.6, neu: 2.5 }] };
    expect(await vorschlagUebernehmen('s1', v, 'claude-opus-5-5')).toBe(true);
    expect(bestand.profile[0]!.ziel.mg).toBe(2.5);
    expect(bestand.shots[0]!.vorschlag).toMatchObject({ zustand: 'uebernommen', quelle: 'llm', parameter: 'mg', neu: 2.5 });
    expect(uebernommenerVorschlag('p1')?.vorschlag.aenderungen[0]?.neu).toBe(2.5);
    expect(snackbar.aktuell?.text).toBe('Übernommen');
    rueckgaengigAusloesen();
    // Erst das Rezept, dann der Shot: der Shot ist der letzte Schritt.
    await vi.waitFor(() => expect(uebernommenerVorschlag('p1')).toBeUndefined(), { timeout: 4000 });
    expect(bestand.profile[0]!.ziel.mg).toBe(2.6);
  });

  it('Historie (E4b): abgelehnter KI-Vorschlag bleibt wie gespeichert, „doch übernehmen“ schreibt genau seine Werte', async () => {
    await schreiben('shot', shot('s1', T0));
    const v = {
      quelle: 'llm' as const,
      diagnose: 'Sauer und zu schnell – unterextrahiert',
      aenderungen: [{ parameter: 'mg' as const, alt: 2.6, neu: 2.45 }],
      begruendung: 'Lief zu schnell.',
      sicherheit: 'hoch' as const,
    };
    await vorschlagAblehnen('s1', v, 'claude-opus-5-5');
    const gespeichert = bestand.shots[0]!.vorschlag!;
    expect(gespeichert).toMatchObject({ zustand: 'abgelehnt', quelle: 'llm', modell: 'claude-opus-5-5', begruendung: 'Lief zu schnell.' });
    // Aus dem Gespeicherten zurückgelesen, nicht neu gerechnet: 2,45 statt der Regelwerk-Schrittweite.
    expect(await vorschlagUebernehmen('s1', ausShotVorschlag(gespeichert), gespeichert.modell)).toBe(true);
    expect(bestand.profile[0]!.ziel.mg).toBe(2.45);
    expect(bestand.shots[0]!.vorschlag).toMatchObject({ zustand: 'uebernommen', quelle: 'llm', modell: 'claude-opus-5-5', sicherheit: 'hoch' });
  });

  it('Später: der Vorschlag hängt offen am Shot und steht beim nächsten Shot oben', async () => {
    await schreiben('shot', shot('s1', T0));
    const e = regelDialin(bestand.shots[0]!);
    if (e.art !== 'vorschlag') throw new Error('erwartet Vorschlag');
    await vorschlagAmShotAblegen('s1', e);
    expect(offenerVorschlag('p1')?.vorschlag.diagnose).toBe('Sauer und zu schnell – unterextrahiert');
  });

  it('Auf Knopfdruck: fragt im Dial-in nicht von selbst, der Knopf holt trotzdem die KI', async () => {
    kiAntwortet(GUTE_ANTWORT);
    await schreiben('shot', shot('s1', T0));
    const imDialin = { ...PROFIL, modus: 'dialin' as const };
    expect(dialinFragtAutomatisch(imDialin, bestand.shots[0]!)).toBe(true);
    bestand.einstellungen = { ki: { funktionen: { dialin: { knopf: true } } } } as never;
    expect(dialinFragtAutomatisch(imDialin, bestand.shots[0]!)).toBe(false);
    const e = await dialinVorschlagHolen(bestand.shots[0]!);
    expect(e).toMatchObject({ art: 'vorschlag', vorschlag: { quelle: 'llm' } });
  });

  it('Muster auf Knopfdruck: nichts beim Start, eine Anfrage beim Antippen', async () => {
    kiAntwortet({ satz: 'Seit zwei Wochen laufen deine Shots schneller.', dialinNeu: false });
    for (let i = 0; i < 6; i++) await schreiben('shot', shot(`m${i}`, T0 + i));
    bestand.einstellungen = { ki: { funktionen: { muster: { knopf: true } } } } as never;
    await musterPruefen(T0 + 100);
    expect(anfragen).toBe(0);
    await musterHolen(bestand.profile[0]!);
    expect(anfragen).toBe(1);
  });

  it('Nachholen: offline abgelegter Regelwerk-Vorschlag wird durch die KI ersetzt, solange der Shot der letzte ist', async () => {
    await schreiben('shot', shot('s1', T0));
    const e = regelDialin(bestand.shots[0]!);
    if (e.art !== 'vorschlag') throw new Error('erwartet Vorschlag');
    await vorschlagAmShotAblegen('s1', { ...e, rueckfall: 'offline' });
    expect(bestand.shots[0]!.vorschlag?.nachholen).toBe(true);

    kiAntwortet(GUTE_ANTWORT);
    await nachholen();
    expect(bestand.shots[0]!.vorschlag).toMatchObject({ quelle: 'llm', zustand: 'offen' });
    expect(bestand.shots[0]!.vorschlag?.nachholen).toBeUndefined();
  });

  it('Nachholen: nicht, wenn inzwischen ein neuerer Shot da ist', async () => {
    await schreiben('shot', shot('s1', T0));
    const e = regelDialin(bestand.shots[0]!);
    if (e.art !== 'vorschlag') throw new Error('erwartet Vorschlag');
    await vorschlagAmShotAblegen('s1', { ...e, rueckfall: 'offline' });
    await schreiben('shot', shot('s2', T0 + 60_000, { urteil: 'okay', befunde: [] }));
    kiAntwortet(GUTE_ANTWORT);
    await nachholen();
    expect(anfragen).toBe(0);
  });
});
