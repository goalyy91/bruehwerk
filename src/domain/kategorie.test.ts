import { describe, expect, it } from 'vitest';
import { kategorieName, kategorien } from './kategorie';

const g = (...namen: string[]) => namen.map((kategorie) => ({ kategorie }));

describe('kategorien', () => {
  it('nennt jede Kategorie einmal, alphabetisch', () => {
    expect(kategorien(g('Milchgetränk', 'Filter', 'Milchgetränk', 'Espresso'))).toEqual(['Espresso', 'Filter', 'Milchgetränk']);
  });
  it('fasst Schreibweisen zusammen und nimmt die häufigste', () => {
    expect(kategorien(g('milchgetränk ', 'Milchgetränk', 'Milchgetränk', ' MILCHGETRÄNK'))).toEqual(['Milchgetränk']);
  });
  it('lässt leere weg', () => expect(kategorien(g('', '  '))).toEqual([]));
});

describe('kategorieName', () => {
  it('erzeugt über Groß/Klein und Leerzeichen keine Doppelten', () => {
    expect(kategorieName('  milch  getränk ', ['Milch Getränk'])).toBe('Milch Getränk');
    expect(kategorieName('FILTER', ['Filter'])).toBe('Filter');
  });
  it('nimmt Neues ohne überflüssige Leerzeichen', () => expect(kategorieName('  Kalte   Sachen ', ['Filter'])).toBe('Kalte Sachen'));
});
