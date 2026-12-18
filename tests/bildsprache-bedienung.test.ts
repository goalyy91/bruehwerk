import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BEDIENBAUSTEINE } from './bildsprache/bedienung';

/**
 * Strang C, E1: die Maß- und Schriftregeln aus tests/bildsprache/bedienung.ts
 * gelten für Bausteine mit dem Vermerk `@bedienbaustein`. Dieser Test hält
 * fest, dass die neu gebauten Bausteine ihn tragen — sonst könnte man eine
 * Regel umgehen, indem man den Vermerk löscht.
 */
const MUSTER = fileURLToPath(new URL('../src/muster/', import.meta.url));

describe('Bedienbausteine tragen den Vermerk @bedienbaustein', () => {
  it.each(BEDIENBAUSTEINE.map((n) => [n]))('%s', (name) => {
    expect(readFileSync(`${MUSTER}${name}.svelte`, 'utf8')).toContain('@bedienbaustein');
  });
});
