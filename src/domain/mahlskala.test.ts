import { describe, it, expect } from 'vitest';
import { aufStufe, ausLinear, linearerSchritt, mahlLinear, naechsteStufe, stufenBeispiel } from './mahlskala';
import { neuerWert } from './diagnose';
import { mahlText } from './rezept';
import { mahlwertRunden, schrittweiteText } from './ki/dialin';

const DREI = { typ: 'klicks', min: 0, max: 200, schritt: 1, stufen: 3 } as const;
const GANZ = { typ: 'klicks', min: 0, max: 200, schritt: 1 } as const;
const SCULPTOR = { typ: 'numerisch', min: 0, max: 10, schritt: 0.05 } as const;

function lauf(start: number, richtung: 1 | -1, schritte: number): number[] {
  const aus = [start];
  for (let i = 0; i < schritte; i++) aus.push(naechsteStufe(aus.at(-1)!, richtung, DREI));
  return aus;
}

describe('Klicks mit drei Stufen je Zahl (Julian, 31.12.2026)', () => {
  it('zählt 15,0 · 15,1 · 15,2 · 16,0 und genauso zurück', () => {
    expect(lauf(15, 1, 5)).toEqual([15, 15.1, 15.2, 16, 16.1, 16.2]);
    expect(lauf(16.1, -1, 5)).toEqual([16.1, 16, 15.2, 15.1, 15, 14.2]);
  });

  it('jede Stellung von 0 bis 200 überlebt Hin- und Rückrechnung, die Achse ist gleichmäßig', () => {
    let mg = 0;
    for (let i = 0; i < 600; i++) {
      expect(ausLinear(mahlLinear(mg, DREI), DREI)).toBe(mg);
      const danach = naechsteStufe(mg, 1, DREI);
      expect(mahlLinear(danach, DREI) - mahlLinear(mg, DREI)).toBeCloseTo(1 / 3, 9);
      mg = danach;
    }
    expect(mg).toBe(200);
  });

  it('eine Stufe, die es nicht gibt, wird die letzte der Zahl', () => {
    expect(aufStufe(15.3, DREI)).toBe(15.2);
    expect(aufStufe(15.9, DREI)).toBe(15.2);
    expect(aufStufe(15.1, DREI)).toBe(15.1);
  });

  it('schreibt die Stufe immer mit', () => {
    expect(mahlText(15, DREI)).toBe('15,0');
    expect(mahlText(15.2, DREI, true)).toBe('15,2 Klicks');
    expect(mahlText(15, GANZ)).toBe('15');
    expect(stufenBeispiel(3)).toBe('15,0 · 15,1 · 15,2 · 16,0');
  });

  it('andere Skalen bleiben unberührt', () => {
    expect(mahlLinear(2.55, SCULPTOR)).toBe(2.55);
    expect(aufStufe(2.55, SCULPTOR)).toBe(2.55);
    expect(linearerSchritt(SCULPTOR)).toBe(0.05);
    expect(naechsteStufe(15, 1, GANZ)).toBe(16);
  });

  it('das Regelwerk geht über die Zahl hinweg', () => {
    const feiner = { parameter: 'mg', richtung: 'feiner', schritte: 2 } as const;
    expect(neuerWert(feiner, 16.1, { skala: DREI })).toBe(15.2);
    expect(neuerWert(feiner, 15.2, { skala: DREI, richtung: 'hoeher-feiner' })).toBe(16.1);
    expect(neuerWert(feiner, 3.75, { skala: SCULPTOR })).toBe(3.65);
    expect(neuerWert({ parameter: 'output', richtung: 'mehr', schritte: 2 }, 36, { skala: DREI })).toBe(38);
  });

  it('ein KI-Wert landet auf einer Stellung, und die KI kennt die Stufen', () => {
    expect(mahlwertRunden(15.4, DREI)).toBe(15.2);
    expect(mahlwertRunden(22.4, GANZ)).toBe(22);
    expect(schrittweiteText(DREI)).toContain('15,2 · 16,0');
    expect(schrittweiteText(SCULPTOR)).toBe(0.05);
  });
});
