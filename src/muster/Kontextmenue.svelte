<script lang="ts">
  // Kontextmenue — seltene Aktionen eines Bildschirms hinter „⋯“
  // (ux-regeln Regel 4: häufige Aktionen bleiben sichtbar, nur seltene,
  // meist kritische wie „löschen“ wandern hierher).
  //
  // E1, Strang B (18.12.2026): öffnet ein Sheet statt eines Klappmenüs,
  // bei unveränderter Schnittstelle. Ein Klappmenü oben rechts liegt am
  // anderen Ende des Bildschirms als der Daumen; das Sheet bringt die
  // Aktionen nach unten, mit Zeilen ab 52 px (Lastenheft E1).
  //
  // Ein Eintrag mit `kritisch: true` fragt vor dem Ausführen im selben
  // Sheet nach — kein OS-Dialog. Der zweite Tipp auf denselben Eintrag
  // bestätigt. Die Aktion läuft erst, wenn das Sheet zu ist (Sheet.svelte):
  // wer nach „löschen“ zurück navigiert, tut das vom richtigen
  // Verlaufseintrag aus.
  import Sheet from './Sheet.svelte';

  type Eintrag = {
    text: string;
    kritisch?: boolean;
    onWahl: () => void;
  };

  let { eintraege, titel = 'Aktionen' }: { eintraege: Eintrag[]; titel?: string } = $props();

  let offen = $state(false);
  let bestaetigen = $state<number | undefined>(undefined);
  let vorgemerkt: Eintrag | undefined;
  let sheet = $state<Sheet | undefined>();

  function waehlen(index: number, eintrag: Eintrag) {
    if (eintrag.kritisch && bestaetigen !== index) {
      bestaetigen = index;
      return;
    }
    vorgemerkt = eintrag;
    sheet?.schliessen();
  }

  function geschlossen() {
    bestaetigen = undefined;
    const eintrag = vorgemerkt;
    vorgemerkt = undefined;
    eintrag?.onWahl();
  }
</script>

<button type="button" class="ausloeser" aria-label="weitere Aktionen" aria-haspopup="dialog" aria-expanded={offen} onclick={() => (offen = true)}>
  <span aria-hidden="true">⋯</span>
</button>

<Sheet bind:this={sheet} bind:offen {titel} fertigText="abbrechen" onGeschlossen={geschlossen}>
  <div class="liste">
    {#each eintraege as eintrag, index (eintrag.text)}
      <button type="button" class="zeile" class:kritisch={eintrag.kritisch} class:bestaetigen={bestaetigen === index} onclick={() => waehlen(index, eintrag)}>
        {bestaetigen === index ? `„${eintrag.text}“ wirklich? Noch einmal tippen.` : eintrag.text}
      </button>
    {/each}
  </div>
</Sheet>

<style>
  .ausloeser {
    display: grid;
    place-items: center;
    width: var(--tap);
    height: var(--tap);
    border: none;
    border-radius: var(--r-pille);
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-abschnitt);
    line-height: 1;
    cursor: pointer;
  }
  .ausloeser:active,
  :global([data-vorschau='gedrueckt']) .ausloeser {
    background: var(--gedrueckt);
  }
  .liste {
    display: flex;
    flex-direction: column;
  }
  .zeile {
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
  .zeile:first-child {
    border-top: none;
  }
  .zeile:active {
    background: var(--gedrueckt);
  }
  .zeile.kritisch {
    color: var(--kritisch);
  }
  .zeile.bestaetigen {
    padding: 0 var(--r3);
    border-radius: var(--r-feld);
    background: var(--kritisch-flaeche);
    font-weight: var(--gw-stark);
  }
</style>
