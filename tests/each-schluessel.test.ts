import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Text als `{#each … (schluessel)}` — Audit 18.12.2026, F-02 + F-47.
 *
 * Svelte wirft `each_key_duplicate`, sobald zwei Einträge denselben
 * Schlüssel haben, und der ganze Block verschwindet — in Produktion stumm.
 * Zum dritten Mal (Backlog 17.09.: Verlaufskurve, Backup; 18.12.: die
 * Bar-Meldungen mit zwei Profilen „Espresso“). Jedes Mal war der Schlüssel
 * ein Text, den Menschen vergeben und der deshalb doppelt vorkommen darf.
 *
 * Erlaubt sind ohne Begründung nur:
 *   - eine ID (`x.id`, `x.kaffeeId`, eine Variable `id` / `…Id`),
 *   - der Index des Blocks (`as x, i (i)`).
 *
 * Alles andere steht in GEPRUEFT, mit dem Grund, warum es eindeutig *ist*
 * (fester Wertebereich, Map-Schlüssel …). Sperrklinke wie in
 * bildsprache.test.ts: ein neuer Textschlüssel ohne Eintrag schlägt an, und
 * ein Eintrag, den es im Code nicht mehr gibt, ebenfalls.
 */

const WURZEL = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(WURZEL, 'src');

/** `datei::schluessel` → warum der Schlüssel eindeutig ist. */
const GEPRUEFT: Record<string, string> = {
  'bereiche/einstellungen/UebungsAuswertung.svelte::b.key':
    'fester Wertebereich: die vier Tageszeiten aus TAGESZEITEN, je einmal (E5c).',
  'bereiche/einstellungen/Beobachtungen.svelte::b.begriff':
    'offeneBeobachtungen() baut die Liste aus einer Map je Begriff — eindeutig per Konstruktion',
  'bereiche/einstellungen/UebungsAuswertung.svelte::abschnitt.schluessel': 'feste Konstante ABSCHNITTE',
  'bereiche/einstellungen/Uebungsmodus.svelte::nummer':
    'Fläschchennummern eines Durchgangs bzw. eines Kontrastpaars — verschiedene Aromen, verschiedene Nummern',
  'bereiche/kaffees/ZielwertKacheln.svelte::k.feld': 'Kachelliste aus festen ZielWerte-Feldern, jedes Feld höchstens einmal',
  'bereiche/einstellungen/UebungsAuswertung.svelte::p.a!.id + p.b!.id':
    'zwei IDs eines Verwechslungspaars; verwechseltePaare() liefert jedes Paar einmal',
  'muster/Urteil.svelte::stufe': 'feste Konstante STUFEN',
  'bereiche/kaffees/GussplanEditor.svelte::n.typ': 'feste Konstante NEU, jeder Typ einmal',
  'bereiche/bar/BestellungPlan.svelte::k.schluessel': 'Karten werden je kaffeeId|profilId gebildet, jeder Schlüssel einmal',
  'bereiche/bar/StartNaechster.svelte::w.label': 'feste Werte-Felder (Input, Mahlgrad, Output), jedes höchstens einmal',
  'bereiche/einstellungen/Ki.svelte::f': 'feste Konstante KI_FUNKTIONEN',
  'bereiche/einstellungen/Ki.svelte::m': 'feste Konstante MODELL_IDS',
  'bereiche/shot/DialinBlatt.svelte::a.parameter':
    'pruefeDialinAntwort verwirft doppelte Parameter, ein Vorschlag aendert jeden Parameter hoechstens einmal',
  'muster/Herkunft.svelte::e.art': 'feste Konstante LEGENDE, je Herkunftsart eine Zeile',
  'bereiche/historie/KiVorschlagKarte.svelte::a.parameter':
    'gespeichert nur nach pruefeDialinAntwort, die doppelte Parameter verwirft',
  'muster/Auswahl.svelte::option.wert': 'Wert einer Auswahl — zwei gleiche Werte wären keine Auswahl',
  'muster/Sortierliste.svelte::schluessel(eintrag)': 'Schlüsselfunktion des Aufrufers, liefert die Id des Eintrags',
  'muster/Einzelauswahl.svelte::option.wert': 'Wert einer Auswahl — zwei gleiche Werte wären keine Auswahl',
  'muster/Segment.svelte::option.wert': 'Wert einer Auswahl — zwei gleiche Werte wären keine Auswahl',
  'muster/Chips.svelte::gruppe.titel': 'Gruppentitel kommen aus dem Code der Aufrufer, nie aus Nutzerdaten',
  'muster/Kontextmenue.svelte::eintrag.text': 'Menüeinträge stehen fest im Code der Aufrufer',
  'muster/IstGegenZiel.svelte::zeile.label': 'feste Zeilen (Output, Preinfusion, Zeit …) aus dem Code der Aufrufer',
  'muster/Werteliste.svelte::zeile.label': 'feste Zeilen aus dem Code der Aufrufer',
};

function svelteDateien(ordner: string): string[] {
  return readdirSync(ordner).flatMap((name) => {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) return svelteDateien(pfad);
    return pfad.endsWith('.svelte') ? [pfad] : [];
  });
}

interface EachBlock {
  readonly datei: string;
  readonly zeile: number;
  readonly schluessel: string;
  readonly index?: string;
}

/** Findet jedes `{#each …}` mit Schlüssel; zählt Klammern, damit Pfeilfunktionen im Ausdruck nicht stören. */
export function eachBloecke(datei: string, quelle: string): EachBlock[] {
  const bloecke: EachBlock[] = [];
  let ab = 0;
  for (;;) {
    const start = quelle.indexOf('{#each', ab);
    if (start < 0) break;
    let tiefe = 0;
    let ende = start;
    for (; ende < quelle.length; ende++) {
      if (quelle[ende] === '{') tiefe++;
      else if (quelle[ende] === '}' && --tiefe === 0) break;
    }
    const kopf = quelle.slice(start + '{#each'.length, ende).trim();
    ab = ende + 1;
    if (!kopf.endsWith(')')) continue; // ohne Schlüssel
    let t = 0;
    let auf = kopf.length - 1;
    for (; auf >= 0; auf--) {
      if (kopf[auf] === ')') t++;
      else if (kopf[auf] === '(' && --t === 0) break;
    }
    const vorher = kopf.slice(0, auf).trimEnd();
    // Ohne " as " davor ist die Klammer Teil des Ausdrucks, kein Schlüssel.
    const asStelle = vorher.lastIndexOf(' as ');
    if (asStelle < 0) continue;
    const index = vorher.slice(asStelle + 4).split(',')[1]?.trim();
    bloecke.push({
      datei,
      zeile: quelle.slice(0, start).split('\n').length,
      schluessel: kopf.slice(auf + 1, -1).trim(),
      index,
    });
  }
  return bloecke;
}

function istUnbedenklich(b: EachBlock): boolean {
  if (b.index !== undefined && b.schluessel === b.index) return true;
  return /^([\w$]+!?\.)*([\w$]*Id|id)$/.test(b.schluessel);
}

const alle = svelteDateien(SRC).flatMap((pfad) =>
  eachBloecke(relative(SRC, pfad).split('\\').join('/'), readFileSync(pfad, 'utf8')),
);

describe('each-Schlüssel (F-02, F-47)', () => {
  it('der Sucher findet Schlüssel auch hinter Pfeilfunktionen und mit Index', () => {
    const q = `{#each [a, b].filter((n) => n).sort((x, y) => x - y) as nummer (nummer)}\n{#each xs as x, i (i)}\n{#each ys as y}\n{#each zs as z (z.art + z.name)}`;
    expect(eachBloecke('t', q).map((b) => [b.schluessel, b.index])).toEqual([
      ['nummer', undefined],
      ['i', 'i'],
      ['z.art + z.name', undefined],
    ]);
  });

  it('erkennt den Absturz-Schlüssel der Bar-Meldungen als Textschlüssel', () => {
    const [b] = eachBloecke('t', '{#each meldungen.sichtbar as eintrag (eintrag.art + eintrag.name)}');
    expect(istUnbedenklich(b!)).toBe(false);
    const [c] = eachBloecke('t', '{#each meldungen.sichtbar as eintrag (eintrag.id)}');
    expect(istUnbedenklich(c!)).toBe(true);
  });

  it('kein Textschlüssel ohne geprüften Grund', () => {
    const verstoesse = alle
      .filter((b) => !istUnbedenklich(b) && !GEPRUEFT[`${b.datei}::${b.schluessel}`])
      .map((b) => `${b.datei}:${b.zeile}  (${b.schluessel})`);
    expect(verstoesse).toEqual([]);
  });

  it('Sperrklinke: jeder Eintrag in GEPRUEFT existiert noch im Code', () => {
    const vorhanden = new Set(alle.map((b) => `${b.datei}::${b.schluessel}`));
    expect(Object.keys(GEPRUEFT).filter((k) => !vorhanden.has(k))).toEqual([]);
  });
});
