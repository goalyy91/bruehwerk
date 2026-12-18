<script lang="ts">
  // Einzelauswahl — wenige Optionen als Chips nebeneinander, ein Tipp wählt.
  // Optional Mehrfachauswahl über `gewaehlt` (Beschreiben eines Aromas).
  //
  // E1, Strang B (18.12.2026): neues Aussehen nach Lastenheft E1 (Chips:
  // gewählt = Akzent-Fläche/Akzent, 44 px, Sans), Vibration bei Wahl,
  // Schnittstelle unverändert.
  //
  // Bewusst **nicht** auf Auswahl (Sheet) umgestellt, obwohl der Plan das
  // vorsah: Einzelauswahl sitzt im Schnellweg der Bar und in der Bestellung.
  // Ein Sheet machte aus einem Tipp zwei (öffnen, wählen) und verlängerte
  // damit den Alltagspfad (CLAUDE.md, „Zwei-Tap-Alltagspfad“). Inhaltlich
  // ist Einzelauswahl dasselbe wie die neuen Auswahlchips (Strang C) und
  // geht im Anschluss (Schritt 3) in ihnen auf.
  //
  // Feste Position: die Reihenfolge kommt allein aus `optionen`; Wählen
  // ändert nur den Zustand (F-35, gilt für alle Chips).
  //
  // Herkunftszeichen (`symbol`, K54) wie in Auswahl.svelte.
  import { tippen } from './haptik.svelte';

  type Zeichen = 'punkt' | 'ring' | 'gestrichelt';
  type Option<T extends string> = { wert: T; label: string; symbol?: Zeichen };

  let {
    optionen,
    wert = '',
    gewaehlt,
    onWahl,
  }: {
    optionen: readonly Option<string>[];
    wert?: string;
    gewaehlt?: readonly string[];
    onWahl: (wert: string) => void;
  } = $props();

  const mehrfach = $derived(gewaehlt !== undefined);

  function istGewaehlt(w: string): boolean {
    return gewaehlt ? gewaehlt.includes(w) : w === wert;
  }

  function waehlen(w: string) {
    tippen();
    onWahl(w);
  }
</script>

<div class="einzelauswahl" role={mehrfach ? 'group' : 'radiogroup'}>
  {#each optionen as option (option.wert)}
    <button
      type="button"
      class="chip druck"
      class:gewaehlt={istGewaehlt(option.wert)}
      role={mehrfach ? undefined : 'radio'}
      aria-checked={mehrfach ? undefined : istGewaehlt(option.wert)}
      aria-pressed={mehrfach ? istGewaehlt(option.wert) : undefined}
      onclick={() => waehlen(option.wert)}
    >
      {#if option.symbol}
        <span class="zeichen" class:voll={option.symbol === 'punkt'} class:ring={option.symbol === 'ring'} class:gestrichelt={option.symbol === 'gestrichelt'}></span>
      {/if}
      {option.label}
    </button>
  {/each}
</div>

<style>
  .einzelauswahl {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r2);
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--r2);
    min-height: var(--tap);
    padding: 0 var(--r4);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-pille);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    cursor: pointer;
    transition:
      background var(--t-auswahl) var(--e-rein),
      border-color var(--t-auswahl) var(--e-rein),
      transform var(--t-druck) var(--e-rein);
  }
  .chip:active:not(.gewaehlt),
  :global([data-vorschau='gedrueckt']) .chip:not(.gewaehlt) {
    background: var(--gedrueckt);
  }
  /* Kein Fettdruck bei Wahl: er machte den Chip breiter und schöbe die
     Nachbarn — genau das Springen, das das Audit bemängelt. */
  .chip.gewaehlt {
    background: var(--akzent-flaeche);
    border-color: var(--akzent);
    color: var(--akzent);
  }
  .zeichen {
    display: inline-block;
    width: var(--zeichen);
    height: var(--zeichen);
    border-radius: 50%;
    flex: none;
  }
  .zeichen.voll {
    background: currentColor;
  }
  .zeichen.ring {
    border: 1px solid currentColor;
  }
  .zeichen.gestrichelt {
    border: 1px dashed currentColor;
  }
</style>
