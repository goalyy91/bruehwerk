import { describe, it, expect } from 'vitest';
import { beschreibeAbweichung } from './abweichung';

const NBSP = '\u00A0';

describe('beschreibeAbweichung', () => {
  it('nennt eine Abweichung als Satz nach der Größe (Lastenheft: „2 g mehr als Ziel“)', () => {
    expect(beschreibeAbweichung('output', 36, 38, { einheit: 'g' })).toEqual({
      ton: 'achtung',
      satz: `2${NBSP}g mehr als Ziel`,
      innerhalb: false,
    });
    expect(beschreibeAbweichung('output', 36, 35.2, { einheit: 'g' }).satz).toBe(`0,8${NBSP}g weniger als Ziel`);
    expect(beschreibeAbweichung('zeit', 30, 34, { einheit: 's', stellen: 0 }).satz).toBe(`4${NBSP}s länger als Ziel`);
    expect(beschreibeAbweichung('durchlaufzeit', 180, 170, { einheit: 's', stellen: 0 }).satz).toBe(
      `10${NBSP}s kürzer als Ziel`,
    );
  });

  it('innerhalb des Spielraums: „im Rahmen“, exakt: „genau im Ziel“ — beides gut', () => {
    expect(beschreibeAbweichung('output', 36, 36.3, { einheit: 'g' })).toEqual({
      ton: 'gut',
      satz: 'im Rahmen',
      innerhalb: true,
    });
    expect(beschreibeAbweichung('output', 36, 36, { einheit: 'g' }).satz).toBe('genau im Ziel');
    // In der Anzeigegenauigkeit gleich → genau, nicht „0 g mehr“.
    expect(beschreibeAbweichung('output', 36, 36.04, { einheit: 'g' }).satz).toBe('genau im Ziel');
  });

  it('entscheidet über die Domäne: der Rand gehört zum Spielraum, mit Epsilon (F-17/F-46)', () => {
    // 25,2 → 25,6 ist binär knapp über 0,4 — muss trotzdem innerhalb sein.
    expect(beschreibeAbweichung('output', 25.2, 25.6, { einheit: 'g' }).innerhalb).toBe(true);
    expect(beschreibeAbweichung('output', 25.2, 25.7, { einheit: 'g' }).innerhalb).toBe(false);
    expect(beschreibeAbweichung('zeit', 30, 32, { einheit: 's' }).innerhalb).toBe(true);
  });

  it('nimmt einen eigenen Spielraum je Profil', () => {
    expect(beschreibeAbweichung('zeit', 30, 33, { einheit: 's', spielraum: 4 }).innerhalb).toBe(true);
    expect(beschreibeAbweichung('zeit', 30, 33, { einheit: 's', spielraum: 1 }).innerhalb).toBe(false);
  });
});
