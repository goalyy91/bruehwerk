<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Schalterbahn — nur das Bild des Schalters (Bahn und Griff), 51 × 31,
  // an = Akzent, Griff mit Schatten (Lastenheft E1, Abschnitt 4). Bedienung,
  // Rolle und Name trägt immer die Zeile drumherum: Schalter.svelte oder
  // Zeile.svelte mit `onSchalter`. Deshalb aria-hidden — ein zweites
  // bedienbares Element in derselben Zeile wäre ein doppelter Tab-Halt.
  let { an }: { an: boolean } = $props();
</script>

<span class="bahn" class:an aria-hidden="true"><span class="griff"></span></span>

<style>
  .bahn {
    flex-shrink: 0;
    position: relative;
    display: inline-block;
    width: var(--schalter-breite);
    height: var(--schalter-hoehe);
    border-radius: var(--r-pille);
    background: var(--schalter-aus);
    transition: background var(--t-auswahl) var(--e-rein);
  }
  .bahn.an {
    background: var(--akzent);
  }
  .griff {
    position: absolute;
    top: var(--schalter-polster);
    left: var(--schalter-polster);
    width: var(--schalter-knopf);
    height: var(--schalter-knopf);
    border-radius: 50%;
    background: var(--schalter-griff);
    box-shadow: var(--schatten-griff);
    transition: transform var(--t-auswahl) var(--e-rein);
  }
  .bahn.an .griff {
    transform: translateX(var(--schalter-weg));
  }
</style>
