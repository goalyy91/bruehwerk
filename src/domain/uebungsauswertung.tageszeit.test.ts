import { describe, it, expect } from 'vitest';
import { trefferNachTageszeit, tageszeitSatz, tageszeitVon, MINDEST_ANTWORTEN_TAGESZEIT } from './uebungsauswertung';

const um = (stunde: number) => new Date(2026, 11, 20, stunde, 15).getTime();

describe('Trefferquote nach Tageszeit (E5c)', () => {
  it('ordnet Stunden den vier Tageszeiten zu, die Nacht dem Abend', () => {
    expect(tageszeitVon(um(5))).toBe('morgen');
    expect(tageszeitVon(um(10))).toBe('morgen');
    expect(tageszeitVon(um(11))).toBe('mittag');
    expect(tageszeitVon(um(14))).toBe('nachmittag');
    expect(tageszeitVon(um(18))).toBe('abend');
    expect(tageszeitVon(um(2))).toBe('abend');
  });

  it('Quote erst ab 30 Antworten, reverse und ungewertete zählen nicht', () => {
    const morgens = Array.from({ length: MINDEST_ANTWORTEN_TAGESZEIT }, (_, i) => ({
      form: 'freierAbruf' as const,
      ergebnis: i < 21 ? ('richtig' as const) : i < 24 ? ('teilweise' as const) : ('falsch' as const),
      zeitstempel: um(8),
    }));
    const abends = Array.from({ length: 29 }, () => ({ form: 'familie' as const, ergebnis: 'richtig' as const, zeitstempel: um(20) }));
    const rest = [
      { form: 'reverse' as const, ergebnis: 'richtig' as const, zeitstempel: um(20) },
      { form: 'kontrast' as const, ergebnis: undefined, zeitstempel: um(20) },
    ];
    const b = trefferNachTageszeit([...morgens, ...abends, ...rest]);
    const morgen = b.find((x) => x.key === 'morgen')!;
    expect(morgen).toMatchObject({ anzahl: 30, richtig: 21, teilweise: 3 });
    expect(morgen.quote).toBeCloseTo(0.7);
    const abend = b.find((x) => x.key === 'abend')!;
    expect(abend.anzahl).toBe(29);
    expect(abend.quote).toBeUndefined();
  });

  it('Satz nur bei zwei Blöcken mit Daten und deutlichem Abstand', () => {
    const block = (key: 'morgen' | 'abend', quote?: number) => ({ key, label: key, anzahl: 30, richtig: 0, teilweise: 0, quote });
    expect(tageszeitSatz([block('morgen', 0.8)])).toBeUndefined();
    expect(tageszeitSatz([block('morgen', 0.8), block('abend', 0.6)])).toBe('Am sichersten riechst du morgens.');
    expect(tageszeitSatz([block('morgen', 0.65), block('abend', 0.6)])).toBe('Deine Nase ist zu jeder Tageszeit ungefähr gleich gut.');
  });
});
