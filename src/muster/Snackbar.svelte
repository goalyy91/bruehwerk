<script lang="ts">
  // Snackbar — die eine Ausgabestelle für melden() (muster/snackbar.svelte.ts).
  // Unten über der Tab-Leiste, blendet in 220 ms ein, `role="status"`, damit
  // Screenreader die Meldung vorlesen, ohne den Fokus zu nehmen.
  //
  // Gehört genau einmal in die App: seit E3 im Rahmen.
  //
  // `vorschau` (nur Musterblatt): zeigt eine feste Meldung an Ort und Stelle,
  // ohne Zeitablauf und ohne die zentrale Meldung zu berühren — damit der
  // Zustand abnehmbar ist, ohne auf die 4 s zu warten.
  import { anhalten, fortsetzen, rueckgaengigAusloesen, zweiteAusloesen, snackbar } from './snackbar.svelte';

  import { anhebungFuer, sichtbareFlaechen } from './untereAktion';

  let { vorschau }: { vorschau?: { text: string; aktionText?: string; zweiteText?: string } } = $props();

  // E5, Lastenheft 4.5: nie über Urteilsknöpfen oder der unteren
  // Aktionsfläche eines Bildschirms (muster/untereAktion.ts).
  let ort = $state<HTMLElement | undefined>();
  let anheben = $state(0);
  $effect(() => {
    if (!snackbar.aktuell || !ort) {
      anheben = 0;
      return;
    }
    const element = ort;
    const messen = () => {
      const stil = getComputedStyle(element);
      const unterkante = window.innerHeight - parseFloat(stil.bottom || '0');
      const hoehe = element.firstElementChild?.getBoundingClientRect().height ?? 56;
      anheben = anhebungFuer(sichtbareFlaechen(window.innerHeight), unterkante, hoehe);
    };
    messen();
    window.addEventListener('scroll', messen, { capture: true, passive: true });
    window.addEventListener('resize', messen);
    return () => {
      window.removeEventListener('scroll', messen, { capture: true });
      window.removeEventListener('resize', messen);
    };
  });
</script>

{#if vorschau}
  <div class="snackbar still" class:zweizeilig={!!vorschau.zweiteText && !!vorschau.aktionText}>
    <span class="text">{vorschau.text}</span>
    {#if vorschau.zweiteText || vorschau.aktionText}
      <span class="aktionen">
        {#if vorschau.zweiteText}<button type="button" class="aktion">{vorschau.zweiteText}</button>{/if}
        {#if vorschau.aktionText}<button type="button" class="aktion">{vorschau.aktionText}</button>{/if}
      </span>
    {/if}
  </div>
{:else}

<div class="ort" role="status" aria-live="polite" bind:this={ort} style:transform={anheben ? `translateY(${-anheben}px)` : undefined}>
  {#if snackbar.aktuell}
    {#key snackbar.aktuell.nummer}
      <div
        class="snackbar"
        class:zweizeilig={!!snackbar.aktuell.zweite && !!snackbar.aktuell.rueckgaengig}
        role="presentation"
        onpointerenter={anhalten}
        onpointerleave={fortsetzen}
        onfocusin={anhalten}
        onfocusout={fortsetzen}
      >
        <span class="text">{snackbar.aktuell.text}</span>
        {#if snackbar.aktuell.zweite || snackbar.aktuell.rueckgaengig}
          <span class="aktionen">
            {#if snackbar.aktuell.zweite}
              <button type="button" class="aktion" onclick={zweiteAusloesen}>{snackbar.aktuell.zweite.text}</button>
            {/if}
            {#if snackbar.aktuell.rueckgaengig}
              <button type="button" class="aktion" onclick={rueckgaengigAusloesen}>
                {snackbar.aktuell.aktionText ?? 'Rückgängig'}
              </button>
            {/if}
          </span>
        {/if}
      </div>
    {/key}
  {/if}
</div>
{/if}

<style>
  .ort {
    position: fixed;
    left: var(--seitenrand);
    right: var(--seitenrand);
    bottom: var(--snackbar-abstand);
    z-index: var(--z-snackbar);
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .snackbar {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: var(--r3);
    width: 100%;
    max-width: var(--snackbar-breite);
    min-height: var(--zeile);
    padding: var(--r1) var(--r1) var(--r1) var(--r4);
    border-radius: var(--r-feld);
    background: var(--snackbar);
    color: var(--snackbar-text);
    box-shadow: 0 8px 24px -8px var(--schatten);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    animation: snackbar-ein var(--t-snackbar) var(--e-sheet);
  }
  .text {
    flex: 1;
    min-width: 0;
    padding: var(--r2) 0;
  }
  .aktionen {
    flex: none;
    display: flex;
  }
  /* E7: zwei Aktionen passen bei 360 px nicht neben den Text — dann steht
     er oben, und die Aktionen darunter, ohne dass ein Wort umbricht. */
  .zweizeilig {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
  }
  .zweizeilig .text {
    padding-bottom: 0;
  }
  .zweizeilig .aktionen {
    justify-content: space-between;
    margin-left: calc(var(--r3) * -1);
  }
  .aktion {
    flex: none;
    white-space: nowrap;
    min-width: var(--tap);
    min-height: var(--tap);
    padding: 0 var(--r3);
    border: none;
    border-radius: var(--r-feld);
    background: transparent;
    color: var(--snackbar-aktion);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    cursor: pointer;
  }
  .aktion:focus-visible {
    outline: var(--fokus-breite) solid var(--snackbar-aktion);
    outline-offset: 0;
  }
  .snackbar.still {
    animation: none;
    box-shadow: none;
  }
  @keyframes snackbar-ein {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
</style>
