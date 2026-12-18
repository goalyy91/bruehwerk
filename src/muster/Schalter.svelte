<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Schalter · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4).
  // 51 × 31, an = Akzent, Griff mit Schatten, bedient wird über die ganze
  // Zeile. Für Ja/Nein-Einstellungen außerhalb des Alltagspfads; im
  // Alltagspfad übernehmen VorbelegteFrage/LesartUmschalter diese Rolle mit
  // eigener Bedeutung.
  //
  // Schnittstelle wie bisher (label, an, onWahl). Neu: role="switch" mit
  // aria-checked statt aria-pressed (ein Schalter ist kein gedrückter
  // Knopf), Vibration über tippen(), optional `meta` (Satz darunter) und
  // `deaktiviert`. In einer Blattliste mit Icon nimmt man Zeile mit
  // `onSchalter` — gleiche Bahn, gleiches Verhalten.
  import Schalterbahn from './Schalterbahn.svelte';
  import { tippen } from './haptik.svelte';

  let {
    label,
    an,
    onWahl,
    meta,
    deaktiviert = false,
  }: {
    label: string;
    an: boolean;
    onWahl: (an: boolean) => void;
    meta?: string;
    deaktiviert?: boolean;
  } = $props();

  function umschalten() {
    tippen();
    onWahl(!an);
  }
</script>

<button
  type="button"
  class="schalter-zeile"
  role="switch"
  aria-checked={an}
  disabled={deaktiviert}
  onclick={umschalten}
>
  <span class="text">
    <span class="label">{label}</span>
    {#if meta}<span class="meta">{meta}</span>{/if}
  </span>
  <Schalterbahn {an} />
</button>

<style>
  .schalter-zeile {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    width: 100%;
    min-height: var(--tap);
    padding: var(--r1) 0;
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    text-align: left;
    color: var(--tinte);
    cursor: pointer;
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .label {
    font-size: var(--fs-text);
    color: var(--tinte);
  }
  .meta {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .schalter-zeile:disabled {
    cursor: default;
  }
  .schalter-zeile:disabled .label {
    color: var(--gedaempft);
  }
</style>
