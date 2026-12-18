import type { Regel } from './regel';

/**
 * Regeln von Strang C · Bedienung und Listen (Knopf, Kopfzeile, Zeile,
 * Schalter, Segment, Chips, Auswahlchips, Urteil, Leerzustand, Kaffeekarte,
 * Icon-Knöpfe). Diese Datei gehört dem Strang; die anderen Stränge schreiben
 * hier nicht. Grundlage: docs/umbau/lastenheft-e1.md, Abschnitt 6.
 *
 * Geltungsbereich: alle Bausteine in src/muster. Bis Schritt 2 galten die
 * Maß- und Schriftregeln nur für Bausteine mit dem Vermerk
 * `@bedienbaustein`; Schritt 3 hat die älteren Fachbausteine (DrillDown,
 * Rangliste, VorbelegteFrage, …) nachgezogen und den Vermerk als Bedingung
 * entfernt.
 */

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
  /(?:min-)?height:\s*(?:var\(--(?:tap|zeile|primaer-hoehe|chip-hoehe|feld-hoehe|segment-feld-hoehe|treffer|blattzeile|stepper-knopf|stepper-knopf-gross|r-knopf-rund|urteilskachel-hoehe)\)|(?:4[4-9]|[5-9]\d|\d{3,})px)/;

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
    name: 'Serif auf einem Bedienelement',
    pruefen: (s) =>
      bloecke(s).some((b) => ANTIPPBAR.test(b) && /font-family:\s*var\(--schrift(?:-serif)?\)/.test(b)),
  },
  {
    /**
     * Tap-Ziele ≥ 44 × 44 (Lastenheft E1, Abschnitt 3). Statisch prüfbar
     * ist: jeder antippbare Block nennt seine Höhe über ein Maß-Token.
     */
    gilt: 'muster',
    name: 'antippbares Element ohne Mindesthöhe aus --tap/--zeile/…',
    pruefen: (s) => bloecke(s).some((b) => ANTIPPBAR.test(b) && !MINDESTHOEHE.test(b)),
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

