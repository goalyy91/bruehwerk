<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Kopfzeile · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4).
  //
  // Eine Form für jeden Bildschirm: oben die Bedienreihe (Zurück oder
  // Schließen links, 44 px; rechts die Aktionen), darunter der große
  // Serif-Titel, darunter optional ein Untertitel in Gedämpft. Fehlt beides
  // in der Bedienreihe, entfällt sie ganz, statt eine leere Zeile zu zeigen.
  //
  // Schnittstelle wie bisher (46 Aufrufer): titel, onZurueck, aktion
  // (Snippet), gross. `gross` hat keine Wirkung mehr — seit E1 ist jeder
  // Titel groß (Lastenheft: „großer Serif-Titel“); der Parameter bleibt,
  // damit kein Aufrufer bricht, und fällt in E5 weg.
  //
  // Neu und optional: `untertitel`, `schliessen` (× statt ‹ für Bildschirme,
  // die man verlässt statt zurückgeht) und `pille` — eine Aktion als Pill
  // rechts („+ Schritt“). Die Pill ist sichtbar 36 px hoch, die
  // Trefferfläche bleibt 44 px.
  import type { Snippet } from 'svelte';

  let {
    titel,
    untertitel,
    onZurueck,
    schliessen = false,
    aktion,
    pille,
    gross: _gross = false,
  }: {
    titel: string;
    untertitel?: string;
    onZurueck?: () => void;
    /** × „schließen“ statt ‹ „zurück“ */
    schliessen?: boolean;
    aktion?: Snippet;
    pille?: { label: string; onKlick: () => void };
    /** ohne Wirkung seit E1, siehe oben */
    gross?: boolean;
  } = $props();
</script>

<header class="kopfzeile">
  {#if onZurueck || aktion || pille}
    <div class="bedienreihe">
      {#if onZurueck}
        <button
          type="button"
          class="rueckweg druck"
          onclick={onZurueck}
          aria-label={schliessen ? 'schließen' : 'zurück'}
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            {#if schliessen}
              <path d="M5 5l10 10M15 5L5 15" stroke-linecap="round" />
            {:else}
              <path d="M12.5 4L6.5 10l6 6" stroke-linecap="round" stroke-linejoin="round" />
            {/if}
          </svg>
        </button>
      {/if}
      <span class="rechts">
        {#if aktion}{@render aktion()}{/if}
        {#if pille}
          <button type="button" class="pille druck" onclick={pille.onKlick}>
            <span class="pille-flaeche">{pille.label}</span>
          </button>
        {/if}
      </span>
    </div>
  {/if}
  <h1 class="titel">{titel}</h1>
  {#if untertitel}<p class="untertitel">{untertitel}</p>{/if}
</header>

<style>
  .kopfzeile {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
    margin-bottom: var(--r5);
  }
  .bedienreihe {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r2);
    min-height: var(--tap);
    margin-bottom: var(--r2);
  }
  .rechts {
    display: flex;
    align-items: center;
    gap: var(--r2);
    margin-left: auto;
  }
  .titel {
    margin: 0;
    font-family: var(--schrift-serif);
    font-size: var(--fs-titel-gross);
    font-weight: var(--gw-titel);
    line-height: 1.12;
    letter-spacing: -0.02em;
    color: var(--tinte);
    /* lange Kaffeenamen umbrechen statt aus dem Bild laufen, auch bei 200 % */
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .untertitel {
    margin: 0;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .rueckweg {
    flex-shrink: 0;
    width: var(--tap);
    height: var(--tap);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--blatt);
    box-shadow: var(--schatten-druck);
    color: var(--akzent);
    cursor: pointer;
  }
  .rueckweg svg {
    width: 20px;
    height: 20px;
  }
  .rueckweg:active,
  :global([data-vorschau='gedrueckt']) .rueckweg {
    background: var(--gedrueckt);
  }
  /* Trefferfläche 44, sichtbare Pill 36 — die Fläche liegt innen. */
  .pille {
    display: flex;
    align-items: center;
    min-height: var(--tap);
    min-width: var(--tap);
    padding: 0;
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    cursor: pointer;
  }
  .pille-flaeche {
    display: flex;
    align-items: center;
    min-height: var(--pille-hoehe);
    padding: 0 var(--r4);
    border-radius: var(--r-pille);
    background: var(--akzent-flaeche);
    color: var(--akzent);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
  }
  .pille:active .pille-flaeche,
  :global([data-vorschau='gedrueckt']) .pille-flaeche {
    background: color-mix(in srgb, var(--akzent-flaeche) 80%, var(--akzent));
  }
</style>
