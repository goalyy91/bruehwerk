<script lang="ts">
  // Dial-in-Vorschlag als Blatt von unten (Lastenheft E4, 4.1, Mockup
  // `A-E4-Dialin`).
  //
  // 1. „Schaue mir deine letzten Shots an …“ — „Später ansehen“ schließt,
  //    die Anfrage läuft weiter und legt den Vorschlag offen am Shot ab.
  // 2. Diagnose, Änderung groß (`4,00 → 4,10`), Begründung, Sicherheit in
  //    Worten. Kam das Regelwerk, steht „Regelwerk“ dran und warum.
  // 3. „Nicht jetzt“ und „Übernehmen“ gleichwertig, keiner vorbelegt (K12).
  //    Nur ein Handgriff → „Verstanden“.
  // 4. Nach „Übernehmen“ die Bestätigungskarte „Nächster Shot startet mit …“.
  //
  // Jedes Schließen ohne Entscheidung hängt den Vorschlag offen an den Shot;
  // er steht dann beim nächsten Shot dieses Rezepts oben.
  import Sheet from '../../muster/Sheet.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { bestand } from '../bestand.svelte';
  import {
    dialinVorschlagHolen,
    vorschlagAmShotAblegen,
    vorschlagUebernehmen,
    vorschlagAblehnen,
    rueckfallSatz,
    type DialinErgebnis,
  } from '../ki.svelte';
  import { MODELL_INFO, istModell } from '../../domain/ki/modelle';
  import { parameterName, wertText, sicherheitWort, naechsterShotSatz } from '../../domain/ki/dialin';
  import { fuerMuehle } from '../../domain/rezept';
  import type { Shot } from '../../daten/schema';

  let {
    offen = $bindable(false),
    shot,
    /** Ein schon vorhandenes Ergebnis (offener Vorschlag vom letzten Shot) — dann keine Anfrage. */
    vorhanden,
    onEnde,
  }: {
    offen?: boolean;
    shot: Shot;
    vorhanden?: DialinErgebnis;
    onEnde?: (entscheidung: 'uebernommen' | 'abgelehnt' | 'spaeter') => void;
  } = $props();

  let blatt = $state<Sheet | undefined>();
  let ergebnis = $state<DialinErgebnis | undefined>(undefined);
  let entschieden = $state<'uebernommen' | 'abgelehnt' | undefined>(undefined);
  let bestaetigung = $state<string | undefined>(undefined);
  let fuerShot: string | undefined;
  let geschlossen = false;

  const muehle = $derived(bestand.muehleVonShot(shot));
  const skala = $derived(muehle?.skala);

  $effect(() => {
    if (!offen || fuerShot === shot.id) return;
    fuerShot = shot.id;
    geschlossen = false;
    entschieden = undefined;
    bestaetigung = undefined;
    if (vorhanden) {
      ergebnis = vorhanden;
      return;
    }
    ergebnis = undefined;
    const id = shot.id;
    void dialinVorschlagHolen(shot).then(async (e) => {
      if (fuerShot !== id) return;
      ergebnis = e;
      // Schon zu („Später ansehen“)? Dann liegt der Vorschlag am Shot.
      if (geschlossen && e.art === 'vorschlag') await vorschlagAmShotAblegen(id, e);
    });
  });

  function quelleText(e: DialinErgebnis): string {
    if (e.art === 'vorschlag' && e.vorschlag.quelle === 'llm') {
      return e.modell && istModell(e.modell) ? MODELL_INFO[e.modell].name : 'KI';
    }
    return 'Regelwerk';
  }

  const titel = $derived(!ergebnis ? 'Moment' : ergebnis.art === 'vorschlag' ? 'Vorschlag' : 'Kein Vorschlag');
  const nurHandgriff = $derived(ergebnis?.art === 'vorschlag' && ergebnis.vorschlag.aenderungen.length === 0);

  async function uebernehmen() {
    if (ergebnis?.art !== 'vorschlag') return;
    const ok = await vorschlagUebernehmen(shot.id, ergebnis.vorschlag, ergebnis.modell);
    if (!ok) return;
    entschieden = 'uebernommen';
    bestaetigung = naechsterShotSatz(ergebnis.vorschlag, skala);
  }

  async function ablehnen() {
    if (ergebnis?.art !== 'vorschlag') return;
    await vorschlagAblehnen(shot.id, ergebnis.vorschlag, ergebnis.modell);
    entschieden = 'abgelehnt';
    blatt?.schliessen();
  }

  async function beimSchliessen() {
    geschlossen = true;
    if (!entschieden && ergebnis?.art === 'vorschlag' && !vorhanden) await vorschlagAmShotAblegen(shot.id, ergebnis);
    onEnde?.(entschieden ?? 'spaeter');
  }
</script>

<Sheet
  bind:this={blatt}
  bind:offen
  {titel}
  fertigText={entschieden ? 'Fertig' : !ergebnis || ergebnis.art === 'vorschlag' ? 'Später ansehen' : 'Fertig'}
  onGeschlossen={() => void beimSchliessen()}
>
  {#if !ergebnis}
    <p class="laden" role="status">Schaue mir deine letzten Shots an …</p>
  {:else if bestaetigung}
    <div class="karte bestaetigt" role="status">
      <p class="satz">{bestaetigung}</p>
    </div>
  {:else if ergebnis.art === 'keiner'}
    {@const rueckfall = rueckfallSatz(ergebnis.rueckfall)}
    {#if rueckfall}<p class="meta">{rueckfall}</p>{/if}
    <p class="satz">
      {#if ergebnis.grund === 'schon-gezeigt'}
        Das kam beim letzten Mal schon. Wenn es beim nächsten Shot wieder so ist, sag ich's nochmal.
      {:else if ergebnis.grund === 'ohne-netz'}
        Kein Netz, also kein Vorschlag. Was du angetippt hast, bleibt am Shot.
      {:else if ergebnis.grund === 'ausserhalb-messreihe'}
        Der Wert liegt außerhalb von allem, was du bisher gezogen hast. Da rate ich nicht.
      {:else}
        Dazu hab ich keinen Vorschlag. Was du angetippt hast, bleibt am Shot.
      {/if}
    </p>
  {:else}
    {@const v = ergebnis.vorschlag}
    {@const rueckfall = v.quelle === 'regel' ? rueckfallSatz(ergebnis.rueckfall) : undefined}
    <p class="meta">
      <span class="quelle">{quelleText(ergebnis)}</span>{#if rueckfall}<span> · {rueckfall}</span>{/if}
    </p>
    <p class="diagnose">{fuerMuehle(v.diagnose, skala?.typ)}</p>

    {#each v.aenderungen as a (a.parameter)}
      <div class="aenderung">
        <span class="name">{parameterName(a.parameter, skala?.typ)}</span>
        <span class="werte">{wertText(a.parameter, a.alt, skala)} → {wertText(a.parameter, a.neu, skala)}</span>
      </div>
    {/each}

    {#if v.handgriff}<p class="satz handgriff">{v.handgriff}</p>{/if}
    {#if v.begruendung}<p class="satz">{fuerMuehle(v.begruendung, skala?.typ)}</p>{/if}
    {#if sicherheitWort(v.sicherheit)}<p class="meta">{sicherheitWort(v.sicherheit)}</p>{/if}

    {#if entschieden !== 'abgelehnt'}
      <!-- K12: zwei gleichwertige Knöpfe, keiner hervorgehoben oder vorbelegt. -->
      <div class="knopfreihe">
        {#if nurHandgriff}
          <Knopf stufe="sekundaer" onKlick={() => void ablehnen()}>Verstanden</Knopf>
        {:else}
          <Knopf stufe="sekundaer" onKlick={() => void ablehnen()}>Nicht jetzt</Knopf>
          <Knopf stufe="sekundaer" onKlick={() => void uebernehmen()}>Übernehmen</Knopf>
        {/if}
      </div>
    {/if}
  {/if}
</Sheet>

<style>
  .laden {
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--gedaempft);
    margin: var(--r4) 0;
  }
  .meta {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r2);
  }
  .quelle {
    font-weight: 600;
  }
  .diagnose {
    font-family: var(--schrift-serif);
    font-size: var(--fs-name);
    color: var(--tinte);
    margin: 0 0 var(--r4);
  }
  .aenderung {
    display: flex;
    flex-direction: column;
    gap: var(--r1);
    margin: 0 0 var(--r4);
  }
  .name {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  .werte {
    font-size: var(--fs-urteil);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
  }
  .satz {
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--satz);
    margin: 0 0 var(--r3);
  }
  .handgriff {
    color: var(--tinte);
  }
  .karte {
    background: var(--grund);
    border-radius: var(--r-karte);
    padding: var(--r4);
    margin: var(--r3) 0;
  }
  .knopfreihe {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r3);
    margin-top: var(--r4);
  }
  .knopfreihe :global(:only-child) {
    grid-column: 1 / -1;
  }
</style>
