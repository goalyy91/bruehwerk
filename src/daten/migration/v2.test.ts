import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stelleAufV2, umstellungsRezeptId, DATENSTAND_V2, STAMM_V1, type RohSammlungen } from './v2';
import { DATENSTAND_AKTUELL } from './v4';
import { exportiere, importiere, pruefeImport, EXPORT_SCHEMA_VERSION, type ExportDatei } from '../export';
import { alle, lesen, schreiben } from '../ablage';
import { _datenbankZuruecksetzen } from '../db';
import { seedFallsLeer } from '../seed';
import { bestandUmstellen, UMSTELLUNG_ANLASS } from '../umstellung';
import { schnappschuesse } from '../schnappschuss';
import { BRUEHGERAETE, ZUBEHOER, ABLAUF_LEER } from '../stammdaten';
import { GETRAENKE } from '../stammdaten-getraenke';
import { EINSTELLUNGEN_ID } from '../schema';

/**
 * Drei Datenstaende (Lastenheft E2 + E3, Abschnitt 5): leer, der
 * Beispielbestand (eingefroren im Format von Stand 1, tests/fixtures) und
 * ein Bestand im Format der echten Notion-Migration (8 Kaffees, Profile mit
 * Getraenkenamen, Platzhalter-Chargen).
 */

const T0 = new Date('2026-11-01T08:00:00+01:00').getTime();

/** Die Stammdaten, wie sie vor E2 auf dem Telefon lagen: ohne Kurznamen, ohne Reihenfolge, Sculptor 3,60–4,00. */
function stammV1(): RohSammlungen {
  const ohne = (o: object, ...felder: string[]): Record<string, unknown> => {
    const kopie: Record<string, unknown> = { ...o };
    for (const f of felder) delete kopie[f];
    return kopie;
  };
  return {
    muehle: STAMM_V1.muehle.map((m) => ({ ...m })),
    bruehgeraet: BRUEHGERAETE.map((b) => ohne(b, 'kurzname')),
    setup: STAMM_V1.setup.map((s) => ({ ...s })),
    zubehoer: [...ZUBEHOER],
    ablauf: [ABLAUF_LEER],
    getraenk: [...GETRAENKE],
    einstellungen: [{ id: EINSTELLUNGEN_ID, thema: 'system' }],
  };
}

function beispielbestandV1(): ExportDatei {
  const pfad = fileURLToPath(new URL('../../../tests/fixtures/beispielbestand-v1.json', import.meta.url));
  return JSON.parse(readFileSync(pfad, 'utf8')) as ExportDatei;
}

const ziel = (mg: number) => ({ input: 18, mg, output: 36, zeit: 30 });
const SPIEL = { zeit: 2, output: 0.4, durchlaufzeit: 5 };

/** Acht Kaffees im Muster von daten/migration/migrieren.ts. */
function notionBestandV1(): RohSammlungen {
  const kaffee: Record<string, unknown>[] = [];
  const charge: Record<string, unknown>[] = [];
  const profil: Record<string, unknown>[] = [];
  const shot: Record<string, unknown>[] = [];
  const muster: { name: string; bestFit: string; profile: { name: string; setup: string; mg: number; standard: boolean }[] }[] = [
    { name: 'Brasil Cerrado', bestFit: 'Cappuccino', profile: [{ name: 'Cappuccino', setup: 'setup-espresso', mg: 3.7, standard: true }] },
    { name: 'Kolumbien Huila', bestFit: 'Espresso', profile: [{ name: 'Espresso', setup: 'setup-espresso', mg: 3.65, standard: true }, { name: 'Ristretto', setup: 'setup-espresso', mg: 3.5, standard: false }] },
    { name: 'Äthiopien Guji', bestFit: 'Pour Over', profile: [{ name: 'Pour Over', setup: 'setup-espresso', mg: 3.9, standard: true }] },
    { name: 'Hausmischung', bestFit: 'Moka', profile: [{ name: 'Moka', setup: 'setup-moka-1', mg: 65, standard: true }] },
    { name: 'Decaf Mexiko', bestFit: 'Cappuccino', profile: [{ name: 'Espresso', setup: 'setup-espresso', mg: 3.75, standard: true }, { name: 'Cappuccino', setup: 'setup-espresso', mg: 3.7, standard: false }] },
    { name: 'Ruanda', bestFit: 'Espresso', profile: [{ name: 'Espresso lang', setup: 'setup-espresso', mg: 3.8, standard: true }] },
    { name: 'Kenia', bestFit: 'Cold Brew', profile: [] },
    { name: 'Peru', bestFit: '', profile: [{ name: 'Moka groß', setup: 'setup-moka-3', mg: 62, standard: true }] },
  ];
  muster.forEach((m, i) => {
    const id = `notion-${i}`;
    const chargeId = `${id}-charge-migration`;
    charge.push({ id: chargeId, kaffeeId: id, nummer: 'unbekannt (Migration)', roestdatum: T0, leer: false, eingefroren: false });
    kaffee.push({
      id, name: m.name, roester: 'Röster', aktiv: true, art: 'single', herkunft: [], entkoffeiniert: m.name.startsWith('Decaf'),
      geeignetFuer: m.bestFit ? [m.bestFit] : [], chargeIds: [chargeId], aktuelleChargeId: chargeId, erkenntnisse: [],
    });
    m.profile.forEach((p, pi) => {
      const profilId = `${id}-profil-${pi}`;
      profil.push({ id: profilId, kaffeeId: id, setupId: p.setup, name: p.name, standard: p.standard, ziel: ziel(p.mg), spielraum: SPIEL, modus: 'dialin' });
      for (let si = 0; si < 3; si++) {
        shot.push({
          id: `${id}-shot-${pi}-${si}`, ts: T0 + (i * 10 + si) * 60_000, kaffeeId: id, chargeId, profilId, setupId: p.setup,
          ist: ziel(p.mg), istHerkunft: {}, portionen: 1, urteil: 'okay', befunde: [],
        });
      }
    });
  });
  // Zwei Shots aus einer Bestellung: einer nur mit Platzhalter, einer mit Notiz.
  shot.push({ id: 'bestell-1', ts: T0 + 999_000, kaffeeId: 'notion-0', chargeId: 'notion-0-charge-migration', profilId: 'notion-0-profil-0', setupId: 'setup-espresso', ist: ziel(3.7), istHerkunft: {}, portionen: 2, urteil: 'okay', befunde: [], durchgangId: 'd1' });
  shot.push({ id: 'bestell-2', ts: T0 + 998_000, kaffeeId: 'notion-0', chargeId: 'notion-0-charge-migration', profilId: 'notion-0-profil-0', setupId: 'setup-espresso', ist: ziel(3.7), istHerkunft: {}, portionen: 1, urteil: 'okay', befunde: [], durchgangId: 'd2', freitext: 'passt' });
  return { ...stammV1(), kaffee, charge, profil, shot };
}

function idsVon(sammlungen: RohSammlungen, name: string): string[] {
  return (sammlungen[name] ?? []).map((e) => (e as { id: string }).id).sort();
}

describe('Umstellung auf Stand 2 — leerer Bestand', () => {
  it('laesst einen leeren Bestand leer und vermerkt nur den Stand', () => {
    const { sammlungen, bericht } = stelleAufV2({ einstellungen: [{ id: EINSTELLUNGEN_ID }] });
    expect(sammlungen['kaffee']).toEqual([]);
    expect(sammlungen['profil']).toEqual([]);
    expect(sammlungen['einstellungen']).toEqual([{ id: EINSTELLUNGEN_ID, datenstand: DATENSTAND_V2 }]);
    expect(bericht.neueRezepte).toEqual([]);
    expect(bericht.offenGesetzt).toBe(0);
  });
});

describe('Umstellung auf Stand 2 — Beispielbestand', () => {
  const v1 = beispielbestandV1();
  const roh = { ...stammV1(), ...v1.sammlungen } as RohSammlungen;
  const { sammlungen, bericht } = stelleAufV2(roh);

  it('aendert keine Id — Shots, Durchgaenge, Gussplaene zeigen auf dasselbe wie vorher', () => {
    for (const name of ['kaffee', 'charge', 'shot', 'durchgang', 'position', 'gussplan', 'tasting']) {
      expect(idsVon(sammlungen, name)).toEqual(idsVon(roh, name));
    }
    // Einzige Ausnahme, auf Julians Entscheidung: die beiden Pour-Over-Setups werden eins.
    expect(idsVon(sammlungen, 'setup')).toEqual(idsVon(roh, 'setup').filter((id) => id !== 'setup-pourover-k6'));
    // Profile: alle alten Ids sind noch da (neue nur fuer bisher fehlende Zubereitungen).
    expect(idsVon(sammlungen, 'profil')).toEqual(expect.arrayContaining(idsVon(roh, 'profil')));
    const shotsVorher = new Map((roh['shot'] as { id: string; profilId: string }[]).map((s) => [s.id, s.profilId]));
    for (const s of sammlungen['shot'] as { id: string; profilId: string }[]) expect(s.profilId).toBe(shotsVorher.get(s.id));
  });

  it('nimmt Namen, die nur die Zubereitung wiederholen, und laesst echte Varianten stehen', () => {
    const profile = sammlungen['profil'] as { id: string; name?: string; setupId: string }[];
    const kenia = profile.filter((p) => p.id.startsWith('bsp-profil-kenia'));
    expect(kenia.every((p) => p.name === undefined)).toBe(true); // „Espresso“ und „V60“
    expect(profile.find((p) => p.setupId === 'setup-moka-3')?.name).toBe('Moka groß');
    expect(bericht.varianten.map((v) => v.name)).toEqual(['Moka groß']);
  });

  it('besteht nach der Umstellung die Import-Pruefung von Stand 2', () => {
    expect(() => pruefeImport({ schemaVersion: EXPORT_SCHEMA_VERSION, erzeugtAm: v1.erzeugtAm, sammlungen })).not.toThrow();
  });

  it('setzt Bestellungs-Shots mit Platzhalter auf offen und laesst bewertete stehen', () => {
    const vorher = roh['shot'] as { id: string; urteil: string; durchgangId?: string }[];
    const nachher = new Map((sammlungen['shot'] as { id: string; urteil: string }[]).map((s) => [s.id, s.urteil]));
    for (const s of vorher) {
      if (s.durchgangId === undefined || s.urteil !== 'okay') expect(nachher.get(s.id)).toBe(s.urteil);
    }
    expect(bericht.offenGesetzt + bericht.okayBelassen.length).toBe(
      vorher.filter((s) => s.durchgangId !== undefined && s.urteil === 'okay').length,
    );
  });

  it('ist idempotent', () => {
    const zweiter = stelleAufV2(sammlungen);
    expect(zweiter.sammlungen).toEqual(sammlungen);
    expect(zweiter.bericht.neueRezepte).toEqual([]);
    expect(zweiter.bericht.offenGesetzt).toBe(0);
    expect(zweiter.bericht.ohneNamen).toEqual([]);
  });
});

describe('Umstellung auf Stand 2 — Bestand aus der Notion-Migration', () => {
  const roh = notionBestandV1();
  const { sammlungen, bericht } = stelleAufV2(roh);
  const profile = sammlungen['profil'] as { id: string; kaffeeId: string; name?: string; setupId: string; ziel: { mg: number } }[];
  const kaffees = sammlungen['kaffee'] as { id: string; zubereitungIds: string[]; geeignetFuer: string[] }[];

  it('macht aus einem Getraenkenamen das Hauptrezept, wenn die Gruppe sonst keins hat', () => {
    expect(profile.find((p) => p.id === 'notion-0-profil-0')?.name).toBeUndefined(); // Cappuccino allein
    expect(profile.find((p) => p.id === 'notion-4-profil-0')?.name).toBeUndefined(); // Espresso (Standard)
    expect(profile.find((p) => p.id === 'notion-4-profil-1')?.name).toBe('Cappuccino'); // daneben: Variante
    expect(profile.find((p) => p.id === 'notion-1-profil-1')?.name).toBe('Ristretto');
    expect(profile.find((p) => p.id === 'notion-5-profil-0')?.name).toBe('Espresso lang');
    expect(profile.find((p) => p.id === 'notion-7-profil-0')?.name).toBe('Moka groß');
  });

  it('leitet die Zubereitungen je Kaffee ab und legt fuer „geeignet fuer“ ohne Rezept eins an — nie mit Mahlgrad 0', () => {
    expect(kaffees.find((k) => k.id === 'notion-0')?.zubereitungIds).toEqual(['setup-espresso']);
    // Guji: „Pour Over“ am Siebtraeger-Setup -> umgehaengt auf Pour Over mit derselben Muehle,
    // damit braucht „Best Fit“ Pour Over kein zusaetzliches Rezept.
    expect(kaffees.find((k) => k.id === 'notion-2')?.zubereitungIds).toEqual(['setup-pourover-sculptor']);
    expect(profile.find((p) => p.id === 'notion-2-profil-0')).toMatchObject({ setupId: 'setup-pourover-sculptor' });
    expect(profile.find((p) => p.id === 'notion-2-profil-0')?.name).toBeUndefined();
    // Kenia: kein Profil, Best Fit Cold Brew.
    const kalt = profile.find((p) => p.id === umstellungsRezeptId('notion-6', 'setup-coldbrew'));
    expect(kalt?.ziel.mg).toBeGreaterThan(0);
    expect(bericht.neueRezepte).toEqual([{ kaffee: 'Kenia', zubereitung: expect.stringContaining('Cold Brew') }]);
  });

  it('haengt ein Profil, dessen Name eine andere Zubereitungsart nennt, samt Shots um', () => {
    expect(bericht.umgehaengt).toEqual([
      // Sculptor-Mahlgrad, Pour Over mahlt jetzt an der C5 Pro: die Sculptor bleibt als Abweichung.
      expect.objectContaining({ kaffee: 'Äthiopien Guji', name: 'Pour Over', muehleAbweichend: true, shots: 3 }),
    ]);
    const shots = sammlungen['shot'] as { profilId: string; setupId: string }[];
    expect(shots.filter((s) => s.profilId === 'notion-2-profil-0').every((s) => s.setupId === 'setup-pourover-sculptor')).toBe(true);
  });

  it('nimmt beim Umhaengen ohne passende Muehle die bisherige als Abweichung mit', () => {
    const roh2 = notionBestandV1();
    (roh2['profil'] as Record<string, unknown>[]).push({
      id: 'kalt-1', kaffeeId: 'notion-6', setupId: 'setup-espresso', name: 'Cold Brew', standard: true,
      ziel: { input: 60, mg: 9.5, output: 900, zeit: 57600 }, spielraum: SPIEL, modus: 'dialin',
    });
    const { sammlungen: s2, bericht: b2 } = stelleAufV2(roh2);
    const p = (s2['profil'] as Record<string, unknown>[]).find((x) => x['id'] === 'kalt-1');
    expect(p).toMatchObject({ setupId: 'setup-coldbrew', muehleId: 'muehle-sculptor' });
    expect(b2.umgehaengt.find((u) => u.name === 'Cold Brew')?.muehleAbweichend).toBe(true);
  });

  it('korrigiert die Sculptor-Skala nur, wenn sie noch die alte ist', () => {
    const sculptor = (sammlungen['muehle'] as { id: string; skala: { min: number; max: number } }[]).find((m) => m.id === 'muehle-sculptor');
    expect(sculptor?.skala).toMatchObject({ min: 0, max: 10 });
    expect(bericht.skalaKorrigiert).toBe(true);
    const selbstGesetzt = stammV1();
    (selbstGesetzt['muehle'] as { id: string; skala: unknown }[])[0]!.skala = { typ: 'numerisch', min: 2, max: 3, schritt: 0.05 };
    expect(stelleAufV2(selbstGesetzt).bericht.skalaKorrigiert).toBe(false);
  });

  it('setzt nur den Platzhalter aus der Bestellung auf offen, nicht die Notion-Shots', () => {
    const urteil = new Map((sammlungen['shot'] as { id: string; urteil: string }[]).map((s) => [s.id, s.urteil]));
    expect(urteil.get('bestell-1')).toBe('offen');
    expect(urteil.get('bestell-2')).toBe('okay');
    expect(urteil.get('notion-0-shot-0-0')).toBe('okay');
    expect(bericht.okayBelassen).toEqual([{ shotId: 'bestell-2', grund: 'hat Notiz — vermutlich bewusst bewertet' }]);
  });

  it('meldet Zubereitungen mit gleichen Geraeten, ohne sie zusammenzulegen', () => {
    expect(bericht.doppelteZubereitungen).toEqual([]); // die Stammzubereitungen sind alle verschieden
    const mitDoppel = stammV1();
    (mitDoppel['setup'] as Record<string, unknown>[]).push({ ...(mitDoppel['setup'] as Record<string, unknown>[])[0], id: 'setup-x', name: 'Espresso zwei' });
    expect(stelleAufV2(mitDoppel).bericht.doppelteZubereitungen).toEqual([['Espresso', 'Espresso zwei']]);
  });

  it('ist idempotent', () => {
    expect(stelleAufV2(sammlungen).sammlungen).toEqual(sammlungen);
  });

  it('besteht die Import-Pruefung von Stand 2', () => {
    expect(() => pruefeImport({ schemaVersion: EXPORT_SCHEMA_VERSION, erzeugtAm: T0, sammlungen })).not.toThrow();
  });
});

describe('Blends', () => {
  it('uebernimmt die bisherige Herkunft als erste Komponente ohne Anteil', () => {
    const { sammlungen } = stelleAufV2({
      kaffee: [{ id: 'b', name: 'Blend', roester: 'R', aktiv: true, art: 'blend', herkunft: ['Brasilien', 'Indien'], entkoffeiniert: false, geeignetFuer: [], chargeIds: [], erkenntnisse: [] }],
    });
    expect((sammlungen['kaffee'] as { komponenten: unknown[] }[])[0]!.komponenten).toEqual([{ herkunft: 'Brasilien, Indien' }]);
  });
});

describe('Geraetepark 18.12.2026 (Julian): C5 Pro, K6 ausgemustert, eine Zubereitung je Art', () => {
  const v1 = beispielbestandV1();
  const roh = { ...stammV1(), ...v1.sammlungen } as RohSammlungen;
  const { sammlungen, bericht } = stelleAufV2(roh);
  type S = { id: string; name: string; muehleId: string };
  const setups = sammlungen['setup'] as S[];
  const muehlen = sammlungen['muehle'] as { id: string; ausgemustert?: boolean; skala: { typ: string } }[];
  const profile = sammlungen['profil'] as { id: string; setupId: string; muehleId?: string; name?: string }[];
  const shots = sammlungen['shot'] as { id: string; profilId: string; setupId: string; muehleId?: string }[];

  it('kurze Namen, Standardmuehlen, Pour Over zusammengelegt', () => {
    expect(setups.map((x) => [x.id, x.name, x.muehleId])).toEqual([
      ['setup-espresso', 'Espresso', 'muehle-sculptor'],
      ['setup-pourover-sculptor', 'Pour Over', 'muehle-c5-pro'],
      ['setup-moka-1', 'Moka 1 Tasse', 'muehle-c5-pro'],
      ['setup-moka-3', 'Moka 3 Tassen', 'muehle-c5-pro'],
      ['setup-coldbrew', 'Cold Brew', 'muehle-c5-pro'],
    ]);
    expect(muehlen.find((m) => m.id === 'muehle-c5-pro')?.skala.typ).toBe('klicks');
    expect(muehlen.find((m) => m.id === 'muehle-k6')?.ausgemustert).toBe(true);
    expect(bericht.geraetepark.umgestellt).toBe(true);
  });

  it('jeder Shot behaelt die Muehle, mit der er gemacht wurde', () => {
    const vorher = roh['shot'] as { id: string; setupId: string }[];
    const altMuehle: Record<string, string> = { 'setup-espresso': 'muehle-sculptor', 'setup-pourover-sculptor': 'muehle-sculptor', 'setup-pourover-k6': 'muehle-k6', 'setup-moka-1': 'muehle-k6', 'setup-moka-3': 'muehle-k6', 'setup-coldbrew': 'muehle-k6' };
    for (const s of vorher) expect(shots.find((x) => x.id === s.id)?.muehleId).toBe(altMuehle[s.setupId]);
    expect(shots.some((s) => s.setupId === 'setup-pourover-k6')).toBe(false);
  });

  it('Rezepte mit K6 oder Sculptor behalten ihre Muehle als abweichend, Ids bleiben', () => {
    expect(profile.find((p) => p.id === 'bsp-profil-guji-v60')).toMatchObject({ setupId: 'setup-pourover-sculptor', muehleId: 'muehle-k6' });
    expect(profile.find((p) => p.id === 'bsp-profil-kenia-v60')).toMatchObject({ setupId: 'setup-pourover-sculptor', muehleId: 'muehle-sculptor' });
    expect(profile.find((p) => p.id === 'bsp-profil-haus-moka')?.muehleId).toBe('muehle-k6');
    // Espresso: Standard bleibt die Sculptor, keine Abweichung.
    expect(profile.filter((p) => p.setupId === 'setup-espresso').every((p) => p.muehleId === undefined)).toBe(true);
    expect(bericht.geraetepark.zusammengelegt.map((z) => z.kaffee)).toEqual(['Äthiopien Guji Natural']);
  });

  it('ein zweiter Lauf aendert am Geraetepark nichts mehr', () => {
    const zweiter = stelleAufV2(sammlungen);
    expect(zweiter.sammlungen).toEqual(sammlungen);
    expect(zweiter.bericht.geraetepark.umgestellt).toBe(false);
  });

  it('ein leerer Bestand bekommt keinen Geraetepark untergeschoben', () => {
    expect(stelleAufV2({}).bericht.geraetepark.umgestellt).toBe(false);
  });
});

describe('Datenbank: Umstellung beim Start, Export v2 und Import v1', () => {
  beforeEach(async () => {
    await _datenbankZuruecksetzen();
  });

  async function v1EinspielenOhneUmstellung(roh: RohSammlungen) {
    // Unter dem heutigen Schema ist Stand 1 gueltig — direkt schreiben, wie es auf dem Telefon liegt.
    for (const [name, eintraege] of Object.entries(roh)) {
      for (const e of eintraege) await schreiben(name as never, e as never);
    }
  }

  it('stellt einen Bestand von Stand 1 mit Sicherung davor um, genau einmal', async () => {
    await v1EinspielenOhneUmstellung(notionBestandV1());
    await seedFallsLeer();
    const bericht = await bestandUmstellen();
    expect(bericht?.v2?.offenGesetzt).toBe(1);
    const sicherungen = await schnappschuesse();
    expect(sicherungen.map((s) => s.anlass)).toEqual([UMSTELLUNG_ANLASS]);
    // Die Sicherung haelt den alten Stand fest.
    expect(sicherungen[0]!.datei.sammlungen.shot.find((s) => s.id === 'bestell-1')?.urteil).toBe('okay');
    expect((await lesen('shot', 'bestell-1'))?.urteil).toBe('offen');
    expect((await lesen('einstellungen', EINSTELLUNGEN_ID))?.datenstand).toBe(DATENSTAND_AKTUELL);
    // Zweiter Start: nichts mehr zu tun, keine zweite Sicherung.
    expect(await bestandUmstellen()).toBeUndefined();
    expect(await schnappschuesse()).toHaveLength(1);
  });

  it('ein frischer Bestand startet gleich auf Stand 2 und braucht keine Umstellung', async () => {
    await seedFallsLeer();
    expect((await lesen('einstellungen', EINSTELLUNGEN_ID))?.datenstand).toBe(DATENSTAND_AKTUELL);
    expect(await bestandUmstellen()).toBeUndefined();
  });

  it('Rundlauf: Export des umgestellten Bestands -> Import ergibt denselben Bestand', async () => {
    await v1EinspielenOhneUmstellung(notionBestandV1());
    await seedFallsLeer();
    await bestandUmstellen();
    const datei = await exportiere();
    expect(datei.schemaVersion).toBe(EXPORT_SCHEMA_VERSION);
    await _datenbankZuruecksetzen();
    await importiere(datei);
    const wieder = await exportiere();
    expect(wieder.sammlungen).toEqual(datei.sammlungen);
  });

  it('eine Datei von Stand 1 (Beispielbestand) wird beim Import umgestellt', async () => {
    await seedFallsLeer();
    await importiere(beispielbestandV1(), { modus: 'ergaenzen' });
    const profile = await alle('profil');
    expect(profile.find((p) => p.id === 'bsp-profil-kenia-espresso')?.name).toBeUndefined();
    const kaffees = await alle('kaffee');
    expect(kaffees.every((k) => k.zubereitungIds.length > 0)).toBe(true);
    expect((await alle('shot')).some((s) => s.urteil === 'offen')).toBe(true);
    // Umgestellt gegen die Geraete von damals, nicht gegen die schon neuen dieses Geraets:
    expect(profile.find((p) => p.id === 'bsp-profil-guji-v60')).toMatchObject({ setupId: 'setup-pourover-sculptor', muehleId: 'muehle-k6' });
    expect((await alle('shot')).filter((s) => s.profilId === 'bsp-profil-guji-v60').every((s) => s.muehleId === 'muehle-k6')).toBe(true);
    // Die Geraete dieses Geraets bleiben, wie sie sind.
    expect((await alle('setup')).map((x) => x.name).sort()).toEqual(['Cold Brew', 'Espresso', 'Moka 1 Tasse', 'Moka 3 Tassen', 'Pour Over']);
  });
});
