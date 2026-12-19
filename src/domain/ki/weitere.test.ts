import { describe, it, expect } from 'vitest';
import { pruefeStartwerte, musterFaellig, pruefeMuster, pruefeVerkostung, baueVerkostungKontext, verkostungHatInhalt, baueStartwerteKontext, baueMusterKontext, type StartRezept } from './weitere';
import { SYSTEM_PROMPT, BARISTA_SPRACHE, nutzerNachricht } from './prompt';
import { KI_FUNKTIONEN } from './modelle';
import { SPIELRAUM_VORGABE } from '../spielraum';

const TAG = 86_400_000;
const JETZT = Date.UTC(2026, 11, 19);

const REZEPTE: StartRezept[] = [
  { rezeptId: 'r-esp', zubereitung: 'Espresso', muehle: { name: 'Sculptor', skala: { typ: 'numerisch', min: 0, max: 10, schritt: 0.05 }, rpmEinstellbar: true }, maschine: { name: 'Mozzafiato', typ: 'espresso', ktEinstellbar: true, fuehrungswert: 'output' } },
  { rezeptId: 'r-po', zubereitung: 'Pour Over', muehle: { name: 'C5 Pro', skala: { typ: 'klicks', min: 0, max: 200, schritt: 1 }, rpmEinstellbar: false }, maschine: { name: 'V60', typ: 'pourover', ktEinstellbar: false, fuehrungswert: 'durchlaufzeit' } },
];

describe('Startwerte', () => {
  it('rundet auf die Skala, laesst unpassende Felder weg, verwirft unbekannte Rezepte', () => {
    const w = pruefeStartwerte(
      {
        rezepte: [
          { rezeptId: 'r-esp', input: 18.04, mg: 2.53, output: 38, zeit: 29.6, pre: 5, kt: 121, rpm: 1000, begruendung: 'Wie Huila, etwas dunkler.' },
          { rezeptId: 'r-po', input: 15, mg: 22.6, output: 250, zeit: 180, pre: 5, kt: 121, rpm: 900, begruendung: '' },
          { rezeptId: 'fremd', input: 18, mg: 2, output: 36, zeit: 30, pre: null, kt: null, rpm: null, begruendung: '' },
        ],
      },
      REZEPTE,
    );
    expect(w).toEqual([
      { rezeptId: 'r-esp', ziel: { input: 18, mg: 2.55, output: 38, zeit: 30, pre: 5, kt: 121, rpm: 1000 }, begruendung: 'Wie Huila, etwas dunkler.' },
      { rezeptId: 'r-po', ziel: { input: 15, mg: 23, output: 250, zeit: 180 }, begruendung: undefined },
    ]);
  });

  it('Mahlwert ausserhalb der Skala → dieses Rezept faellt weg', () => {
    expect(pruefeStartwerte({ rezepte: [{ rezeptId: 'r-esp', input: 18, mg: 12, output: 36, zeit: 30, pre: null, kt: null, rpm: null, begruendung: '' }] }, REZEPTE)).toEqual([]);
  });

  it('Kontext nennt die Rezepte mit ihren Geraeten und aehnliche Kaffees', () => {
    const k = baueStartwerteKontext({
      jetzt: JETZT,
      kaffee: { name: 'Neu', roester: 'R', art: 'single', herkunft: ['Äthiopien'], aufbereitung: 'natural', entkoffeiniert: false, erkenntnisse: [] },
      rezepte: REZEPTE,
      aehnliche: [{ kaffee: { name: 'Alt', herkunft: ['Äthiopien'] }, zubereitung: 'Espresso', ziel: { input: 18, mg: 2.5, output: 40, zeit: 28 } }],
    }) as Record<string, unknown[]>;
    expect(k['rezepte']).toHaveLength(2);
    expect(k['eingestellteRezepteAehnlicherKaffees']).toHaveLength(1);
  });
});

describe('Muster ueber die Zeit', () => {
  const shots = (n: number, abTage: number) => Array.from({ length: n }, (_, i) => JETZT - (abTage - i * 0.5) * TAG);

  it('faellig mit fuenf neuen Shots, frueheste nach einer Woche', () => {
    expect(musterFaellig(undefined, shots(5, 4), JETZT)).toBe(true);
    expect(musterFaellig(undefined, shots(4, 4), JETZT)).toBe(false);
    expect(musterFaellig(JETZT - 6 * TAG, shots(8, 5), JETZT)).toBe(false);
    expect(musterFaellig(JETZT - 8 * TAG, shots(8, 5), JETZT)).toBe(true);
    // Shots vor dem letzten Blick zaehlen nicht.
    expect(musterFaellig(JETZT - 8 * TAG, shots(8, 20), JETZT)).toBe(false);
  });

  it('ein Satz oder nichts', () => {
    expect(pruefeMuster({ satz: 'Läuft seit einer Woche 3 s schneller. Dial-in neu starten?', dialinNeu: true })).toEqual({ satz: 'Läuft seit einer Woche 3 s schneller. Dial-in neu starten?', dialinNeu: true });
    expect(pruefeMuster({ satz: null, dialinNeu: false })).toBeUndefined();
    expect(pruefeMuster({ satz: '  ', dialinNeu: false })).toBeUndefined();
    expect(pruefeMuster({ satz: 'x'.repeat(200), dialinNeu: false })).toBeUndefined();
  });

  it('Kontext: nur die letzten vier Wochen', () => {
    const k = baueMusterKontext({
      jetzt: JETZT,
      kaffee: { name: 'Huila', roester: 'R' },
      rezept: { name: 'Espresso', ziel: { input: 18, mg: 2.5, output: 36, zeit: 30 }, spielraum: SPIELRAUM_VORGABE, modus: 'eingefahren' },
      zubereitung: 'Espresso',
      shots: [40, 20, 3].map((t) => ({ ts: JETZT - t * TAG, ist: { input: 18, mg: 2.5, output: 36, zeit: 27 }, urteil: 'okay', befunde: [] })),
    }) as { shots: unknown[] };
    expect(k.shots).toHaveLength(2);
  });
});

describe('Verkostung in Worte', () => {
  it('nur erhobene Angaben gehen mit', () => {
    const e = { groessen: { Säure: 'lebendig' }, auffaelligkeiten: [], aromen: ['Frucht › Beere › Erdbeere'], stichworte: ' saftig ' };
    expect(baueVerkostungKontext(e)).toEqual({ geschmack: { Säure: 'lebendig' }, aromen: ['Frucht › Beere › Erdbeere'], stichworte: 'saftig' });
    expect(verkostungHatInhalt(e)).toBe(true);
    expect(verkostungHatInhalt({ groessen: {}, auffaelligkeiten: [], aromen: [] })).toBe(false);
  });

  it('leere Notiz ist keine Notiz', () => {
    expect(pruefeVerkostung({ notiz: '  ' })).toBeUndefined();
    expect(pruefeVerkostung({ notiz: ' Saftig, Erdbeere. ' })).toBe('Saftig, Erdbeere.');
  });
});

describe('Prompts — Barista-Sprache (Lastenheft 6)', () => {
  it('jede Funktion verlangt Deutsch in der Du-Form und nennt gute und schlechte Beispiele', () => {
    for (const f of KI_FUNKTIONEN) {
      expect(SYSTEM_PROMPT[f]).toContain(BARISTA_SPRACHE);
    }
    expect(BARISTA_SPRACHE).toContain('Du-Form');
    for (const gut of ['Läuft zu schnell', 'mahl gröber', '2 Klicks feiner', 'channelt', 'sitzt']) expect(BARISTA_SPRACHE).toContain(gut);
    for (const schlecht of ['Befund', 'Extraktionsdefizit', 'Parameteranpassung']) expect(BARISTA_SPRACHE).toContain(schlecht);
  });

  it('der feste Teil enthaelt nichts Veraenderliches — sonst greift kein Cache', () => {
    for (const f of KI_FUNKTIONEN) expect(SYSTEM_PROMPT[f]).not.toMatch(/\d{4}-\d{2}-\d{2}|undefined|\[object/);
  });

  it('die Nutzernachricht traegt den Kontext als JSON', () => {
    expect(nutzerNachricht('dialin', { a: 1 })).toContain('"a": 1');
  });
});
