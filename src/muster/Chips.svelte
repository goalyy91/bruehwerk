<script lang="ts">
  import Feld from './Feld.svelte';
  // Chips · Auffälligkeit mit Stärke (Muster 3) · Baukasten E1
  // (docs/umbau/lastenheft-e1.md, Abschnitt 4; Audit F-35, F-36).
  //
  // FESTE POSITION. Auswählen ändert nur den Zustand eines Chips, nie die
  // Reihenfolge und nie seine Breite. Bis E1 wanderten gewählte Chips an den
  // Anfang ihrer Gruppe (F-35): der Finger, der eben „zu sauer“ getroffen
  // hatte, traf beim nächsten Tippen etwas anderes. Zwei Dinge halten das
  // jetzt fest:
  //   1. keine Sortierung — die Reihenfolge ist die der Aufrufer
  //      (tests/bildsprache/bedienung.ts schlägt an, sobald ein Chip-Baustein
  //      wieder sortiert);
  //   2. jeder Chip ist so breit wie sein breitester Zustand (zwei Fassungen
  //      im selben Rasterfeld, eine davon unsichtbar), damit die Stärke-Marke
  //      die Nachbarn nicht verschiebt.
  // Auch die Stärkewahl schiebt sich nicht mehr zwischen die Chips, sondern
  // steht unter der Reihe.
  //
  // Bedienung: Tippen öffnet die Stärkewahl (leicht · deutlich), Tippen auf
  // eine Stärke wählt, ein gewählter Chip öffnet sie erneut, dort steht auch
  // „entfernen“. Immer höchstens ein Chip offen. Gewählt: deutlich =
  // Akzent/Auf Akzent, leicht = Akzent-Fläche/Akzent; die Stärke steht als
  // Marke im Chip (ein oder zwei Striche) und ausgeschrieben im zugänglichen
  // Namen. Sans, nie Serif (F-36). Vibration über tippen().
  //
  // Schnittstelle unverändert (ShotErfassung, Shotblatt, Verkostungsbogen).
  import { untrack } from 'svelte';
  import { tippen } from './haptik.svelte';

  type Staerke = 'leicht' | 'deutlich';
  type Chip = { id: string; label: string };

  let {
    gruppen,
    freitext = true,
    start = [],
    freitextStart = '',
    onAenderung,
    onFreitext,
  }: {
    gruppen: { titel: string; chips: Chip[] }[];
    freitext?: boolean;
    start?: { symptomId: string; staerke: Staerke }[];
    freitextStart?: string;
    onAenderung?: (befunde: { symptomId: string; staerke: Staerke }[]) => void;
    onFreitext?: (text: string) => void;
  } = $props();

  /** Gewählte Stärke je Chip; fehlt der Eintrag, ist der Chip aus. */
  const gewaehlt = $state<Record<string, Staerke>>(
    Object.fromEntries(untrack(() => start).map((b): [string, Staerke] => [b.symptomId, b.staerke])),
  );
  /** Der eine Chip, dessen Stärkewahl gerade offen ist. */
  let offen = $state<string | undefined>(undefined);
  let freitextWert = $state(untrack(() => freitextStart));

  function befundeMelden() {
    // Reihenfolge der Meldung = Reihenfolge der Chips, nicht der Klicks.
    // Gespeicherte Befunde ohne Chip (z. B. ein entfallenes Symptom) gehen
    // dabei nicht verloren — sie stehen hinten an.
    const bekannt = gruppen.flatMap((g) => g.chips.map((c) => c.id));
    const reihenfolge = [...bekannt, ...Object.keys(gewaehlt).filter((id) => !bekannt.includes(id))];
    onAenderung?.(
      reihenfolge.filter((id) => gewaehlt[id]).map((symptomId) => ({ symptomId, staerke: gewaehlt[symptomId]! })),
    );
  }

  function klick(id: string) {
    tippen();
    offen = offen === id ? undefined : id;
  }

  function waehleStaerke(id: string, staerke: Staerke) {
    tippen();
    gewaehlt[id] = staerke;
    offen = undefined;
    befundeMelden();
  }

  function entfernen(id: string) {
    tippen();
    delete gewaehlt[id];
    offen = undefined;
    befundeMelden();
  }

  function zugaenglich(chip: Chip): string {
    const s = gewaehlt[chip.id];
    return s ? `${chip.label}, ${s}` : chip.label;
  }
</script>

{#snippet marke(staerke: Staerke | undefined)}
  <span class="marke" class:sichtbar={staerke !== undefined} aria-hidden="true">
    <span class="strich"></span><span class="strich" class:leer={staerke !== 'deutlich'}></span>
  </span>
{/snippet}

<div class="chips">
  {#each gruppen as gruppe (gruppe.titel)}
    {@const offenerChip = gruppe.chips.find((c) => c.id === offen)}
    <div class="gruppe" role="group" aria-label={gruppe.titel}>
      <div class="gruppentitel" aria-hidden="true">{gruppe.titel}</div>
      <div class="reihe">
        {#each gruppe.chips as chip (chip.id)}
          {@const staerke = gewaehlt[chip.id]}
          <button
            type="button"
            class="chip druck"
            class:deutlich={staerke === 'deutlich'}
            class:leicht={staerke === 'leicht'}
            class:offen={offen === chip.id}
            aria-expanded={offen === chip.id}
            aria-pressed={staerke !== undefined}
            aria-label={zugaenglich(chip)}
            onclick={() => klick(chip.id)}
          >
            <!-- Zwei Fassungen im selben Rasterfeld: der Chip ist immer so
                 breit wie mit Marke. Sichtbar ist nur die gültige. -->
            <span class="fassung" class:verborgen={staerke !== undefined}>{chip.label}</span>
            <span class="fassung mit-marke" class:verborgen={staerke === undefined}>
              {chip.label}{@render marke(staerke)}
            </span>
          </button>
        {/each}
      </div>
      {#if offenerChip}
        <div class="staerke-wahl" role="group" aria-label="Stärke für {offenerChip.label}">
          <span class="frage">{offenerChip.label} — wie stark?</span>
          <div class="staerke-knoepfe">
            {#each ['leicht', 'deutlich'] as const as s, i (i)}
              <button
                type="button"
                class="staerke druck"
                class:gewaehlt={gewaehlt[offenerChip.id] === s}
                aria-pressed={gewaehlt[offenerChip.id] === s}
                onclick={() => waehleStaerke(offenerChip.id, s)}
              >
                {s}
              </button>
            {/each}
            {#if gewaehlt[offenerChip.id]}
              <button type="button" class="staerke entfernen druck" onclick={() => entfernen(offenerChip.id)}>
                entfernen
              </button>
            {/if}
          </div>
        </div>
      {/if}
    </div>
  {/each}

  {#if freitext}
    <div class="freitext">
      <Feld
        label="Etwas anderes"
        modus="formular"
        platzhalter="in eigenen Worten …"
        bind:wert={() => freitextWert, (w) => {
          freitextWert = w;
          onFreitext?.(w);
        }}
      />
    </div>
  {/if}
</div>

<style>
  .chips {
    display: flex;
    flex-direction: column;
    gap: var(--r5);
  }
  .gruppe {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
  .gruppentitel {
    font-size: var(--fs-klein);
    font-weight: var(--gw-stark);
    letter-spacing: var(--label-spacing);
    text-transform: uppercase;
    color: var(--gedaempft);
  }
  .reihe {
    display: flex;
    flex-wrap: wrap;
    gap: var(--chip-abstand);
  }

  .chip {
    display: inline-grid;
    align-items: center;
    justify-items: center;
    min-height: var(--chip-hoehe);
    padding: 0 var(--r4);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-pille);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    line-height: 1.2;
    cursor: pointer;
    transition:
      transform var(--t-druck) var(--e-rein),
      background var(--t-auswahl) var(--e-rein),
      color var(--t-auswahl) var(--e-rein);
  }
  .fassung {
    grid-area: 1 / 1;
    display: inline-flex;
    align-items: center;
    gap: var(--r2);
  }
  .fassung.verborgen {
    visibility: hidden;
  }
  .chip:active,
  :global([data-vorschau='gedrueckt']) .chip {
    background: var(--gedrueckt);
  }
  /* offen: Rand verstärkt nach innen (box-shadow, keine Breitenänderung) */
  .chip.offen {
    border-color: var(--akzent);
    box-shadow: inset 0 0 0 1px var(--akzent);
  }
  .chip.leicht {
    background: var(--akzent-flaeche);
    border-color: var(--akzent);
    color: var(--akzent);
  }
  .chip.deutlich {
    background: var(--akzent);
    border-color: var(--akzent);
    color: var(--auf-akzent);
  }

  .marke {
    display: inline-flex;
    gap: 2px;
  }
  .strich {
    width: 4px;
    height: 14px;
    border-radius: 2px;
    background: currentColor;
  }
  .strich.leer {
    opacity: 0.3;
  }

  .staerke-wahl {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
    padding: var(--r3);
    border-radius: var(--r-feld);
    background: var(--akzent-flaeche);
  }
  .frage {
    font-size: var(--fs-neben);
    color: var(--satz);
  }
  .staerke-knoepfe {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r2);
  }
  .staerke {
    min-height: var(--tap);
    padding: 0 var(--r4);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-pille);
    background: var(--blatt);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    cursor: pointer;
  }
  .staerke.gewaehlt {
    background: var(--akzent);
    border-color: var(--akzent);
    color: var(--auf-akzent);
  }
  .staerke.entfernen {
    margin-left: auto;
    border-color: transparent;
    background: transparent;
    color: var(--kritisch);
  }
  .freitext {
    width: 100%;
    margin-top: var(--r2);
  }
</style>
