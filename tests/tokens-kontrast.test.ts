import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Kontrast als Test (Lastenheft E1, Abschnitt 3; Audit F-19).
 * Text ≥ 4,5:1, Grenzen von Bedienelementen ≥ 3:1 — in beiden Themes,
 * gerechnet aus den Rohfarben in tokens.css. Wer eine Farbe ändert, sieht
 * hier sofort, ob sie noch trägt.
 */

const CSS = readFileSync(fileURLToPath(new URL('../src/muster/tokens.css', import.meta.url)), 'utf8');

function roh(prefix: 'h' | 'd', name: string): string {
  const m = CSS.match(new RegExp(`--${prefix}-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`--${prefix}-${name} fehlt in tokens.css`);
  return m[1]!;
}

function leuchtdichte(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function kontrast(a: string, b: string): number {
  const [x, y] = [leuchtdichte(a), leuchtdichte(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** [Vordergrund, Hintergrund, Mindestkontrast] */
const PAARE: [string, string, number][] = [
  ...['tinte', 'satz', 'gedaempft', 'akzent', 'gut', 'achtung', 'kritisch'].flatMap(
    (t): [string, string, number][] => [
      [t, 'grund', 4.5],
      [t, 'blatt', 4.5],
    ],
  ),
  ['gedaempft', 'gedrueckt', 4.5],
  ['tinte', 'gedrueckt', 4.5],
  ['tinte', 'akzent-flaeche', 4.5],
  ['akzent', 'akzent-flaeche', 4.5],
  ['auf-akzent', 'akzent', 4.5],
  // E5 (Lastenheft E5+E6, Abschnitt 2): Primärfläche als eigene Rolle —
  // im Dunkeln #9C5A33 mit #FFF3E8, im Hellen gleich dem Akzent.
  ['auf-primaer', 'primaer', 4.5],
  // Schalter an (= Primärfläche) grenzt sich gegen Blatt und Grund ab.
  ['primaer', 'blatt', 3],
  ['primaer', 'grund', 3],
  ['gut', 'gut-flaeche', 4.5],
  ['kritisch', 'kritisch-flaeche', 4.5],
  ['snackbar-text', 'snackbar', 4.5],
  ['snackbar-aktion', 'snackbar', 4.5],
  ['feldrand', 'blatt', 3],
  ['feldrand', 'grund', 3],
  ['akzent', 'blatt', 3],
];

describe.each(['h', 'd'] as const)('Kontrast im Theme %s', (prefix) => {
  it.each(PAARE)('%s auf %s ≥ %s:1', (vorne, hinten, minimum) => {
    expect(kontrast(roh(prefix, vorne), roh(prefix, hinten))).toBeGreaterThanOrEqual(minimum);
  });
});

describe('Zuordnung', () => {
  function namen(block: string): string[] {
    return [...block.matchAll(/^\s*(--[\w-]+):\s*var\(--[hd]-/gm)].map((m) => m[1]!).sort();
  }
  const hell = CSS.slice(CSS.indexOf(":root,\n[data-theme='hell'] {"), CSS.indexOf('@media (prefers-color-scheme: dark)'));
  const system = CSS.slice(CSS.indexOf('@media (prefers-color-scheme: dark)'), CSS.indexOf("[data-theme='dunkel'] {"));
  const dunkel = CSS.slice(CSS.indexOf("[data-theme='dunkel'] {"), CSS.indexOf('/* ---- Alte Farbnamen'));

  it('alle drei Blöcke ordnen dieselben Namen zu', () => {
    expect(namen(hell).length).toBeGreaterThan(20);
    expect(namen(system)).toEqual(namen(hell));
    expect(namen(dunkel)).toEqual(namen(hell));
  });
});
