import type { Regel } from './regel';

/**
 * Regeln von Strang B · Ebenen (Sheet, Auswahl, Snackbar, Sortierliste).
 * Diese Datei gehört dem Strang; die anderen Stränge schreiben hier nicht.
 *
 * Gemeinsamer Gedanke: alles, was über der Seite liegt, gibt es genau
 * einmal — Sheet für Bearbeiten und Auswählen, Snackbar für Rückmeldung.
 * Eine zweite Ebene im Bildschirm verliert Zurück-Taste, Fokusführung und
 * Safe Area, die das Sheet mitbringt.
 */
export const REGELN: readonly Regel[] = [
  {
    /**
     * Eine Fläche, die das ganze Bildfenster überdeckt und sich darüber
     * schichtet, ist eine eigene Ebene. Erkannt an der Signatur (fixed +
     * inset 0 + z-index oder eigene Fläche), nicht am Klassennamen — der
     * Rahmen selbst ist fixed + inset 0, aber ohne beides.
     */
    gilt: 'bereiche',
    name: 'eigene Ebene über der Seite (fixed, inset 0) statt muster/Sheet.svelte',
    pruefen: (s: string) =>
      (s.match(/\{[^{}]*\}/g) ?? []).some(
        (block) =>
          /position:\s*fixed/.test(block) &&
          /inset:\s*0/.test(block) &&
          (/z-index/.test(block) || /background:/.test(block)),
      ),
  },
  {
    /** Ein natives <dialog> bringt eine zweite Fokus- und Zurück-Logik mit. */
    gilt: 'bereiche',
    name: 'eigenes <dialog> statt muster/Sheet.svelte',
    pruefen: (s: string) => /<dialog[\s>]/.test(s),
  },
  {
    /**
     * OS-Dialoge fallen aus der App und blockieren alles (Kontextmenue und
     * Sheet fragen im eigenen Fluss nach). Erkannt nur als Aufruf mit
     * Text — Kommentare wie „kein confirm()“ bleiben erlaubt.
     */
    gilt: 'beide',
    name: 'natives alert()/confirm()/prompt() statt Sheet oder Snackbar',
    pruefen: (s: string) => /(?:^|[^\w.])(?:window\.)?(?:alert|confirm|prompt)\(\s*['"`]/m.test(s),
  },
  {
    /** Rückmeldung gibt es einmal: melden() aus muster/snackbar.svelte.ts. */
    gilt: 'bereiche',
    name: 'eigene Snackbar/Toast statt melden() aus muster/snackbar.svelte.ts',
    pruefen: (s: string) => /^\s*\.(?:toast|snackbar)(?![-\w])[^{]*\{/m.test(s),
  },
  {
    /**
     * Vibration läuft über tippen() — sonst greift der Schalter
     * „Vibration beim Tippen“ an dieser Stelle nicht.
     */
    gilt: 'beide',
    name: 'navigator.vibrate direkt statt tippen() aus muster/haptik.svelte.ts',
    pruefen: (s: string) => /navigator\??\.vibrate/.test(s),
  },
];
