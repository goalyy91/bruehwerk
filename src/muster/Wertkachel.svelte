<script lang="ts">
  // Wertkachel — Label, Wert, Unterzeile (Lastenheft E1, Abschnitt 4;
  // plan-e1.md Strang A). Nachfolger der Parameterkachel: der Wert wird
  // nicht mehr in der Kachel getippt, sondern die Kachel öffnet ihn.
  //
  // In E1 liefert sie nur das Ereignis `onOeffnen`; dass daraus ein Stepper
  // im Sheet wird, verdrahtet Schritt 3 (Sheet kommt aus Strang B). Ohne
  // `onOeffnen` ist die Kachel reine Anzeige (kein Knopf, kein Druckbild).
  //
  // Fehlender Wert = „—“ in Gedämpft, nie eine leere Fläche.
  import { zahl } from '../domain/zahl';
  import Parametersymbol, { type ParameterSymbol } from './Parametersymbol.svelte';

  let {
    label,
    wert,
    einheit,
    stellen = 2,
    unterzeile,
    ton = 'neutral',
    symbol,
    onOeffnen,
    deaktiviert = false,
  }: {
    label: string;
    /** Zahl (über zahl() deutsch gesetzt) oder fertiger Text; leer → „—“. */
    wert: number | string | null | undefined;
    einheit?: string;
    stellen?: number;
    /** z. B. „Ziel 36 g“ oder „2 g mehr als Ziel“. */
    unterzeile?: string;
    /** Farbe der Unterzeile: gut („im Ziel“), achtung (außerhalb Spielraum). */
    ton?: 'neutral' | 'gut' | 'achtung';
    symbol?: ParameterSymbol;
    onOeffnen?: () => void;
    deaktiviert?: boolean;
  } = $props();

  const leer = $derived(wert === undefined || wert === null || wert === '');
  const text = $derived(leer ? '—' : typeof wert === 'number' ? zahl(wert, { stellen }) : String(wert));
</script>

{#snippet inhalt()}
  <span class="kopf">
    {#if symbol}<span class="symbol"><Parametersymbol {symbol} /></span>{/if}
    <span class="label">{label}</span>
  </span>
  <span class="wertzeile">
    <span class="wert zahl" class:leer>{text}</span>
    {#if einheit && !leer}<span class="einheit">{einheit}</span>{/if}
  </span>
  {#if unterzeile}<span class="unterzeile {ton}">{unterzeile}</span>{/if}
{/snippet}

{#if onOeffnen}
  <button type="button" class="kachel bedienbar druck" disabled={deaktiviert} onclick={onOeffnen}>
    {@render inhalt()}
  </button>
{:else}
  <div class="kachel">{@render inhalt()}</div>
{/if}

<style>
  .kachel {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--r1);
    min-height: var(--tap);
    padding: var(--r3) var(--r4);
    background: var(--blatt);
    border: 1px solid var(--linie);
    border-radius: var(--r-feld);
    color: var(--tinte);
    text-align: left;
    font: inherit;
    /* E5c: kein Text läuft je über die Kachel hinaus — lange Namen
       („Mandel · Haselnuss“, Bohnennamen) brechen um. */
    min-width: 0;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
  .bedienbar {
    width: 100%;
    cursor: pointer;
    box-shadow: 0 1px 2px var(--schatten-weich);
    min-height: var(--tap);
  }
  .bedienbar:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .bedienbar:not(:disabled) {
    background: var(--gedrueckt);
    transform: scale(var(--druck-skala));
  }
  .bedienbar:disabled {
    background: var(--gedrueckt);
    box-shadow: none;
    cursor: default;
  }
  .kopf {
    display: flex;
    align-items: center;
    gap: var(--r2);
  }
  .symbol {
    display: inline-flex;
    color: var(--akzent);
  }
  .label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .wertzeile {
    display: flex;
    flex-wrap: wrap;
    max-width: 100%;
    min-width: 0;
    align-items: baseline;
    gap: var(--r1);
  }
  /* Serif bewusst: große Zahl, Anzeige (Lastenheft 3). */
  .wert {
    min-width: 0;
    font-family: var(--schrift-serif);
    font-size: var(--fs-abschnitt);
    font-weight: var(--gw-titel);
  }
  .wert.leer {
    color: var(--gedaempft);
  }
  .einheit {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .unterzeile {
    font-family: var(--schrift-sans);
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
  .unterzeile.gut {
    color: var(--gut);
  }
  .unterzeile.achtung {
    color: var(--achtung);
  }
</style>
