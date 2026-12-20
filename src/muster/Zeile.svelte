<script lang="ts">
  // Zeile · Baukasten E1 (docs/umbau/lastenheft-e1.md, Abschnitt 4).
  // Nachfolger von Blattzeile: die eine Zeile für Listen und Einstellungen.
  //
  //   [Icon-Kachel 30]  Titel            Wert  ›
  //                     Unterzeile
  //
  // Icon-Kachel auf Akzent-Fläche, Wert rechts in Gedämpft, Pfeil, wenn die
  // Zeile irgendwohin führt. Mindestens 52 px hoch, gedrückt färbt sich die
  // ganze Zeile in --gedrueckt (keine Skalierung — eine volle Breite zu
  // verkleinern sieht aus wie ein Ruckeln). Varianten, frei kombinierbar:
  //   - Schalter:   `an` + `onSchalter` — die ganze Zeile ist der Schalter
  //                 (role="switch"), kein Pfeil.
  //   - Zähler:     `zaehler` als Badge vor dem Pfeil.
  //   - Statuspunkt:`status` (gut · achtung · kritisch) mit Text für
  //                 Screenreader; die Farbe allein sagt es nie.
  //
  // In einer Blattliste beginnt die Trennlinie nach dem Icon (Regel in
  // Blattliste.svelte über die Klasse .mit-icon), und die gedrückte Fläche
  // reicht bis an den Kartenrand.
  //
  // Ohne onKlick und ohne onSchalter ist die Zeile reine Anzeige (<div>).
  //
  // E4: `onKlick` und `onSchalter` zusammen — geteilte Zeile (Einstellungen
  // → KI: „Name, Modell, Kosten, rechts Schalter; Antippen öffnet ein
  // Blatt“). Text und Schalter sind dann zwei Knöpfe nebeneinander; der
  // Schalter traegt den Titel als Namen fuer Screenreader.
  import type { Snippet } from 'svelte';
  import Schalterbahn from './Schalterbahn.svelte';
  import { tippen } from './haptik.svelte';

  type Status = { art: 'gut' | 'achtung' | 'kritisch'; text: string };

  let {
    titel,
    meta,
    wert,
    icon,
    onKlick,
    chevron,
    akzent = false,
    betont = false,
    gedaempft = false,
    kritisch = false,
    zaehler,
    status,
    an,
    onSchalter,
    deaktiviert = false,
  }: {
    titel: string;
    /** Unterzeile in Gedämpft */
    meta?: string;
    /** aktueller Wert rechts in Gedämpft */
    wert?: string;
    /** Inhalt der Icon-Kachel (ein SVG mit stroke="currentColor") */
    icon?: Snippet;
    onKlick?: () => void;
    /** Pfeil rechts; Standard: an, wenn die Zeile antippbar ist */
    chevron?: boolean;
    /** Titel im Akzent: Handlung oder Einstieg („Datei exportieren“, „+ Setup“) */
    akzent?: boolean;
    betont?: boolean;
    gedaempft?: boolean;
    /** Titel in --kritisch („Alle Daten löschen“) */
    kritisch?: boolean;
    zaehler?: number;
    status?: Status;
    an?: boolean;
    onSchalter?: (an: boolean) => void;
    deaktiviert?: boolean;
  } = $props();

  const istSchalter = $derived(onSchalter !== undefined);
  const geteilt = $derived(istSchalter && onKlick !== undefined);
  const pfeil = $derived(!istSchalter && (chevron ?? onKlick !== undefined));
  const STATUS_FARBE = { gut: 'var(--gut)', achtung: 'var(--achtung)', kritisch: 'var(--kritisch)' } as const;

  function schalten() {
    tippen();
    onSchalter?.(!an);
  }
</script>

{#snippet inhalt()}
  {#if icon}<span class="kachel" aria-hidden="true">{@render icon()}</span>{/if}
  <span class="text">
    <span class="titel" class:akzent class:navigation={akzent && pfeil} class:betont class:gedaempft class:kritisch>{titel}</span>
    {#if meta}<span class="meta">{meta}</span>{/if}
  </span>
  {#if status}
    <span class="status" style:--status-farbe={STATUS_FARBE[status.art]}>
      <span class="punkt" aria-hidden="true"></span>
      <span class="nur-vorlesen">{status.text}</span>
    </span>
  {/if}
  {#if wert}<span class="wert">{wert}</span>{/if}
  {#if zaehler !== undefined}<span class="zaehler">{zaehler}</span>{/if}
  {#if istSchalter && !geteilt}<Schalterbahn an={an ?? false} />{/if}
  {#if pfeil}
    <svg class="pfeil" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d="M7.5 4l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  {/if}
{/snippet}

{#if geteilt}
  <div class="zeile geteilt" class:mit-icon={!!icon}>
    <button type="button" class="teil bedienbar" disabled={deaktiviert} onclick={onKlick}>
      {@render inhalt()}
    </button>
    <button
      type="button"
      class="teil-schalter bedienbar"
      role="switch"
      aria-checked={an ?? false}
      aria-label={titel}
      disabled={deaktiviert}
      onclick={schalten}
    >
      <Schalterbahn an={an ?? false} />
    </button>
  </div>
{:else if istSchalter}
  <button
    type="button"
    class="zeile bedienbar"
    class:mit-icon={!!icon}
    role="switch"
    aria-checked={an ?? false}
    disabled={deaktiviert}
    onclick={schalten}
  >
    {@render inhalt()}
  </button>
{:else if onKlick}
  <button type="button" class="zeile bedienbar" class:mit-icon={!!icon} disabled={deaktiviert} onclick={onKlick}>
    {@render inhalt()}
  </button>
{:else}
  <div class="zeile" class:mit-icon={!!icon}>
    {@render inhalt()}
  </div>
{/if}

<style>
  .zeile {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--r3);
    width: 100%;
    min-height: var(--zeile);
    padding: var(--r2) 0;
    border: none;
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    text-align: left;
    transition: background var(--t-auswahl) var(--e-rein);
  }
  .bedienbar {
    min-height: var(--zeile);
    cursor: pointer;
  }
  .geteilt {
    padding: 0;
    gap: 0;
  }
  .teil {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--r3);
    min-width: 0;
    min-height: var(--zeile);
    padding: var(--r2) var(--r3) var(--r2) 0;
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
  }
  .teil-schalter {
    flex: none;
    display: flex;
    align-items: center;
    min-height: var(--zeile);
    padding: 0 0 0 var(--r3);
    border: none;
    background: transparent;
  }
  .bedienbar:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .bedienbar {
    background: var(--gedrueckt);
  }
  .bedienbar:disabled {
    cursor: default;
  }
  .bedienbar:disabled .titel {
    color: var(--gedaempft);
  }

  /* Direkt in einer Blattliste: gedrückte Fläche bis an den Kartenrand. */
  :global(.blattliste) > .zeile {
    width: auto;
    margin-inline: calc(var(--r4) * -1);
    padding-inline: var(--r4);
  }
  :global(.blattliste) > .zeile:first-child {
    border-top-left-radius: var(--r-karte);
    border-top-right-radius: var(--r-karte);
  }
  :global(.blattliste) > .zeile:last-child {
    border-bottom-left-radius: var(--r-karte);
    border-bottom-right-radius: var(--r-karte);
  }

  .kachel {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--icon-kachel);
    height: var(--icon-kachel);
    border-radius: var(--r2);
    background: var(--akzent-flaeche);
    color: var(--akzent);
  }
  .kachel :global(svg) {
    width: 18px;
    height: 18px;
  }
  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .titel {
    color: var(--tinte);
    overflow-wrap: anywhere;
  }
  .titel.akzent {
    color: var(--akzent);
  }
  /* E5c (Julian 20.12.): Navigationszeile mit Chevron — im Hellen Kupfer
     wie vor E5, im Dunkeln Tinte wie seit E5 (--zeile-navigation). */
  .titel.akzent.navigation {
    color: var(--zeile-navigation);
  }
  .titel.betont {
    font-weight: var(--gw-stark);
  }
  .titel.gedaempft {
    color: var(--gedaempft);
  }
  .titel.kritisch {
    color: var(--kritisch);
  }
  .meta {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .wert {
    flex-shrink: 1;
    min-width: 0;
    max-width: 45%;
    text-align: right;
    color: var(--gedaempft);
    font-variant-numeric: var(--zahl-features);
    overflow-wrap: anywhere;
  }
  .zaehler {
    flex-shrink: 0;
    min-width: 24px;
    padding: 0 var(--r2);
    border-radius: var(--r-pille);
    background: var(--akzent-flaeche);
    color: var(--akzent);
    font-size: var(--fs-klein);
    font-weight: var(--gw-stark);
    line-height: 24px;
    text-align: center;
    font-variant-numeric: var(--zahl-features);
  }
  .status {
    flex-shrink: 0;
    display: flex;
  }
  .punkt {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--status-farbe);
  }
  .nur-vorlesen {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .pfeil {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    color: var(--gedaempft);
  }
</style>
