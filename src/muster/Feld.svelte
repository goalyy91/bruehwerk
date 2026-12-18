<script module lang="ts">
  export type FeldTyp = 'text' | 'zahl' | 'datum' | 'passwort' | 'url';
  /** Zahl: `null` heißt leer — ein leeres Feld ist kein Messwert (K64), nie 0. Datum: „JJJJ-MM-TT“. */
  export type FeldWert<T extends FeldTyp> = T extends 'zahl' ? number | null : string;
  /**
   * sofort   — speichert beim Verlassen über `onSpeichern`, nie mit eigenem
   *            Bestätigen-Knopf.
   * formular — liefert nur den Wert (`bind:wert`); gespeichert wird über den
   *            Speichern-/Anlegen-Knopf des Bildschirms.
   * Kein Mischzustand (Julian, 18.12.2026): wo ein Bildschirm einen
   * Speichern-Knopf hat, läuft jedes Feld dort im Formularmodus.
   */
  export type FeldModus = 'sofort' | 'formular';
</script>

<script lang="ts" generics="T extends FeldTyp = 'text'">
  // Feld — Text, Zahl, Datum (Lastenheft E1, Abschnitt 4 „Feld“; plan-e1.md
  // Strang A). Ersetzt seit Schritt 3 die frühere globale .eingabefeld-text und alle
  // rohen <input> in Bildschirmen (Audit F-18: Felder ohne sichtbare Grenze
  // und ohne Fokus).
  //
  // Label steht immer sichtbar über dem Feld (oder links davon in einer
  // Formularzeile) — nie nur als Platzhalter, der beim Tippen verschwindet.
  // Die Einheit steht im Feld, rechts, und gehört zum zugänglichen Namen.
  //
  // Zahlen: angezeigt über zahl() („2,55“), gelesen über liesZahl(), das
  // Komma und Punkt versteht — die Zifferntastatur (inputmode="decimal")
  // bietet je nach Gerät das eine oder das andere an. type="number" ist
  // bewusst nicht im Spiel: es kennt auf vielen Tastaturen kein Komma und
  // schluckt „2,“ beim Tippen.
  import { untrack } from 'svelte';
  import { zahl, liesZahl } from '../domain/zahl';

  let {
    label,
    typ = 'text' as T,
    modus,
    wert = $bindable(),
    onSpeichern,
    einheit,
    platzhalter,
    hinweis,
    fehler,
    deaktiviert = false,
    stellen = 2,
    anordnung = 'oben',
    autocomplete,
    autocapitalize,
    spellcheck,
    onEnter,
    ungueltig = $bindable(false),
  }: {
    /** Immer sichtbar. Pflicht — ein Feld ohne Label ist eine offene Frage. */
    label: string;
    typ?: T;
    modus: FeldModus;
    wert?: FeldWert<T>;
    /** Nur im Modus „sofort“: gerufen beim Verlassen, wenn sich der Wert geändert hat. */
    onSpeichern?: (wert: FeldWert<T>) => void;
    /** Steht im Feld rechts, z. B. „g“, „°C“, „Klicks“. */
    einheit?: string;
    platzhalter?: string;
    /** Erklärsatz unter dem Feld. Ein Fehler ersetzt ihn. */
    hinweis?: string;
    /** Fehlersatz von außen (z. B. „Name fehlt“). Das Feld zeigt seinen eigenen, wenn eine Zahl unlesbar ist. */
    fehler?: string;
    deaktiviert?: boolean;
    /** Höchstens so viele Nachkommastellen in der Anzeige (Zahl). */
    stellen?: number;
    /** „links“: Label links neben dem Feld, für eine Formularzeile in einer Karte. */
    anordnung?: 'oben' | 'links';
    autocomplete?: HTMLInputElement['autocomplete'];
    autocapitalize?: 'off' | 'none' | 'sentences' | 'words' | 'characters';
    spellcheck?: boolean;
    /** Nur im Formularmodus: Enter auf der Tastatur löst die Aktion des Formulars aus (z. B. „anlegen“, Audit F-43). */
    onEnter?: () => void;
    /** Formularmodus: true, solange der Text keine lesbare Zahl ist — der Bildschirm kann dann sagen, was fehlt. */
    ungueltig?: boolean;
  } = $props();

  const id = $props.id();
  let eingabe: HTMLInputElement | undefined = $state();
  let fokussiert = $state(false);

  function alsText(w: FeldWert<T> | undefined): string {
    if (w === undefined || w === null) return '';
    if (typ === 'zahl') return typeof w === 'number' ? zahl(w, { stellen }) : String(w);
    return String(w);
  }

  /** Was im Feld steht. Folgt `wert` von außen, solange niemand tippt. */
  let entwurf = $state(untrack(() => alsText(wert)));
  let eigenerFehler = $state<string | undefined>();

  $effect(() => {
    const aussen = alsText(wert);
    if (!untrack(() => fokussiert)) entwurf = aussen;
  });

  type Lesung = { ok: true; wert: FeldWert<T> } | { ok: false };

  function lies(text: string): Lesung {
    if (typ !== 'zahl') return { ok: true, wert: text as FeldWert<T> };
    if (text.trim() === '') return { ok: true, wert: null as FeldWert<T> };
    const z = liesZahl(text);
    return z === null ? { ok: false } : { ok: true, wert: z as FeldWert<T> };
  }

  function gleich(a: FeldWert<T> | undefined, b: FeldWert<T>): boolean {
    return (a ?? (typ === 'zahl' ? null : '')) === b;
  }

  function beiEingabe(text: string) {
    entwurf = text;
    const l = lies(text);
    if (l.ok) eigenerFehler = undefined;
    if (modus === 'formular') {
      ungueltig = !l.ok;
      if (l.ok) wert = l.wert;
    }
  }

  function uebernehmen() {
    const l = lies(entwurf);
    if (!l.ok) {
      eigenerFehler = 'Das ist keine Zahl.';
      if (modus === 'formular') ungueltig = true;
      return;
    }
    eigenerFehler = undefined;
    if (modus === 'sofort' && !gleich(wert, l.wert)) {
      wert = l.wert;
      onSpeichern?.(l.wert);
    }
    // „2.5“ wird beim Verlassen zu „2,5“ — man sieht, was gilt.
    entwurf = alsText(l.wert);
  }

  function taste(e: KeyboardEvent) {
    if (modus === 'formular') {
      if (e.key === 'Enter' && onEnter) {
        e.preventDefault();
        onEnter();
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      eingabe?.blur();
    } else if (e.key === 'Escape') {
      entwurf = alsText(wert);
      eigenerFehler = undefined;
      eingabe?.blur();
    }
  }

  const fehlertext = $derived(eigenerFehler ?? fehler);
  const beschreibung = $derived(
    [einheit ? `${id}-einheit` : '', fehlertext ? `${id}-fehler` : hinweis ? `${id}-hinweis` : '']
      .filter(Boolean)
      .join(' ') || undefined,
  );
</script>

<div class="feld" class:links={anordnung === 'links'}>
  <label class="label" for={id}>{label}</label>
  <!-- Ein Tipp irgendwo in den Rahmen (auch auf die Einheit) setzt den
       Cursor ins Feld: die Trefferfläche ist der ganze Rahmen. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class="rahmen"
    class:fehler={!!fehlertext}
    class:deaktiviert
    class:zahlfeld={typ === 'zahl'}
    onclick={() => eingabe?.focus()}
  >
    <input
      bind:this={eingabe}
      {id}
      class="eingabe"
      type={typ === 'datum' ? 'date' : typ === 'passwort' ? 'password' : typ === 'url' ? 'url' : 'text'}
      inputmode={typ === 'zahl' ? 'decimal' : undefined}
      enterkeyhint={modus === 'sofort' ? 'done' : onEnter ? 'go' : undefined}
      {autocomplete}
      {autocapitalize}
      {spellcheck}
      placeholder={platzhalter}
      disabled={deaktiviert}
      value={entwurf}
      aria-invalid={fehlertext ? 'true' : undefined}
      aria-describedby={beschreibung}
      onfocus={() => (fokussiert = true)}
      oninput={(e) => beiEingabe(e.currentTarget.value)}
      onchange={() => {
        // Datum: der Wähler schließt ohne blur — das Ändern ist das Verlassen.
        if (typ === 'datum') uebernehmen();
      }}
      onblur={() => {
        fokussiert = false;
        if (typ !== 'datum') uebernehmen();
      }}
      onkeydown={taste}
    />
    {#if einheit}<span class="einheit" id="{id}-einheit">{einheit}</span>{/if}
  </div>
  {#if fehlertext}
    <p class="satz fehlersatz" id="{id}-fehler">{fehlertext}</p>
  {:else if hinweis}
    <p class="satz" id="{id}-hinweis">{hinweis}</p>
  {/if}
</div>

<style>
  .feld {
    display: flex;
    flex-direction: column;
    gap: var(--r1);
    min-width: 0;
  }
  .feld.links {
    display: grid;
    grid-template-columns: var(--eigenschaftslabel) minmax(0, 1fr);
    align-items: center;
    column-gap: var(--r3);
    row-gap: var(--r1);
  }
  .feld.links .satz {
    grid-column: 2;
  }
  .label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
    color: var(--satz);
  }
  .feld.links .label {
    font-size: var(--fs-text);
    font-weight: var(--gw-text);
  }
  .rahmen {
    --hoehe: var(--feld-hoehe);
    display: flex;
    align-items: center;
    gap: var(--r2);
    min-height: var(--hoehe);
    padding: 0 var(--r4);
    background: var(--blatt);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    cursor: text;
    transition:
      border-color var(--t-druck) var(--e-rein),
      box-shadow var(--t-druck) var(--e-rein);
  }
  /* Fokus: 2 px Akzent (Rand 1 px + Schatten 1 px, damit nichts springt). */
  .rahmen:focus-within,
  :global([data-vorschau='fokus']) .rahmen {
    border-color: var(--akzent);
    box-shadow: 0 0 0 1px var(--akzent);
  }
  .rahmen.fehler {
    border-color: var(--kritisch);
    box-shadow: 0 0 0 1px var(--kritisch);
  }
  .rahmen.deaktiviert {
    background: var(--gedrueckt);
    border-color: var(--linie);
    cursor: default;
  }
  /* E1b (Julian, 18.12.2026): in einer Formularkarte (Anordnung „links“) ist
     das Feld leichter — 44 hoch, Fläche --grund statt Rand, im Ruhezustand
     kein Rand. Die Karte gibt schon die Fläche vor, ein Rand je Zeile
     machte daraus ein Kastengitter. Das Label links bleibt immer sichtbar,
     der Fokus 2 px Akzent wie überall. Eigenständige Felder (Anordnung
     „oben“) behalten Rand und 52 px. */
  .feld.links .rahmen {
    --hoehe: var(--feld-hoehe-karte);
    padding: 0 var(--r3);
    background: var(--grund);
    border-color: transparent;
  }
  .feld.links .rahmen.deaktiviert {
    background: var(--gedrueckt);
    border-color: transparent;
  }
  .feld.links .rahmen:focus-within,
  :global([data-vorschau='fokus']) .feld.links .rahmen {
    border-color: var(--akzent);
  }
  .feld.links .rahmen.fehler {
    border-color: var(--kritisch);
  }
  .eingabe {
    flex: 1;
    min-width: 0;
    height: calc(var(--hoehe) - 2px);
    padding: 0;
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
  }
  /* Die Grenze zeigt der Rahmen; das Feld selbst trägt keinen zweiten Ring. */
  .eingabe:focus,
  .eingabe:focus-visible {
    outline: none;
  }
  .eingabe:disabled {
    color: var(--satz);
    -webkit-text-fill-color: var(--satz);
    opacity: 1;
  }
  .eingabe::placeholder {
    color: var(--gedaempft);
    opacity: 1;
  }
  /* Zahl rechtsbündig: Zahl und Einheit stehen zusammen, nicht an zwei Enden. */
  .zahlfeld .eingabe {
    text-align: right;
  }
  .einheit {
    flex: none;
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    color: var(--gedaempft);
  }
  .satz {
    margin: 0;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .fehlersatz {
    color: var(--kritisch);
  }
</style>
