<script lang="ts">
  import { untereAktion } from './untereAktion';
  // Muster 1 · Urteil. Zwei Stufen (E4), Wort mittig, kein Rangzeichen.
  //
  // Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4): gleiche Form
  // wie Knopf und Chips (Blatt, Rand in --feldrand, Radius 14), drei gleich
  // breite Felder in einer Reihe, mindestens 52 px hoch — das Urteil ist der
  // zweite Tap des Alltagspfads und wird blind getroffen. Gewählt trägt die
  // Farbe seiner Bedeutung: Daneben = Kritisch-Fläche, Passt = Gut-Fläche.
  // Vibration über tippen().
  import { untrack } from 'svelte';
  import { tippen } from './haptik.svelte';

  // E4 (Lastenheft 5): zwei Urteile, „Daneben“ und „Passt“, links negativ
  // wie bisher. Gespeichert wird 'okay' — die Oberfläche spricht neu, der
  // Bezeichner bleibt (Prinzip A1 aus E2). „Besser als passt“ ist kein
  // dritter Knopf mehr, sondern ein freiwilliger Stern am Shot
  // (Snackbar nach dem Loggen, Historie). Alte 'sehr gut'/'referenz' stellt
  // daten/migration/v3.ts auf 'okay' mit Stern um.
  const STUFEN = ['daneben', 'okay'] as const;
  type Stufe = (typeof STUFEN)[number];
  const WORT: Record<Stufe, string> = { daneben: 'Daneben', okay: 'Passt' };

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

<div class="urteil" role="group" aria-label="Wie war er?" use:untereAktion>
  {#each STUFEN as stufe (stufe)}
    <button
      type="button"
      class="kachel druck {stufe}"
      class:gewaehlt={gewaehlt === stufe}
      aria-pressed={gewaehlt === stufe}
      onclick={() => waehle(stufe)}
    >
      {WORT[stufe]}
    </button>
  {/each}
</div>

<style>
  .urteil {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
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
    background: var(--gut-flaeche);
    border-color: var(--gut);
    color: var(--gut);
  }
</style>
