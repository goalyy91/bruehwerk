import type { Regel } from './regel';

/**
 * Basisregeln der Bildsprache — seit 07.09.2026 (Bildschirme) und seit E1
 * (18.12.2026) für den neuen Baukasten. Regeln der drei Baustein-Stränge
 * stehen in eingabe.ts, ebenen.ts und bedienung.ts.
 */

/** Was zentral existiert und deshalb nicht lokal nachgebaut werden darf. */
export const REGELN: readonly Regel[] = [
  {
    /**
     * Nicht am Klassennamen festmachen, sondern an der Signatur: eine
     * Blattflaeche mit Blatt-Radius *ist* eine Karte, egal wie sie heisst.
     *
     * Beim Aufraeumen von KaffeeBearbeiten (Runde 3) tauchte genau das auf —
     * `.blick-zeile` war dieselbe Karte wie `.panel`, nur anders benannt, und
     * rutschte deshalb durch. Die alte Regel hiess `/\.panel \{/` und haette
     * sie nie gefunden.
     */
    gilt: 'bereiche',
    name: 'eigene Karte (Blattfläche + Blatt-Radius) statt muster/Blattliste.svelte',
    pruefen: (s: string) =>
      (s.match(/\{[^{}]*\}/g) ?? []).some(
        (block) =>
          block.includes('background: var(--blatt);') &&
          block.includes('border-radius: var(--r-blatt);'),
      ),
  },
  {
    /**
     * Ein <button>, dem die Umrandung genommen wird, aber keine Flaeche
     * gegeben, bekommt die des Browsers — hellgrau (ButtonFace). Genau so
     * entstand 2026-09-08 das graue Kaestchen im Verkostungs-Block: beim
     * Umbau auf Blattliste fiel `background: var(--blatt)` weg, ohne dass
     * `transparent` nachrueckte. Im Code sieht das aus wie nichts.
     */
    gilt: 'bereiche',
    name: 'Knopf ohne Fläche — der Browser malt dann seine eigene (grau)',
    pruefen: (s: string) => {
      const knopfKlassen = new Set<string>();
      for (const m of s.matchAll(/<button[^>]*class="([^"]+)"/g)) {
        for (const k of m[1]!.split(/\s+/)) if (!k.startsWith('{')) knopfKlassen.add(k);
      }
      if (knopfKlassen.size === 0) return false;
      return (s.match(/\n  \.[^{]*\{[^{}]*\}/g) ?? []).some((block) => {
        const sel = block.match(/\n  ([^{]*)\{/)![1]!.trim();
        const klasse = sel.replace(/^\./, '').split(/[\s.:,]/)[0]!;
        return knopfKlassen.has(klasse) && /border:\s*none/.test(block) && !/background/.test(block);
      });
    },
  },
  {
    gilt: 'bereiche',
    name: 'eigener Gruppenkopf statt des globalen h2 aus tokens.css',
    pruefen: (s: string) => /^\s*\.gruppenkopf\s*\{/m.test(s),
  },
  {
    gilt: 'bereiche',
    name: 'eigene Feldkopie statt der globalen .eingabefeld-text',
    pruefen: (s: string) => /^\s*\.text-eingabe\s*\{/m.test(s),
  },
  {
    gilt: 'bereiche',
    name: 'Formularzeilen ohne Karte (Blattliste) drumherum',
    pruefen: (s: string) => /class="formularzeile/.test(s) && !/Blattliste/.test(s),
  },
  {
    /**
     * Serif ist die Anzeigenschrift (Namen, Titel, Zahlen). Was man bedient,
     * traegt Sans — siehe Commit "Zug A".
     *
     * Die Unterscheidung ist nicht immer mechanisch moeglich: eine antippbare
     * Kachel, die einen *Getraenkenamen* zeigt, ist Inhalt und darf Serif
     * behalten (Bar.svelte). Solche Faelle tragen den Vermerk
     * `Serif bewusst` in derselben Regel — das erzwingt eine Entscheidung,
     * statt sie stillschweigend durchzulassen.
     */
    gilt: 'bereiche',
    name: 'Serif auf einem Bedienelement statt --schrift-sans',
    pruefen: (s: string) =>
      (s.match(/\{[^{}]*\}/g) ?? []).some(
        (block) =>
          block.includes('font-family: var(--schrift);') &&
          !block.includes('Serif bewusst') &&
          /cursor: pointer|background: var\(--vertiefung\)/.test(block),
      ),
  },
  {
    /**
     * Knopfwoerter schreiben sich klein — ausser sie beginnen mit einem
     * Hauptwort (Wording-Runde 2026-09-08).
     *
     * Vorher stand dieselbe Handlung in zwei Schreibungen im Bild: "Als leer
     * markieren" neben "als fertig markieren", "Shot verwerfen" neben
     * "verwerfen"; "uebernehmen" gab es sogar in beiden Fassungen. Ein Knopf
     * soll wie eine Handlung klingen, nicht wie eine Ueberschrift.
     *
     * HAUPTWOERTER ist die Ausnahmeliste: sie nennt, womit ein Knopf gross
     * beginnen darf. Wer ein neues braucht, traegt es dort ein — und merkt
     * dabei, dass er eine Ausnahme macht.
     */
    gilt: 'bereiche',
    name: 'Knopfwort gross geschrieben, ohne mit einem Hauptwort zu beginnen',
    pruefen: (s: string) =>
      [...s.matchAll(/>([A-ZÄÖÜ][^<>{}]{0,40})<\/(?:Knopf|button)>/g)].some(
        (m) => !HAUPTWOERTER.some((w) => m[1]!.startsWith(w)),
      ),
  },
];

/** Womit ein Knopf gross beginnen darf — siehe die Regel darueber. */
const HAUPTWOERTER = [
  'Shot', 'Verkostung', 'Bericht', 'Bestellung', 'Datenblatt', 'Regel',
  'Zeile', 'Getränk', 'Extra', 'Bohne', 'Profil', 'Charge', 'Setup',
  'Mühle', 'Brühgerät', 'Person', 'Import', 'Ja', 'Nein',
] as const;

/**
 * E1 · Schriftgrößen in rem (Lastenheft E1, Abschnitt 3 und 6; Audit F-20).
 * Eine px-Schrift ignoriert die Systemschriftgröße des Telefons. Erlaubt
 * ist nur ein Token: var(--fs-…).
 */
export const E1_REGELN: readonly Regel[] = [
  {
    gilt: 'beide',
    name: 'Schriftgröße in px statt eines --fs-Tokens (rem)',
    pruefen: (s: string) => /font-size:\s*[\d.]+px/.test(s) || /style:font-size="[\d.]+px"/.test(s),
  },
  {
    gilt: 'bereiche',
    name: 'rohe Systemauswahl <select> statt muster/Auswahl',
    pruefen: (s: string) => /<select[\s>]/.test(s),
  },
];
