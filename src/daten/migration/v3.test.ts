import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { stelleAufV3, DATENSTAND_V3 } from './v3';
import { DATENSTAND_AKTUELL } from './v4';
import { exportiere, importiere, EXPORT_SCHEMA_VERSION } from '../export';
import { lesen, schreiben } from '../ablage';
import { _datenbankZuruecksetzen } from '../db';
import { seedFallsLeer } from '../seed';
import { bestandUmstellen, UMSTELLUNG_ANLASS_V3 } from '../umstellung';
import { schnappschuesse } from '../schnappschuss';
import { EINSTELLUNGEN_ID, type Shot } from '../schema';

/**
 * E4, Lastenheft 5: zwei Urteile statt drei. 'sehr gut' und 'referenz'
 * werden 'okay' mit Stern — verlustfrei, idempotent, mit Sicherung davor.
 */

function shot(id: string, urteil: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    ts: 1_700_000_000_000,
    kaffeeId: 'k',
    chargeId: 'c',
    profilId: 'p',
    setupId: 's',
    ist: { input: 18, mg: 2.55, output: 36, zeit: 28 },
    istHerkunft: {},
    portionen: 1,
    urteil,
    befunde: [],
    ...extra,
  };
}

describe('stelleAufV3 — rein', () => {
  const eingang = {
    shot: [shot('a', 'sehr gut'), shot('b', 'referenz'), shot('c', 'okay'), shot('d', 'daneben'), shot('e', 'offen')],
    einstellungen: [{ id: EINSTELLUNGEN_ID, datenstand: 2 }],
  };

  it('macht aus „sehr gut“ und „referenz“ „okay“ mit Stern, alles andere bleibt', () => {
    const { sammlungen, bericht } = stelleAufV3(eingang);
    const s = sammlungen['shot'] as Record<string, unknown>[];
    expect(s.map((x) => [x['urteil'], x['stern']])).toEqual([
      ['okay', true],
      ['okay', true],
      ['okay', undefined],
      ['daneben', undefined],
      ['offen', undefined],
    ]);
    expect(bericht.sterne).toBe(2);
    expect(sammlungen['einstellungen']).toEqual([{ id: EINSTELLUNGEN_ID, datenstand: DATENSTAND_V3 }]);
  });

  it('ist idempotent: ein zweiter Lauf aendert nichts', () => {
    const erster = stelleAufV3(eingang).sammlungen;
    const zweiter = stelleAufV3(erster);
    expect(zweiter.sammlungen).toEqual(erster);
    expect(zweiter.bericht.sterne).toBe(0);
  });

  it('veraendert die Eingabe nicht', () => {
    stelleAufV3(eingang);
    expect((eingang.shot[0] as Record<string, unknown>)['urteil']).toBe('sehr gut');
  });

  it('kommt mit einer Datei ohne Shots und ohne Einstellungen aus', () => {
    expect(stelleAufV3({ kaffee: [] }).sammlungen).toEqual({ kaffee: [] });
  });
});

describe('Datenbank: Umstellung von Stand 2 auf 3 beim Start', () => {
  beforeEach(async () => {
    await _datenbankZuruecksetzen();
  });

  async function stand2MitSehrGut() {
    await seedFallsLeer();
    const e = await lesen('einstellungen', EINSTELLUNGEN_ID);
    await schreiben('einstellungen', { ...e!, datenstand: 2 });
    await schreiben('shot', shot('sg', 'sehr gut') as Shot);
    await schreiben('shot', shot('ok', 'okay') as Shot);
  }

  it('legt vorher eine Sicherung an, stellt um, und genau einmal', async () => {
    await stand2MitSehrGut();
    const bericht = await bestandUmstellen();
    expect(bericht?.v2).toBeUndefined();
    expect(bericht?.v3?.sterne).toBe(1);
    const sicherungen = await schnappschuesse();
    expect(sicherungen.map((s) => s.anlass)).toEqual([UMSTELLUNG_ANLASS_V3]);
    expect(sicherungen[0]!.datei.sammlungen.shot.find((s) => s.id === 'sg')?.urteil).toBe('sehr gut');
    const sg = await lesen('shot', 'sg');
    expect(sg?.urteil).toBe('okay');
    expect(sg?.stern).toBe(true);
    expect((await lesen('shot', 'ok'))?.stern).toBeUndefined();
    expect((await lesen('einstellungen', EINSTELLUNGEN_ID))?.datenstand).toBe(DATENSTAND_AKTUELL);
    expect(await bestandUmstellen()).toBeUndefined();
    expect(await schnappschuesse()).toHaveLength(1);
  });

  it('eine Datei von Stand 2 wird beim Import umgestellt', async () => {
    await stand2MitSehrGut();
    const datei = await exportiere();
    await _datenbankZuruecksetzen();
    await seedFallsLeer();
    await importiere({ ...datei, schemaVersion: 2 }, { modus: 'ersetzen' });
    const sg = await lesen('shot', 'sg');
    expect(sg?.urteil).toBe('okay');
    expect(sg?.stern).toBe(true);
  });

  it('der Export traegt die neue Version', async () => {
    await seedFallsLeer();
    expect((await exportiere()).schemaVersion).toBe(EXPORT_SCHEMA_VERSION);
    expect(EXPORT_SCHEMA_VERSION).toBe(4);
  });
});
