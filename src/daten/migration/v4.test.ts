import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { stelleAufV4, DATENSTAND_V4 } from './v4';
import { exportiere, importiere } from '../export';
import { lesen, schreiben } from '../ablage';
import { _datenbankZuruecksetzen } from '../db';
import { seedFallsLeer } from '../seed';
import { bestandUmstellen, UMSTELLUNG_ANLASS_V4 } from '../umstellung';
import { schnappschuesse } from '../schnappschuss';
import { EINSTELLUNGEN_ID, type Profil, type Shot } from '../schema';

/** E7, Punkt 1: alte Pour-Over-Shots bekommen ihr Getränk, alles andere bleibt leer. */
const PO = 'getraenk-pourover';
const shot = (id: string, profilId: string, extra: Partial<Shot> = {}): Shot => ({
  id,
  ts: 1_700_000_000_000,
  kaffeeId: 'k',
  chargeId: 'c',
  profilId,
  setupId: 'alt',
  ist: { input: 18, mg: 2.55, output: 36, zeit: 28 },
  istHerkunft: {},
  portionen: 1,
  urteil: 'okay',
  befunde: [],
  ...extra,
});

const GERAETE = {
  getraenk: [
    { id: PO, zubereitung: 'pourover' },
    { id: 'g-cappu', zubereitung: 'espresso' },
    { id: 'g-moka', zubereitung: 'moka' },
  ],
  profil: [
    { id: 'p-po', setupId: 's-po' },
    { id: 'p-es', setupId: 's-es' },
    { id: 'p-mo', setupId: 's-mo' },
    { id: 'p-abweichend', setupId: 's-es', bruehgeraetId: 'b-po' },
  ],
  setup: [
    { id: 's-po', bruehgeraetId: 'b-po' },
    { id: 's-es', bruehgeraetId: 'b-es' },
    { id: 's-mo', bruehgeraetId: 'b-mo' },
  ],
  bruehgeraet: [
    { id: 'b-po', typ: 'pourover' },
    { id: 'b-es', typ: 'espresso' },
    { id: 'b-mo', typ: 'moka' },
  ],
};

describe('stelleAufV4 — rein', () => {
  const eingang = {
    ...GERAETE,
    shot: [shot('po', 'p-po'), shot('es', 'p-es'), shot('mo', 'p-mo'), shot('ab', 'p-abweichend'), shot('best', 'p-po', { durchgangId: 'd' })],
    einstellungen: [{ id: EINSTELLUNGEN_ID, datenstand: 3 }],
  };
  const getraenke = (s: Record<string, unknown[]>) => Object.fromEntries((s['shot'] as Shot[]).map((x) => [x.id, x.getraenkId]));

  it('nur Pour Over wird nachgetragen; Espresso und Moka nicht geraten', () => {
    const { sammlungen, bericht } = stelleAufV4(eingang);
    expect(getraenke(sammlungen)).toEqual({ po: PO, es: undefined, mo: undefined, ab: PO, best: undefined });
    expect(bericht.nachgetragen).toBe(2);
    expect(sammlungen['einstellungen']).toEqual([{ id: EINSTELLUNGEN_ID, datenstand: DATENSTAND_V4 }]);
  });

  it('ist idempotent und lässt die Eingabe, wie sie war', () => {
    const erster = stelleAufV4(eingang).sammlungen;
    const zweiter = stelleAufV4(erster);
    expect(zweiter.sammlungen).toEqual(erster);
    expect(zweiter.bericht.nachgetragen).toBe(0);
    expect(eingang.shot[0]!.getraenkId).toBeUndefined();
  });

  it('eine Datei ohne Geräte wird gegen die dieses Geräts umgestellt, ohne sie aufzunehmen', () => {
    const { sammlungen } = stelleAufV4({ shot: [shot('po', 'p-po')] }, GERAETE);
    expect(getraenke(sammlungen)).toEqual({ po: PO });
    expect(Object.keys(sammlungen)).toEqual(['shot']);
  });

  it('bei mehreren Pour-Over-Getränken gilt das mitgelieferte, sonst keines', () => {
    const zweites = { id: 'g-aeropress', zubereitung: 'pourover' };
    const mit = { ...eingang, getraenk: [zweites, ...GERAETE.getraenk] };
    expect(getraenke(stelleAufV4(mit).sammlungen)['po']).toBe(PO);
    const ohne = { ...eingang, getraenk: [zweites, { id: 'g-v60', zubereitung: 'pourover' }] };
    expect(getraenke(stelleAufV4(ohne).sammlungen)['po']).toBeUndefined();
  });
});

describe('Datenbank: Umstellung von Stand 3 auf 4 beim Start', () => {
  beforeEach(async () => {
    await _datenbankZuruecksetzen();
    await seedFallsLeer();
    await schreiben('einstellungen', { ...(await lesen('einstellungen', EINSTELLUNGEN_ID))!, datenstand: 3 });
    const profil = (id: string, setupId: string) =>
      ({ id, kaffeeId: 'k', setupId, standard: true, ziel: { input: 18, mg: 3, output: 36, zeit: 28 }, spielraum: { zeit: 2, output: 0.4, durchlaufzeit: 5 }, modus: 'eingefahren' }) as Profil;
    await schreiben('profil', profil('p-po', 'setup-pourover-sculptor'));
    await schreiben('profil', profil('p-es', 'setup-espresso'));
    await schreiben('shot', shot('po', 'p-po'));
    await schreiben('shot', shot('es', 'p-es'));
  });

  it('legt vorher eine Sicherung an, stellt um, und genau einmal', async () => {
    const bericht = await bestandUmstellen();
    expect(bericht).toEqual({ v2: undefined, v3: undefined, v4: { nachgetragen: 1 } });
    const sicherungen = await schnappschuesse();
    expect(sicherungen.map((s) => s.anlass)).toEqual([UMSTELLUNG_ANLASS_V4]);
    expect(sicherungen[0]!.datei.sammlungen.shot.find((s) => s.id === 'po')?.getraenkId).toBeUndefined();
    expect((await lesen('shot', 'po'))?.getraenkId).toBe(PO);
    expect((await lesen('shot', 'es'))?.getraenkId).toBeUndefined();
    expect(await bestandUmstellen()).toBeUndefined();
    expect(await schnappschuesse()).toHaveLength(1);
  });

  it('eine Teildatei von Stand 3 wird beim Import umgestellt', async () => {
    const datei = await exportiere();
    await importiere({ schemaVersion: 3, erzeugtAm: datei.erzeugtAm, sammlungen: { shot: datei.sammlungen.shot } });
    expect((await lesen('shot', 'po'))?.getraenkId).toBe(PO);
  });
});
