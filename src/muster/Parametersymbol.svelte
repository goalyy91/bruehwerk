<script module lang="ts">
  export type ParameterSymbol =
    | 'input'
    | 'mahlgrad'
    | 'drehzahl'
    | 'kessel'
    | 'bruehgruppe'
    | 'output'
    | 'preinfusion'
    | 'zeit';
</script>

<script lang="ts">
  // Die acht Parameter-Zeichen — vorher in Parameterkachel.svelte, seit E1
  // hier, weil Wertkachel.svelte dieselben braucht (eine Pfadliste, nicht
  // zwei). Begründung der festen Menge statt eines Icon-Slots: die Parameter
  // sind ein geschlossenes, aus dem Konzept bekanntes Set.
  let { symbol }: { symbol: ParameterSymbol } = $props();
</script>

<svg class="symbol" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
  {#if symbol === 'input'}
    <path d="M4 15.5h12" /><path d="M6.5 15.5V9h7v6.5" /><path d="M10 9V5" /><circle cx="10" cy="4" r="1.4" />
  {:else if symbol === 'mahlgrad'}
    <circle cx="10" cy="10" r="6" /><circle cx="10" cy="10" r="1.6" /><path d="M10 4v1.6M10 14.4V16M4 10h1.6M14.4 10H16" />
  {:else if symbol === 'drehzahl'}
    <circle cx="10" cy="10" r="6.2" /><path d="M10 10l3.4-2.4" />
  {:else if symbol === 'kessel'}
    <path d="M10 3.5v8.2" /><circle cx="10" cy="14" r="2.6" />
  {:else if symbol === 'bruehgruppe'}
    <path d="M5 9a5 5 0 0 1 10 0" /><path d="M5 9v4M15 9v4" /><path d="M8 16h4" />
  {:else if symbol === 'output'}
    <path d="M5 8h8v5a2.5 2.5 0 0 1-2.5 2.5h-3A2.5 2.5 0 0 1 5 13z" /><path d="M13 9.3h1.6a1.6 1.6 0 0 1 0 3.2H13" /><path d="M4.5 17h9" />
  {:else if symbol === 'preinfusion'}
    <path d="M10 3.5c2.6 3.4 4.2 5.6 4.2 7.6a4.2 4.2 0 0 1-8.4 0c0-2 1.6-4.2 4.2-7.6z" />
  {:else if symbol === 'zeit'}
    <circle cx="10" cy="10" r="6.2" /><path d="M10 6v4l2.6 1.7" />
  {/if}
</svg>

<style>
  .symbol {
    width: 16px;
    height: 16px;
    flex: none;
  }
</style>
