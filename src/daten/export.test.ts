import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { exportiere, importiere, ImportFehler, EXPORT_SCHEMA_VERSION } from './export';
import { alle, schreiben } from './ablage';
import { _datenbankZuruecksetzen } from './db';
import { MUEHLE_SCULPTOR, MUEHLE_K6, BRUEHGERAET_MOZZAFIATO } from './stammdaten';

beforeEach(async () => {
  await _datenbankZuruecksetzen();
});

describe('export/import — Rundlauf', () => {
  it('exportiere() liefert einen leeren Bestand mit Schema-Version und Zeitstempel', async () => {
    const datei = await exportiere();
    expect(datei.schemaVersion).toBe(EXPORT_SCHEMA_VERSION);
    expect(datei.erzeugtAm).toBeGreaterThan(0);
    expect(datei.sammlungen.muehle).toEqual([]);
  });

  it('exportieren -> importieren in eine frische Datenbank ergibt denselben Bestand', async () => {
    await schreiben('muehle', MUEHLE_SCULPTOR);
    await schreiben('muehle', MUEHLE_K6);
    await schreiben('bruehgeraet', BRUEHGERAET_MOZZAFIATO);

    const datei = await exportiere();

    await _datenbankZuruecksetzen();
    await importiere(datei);

    const muehlen = await alle('muehle');
    const bruehgeraete = await alle('bruehgeraet');
    expect(muehlen.map((m) => m.id).sort()).toEqual([MUEHLE_K6.id, MUEHLE_SCULPTOR.id].sort());
    expect(bruehgeraete).toEqual([BRUEHGERAET_MOZZAFIATO]);
  });

  it('Riechprotokoll läuft mit, und ein älteres Backup ohne diese Sammlung lässt sich weiter einlesen (27.11.2026)', async () => {
    const eintrag = { id: 'r1', setId: 's1', aromaId: 'a1', zeitstempel: 1_700_000_000_000 };
    await schreiben('riechprotokoll', eintrag);
    const datei = await exportiere();
    expect(datei.sammlungen.riechprotokoll).toEqual([eintrag]);

    await _datenbankZuruecksetzen();
    await importiere(datei);
    expect(await alle('riechprotokoll')).toEqual([eintrag]);

    const { riechprotokoll: _weg, ...aelter } = datei.sammlungen;
    await _datenbankZuruecksetzen();
    await schreiben('muehle', MUEHLE_K6);
    await importiere({ ...datei, sammlungen: aelter as typeof datei.sammlungen });
    expect(await alle('riechprotokoll')).toEqual([]);
  });

  it('ein Backup mit einem kaputten Datensatz wird komplett abgelehnt — nichts wird geschrieben', async () => {
    const datei = await exportiere();
    const kaputterBestand = {
      ...datei,
      sammlungen: {
        ...datei.sammlungen,
        muehle: [{ id: 'kaputt' /* fehlt: name, skala, rpmEinstellbar */ }],
      },
    };

    await expect(importiere(kaputterBestand)).rejects.toBeInstanceOf(ImportFehler);
    expect(await alle('muehle')).toEqual([]);
  });

  it('ein Backup mit einem gueltigen UND einem kaputten Datensatz in derselben Sammlung schreibt gar nichts', async () => {
    const datei = await exportiere();
    const gemischt = {
      ...datei,
      sammlungen: {
        ...datei.sammlungen,
        muehle: [MUEHLE_SCULPTOR, { id: 'kaputt' }],
      },
    };

    await expect(importiere(gemischt)).rejects.toBeInstanceOf(ImportFehler);
    expect(await alle('muehle')).toEqual([]);
  });
});

describe('importiere — Modus „ersetzen“ (Audit F-14)', () => {
  it('danach liegt genau der Stand der Datei vor, auch Gelöschtes bleibt gelöscht', async () => {
    await schreiben('muehle', MUEHLE_SCULPTOR);
    const datei = await exportiere();
    await schreiben('muehle', MUEHLE_K6);

    await importiere(datei, { modus: 'ersetzen' });
    expect((await alle('muehle')).map((m) => m.id)).toEqual([MUEHLE_SCULPTOR.id]);
  });

  it('eine Sammlung, die die Datei nicht kennt (ältere Fassung), bleibt unangetastet', async () => {
    const eintrag = { id: 'r1', setId: 's1', aromaId: 'a1', zeitstempel: 1_700_000_000_000 };
    const datei = await exportiere();
    const { riechprotokoll: _weg, ...aelter } = datei.sammlungen;
    await schreiben('riechprotokoll', eintrag);

    await importiere({ ...datei, sammlungen: aelter as typeof datei.sammlungen }, { modus: 'ersetzen' });
    expect(await alle('riechprotokoll')).toEqual([eintrag]);
  });
});

describe('importiere — Modus „ergänzen“ (Audit F-07)', () => {
  const bestellung = (id: string, ts: number, verschnitt = 0) => ({
    id, ts, positionIds: [], durchgangIds: [], dauerGeschaetzt: 0, verschnitt, status: 'abgeschlossen' as const,
  });

  it('was hier fehlt, kommt dazu; was nur hier liegt, bleibt', async () => {
    await schreiben('muehle', MUEHLE_K6);
    const datei = await exportiere();
    await _datenbankZuruecksetzen();
    await schreiben('muehle', MUEHLE_SCULPTOR);

    await importiere(datei, { modus: 'ergaenzen' });
    expect((await alle('muehle')).map((m) => m.id).sort()).toEqual([MUEHLE_K6.id, MUEHLE_SCULPTOR.id].sort());
  });

  it('auf beiden Seiten: der neuere Zeitstempel gewinnt — eine ältere Datei setzt nichts zurück', async () => {
    await schreiben('bestellung', bestellung('alt-in-datei', 100, 9));
    await schreiben('bestellung', bestellung('neu-in-datei', 100, 9));
    const datei = await exportiere();
    datei.sammlungen.bestellung = [bestellung('alt-in-datei', 50, 0), bestellung('neu-in-datei', 200, 0)];

    await importiere(datei, { modus: 'ergaenzen' });
    const nachher = new Map((await alle('bestellung')).map((b) => [b.id, b.verschnitt]));
    expect(nachher.get('alt-in-datei')).toBe(9);
    expect(nachher.get('neu-in-datei')).toBe(0);
  });

  it('ohne Zeitstempel oder bei Gleichstand bleibt dieses Gerät (der Fall aus dem Audit: Mahlgrad 2,7 → 2,55)', async () => {
    await schreiben('muehle', MUEHLE_SCULPTOR);
    const datei = await exportiere();
    await schreiben('muehle', { ...MUEHLE_SCULPTOR, name: 'hier geändert' });

    await importiere(datei, { modus: 'ergaenzen' });
    expect((await alle('muehle'))[0]!.name).toBe('hier geändert');
  });
});
