<script lang="ts">
  // Stepper — Minus · Wert · Plus (Lastenheft E1, Abschnitt 4 „Stepper“;
  // plan-e1.md Strang A).
  //
  // Schrittweite je Wert (Mahlgrad 0,05, Output 1 g, Wasser 10 g), Grenzen
  // optional. Gedrückt halten wiederholt und wird dabei schneller — 3,50 auf
  // 3,80 sind sechs Schritte, die niemand einzeln tippen will. Jeder Schritt
  // gibt einen kurzen Tipp-Impuls (tippen(), zentral schaltbar).
  //
  // Wert antippen öffnet die Zifferneingabe an Ort und Stelle — für große
  // Sprünge (Kaffee gewechselt, Mühle neu eingestellt). Das Eingabefeld hier
  // ist bewusst nicht muster/Feld.svelte: es *ist* der Wert, dessen Label
  // schon sichtbar über dem Stepper steht; ein zweites Label wäre doppelt.
  //
  // Zugänglich als spinbutton: Pfeiltasten auf dem Wert zählen, Enter öffnet
  // die Eingabe. Die Knöpfe tragen „… verringern“ / „… erhöhen“.
  import { tick } from 'svelte';
  import { zahl, liesZahl, wirksameGrenzen } from '../domain/zahl';
  import { tippen } from './haptik.svelte';

  let {
    label,
    wert = $bindable(null),
    onAendern,
    schritt = 1,
    min,
    max,
    stellen,
    einheit,
    groesse = 'normal',
    deaktiviert = false,
    startwert,
    weiter,
    runden,
  }: {
    /** Zugänglicher Name („Mahlgrad“). Sichtbar setzt ihn der Aufrufer, z. B. Messzeile. */
    label: string;
    /** `null` = noch kein Wert; der erste Schritt beginnt dann bei `startwert`. */
    wert?: number | null;
    onAendern?: (wert: number) => void;
    schritt?: number;
    min?: number;
    max?: number;
    /** Nachkommastellen der Anzeige; ohne Angabe die der Schrittweite. */
    stellen?: number;
    einheit?: string;
    groesse?: 'normal' | 'gross';
    deaktiviert?: boolean;
    /** Wovon der erste Schritt ausgeht, solange `wert` leer ist (z. B. das Ziel). */
    startwert?: number;
    /** Ungleichmäßige Skala (Klicks mit Stufen: 15,2 → 16,0): liefert den Nachbarwert statt `schritt`. */
    weiter?: (wert: number, richtung: 1 | -1) => number;
    /** Bringt einen getippten Wert auf einen, den es gibt. */
    runden?: (wert: number) => number;
  } = $props();

  const nachkomma = $derived(stellen ?? (String(schritt).split('.')[1]?.length ?? 0));
  const anzeige = $derived(wert === null || wert === undefined ? '—' : zahl(wert, { stellen: nachkomma, fest: true }));
  const grenzen = $derived(wirksameGrenzen(wert, min, max));
  const amMin = $derived(grenzen.min !== undefined && wert !== null && wert !== undefined && wert <= grenzen.min);
  const amMax = $derived(grenzen.max !== undefined && wert !== null && wert !== undefined && wert >= grenzen.max);

  function begrenzt(w: number): number {
    let r = w;
    if (grenzen.min !== undefined) r = Math.max(grenzen.min, r);
    if (grenzen.max !== undefined) r = Math.min(grenzen.max, r);
    // 3,6 + 0,05 ist binär 3,6499999…; auf die Anzeigegenauigkeit runden.
    return Number(r.toFixed(nachkomma));
  }

  function setzen(neu: number): boolean {
    const b = begrenzt(neu);
    if (b === wert) return false;
    wert = b;
    onAendern?.(b);
    tippen();
    return true;
  }

  function schrittMachen(richtung: 1 | -1): boolean {
    const basis = wert ?? startwert ?? min ?? 0;
    // Aus „leer“ heraus zeigt der erste Tipp den Startwert selbst.
    if (wert === null || wert === undefined) return setzen(basis);
    return setzen(weiter ? weiter(basis, richtung) : basis + richtung * schritt);
  }

  // ---- Gedrückt halten ----
  // 400 ms warten (ein normaler Tipp soll nicht zwei Schritte machen), dann
  // wiederholen und dabei beschleunigen bis 50 ms.
  let zeitgeber: ReturnType<typeof setTimeout> | undefined;
  let perZeiger = false;

  function halten(richtung: 1 | -1, e: PointerEvent) {
    if (deaktiviert || e.button !== 0) return;
    perZeiger = true;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (!schrittMachen(richtung)) return;
    let pause = 160;
    const weiter = () => {
      if (!schrittMachen(richtung)) return loslassen();
      pause = Math.max(50, pause * 0.85);
      zeitgeber = setTimeout(weiter, pause);
    };
    zeitgeber = setTimeout(weiter, 400);
  }

  function loslassen() {
    clearTimeout(zeitgeber);
    zeitgeber = undefined;
  }

  // Tastatur (Enter/Leertaste auf dem Knopf) kommt als click ohne Zeiger.
  function klick(richtung: 1 | -1) {
    if (perZeiger) {
      perZeiger = false;
      return;
    }
    schrittMachen(richtung);
  }

  $effect(() => loslassen);

  // ---- Zifferneingabe ----
  let bearbeiten = $state(false);
  let entwurf = $state('');
  let eingabe: HTMLInputElement | undefined = $state();
  let wertKnopf: HTMLButtonElement | undefined = $state();

  async function oeffnen() {
    if (deaktiviert) return;
    entwurf = wert === null || wert === undefined ? '' : zahl(wert, { stellen: nachkomma });
    bearbeiten = true;
    await tick();
    eingabe?.focus();
    eingabe?.select();
  }

  async function schliessen(uebernehmen: boolean) {
    if (!bearbeiten) return;
    if (uebernehmen) {
      const z = liesZahl(entwurf);
      if (z !== null) setzen(runden ? runden(z) : z);
    }
    bearbeiten = false;
    await tick();
    wertKnopf?.focus();
  }

  function wertTaste(e: KeyboardEvent) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      schrittMachen(1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      schrittMachen(-1);
    }
  }
</script>

{#snippet knopf(richtung: 1 | -1)}
  <button
    type="button"
    class="knopf druck"
    aria-label="{label} {richtung === 1 ? 'erhöhen' : 'verringern'}"
    disabled={deaktiviert || (richtung === 1 ? amMax : amMin)}
    onpointerdown={(e) => halten(richtung, e)}
    onpointerup={loslassen}
    onpointercancel={() => {
      perZeiger = false;
      loslassen();
    }}
    onlostpointercapture={loslassen}
    oncontextmenu={(e) => e.preventDefault()}
    onclick={() => klick(richtung)}
  >
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 10h10" />
      {#if richtung === 1}<path d="M10 5v10" />{/if}
    </svg>
  </button>
{/snippet}

<div class="stepper" class:gross={groesse === 'gross'} class:deaktiviert>
  {@render knopf(-1)}
  <div class="mitte">
    {#if bearbeiten}
      <input
        bind:this={eingabe}
        class="ziffern"
        type="text"
        inputmode="decimal"
        enterkeyhint="done"
        aria-label="{label} eingeben"
        bind:value={entwurf}
        onblur={() => schliessen(true)}
        onkeydown={(e) => {
          // preventDefault: sonst trifft dasselbe Enter den Wert-Knopf, der
          // gleich den Fokus bekommt, und öffnet die Eingabe sofort wieder.
          if (e.key === 'Enter') {
            e.preventDefault();
            schliessen(true);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            schliessen(false);
          }
        }}
      />
    {:else}
      <button
        bind:this={wertKnopf}
        type="button"
        class="wert"
        class:leer={wert === null || wert === undefined}
        role="spinbutton"
        aria-label={label}
        aria-valuenow={wert ?? undefined}
        aria-valuetext={wert === null || wert === undefined ? 'kein Wert' : `${anzeige}${einheit ? ` ${einheit}` : ''}`}
        aria-valuemin={grenzen.min}
        aria-valuemax={grenzen.max}
        aria-disabled={deaktiviert || undefined}
        onclick={oeffnen}
        onkeydown={wertTaste}
      >
        <span class="zahl">{anzeige}</span>{#if einheit}<span class="einheit">{einheit}</span>{/if}
      </button>
    {/if}
  </div>
  {@render knopf(1)}
</div>

<style>
  .stepper {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--r2);
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .knopf {
    display: grid;
    place-items: center;
    width: var(--stepper-knopf);
    height: var(--stepper-knopf);
    padding: 0;
    border: none;
    border-radius: var(--r-feld);
    background: var(--akzent-flaeche);
    color: var(--akzent);
    cursor: pointer;
    touch-action: none;
  }
  .gross .knopf {
    width: var(--stepper-knopf-gross);
    height: var(--stepper-knopf-gross);
  }
  .knopf svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .knopf:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .knopf:not(:disabled) {
    transform: scale(var(--druck-skala));
    background: var(--gedrueckt);
  }
  /* Deaktiviert bleibt lesbar: gedämpftes Zeichen statt halber Deckkraft. */
  .knopf:disabled {
    background: var(--gedrueckt);
    color: var(--gedaempft);
    cursor: default;
  }
  .mitte {
    display: flex;
    justify-content: center;
    min-width: 0;
  }
  .wert {
    display: inline-flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--r1);
    min-height: var(--tap);
    min-width: var(--tap);
    padding: 0 var(--r2);
    border: none;
    border-radius: var(--r-feld);
    background: transparent;
    color: var(--tinte);
    /* E1b: ein Wert im Formular ist Bedienung — Sans, wie die Ziffern beim
       Tippen. Vorher Serif: beim Antippen sprang die Schrift. */
    font-family: var(--schrift-sans);
    font-size: var(--fs-abschnitt);
    font-weight: var(--gw-titel);
    line-height: var(--tap);
    cursor: text;
  }
  .gross .wert {
    font-size: var(--fs-titel-gross);
    line-height: var(--stepper-knopf-gross);
  }
  .wert.leer {
    color: var(--gedaempft);
  }
  .wert .einheit {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-text);
    color: var(--gedaempft);
  }
  .deaktiviert .wert {
    color: var(--satz);
    cursor: default;
  }
  .ziffern {
    width: 100%;
    max-width: 8rem;
    height: var(--tap);
    padding: 0 var(--r2);
    border: 1px solid var(--akzent);
    border-radius: var(--r-feld);
    box-shadow: 0 0 0 1px var(--akzent);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-abschnitt);
    font-variant-numeric: var(--zahl-features);
    text-align: center;
  }
  .gross .ziffern {
    height: var(--stepper-knopf-gross);
    font-size: var(--fs-titel-gross);
  }
  .ziffern:focus,
  .ziffern:focus-visible {
    outline: none;
  }
</style>
