import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Der Spielraum hat eine Quelle: domain/spielraum.ts::pruefeSpielraum —
 * Audit 18.12.2026, F-17 + F-46.
 *
 * IstGegenZiel.svelte rechnete selbst `Math.abs(wert - ziel) > spielraum`,
 * ohne das Epsilon der Domäne: Ziel 25,2 g, Ist 25,6 g galt als ausserhalb
 * (0,4000000000000021 > 0,4) — 169 solcher Randfälle zwischen 25 und 60 g.
 * Die getestete Domänenfunktion lag daneben und wurde nicht benutzt, die
 * Tests schützten also das Falsche.
 */

const SRC = fileURLToPath(new URL('../src', import.meta.url));

function dateien(ordner: string): string[] {
  return readdirSync(ordner).flatMap((name) => {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) return dateien(pfad);
    return /\.(svelte|ts)$/.test(pfad) && !pfad.endsWith('.test.ts') ? [pfad] : [];
  });
}

describe('Spielraum: eine Quelle (F-17, F-46)', () => {
  it('ausserhalb von domain/spielraum.ts rechnet niemand Abstand gegen Spielraum selbst', () => {
    const eigeneRechnung = /Math\.abs\([^;\n]*\)\s*[<>]=?\s*[\w.$]*spielraum/i;
    const treffer = dateien(SRC)
      .filter((p) => !p.endsWith(join('domain', 'spielraum.ts')))
      .filter((p) => eigeneRechnung.test(readFileSync(p, 'utf8')))
      .map((p) => relative(SRC, p));
    expect(treffer).toEqual([]);
  });

  it('IstGegenZiel nutzt pruefeSpielraum', () => {
    const quelle = readFileSync(join(SRC, 'muster', 'IstGegenZiel.svelte'), 'utf8');
    expect(quelle).toMatch(/import\s*\{[^}]*pruefeSpielraum[^}]*\}\s*from\s*'..\/domain\/spielraum'/);
  });
});
