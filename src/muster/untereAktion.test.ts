import { describe, it, expect } from 'vitest';
import { anhebungFuer } from './untereAktion';

describe('Snackbar über der unteren Aktionsfläche (E5, 4.5)', () => {
  it('bleibt, wo sie ist, wenn nichts darunter liegt', () => {
    expect(anhebungFuer([{ top: 100, bottom: 200 }], 760, 56)).toBe(0);
  });
  it('hebt sich über Knöpfe, die in ihren Bereich ragen', () => {
    // Urteilsknöpfe 700–752, Snackbar-Unterkante 760, Höhe 56.
    expect(anhebungFuer([{ top: 700, bottom: 752 }], 760, 56)).toBe(68);
  });
  it('nimmt bei mehreren Flächen die oberste, die überlappt', () => {
    expect(
      anhebungFuer(
        [
          { top: 720, bottom: 760 },
          { top: 690, bottom: 715 },
        ],
        760,
        56,
      ),
    ).toBe(78);
  });
});
