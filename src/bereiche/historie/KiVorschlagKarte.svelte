<script lang="ts">
  // Nachzug E4b (Julian 19.12.): ein gespeicherter KI-Vorschlag im Shot-Blatt
  // der Historie — so, wie die KI ihn gemacht hat. Keine neu gerechnete
  // Regelwerk-Diagnose darüber: was am Shot steht, ist die Auskunft.
  //
  // Offen: „Nicht jetzt“ / „Übernehmen“ gleichwertig (K12). Abgelehnt:
  // Datum und „doch übernehmen“ (K68). Übernommen: nur der Zustand.

  import Knopf from '../../muster/Knopf.svelte';
  import { fuerMuehle } from '../../domain/rezept';
  import type { KiVorschlagAnzeige } from '../../domain/ki/dialin';

  let {
    anzeige,
    skalaTyp,
    onUebernehmen,
    onAblehnen,
  }: {
    anzeige: KiVorschlagAnzeige;
    skalaTyp?: 'numerisch' | 'klicks';
    onUebernehmen: () => void;
    onAblehnen: () => void;
  } = $props();

  const nurHandgriff = $derived(anzeige.aenderungen.length === 0);
</script>

<div class="karte" class:abgelehnt={anzeige.zustand === 'abgelehnt'}>
  <p class="meta"><span class="quelle">{anzeige.modell}</span>{#if anzeige.sicherheit}{' · '}{anzeige.sicherheit}{/if}</p>
  <p class="diagnose">{fuerMuehle(anzeige.diagnose, skalaTyp)}</p>

  {#each anzeige.aenderungen as a (a.parameter)}
    <div class="aenderung">
      <span class="name">{a.name}</span>
      <span class="werte">{a.alt} → {a.neu}</span>
    </div>
  {/each}

  {#if anzeige.handgriff}<p class="satz handgriff">{anzeige.handgriff}</p>{/if}
  {#if anzeige.begruendung}<p class="satz">{fuerMuehle(anzeige.begruendung, skalaTyp)}</p>{/if}

  {#if anzeige.zustand === 'offen'}
    <!-- K12: zwei gleichwertige Knöpfe, keiner hervorgehoben oder vorbelegt. -->
    <div class="knopfreihe">
      {#if nurHandgriff}
        <Knopf stufe="sekundaer" onKlick={onAblehnen}>Verstanden</Knopf>
      {:else}
        <Knopf stufe="sekundaer" onKlick={onAblehnen}>Nicht jetzt</Knopf>
        <Knopf stufe="sekundaer" onKlick={onUebernehmen}>Übernehmen</Knopf>
      {/if}
    </div>
  {:else if anzeige.zustand === 'uebernommen'}
    <p class="meta">übernommen{#if anzeige.datum}{' · '}{anzeige.datum}{/if}</p>
  {:else}
    <div class="abgelehnt-zeile">
      <p class="meta">{nurHandgriff ? 'gesehen' : 'abgelehnt'}{#if anzeige.datum}{' · '}{anzeige.datum}{/if}</p>
      {#if !nurHandgriff}
        <Knopf stufe="still" onKlick={onUebernehmen}>Doch übernehmen</Knopf>
      {/if}
    </div>
  {/if}
</div>

<style>
  .karte {
    background: var(--blatt);
    border-radius: var(--r-kachel);
    padding: var(--r4);
    margin-top: var(--r3);
  }
  .karte.abgelehnt {
    background: var(--vertiefung);
  }
  .meta {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r2);
  }
  .abgelehnt .meta {
    /* Wie Vorschlag.svelte: --gedaempft läge auf der Vertiefung zu blass. */
    color: var(--gedaempft-tief);
  }
  .quelle {
    font-weight: 600;
  }
  .diagnose {
    font-family: var(--schrift-serif);
    font-size: var(--fs-name);
    color: var(--tinte);
    margin: 0 0 var(--r3);
  }
  .aenderung {
    display: flex;
    flex-direction: column;
    gap: var(--r1);
    margin: 0 0 var(--r3);
  }
  .name {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  .abgelehnt .name {
    color: var(--gedaempft-tief);
  }
  .werte {
    font-size: var(--fs-titel);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
  }
  .satz {
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--satz);
    margin: 0 0 var(--r3);
  }
  .handgriff {
    color: var(--tinte);
  }
  .knopfreihe {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r3);
    margin-top: var(--r3);
  }
  .knopfreihe :global(:only-child) {
    grid-column: 1 / -1;
  }
  .abgelehnt-zeile {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
  }
  .abgelehnt-zeile .meta {
    margin: 0;
  }
</style>
