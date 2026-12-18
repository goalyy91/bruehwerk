import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { anhalten, fortsetzen, melden, rueckgaengigAusloesen, snackbar, SNACKBAR_DAUER_MS, verwerfen } from './snackbar.svelte';

describe('snackbar · melden()', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    verwerfen();
  });
  afterEach(() => vi.useRealTimers());

  it('zeigt die Meldung und nimmt sie nach 4 s weg', () => {
    melden({ text: 'Shot gespeichert' });
    expect(snackbar.aktuell?.text).toBe('Shot gespeichert');
    vi.advanceTimersByTime(SNACKBAR_DAUER_MS - 1);
    expect(snackbar.aktuell).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(snackbar.aktuell).toBeNull();
  });

  it('eine neue Meldung ersetzt die alte und bekommt wieder volle 4 s', () => {
    melden({ text: 'eins' });
    vi.advanceTimersByTime(3000);
    const nr = melden({ text: 'zwei' });
    expect(snackbar.aktuell?.nummer).toBe(nr);
    vi.advanceTimersByTime(3000);
    expect(snackbar.aktuell?.text).toBe('zwei');
    vi.advanceTimersByTime(1000);
    expect(snackbar.aktuell).toBeNull();
  });

  it('Rückgängig läuft genau einmal und nimmt die Meldung weg', () => {
    const zurueck = vi.fn();
    melden({ text: 'gelöscht', rueckgaengig: zurueck });
    rueckgaengigAusloesen();
    rueckgaengigAusloesen();
    expect(zurueck).toHaveBeenCalledTimes(1);
    expect(snackbar.aktuell).toBeNull();
  });

  it('nach Ablauf ist Rückgängig nicht mehr erreichbar', () => {
    const zurueck = vi.fn();
    melden({ text: 'gelöscht', rueckgaengig: zurueck });
    vi.advanceTimersByTime(SNACKBAR_DAUER_MS);
    rueckgaengigAusloesen();
    expect(zurueck).not.toHaveBeenCalled();
  });

  it('angehalten läuft keine Zeit ab, danach die Restzeit (mindestens 1 s)', () => {
    melden({ text: 'gespeichert' });
    vi.advanceTimersByTime(3500);
    anhalten();
    vi.advanceTimersByTime(60_000);
    expect(snackbar.aktuell).not.toBeNull();
    fortsetzen();
    vi.advanceTimersByTime(999);
    expect(snackbar.aktuell).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(snackbar.aktuell).toBeNull();
  });
});
