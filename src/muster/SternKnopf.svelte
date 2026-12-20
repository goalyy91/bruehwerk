<script lang="ts">
  // SternKnopf · „Bester bisher“ (E5, Lastenheft E5+E6, Abschnitt 3,
  // Artboard `A-E5-Stern` Variante a): runder Knopf oben rechts in der
  // Kopfzeile, 44 px, Stern-Umriss; gesetzt kupfern gefüllt.
  //
  // Bei „Daneben“ gibt es keinen Stern. Der Knopf bleibt trotzdem antippbar
  // und erklärt sich per Snackbar (`onGesperrt`) — die Bildsprache verbietet
  // „deaktiviert über halbe Deckkraft“, und ein toter Knopf ohne Antwort
  // sagt nicht, warum. Gesperrt heißt hier: gedämpftes Zeichen, ohne
  // Fläche, aria-disabled.
  import { tippen } from './haptik.svelte';

  let {
    an,
    gesperrt = false,
    onWahl,
    onGesperrt,
  }: {
    an: boolean;
    /** Urteil ist nicht „Passt“ */
    gesperrt?: boolean;
    onWahl: (an: boolean) => void;
    onGesperrt?: () => void;
  } = $props();

  function klick() {
    if (gesperrt) {
      onGesperrt?.();
      return;
    }
    tippen();
    onWahl(!an);
  }
</script>

<button
  type="button"
  class="knopf druck"
  class:an={an && !gesperrt}
  class:gesperrt
  aria-label="Bester bisher"
  aria-pressed={an && !gesperrt}
  aria-disabled={gesperrt}
  onclick={klick}
>
  <svg class="symbol" viewBox="0 0 24 24" fill={an && !gesperrt ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
  </svg>
</button>

<style>
  /* Gleicher Rahmen wie BearbeitenKnopf.svelte: 44 × 44, Blattfläche. */
  .knopf {
    flex-shrink: 0;
    width: var(--tap);
    height: var(--tap);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    background: var(--blatt);
    border: 1px solid var(--linie);
    border-radius: 50%;
    color: var(--gedaempft);
    cursor: pointer;
    transition: background var(--t-auswahl) var(--e-rein);
  }
  .knopf.an {
    background: var(--akzent-flaeche);
    border-color: var(--akzent);
    color: var(--akzent);
  }
  .knopf.gesperrt {
    background: transparent;
    border-style: dashed;
  }
  .knopf:active,
  :global([data-vorschau='gedrueckt']) .knopf {
    background: var(--gedrueckt);
  }
  .symbol {
    width: 22px;
    height: 22px;
  }
</style>
