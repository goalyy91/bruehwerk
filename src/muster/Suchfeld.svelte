<script lang="ts">
  // Suchfeld — Lupe, Eingabe, „leeren“. Reiner Eingabe-Baustein ohne
  // eigene Suchlogik; der Suchtext bleibt State beim Aufrufer (wert/onWert).
  //
  // E1 (Lastenheft Abschnitt 4, plan-e1.md Strang A): neues Aussehen bei
  // gleicher Schnittstelle — dieselbe Grenze, Höhe und derselbe Fokus wie
  // Feld.svelte (52 px, Feldrand, 2 px Akzent), damit Suche und Eingabe
  // eine Familie sind. Neu: ein Knopf „Suche leeren“ (44 px), sobald etwas
  // drinsteht; die eingebaute Löschmarke des Browsers ist ausgeblendet,
  // sonst stünden zwei da. Zugänglicher Name kommt aus `label`, weil ein
  // Platzhalter beim Tippen verschwindet.
  //
  // Lastenheft „Leerzustand“: keine Suche bei 0 Einträgen — das entscheidet
  // der Aufrufer, indem er das Suchfeld dann nicht zeigt.

  let {
    wert,
    onWert,
    platzhalter = 'Suchen …',
    label = 'Suchen',
  }: {
    wert: string;
    onWert: (wert: string) => void;
    platzhalter?: string;
    label?: string;
  } = $props();

  let eingabe: HTMLInputElement | undefined = $state();
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div class="suchfeld" role="search" onclick={() => eingabe?.focus()}>
  <svg class="lupe" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <circle cx="9" cy="9" r="5.2" />
    <path d="M12.9 12.9L16.5 16.5" />
  </svg>
  <input
    bind:this={eingabe}
    class="eingabe"
    type="search"
    enterkeyhint="search"
    autocomplete="off"
    aria-label={label}
    placeholder={platzhalter}
    value={wert}
    oninput={(e) => onWert(e.currentTarget.value)}
  />
  {#if wert}
    <button
      type="button"
      class="leeren druck"
      aria-label="Suche leeren"
      onclick={(e) => {
        e.stopPropagation();
        onWert('');
        eingabe?.focus();
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" /></svg>
    </button>
  {/if}
</div>

<style>
  .suchfeld {
    display: flex;
    align-items: center;
    gap: var(--r2);
    min-height: var(--feld-hoehe);
    padding: 0 var(--r1) 0 var(--r4);
    background: var(--blatt);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    cursor: text;
  }
  .suchfeld:focus-within,
  :global([data-vorschau='fokus']) .suchfeld {
    border-color: var(--akzent);
    box-shadow: 0 0 0 1px var(--akzent);
  }
  .lupe {
    flex: none;
    width: 18px;
    height: 18px;
    color: var(--gedaempft);
  }
  .eingabe {
    flex: 1;
    min-width: 0;
    height: calc(var(--feld-hoehe) - 2px);
    padding: 0;
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    color: var(--tinte);
    appearance: none;
  }
  .eingabe:focus,
  .eingabe:focus-visible {
    outline: none;
  }
  .eingabe::-webkit-search-cancel-button,
  .eingabe::-webkit-search-decoration {
    appearance: none;
    display: none;
  }
  .eingabe::placeholder {
    color: var(--gedaempft);
    opacity: 1;
  }
  .leeren {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--tap);
    height: var(--tap);
    padding: 0;
    border: none;
    border-radius: var(--r-feld);
    background: transparent;
    color: var(--gedaempft);
    cursor: pointer;
  }
  .leeren svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
</style>
