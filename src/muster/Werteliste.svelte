<script module lang="ts">
  export type WertelisteZeile = {
    label: string;
    wert: number | string;
    einheit?: string;
    /** Fehlt onAendern, ist die Zeile reine Anzeige (kein Eingabefeld). */
    onAendern?: (wert: number) => void;
    /** z. B. "≈ 94 °C Gruppe" oder "außerhalb der Messreihe". */
    hinweis?: string;
  };
</script>

<script lang="ts">
  // Werteliste — Zeilen „Label · Wert · Einheit“ für Werte ohne Ziel-
  // vergleich und ohne Herkunftszeichen: Spielraum im Profilblatt, Geräte-
  // daten, Auswertungen. `hinweis` ist fertiger Text; die Rechnung gehört
  // in den Aufrufer.
  //
  // E1 (Lastenheft Abschnitt 4 „Zeile“ und „Feld“, plan-e1.md Strang A):
  // neues Aussehen bei gleicher Schnittstelle. Zeilen wie eine Liste
  // (mindestens 52 px, Trennlinie), Wertfeld mit sichtbarer Grenze und
  // Fokus (F-18), Einheit im Feld, Zahlen deutsch (F-30: „0,4“ statt „0.4“).
  // Ein leeres oder unlesbares Feld speichert nichts und zeigt wieder den
  // alten Wert — vorher wurde daraus still eine 0.
  import { zahl, liesZahl } from '../domain/zahl';

  let { zeilen }: { zeilen: WertelisteZeile[] } = $props();

  const id = $props.id();

  function alsText(w: number | string): string {
    return typeof w === 'number' ? zahl(w, { stellen: 2 }) : w;
  }

  function aendern(zeile: WertelisteZeile, feld: HTMLInputElement) {
    const neu = liesZahl(feld.value);
    if (neu === null) {
      feld.value = alsText(zeile.wert);
      return;
    }
    zeile.onAendern?.(neu);
    feld.value = zahl(neu, { stellen: 2 });
  }
</script>

<div class="werteliste">
  {#each zeilen as zeile, i (zeile.label)}
    <div class="zeile">
      <div class="haupt">
        {#if zeile.onAendern}
          <label class="label" for="{id}-{i}">{zeile.label}</label>
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <div class="rahmen" onclick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
            <input
              id="{id}-{i}"
              class="wert"
              type="text"
              inputmode="decimal"
              value={alsText(zeile.wert)}
              aria-describedby={zeile.hinweis ? `${id}-${i}-hinweis` : undefined}
              onchange={(e) => aendern(zeile, e.currentTarget)}
            />
            {#if zeile.einheit}<span class="einheit">{zeile.einheit}</span>{/if}
          </div>
        {:else}
          <span class="label">{zeile.label}</span>
          <span class="wert-text">
            <span class="zahl">{alsText(zeile.wert)}</span>{#if zeile.einheit}<span class="einheit">{zeile.einheit}</span>{/if}
          </span>
        {/if}
      </div>
      {#if zeile.hinweis}
        <div class="hinweis" id="{id}-{i}-hinweis">{zeile.hinweis}</div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .werteliste {
    display: flex;
    flex-direction: column;
    padding: 0 var(--r4);
    background: var(--blatt);
    border-radius: var(--r-karte);
    box-shadow: 0 1px 2px var(--schatten-weich);
  }
  .zeile {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--r1);
    min-height: var(--zeile);
    padding: var(--r1) 0;
  }
  .zeile + .zeile {
    border-top: 1px solid var(--linie);
  }
  .haupt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
  }
  .label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    color: var(--tinte);
  }
  .wert-text {
    display: inline-flex;
    align-items: baseline;
    gap: var(--r1);
    text-align: right;
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    color: var(--gedaempft);
  }
  .rahmen {
    display: flex;
    align-items: center;
    gap: var(--r1);
    flex: none;
    width: var(--wertfeld-breite);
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
  .wert {
    flex: 1;
    min-width: 0;
    height: calc(var(--tap) - 2px);
    padding: 0;
    border: none;
    background: transparent;
    text-align: right;
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
  }
  .wert:focus,
  .wert:focus-visible {
    outline: none;
  }
  .einheit {
    flex: none;
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .hinweis {
    text-align: right;
    font-family: var(--schrift-sans);
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
</style>
