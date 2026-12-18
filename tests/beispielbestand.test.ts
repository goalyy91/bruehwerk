import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { baueBeispielbestand } from '../werkzeuge/beispielbestand';
import { pruefeImport } from '../src/daten/export';

/**
 * Der Beispielbestand für Vorschau und Abnahme muss den Import-Check der
 * App bestehen — sonst lehnt die App ihn auf dem Telefon ab.
 * `BEISPIEL_SCHREIBEN=1` schreibt ihn nach docs/umbau/beispielbestand.json.
 */
const JETZT = new Date('2026-12-18T12:00:00+01:00').getTime();

describe('Beispielbestand', () => {
  it('besteht die Import-Prüfung der App', () => {
    const datei = baueBeispielbestand(JETZT);
    const ergebnis = pruefeImport(JSON.parse(JSON.stringify(datei)));
    expect(ergebnis.kaffees).toBe(4);
    expect(ergebnis.shots).toBeGreaterThan(40);
    if (process.env.BEISPIEL_SCHREIBEN) {
      writeFileSync(
        fileURLToPath(new URL('../docs/umbau/beispielbestand.json', import.meta.url)),
        JSON.stringify(datei, null, 1) + '\n',
      );
    }
  });
});
