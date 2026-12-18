import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Regel } from './bildsprache/regel';
import { INHALT_IN_SERIF, traegtSerif } from './bildsprache/schrift';

/**
 * Die Bildsprache als Test, nicht als Absichtserklaerung.
 *
 * Julian, 2026-09-07: *"lass uns so vorgehen, dass wir ganz sicher keinen
 * Screen vergessen und auch jeden Screen mit der gleichen Intensitaet
 * bearbeiten."* Seine drei Funde davor — `.text-eingabe`, `.panel`, der alte
 * Look beim Bestand-Korrigieren — waren allesamt **lokale Kopien** von etwas,
 * das zentral laengst existiert. Kopien driften, und zwar unbemerkt, bis
 * jemand sie am Geraet sieht.
 *
 * Dieselbe Antwort wie bei der Architekturregel (tests/schichten.test.ts):
 * die Regel bricht den Build, statt in einem Dokument zu stehen.
 *
 * **Sperrklinke.** ALTLASTEN nennt die Dateien, die noch duerfen (heute:
 * keine). Der Test schlaegt an, wenn
 *
 *   - eine Datei **ausserhalb** der Liste etwas kopiert  -> nichts Neues
 *     kann hinzukommen;
 *   - eine Datei **auf** der Liste sauber ist            -> die Liste kann
 *     nicht verrotten, jede aufgeraeumte Datei muss ausgetragen werden.
 *
 * Damit kann die Zahl nur fallen. Sie ist die ehrliche Antwort auf "wie
 * viele Bildschirme fehlen noch".
 */

const WURZEL = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(WURZEL, 'src');
const BEREICHE = join(SRC, 'bereiche');
const MUSTER = join(SRC, 'muster');

/**
 * Alle Regeln aus tests/bildsprache/*.ts. Jede Datei exportiert Listen vom
 * Typ Regel; so koennen drei Straenge parallel Regeln ergaenzen, ohne sich
 * in einer Datei zu begegnen (E1, 18.12.2026).
 */
const MODULE = import.meta.glob<Record<string, unknown>>('./bildsprache/*.ts', { eager: true });
const REGELN: Regel[] = Object.values(MODULE).flatMap((m) =>
  Object.values(m).filter((w): w is Regel[] => Array.isArray(w) && w.every((r) => r && typeof r.pruefen === 'function')).flat(),
);

/**
 * Stand 2026-09-08 nach Runde 4. Diese Dateien duerfen noch, alle anderen
 * nicht. **Wer eine davon aufraeumt, traegt sie hier aus** — sonst schlaegt
 * der Test an.
 */
const ALTLASTEN: readonly string[] = [
  // Leer, seit dem 08.09.2026. Fuenf Runden, 19 Bildschirme, keiner vergessen.
  //
  // Die Liste bleibt bestehen: sie ist der vorgesehene Weg fuer einen
  // begruendeten Einzelfall, nicht ein Rest zum Wegraeumen. Wer hier etwas
  // eintraegt, schreibt den Grund dazu — sonst waere sie wieder das, wogegen
  // sie gebaut wurde.
];

function alleBildschirme(verzeichnis: string): string[] {
  const gefunden: string[] = [];
  for (const eintrag of readdirSync(verzeichnis)) {
    const pfad = join(verzeichnis, eintrag);
    if (statSync(pfad).isDirectory()) gefunden.push(...alleBildschirme(pfad));
    else if (eintrag.endsWith('.svelte')) gefunden.push(pfad);
  }
  return gefunden;
}

/** Pfad relativ zu src, mit Schrägstrichen — plattformunabhängig. */
function kurzname(pfad: string): string {
  return relative(SRC, pfad).split('\\').join('/');
}

function verstoesse(pfad: string): string[] {
  const inhalt = readFileSync(pfad, 'utf8');
  const ort = pfad.startsWith(MUSTER) ? 'muster' : 'bereiche';
  return REGELN.filter((r) => r.gilt === 'beide' || r.gilt === ort)
    .filter((r) => r.pruefen(inhalt, kurzname(pfad)))
    .map((r) => r.name);
}

describe('Bildsprache — kein Bildschirm baut nach, was es zentral gibt', () => {
  const bildschirme = [...alleBildschirme(BEREICHE), ...alleBildschirme(MUSTER)];

  it('findet ueberhaupt Bildschirme und Regeln (sonst prueft der Test nichts)', () => {
    expect(bildschirme.length).toBeGreaterThan(20);
    expect(REGELN.length).toBeGreaterThanOrEqual(9);
  });

  it('kein Bildschirm ausserhalb der Altlasten-Liste kopiert etwas', () => {
    const neu = bildschirme
      .map((p) => ({ datei: kurzname(p), funde: verstoesse(p) }))
      .filter((e) => e.funde.length > 0 && !ALTLASTEN.includes(e.datei));

    expect(
      neu,
      `Neue lokale Kopie(n). Statt nachzubauen die zentrale Fassung nutzen:\n` +
        neu.map((e) => `  ${e.datei}\n    - ${e.funde.join('\n    - ')}`).join('\n'),
    ).toEqual([]);
  });

  it('die Altlasten-Liste enthaelt nichts, was laengst sauber ist', () => {
    const bekannt = new Map(bildschirme.map((p) => [kurzname(p), verstoesse(p)]));
    const erledigt = ALTLASTEN.filter((d) => (bekannt.get(d) ?? []).length === 0);

    expect(
      erledigt,
      `Aufgeraeumt, aber noch als Altlast gefuehrt — bitte aus ALTLASTEN austragen:\n` +
        erledigt.map((d) => `  ${d}`).join('\n'),
    ).toEqual([]);
  });

  it('nennt jede Altlast auch wirklich (kein Eintrag zeigt ins Leere)', () => {
    const vorhanden = new Set(bildschirme.map(kurzname));
    const geister = ALTLASTEN.filter((d) => !vorhanden.has(d));
    expect(geister, `Eintraege ohne Datei: ${geister.join(', ')}`).toEqual([]);
  });
});

describe('Bildsprache — Inhalt behält Serif (Nachzug E1b)', () => {
  it.each(INHALT_IN_SERIF)('$was ($datei $selektor) trägt Serif', ({ datei, selektor }) => {
    expect(traegtSerif(readFileSync(join(SRC, datei), 'utf8'), selektor)).toBe(true);
  });
});
