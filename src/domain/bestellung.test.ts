import { describe, it, expect } from 'vitest';
import { fortsetzenBei, mitPositionen, bestellFortschritt, bewertungsKarte, BEWERTUNG_FENSTER_MS } from './bestellung';

describe('fortsetzenBei — wohin „Fortsetzen“ führt (Audit F-13)', () => {
  it('ohne Durchgang: zurück in die Aufnahme', () => {
    expect(fortsetzenBei({ durchgangIds: [] })).toBe('aufnehmen');
  });

  it('sobald ein Durchgang existiert: in den Plan (E6) — dort wird abgehakt', () => {
    expect(fortsetzenBei({ durchgangIds: ['d1'] })).toBe('plan');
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

describe('Bestellung fortsetzen nach Neuladen (E6, Lastenheft 5.3)', () => {
  // Die Bestellung liegt in IndexedDB; nach einem Neuladen wird sie aus
  // denselben Datensätzen gelesen. Hier: dieselben Daten, frisch durch
  // JSON (wie aus dem Speicher), ergeben denselben Stand und dasselbe Ziel.
  const bestellung = { id: 'b1', ts: 1, positionIds: ['p1', 'p2', 'p3'], durchgangIds: ['d1', 'd2'], dauerGeschaetzt: 300, verschnitt: 9, status: 'offen' as const };
  const durchgaenge = [
    { id: 'd1', erledigt: true },
    { id: 'd2', erledigt: false },
    { id: 'fremd', erledigt: true },
  ];

  it('„1 von 2 fertig“ zählt nur die Durchgänge dieser Bestellung', () => {
    expect(bestellFortschritt(bestellung, durchgaenge)).toEqual({ fertig: 1, gesamt: 2 });
  });

  it('nach dem Neuladen: gleicher Fortschritt, Fortsetzen führt in den Plan', () => {
    const neu = JSON.parse(JSON.stringify({ bestellung, durchgaenge }));
    expect(bestellFortschritt(neu.bestellung, neu.durchgaenge)).toEqual({ fertig: 1, gesamt: 2 });
    expect(fortsetzenBei(neu.bestellung)).toBe('plan');
  });

  it('ohne Durchgänge: 0 von 0, Fortsetzen führt in die Aufnahme', () => {
    expect(bestellFortschritt({ ...bestellung, durchgangIds: [] }, durchgaenge)).toEqual({ fertig: 0, gesamt: 0 });
  });
});

describe('bewertungsKarte — „Dein Cappuccino von eben · Wie war er?“ (E6, 5.4)', () => {
  const JETZT = 1_000_000_000;
  const basis = () => ({
    bestellungen: [{ id: 'b1', status: 'abgeschlossen' as const, positionIds: ['p-lena', 'p-ich'], abgeschlossenAm: JETZT - 60_000 }],
    positionen: [
      { id: 'p-lena', personId: 'lena', getraenkId: 'espresso', durchgangId: 'd1' },
      { id: 'p-ich', personId: 'ich', getraenkId: 'cappuccino', durchgangId: 'd2' },
    ],
    durchgaenge: [
      { id: 'd1', shotId: 's1' },
      { id: 'd2', shotId: 's2' },
    ],
    shots: [
      { id: 's1', urteil: 'offen' },
      { id: 's2', urteil: 'offen' },
    ],
    eigenePersonId: 'ich',
    jetzt: JETZT,
  });

  it('nur bei eigenem Getränk — und dann am Shot des eigenen Bezugs, nicht an dem der anderen', () => {
    expect(bewertungsKarte(basis())).toEqual({ bestellungId: 'b1', shotId: 's2', getraenkId: 'cappuccino' });
  });

  it('ohne Getränk für mich: keine Karte', () => {
    const e = basis();
    expect(bewertungsKarte({ ...e, positionen: e.positionen.filter((p) => p.personId !== 'ich') })).toBeUndefined();
  });

  it('verschwindet nach dem Urteil (auch einem aus der Historie)', () => {
    const e = basis();
    expect(bewertungsKarte({ ...e, shots: [{ id: 's1', urteil: 'offen' }, { id: 's2', urteil: 'okay' }] })).toBeUndefined();
  });

  it('verschwindet mit „×“ — der Shot bleibt offen', () => {
    const e = basis();
    expect(bewertungsKarte({ ...e, bestellungen: [{ ...e.bestellungen[0]!, bewertungVerworfen: true }] })).toBeUndefined();
  });

  it('verschwindet nach 12 Stunden von selbst', () => {
    const e = basis();
    const fertig = e.bestellungen[0]!.abgeschlossenAm!;
    expect(bewertungsKarte({ ...e, jetzt: fertig + BEWERTUNG_FENSTER_MS - 1 })).toBeDefined();
    expect(bewertungsKarte({ ...e, jetzt: fertig + BEWERTUNG_FENSTER_MS })).toBeUndefined();
  });

  it('nicht während der Bestellung und nicht nach Verwerfen', () => {
    const e = basis();
    expect(bewertungsKarte({ ...e, bestellungen: [{ ...e.bestellungen[0]!, status: 'offen' as const }] })).toBeUndefined();
    expect(bewertungsKarte({ ...e, bestellungen: [{ ...e.bestellungen[0]!, status: 'abgebrochen' as const }] })).toBeUndefined();
  });

  it('ohne eigene Person: keine Karte', () => {
    expect(bewertungsKarte({ ...basis(), eigenePersonId: undefined })).toBeUndefined();
  });
});
