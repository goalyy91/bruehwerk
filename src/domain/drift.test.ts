import { describe, it, expect } from 'vitest';
import { driftHinweis } from './drift';

describe('driftHinweis — siebte Regelzeile, ab Audit F-08 erst bei zwei Shots in Folge', () => {
  const spielraum = { zeit: 2, output: 0.4, durchlaufzeit: 5 };
  const ok = (zeit: number) => ({ zeit, urteil: 'okay' as const });

  it('ein einzelner schneller Shot reicht nicht (der Fall aus dem Audit)', () => {
    expect(driftHinweis([ok(28), ok(29), ok(24)], 28, 'zeit', spielraum)).toBeUndefined();
  });

  it('zwei Shots in Folge schneller als Ziel minus Spielraum → Hinweis', () => {
    const hinweis = driftHinweis([ok(28), ok(25), ok(24)], 28, 'zeit', spielraum);
    expect(hinweis).toContain('Drift oder neue Packung');
    expect(hinweis).toContain('als Alltagskorrektur');
  });

  it('nie nach „sehr gut“ — weder beim letzten noch beim vorletzten Shot', () => {
    expect(driftHinweis([ok(25), { zeit: 24, urteil: 'sehr gut' }], 28, 'zeit', spielraum)).toBeUndefined();
    expect(driftHinweis([{ zeit: 25, urteil: 'sehr gut' }, ok(24)], 28, 'zeit', spielraum)).toBeUndefined();
  });

  it('E4: nie nach einem Shot mit Stern („Bester bisher“, früher „sehr gut“)', () => {
    expect(driftHinweis([ok(25), { zeit: 24, urteil: 'okay', stern: true }], 28, 'zeit', spielraum)).toBeUndefined();
    expect(driftHinweis([{ zeit: 25, urteil: 'okay', stern: true }, ok(24)], 28, 'zeit', spielraum)).toBeUndefined();
  });

  it('nicht bei „daneben“ — dafür ist die Diagnose da', () => {
    expect(driftHinweis([ok(25), { zeit: 24, urteil: 'daneben' }], 28, 'zeit', spielraum)).toBeUndefined();
  });

  it('innerhalb des Spielraums ist Streuung, kein Drift — die Grenze gehört dazu', () => {
    expect(driftHinweis([ok(26), ok(26)], 28, 'zeit', spielraum)).toBeUndefined();
  });

  it('langsamer als das Ziel ist kein Fall für „feiner“', () => {
    expect(driftHinweis([ok(32), ok(33)], 28, 'zeit', spielraum)).toBeUndefined();
  });

  it('Durchlaufzeit misst gegen ihren eigenen Spielraum', () => {
    expect(driftHinweis([ok(176), ok(176)], 180, 'durchlaufzeit', spielraum)).toBeUndefined();
    expect(driftHinweis([ok(170), ok(172)], 180, 'durchlaufzeit', spielraum)).toBeDefined();
  });

  it('ohne zwei Shots kein Hinweis', () => {
    expect(driftHinweis([ok(20)], 28, 'zeit', spielraum)).toBeUndefined();
    expect(driftHinweis([], 28, 'zeit', spielraum)).toBeUndefined();
  });
});
