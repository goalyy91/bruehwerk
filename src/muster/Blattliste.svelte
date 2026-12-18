<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Blattliste · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4,
  // „Zeile … Gruppen mit kleinem Titel darüber“). Der Rahmen einer Gruppe:
  // Blattfläche, Kartenradius 18, weicher Schatten, Haarlinie zwischen den
  // Kindern.
  //
  // Bewusst nur der Rahmen, keine feste Zeilenform: die meisten Kinder sind
  // Zeile/Blattzeile, manche Bildschirme haben eigenes Zeileninnenleben
  // (Personen, Beobachtungen, Temperatur-Referenz) und bleiben dabei.
  //
  // Neu und optional: `titel` — der kleine Gruppentitel darüber (globales h2
  // aus tokens.css). Bisherige Aufrufe ohne titel bleiben unverändert.
  //
  // Trennlinie: zwischen zwei Zeilen mit Icon beginnt sie nach der
  // Icon-Kachel (Lastenheft), sonst über die volle Innenbreite. Die Regeln
  // greifen über :global, weil Svelte den Inhalt eines Snippets nicht scoped.
  import type { Snippet } from 'svelte';

  let { titel, children }: { titel?: string; children: Snippet } = $props();
</script>

{#if titel}
  <section class="gruppe">
    <h2>{titel}</h2>
    <div class="blattliste">{@render children()}</div>
  </section>
{:else}
  <div class="blattliste">{@render children()}</div>
{/if}

<style>
  .gruppe > h2 {
    margin: 0 0 var(--r2) var(--r4);
  }
  .blattliste {
    background: var(--blatt);
    border-radius: var(--r-karte);
    padding: 0 var(--r4);
    box-shadow: var(--schatten-karte);
    display: flex;
    flex-direction: column;
  }
  .blattliste > :global(* + *) {
    border-top: 1px solid var(--linie);
  }
  /* Zwei Icon-Zeilen untereinander: Linie erst nach der Kachel. */
  .blattliste > :global(.mit-icon + .mit-icon) {
    border-top: none;
  }
  .blattliste > :global(.mit-icon + .mit-icon)::before {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    left: calc(var(--r4) + var(--icon-kachel) + var(--r3));
    border-top: 1px solid var(--linie);
  }
</style>
