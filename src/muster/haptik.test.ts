import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('haptik', () => {
  beforeEach(() => {
    vi.resetModules();
    const daten = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => daten.get(k) ?? null,
      setItem: (k: string, v: string) => void daten.set(k, v),
    });
  });

  it('ist ohne gespeicherte Wahl an und vibriert 8 ms', async () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    const { tippen, haptik } = await import('./haptik.svelte');
    expect(haptik.an).toBe(true);
    tippen();
    expect(vibrate).toHaveBeenCalledWith(8);
  });

  it('schweigt, wenn ausgeschaltet, und merkt sich das im Gerät', async () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    const m = await import('./haptik.svelte');
    m.haptikSetzen(false);
    m.tippen();
    expect(vibrate).not.toHaveBeenCalled();
    vi.resetModules();
    const neu = await import('./haptik.svelte');
    expect(neu.haptik.an).toBe(false);
  });

  it('tut nichts, wo es keine Vibration gibt', async () => {
    vi.stubGlobal('navigator', {});
    const { tippen } = await import('./haptik.svelte');
    expect(() => tippen()).not.toThrow();
  });
});
