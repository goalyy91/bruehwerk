<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Muster 1 · Urteil. Drei Stufen, Wort mittig, kein Rangzeichen.
  //
  // Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4): gleiche Form
  // wie Knopf und Chips (Blatt, Rand in --feldrand, Radius 14), drei gleich
  // breite Felder in einer Reihe, mindestens 52 px hoch — das Urteil ist der
  // zweite Tap des Alltagspfads und wird blind getroffen. Gewählt trägt die
  // Farbe seiner Bedeutung: daneben = Kritisch-Fläche, okay = Akzent-Fläche,
  // sehr gut = Gut-Fläche. Vibration über tippen().
  import { untrack } from 'svelte';
  import { tippen } from './haptik.svelte';

  // Rueckmeldung 2026-09-08: 'Referenz' ist raus — drei Stufen reichen.
  // Die vierte hing an keiner eigenen Funktion (nur 'daneben' loest die
  // Diagnose aus) und war damit eine Unterscheidung, die man beim Tippen
  // treffen musste, ohne dass sie etwas bewirkt haette. Im Datenmodell
  // bleibt 'referenz' erhalten (daten/schema/common.ts) — alte Shots
  // werden als 'sehr gut' angezeigt, nichts geht verloren.
  const STUFEN = ['daneben', 'okay', 'sehr gut'] as const;
  type Stufe = (typeof STUFEN)[number];

  let { start, onWahl }: { start?: Stufe; onWahl?: (stufe: Stufe) => void } = $props();

  // `start` ist nur der Anfangswert — danach führt die Komponente ihre
  // eigene Auswahl. untrack() macht dieses Nur-einmal-lesen ausdrücklich.
  let gewaehlt = $state<Stufe | undefined>(untrack(() => start));

  function waehle(stufe: Stufe) {
    tippen();
    gewaehlt = stufe;
    onWahl?.(stufe);
  }
</script>

<div class="urteil" role="group" aria-label="Wie war er?">
  {#each STUFEN as stufe (stufe)}
    <button
      type="button"
      class="kachel druck {stufe === 'sehr gut' ? 'sehr-gut' : stufe}"
      class:gewaehlt={gewaehlt === stufe}
      aria-pressed={gewaehlt === stufe}
      onclick={() => waehle(stufe)}
    >
      {stufe}
    </button>
  {/each}
</div>

<style>
  .urteil {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--r2);
  }
  .kachel {
    min-height: var(--zeile);
    padding: var(--r1) var(--r2);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    line-height: 1.2;
    cursor: pointer;
    transition:
      transform var(--t-druck) var(--e-rein),
      background var(--t-auswahl) var(--e-rein);
  }
  .kachel:active,
  :global([data-vorschau='gedrueckt']) .kachel {
    background: var(--gedrueckt);
  }
  .kachel.gewaehlt.daneben {
    background: var(--kritisch-flaeche);
    border-color: var(--kritisch);
    color: var(--kritisch);
  }
  .kachel.gewaehlt.okay {
    background: var(--akzent-flaeche);
    border-color: var(--akzent);
    color: var(--akzent);
  }
  .kachel.gewaehlt.sehr-gut {
    background: var(--gut-flaeche);
    border-color: var(--gut);
    color: var(--gut);
  }
</style>
