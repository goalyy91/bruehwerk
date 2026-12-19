import { describe, it, expect } from 'vitest';
import { GROESSEN, balanceAbstand, berechneBalance, berechneKomplexitaet, berechneGesamt, hatStern, urteilStufe, zusammenfassung } from './tasting';

describe('GROESSEN aus dem Konzept', () => {
  it('sind sechs, in Bogen-Reihenfolge (konzept.md:798-804)', () => {
    expect(GROESSEN.map((g) => g.id)).toEqual(['saeure', 'koerper', 'bitterkeit', 'aroma', 'suesse', 'nachklang']);
  });

  it('die drei bipolaren zuerst, dann die drei einseitigen', () => {
    expect(GROESSEN.slice(0, 3).every((g) => g.art === 'bipolar')).toBe(true);
    expect(GROESSEN.slice(3).every((g) => g.art === 'einseitig')).toBe(true);
  });

  it('jede Groesse traegt genau fuenf Woerter', () => {
    for (const g of GROESSEN) expect(g.woerter).toHaveLength(5);
  });
});

describe('Balance — mittlerer Abstand der bipolaren Groessen zur Mitte', () => {
  it('ist 0, wenn alle drei auf der Mitte stehen', () => {
    expect(balanceAbstand({ saeure: 2, koerper: 2, bitterkeit: 2 })).toBe(0);
    expect(berechneBalance({ saeure: 2, koerper: 2, bitterkeit: 2 })).toBe('ausgewogen');
  });

  it('ist 2, wenn alle drei an einem Rand stehen', () => {
    expect(balanceAbstand({ saeure: 0, koerper: 0, bitterkeit: 0 })).toBe(2);
    expect(berechneBalance({ saeure: 4, koerper: 4, bitterkeit: 4 })).toBe('weit vom Ziel');
  });

  it('mittelt ueber alle drei, nicht nur eine', () => {
    // Abstaende 0, 1, 2 -> Mittel 1
    expect(balanceAbstand({ saeure: 2, koerper: 1, bitterkeit: 0 })).toBe(1);
    expect(berechneBalance({ saeure: 2, koerper: 1, bitterkeit: 0 })).toBe('leicht betont');
  });
});

describe('Komplexitaet — aus der Zahl der gefundenen Aromen', () => {
  it('keine Aromen', () => {
    expect(berechneKomplexitaet(0)).toBe('keine Aromen');
  });

  it('wenige Aromen sind einfach', () => {
    expect(berechneKomplexitaet(1)).toBe('einfach');
    expect(berechneKomplexitaet(2)).toBe('einfach');
  });

  it('mehr Aromen werden vielschichtig, dann komplex', () => {
    expect(berechneKomplexitaet(3)).toBe('vielschichtig');
    expect(berechneKomplexitaet(5)).toBe('vielschichtig');
    expect(berechneKomplexitaet(6)).toBe('komplex');
  });
});

describe('Gesamt — kommt aus dem Shot-Urteil, keine zweite Note (K38)', () => {
  it('gibt das Urteilswort der Oberflaeche zurueck (E4: Daneben / Passt)', () => {
    expect(berechneGesamt('daneben')).toBe('Daneben');
    expect(berechneGesamt('okay')).toBe('Passt');
    expect(berechneGesamt('offen')).toBe('offen');
  });

  it("altes 'sehr gut' und 'referenz' erscheinen als „Passt“ mit Stern", () => {
    expect(berechneGesamt('sehr gut')).toBe('Passt');
    expect(berechneGesamt('referenz')).toBe('Passt');
    expect(hatStern({ urteil: 'referenz' })).toBe(true);
    expect(hatStern({ urteil: 'okay', stern: true })).toBe(true);
    expect(hatStern({ urteil: 'okay' })).toBe(false);
    expect(urteilStufe('sehr gut')).toBe('okay');
    expect(urteilStufe('offen')).toBeUndefined();
  });
});

describe('zusammenfassung — ersetzt die Balance/Komplexitaet/Gesamt-Zeilen (Rueckmeldung 2026-08-26)', () => {
  const MITTE = { saeure: 2, koerper: 2, bitterkeit: 2 };

  it('ohne Auffaelligkeiten endet der Satz mit einem Punkt', () => {
    expect(zusammenfassung(MITTE, 0, 0)).toBe('Ausgewogen, keine Aromen.');
  });

  it('groschreibt den Satzanfang', () => {
    expect(zusammenfassung(MITTE, 3, 0)).toBe('Ausgewogen, vielschichtig.');
  });

  it('eine Auffaelligkeit steht in der Einzahl', () => {
    expect(zusammenfassung(MITTE, 2, 1)).toBe('Ausgewogen, einfach — eine Auffälligkeit notiert.');
  });

  it('mehrere Auffaelligkeiten stehen in der Mehrzahl mit Zahl', () => {
    expect(zusammenfassung(MITTE, 2, 3)).toBe('Ausgewogen, einfach — 3 Auffälligkeiten notiert.');
  });

  it('nennt nie ein Urteilswort (daneben/okay/sehr gut/Referenz)', () => {
    const satz = zusammenfassung({ saeure: 0, koerper: 0, bitterkeit: 0 }, 6, 2);
    expect(satz).not.toMatch(/daneben|okay|sehr gut|Referenz/i);
  });
});
