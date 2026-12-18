import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { _datenbankZuruecksetzen } from '../daten/db';
import { alle } from '../daten/ablage';
import { bestand, schreiben } from './bestand.svelte';
import { shotKorrigieren, shotLoeschen, quittieren, LOESCHEN_DAUER_MS } from './shotAktionen';
import { snackbar, rueckgaengigAusloesen, verwerfen } from '../muster/snackbar.svelte';
import type { Shot, Tasting } from '../daten/schema';

/**
 * E3 — Korrigieren mit Spur, Loeschen mit Rueckgaengig, Quittung (F-09, F-16).
 * Prueft Speicher UND Datenbank: eine Auswertung liest bestand.shots, ein
 * Neustart liest die Datenbank — beide muessen dasselbe sagen.
 */
const T0 = new Date('2026-12-18T08:00:00+01:00').getTime();

function shot(id: string): Shot {
  return {
    id,
    ts: T0,
    kaffeeId: 'k1',
    chargeId: 'c1',
    profilId: 'p1',
    setupId: 'setup-espresso',
    ist: { input: 18, mg: 2.55, output: 36, pre: 5, zeit: 28 },
    istHerkunft: {},
    portionen: 1,
    urteil: 'okay',
    befunde: [],
  };
}

async function warte() {
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

describe('Shot-Aktionen (E3)', () => {
  beforeEach(async () => {
    await _datenbankZuruecksetzen();
    bestand.shots = [];
    bestand.tastings = [];
    bestand.kaffees = [];
    verwerfen();
  });

  it('Korrektur haelt die urspruenglichen Werte fest — auch nach der zweiten Korrektur die von damals', async () => {
    await schreiben('shot', shot('s1'));
    const erste = await shotKorrigieren(bestand.shots[0]!, { ...shot('s1').ist, output: 38 }, T0 + 1000);
    expect(erste.bearbeitet).toEqual({ am: T0 + 1000, urspruenglich: shot('s1').ist });
    const zweite = await shotKorrigieren(erste, { ...erste.ist, zeit: 30 }, T0 + 2000);
    expect(zweite.bearbeitet?.urspruenglich.output).toBe(36);
    expect(zweite.bearbeitet?.am).toBe(T0 + 2000);
    expect(bestand.shots[0]!.ist).toMatchObject({ output: 38, zeit: 30 });
    const gespeichert = (await alle('shot')).find((s) => s.id === 's1');
    expect(gespeichert?.bearbeitet?.urspruenglich.output).toBe(36);
  });

  it('Loeschen nimmt Shot und Verkostung weg, Rueckgaengig bringt beide unveraendert zurueck (5 s)', async () => {
    await schreiben('shot', shot('s1'));
    const tasting: Tasting = { id: 't1', shotId: 's1', groessen: {}, auffaelligkeiten: [], aromen: [] } as unknown as Tasting;
    await schreiben('tasting', tasting);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      await shotLoeschen('s1');
      expect(bestand.shots).toHaveLength(0);
      expect(bestand.tastings).toHaveLength(0);
      expect(snackbar.aktuell?.text).toBe('Shot gelöscht');
      vi.advanceTimersByTime(LOESCHEN_DAUER_MS - 100);
      expect(snackbar.aktuell).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
    rueckgaengigAusloesen();
    await warte();
    expect(bestand.shots.map((s) => s.id)).toEqual(['s1']);
    expect(bestand.tastings.map((t) => t.id)).toEqual(['t1']);
    expect((await alle('shot')).map((s) => s.id)).toEqual(['s1']);
  });

  it('Quittung: „Shot gespeichert“, Rueckgaengig loescht genau diesen Shot und ruft danach auf', async () => {
    await schreiben('shot', shot('s1'));
    await schreiben('shot', shot('s2'));
    let aufgeraeumt = false;
    quittieren(bestand.shots.find((s) => s.id === 's2')!, () => (aufgeraeumt = true));
    expect(snackbar.aktuell?.text).toBe('Shot gespeichert');
    rueckgaengigAusloesen();
    await warte();
    expect(bestand.shots.map((s) => s.id)).toEqual(['s1']);
    expect(aufgeraeumt).toBe(true);
  });
});
