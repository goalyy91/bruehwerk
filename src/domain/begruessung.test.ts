import { describe, it, expect } from 'vitest';
import {
  begruessung,
  gemerktNach,
  tageszeitVon,
  uebungsBegruessung,
  zutreffendeAnlaesse,
  type BegruessungsLage,
  type Gemerkt,
} from './begruessung';

describe('Tageszeit-Fenster', () => {
  it('ordnet jede Grenzstunde ihrem Fenster zu', () => {
    expect(tageszeitVon(5).key).toBe('frueh');
    expect(tageszeitVon(8).key).toBe('frueh');
    expect(tageszeitVon(9).key).toBe('vormittag');
    expect(tageszeitVon(10).key).toBe('vormittag');
    expect(tageszeitVon(11).key).toBe('mittag');
    expect(tageszeitVon(13).key).toBe('mittag');
    expect(tageszeitVon(14).key).toBe('nachmittag');
    expect(tageszeitVon(16).key).toBe('nachmittag');
    expect(tageszeitVon(17).key).toBe('abend');
    expect(tageszeitVon(20).key).toBe('abend');
    expect(tageszeitVon(21).key).toBe('nacht');
    expect(tageszeitVon(23).key).toBe('nacht');
  });

  it('rechnet die Nacht ueber Mitternacht hinweg (0–4 Uhr gehoert noch dazu)', () => {
    expect(tageszeitVon(0).key).toBe('nacht');
    expect(tageszeitVon(4).key).toBe('nacht');
  });
});

const MONTAG = (stunde: number, minute = 0) => new Date(2026, 11, 21, stunde, minute);
const vor = (von: Date, tage: number, stunde = von.getHours()) => new Date(von.getFullYear(), von.getMonth(), von.getDate() - tage, stunde).getTime();
const TAGE_VOR = (tage: number) => (von: Date) => von.getTime() - tage * 24 * 60 * 60 * 1000;

const LEER: BegruessungsLage = {
  offeneBestellung: false,
  eigene: [],
  shots: [],
  getraenkName: (id) => ({ cappu: 'Cappuccino', pourover: 'Pour Over' })[id],
  neuePackungen: [],
  bohnen: [],
};
const NICHTS: Gemerkt = { saetze: [], packungen: [] };
const anlaesse = (jetzt: Date, lage: Partial<BegruessungsLage>) => zutreffendeAnlaesse(jetzt, { ...LEER, ...lage });
const shot = (ts: number, extra: Partial<BegruessungsLage['shots'][number]> = {}) => ({ ts, urteil: 'okay', pourover: false, ...extra });

/** Alle Sätze, die in dieser Lage überhaupt kommen können. */
function moegliche(jetzt: Date, lage: Partial<BegruessungsLage>, gemerkt = NICHTS): Set<string> {
  const aus = new Set<string>();
  for (let a = 0; a < 1; a += 0.25) for (let b = 0.01; b < 1; b += 0.03) {
    let n = 0;
    aus.add(begruessung(jetzt, { ...LEER, ...lage }, gemerkt, () => (n++ === 0 ? a : b)).satz);
  }
  return aus;
}

describe('Anlässe — nur, wenn sie wirklich stimmen (E7, 5)', () => {
  it('gestern zur selben Tageszeit dasselbe Getränk wie der Vorschlag', () => {
    const jetzt = MONTAG(8);
    const eigene = [{ ts: vor(jetzt, 1, 7), getraenkId: 'cappu' }];
    expect(anlaesse(jetzt, { eigene, vorschlagId: 'cappu' })).toContain('wieGestern');
    expect(anlaesse(jetzt, { eigene, vorschlagId: 'pourover' })).not.toContain('wieGestern');
    expect(anlaesse(MONTAG(15), { eigene, vorschlagId: 'cappu' })).not.toContain('wieGestern');
    expect(anlaesse(jetzt, { eigene: [{ ts: vor(jetzt, 2, 7), getraenkId: 'cappu' }], vorschlagId: 'cappu' })).not.toContain('wieGestern');
  });

  it('die letzten fünf eigenen Getränke gleich — vier reichen nicht, ein unbekanntes bricht die Reihe', () => {
    const jetzt = MONTAG(10);
    const reihe = (ids: (string | undefined)[]) => ids.map((getraenkId, i) => ({ ts: vor(jetzt, 10 - i), getraenkId }));
    const c = 'cappu';
    expect(anlaesse(jetzt, { eigene: reihe(['pourover', c, c, c, c, c]) })).toContain('immerDasselbe');
    expect(anlaesse(jetzt, { eigene: reihe([c, c, c, c]) })).not.toContain('immerDasselbe');
    expect(anlaesse(jetzt, { eigene: reihe([c, c, undefined, c, c]) })).not.toContain('immerDasselbe');
    expect(moegliche(jetzt, { eigene: reihe([c, c, c, c, c]) })).toContain('Cappuccino, nehm ich an.');
  });

  it('letzter Shot daneben — nicht der vorletzte', () => {
    const jetzt = MONTAG(10);
    const daneben = shot(vor(jetzt, 2), { urteil: 'daneben' });
    expect(anlaesse(jetzt, { shots: [daneben] })).toContain('letzterDaneben');
    expect(anlaesse(jetzt, { shots: [shot(vor(jetzt, 1)), daneben] })).not.toContain('letzterDaneben');
  });

  it('Stern gestern, nicht heute und nicht vorgestern', () => {
    const jetzt = MONTAG(10);
    expect(anlaesse(jetzt, { shots: [shot(vor(jetzt, 1, 20), { stern: true })] })).toContain('sternGestern');
    expect(anlaesse(jetzt, { shots: [shot(vor(jetzt, 0, 8), { stern: true })] })).not.toContain('sternGestern');
    expect(anlaesse(jetzt, { shots: [shot(vor(jetzt, 2, 20), { stern: true })] })).not.toContain('sternGestern');
  });

  it('Bohne seit 14 Tagen nicht genutzt — eine nie benutzte ist kein „mal wieder“', () => {
    const jetzt = MONTAG(10);
    expect(anlaesse(jetzt, { bohnen: [{ name: 'Huila', letzterShot: TAGE_VOR(14)(jetzt) }] })).toContain('bohneLangeNicht');
    expect(anlaesse(jetzt, { bohnen: [{ name: 'Huila', letzterShot: TAGE_VOR(13)(jetzt) }] })).not.toContain('bohneLangeNicht');
    expect(anlaesse(jetzt, { bohnen: [{ name: 'Huila' }] })).not.toContain('bohneLangeNicht');
    expect(moegliche(jetzt, { bohnen: [{ name: 'Huila', letzterShot: TAGE_VOR(20)(jetzt) }] })).toContain('Mal wieder Huila?');
  });

  it('14 Tage kein Pour Over, aber schon mal gemacht', () => {
    const jetzt = MONTAG(10);
    expect(anlaesse(jetzt, { shots: [shot(TAGE_VOR(15)(jetzt), { pourover: true }), shot(TAGE_VOR(1)(jetzt))] })).toContain('pourOverLangeNicht');
    expect(anlaesse(jetzt, { shots: [shot(TAGE_VOR(3)(jetzt), { pourover: true })] })).not.toContain('pourOverLangeNicht');
    expect(anlaesse(jetzt, { shots: [shot(TAGE_VOR(30)(jetzt))] })).not.toContain('pourOverLangeNicht');
  });

  it('genau zwei heute, zwei oder mehr heute', () => {
    const jetzt = MONTAG(16);
    const heute = (n: number) => Array.from({ length: n }, (_, i) => ({ ts: vor(jetzt, 0, 7 + i) }));
    expect(anlaesse(jetzt, { eigene: heute(1) })).not.toContain('abZweiHeute');
    expect(anlaesse(jetzt, { eigene: heute(2) })).toContain('genauZweiHeute');
    expect(anlaesse(jetzt, { eigene: heute(2) })).toContain('abZweiHeute');
    expect(anlaesse(jetzt, { eigene: heute(3) })).not.toContain('genauZweiHeute');
    expect(anlaesse(jetzt, { eigene: heute(3) })).toContain('abZweiHeute');
  });

  it('nach Mitternacht gehört der Abend davor noch zu heute', () => {
    const jetzt = new Date(2026, 11, 22, 0, 30);
    const eigene = [18, 22].map((h) => ({ ts: MONTAG(h).getTime(), getraenkId: 'cappu' }));
    expect(anlaesse(jetzt, { eigene, vorschlagId: 'cappu' })).toContain('genauZweiHeute');
    expect(anlaesse(jetzt, { eigene, vorschlagId: 'cappu' })).not.toContain('wieGestern');
  });

  it('Tageszeit: „heute schon einen gehabt?“ nur ohne Shot heute', () => {
    expect(anlaesse(MONTAG(10), {})).toContain('vormittagOhneShot');
    expect(anlaesse(MONTAG(10), { shots: [shot(MONTAG(7).getTime())] })).not.toContain('vormittagOhneShot');
  });

  it('Feierabend nur Montag bis Freitag, Sonntag nur vor 14 Uhr', () => {
    const am = (tag: number, stunde: number) => new Date(2026, 11, tag, stunde);
    expect(anlaesse(am(18, 18), {})).toContain('abendWerktag'); // Freitag
    expect(anlaesse(am(19, 18), {})).not.toContain('abendWerktag'); // Samstag
    expect(anlaesse(am(19, 18), {})).toContain('abend');
    expect(anlaesse(am(20, 13), {})).toContain('sonntagVor14');
    expect(anlaesse(am(20, 14), {})).not.toContain('sonntagVor14');
    expect(anlaesse(am(21, 10), {})).not.toContain('sonntagVor14');
  });
});

describe('Auswahl', () => {
  const jetzt = MONTAG(10);
  const mitDaten: Partial<BegruessungsLage> = { shots: [shot(MONTAG(7).getTime(), { urteil: 'daneben' })] };

  it('die offene Bestellung hat Vorrang vor allem', () => {
    expect(moegliche(jetzt, { ...mitDaten, offeneBestellung: true, neuePackungen: ['p3'] })).toEqual(new Set(['Da steht noch eine Bestellung.']));
  });

  it('dann die neue Packung, aber höchstens einmal je Packung', () => {
    const lage = { ...LEER, ...mitDaten, neuePackungen: ['p3'] };
    const erste = begruessung(jetzt, lage, NICHTS, () => 0);
    expect(erste).toMatchObject({ anlass: 'neuePackung', packungId: 'p3', satz: 'Frisch aufgemacht. Magst du probieren?' });
    const danach = gemerktNach(NICHTS, erste);
    expect(danach.packungen).toEqual(['p3']);
    expect(begruessung(jetzt, lage, danach, () => 0).anlass).not.toBe('neuePackung');
    expect(begruessung(jetzt, { ...lage, neuePackungen: ['p3', 'p4'] }, danach, () => 0).packungId).toBe('p4');
  });

  it('halb Datenanlass, halb Tageszeit', () => {
    let daten = 0;
    let x = 0.137;
    const zufall = () => (x = (x * 9301 + 0.49297) % 1); // fester Lauf, kein Math.random im Test
    for (let i = 0; i < 1000; i++) if (begruessung(jetzt, { ...LEER, ...mitDaten }, NICHTS, zufall).anlass === 'letzterDaneben') daten++;
    expect(daten).toBeGreaterThan(400);
    expect(daten).toBeLessThan(600);
  });

  it('keiner der letzten drei Sätze', () => {
    const gemerkt = { saetze: ['Komm, einen noch.', 'Morgen. Was darf’s sein?'], packungen: [] };
    expect(moegliche(jetzt, mitDaten, gemerkt)).toEqual(new Set(['Nochmal von vorn?']));
  });

  it('außer es passt sonst keiner', () => {
    const abends = new Date(2026, 11, 19, 18); // Samstag: nur ein Satz
    const gemerkt = { saetze: ['Einen noch, dann ist Schluss?'], packungen: [] };
    expect(moegliche(abends, {}, gemerkt)).toEqual(new Set(['Einen noch, dann ist Schluss?']));
  });

  it('gemerkt wird die Vorlage, nicht der Name darin, und nur die letzten drei', () => {
    const g = gemerktNach({ saetze: ['a', 'b', 'c'], packungen: [] }, { satz: 'Cappuccino, nehm ich an.', vorlage: '{Getränk}, nehm ich an.', anlass: 'immerDasselbe' });
    expect(g.saetze).toEqual(['b', 'c', '{Getränk}, nehm ich an.']);
  });

  it('ein Bohnenname, mit dem der Satz dreizeilig würde, bleibt draußen', () => {
    const bohnen = [{ name: 'Finca La Esperanza Pink Bourbon Natural', letzterShot: TAGE_VOR(20)(jetzt) }];
    for (const satz of moegliche(jetzt, { bohnen })) expect(satz).not.toContain('Finca');
  });

  it('zu jeder Stunde gibt es einen Satz, ohne Platzhalter', () => {
    for (let h = 0; h < 24; h++) for (const satz of moegliche(MONTAG(h), {})) expect(satz).not.toMatch(/[{}]|undefined/);
  });
});

describe('uebungsBegruessung', () => {
  const KEIN_KONTEXT = { geradeAbgeschlossen: false, nochNichtsEingefuehrt: false };

  it('nennt ein Tageszeit-Label und einen Satz aus dem Uebungs-Pool, ohne Kontext', () => {
    const jetzt = new Date(2026, 7, 30, 15, 0);
    const ergebnis = uebungsBegruessung(jetzt, KEIN_KONTEXT, () => 0);
    expect(ergebnis.label).toBe('Nachmittag');
    expect(ergebnis.satz).toBe('Der Nachmittag hat noch Platz für ein paar Aromen.');
  });

  it('waehlt den zweiten Satz des Fensters, wenn der Zufall darueber liegt', () => {
    const jetzt = new Date(2026, 7, 30, 15, 0);
    const ergebnis = uebungsBegruessung(jetzt, KEIN_KONTEXT, () => 0.9);
    expect(ergebnis.satz).toBe('Lust auf ein paar Aromen?');
  });

  it('geradeAbgeschlossen sticht die Tageszeit und traegt kein Label', () => {
    const jetzt = new Date(2026, 7, 30, 15, 0);
    const ergebnis = uebungsBegruessung(jetzt, { geradeAbgeschlossen: true, nochNichtsEingefuehrt: false }, () => 0);
    expect(ergebnis.label).toBeUndefined();
    expect(ergebnis.satz).toBe('Gut gemacht eben.');
  });

  it('nochNichtsEingefuehrt sticht die Tageszeit, wenn nichts gerade abgeschlossen wurde', () => {
    const jetzt = new Date(2026, 7, 30, 15, 0);
    const ergebnis = uebungsBegruessung(jetzt, { geradeAbgeschlossen: false, nochNichtsEingefuehrt: true }, () => 0);
    expect(ergebnis.label).toBeUndefined();
    expect(ergebnis.satz).toBe('Bereit für die ersten Aromen?');
  });

  it('geradeAbgeschlossen hat Vorrang vor nochNichtsEingefuehrt', () => {
    const jetzt = new Date(2026, 7, 30, 15, 0);
    const ergebnis = uebungsBegruessung(jetzt, { geradeAbgeschlossen: true, nochNichtsEingefuehrt: true }, () => 0);
    expect(ergebnis.satz).toBe('Gut gemacht eben.');
  });
});
