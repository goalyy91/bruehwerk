<script lang="ts">
  // Startbildschirm „Bar“ (E5, Lastenheft 4.1, Artboard `A-Bar-heute`):
  // die Bar wie bisher, im neuen Look. Getränkekacheln nach dem
  // Decay-Ranking (domain/ranking.ts::rangiereGetraenke), Antippen springt
  // über den Schnellweg direkt in die Erfassung — der Zwei-Tap-Pfad:
  // App auf → Kachel → „Passt“.
  //
  // „Getränk wählen“ öffnet seit E6 ein Blatt mit allen Getränken (für
  // mich, Schnellweg). Für andere gibt es daneben „Für mehrere“ — die
  // Bestellung ist ein Nebenweg (Lastenheft 5).
  import { bestand } from '../bestand.svelte';
  import { rangiereGetraenke } from '../../domain/ranking';
  import Sheet from '../../muster/Sheet.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import Schnellweg from './Schnellweg.svelte';

  let { onOeffnenShot }: { onOeffnenShot: (kaffeeId: string, profilId: string) => void } = $props();

  let schnellweg = $state<Schnellweg | undefined>();
  let blatt = $state<Sheet | undefined>();
  let alleOffen = $state(false);
  let vorgemerkt: string | undefined;

  const standardPerson = $derived(bestand.personen.find((p) => p.standard));
  const rangiert = $derived.by(() => {
    const aktive = bestand.getraenke.filter((g) => g.aktiv);
    if (!standardPerson || aktive.length === 0) return [];
    return rangiereGetraenke(bestand.gezaehltePositionen(), aktive, standardPerson.id, Date.now());
  });
  const kacheln = $derived(rangiert.slice(0, 4));

  function bohneName(getraenkId: string): string | undefined {
    const id = schnellweg?.bekannteBohne(getraenkId);
    return id ? bestand.kaffees.find((k) => k.id === id)?.name : undefined;
  }

  export function getraenkWaehlen(): void {
    alleOffen = true;
  }

  function ausBlatt(id: string) {
    vorgemerkt = id;
    blatt?.schliessen();
  }

  function blattZu() {
    const id = vorgemerkt;
    vorgemerkt = undefined;
    if (id) void schnellweg?.waehlen(id);
  }
</script>

{#if kacheln.length > 0}
  <h2>Deine Getränke</h2>
  <div class="kacheln">
    {#each kacheln as g (g.id)}
      <button type="button" class="kachel druck" onclick={() => void schnellweg?.waehlen(g.id)}>
        <span class="name">{g.name}</span>
        {#if bohneName(g.id)}<span class="bohne">{bohneName(g.id)}</span>{/if}
      </button>
    {/each}
  </div>
{/if}

<Schnellweg bind:this={schnellweg} {onOeffnenShot} />

<Sheet bind:this={blatt} bind:offen={alleOffen} titel="Getränk wählen" onGeschlossen={blattZu}>
  <div class="liste">
    {#each rangiert as g (g.id)}
      <Zeile titel={g.name} meta={bohneName(g.id)} onKlick={() => ausBlatt(g.id)} />
    {/each}
  </div>
</Sheet>

<style>
  .kacheln {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r-kachelabstand);
  }
  .kachel {
    min-height: 72px;
    padding: var(--r3) var(--r4);
    border: none;
    border-radius: var(--r-karte);
    background: var(--blatt);
    box-shadow: var(--schatten-karte);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-start;
    text-align: left;
    color: var(--tinte);
    cursor: pointer;
  }
  .kachel:active {
    background: var(--gedrueckt);
  }
  /* E1b: Objektname in einer Karte — Serif 18 px, 500. */
  .name {
    font-family: var(--schrift-serif);
    font-size: var(--fs-name);
    font-weight: var(--gw-name);
    line-height: 1.25;
  }
  .bohne {
    font-size: var(--fs-klein);
    color: var(--gedaempft);
    margin-top: 3px;
  }
  .liste {
    display: flex;
    flex-direction: column;
  }
  .liste > :global(* + *) {
    border-top: 1px solid var(--linie);
  }
</style>
