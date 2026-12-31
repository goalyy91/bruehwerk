import { describe, it, expect } from 'vitest';
import { zahl, mitEinheit, liesZahl, wirksameGrenzen, EINHEIT_ABSTAND as A } from './zahl';

describe('zahl — deutsch, ohne Ausnahmen (Lastenheft E1, Audit F-30)', () => {
  it('schreibt das Komma', () => {
    expect(zahl(2.55)).toBe('2,55');
    expect(zahl(17.8)).toBe('17,8');
    expect(zahl(250)).toBe('250');
  });
  it('rundet auf die gewünschten Stellen', () => {
    expect(zahl(2.555, { stellen: 2 })).toBe('2,56');
    expect(zahl(17.84, { stellen: 1 })).toBe('17,8');
    expect(zahl(93.4, { stellen: 0 })).toBe('93');
  });
  it('zeigt feste Nachkommastellen nur auf Wunsch', () => {
    expect(zahl(2.5, { stellen: 2 })).toBe('2,5');
    expect(zahl(2.5, { stellen: 2, fest: true })).toBe('2,50');
    expect(zahl(18, { stellen: 1, mindestens: 1 })).toBe('18,0');
  });
  it('gruppiert nicht, außer auf Wunsch', () => {
    expect(zahl(1250)).toBe('1250');
    expect(zahl(1250, { gruppieren: true })).toBe('1.250');
  });
  it('setzt Vorzeichen und typografisches Minus', () => {
    expect(zahl(2, { vorzeichen: true })).toBe('+2');
    expect(zahl(-0.4)).toBe('−0,4');
    expect(zahl(0, { vorzeichen: true })).toBe('0');
  });
  it('zeigt nie NaN', () => {
    expect(zahl(Number.NaN)).toBe('–');
    expect(zahl(Infinity)).toBe('–');
  });
});

describe('mitEinheit', () => {
  it('trennt mit geschütztem Leerzeichen', () => {
    expect(mitEinheit(17.8, 'g')).toBe(`17,8${A}g`);
    expect(mitEinheit(250, 'g')).toBe(`250${A}g`);
    expect(mitEinheit(93, '°C')).toBe(`93${A}°C`);
  });
  it('hängt %, × und ° direkt an', () => {
    expect(mitEinheit(60, '%')).toBe('60%');
    expect(mitEinheit(2, '×')).toBe('2×');
  });
  it('ohne Einheit bleibt die Zahl', () => {
    expect(mitEinheit(2.55, '')).toBe('2,55');
  });
});

describe('liesZahl', () => {
  it('versteht Komma und Punkt', () => {
    expect(liesZahl('2,55')).toBe(2.55);
    expect(liesZahl('2.55')).toBe(2.55);
    expect(liesZahl(' 17,8 ')).toBe(17.8);
    expect(liesZahl(',5')).toBe(0.5);
    expect(liesZahl('18,')).toBe(18);
  });
  it('versteht beide Minuszeichen', () => {
    expect(liesZahl('-3')).toBe(-3);
    expect(liesZahl('−3')).toBe(-3);
  });
  it('macht aus Leerem oder Unlesbarem null, nie 0 (K64)', () => {
    expect(liesZahl('')).toBeNull();
    expect(liesZahl('  ')).toBeNull();
    expect(liesZahl('-')).toBeNull();
    expect(liesZahl('abc')).toBeNull();
    expect(liesZahl('2,5,5')).toBeNull();
    expect(liesZahl('1e3')).toBeNull();
  });
  it('liest zurück, was zahl() schreibt', () => {
    for (const w of [0, 2.55, 17.8, 250, -0.4, 93]) expect(liesZahl(zahl(w))).toBe(w);
  });
});

describe('wirksameGrenzen — eine Grenze, die der Wert schon überschreitet, gilt nicht', () => {
  it('innerhalb und ohne Wert: unverändert', () => {
    expect(wirksameGrenzen(5, 0, 10)).toEqual({ min: 0, max: 10 });
    expect(wirksameGrenzen(10, 0, 10)).toEqual({ min: 0, max: 10 });
    expect(wirksameGrenzen(null, 0, 10)).toEqual({ min: 0, max: 10 });
  });
  it('über dem Maximum: nach oben offen, kein Sprung auf das Maximum', () => {
    expect(wirksameGrenzen(24, 0, 10)).toEqual({ min: 0, max: undefined });
  });
  it('unter dem Minimum: frei bis 0, nie ins Negative', () => {
    expect(wirksameGrenzen(5, 10, 240)).toEqual({ min: 0, max: 240 });
    expect(wirksameGrenzen(0, 0.1)).toEqual({ min: 0, max: undefined });
  });
});
