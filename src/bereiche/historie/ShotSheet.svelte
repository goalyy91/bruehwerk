<script lang="ts">
  // Shot-Sheet — E3 (Lastenheft E2+E3, Audit F-09, F-10). Aus der Historie
  // heraus: Urteil setzen (auch zurueck auf „offen“), Messwerte korrigieren,
  // Shot loeschen. Alles ohne den Bildschirm zu wechseln; Diagnose und
  // Verkostung bleiben auf dem Shotblatt, einen Tap weiter („Details“).
  //
  // Korrigiert wird im Entwurf und beim Schliessen geschrieben — einmal, mit
  // Spur (shotAktionen.ts::shotKorrigieren). Das Urteil dagegen gilt sofort:
  // es ist eine einzelne Wahl, kein Wert, den man in Schritten einstellt.
  import { untrack } from 'svelte';
  import { bestand, schreiben } from '../bestand.svelte';
  import { shotKorrigieren, shotLoeschen, sternUmschalten, sternGesperrt } from '../shotAktionen';
  import { hatStern, urteilStufe } from '../../domain/tasting';
  import SternKnopf from '../../muster/SternKnopf.svelte';
  import { aufStufe, naechsteStufe } from '../../domain/mahlskala';
  import { mahlLabel, mahlStellen, mahlText } from '../../domain/rezept';
  import { mitEinheit } from '../../domain/zahl';
  import Sheet from '../../muster/Sheet.svelte';
  import Segment from '../../muster/Segment.svelte';
  import Stepper from '../../muster/Stepper.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import type { Shot, Urteil, ZielWerte } from '../../daten/schema';

  let {
    shotId,
    offen = $bindable(false),
    onDetails,
  }: { shotId: string; offen?: boolean; onDetails: (shotId: string) => void } = $props();

  const shot = $derived(bestand.shots.find((s) => s.id === shotId));
  const muehle = $derived(shot ? bestand.muehleVonShot(shot) : undefined);
  const profil = $derived(shot ? bestand.profile.find((p) => p.id === shot.profilId) : undefined);
  const bruehgeraet = $derived(profil ? bestand.bruehgeraetVonProfil(profil) : undefined);

  let entwurf = $state<ZielWerte | undefined>(untrack(() => (shot ? { ...shot.ist } : undefined)));
  let fehler = $state('');

  // E4 (Lastenheft 5): zwei Urteile plus „offen“; der Stern ist ein eigener Schalter.
  const URTEILE: { wert: Urteil; label: string }[] = [
    { wert: 'offen', label: 'offen' },
    { wert: 'daneben', label: 'Daneben' },
    { wert: 'okay', label: 'Passt' },
  ];
  const urteilWert = $derived(!shot || shot.urteil === 'offen' || shot.urteil === 'daneben' ? (shot?.urteil ?? 'offen') : 'okay');

  async function urteilSetzen(urteil: string) {
    if (!shot) return;
    try {
      // Ein alter Shot mit 'sehr gut' behaelt seinen Stern, wenn er „Passt“ bleibt.
      const stern = urteil === 'okay' && hatStern(shot) ? true : shot.stern;
      await schreiben('shot', { ...shot, urteil: urteil as Urteil, ...(stern ? { stern } : {}) });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  function geaendert(a: ZielWerte, b: ZielWerte): boolean {
    const felder = ['input', 'mg', 'output', 'pre', 'zeit', 'kt', 'temperatur', 'rpm'] as const;
    return felder.some((f) => a[f] !== b[f]);
  }

  async function beimSchliessen() {
    if (!shot || !entwurf || !geaendert(entwurf, shot.ist)) return;
    try {
      await shotKorrigieren(shot as Shot, $state.snapshot(entwurf));
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  function loeschen() {
    const id = shotId;
    offen = false;
    void shotLoeschen(id);
  }

  /**
   * E5c (Julian 20.12.: „Diagnose oder Verkostung führt zurück in die
   * Historie“): erst das Sheet zu — samt seinem Verlaufseintrag —, dann
   * navigieren. Vorher lief onDetails sofort, und das verspätete
   * history.back() des Sheets nahm den neuen Bildschirm gleich wieder weg.
   */
  let blatt = $state<Sheet | undefined>();
  let detailsVorgemerkt: string | undefined;
  function details() {
    detailsVorgemerkt = shotId;
    blatt?.schliessen();
  }
  function geschlossen() {
    void beimSchliessen();
    const id = detailsVorgemerkt;
    detailsVorgemerkt = undefined;
    if (id) onDetails(id);
  }

  function datumZeit(ts: number): string {
    const d = new Date(ts);
    return `${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
  }

  /** „Bearbeitet am 18.12., 21:40 · ursprünglich 36 g · 28 s · 2,55“ */
  const spur = $derived.by(() => {
    if (!shot?.bearbeitet) return undefined;
    const u = shot.bearbeitet.urspruenglich;
    const teile = [mitEinheit(u.output, 'g', { stellen: 1 }), mitEinheit(u.zeit, 's', { stellen: 0 }), mahlText(u.mg, muehle?.skala, true)];
    return `Bearbeitet am ${datumZeit(shot.bearbeitet.am)} · ursprünglich ${teile.join(' · ')}`;
  });

  const zeitLabel = $derived(bruehgeraet?.fuehrungswert === 'durchlaufzeit' ? 'Durchlaufzeit' : 'Zeit');
</script>

<Sheet bind:this={blatt} bind:offen titel="Shot" fertigText="Fertig" onGeschlossen={geschlossen}>
  {#if shot && entwurf}
    <div class="sheet-inhalt">
      <!-- E5c: Stern wie im Shot-Blatt — Knopf oben rechts, Marke unter dem Titel. -->
      <div class="kopf">
        <div class="namen">
          <p class="name">{bestand.kaffees.find((k) => k.id === shot.kaffeeId)?.name ?? 'Shot'}</p>
          <p class="meta">{profil ? bestand.rezeptName(profil) : ''} · {datumZeit(shot.ts)}</p>
          {#if hatStern(shot) && urteilStufe(shot.urteil) === 'okay'}<p class="marke">★ Bester bisher</p>{/if}
        </div>
        <SternKnopf
          an={hatStern(shot) && urteilStufe(shot.urteil) === 'okay'}
          gesperrt={urteilStufe(shot.urteil) !== 'okay'}
          onWahl={(an) => void sternUmschalten(shot.id, an)}
          onGesperrt={sternGesperrt}
        />
      </div>

      <div class="block">
        <h2>Urteil</h2>
        <Segment optionen={URTEILE} wert={urteilWert} onWahl={(w) => void urteilSetzen(w)} />
      </div>

      <div class="block">
        <h2>Werte</h2>
        <div class="stepper-liste">
          <div class="wert-zeile">
            <span class="wert-label" aria-hidden="true">Output</span>
            <Stepper label="Output" wert={entwurf.output} schritt={0.1} stellen={1} min={0} einheit="g" onAendern={(w) => (entwurf!.output = w)} />
          </div>
          {#if entwurf.pre !== undefined || bruehgeraet?.typ === 'espresso'}
            <div class="wert-zeile">
              <span class="wert-label" aria-hidden="true">Preinfusion</span>
              <Stepper label="Preinfusion" wert={entwurf.pre ?? null} schritt={1} stellen={0} min={0} einheit="s" onAendern={(w) => (entwurf!.pre = w)} />
            </div>
          {/if}
          <div class="wert-zeile">
            <span class="wert-label" aria-hidden="true">{zeitLabel}</span>
            <Stepper label={zeitLabel} wert={entwurf.zeit} schritt={1} stellen={0} min={0} einheit="s" onAendern={(w) => (entwurf!.zeit = w)} />
          </div>
          <div class="wert-zeile">
            <span class="wert-label" aria-hidden="true">Input</span>
            <Stepper label="Input" wert={entwurf.input} schritt={0.1} stellen={1} min={0.1} einheit="g" onAendern={(w) => (entwurf!.input = w)} />
          </div>
          <div class="wert-zeile">
            <span class="wert-label" aria-hidden="true">{mahlLabel(muehle?.skala.typ)}</span>
            <Stepper
              label={mahlLabel(muehle?.skala.typ)}
              wert={entwurf.mg}
              schritt={muehle?.skala.schritt ?? 1}
              stellen={mahlStellen(muehle?.skala)}
              min={muehle?.skala.min}
              max={muehle?.skala.max}
              weiter={(w, r) => naechsteStufe(w, r, muehle?.skala)}
              runden={(w) => aufStufe(w, muehle?.skala)}
              onAendern={(w) => (entwurf!.mg = w)}
            />
          </div>
          {#if bruehgeraet?.typ === 'pourover'}
            <div class="wert-zeile">
              <span class="wert-label" aria-hidden="true">Temperatur</span>
              <Stepper label="Temperatur" wert={entwurf.temperatur ?? null} schritt={1} stellen={0} min={0} max={100} startwert={94} einheit="°C" onAendern={(w) => (entwurf!.temperatur = w)} />
            </div>
          {/if}
        </div>
        {#if spur}<p class="spur">{spur}</p>{/if}
      </div>

      {#if fehler}<p class="fehler">Nicht gespeichert: {fehler}</p>{/if}

      <Blattliste>
        <button type="button" class="details-zeile" onclick={details}>
          <span>Diagnose und Verkostung</span>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
      </Blattliste>

      <div class="loeschen">
        <Knopf stufe="kritisch" onKlick={loeschen}>Shot löschen</Knopf>
      </div>
    </div>
  {/if}
</Sheet>

<style>
  .sheet-inhalt {
    display: flex;
    flex-direction: column;
    gap: var(--r4);
  }
  .name {
    font-family: var(--schrift);
    font-size: var(--fs-name);
    color: var(--tinte);
    margin: 0;
  }
  .meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: var(--r1) 0 0;
  }
  .kopf {
    display: flex;
    align-items: flex-start;
    gap: var(--r3);
  }
  .namen {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .marke {
    margin: var(--r1) 0 0;
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
    color: var(--akzent);
  }
  h2 {
    margin: 0 0 var(--r-kachelabstand);
  }
  .stepper-liste {
    display: flex;
    flex-direction: column;
    gap: var(--r3);
  }
  .wert-zeile {
    display: grid;
    grid-template-columns: 7.5em 1fr;
    align-items: center;
    gap: var(--r3);
  }
  .wert-label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    color: var(--satz);
  }
  .spur {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: var(--r3) 0 0;
  }
  .details-zeile {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--zeile);
    border: none;
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-bedienwort);
    text-align: left;
    cursor: pointer;
  }
  .chevron {
    color: var(--gedaempft);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
  }
</style>
