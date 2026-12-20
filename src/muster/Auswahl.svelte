<script lang="ts">
  // Auswahl — ersetzt jede rohe Systemauswahl und das aufklappende
  // Auswahlfeld (Lastenheft E1, Abschnitt 4). Die Zeile zeigt den
  // aktuellen Wert; Antippen öffnet ein Sheet mit den Optionen, Radio
  // rechts. Eine Wahl vibriert kurz und schließt das Sheet.
  //
  // Zwei Formen:
  //   - `feld` (Standard): sieht aus wie ein Eingabefeld — für Formulare,
  //     Label (optional) darüber, wie bei muster/Feld.
  //   - `zeile`: Listenzeile mit Label links, Wert rechts in Gedämpft und
  //     Pfeil — für Einstellungen in einer Blattliste.
  //
  // Die Wahl erreicht den Aufrufer erst, wenn das Sheet zu ist (siehe
  // Sheet.svelte: Verlauf zuerst bereinigen). Wer in onWahl navigiert,
  // navigiert so vom richtigen Verlaufseintrag aus.
  //
  // Herkunftszeichen (`symbol`, K54) und Kategorie-Punkt (`farbe`) je
  // Option bleiben aus AuswahlListe erhalten. Die Farbe steht nur in der
  // Liste und am gewählten Wert — der Übungsmodus zeigt solche Listen
  // ausschließlich als Antwort, nie als Frage.
  //
  // `suchbar`: Suchzeile oben im Sheet, für lange Listen (60 Aromen). Kein
  // Auto-Fokus (Rückmeldung Aromaschule 18.09.2026): die Tastatur deckte
  // sonst die eben geöffnete Liste zu.
  import Sheet from './Sheet.svelte';
  import { tippen } from './haptik.svelte';

  type Zeichen = 'punkt' | 'ring' | 'gestrichelt';
  type Option = { wert: string; label: string; symbol?: Zeichen; farbe?: string };

  let {
    optionen,
    wert,
    onWahl,
    label,
    titel,
    platzhalter = 'wählen …',
    suchbar = false,
    form = 'feld',
    deaktiviert = false,
    fehler,
  }: {
    optionen: readonly Option[];
    wert: string;
    onWahl: (wert: string) => void;
    /** Sichtbares Label (über dem Feld bzw. links in der Zeile). */
    label?: string;
    /** Titel des Sheets; ohne: Label, sonst der Platzhalter ohne „…“. */
    titel?: string;
    platzhalter?: string;
    suchbar?: boolean;
    form?: 'feld' | 'zeile';
    deaktiviert?: boolean;
    /** Satz unter dem Feld, z. B. was fehlt. */
    fehler?: string;
  } = $props();

  const id = `auswahl-${Math.random().toString(36).slice(2, 9)}`;

  let offen = $state(false);
  let suchtext = $state('');
  let vorgemerkt: string | undefined;

  const gewaehlteOption = $derived(optionen.find((o) => o.wert === wert));
  const sheetTitel = $derived(titel ?? label ?? grossAnfang(platzhalter.replace(/\s*…\s*$/, '')));

  const sichtbareOptionen = $derived.by(() => {
    const suche = suchtext.trim().toLocaleLowerCase('de');
    if (!suchbar || suche === '') return optionen;
    return optionen.filter((o) => o.label.toLocaleLowerCase('de').includes(suche));
  });

  function grossAnfang(text: string): string {
    return text.charAt(0).toLocaleUpperCase('de') + text.slice(1);
  }

  function oeffnen() {
    if (deaktiviert) return;
    suchtext = '';
    offen = true;
  }

  function waehlen(neu: string) {
    tippen();
    vorgemerkt = neu;
    sheet?.schliessen();
  }

  function geschlossen() {
    const neu = vorgemerkt;
    vorgemerkt = undefined;
    if (neu !== undefined && neu !== wert) onWahl(neu);
  }

  /** Pfeiltasten in der Liste: wie eine Radiogruppe. */
  function listenTasten(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const knoepfe = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]'));
    const jetzt = knoepfe.indexOf(document.activeElement as HTMLElement);
    const naechster = knoepfe[(jetzt + (e.key === 'ArrowDown' ? 1 : -1) + knoepfe.length) % knoepfe.length];
    if (naechster) {
      e.preventDefault();
      naechster.focus();
    }
  }

  let sheet = $state<Sheet | undefined>();
</script>

{#snippet zeichen(option: Option)}
  {#if option.farbe}<span class="kategorie-punkt" style="--punkt-farbe: {option.farbe}"></span>{/if}
  {#if option.symbol}
    <span class="zeichen" class:voll={option.symbol === 'punkt'} class:ring={option.symbol === 'ring'} class:gestrichelt={option.symbol === 'gestrichelt'}></span>
  {/if}
{/snippet}

<div class="auswahl" class:zeilenform={form === 'zeile'}>
  {#if label && form === 'feld'}
    <span class="label" id="{id}-label">{label}</span>
  {/if}
  <button
    type="button"
    class="ausloeser"
    class:fehlerhaft={!!fehler}
    aria-haspopup="dialog"
    aria-expanded={offen}
    aria-labelledby={label ? `${id}-label ${id}-wert` : undefined}
    aria-describedby={fehler ? `${id}-fehler` : undefined}
    disabled={deaktiviert}
    onclick={oeffnen}
  >
    {#if label && form === 'zeile'}
      <span class="zeilenlabel" id="{id}-label">{label}</span>
    {/if}
    <span class="wert" class:platzhalter={!gewaehlteOption} id="{id}-wert">
      {#if gewaehlteOption}{@render zeichen(gewaehlteOption)}{/if}
      <span class="wert-text">{gewaehlteOption?.label ?? platzhalter}</span>
    </span>
    <span class="pfeil" aria-hidden="true">{form === 'zeile' ? '›' : '⌄'}</span>
  </button>
  {#if fehler}
    <span class="fehlersatz" id="{id}-fehler">{fehler}</span>
  {/if}
</div>

<Sheet bind:this={sheet} bind:offen titel={sheetTitel} hoch={suchbar} onGeschlossen={geschlossen}>
  {#if suchbar}
    <div class="suche">
      <input
        class="sucheingabe"
        type="search"
        enterkeyhint="search"
        aria-label="{sheetTitel} durchsuchen"
        placeholder="suchen …"
        bind:value={suchtext}
      />
    </div>
  {/if}
  {#if optionen.length === 0}
    <p class="leer">Hier gibt es noch nichts zu wählen.</p>
  {:else}
    <div class="liste" role="radiogroup" aria-label={sheetTitel} tabindex="-1" onkeydown={listenTasten}>
      {#each sichtbareOptionen as option (option.wert)}
        <button
          type="button"
          class="option"
          role="radio"
          aria-checked={option.wert === wert}
          onclick={() => waehlen(option.wert)}
        >
          <span class="option-label">
            {@render zeichen(option)}
            {option.label}
          </span>
          <span class="radio" aria-hidden="true"></span>
        </button>
      {:else}
        <p class="leer">Nichts passt zu „{suchtext.trim()}“.</p>
      {/each}
    </div>
  {/if}
</Sheet>

<style>
  .auswahl {
    display: flex;
    flex-direction: column;
    gap: var(--r1);
    min-width: 0;
  }
  .label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
    color: var(--satz);
  }
  .ausloeser {
    display: flex;
    align-items: center;
    gap: var(--r3);
    width: 100%;
    min-height: var(--feld-hoehe);
    padding: 0 var(--r3) 0 var(--r4);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    text-align: left;
    cursor: pointer;
  }
  .ausloeser:focus-visible {
    outline: var(--fokus-breite) solid var(--akzent);
    outline-offset: 0;
    border-color: var(--akzent);
  }
  .ausloeser:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .ausloeser {
    background: var(--gedrueckt);
  }
  .ausloeser.fehlerhaft {
    border-color: var(--kritisch);
  }
  /* Deaktiviert bleibt lesbar (Lastenheft E1): keine Transparenz, nur der
     Rand tritt zurück und der Pfeil verschwindet. */
  .ausloeser:disabled {
    cursor: default;
    border-style: dashed;
    color: var(--satz);
  }
  .ausloeser:disabled .pfeil {
    visibility: hidden;
  }
  .wert {
    flex: 1;
    min-width: 0;
    display: inline-flex;
    align-items: center;
    gap: var(--r2);
  }
  .wert-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .wert.platzhalter {
    color: var(--gedaempft);
  }
  .pfeil {
    flex: none;
    color: var(--gedaempft);
    font-size: var(--fs-abschnitt);
    line-height: 1;
  }

  /* Zeilenform: Label links, Wert rechts in Gedämpft, Pfeil. */
  .zeilenform .ausloeser {
    min-height: var(--zeile);
    border: none;
    border-radius: 0;
    background: transparent;
    padding: 0;
  }
  .zeilenform .ausloeser:active:not(:disabled),
  :global([data-vorschau='gedrueckt']) .zeilenform .ausloeser {
    background: var(--gedrueckt);
  }
  .zeilenlabel {
    flex: none;
    color: var(--tinte);
  }
  .zeilenform .wert {
    justify-content: flex-end;
    color: var(--gedaempft);
  }

  .fehlersatz {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--kritisch);
  }

  /* ---- im Sheet ---- */
  .suche {
    position: sticky;
    top: 0;
    z-index: 1;
    padding-bottom: var(--r2);
    background: var(--blatt);
  }
  .sucheingabe {
    width: 100%;
    min-height: var(--tap);
    padding: 0 var(--r3);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
  }
  .sucheingabe:focus-visible {
    outline: var(--fokus-breite) solid var(--akzent);
    outline-offset: 0;
    border-color: var(--akzent);
  }
  .sucheingabe::placeholder {
    color: var(--gedaempft);
  }
  .liste {
    display: flex;
    flex-direction: column;
    outline: none;
  }
  .option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    width: 100%;
    min-height: var(--zeile);
    padding: 0 var(--r1);
    border: none;
    border-top: 1px solid var(--linie);
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    text-align: left;
    cursor: pointer;
  }
  .option:first-child {
    border-top: none;
  }
  .option:active {
    background: var(--gedrueckt);
  }
  .option-label {
    display: inline-flex;
    align-items: center;
    gap: var(--r2);
    min-width: 0;
  }
  .radio {
    flex: none;
    display: grid;
    place-items: center;
    width: var(--radio);
    height: var(--radio);
    border: 2px solid var(--feldrand);
    border-radius: 50%;
  }
  .option[aria-checked='true'] .radio {
    border-color: var(--akzent);
  }
  .option[aria-checked='true'] .radio::after {
    content: '';
    width: var(--radio-punkt);
    height: var(--radio-punkt);
    border-radius: 50%;
    background: var(--akzent);
  }
  .leer {
    margin: 0;
    padding: var(--r4) 0;
    color: var(--gedaempft);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
  }

  .zeichen {
    display: inline-block;
    width: var(--zeichen);
    height: var(--zeichen);
    border-radius: 50%;
    flex: none;
  }
  .zeichen.voll {
    background: var(--tinte);
  }
  .zeichen.ring {
    border: 1px solid var(--gedaempft);
  }
  .zeichen.gestrichelt {
    border: 1px dashed var(--gedaempft);
  }
</style>
