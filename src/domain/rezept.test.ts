import { describe, it, expect } from 'vitest';
import {
  rezeptName,
  rezeptMarke,
  wirksameGeraete,
  mahlLabel,
  mahlText,
  skalaBereinigt,
  fuerMuehle,
  zielZeile,
  aehnlichstesRezept,
  startwerteAusZubereitung,
  komponentenSumme,
  istZubereitungsName,
} from './rezept';

const ZUB = { id: 'z', name: 'Pour Over · Sculptor · V60', muehleId: 'sculptor', bruehgeraetId: 'v60' };
const GERAETE = {
  muehlen: [
    { id: 'sculptor', name: 'Timemore Sculptor 076S', kurzname: 'Sculptor' },
    { id: 'k6', name: 'KINGrinder K6', kurzname: 'K6' },
  ],
  bruehgeraete: [{ id: 'v60', name: 'Hario V60 02', kurzname: 'V60' }],
};

describe('Rezeptname und Marke', () => {
  it('ein Rezept ohne Namen heisst wie seine Zubereitung, eine Variante wie sie selbst', () => {
    expect(rezeptName({}, ZUB)).toBe('Pour Over · Sculptor · V60');
    expect(rezeptName({ name: 'Ristretto' }, ZUB)).toBe('Ristretto');
  });

  it('abweichende Muehle: Kuerzel der wirksamen Geraete statt „Variante“', () => {
    expect(rezeptMarke({ muehleId: 'k6' }, ZUB, GERAETE)).toBe('V60 · K6');
    expect(rezeptMarke({ name: 'hell', muehleId: 'k6' }, ZUB, GERAETE)).toBe('V60 · K6');
    expect(rezeptMarke({ name: 'hell' }, ZUB, GERAETE)).toBe('Variante');
    expect(rezeptMarke({}, ZUB, GERAETE)).toBeUndefined();
    // Dieselbe Muehle wie der Standard ist keine Abweichung.
    expect(rezeptMarke({ muehleId: 'sculptor' }, ZUB, GERAETE)).toBeUndefined();
  });

  it('wirksame Geraete: Standard, ausser das Rezept weicht ab', () => {
    expect(wirksameGeraete({}, ZUB)).toMatchObject({ muehleId: 'sculptor', muehleAbweichend: false });
    expect(wirksameGeraete({ muehleId: 'k6' }, ZUB)).toMatchObject({ muehleId: 'k6', muehleAbweichend: true, bruehgeraetId: 'v60' });
  });
});

describe('Begriffe folgen der Muehle', () => {
  it('Klicks an der Klickmuehle, Mahlgrad mit Skalenstellen sonst', () => {
    expect(mahlLabel('klicks')).toBe('Klicks');
    expect(mahlLabel('numerisch')).toBe('Mahlgrad');
    expect(mahlText(2.55, { typ: 'numerisch', schritt: 0.05 })).toBe('2,55');
    expect(mahlText(2.5, { typ: 'numerisch', schritt: 0.05 })).toBe('2,50');
    expect(mahlText(65, { typ: 'klicks', schritt: 1 }, true)).toBe('65 Klicks');
  });

  it('Klickskala: uebrig gebliebene Dezimalgrenzen fallen weg, ein Schritt unter 1 heisst Stufen', () => {
    expect(skalaBereinigt({ typ: 'klicks', min: 0, max: 10, schritt: 0.1 })).toEqual({ typ: 'klicks', min: 0, max: 200, schritt: 1, stufen: 3 });
    expect(skalaBereinigt({ typ: 'klicks', min: 10, max: 240, schritt: 0.5, stufen: 1 })).toEqual({ typ: 'klicks', min: 10, max: 240, schritt: 1, stufen: 1 });
  });

  it('gueltige Skalen bleiben unveraendert', () => {
    const k6 = { typ: 'klicks', min: 10, max: 240, schritt: 1 } as const;
    const sculptor = { typ: 'numerisch', min: 0, max: 10, schritt: 0.05 } as const;
    expect(skalaBereinigt(k6)).toBe(k6);
    expect(skalaBereinigt(sculptor)).toBe(sculptor);
  });

  it('Diagnosetexte sprechen an der Klickmuehle von Klicks', () => {
    expect(fuerMuehle('Mahlgrad feiner, Schrittweite nach Stärke', 'klicks')).toBe('weniger Klicks (feiner), Schrittweite nach Stärke');
    expect(fuerMuehle('Mahlgrad gröber, KT prüfen', 'klicks')).toBe('mehr Klicks (gröber), KT prüfen');
    expect(fuerMuehle('Mahlgrad feiner', 'numerisch')).toBe('Mahlgrad feiner');
  });

  it('Zielwerte in einer Zeile: Output vor Zeit, Mahlgrad zuletzt', () => {
    expect(zielZeile({ input: 18, mg: 2.55, output: 36, zeit: 30 }, { typ: 'numerisch', schritt: 0.05 })).toBe(
      '18\u00A0g → 36\u00A0g · 30\u00A0s · 2,55',
    );
    expect(zielZeile({ input: 15, mg: 24, output: 250, zeit: 180 }, { typ: 'klicks', schritt: 1 })).toContain('3:00 · 24 Klicks');
  });
});

describe('Startwerte (Audit F-12)', () => {
  const k = (rezeptId: string, roestgrad: number | undefined, zuletzt: number | undefined, mg = 2.5) => ({
    rezeptId,
    setupId: 'z',
    ziel: { input: 18, mg, output: 36, zeit: 30 },
    roestgrad,
    zuletztGenutzt: zuletzt,
  });

  it('nimmt das Rezept derselben Zubereitung mit dem naechsten Roestgrad, dann das zuletzt genutzte', () => {
    expect(aehnlichstesRezept('z', 3, [k('a', 1, 100), k('b', 3, 50), k('c', 4, 200)])?.rezeptId).toBe('b');
    expect(aehnlichstesRezept('z', 3, [k('a', 2, 100), k('c', 4, 200)])?.rezeptId).toBe('c');
    expect(aehnlichstesRezept('z', undefined, [k('a', 2, 100), k('c', 4, 200)])?.rezeptId).toBe('c');
  });

  it('ignoriert Rezepte ohne Shot und andere Zubereitungen', () => {
    expect(aehnlichstesRezept('z', 3, [k('a', 3, undefined)])).toBeUndefined();
    expect(aehnlichstesRezept('y', 3, [k('a', 3, 1)])).toBeUndefined();
  });

  it('aus der Zubereitung: nie 0, Mahlgrad vom juengsten an der Muehle, sonst Skalenmitte', () => {
    const skala = { typ: 'numerisch' as const, min: 0, max: 10, schritt: 0.05 };
    expect(startwerteAusZubereitung({ typ: 'espresso', skala, ktEinstellbar: true, ktReferenz: [119, 120, 121] })).toEqual({
      input: 18, mg: 5, output: 36, zeit: 30, kt: 120,
    });
    expect(startwerteAusZubereitung({ typ: 'espresso', skala, letzterMahlgrad: 2.55 }).mg).toBe(2.55);
    expect(startwerteAusZubereitung({ typ: 'pourover', skala, startwerte: { mg: 6.2, output: 240 } })).toMatchObject({ mg: 6.2, output: 240, temperatur: 94 });
    expect(startwerteAusZubereitung({ typ: 'moka', skala: { typ: 'klicks', min: 0, max: 0, schritt: 1 } }).mg).toBe(1);
  });
});

describe('Blend-Summe', () => {
  it('sagt, was fehlt oder zu viel ist', () => {
    expect(komponentenSumme([undefined])).toBeUndefined();
    expect(komponentenSumme([60, 40])?.satz).toBe('Summe 100\u00a0%');
    expect(komponentenSumme([60, 35])?.satz).toBe('fehlen 5\u00a0%');
    expect(komponentenSumme([60, 50])?.satz).toBe('10\u00a0% zu viel');
    expect(komponentenSumme([60, undefined])?.stimmt).toBe(false);
  });
});

describe('Ist der Profilname nur der Name der Zubereitung?', () => {
  it('ganzer Name, ein Abschnitt oder die Art des Bruehgeraets', () => {
    expect(istZubereitungsName('Espresso', 'Espresso · Sculptor · Mozzafiato', 'espresso')).toBe(true);
    expect(istZubereitungsName('V60', 'Pour Over · Sculptor · V60', 'pourover')).toBe(true);
    expect(istZubereitungsName('pour over', 'Pour Over · K6 · V60', 'pourover')).toBe(true);
    expect(istZubereitungsName('Moka', 'Moka · K6 · Bialetti 3 Tassen', 'moka')).toBe(true);
    expect(istZubereitungsName('Moka groß', 'Moka · K6 · Bialetti 3 Tassen', 'moka')).toBe(false);
    expect(istZubereitungsName('Ristretto', 'Espresso · Sculptor · Mozzafiato', 'espresso')).toBe(false);
  });
});
