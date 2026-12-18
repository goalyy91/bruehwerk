<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Segment · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4).
  // Auswahl aus 2–4 kurzen Optionen als durchgehende Leiste, alle Felder
  // gleich breit. Bahn in --gedrueckt, gewählte Option auf --blatt mit
  // leichtem Schatten — die gewählte Option hebt sich ab wie ein Plättchen,
  // statt sich einzufärben. Mindestens 44 px hoch.
  //
  // Schnittstelle wie bisher (optionen, wert, onWahl). Neu, optional:
  // `name` als zugänglicher Name der Gruppe und `deaktiviert`. Rollen:
  // radiogroup/radio mit aria-checked — es ist immer genau eine gewählt.
  // Vibration über tippen(), nur wenn sich die Wahl wirklich ändert.
  import { tick } from 'svelte';
  import { tippen } from './haptik.svelte';

  let {
    optionen,
    wert,
    onWahl,
    name,
    deaktiviert = false,
  }: {
    optionen: readonly { wert: string; label: string }[];
    wert: string;
    onWahl: (wert: string) => void;
    name?: string;
    deaktiviert?: boolean;
  } = $props();

  function waehle(w: string) {
    if (w === wert) return;
    tippen();
    onWahl(w);
  }

  // Pfeiltasten wie bei jeder Radiogruppe; nur die gewählte Option liegt in
  // der Tab-Reihenfolge (roving tabindex).
  function taste(e: KeyboardEvent) {
    const richtung = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!richtung || deaktiviert) return;
    e.preventDefault();
    const i = optionen.findIndex((o) => o.wert === wert);
    const ziel = optionen[(i + richtung + optionen.length) % optionen.length];
    if (!ziel) return;
    waehle(ziel.wert);
    const gruppe = e.currentTarget as HTMLElement;
    void tick().then(() => gruppe.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }
</script>

<div class="segment" role="radiogroup" aria-label={name} tabindex="-1" onkeydown={taste}>
  {#each optionen as option (option.wert)}
    <button
      type="button"
      class="feld"
      class:gewaehlt={option.wert === wert}
      role="radio"
      aria-checked={option.wert === wert}
      tabindex={option.wert === wert ? 0 : -1}
      disabled={deaktiviert}
      onclick={() => waehle(option.wert)}
    >
      {option.label}
    </button>
  {/each}
</div>

<style>
  .segment {
    display: flex;
    gap: var(--segment-bahn-polster);
    padding: var(--segment-bahn-polster);
    border-radius: var(--r-feld);
    background: var(--gedrueckt);
  }
  .feld {
    flex: 1 1 0;
    min-width: 0;
    min-height: var(--segment-feld-hoehe);
    padding: var(--r1) var(--r2);
    border: none;
    border-radius: calc(var(--r-feld) - var(--segment-bahn-polster));
    background: transparent;
    color: var(--satz);
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
    line-height: 1.2;
    cursor: pointer;
    transition:
      background var(--t-auswahl) var(--e-rein),
      box-shadow var(--t-auswahl) var(--e-rein);
  }
  .feld.gewaehlt {
    background: var(--blatt);
    color: var(--tinte);
    box-shadow: var(--schatten-druck);
  }
  .feld:active:not(.gewaehlt):not(:disabled),
  :global([data-vorschau='gedrueckt']) .feld:not(.gewaehlt) {
    background: color-mix(in srgb, var(--gedrueckt) 70%, var(--schalter-aus));
  }
  .feld:disabled {
    cursor: default;
    color: var(--gedaempft);
  }
</style>
