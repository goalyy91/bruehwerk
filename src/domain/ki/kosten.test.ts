import { describe, it, expect } from 'vitest';
import { kostenDollar, inEuro, monatskosten, limitErreicht, monatsBeginn, type NutzungsEintrag } from './kosten';
import { kiEinstellungen, kiWeg, dialinAutomatisch, KI_VORGABE } from './einstellungen';
import { PREISE, MODELLE, STANDARD_MODELL } from './modelle';

describe('Preise und Kosten', () => {
  it('Preistabelle laut Lastenheft: Opus 4/20, Sonnet 2/10, Haiku 0,10/0,50 $ je Million', () => {
    expect(PREISE[MODELLE.opus]).toMatchObject({ eingabe: 4, ausgabe: 20 });
    expect(PREISE[MODELLE.sonnet]).toMatchObject({ eingabe: 2, ausgabe: 10 });
    expect(PREISE[MODELLE.haiku]).toMatchObject({ eingabe: 0.1, ausgabe: 0.5 });
  });

  it('Modellwahl laut Lastenheft: Opus Dial-in, Sonnet Startwerte und Muster, Haiku Verkostung', () => {
    expect(STANDARD_MODELL).toEqual({ dialin: 'claude-opus-5-5', startwerte: 'claude-sonnet-5-5', muster: 'claude-sonnet-5-5', verkostung: 'claude-haiku-5-5' });
  });

  it('eine Dial-in-Anfrage: 8.000 ein, 1.000 aus, 2.000 aus dem Cache', () => {
    const d = kostenDollar({ modell: 'claude-opus-5-5', eingabe: 8000, ausgabe: 1000, cacheSchreiben: 0, cacheLesen: 2000 });
    expect(d).toBeCloseTo(0.032 + 0.02 + 0.0004, 10);
    expect(inEuro(d, 0.86)).toBeCloseTo(0.04506, 4);
  });

  it('Cache schreiben kostet das 1,25-Fache', () => {
    expect(kostenDollar({ modell: 'claude-sonnet-5-5', eingabe: 0, ausgabe: 0, cacheSchreiben: 1_000_000, cacheLesen: 0 })).toBeCloseTo(2.5);
  });

  it('ein unbekanntes Modell zaehlt zum Opus-Preis — lieber zu hoch', () => {
    expect(kostenDollar({ modell: 'claude-opus-5', eingabe: 1_000_000, ausgabe: 0, cacheSchreiben: 0, cacheLesen: 0 })).toBe(4);
  });

  it('Monatssumme nur fuer den laufenden Monat, je Funktion in Euro', () => {
    const jetzt = new Date(2026, 11, 19, 9).getTime();
    const e = (ts: number, funktion: NutzungsEintrag['funktion'], eingabe: number): NutzungsEintrag => ({ ts, funktion, modell: 'claude-opus-5-5', eingabe, ausgabe: 0, cacheSchreiben: 0, cacheLesen: 0 });
    const m = monatskosten(
      [e(new Date(2026, 10, 30).getTime(), 'dialin', 1_000_000), e(new Date(2026, 11, 2).getTime(), 'dialin', 1_000_000), e(new Date(2026, 11, 3).getTime(), 'verkostung', 500_000)],
      jetzt,
      0.86,
    );
    expect(m.anfragen).toBe(2);
    expect(m.dollar).toBeCloseTo(6);
    expect(m.euro).toBeCloseTo(5.16);
    expect(m.jeFunktion.dialin).toBeCloseTo(3.44);
    expect(m.jeFunktion.verkostung).toBeCloseTo(1.72);
    expect(monatsBeginn(jetzt)).toBe(new Date(2026, 11, 1).getTime());
  });

  it('Limit: ab 8 € Regelwerk', () => {
    expect(limitErreicht({ euro: 7.99 }, 8)).toBe(false);
    expect(limitErreicht({ euro: 8 }, 8)).toBe(true);
  });
});

describe('Einstellungen → KI', () => {
  it('ohne gespeicherten Stand gelten die Vorgaben: alles an, Knopfdruck, 8 €, 0,86 €/$', () => {
    expect(kiEinstellungen(undefined)).toEqual(KI_VORGABE);
    expect(KI_VORGABE).toMatchObject({ dialinAusloeser: 'knopf', limitEuro: 8, kursEuroJeDollar: 0.86, ohneNetzRegelwerk: true });
  });

  it('Teilstand wird mit Vorgaben aufgefuellt', () => {
    const e = kiEinstellungen({ funktionen: { dialin: { modell: 'claude-sonnet-5-5' } }, limitEuro: 5 });
    expect(e.funktionen.dialin).toEqual({ an: true, knopf: false, modell: 'claude-sonnet-5-5' });
    expect(e.funktionen.verkostung.modell).toBe('claude-haiku-5-5');
    expect(e.limitEuro).toBe(5);
  });

  it('Weg: aus, nicht verbunden, offline, Limit → Regelwerk; sonst KI', () => {
    const e = KI_VORGABE;
    const lage = { verbunden: true, online: true, limitErreicht: false };
    expect(kiWeg(e, 'dialin', lage)).toEqual({ weg: 'ki', modell: 'claude-opus-5-5' });
    expect(kiWeg(kiEinstellungen({ funktionen: { dialin: { an: false } } }), 'dialin', lage)).toEqual({ weg: 'regel', grund: 'aus' });
    expect(kiWeg(e, 'dialin', { ...lage, verbunden: false })).toEqual({ weg: 'regel', grund: 'nicht-verbunden' });
    expect(kiWeg(e, 'dialin', { ...lage, online: false })).toEqual({ weg: 'regel', grund: 'offline' });
    expect(kiWeg(e, 'dialin', { ...lage, limitErreicht: true })).toEqual({ weg: 'regel', grund: 'limit' });
  });

  it('Ausloeser: im Dial-in immer automatisch, eingestellt nur, wenn so eingestellt', () => {
    // 28.12.2026: „Auf Knopfdruck“ fragt nie von selbst, bleibt aber die KI.
    const knopf = kiEinstellungen({ funktionen: { dialin: { knopf: true } }, dialinAusloeser: 'automatisch' });
    expect(dialinAutomatisch('dialin', knopf)).toBe(false);
    expect(dialinAutomatisch('eingefahren', knopf)).toBe(false);
    expect(kiWeg(knopf, 'dialin', { verbunden: true, online: true, limitErreicht: false }).weg).toBe('ki');
    expect(dialinAutomatisch('dialin', KI_VORGABE)).toBe(true);
    expect(dialinAutomatisch('eingefahren', KI_VORGABE)).toBe(false);
    expect(dialinAutomatisch('eingefahren', kiEinstellungen({ dialinAusloeser: 'automatisch' }))).toBe(true);
  });
});
