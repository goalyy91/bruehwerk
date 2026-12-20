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
    /**
     * E5 (Lastenheft E5+E6, Abschnitt 2): weniger Kupfer. Eine Zeile, die
     * nur woandershin fuehrt (Chevron), schreibt ihr Label in Tinte; Kupfer
     * bleibt echten Aktionen wie „+ Packung“ — die tragen keinen Chevron.
     */
    gilt: 'bereiche',
    name: 'Navigationszeile (mit Chevron) im Akzent statt in Tinte',
    pruefen: (s: string) =>
      [...s.matchAll(/<(?:Blattzeile|Zeile)\b(?:=>|[^>])*>/g)].some((m) => /\sakzent[\s/>=]/.test(m[0]) && !/chevron=\{false\}/.test(m[0])),
  },
  {
    gilt: 'bereiche',
    name: 'eigener Gruppenkopf statt des globalen h2 aus tokens.css',
    pruefen: (s: string) => /^\s*\.gruppenkopf\s*\{/m.test(s),
  },
  {
    gilt: 'bereiche',
    name: 'eigene Feldkopie statt muster/Feld.svelte',
    pruefen: (s: string) => /^\s*\.text-eingabe\s*\{/m.test(s),
  },
  {
    gilt: 'bereiche',
    name: 'Formularzeilen ohne Karte (Blattliste) drumherum',
    pruefen: (s: string) => /class="formularzeile/.test(s) && !/Blattliste/.test(s),
  },
  {
    /**
     * Knopfwoerter beginnen gross (Lastenheft E5+E6, Abschnitt 2, Julian
     * 19.12.2026): „Speichern“, „Abbrechen“, „Durchgang starten“. Die
     * Wording-Regel vom 08.09.2026 („Handlungen klein“) und ihre
     * Ausnahmeliste aus E4 sind damit entfallen — jetzt gilt eine Schreibung
     * fuer alle Knoepfe, ohne Liste. Geprueft wird der sichtbare Text
     * zwischen <Knopf>/<button> und dem Ende-Tag, auch ueber Zeilen.
     */
    gilt: 'beide',
    name: 'Knopfwort klein geschrieben (Knöpfe beginnen gross)',
    pruefen: (s: string) => /<(?:Knopf|button)\b(?:=>|[^>])*>\s*[a-zäöü][^<>{}]{0,40}<\/(?:Knopf|button)>/.test(s),
  },
];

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
