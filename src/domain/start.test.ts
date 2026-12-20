import { describe, it, expect } from 'vitest';
import { startbildschirmVon, naechsteKandidaten, STARTBILDSCHIRM_NAMEN } from './start';

describe('Startbildschirm-Umschaltung (E5, Lastenheft 4.1)', () => {
  it('ohne Einstellung: „Mein nächster Kaffee“ ist Standard', () => {
    expect(startbildschirmVon(undefined)).toBe('naechster');
    expect(startbildschirmVon({})).toBe('naechster');
  });

  it('die Wahl gilt, in beide Richtungen', () => {
    expect(startbildschirmVon({ startbildschirm: 'bar' })).toBe('bar');
    expect(startbildschirmVon({ startbildschirm: 'naechster' })).toBe('naechster');
  });

  it('beide Varianten haben einen Namen für die Einstellung', () => {
    expect(STARTBILDSCHIRM_NAMEN).toEqual({ naechster: 'Mein nächster Kaffee', bar: 'Bar' });
  });
});

describe('naechsteKandidaten — nichts Neues erfinden (E5, 4.1)', () => {
  const rangiert = [{ id: 'cappu' }, { id: 'espresso' }, { id: 'pourover' }];
  const pos = (getraenkId: string, kaffeeId: string, ts: number) => ({ getraenkId, kaffeeId, ts });

  it('Reihenfolge aus dem Ranking, Bohne = die zuletzt für dieses Getränk genommene', () => {
    const k = naechsteKandidaten(rangiert, [pos('cappu', 'kiambu', 1), pos('cappu', 'decaf', 3), pos('espresso', 'kiambu', 2)], new Set(['kiambu', 'decaf']));
    expect(k.map((x) => x.getraenkId)).toEqual(['cappu', 'espresso', 'pourover']);
    expect(k[0]!.kaffeeId).toBe('decaf');
    expect(k[1]!.kaffeeId).toBe('kiambu');
    expect(k[2]!.kaffeeId).toBeUndefined();
  });

  it('eine inzwischen inaktive Bohne wird nicht vorgeschlagen — die nächstältere aktive schon', () => {
    const k = naechsteKandidaten(rangiert, [pos('cappu', 'kiambu', 1), pos('cappu', 'alt', 3)], new Set(['kiambu']));
    expect(k[0]!.kaffeeId).toBe('kiambu');
  });

  it('„x von 20 zuletzt“ zählt nur das Fenster der letzten 20', () => {
    const viele = [...Array.from({ length: 25 }, (_, i) => pos('cappu', 'kiambu', i)), ...Array.from({ length: 5 }, (_, i) => pos('espresso', 'kiambu', 100 + i))];
    const k = naechsteKandidaten(rangiert, viele, new Set(['kiambu']));
    expect(k[0]).toMatchObject({ anzahl: 15, fenster: 20 });
    expect(k[1]).toMatchObject({ anzahl: 5, fenster: 20 });
  });

  it('höchstens so viele wie verlangt', () => {
    expect(naechsteKandidaten(rangiert, [], new Set(), 2)).toHaveLength(2);
  });
});
