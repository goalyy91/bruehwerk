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

  it('Reihenfolge aus dem Ranking, Bohne aus dem gemeinsamen Vorschlag', () => {
    const k = naechsteKandidaten(rangiert, (id) => (id === 'cappu' ? 'decaf' : undefined));
    expect(k).toEqual([
      { getraenkId: 'cappu', kaffeeId: 'decaf' },
      { getraenkId: 'espresso', kaffeeId: undefined },
      { getraenkId: 'pourover', kaffeeId: undefined },
    ]);
  });

  it('höchstens so viele wie verlangt', () => {
    expect(naechsteKandidaten(rangiert, () => undefined, 2)).toHaveLength(2);
  });
});
