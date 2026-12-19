<script lang="ts">
  // Historie — Paket 05, seit E3 (Lastenheft E2+E3, Audit F-09, F-10) der
  // Ort, an dem nachgetragen wird: Segment „Alle / Noch offen (n)“, Zeilen
  // nach Tagen, Tippen oeffnet das Shot-Sheet (Urteil, Korrektur, Loeschen).
  // Seit K57 der einzige Ort, an dem bewertet wird — die Shots aus einer
  // Bestellung stehen hier unter „Noch offen“, bis sie ein Urteil haben.

  import { bestand } from '../bestand.svelte';
  import { zaehlform } from '../../domain/bestand';
  import { BRUEHTYP_LABEL, mahlText, zeitText } from '../../domain/rezept';
  import { mitEinheit } from '../../domain/zahl';
  import { berechneGesamt, hatStern } from '../../domain/tasting';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Suchfeld from '../../muster/Suchfeld.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Segment from '../../muster/Segment.svelte';
  import ShotSheet from './ShotSheet.svelte';
  import type { Shot } from '../../daten/schema';

  let { onOeffnen }: { onOeffnen: (shotId: string) => void } = $props();

  let suchtext = $state('');
  let ansicht = $state<'alle' | 'offen'>('alle');
  // Rueckmeldung 2026-09-11: wer gezielt seine Verkostungen durchgehen will,
  // soll nicht jeden Shot einzeln oeffnen muessen.
  let nurMitVerkostung = $state(false);
  function hatVerkostung(shotId: string): boolean {
    return bestand.tastings.some((t) => t.shotId === shotId);
  }

  function kaffeeName(kaffeeId: string): string {
    return bestand.kaffees.find((k) => k.id === kaffeeId)?.name ?? 'unbekannter Kaffee';
  }

  /**
   * Getraenk: aus der Bestellung, wenn der Shot dort entstand (Durchgang →
   * Position → Getraenk), sonst das Rezept, auf das er geloggt wurde.
   */
  function getraenkName(shot: Shot): string {
    const durchgang = bestand.durchgaenge.find((d) => d.shotId === shot.id);
    if (durchgang) {
      const namen = [
        ...new Set(
          durchgang.positionIds
            .map((pid) => bestand.positionen.find((p) => p.id === pid)?.getraenkId)
            .map((gid) => bestand.getraenke.find((g) => g.id === gid)?.name)
            .filter((n): n is string => !!n),
        ),
      ];
      if (namen.length > 0) return namen.join(' + ');
    }
    // Sonst: die Variante beim Namen, das Hauptrezept bei seiner Art
    // („Espresso“, „Pour Over“) — der volle Zubereitungsname mit Geraeten
    // waere hier zu lang und steht im Shot-Sheet.
    const profil = bestand.profile.find((p) => p.id === shot.profilId);
    if (!profil) return 'Shot';
    if (profil.name) return profil.name;
    const typ = bestand.bruehgeraetVonProfil(profil)?.typ;
    return typ ? BRUEHTYP_LABEL[typ] : bestand.rezeptName(profil);
  }

  function werte(shot: Shot): string {
    const skala = bestand.muehleVonShot(shot)?.skala;
    return [mitEinheit(shot.ist.output, 'g', { stellen: 1 }), zeitText(shot.ist.zeit), mahlText(shot.ist.mg, skala, true)].join(' · ');
  }

  function uhrzeit(ts: number): string {
    return new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }

  /** E4: zwei Urteile, „Daneben“ und „Passt“; alte 'sehr gut'/'referenz' sind „Passt“ mit Stern. */
  function urteilKlasse(urteil: Shot['urteil']): string {
    return urteil === 'daneben' || urteil === 'offen' ? urteil : 'okay';
  }

  const anzahlOffen = $derived(bestand.shots.filter((s) => s.urteil === 'offen').length);

  const gefiltert = $derived(
    [...bestand.shots]
      .filter((s) => ansicht === 'alle' || s.urteil === 'offen')
      .filter((s) => kaffeeName(s.kaffeeId).toLowerCase().includes(suchtext.trim().toLowerCase()))
      .filter((s) => !nurMitVerkostung || hatVerkostung(s.id))
      .sort((a, b) => b.ts - a.ts),
  );

  type Tag = { label: string; shots: typeof gefiltert };
  const tage = $derived.by(() => {
    const gruppen: Tag[] = [];
    for (const shot of gefiltert) {
      const label = new Date(shot.ts).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' });
      const letzte = gruppen[gruppen.length - 1];
      if (letzte && letzte.label === label) letzte.shots.push(shot);
      else gruppen.push({ label, shots: [shot] });
    }
    return gruppen;
  });

  let sheetShotId = $state<string | undefined>(undefined);
  let sheetOffen = $state(false);
  function oeffnen(shotId: string) {
    sheetShotId = shotId;
    sheetOffen = true;
  }
</script>

<Kopfzeile titel="Historie" gross />

<div class="segmentzeile">
  <Segment
    optionen={[
      { wert: 'alle', label: 'Alle' },
      { wert: 'offen', label: `Noch offen (${anzahlOffen})` },
    ]}
    wert={ansicht}
    onWahl={(w) => (ansicht = w as 'alle' | 'offen')}
  />
</div>
<div class="suchzeile">
  <Suchfeld wert={suchtext} onWert={(w) => (suchtext = w)} platzhalter="Kaffee suchen …" />
</div>
<div class="filterzeile">
  <Schalter label="nur mit Verkostung" an={nurMitVerkostung} onWahl={(a) => (nurMitVerkostung = a)} />
</div>

<p class="zaehlung">{zaehlform(gefiltert.length, bestand.shots.length, 'Shot')}</p>

{#if !bestand.geladen}
  <p class="hinweis">Lädt …</p>
{:else if gefiltert.length === 0}
  <p class="hinweis">
    {#if bestand.shots.length === 0}
      Noch kein Shot geloggt.
    {:else if ansicht === 'offen' && anzahlOffen === 0}
      Nichts offen — jeder Shot hat ein Urteil.
    {:else}
      Kein Shot passt zur Suche.
    {/if}
  </p>
{:else}
  {#each tage as tag, i (i)}
    <h2>{tag.label}</h2>
    <Blattliste>
      {#each tag.shots as shot (shot.id)}
        <button type="button" class="zeile" onclick={() => oeffnen(shot.id)}>
          <span class="zeit">{uhrzeit(shot.ts)}</span>
          <span class="haupt">
            <span class="name">{getraenkName(shot)} · {kaffeeName(shot.kaffeeId)}</span>
            <span class="meta">{werte(shot)}</span>
          </span>
          <span class="urteil {urteilKlasse(shot.urteil)}">
            <span class="punkt" aria-hidden="true"></span>{berechneGesamt(shot.urteil)}{#if hatStern(shot)}<span class="stern" aria-label=", bester bisher">★</span>{/if}
          </span>
        </button>
      {/each}
    </Blattliste>
  {/each}
{/if}

{#if sheetShotId}
  {#key sheetShotId}
    <ShotSheet shotId={sheetShotId} bind:offen={sheetOffen} onDetails={onOeffnen} />
  {/key}
{/if}

<style>
  .segmentzeile,
  .suchzeile {
    margin-bottom: var(--r3);
  }
  .filterzeile {
    margin-bottom: var(--r4);
  }
  .zaehlung {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
    margin: 0 0 var(--r4);
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-satz);
  }
  h2 {
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    color: var(--gedaempft);
    font-weight: var(--gw-stark);
    margin: var(--r5) 0 var(--r-kachelabstand);
  }
  h2:first-of-type {
    margin-top: 0;
  }
  .zeile {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    min-height: var(--zeile);
    padding: var(--r2) 0;
    border: none;
    background: transparent;
    /* Serif bewusst: die Zeile traegt einen Kaffeenamen. */
    font-family: var(--schrift);
    text-align: left;
    cursor: pointer;
  }
  .zeit {
    flex: none;
    min-width: 3.2em;
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    font-variant-numeric: tabular-nums;
  }
  .haupt {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .name {
    font-size: var(--fs-bedienwort);
    color: var(--tinte);
  }
  .meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  /* Urteil als farbige Marke: Punkt in der Farbe der Bedeutung (wie
     Urteil.svelte), Wort daneben — die Farbe allein traegt nie die Aussage.
     „offen“ ist ein leerer Ring: noch nichts gesagt. */
  .urteil {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: var(--r1);
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--satz);
  }
  .punkt {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: currentColor;
  }
  .urteil.daneben .punkt {
    background: var(--kritisch);
  }
  .urteil.okay .punkt {
    background: var(--gut);
  }
  .stern {
    color: var(--akzent);
  }
  .urteil.offen {
    color: var(--gedaempft);
  }
  .urteil.offen .punkt {
    background: transparent;
    border: 1.5px solid var(--gedaempft);
  }
</style>
