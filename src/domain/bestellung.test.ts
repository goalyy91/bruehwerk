import { describe, it, expect } from 'vitest';
import { fortsetzenBei, mitPositionen } from './bestellung';

describe('fortsetzenBei — wohin „Fortsetzen“ führt (Audit F-13)', () => {
  it('ohne Durchgang: zurück in die Aufnahme', () => {
    expect(fortsetzenBei({ durchgangIds: [] })).toBe('aufnehmen');
  });

  it('sobald ein Durchgang existiert: in die Abarbeitung — nicht in einen leeren Plan', () => {
    expect(fortsetzenBei({ durchgangIds: ['d1'] })).toBe('abarbeiten');
  });
});

describe('mitPositionen — die Bestellung entsteht erst mit der ersten Position (Audit F-24)', () => {
  it('ohne offene Bestellung entsteht eine neue, die die Positionen schon trägt', () => {
    const neu = mitPositionen(undefined, ['p1'], { id: 'b1', ts: 1000 });
    expect(neu).toEqual({
      id: 'b1',
      ts: 1000,
      positionIds: ['p1'],
      durchgangIds: [],
      dauerGeschaetzt: 0,
      verschnitt: 0,
      status: 'offen',
    });
  });

  it('eine offene Bestellung wird ergänzt, Id und Zeitpunkt bleiben', () => {
    const offen = { id: 'b0', ts: 5, positionIds: ['p0'], durchgangIds: [], dauerGeschaetzt: 0, verschnitt: 0, status: 'offen' as const };
    expect(mitPositionen(offen, ['p1', 'p2'], { id: 'ungenutzt', ts: 9 })).toEqual({ ...offen, positionIds: ['p0', 'p1', 'p2'] });
  });
});
