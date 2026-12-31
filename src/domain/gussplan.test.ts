import { describe, it, expect } from 'vitest';
import { gesamtwasser, verhaeltnis, umrechnen, bausteinZeile, bausteinVerschieben, nurUmgestellt, bausteinEntfernen, type GussplanBaustein } from './gussplan';

// Das Beispiel aus der Bildschirm-Skizze in docs/konzept.md,
// "Pour Over: der Gussplan": Bloom 50 g, dann kumulativ auf 150 g,
// dann auf 300 g. Kopfzeile dort: "18 g · 300 g · 1:16,7".
const KUMULATIV: GussplanBaustein[] = [
  { typ: 'vorbereiten' },
  { typ: 'bloom', menge: 50 },
  { typ: 'agitation' },
  { typ: 'guss', zielmenge: 150 },
  { typ: 'guss', zielmenge: 300 },
  { typ: 'warten' },
];

describe('gesamtwasser', () => {
  it('kumulativ: die laufende Summe endet beim letzten Guss', () => {
    expect(gesamtwasser(KUMULATIV, 'kumulativ')).toBe(300);
  });

  it('inkrementell: Bloom plus alle Zuwaechse addieren sich', () => {
    const inkrementell: GussplanBaustein[] = [
      { typ: 'bloom', menge: 50 },
      { typ: 'guss', zielmenge: 100 },
      { typ: 'guss', zielmenge: 150 },
    ];
    expect(gesamtwasser(inkrementell, 'inkrementell')).toBe(300);
  });

  it('Bypass zaehlt mit', () => {
    const mitBypass: GussplanBaustein[] = [
      { typ: 'bloom', menge: 50 },
      { typ: 'guss', zielmenge: 300 },
      { typ: 'bypass', menge: 20 },
    ];
    expect(gesamtwasser(mitBypass, 'kumulativ')).toBe(320);
  });
});

describe('verhaeltnis', () => {
  it('18 g auf 300 g ist 1:16,7', () => {
    expect(verhaeltnis(18, 300)).toBe('1:16,7');
  });

  it('Input 0 ergibt einen Platzhalter statt einer Division durch 0', () => {
    expect(verhaeltnis(0, 300)).toBe('—');
  });
});

describe('umrechnen — dieselbe Wassermenge, andere Sprache', () => {
  it('kumulativ -> inkrementell liefert die Zuwaechse', () => {
    const ergebnis = umrechnen(KUMULATIV, 'kumulativ', 'inkrementell');
    const guesse = ergebnis.filter((b) => b.typ === 'guss');
    expect(guesse).toEqual([
      { typ: 'guss', zielmenge: 100 }, // 150 - 50 (Bloom)
      { typ: 'guss', zielmenge: 150 }, // 300 - 150
    ]);
  });

  it('hin und zurueck ergibt wieder die Ausgangswerte', () => {
    const hin = umrechnen(KUMULATIV, 'kumulativ', 'inkrementell');
    const zurueck = umrechnen(hin, 'inkrementell', 'kumulativ');
    expect(zurueck).toEqual(KUMULATIV);
  });

  it('gleiche Lesart auf beiden Seiten aendert nichts', () => {
    expect(umrechnen(KUMULATIV, 'kumulativ', 'kumulativ')).toEqual(KUMULATIV);
  });

  it('Gesamtwasser ist in beiden Lesarten identisch', () => {
    const inkrementell = umrechnen(KUMULATIV, 'kumulativ', 'inkrementell');
    expect(gesamtwasser(inkrementell, 'inkrementell')).toBe(gesamtwasser(KUMULATIV, 'kumulativ'));
  });
});

describe('bausteinZeile — dieselbe Formatierung fuer Editor und Ansicht', () => {
  it('vorbereiten: die angehakten Schritte, oder ein Platzhalter', () => {
    expect(bausteinZeile({ typ: 'vorbereiten', filterSpuelen: true, gefaessVorwaermen: true }, 'kumulativ')).toBe(
      'Filter spülen · Gefäß vorwärmen',
    );
    expect(bausteinZeile({ typ: 'vorbereiten', filterSpuelen: false, gefaessVorwaermen: false }, 'kumulativ')).toBe('—');
    expect(bausteinZeile({ typ: 'vorbereiten', filterSpuelen: false, gefaessVorwaermen: false, notiz: 'Wasser auf 85' }, 'kumulativ')).toBe('');
  });

  it('bloom: Menge und Dauer', () => {
    expect(bausteinZeile({ typ: 'bloom', menge: 50, dauer: 30 }, 'kumulativ')).toBe('50 g · 30 s');
  });

  it('guss: "auf" kumulativ, "+" inkrementell, Muster nur wenn gesetzt', () => {
    expect(bausteinZeile({ typ: 'guss', zielmenge: 150 }, 'kumulativ')).toBe('auf 150 g');
    expect(bausteinZeile({ typ: 'guss', zielmenge: 50 }, 'inkrementell')).toBe('+ 50 g');
    expect(bausteinZeile({ typ: 'guss', zielmenge: 150, dauer: 30, muster: 'spirale' }, 'kumulativ')).toBe(
      'auf 150 g · 30 s · spirale',
    );
  });

  it('warten: immer "bis", Modus-Text nie mehr als Rueckfall (Rueckmeldung 2026-09-08)', () => {
    expect(bausteinZeile({ typ: 'warten', modus: 'bis-durchgelaufen' }, 'kumulativ')).toBe('bis');
    expect(bausteinZeile({ typ: 'warten', modus: 'feste-dauer', dauer: 45 }, 'kumulativ')).toBe('bis');
    expect(
      bausteinZeile({ typ: 'warten', modus: 'feste-dauer', dauer: 45, notiz: 'der Rand trocken ist' }, 'kumulativ'),
    ).toBe('bis der Rand trocken ist');
    expect(bausteinZeile({ typ: 'warten', modus: 'bis-durchgelaufen', notiz: 'der Rand trocken ist' }, 'kumulativ')).toBe(
      'bis der Rand trocken ist',
    );
  });

  it('Switch: Ventil, Ziehen und ein Guss mit anderer Temperatur', () => {
    expect(bausteinZeile({ typ: 'ventil', stellung: 'zu' }, 'kumulativ')).toBe('schließen');
    expect(bausteinZeile({ typ: 'ventil', stellung: 'auf' }, 'kumulativ')).toBe('öffnen');
    expect(bausteinZeile({ typ: 'ziehen', dauer: 45 }, 'kumulativ')).toBe('45 s');
    expect(bausteinZeile({ typ: 'ziehen', dauer: 120 }, 'kumulativ')).toBe('2:00 min');
    expect(bausteinZeile({ typ: 'guss', zielmenge: 280, temperaturAbweichend: 70 }, 'kumulativ')).toBe('auf 280 g · 70 °C');
  });

  it('Switch-Schritte ändern das Wasser nicht, auch nicht beim Umrechnen', () => {
    const plan = [
      { typ: 'guss', zielmenge: 120 },
      { typ: 'ventil', stellung: 'zu' },
      { typ: 'guss', zielmenge: 280 },
      { typ: 'ziehen', dauer: 60 },
      { typ: 'ventil', stellung: 'auf' },
    ] as const;
    expect(gesamtwasser(plan, 'kumulativ')).toBe(280);
    const je = umrechnen(plan as never, 'kumulativ', 'inkrementell');
    expect(je[2]).toMatchObject({ zielmenge: 160 });
    expect(gesamtwasser(je, 'inkrementell')).toBe(280);
  });

  it('bypass: Menge, Temperatur nur wenn gesetzt', () => {
    expect(bausteinZeile({ typ: 'bypass', menge: 20 }, 'kumulativ')).toBe('20 g');
    expect(bausteinZeile({ typ: 'bypass', menge: 20, temperatur: 90 }, 'kumulativ')).toBe('20 g · 90 °C');
  });

  it('frei (Migration): Rolle, Menge und Dauer nur wenn gesetzt', () => {
    expect(bausteinZeile({ typ: 'frei', menge: 0, rolle: 'Bloom' }, 'kumulativ')).toBe('Bloom');
    expect(bausteinZeile({ typ: 'frei', menge: 50, dauer: 30, rolle: 'Bloom' }, 'kumulativ')).toBe('Bloom · 50 g · 30 s');
  });
});

// E5, Lastenheft 4.3: Umsortieren ohne Datenverlust.
describe('Gussplan umsortieren', () => {
  const PLAN: GussplanBaustein[] = [
    { typ: 'vorbereiten', filterSpuelen: true, gefaessVorwaermen: true },
    { typ: 'bloom', menge: 45, dauer: 45, notiz: 'sanft' },
    { typ: 'guss', zielmenge: 150, muster: 'spirale' },
    { typ: 'agitation', art: 'schwenken' },
    { typ: 'guss', zielmenge: 250 },
    { typ: 'warten', modus: 'bis-durchgelaufen', notiz: 'Rand trocken' },
  ];

  it('verschiebt einen Baustein und behält jeden mit allen Feldern', () => {
    const neu = bausteinVerschieben(PLAN, 3, 1);
    expect(neu.map((b) => b.typ)).toEqual(['vorbereiten', 'agitation', 'bloom', 'guss', 'guss', 'warten']);
    expect(nurUmgestellt(PLAN, neu)).toBe(true);
    for (const b of PLAN) expect(neu).toContainEqual(b);
  });

  it('nach unten, an den Rand, und zurück ergibt den alten Plan', () => {
    const runter = bausteinVerschieben(PLAN, 0, 99);
    expect(runter.at(-1)).toEqual(PLAN[0]);
    expect(bausteinVerschieben(runter, 5, 0)).toEqual(PLAN);
  });

  it('kumulative Zielmengen bleiben beim Umstellen stehen, Gesamtwasser bleibt gleich', () => {
    const neu = bausteinVerschieben(PLAN, 5, 2);
    expect(gesamtwasser(neu, 'kumulativ')).toBe(gesamtwasser(PLAN, 'kumulativ'));
  });

  it('erkennt verlorene oder doppelte Bausteine', () => {
    expect(nurUmgestellt(PLAN, PLAN.slice(1))).toBe(false);
    expect(nurUmgestellt(PLAN, [PLAN[0]!, ...PLAN.slice(0, -1)])).toBe(false);
  });

  it('Löschen lässt sich an derselben Stelle rückgängig machen', () => {
    const { bausteine, wieder } = bausteinEntfernen(PLAN, 2);
    expect(bausteine).toHaveLength(5);
    expect(wieder(bausteine)).toEqual(PLAN);
  });

  it('ungültiger Index ändert nichts', () => {
    expect(bausteinVerschieben(PLAN, -1, 2)).toEqual(PLAN);
    expect(bausteinVerschieben(PLAN, 9, 2)).toEqual(PLAN);
  });
});
