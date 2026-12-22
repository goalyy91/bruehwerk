import { describe, it, expect } from 'vitest';
import { istNeuePackung, letzterWechsel, neuePackungSatz, sucheAufNeuerPackung, type PackungsShot } from './packung';
import { zahl } from './zahl';

/**
 * E7, Punkt 6 — echte Daten, Espresso Entcoffeiniert: Packung 1 passt
 * zuletzt bei 4,05, Packung 2 bei 4,20, auf Packung 3 lief der erste Shot
 * mit 4,20 in 31 s daneben.
 */
const tag = (monat: number, t: number) => new Date(2026, monat - 1, t, 8).getTime();
const P1 = { id: 'p1', roestdatum: tag(9, 1) };
const P2 = { id: 'p2', roestdatum: tag(10, 20) };
const P3 = { id: 'p3', roestdatum: tag(12, 10) };
const PACKUNGEN = [P1, P2, P3];

const shot = (chargeId: string, ts: number, mg: number, urteil = 'okay', extra: Partial<PackungsShot> = {}): PackungsShot => ({
  chargeId,
  ts,
  mg,
  urteil,
  muehleId: 'sculptor',
  ...extra,
});
const VORHER = [
  shot('p1', tag(9, 10), 3.9, 'daneben'),
  shot('p1', tag(9, 12), 4.05),
  shot('p2', tag(11, 1), 4.05, 'daneben'),
  shot('p2', tag(11, 3), 4.15),
  shot('p2', tag(12, 1), 4.2),
];
const REZEPT = { muehleId: 'sculptor' };
const mg = (w: number) => zahl(w, { stellen: 2, fest: true });

describe('Auslöser', () => {
  it('noch kein Shot auf der aktuellen Packung, anderes Röstdatum', () => {
    expect(istNeuePackung(VORHER, P3, PACKUNGEN)).toBe(true);
  });
  it('nach dem ersten Shot nicht mehr', () => {
    expect(istNeuePackung([...VORHER, shot('p3', tag(12, 21), 4.2, 'daneben')], P3, PACKUNGEN)).toBe(false);
  });
  it('gleiches Röstdatum (eingefrorener Teil derselben Röstung) bleibt still', () => {
    const teil = { id: 'p2-tk', roestdatum: P2.roestdatum + 5 * 60 * 60 * 1000 };
    expect(istNeuePackung(VORHER, teil, [...PACKUNGEN, teil])).toBe(false);
  });
  it('ein Rezept ohne Shots hat keine zuvor genutzte Packung', () => {
    expect(istNeuePackung([], P3, PACKUNGEN)).toBe(false);
  });
  it('ohne offene Packung nichts', () => {
    expect(istNeuePackung(VORHER, undefined, PACKUNGEN)).toBe(false);
  });
});

describe('Stufe 1 — der Satz', () => {
  it('Testfall: „Letztes Mal musstest du gröber: 4,05 → 4,20“', () => {
    expect(neuePackungSatz(letzterWechsel(VORHER, PACKUNGEN, REZEPT), mg)).toBe(
      'Neue Packung. Letztes Mal musstest du gröber: 4,05 → 4,20.',
    );
  });
  it('die Richtung kommt aus der Mühle', () => {
    expect(letzterWechsel(VORHER, PACKUNGEN, { ...REZEPT, richtung: 'hoeher-feiner' })?.richtung).toBe('feiner');
    const fallend = [shot('p1', 1, 4.2), shot('p2', 2, 4.05)];
    expect(letzterWechsel(fallend, PACKUNGEN, REZEPT)?.richtung).toBe('feiner');
  });
  it('kein Vergleich bei anderer Mühle oder Drehzahl', () => {
    expect(letzterWechsel(VORHER, PACKUNGEN, { muehleId: 'c5' })).toBeUndefined();
    const andereDrehzahl = VORHER.map((s) => ({ ...s, rpm: s.chargeId === 'p1' ? 800 : 1000 }));
    expect(letzterWechsel(andereDrehzahl, PACKUNGEN, { ...REZEPT, rpm: 1000 })).toBeUndefined();
  });
  it('kein Vergleich, wenn auf einer der beiden nichts gepasst hat oder nichts anders war', () => {
    expect(letzterWechsel([shot('p1', 1, 4.05, 'daneben'), shot('p2', 2, 4.2)], PACKUNGEN, REZEPT)).toBeUndefined();
    expect(letzterWechsel([shot('p1', 1, 4.2), shot('p2', 2, 4.2)], PACKUNGEN, REZEPT)).toBeUndefined();
    expect(letzterWechsel([shot('p1', 1, 4.2)], PACKUNGEN, REZEPT)).toBeUndefined();
  });
  it('ohne Vergleich nur der Hinweis auf die Zeit', () => {
    expect(neuePackungSatz(undefined, mg)).toBe('Neue Packung. Achte beim ersten Shot auf die Zeit.');
  });
  it('zwei Teile derselben Röstung zählen als eine Packung', () => {
    const teil = { id: 'p2-tk', roestdatum: P2.roestdatum };
    const shots = [...VORHER, shot('p2-tk', tag(12, 5), 4.25)];
    expect(letzterWechsel(shots, [...PACKUNGEN, teil], REZEPT)).toEqual({ von: 4.05, nach: 4.25, richtung: 'gröber' });
  });
});

describe('Stufe 2 — Vorschlag von selbst, bis es passt', () => {
  const erster = shot('p3', tag(12, 21), 4.2, 'daneben');
  it('Testfall: der erste Shot auf Packung 3 war daneben', () => {
    expect(sucheAufNeuerPackung([...VORHER, erster], erster, PACKUNGEN)).toBe(true);
  });
  it('auch der zweite, solange nichts gepasst hat', () => {
    const zweiter = shot('p3', tag(12, 22), 4.3, 'daneben');
    expect(sucheAufNeuerPackung([...VORHER, erster, zweiter], zweiter, PACKUNGEN)).toBe(true);
  });
  it('nach dem ersten „Passt“ auf der Packung nicht mehr', () => {
    const passt = shot('p3', tag(12, 22), 4.3);
    const spaeter = shot('p3', tag(12, 23), 4.3, 'daneben');
    expect(sucheAufNeuerPackung([...VORHER, erster, passt, spaeter], spaeter, PACKUNGEN)).toBe(false);
  });
  it('nicht auf einem Teil derselben Röstung und nicht ohne Vorgeschichte', () => {
    const teil = { id: 'p2-tk', roestdatum: P2.roestdatum };
    const s = shot('p2-tk', tag(12, 5), 4.2, 'daneben');
    expect(sucheAufNeuerPackung([...VORHER, s], s, [...PACKUNGEN, teil])).toBe(false);
    expect(sucheAufNeuerPackung([erster], erster, PACKUNGEN)).toBe(false);
  });
});
