<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Auswahlchips · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4).
  // Einzel- oder Mehrfachauswahl aus kurzen Optionen, die umbrechen.
  //
  // FESTE POSITION (Julian, 18.12.2026, Entscheidung 4): Auswählen ändert
  // nur den Zustand, nie die Reihenfolge und nie die Breite — Schriftgewicht
  // und Polster bleiben in jedem Zustand gleich, nur Fläche, Rand und Farbe
  // wechseln. Die Reihenfolge ist die der Optionen; dieser Baustein sortiert
  // nicht (tests/bildsprache/bedienung.ts).
  //
  // Gewählt = Akzent-Fläche/Akzent, mit `stark` Akzent/Auf Akzent.
  // Einzelauswahl: ein zweiter Tipp auf die gewählte Option nimmt sie
  // zurück, außer bei `pflicht`. Zugänglich als Gruppe von Umschaltknöpfen
  // (aria-pressed). Vibration über tippen().
  //
  // Neu in E1, deshalb nur auf dem Musterblatt (Entscheidung 2).
  import { tippen } from './haptik.svelte';

  let {
    optionen,
    gewaehlt,
    onWahl,
    mehrfach = false,
    pflicht = false,
    stark = false,
    name,
    deaktiviert = false,
  }: {
    optionen: readonly { wert: string; label: string }[];
    gewaehlt: readonly string[];
    onWahl: (gewaehlt: string[]) => void;
    mehrfach?: boolean;
    /** Einzelauswahl: die gewählte Option lässt sich nicht abwählen */
    pflicht?: boolean;
    stark?: boolean;
    name?: string;
    deaktiviert?: boolean;
  } = $props();

  function waehle(wert: string) {
    const ist = gewaehlt.includes(wert);
    if (!mehrfach && ist && pflicht) return;
    tippen();
    if (mehrfach) {
      // Ergebnis in Reihenfolge der Optionen, nicht der Klicks.
      onWahl(optionen.map((o) => o.wert).filter((w) => (w === wert ? !ist : gewaehlt.includes(w))));
    } else {
      onWahl(ist ? [] : [wert]);
    }
  }
</script>

<div class="auswahlchips" role="group" aria-label={name}>
  {#each optionen as option, i (i)}
    <button
      type="button"
      class="chip druck"
      class:gewaehlt={gewaehlt.includes(option.wert)}
      class:stark
      aria-pressed={gewaehlt.includes(option.wert)}
      disabled={deaktiviert}
      onclick={() => waehle(option.wert)}
    >
      {option.label}
    </button>
  {/each}
</div>

<style>
  .auswahlchips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--chip-abstand);
  }
  .chip {
    min-height: var(--chip-hoehe);
    padding: 0 var(--r4);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-pille);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-text);
    line-height: 1.2;
    cursor: pointer;
    transition:
      transform var(--t-druck) var(--e-rein),
      background var(--t-auswahl) var(--e-rein),
      color var(--t-auswahl) var(--e-rein);
  }
  .chip:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .chip {
    background: var(--gedrueckt);
  }
  .chip.gewaehlt {
    background: var(--akzent-flaeche);
    border-color: var(--akzent);
    color: var(--akzent);
  }
  .chip.gewaehlt.stark {
    background: var(--akzent);
    color: var(--auf-akzent);
  }
  .chip:disabled {
    cursor: default;
    border-color: var(--linie);
    background: var(--gedrueckt);
    color: var(--gedaempft);
  }
</style>
