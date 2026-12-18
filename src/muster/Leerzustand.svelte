<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Leerzustand · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4).
  // Ein kurzer Satz, was hierher gehört, und die eine Handlung, die es
  // ändert: „Noch kein Kaffee · Kaffee anlegen“. Keine Suche und kein Filter
  // bei null Einträgen — der Aufrufer zeigt sie dann gar nicht erst.
  //
  // Neu in E1, deshalb nur auf dem Musterblatt (Entscheidung 2); die
  // Bildschirme bekommen ihn in E5.
  import Knopf from './Knopf.svelte';

  let {
    text,
    erklaerung,
    aktion,
  }: {
    /** der eine Satz: „Noch kein Kaffee“ */
    text: string;
    /** optional ein zweiter, leiser Satz */
    erklaerung?: string;
    aktion?: { label: string; onKlick: () => void };
  } = $props();
</script>

<div class="leer">
  <p class="text">{text}</p>
  {#if erklaerung}<p class="erklaerung">{erklaerung}</p>{/if}
  {#if aktion}
    <Knopf stufe="sekundaer" onKlick={aktion.onKlick}>{aktion.label}</Knopf>
  {/if}
</div>

<style>
  .leer {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--r2);
    padding: var(--r6) var(--r4);
    border-radius: var(--r-karte);
    background: var(--blatt);
    box-shadow: var(--schatten-karte);
    text-align: center;
  }
  .text {
    margin: 0;
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    color: var(--tinte);
  }
  .erklaerung {
    margin: 0 0 var(--r2);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
</style>
