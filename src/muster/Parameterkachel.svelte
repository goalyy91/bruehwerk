<script module lang="ts">
  // Typ wohnt seit E1 in Parametersymbol.svelte; hier weiter exportiert,
  // damit kein Aufrufer seinen Import ändern muss.
  export type { ParameterSymbol } from './Parametersymbol.svelte';
</script>

<script lang="ts">
  // Parameterkachel — Einstell- und Zielwerte im zweispaltigen Raster
  // (Profilblatt, ShotErfassung, BestellungAbarbeiten, Shotblatt).
  //
  // E1 (Lastenheft Abschnitt 4, plan-e1.md Strang A): neues Aussehen bei
  // gleicher Schnittstelle. Nachfolger ist Wertkachel.svelte (Kachel öffnet
  // einen Stepper im Sheet); bis die Bildschirme in E5 umgebaut sind, bleibt
  // hier das Tippen in der Kachel — aber jetzt in einem Feld mit sichtbarer
  // Grenze und Fokus (Audit F-18), statt in Text ohne Rand.
  //
  // Zahlen deutsch über zahl()/liesZahl() (F-30): „3,65“ statt „3.65“.
  // Ein geleertes Feld speichert nichts und zeigt wieder den alten Wert —
  // vorher wurde daraus still eine 0 (K64: leer ist kein Messwert).
  import { alsMinutenSekunden, ausMinutenSekunden } from '../domain/zeit';
  import { zahl, liesZahl } from '../domain/zahl';
  import Parametersymbol, { type ParameterSymbol } from './Parametersymbol.svelte';

  let {
    symbol,
    label,
    wert,
    einheit,
    /**
     * Zeigt/liest `wert` als m:ss statt als Sekundenzahl — fuer die
     * Pour-Over-Durchlaufzeit (K7). Gespeichert bleiben immer Sekunden.
     */
    mmss = false,
    marke,
    format = (w) => zahl(w, { stellen: 2 }),
    runden = (w) => w,
    onAendern,
  }: {
    symbol: ParameterSymbol;
    label: string;
    /** '' oder undefined => "—". */
    wert: number | string | undefined;
    einheit?: string;
    mmss?: boolean;
    /**
     * E4 — eine kurze Herkunftsmarke unter dem Wert, z. B. „aus Vorschlag“
     * beim naechsten Shot nach einem uebernommenen Dial-in-Vorschlag.
     */
    marke?: string;
    /** Schreibweise der Zahl, z. B. „15,0“ an einer Klickmühle mit Stufen. */
    format?: (wert: number) => string;
    /** Bringt einen getippten Wert auf einen, den es gibt. */
    runden?: (wert: number) => number;
    onAendern?: (wert: number) => void;
  } = $props();

  const id = $props.id();
  const leer = $derived(wert === undefined || wert === '');
  const angezeigterWert = $derived(
    leer ? '' : typeof wert === 'number' ? (mmss ? alsMinutenSekunden(wert) : format(wert)) : String(wert),
  );

  function aendern(e: Event) {
    const feld = e.currentTarget as HTMLInputElement;
    const roh = feld.value.trim();
    const gelesen = roh === '' ? null : mmss ? ausMinutenSekunden(roh) : liesZahl(roh);
    const neu = gelesen === null ? null : runden(gelesen);
    if (neu === null || (mmss && neu === 0 && roh !== '0')) {
      feld.value = angezeigterWert;
      return;
    }
    onAendern?.(neu);
    feld.value = mmss ? alsMinutenSekunden(neu) : format(neu);
  }
</script>

<div class="kachel" class:bedienbar={!!onAendern}>
  <label class="kopf" for={id}>
    <span class="symbol"><Parametersymbol {symbol} /></span>
    <span class="label">{label}</span>
  </label>
  {#if onAendern}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="rahmen" onclick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
      <input
        {id}
        class="eingabe"
        type="text"
        inputmode={mmss ? 'text' : 'decimal'}
        placeholder="—"
        value={angezeigterWert}
        aria-describedby={einheit && !mmss ? `${id}-einheit` : undefined}
        onchange={aendern}
      />
      {#if einheit && !mmss}<span class="einheit" id="{id}-einheit">{einheit}</span>{/if}
    </div>
  {:else}
    <div class="wertzeile" {id}>
      <span class="wert zahl" class:leer>{leer ? '—' : angezeigterWert}</span>
      {#if einheit && !leer && !mmss}<span class="einheit">{einheit}</span>{/if}
    </div>
  {/if}
  {#if marke}<span class="marke">{marke}</span>{/if}
</div>

<style>
  .kachel {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
    min-width: 0;
    background: var(--blatt);
    border: 1px solid var(--linie);
    border-radius: var(--r-feld);
    padding: var(--r3);
  }
  .kopf {
    display: flex;
    align-items: center;
    gap: var(--r2);
  }
  .symbol {
    display: inline-flex;
    color: var(--akzent);
  }
  .label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .marke {
    font-family: var(--schrift-sans);
    font-size: var(--fs-klein);
    color: var(--akzent);
  }
  .rahmen {
    display: flex;
    align-items: center;
    gap: var(--r1);
    min-height: var(--tap);
    padding: 0 var(--r3);
    background: var(--blatt);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    cursor: text;
  }
  .rahmen:focus-within {
    border-color: var(--akzent);
    box-shadow: 0 0 0 1px var(--akzent);
  }
  .eingabe {
    flex: 1;
    min-width: 0;
    height: calc(var(--tap) - 2px);
    padding: 0;
    border: none;
    background: transparent;
    text-align: right;
    font-family: var(--schrift-sans);
    font-size: var(--fs-abschnitt);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
  }
  .eingabe:focus,
  .eingabe:focus-visible {
    outline: none;
  }
  .eingabe::placeholder {
    color: var(--gedaempft);
    opacity: 1;
  }
  .wertzeile {
    display: flex;
    align-items: baseline;
    gap: var(--r1);
    min-height: var(--tap);
  }
  /* Serif bewusst: reine Anzeige einer Zahl, kein Bedienelement. */
  .wert {
    font-family: var(--schrift-serif);
    font-size: var(--fs-abschnitt);
    color: var(--tinte);
    line-height: var(--tap);
  }
  .wert.leer {
    color: var(--gedaempft);
  }
  .einheit {
    flex: none;
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
</style>
