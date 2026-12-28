import { describe, it, expect } from 'vitest';
import { getrunkenes, getraenkZumShot, koffeinVorbelegung, zuletztGenutzteBohne } from './getrunken';
import { rangiereGetraenke, vorbelegteAntwort } from './ranking';

const TAG = 24 * 60 * 60 * 1000;
const am = (monat: number, tag: number, stunde = 9) => new Date(2026, monat - 1, tag, stunde).getTime();

const pos = (id: string, getraenkId: string, kaffeeId: string, ts: number, personId = 'ich') => ({
  id,
  personId,
  getraenkId,
  kaffeeId,
  koffein: 'normal' as const,
  ts,
});
const KEINE = new Set<string>();

describe('getrunkenes — Positionen plus allein geloggte Shots (E7, 1)', () => {
  it('ein allein geloggter Shot mit Getränk zählt, und zwar für „Ich“', () => {
    const g = getrunkenes({
      positionen: [],
      bestellungen: [],
      shots: [{ ts: 5, kaffeeId: 'decaf', getraenkId: 'cappu' }],
      ichId: 'ich',
      entkoffeinierteIds: new Set(['decaf']),
    });
    expect(g).toEqual([{ personId: 'ich', getraenkId: 'cappu', kaffeeId: 'decaf', koffein: 'entkoffeiniert', ts: 5 }]);
  });

  it('ein Shot aus einer Bestellung zählt nicht extra — sonst doppelt', () => {
    const g = getrunkenes({
      positionen: [pos('a', 'cappu', 'k1', 1)],
      bestellungen: [{ positionIds: ['a'], status: 'abgeschlossen' }],
      shots: [{ ts: 2, kaffeeId: 'k1', getraenkId: 'cappu', durchgangId: 'd1' }],
      ichId: 'ich',
      entkoffeinierteIds: KEINE,
    });
    expect(g).toHaveLength(1);
  });

  it('ein Shot ohne Getränk bleibt draußen, es wird nicht geraten', () => {
    expect(getrunkenes({ positionen: [], bestellungen: [], shots: [{ ts: 1, kaffeeId: 'k1' }], ichId: 'ich', entkoffeinierteIds: KEINE })).toEqual([]);
  });

  it('offene und abgebrochene Bestellungen zählen nicht', () => {
    const g = getrunkenes({
      positionen: [pos('a', 'cappu', 'k1', 1), pos('b', 'cappu', 'k1', 2), pos('c', 'cappu', 'k1', 3)],
      bestellungen: [
        { positionIds: ['a'], status: 'abgebrochen' },
        { positionIds: ['b'], status: 'offen' },
        { positionIds: ['c'], status: 'abgeschlossen' },
      ],
      shots: [],
      ichId: 'ich',
      entkoffeinierteIds: KEINE,
    });
    expect(g.map((x) => x.ts)).toEqual([3]);
  });

  it('das Ranking reagiert auf allein geloggte Shots', () => {
    const g = getrunkenes({
      positionen: [pos('a', 'cappu', 'k1', am(12, 1))],
      bestellungen: [{ positionIds: ['a'], status: 'abgeschlossen' }],
      shots: [am(12, 18), am(12, 19), am(12, 20)].map((ts) => ({ ts, kaffeeId: 'huila', getraenkId: 'pourover' })),
      ichId: 'ich',
      entkoffeinierteIds: KEINE,
    });
    expect(rangiereGetraenke(g, [{ id: 'cappu' }, { id: 'pourover' }], 'ich', am(12, 22)).map((x) => x.id)).toEqual(['pourover', 'cappu']);
  });
});

describe('zuletztGenutzteBohne — die richtige Bohne (E7, 2)', () => {
  // Echte Daten: Limu steht nur in einer abgebrochenen Bestellung vom 13.09.,
  // seine Packung ist leer. Der letzte Pour-Over-Shot war am 20.12. mit Huila.
  const echt = getrunkenes({
    positionen: [pos('limu', 'pourover', 'limu', am(9, 13))],
    bestellungen: [{ positionIds: ['limu'], status: 'abgebrochen' }],
    shots: [
      { ts: am(12, 14), kaffeeId: 'huila', getraenkId: 'pourover' },
      { ts: am(12, 20), kaffeeId: 'huila', getraenkId: 'pourover' },
    ],
    ichId: 'ich',
    entkoffeinierteIds: KEINE,
  });

  it('Pour Over schlägt Huila vor, nicht Limu', () => {
    expect(zuletztGenutzteBohne(echt, 'pourover', new Set(['huila']), 'ich')).toBe('huila');
    expect(zuletztGenutzteBohne(echt, 'pourover', new Set(['huila', 'limu']), 'ich')).toBe('huila');
  });

  it('auch wenn die abgebrochene Bestellung jünger ist als der letzte Shot', () => {
    const g = getrunkenes({
      positionen: [pos('limu', 'pourover', 'limu', am(12, 21))],
      bestellungen: [{ positionIds: ['limu'], status: 'abgebrochen' }],
      shots: [{ ts: am(12, 20), kaffeeId: 'huila', getraenkId: 'pourover' }],
      ichId: 'ich',
      entkoffeinierteIds: KEINE,
    });
    expect(zuletztGenutzteBohne(g, 'pourover', new Set(['huila', 'limu']), 'ich')).toBe('huila');
  });

  it('ist die zuletzt genutzte nicht mehr brauchbar, gilt die davor', () => {
    const g = [pos('a', 'cappu', 'alt', 1), pos('b', 'cappu', 'leer', 2)];
    expect(zuletztGenutzteBohne(g, 'cappu', new Set(['alt']), 'ich')).toBe('alt');
    expect(zuletztGenutzteBohne(g, 'cappu', KEINE, 'ich')).toBeUndefined();
  });

  it('erst die eigene Bohne, dann die von jemand anderem', () => {
    const g = [pos('a', 'cappu', 'meine', 1), pos('b', 'cappu', 'lenas', 2, 'lena')];
    const alle = new Set(['meine', 'lenas']);
    expect(zuletztGenutzteBohne(g, 'cappu', alle, 'ich')).toBe('meine');
    expect(zuletztGenutzteBohne(g, 'cappu', alle, 'tom')).toBe('lenas');
  });
});

describe('koffeinVorbelegung — je Getränk, ersatzweise je Zubereitung (28.12.2026)', () => {
  const GETRAENKE = [
    { id: 'espresso', zubereitung: 'espresso' },
    { id: 'cappu', zubereitung: 'espresso' },
    { id: 'pourover', zubereitung: 'pourover' },
    { id: 'coldbrew', zubereitung: 'coldbrew' },
  ];
  const trink = (getraenkId: string, koffein: 'normal' | 'entkoffeiniert', ts: number, personId = 'ich') => ({ personId, getraenkId, kaffeeId: 'k', koffein, ts });
  // Echter Fall: 11 Espresso-Getränke, 10 davon entkoffeiniert, dazwischen
  // und danach 6 Pour Over mit Koffein (zusammen nur 10 von 17 = 59 %).
  const echt = [
    ...Array.from({ length: 11 }, (_, i) => trink(i % 3 === 0 ? 'espresso' : 'cappu', i === 4 ? 'normal' : 'entkoffeiniert', i * 2)),
    ...Array.from({ length: 6 }, (_, i) => trink('pourover', 'normal', 13 + i * 2)),
  ];

  it('Cappuccino ist entkoffeiniert vorbelegt, Pour Over mit Koffein', () => {
    expect(koffeinVorbelegung(echt, GETRAENKE, 'cappu', 'ich')).toMatchObject({ frage: true, vorbelegt: true, treffer: 6, von: 7 });
    expect(vorbelegteAntwort(koffeinVorbelegung(echt, GETRAENKE, 'cappu', 'ich'))).toBe(true);
    expect(vorbelegteAntwort(koffeinVorbelegung(echt, GETRAENKE, 'pourover', 'ich'))).toBe(false);
  });

  it('ohne Historie in dieser Zubereitung wird gefragt, ohne Vorbelegung', () => {
    expect(koffeinVorbelegung(echt, GETRAENKE, 'coldbrew', 'ich')).toMatchObject({ frage: true, vorbelegt: false, von: 0 });
    expect(koffeinVorbelegung(echt, GETRAENKE, 'cappu', 'lena')).toMatchObject({ frage: true, vorbelegt: false, von: 0 });
  });

  it('das Getränk selbst zählt vor den anderen derselben Zubereitung', () => {
    const gemischt = [
      ...Array.from({ length: 5 }, (_, i) => trink('cappu', 'entkoffeiniert', i)),
      ...Array.from({ length: 15 }, (_, i) => trink('espresso', 'normal', 100 + i)),
    ];
    expect(vorbelegteAntwort(koffeinVorbelegung(gemischt, GETRAENKE, 'cappu', 'ich'))).toBe(true);
    expect(vorbelegteAntwort(koffeinVorbelegung(gemischt, GETRAENKE, 'espresso', 'ich'))).toBe(false);
  });

  it('nie getrunken: die letzten 20 derselben Zubereitung zählen, andere belegen keinen Platz', () => {
    const viele = [
      ...Array.from({ length: 10 }, (_, i) => trink('cappu', 'normal', i)),
      ...Array.from({ length: 20 }, (_, i) => trink('cappu', 'entkoffeiniert', 100 + i)),
      ...Array.from({ length: 25 }, (_, i) => trink('pourover', 'normal', 200 + i)),
    ];
    expect(koffeinVorbelegung(viele, GETRAENKE, 'espresso', 'ich')).toMatchObject({ vorbelegt: true, treffer: 20, von: 20 });
  });
});

describe('getraenkZumShot — Einstieg über den Kaffee (E7, 1)', () => {
  const trinken = (...ids: string[]) => ids.map((getraenkId, i) => ({ getraenkId, ts: i * TAG }));
  const espressoGetraenke = [{ id: 'espresso' }, { id: 'cappu' }];

  it('genau ein passendes Getränk wird gesetzt', () => {
    expect(getraenkZumShot([{ id: 'pourover' }], [])).toEqual({ fest: 'pourover' });
  });
  it('ab 60 % vorbelegt', () => {
    expect(getraenkZumShot(espressoGetraenke, trinken('cappu', 'cappu', 'cappu', 'espresso', 'espresso'))).toEqual({ vorschlag: 'cappu' });
  });
  it('bei 50/50 und ohne Historie keine Vorbelegung', () => {
    expect(getraenkZumShot(espressoGetraenke, trinken('cappu', 'espresso')).vorschlag).toBeUndefined();
    expect(getraenkZumShot(espressoGetraenke, [])).toEqual({});
  });
  it('andere Zubereitungen verwässern den Anteil nicht', () => {
    expect(getraenkZumShot(espressoGetraenke, trinken('cappu', 'pourover', 'pourover', 'pourover')).vorschlag).toBe('cappu');
  });
});
