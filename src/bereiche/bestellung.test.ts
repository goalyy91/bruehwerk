import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { _datenbankZuruecksetzen } from '../daten/db';
import { bestand, schreiben } from './bestand.svelte';
import { bestellFortschritt, bewertungsKarte, fortsetzenBei, BEWERTUNG_FENSTER_MS } from '../domain/bestellung';
import type { Bestellung, Durchgang, Position, Shot } from '../daten/schema';

/**
 * E6, Lastenheft 5.3 und 5.4 — über die Datenbank, nicht nur im Speicher:
 * nach einem Neuladen (Neustart, Update, Absturz) muss die laufende
 * Bestellung samt Fortschritt wieder da sein, und die Bewertungskarte
 * zeigt auf den Shot des eigenen Bezugs.
 */
const T0 = new Date('2026-12-19T18:00:00+01:00').getTime();

const ich = { id: 'p-ich', vorname: 'Julian', aktiv: true, standard: true, favoriten: [], koffeinAnteil: 0, extraShotAnteil: 0 };
const lena = { id: 'p-lena', vorname: 'Lena', aktiv: true, standard: false, favoriten: [], koffeinAnteil: 0, extraShotAnteil: 0 };

function position(id: string, personId: string, durchgangId?: string): Position {
  return { id, personId, getraenkId: 'g-cappu', kaffeeId: 'k1', koffein: 'normal', modifikatoren: [], ts: T0, ...(durchgangId ? { durchgangId } : {}) };
}
function durchgang(id: string, positionIds: string[], erledigt: boolean, shotId?: string): Durchgang {
  return { id, geraetId: 'g1', kaffeeId: 'k1', chargeId: 'c1', profilId: 'pr1', positionIds, urteilGemeinsam: true, erledigt, ...(shotId ? { shotId } : {}) };
}
function shot(id: string, durchgangId: string): Shot {
  return {
    id,
    ts: T0,
    kaffeeId: 'k1',
    chargeId: 'c1',
    profilId: 'pr1',
    setupId: 'setup-espresso',
    ist: { input: 18, mg: 2.5, output: 36, pre: 5, zeit: 28 },
    istHerkunft: {},
    vorausgefuellt: ['output', 'pre', 'zeit'],
    portionen: 2,
    urteil: 'offen',
    befunde: [],
    durchgangId,
  };
}

async function neuLaden() {
  bestand.bestellungen = [];
  bestand.positionen = [];
  bestand.durchgaenge = [];
  bestand.shots = [];
  bestand.personen = [];
  await bestand.laden();
}

describe('Bestellung über einen Neustart (E6)', () => {
  beforeEach(async () => {
    await _datenbankZuruecksetzen();
    await neuLaden();
  });

  it('eine halb abgehakte Bestellung ist nach dem Neuladen wieder da — mit Fortschritt, im Plan', async () => {
    await schreiben('person', ich);
    await schreiben('person', lena);
    for (const p of [position('a', ich.id, 'd1'), position('b', lena.id, 'd1'), position('c', lena.id, 'd2')]) await schreiben('position', p);
    await schreiben('shot', shot('s1', 'd1'));
    await schreiben('durchgang', durchgang('d1', ['a', 'b'], true, 's1'));
    await schreiben('durchgang', durchgang('d2', ['c'], false));
    const b: Bestellung = { id: 'b1', ts: T0, positionIds: ['a', 'b', 'c'], durchgangIds: ['d1', 'd2'], dauerGeschaetzt: 300, verschnitt: 9, status: 'offen' };
    await schreiben('bestellung', b);

    await neuLaden();

    const offen = bestand.offeneBestellung();
    expect(offen?.id).toBe('b1');
    expect(fortsetzenBei(offen!)).toBe('plan');
    expect(bestellFortschritt(offen!, bestand.durchgaenge)).toEqual({ fertig: 1, gesamt: 2 });
  });

  it('nach „Fertig“ zeigt die Karte den Shot des eigenen Bezugs — und verschwindet nach 12 Stunden', async () => {
    await schreiben('person', ich);
    await schreiben('person', lena);
    // Lenas Espresso im ersten Bezug, mein Cappuccino im zweiten.
    for (const p of [position('a', lena.id, 'd1'), position('b', ich.id, 'd2')]) await schreiben('position', p);
    await schreiben('shot', shot('s-lena', 'd1'));
    await schreiben('shot', shot('s-ich', 'd2'));
    await schreiben('durchgang', durchgang('d1', ['a'], true, 's-lena'));
    await schreiben('durchgang', durchgang('d2', ['b'], true, 's-ich'));
    const fertigAm = T0 + 10 * 60_000;
    await schreiben('bestellung', {
      id: 'b1',
      ts: T0,
      positionIds: ['a', 'b'],
      durchgangIds: ['d1', 'd2'],
      dauerGeschaetzt: 300,
      verschnitt: 0,
      status: 'abgeschlossen',
      abgeschlossenAm: fertigAm,
    });

    await neuLaden();

    const eingabe = (jetzt: number) => ({
      bestellungen: bestand.bestellungen,
      positionen: bestand.positionen,
      durchgaenge: bestand.durchgaenge,
      shots: bestand.shots,
      eigenePersonId: bestand.personen.find((p) => p.standard)?.id,
      jetzt,
    });
    expect(bewertungsKarte(eingabe(fertigAm + 60_000))).toEqual({ bestellungId: 'b1', shotId: 's-ich', getraenkId: 'g-cappu' });
    expect(bewertungsKarte(eingabe(fertigAm + BEWERTUNG_FENSTER_MS))).toBeUndefined();
  });
});
