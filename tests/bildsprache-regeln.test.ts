import { describe, it, expect } from 'vitest';
import { REGELN } from './bildsprache/basis';

/**
 * Gegenproben für die E5-Regeln in tests/bildsprache/basis.ts: eine Regel,
 * die nie anschlägt, sähe im Bildsprache-Test genauso grün aus wie eine,
 * die nichts findet.
 */
function regel(name: string) {
  const r = REGELN.find((x) => x.name === name);
  if (!r) throw new Error(`Regel fehlt: ${name}`);
  return r;
}

describe('Knopftext beginnt groß (E5, Lastenheft 2)', () => {
  const r = regel('Knopfwort klein geschrieben (Knöpfe beginnen gross)');
  it('schlägt bei kleinem Knopfwort an', () => {
    expect(r.pruefen('<Knopf stufe="still" onKlick={() => weg()}>abbrechen</Knopf>', 'test.svelte')).toBe(true);
    expect(r.pruefen('<button type="button" class="x">\n  später\n</button>', 'test.svelte')).toBe(true);
    expect(r.pruefen('<button onclick={() => (a = b)}>übernehmen</button>', 'test.svelte')).toBe(true);
  });
  it('lässt große Knopfwörter, Zeichen und Ausdrücke stehen', () => {
    expect(r.pruefen('<Knopf stufe="primaer" onKlick={() => go()}>Durchgang starten</Knopf>', 'test.svelte')).toBe(false);
    expect(r.pruefen('<button type="button">+ Person</button>', 'test.svelte')).toBe(false);
    expect(r.pruefen('<button type="button">{text}</button>', 'test.svelte')).toBe(false);
  });
});

