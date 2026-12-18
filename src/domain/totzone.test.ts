import { describe, it, expect } from 'vitest';
import { findeTotzonen, inTotzone } from './totzone';

/**
 * Die Erzaehlung aus konzept.md:522-524: MG 3,75-3,90 dreimal getestet,
 * alle daneben -> toter Bereich. Ein vierter Shot dort soll nicht mehr
 * vorgeschlagen werden (inTotzone).
 */
describe('findeTotzonen — die Espresso-Entcoffeiniert-Erzaehlung aus dem Konzept', () => {
  it('drei daneben-Shots im selben Band ergeben eine Totzone', () => {
    const totzonen = findeTotzonen(
      [
        { mg: 3.75, daneben: true },
        { mg: 3.8, daneben: true },
        { mg: 3.9, daneben: true },
      ],
      0.1,
    );
    expect(totzonen).toHaveLength(1);
    expect(totzonen[0]).toMatchObject({ von: 3.75, bis: 3.9, anzahl: 3 });
  });

  it('zwei daneben-Shots reichen nicht — ein einzelner Shot ist kein toter Bereich', () => {
    expect(findeTotzonen([{ mg: 3.75, daneben: true }, { mg: 3.8, daneben: true }], 0.1)).toEqual([]);
  });

  it('okay/sehr-gut-Shots zaehlen nicht mit', () => {
    const totzonen = findeTotzonen(
      [
        { mg: 3.75, daneben: true },
        { mg: 3.8, daneben: true },
        { mg: 3.9, daneben: false },
      ],
      0.1,
    );
    expect(totzonen).toEqual([]);
  });

  it('weit auseinanderliegende daneben-Shots bilden getrennte Baender', () => {
    const totzonen = findeTotzonen(
      [
        { mg: 3.6, daneben: true },
        { mg: 3.65, daneben: true },
        { mg: 3.7, daneben: true },
        { mg: 3.95, daneben: true },
        { mg: 4.0, daneben: true },
        { mg: 4.05, daneben: true },
      ],
      0.1,
    );
    expect(totzonen).toHaveLength(2);
  });

  it('ein vierter Shot mitten in der Totzone gilt als "nicht mehr vorschlagen"', () => {
    const totzonen = findeTotzonen(
      [{ mg: 3.75, daneben: true }, { mg: 3.8, daneben: true }, { mg: 3.9, daneben: true }],
      0.1,
    );
    expect(inTotzone(3.82, totzonen)).toBe(true);
    expect(inTotzone(3.6, totzonen)).toBe(false);
  });
});

describe('findeTotzonen — der eigene Sweet Spot ist keine Totzone (Audit F-07a)', () => {
  const p = (mg: number, daneben: boolean) => ({ mg, daneben });

  it('drei daneben zwischen vierzig guten Shots im selben Band: keine Totzone', () => {
    const gute = Array.from({ length: 40 }, (_, i) => p(2.5 + (i % 3) * 0.05, false));
    expect(findeTotzonen([...gute, p(2.5, true), p(2.55, true), p(2.6, true)], 0.15)).toEqual([]);
  });

  it('der Satz nennt das Verhältnis, nicht „alle“', () => {
    const [zone] = findeTotzonen([p(3.75, true), p(3.8, true), p(3.9, true)], 0.1);
    expect(zone!.satz).toBe('3,75–3,9: 3 von 3 daneben');
  });

  it('ab 80 % daneben zählt das Band — die guten Shots darin stehen im Satz', () => {
    const zonen = findeTotzonen([p(3.75, true), p(3.8, true), p(3.85, false), p(3.85, true), p(3.9, true)], 0.1);
    expect(zonen).toHaveLength(1);
    expect(zonen[0]).toMatchObject({ anzahl: 4, gesamt: 5 });
    expect(zonen[0]!.satz).toBe('3,75–3,9: 4 von 5 daneben');
  });

  it('unter 80 % daneben ist es keine Totzone (3 von 4 = 75 %)', () => {
    expect(findeTotzonen([p(3.75, true), p(3.8, true), p(3.8, false), p(3.9, true)], 0.1)).toEqual([]);
  });

  it('weniger als drei Shots im Band reichen nie, auch bei 100 %', () => {
    expect(findeTotzonen([p(3.75, true), p(3.8, true)], 0.1)).toEqual([]);
  });
});
