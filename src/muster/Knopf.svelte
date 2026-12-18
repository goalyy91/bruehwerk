<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Knopf · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4).
  //
  // Vier Stufen, Namen wie bisher (24 Aufrufer, gleiche Schnittstelle):
  //   primaer   – Akzentfläche, 54 px. Nur einer je Bildschirm.
  //   sekundaer – Rand in --feldrand, Text im Akzent, auf Blatt.
  //   still     – reiner Text im Akzent („Text“-Knopf des Lastenhefts).
  //   kritisch  – Löschen: Text in --kritisch auf --kritisch-flaeche.
  //
  // Deaktiviert bleibt lesbar (Lastenheft: keine halbe Deckkraft). Besser ist
  // ohnehin, den Knopf aktiv zu lassen und zu sagen, was fehlt — dafür gibt
  // es `hinweis`: ein Satz unter dem Knopf, in Gedämpft, mit dem Knopf über
  // aria-describedby verbunden.
  //
  // Bedienung ist Sans (Serif nie auf Bedienelementen), Druck-Feedback über
  // die globale Klasse .druck (0,96, 120 ms, respektiert reduced motion).
  import type { Snippet } from 'svelte';

  let {
    stufe = 'sekundaer',
    onKlick,
    deaktiviert = false,
    typ = 'button',
    breit = false,
    hinweis,
    children,
  }: {
    stufe?: 'primaer' | 'sekundaer' | 'still' | 'kritisch';
    onKlick?: () => void;
    deaktiviert?: boolean;
    typ?: 'button' | 'submit';
    /** volle Breite, z. B. die eine Primäraktion am Fuß eines Bildschirms */
    breit?: boolean;
    /** was fehlt — steht unter dem Knopf, statt ihn stumm auszugrauen */
    hinweis?: string;
    children: Snippet;
  } = $props();

  const hinweisId = $props.id();
</script>

{#if hinweis}
  <span class="mit-hinweis" class:breit>
    <button
      type={typ}
      class="knopf druck {stufe}"
      class:breit
      onclick={onKlick}
      disabled={deaktiviert}
      aria-describedby={hinweisId}
    >
      {@render children()}
    </button>
    <span class="hinweis" id={hinweisId}>{hinweis}</span>
  </span>
{:else}
  <button type={typ} class="knopf druck {stufe}" class:breit onclick={onKlick} disabled={deaktiviert}>
    {@render children()}
  </button>
{/if}

<style>
  .knopf {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--r2);
    min-height: var(--tap);
    min-width: var(--tap);
    padding: 0 var(--r4);
    border: 1px solid transparent;
    border-radius: var(--r-feld);
    background: transparent;
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    line-height: 1.2;
    text-align: center;
    cursor: pointer;
    transition:
      transform var(--t-druck) var(--e-rein),
      background var(--t-auswahl) var(--e-rein),
      border-color var(--t-auswahl) var(--e-rein);
  }
  .knopf.breit,
  .mit-hinweis.breit {
    width: 100%;
  }
  .mit-hinweis {
    display: inline-flex;
    flex-direction: column;
    gap: var(--r1);
  }
  .hinweis {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }

  .primaer {
    min-height: var(--primaer-hoehe);
    padding: 0 var(--r5);
    background: var(--akzent);
    color: var(--auf-akzent);
  }
  .sekundaer {
    background: var(--blatt);
    border-color: var(--feldrand);
    color: var(--akzent);
  }
  .still {
    background: transparent;
    color: var(--akzent);
    padding: 0 var(--r3);
  }
  .kritisch {
    background: var(--kritisch-flaeche);
    color: var(--kritisch);
  }

  /* Gedrückt: eine Spur dunkler/heller, dazu die Skalierung aus .druck.
     Das Musterblatt zeigt den Zustand über data-vorschau. */
  .primaer:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .primaer {
    background: color-mix(in srgb, var(--akzent) 86%, var(--tinte));
  }
  .sekundaer:active:not(:disabled),
  .still:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .sekundaer,
  :global([data-vorschau='gedrueckt']) .still {
    background: var(--gedrueckt);
  }
  .kritisch:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .kritisch {
    background: color-mix(in srgb, var(--kritisch-flaeche) 80%, var(--kritisch));
  }
  :global([data-vorschau='gedrueckt']) .knopf {
    transform: scale(var(--druck-skala));
  }

  /* Deaktiviert: lesbar (Gedämpft auf Gedrückt ≥ 4,5:1), nur ohne Akzent. */
  .knopf:disabled {
    cursor: default;
    background: var(--gedrueckt);
    border-color: transparent;
    color: var(--gedaempft);
  }
  .still:disabled {
    background: transparent;
  }
</style>
