<script lang="ts" generics="T">
  // Sortierliste — Reihenfolge per Ziehgriff ändern (Lastenheft E1,
  // Abschnitt 4). Griff rechts, ziehen mit Finger oder Maus (Pointer
  // Events), die Nachbarn weichen weich aus, jeder Platzwechsel vibriert
  // kurz. Antippen der Zeile (nicht des Griffs) öffnet die Bearbeitung —
  // der Aufrufer zeigt sie im Sheet.
  //
  // Tastatur und Screenreader: der Griff ist ein Knopf; Pfeil hoch/runter
  // verschiebt um eine Stelle, die neue Stelle wird angesagt. Das ist die
  // zugängliche Alternative zum Ziehen, nicht ein Nebenweg.
  //
  // Kein Wischen zum Löschen (K44). Gezogen wird nur am Griff, damit die
  // Liste selbst normal scrollt.
  //
  // In E1 nur auf dem Musterblatt; muster/BausteinListe im Gussplan bleibt
  // bis E5.
  import { tick, type Snippet } from 'svelte';
  import { tippen } from './haptik.svelte';

  let {
    eintraege,
    schluessel,
    name,
    zeile,
    onUmsortieren,
    onOeffnen,
    label = 'Reihenfolge',
  }: {
    eintraege: readonly T[];
    schluessel: (eintrag: T) => string;
    /** Für Ansagen und den Namen des Griffs: „„Bloom“ verschieben“. */
    name: (eintrag: T) => string;
    zeile: Snippet<[T]>;
    onUmsortieren: (neu: T[]) => void;
    onOeffnen?: (eintrag: T) => void;
    label?: string;
  } = $props();

  const hinweisId = `sortier-hinweis-${Math.random().toString(36).slice(2, 9)}`;

  let zeilen = $state<HTMLElement[]>([]);
  const griffe = new Map<string, HTMLButtonElement>();

  // Ziehzustand
  let ziehIndex = $state<number | null>(null);
  let zielIndex = $state(0);
  let versatz = $state(0); // dy der gezogenen Zeile
  let tops: number[] = [];
  let hoehen: number[] = [];
  let startY = 0;

  // Nachlauf: nach dem Loslassen gleitet die Zeile vom Finger auf ihren Platz.
  let nachlauf = $state<{ schluessel: string; versatz: number; laeuft: boolean } | null>(null);

  let ansage = $state('');

  function verschiebe(von: number, nach: number): T[] {
    const neu = [...eintraege];
    const [weg] = neu.splice(von, 1);
    neu.splice(nach, 0, weg!);
    return neu;
  }

  function transformVon(i: number, s: string): string {
    if (nachlauf && nachlauf.schluessel === s) return `translateY(${nachlauf.laeuft ? 0 : nachlauf.versatz}px)`;
    if (ziehIndex === null) return 'none';
    if (i === ziehIndex) return `translateY(${versatz}px)`;
    const h = hoehen[ziehIndex] ?? 0;
    if (ziehIndex < zielIndex && i > ziehIndex && i <= zielIndex) return `translateY(${-h}px)`;
    if (zielIndex < ziehIndex && i >= zielIndex && i < ziehIndex) return `translateY(${h}px)`;
    return 'none';
  }

  function ziehenStart(e: PointerEvent, index: number) {
    if (e.button !== 0) return;
    e.preventDefault();
    const jetzt = zeilen.slice(0, eintraege.length);
    tops = jetzt.map((z) => z.offsetTop);
    hoehen = jetzt.map((z) => z.offsetHeight);
    startY = e.clientY;
    ziehIndex = index;
    zielIndex = index;
    versatz = 0;
    nachlauf = null;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function ziehenBewegen(e: PointerEvent) {
    if (ziehIndex === null) return;
    // Nicht über die Liste hinaus ziehen.
    const oben = -tops[ziehIndex]! + tops[0]!;
    const letzter = tops.length - 1;
    const unten = tops[letzter]! + hoehen[letzter]! - tops[ziehIndex]! - hoehen[ziehIndex]!;
    versatz = Math.min(unten, Math.max(oben, e.clientY - startY));

    const mitte = tops[ziehIndex]! + hoehen[ziehIndex]! / 2 + versatz;
    let ziel = ziehIndex;
    for (let j = ziehIndex + 1; j < tops.length; j++) if (mitte > tops[j]! + hoehen[j]! / 2) ziel = j;
    for (let j = ziehIndex - 1; j >= 0; j--) if (mitte < tops[j]! + hoehen[j]! / 2) ziel = j;
    if (ziel !== zielIndex) {
      zielIndex = ziel;
      tippen();
    }
  }

  async function ziehenEnde() {
    if (ziehIndex === null) return;
    const von = ziehIndex;
    const nach = zielIndex;
    const eintrag = eintraege[von]!;
    const s = schluessel(eintrag);
    if (von === nach) {
      // Zurückgleiten auf den alten Platz.
      nachlauf = { schluessel: s, versatz, laeuft: false };
      ziehIndex = null;
      await gleiten();
      return;
    }
    const sichtbarOben = tops[von]! + versatz;
    const neuOben = nach > von ? tops[nach]! + hoehen[nach]! - hoehen[von]! : tops[nach]!;
    nachlauf = { schluessel: s, versatz: sichtbarOben - neuOben, laeuft: false };
    ziehIndex = null;
    const anzahl = eintraege.length;
    onUmsortieren(verschiebe(von, nach));
    ansage = `„${name(eintrag)}“ jetzt an Stelle ${nach + 1} von ${anzahl}.`;
    await gleiten();
  }

  async function gleiten() {
    await tick();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (nachlauf) nachlauf = { ...nachlauf, laeuft: true };
        setTimeout(() => (nachlauf = null), 260);
      }),
    );
  }

  async function griffTasten(e: KeyboardEvent, index: number) {
    const richtung = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (richtung === 0) return;
    e.preventDefault();
    const nach = index + richtung;
    if (nach < 0 || nach >= eintraege.length) return;
    const eintrag = eintraege[index]!;
    const anzahl = eintraege.length;
    tippen();
    onUmsortieren(verschiebe(index, nach));
    ansage = `„${name(eintrag)}“ jetzt an Stelle ${nach + 1} von ${anzahl}.`;
    // Der Knoten wandert im DOM; den Fokus dort sicher wieder aufnehmen.
    await tick();
    griffe.get(schluessel(eintrag))?.focus();
  }

  function griffMerken(knoten: HTMLButtonElement, s: string) {
    griffe.set(s, knoten);
    return { destroy: () => griffe.delete(s) };
  }
</script>

<ul class="sortierliste" class:zieht={ziehIndex !== null} aria-label={label}>
  {#each eintraege as eintrag, i (schluessel(eintrag))}
    {@const s = schluessel(eintrag)}
    <li
      class="zeile"
      class:gezogen={ziehIndex === i}
      class:nachlauf={nachlauf?.schluessel === s}
      class:gleitet={nachlauf?.schluessel === s && nachlauf.laeuft}
      bind:this={zeilen[i]}
      style:transform={transformVon(i, s)}
    >
      {#if onOeffnen}
        <button type="button" class="inhalt" onclick={() => onOeffnen(eintrag)}>
          {@render zeile(eintrag)}
        </button>
      {:else}
        <div class="inhalt">{@render zeile(eintrag)}</div>
      {/if}
      <button
        type="button"
        class="griff"
        aria-label="„{name(eintrag)}“ verschieben, Stelle {i + 1} von {eintraege.length}"
        aria-describedby={hinweisId}
        use:griffMerken={s}
        onpointerdown={(e) => ziehenStart(e, i)}
        onpointermove={ziehenBewegen}
        onpointerup={ziehenEnde}
        onpointercancel={ziehenEnde}
        onkeydown={(e) => griffTasten(e, i)}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M4 10h12M4 14h12" /></svg>
      </button>
    </li>
  {/each}
</ul>
<span id={hinweisId} class="nur-vorlesen">Ziehen oder mit Pfeil hoch und runter verschieben.</span>
<span class="nur-vorlesen" aria-live="polite">{ansage}</span>

<style>
  .sortierliste {
    position: relative;
    margin: 0;
    padding: 0;
    list-style: none;
    border-radius: var(--r-karte);
    background: var(--blatt);
  }
  .zeile {
    position: relative;
    display: flex;
    align-items: stretch;
    min-height: var(--zeile);
    background: var(--blatt);
    border-top: 1px solid var(--linie);
    border-radius: 0;
    transition:
      transform var(--t-ausweichen) var(--e-sheet),
      box-shadow var(--t-ausweichen) var(--e-sheet);
  }
  .zeile:first-child {
    border-top: none;
    border-radius: var(--r-karte) var(--r-karte) 0 0;
  }
  .zeile:last-child {
    border-radius: 0 0 var(--r-karte) var(--r-karte);
  }
  .zeile:only-child {
    border-radius: var(--r-karte);
  }
  /* Die gezogene Zeile folgt dem Finger ohne Verzögerung und hebt sich ab. */
  .zeile.gezogen {
    z-index: 2;
    transition: box-shadow var(--t-ausweichen) var(--e-sheet);
    border-radius: var(--r-feld);
    box-shadow: 0 10px 28px -10px var(--schatten);
  }
  .zeile.nachlauf {
    z-index: 2;
    transition: none;
  }
  .zeile.nachlauf.gleitet {
    transition: transform var(--t-ausweichen) var(--e-sheet);
  }
  .inhalt {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    padding: var(--r2) 0 var(--r2) var(--r4);
    border: none;
    border-radius: inherit;
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    text-align: left;
  }
  button.inhalt {
    cursor: pointer;
    min-height: var(--tap);
  }
  button.inhalt:active,
  :global([data-vorschau='gedrueckt']) button.inhalt {
    background: var(--gedrueckt);
  }
  .griff {
    flex: none;
    display: grid;
    place-items: center;
    width: var(--tap);
    min-height: var(--tap);
    margin-right: var(--r1);
    border: none;
    border-radius: var(--r-feld);
    background: transparent;
    color: var(--gedaempft);
    cursor: grab;
    touch-action: none;
  }
  .zieht .griff {
    cursor: grabbing;
  }
  .griff svg {
    width: var(--r5);
    height: var(--r5);
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
  }
  .nur-vorlesen {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
