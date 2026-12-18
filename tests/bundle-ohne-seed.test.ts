import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Der Notion-Seed gehört nicht ins öffentliche Bundle — Audit 18.12.2026,
 * F-26 + F-27. Migration.svelte importierte daten/seed/notion-*.json, damit
 * lagen Seiten-URLs, Collection-ID und Notizen aus Julians Arbeitsbereich in
 * jeder ausgelieferten JS-Datei. Die Migration ist erledigt; Tests dürfen den
 * Seed weiter lesen (per fs, landet nicht im Bundle), App-Code nicht.
 */

const SRC = fileURLToPath(new URL('../src', import.meta.url));

function appDateien(ordner: string): string[] {
  return readdirSync(ordner).flatMap((name) => {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) return appDateien(pfad);
    return /\.(svelte|ts)$/.test(pfad) && !pfad.endsWith('.test.ts') ? [pfad] : [];
  });
}

describe('Notion-Seed nicht im Bundle (F-26, F-27)', () => {
  it('kein App-Code importiert daten/seed/', () => {
    const treffer = appDateien(SRC)
      .filter((p) => /from\s+['"][^'"]*daten\/seed\//.test(readFileSync(p, 'utf8')))
      .map((p) => relative(SRC, p));
    expect(treffer).toEqual([]);
  });

  it('die Einstellungen zeigen keinen Migrationsblock mehr', () => {
    const quelle = readFileSync(join(SRC, 'bereiche', 'einstellungen', 'Einstellungen.svelte'), 'utf8');
    expect(quelle).not.toMatch(/Migration\.svelte/);
  });
});
