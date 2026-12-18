import type { Regel } from './regel';

/**
 * Regeln von Strang C · Bedienung und Listen (Knopf, Kopfzeile, Zeile,
 * Schalter, Segment, Chips, Auswahlchips, Urteil, Leerzustand, Kaffeekarte,
 * Icon-Knöpfe). Diese Datei gehört dem Strang; die anderen Stränge schreiben
 * hier nicht. Grundlage: docs/umbau/lastenheft-e1.md, Abschnitt 6.
 *
 * Geltungsbereich der Maß- und Schriftregeln: Bausteine, die sich mit dem
 * Vermerk `@bedienbaustein` als neu gebaut ausweisen. Ein Dutzend ältere
 * Fachbausteine (DrillDown, Rangliste, VorbelegteFrage, …) verletzen sie
 * heute noch und gehören keinem Strang von Schritt 2; sie über die
 * ALTLASTEN-Liste zu führen, hieße tests/bildsprache.test.ts anfassen.
 * Schritt 3 von E1 nimmt den Vermerk heraus und lässt die Regeln für alle
 * Bausteine gelten, sobald diese nachgezogen sind. Ein Baustein, der den
 * Vermerk trägt, kann ihn nicht still wieder verlieren: die Liste unten in
 * BEDIENBAUSTEINE wird von tests/bildsprache-bedienung.test.ts geprüft.
 */

const VERMERK = '@bedienbaustein';

/** CSS-Blöcke eines Bausteins, flach (Svelte-<style> hat keine Verschachtelung). */
function bloecke(s: string): string[] {
  return s.match(/\{[^{}]*\}/g) ?? [];
}

const ANTIPPBAR = /cursor:\s*pointer/;

/**
 * Was als ausreichende Höhe gilt: ein Maß-Token ≥ 44 px aus tokens.css.
 * --pille-hoehe (36) fehlt hier mit Absicht — die Pill sitzt in einer
 * 44-px-Trefferfläche, die selbst antippbar ist.
 */
const MINDESTHOEHE =
  /(?:min-)?height:\s*var\(--(?:tap|zeile|primaer-hoehe|chip-hoehe|feld-hoehe|segment-feld-hoehe)\)/;

export const REGELN: readonly Regel[] = [
  {
    /**
     * Audit F-35: ausgewählte Diagnose-Chips sprangen an den Anfang ihrer
     * Gruppe. Feste Position gilt für jeden Chip-Baustein (Julian,
     * 18.12.2026, Entscheidung 4) — eine Sortierung darin ist der Rückfall.
     * Gilt ohne Vermerk für alle Bausteine.
     */
    gilt: 'muster',
    name: 'Chips werden sortiert — die Position eines Chips muss fest bleiben (F-35)',
    pruefen: (s) => /class="chip\b/.test(s) && /\.sort\(|\.toSorted\(/.test(s),
  },
  {
    /** Serif nur für Überschriften und große Zahlen, nie auf Bedienelementen (F-36). */
    gilt: 'muster',
    name: 'Serif auf einem Bedienelement (Baustein mit @bedienbaustein)',
    pruefen: (s) =>
      s.includes(VERMERK) &&
      bloecke(s).some((b) => ANTIPPBAR.test(b) && /font-family:\s*var\(--schrift(?:-serif)?\)/.test(b)),
  },
  {
    /**
     * Tap-Ziele ≥ 44 × 44 (Lastenheft E1, Abschnitt 3). Statisch prüfbar
     * ist: jeder antippbare Block nennt seine Höhe über ein Maß-Token.
     */
    gilt: 'muster',
    name: 'antippbares Element ohne Mindesthöhe aus --tap/--zeile/… (Baustein mit @bedienbaustein)',
    pruefen: (s) => s.includes(VERMERK) && bloecke(s).some((b) => ANTIPPBAR.test(b) && !MINDESTHOEHE.test(b)),
  },
  {
    /** „Deaktiviert bleibt lesbar“ (Lastenheft E1, Knopf): keine halbe Deckkraft. */
    gilt: 'muster',
    name: 'deaktivierter Zustand über opacity statt lesbarer Farben',
    // Nur halbe Deckkraft zählt; `opacity: 1` setzt die Browser-Dämpfung
    // gerade zurück (Feld.svelte) und ist das Gegenteil des Verstoßes.
    pruefen: (s) => /:disabled[^{]*\{[^}]*opacity:\s*(?!1(?:\.0+)?\s*[;}])[\d.]+/.test(s),
  },
  {
    /** Ein Schalter ist ein role="switch" mit aria-checked, kein gedrückter Knopf. */
    gilt: 'beide',
    name: 'Schalterbahn ohne role="switch" auf der bedienenden Zeile',
    pruefen: (s) => /<Schalterbahn\b/.test(s) && !/role="switch"/.test(s),
  },
];

/** Die Bausteine von Strang C, die den Vermerk tragen müssen. */
export const BEDIENBAUSTEINE = [
  'AktivKnopf',
  'Auswahlchips',
  'BearbeitenKnopf',
  'Blattliste',
  'Blattzeile',
  'ChatKnopf',
  'Chips',
  'Kaffeekarte',
  'Knopf',
  'Kopfzeile',
  'Leerzustand',
  'Schalter',
  'Schalterbahn',
  'Segment',
  'Urteil',
  'Zeile',
] as const;
