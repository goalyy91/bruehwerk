import { describe, it, expect } from 'vitest';
import { istAusErfassung } from './erfassung';

const ziel = { input: 18, mg: 2.55, kt: 121, output: 36, pre: 6, zeit: 28 };
const eingestellt = { input: 18, mg: 2.55, rpm: undefined, kt: 121 };

describe('istAusErfassung — was die Shot-Erfassung in den Shot schreibt', () => {
  it('eine geänderte Preinfusion wird gespeichert, nicht das Ziel (Audit F-04: 9 s → 6 s)', () => {
    expect(istAusErfassung(eingestellt, { pre: 9 }, ziel).pre).toBe(9);
  });

  it('ohne Eingabe gilt das Ziel — auch für Preinfusion', () => {
    expect(istAusErfassung(eingestellt, {}, ziel)).toEqual({ ...eingestellt, output: 36, pre: 6, zeit: 28 });
  });

  it('Output und Zeit aus der Eingabe, Einstellwerte unverändert durchgereicht', () => {
    const ist = istAusErfassung({ ...eingestellt, mg: 2.5 }, { output: 37.2, zeit: 31 }, ziel);
    expect(ist).toMatchObject({ mg: 2.5, output: 37.2, zeit: 31, pre: 6 });
  });

  it('die Wassertemperatur kommt am Shot an (28.12.2026: ging bisher verloren)', () => {
    expect(istAusErfassung({ input: 15, mg: 65, temperatur: 93 }, {}, ziel).temperatur).toBe(93);
  });

  it('ohne Preinfusion im Profil (Pour Over) bleibt sie leer', () => {
    const { pre: _pre, ...ohnePre } = ziel;
    expect(istAusErfassung(eingestellt, {}, ohnePre).pre).toBeUndefined();
  });

  it('Profil ohne Preinfusion: die Platzhalter-0 des Feldes ist keine Messung', () => {
    const { pre: _pre, ...ohnePre } = ziel;
    expect(istAusErfassung(eingestellt, { pre: 0 }, ohnePre).pre).toBeUndefined();
    expect(istAusErfassung(eingestellt, { pre: 4 }, ohnePre).pre).toBe(4);
  });
});
