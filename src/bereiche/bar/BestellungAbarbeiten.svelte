<script lang="ts">
  // Abarbeiten — Paket 06, Etappe F. Eine Flaeche je Durchgang, in
  // derselben Form wie der Alltagspfad (konzept.md:719-723): Ziel im
  // Gruppenkopf, Fuehrungswert gross, Einstellwerte darunter. Kein Urteil
  // (K57 K58) — der Shot bekommt das Urteil 'offen' (E3, Audit F-10) und
  // wird nachtraeglich in der Historie bewertet: dort steht er unter
  // „Noch offen“. Vorher war es 'okay' als Platzhalter — der sah aus wie
  // eine Bewertung und zog jede Auswertung Richtung Mitte.
  //
  // Abgehakt wird nur auf Durchgangsebene (K2 K37). "danach" ist eine
  // ruhige Liste, "erledigt" eine Falte — kein eigenes Muster dafuer noetig,
  // Ablaufliste.svelte passt strukturell nicht (ihr Abhaken ist rein lokal,
  // ohne Rueckmeldung nach aussen, siehe Kommentar dort).

  import { bestand, schreiben, chargeStatusAktualisieren } from '../bestand.svelte';
  import { neueId } from '../../daten/id';
  import { quittieren } from '../shotAktionen';
  import { mahlLabel } from '../../domain/rezept';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Parameterkachel from '../../muster/Parameterkachel.svelte';
  import Werteliste from '../../muster/Werteliste.svelte';
  import Gussplanansicht from '../../muster/Gussplanansicht.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import type { Shot } from '../../daten/schema';

  let { onZurueck, onAbgeschlossen }: { onZurueck: () => void; onAbgeschlossen: () => void } = $props();

  const bestellung = $derived(bestand.offeneBestellung());
  const geordnet = $derived(
    bestellung
      ? bestellung.durchgangIds.map((id) => bestand.durchgaenge.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d)
      : [],
  );
  const offene = $derived(geordnet.filter((d) => !d.erledigt));
  const erledigte = $derived(geordnet.filter((d) => d.erledigt));
  const aktiv = $derived(offene[0]);

  function kaffeeName(id: string): string {
    return bestand.kaffees.find((k) => k.id === id)?.name ?? 'unbekannt';
  }
  function getraenkNamen(positionIds: readonly string[]): string {
    return positionIds
      .map((id) => bestand.positionen.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => !!p)
      .map((p) => bestand.getraenke.find((g) => g.id === p.getraenkId)?.name ?? '?')
      .join(' + ');
  }

  const profil = $derived(aktiv ? bestand.profile.find((p) => p.id === aktiv.profilId) : undefined);
  const bruehgeraet = $derived(profil ? bestand.bruehgeraetVonProfil(profil) : undefined);
  const muehle = $derived(profil ? bestand.muehleVonProfil(profil) : undefined);
  // Backlog 2026-09-14: fehlte beim Abarbeiten komplett — K34 "Gussplan im
  // Zubereitungsweg ansehbar". Dieselbe Ableitung wie ShotErfassung.svelte.
  const gussplan = $derived(bestand.gusslpaene.find((g) => g.id === profil?.gussplanId));

  let input = $state(0);
  let mg = $state(0);
  let rpm = $state<number | undefined>(undefined);
  let kt = $state<number | undefined>(undefined);
  let output = $state(0);
  let pre = $state<number | undefined>(undefined);
  let zeit = $state(0);

  let vorherigerDurchgangId: string | undefined;
  $effect(() => {
    if (!aktiv || aktiv.id === vorherigerDurchgangId || !profil) return;
    vorherigerDurchgangId = aktiv.id;
    input = profil.ziel.input;
    mg = profil.ziel.mg;
    rpm = profil.ziel.rpm;
    kt = profil.ziel.kt;
    output = profil.ziel.output;
    pre = profil.ziel.pre;
    zeit = profil.ziel.zeit;
  });

  let erledigtFalteOffen = $state(false);
  let fehler = $state('');

  async function weiter() {
    if (!aktiv || !profil) return;
    fehler = '';
    const portionen = Math.min(3, Math.max(1, aktiv.positionIds.length)) as 1 | 2 | 3;
    const shot: Shot = {
      id: neueId(),
      ts: Date.now(),
      kaffeeId: aktiv.kaffeeId,
      chargeId: aktiv.chargeId,
      profilId: aktiv.profilId,
      setupId: profil.setupId,
      muehleId: muehle?.id,
      ist: { input, mg, rpm, kt, output, pre, zeit },
      istHerkunft: {},
      portionen,
      // K57/K58 — kein Urteil in der Bestellung: 'offen' bis zur Historie (F-10).
      urteil: 'offen',
      befunde: [],
    };
    try {
      await schreiben('shot', shot);
      // FIFO-Chargenrotation (Rückmeldung 2026-09-04) — siehe ShotErfassung.svelte.
      await chargeStatusAktualisieren(aktiv.kaffeeId, profil.ziel.input);
      const durchgang = { ...aktiv };
      await schreiben('durchgang', { ...durchgang, shotId: shot.id, erledigt: true });
      // F-16: Quittung. Rueckgaengig nimmt den Shot und das Abhaken zurueck.
      quittieren(shot, () => void schreiben('durchgang', durchgang).catch(() => undefined));
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  /**
   * Abbrechen statt Abschliessen: eine Bestellung, die liegen bleibt, war
   * vorher nur loszuwerden, indem man sie abschloss — was behauptet haette,
   * sie sei gemacht worden. Bereits geloggte Shots bleiben unberuehrt.
   * Zweiter Tap bestaetigt, wie in Kontextmenue.svelte.
   */
  let abbrechenBestaetigen = $state(false);

  async function bestellungAbbrechen() {
    if (!bestellung) return;
    if (!abbrechenBestaetigen) {
      abbrechenBestaetigen = true;
      return;
    }
    abbrechenBestaetigen = false;
    fehler = '';
    try {
      await schreiben('bestellung', { ...bestellung, status: 'abgebrochen' });
      onAbgeschlossen();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  async function bestellungAbschliessen() {
    if (!bestellung) return;
    fehler = '';
    try {
      await schreiben('bestellung', { ...bestellung, status: 'abgeschlossen' });
      onAbgeschlossen();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<Kopfzeile titel="Abarbeiten" {onZurueck} />

{#if !bestellung}
  <p class="hinweis">Keine offene Bestellung.</p>
{:else}
  {#if erledigte.length > 0}
    <button type="button" class="falte" onclick={() => (erledigtFalteOffen = !erledigtFalteOffen)}>
      erledigt · {erledigte.length}
    </button>
    {#if erledigtFalteOffen}
      <div class="kartenblock">
        <Blattliste>
        {#each erledigte as d (d.id)}
          <p class="erledigt-zeile">{kaffeeName(d.kaffeeId)} · {getraenkNamen(d.positionIds)}</p>
        {/each}
      </Blattliste>
      </div>
    {/if}
  {/if}

  {#if aktiv && profil}
    <!-- Etappe 9, Block C: Getraenkename ist die Ueberschrift, nicht der
         Kaffeename. Beim Abarbeiten lautet die Frage "welche Tasse mache ich
         gerade" — das Getraenk ist die Entscheidung, Bohne und Profil sind
         die Begleitumstaende. Vorher stand das Getraenk klein und gedaempft
         in der Meta-Zeile und war zwischen zwei Tassen leicht zu uebersehen.
         Bei einem Doppelbezug nennt getraenkNamen() beide, mit "+" verbunden. -->
    <h1>{getraenkNamen(aktiv.positionIds)}</h1>
    <p class="meta">{kaffeeName(aktiv.kaffeeId)} · {bestand.rezeptName(profil)}</p>

    {#if bruehgeraet?.typ === 'pourover' && gussplan}
      <!-- K34: Gussplan ist im Zubereitungsweg ansehbar, nur lesend — vor
           den Einstellwerten, wie beim Alltagspfad (ShotErfassung.svelte). -->
      <div class="block">
        <Gussplanansicht bausteine={gussplan.bausteine} lesart={gussplan.lesart} />
      </div>
    {/if}

    <div class="block">
      <h2>Ziel</h2>
      <div class="parameter-raster">
        <Parameterkachel symbol="input" label="Input" wert={input} einheit="g" onAendern={(w) => (input = w)} />
        <Parameterkachel
          symbol="mahlgrad"
          label={mahlLabel(muehle?.skala.typ)}
          wert={mg}
          einheit={muehle?.skala.typ === 'klicks' ? 'Klicks' : undefined}
          onAendern={(w) => (mg = w)}
        />
        {#if muehle?.rpmEinstellbar}
          <Parameterkachel symbol="drehzahl" label="Drehzahl" wert={rpm ?? ''} einheit="rpm" onAendern={(w) => (rpm = w)} />
        {/if}
        {#if bruehgeraet?.ktEinstellbar}
          <Parameterkachel symbol="kessel" label="Kessel" wert={kt ?? ''} einheit="°C" onAendern={(w) => (kt = w)} />
        {/if}
      </div>
    </div>

    <div class="block">
      <h2>Ergebnis</h2>
      <Werteliste
        zeilen={[
          { label: 'Output', wert: output, einheit: 'g', onAendern: (w) => (output = w) },
          // Preinfusion nur am Siebtraeger (Rueckmeldung 2026-09-08, siehe
          // ShotErfassung.svelte) — am V60/Moka/Cold Brew gibt es keine, das
          // Feld stand hier bisher trotzdem immer da.
          ...(bruehgeraet?.typ === 'espresso'
            ? [{ label: 'Preinfusion', wert: pre ?? 0, einheit: 's', onAendern: (w: number) => (pre = w) }]
            : []),
          {
            label: bruehgeraet?.fuehrungswert === 'durchlaufzeit' ? 'Durchlaufzeit' : 'Zeit',
            wert: zeit,
            einheit: 's',
            onAendern: (w) => (zeit = w),
          },
        ]}
      />
    </div>

    {#if fehler}<p class="fehler">{fehler}</p>{/if}

    <div class="knopfreihe">
      <Knopf stufe="primaer" onKlick={weiter}>weiter · {offene[1] ? getraenkNamen(offene[1].positionIds) : 'fertig'}</Knopf>
      <Knopf stufe="still" onKlick={() => void bestellungAbbrechen()}>
        {abbrechenBestaetigen ? 'Bestellung wirklich verwerfen?' : 'Bestellung abbrechen'}
      </Knopf>
    </div>

    {#if offene.length > 1}
      <div class="block danach">
        <h2>Danach</h2>
        {#each offene.slice(1) as d (d.id)}
          <p class="danach-zeile">{kaffeeName(d.kaffeeId)} · {getraenkNamen(d.positionIds)}</p>
        {/each}
      </div>
    {/if}
  {:else}
    <p class="fertig-text">Alle Durchgänge erledigt.</p>
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
    <div class="knopfreihe">
      <Knopf stufe="primaer" onKlick={bestellungAbschliessen}>Bestellung abschließen</Knopf>
    </div>
  {/if}
{/if}

<style>
  h1 {
    font-size: var(--fs-objekt);
    font-weight: var(--gw-text);
    letter-spacing: -0.01em;
    margin: 0;
  }
  .meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r5);
  }
  .block {
    margin-bottom: var(--r5);
  }
  .parameter-raster {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r2);
  }
  .falte {
    width: 100%;
    min-height: 48px;
    border: none;
    background: var(--vertiefung);
    border-radius: var(--r-wertfeld);
    /* Antippbare Falte in Meta-Größe auf der tieferen Vertiefung —
       --gedaempft käme dort nur auf 2,38:1. */
    color: var(--gedaempft-tief);
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    text-align: left;
    padding: 0 var(--r3);
    cursor: pointer;
    margin-bottom: var(--r3);
  }
  /* Nur noch der Abstand — Fläche, Radius, Schatten und die Haarlinien
     zwischen den Zeilen kommen aus muster/Blattliste.svelte. Die lokale
     .panel-Kopie ist entfallen (tests/bildsprache.test.ts). */
  .kartenblock {
    margin-bottom: var(--r5);
  }
  .erledigt-zeile,
  .danach-zeile {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 4px 0;
  }
  .fertig-text {
    font-size: var(--fs-objekt);
    color: var(--tinte);
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-satz);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-bottom: var(--r3);
  }
  .knopfreihe {
    margin-top: var(--r4);
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
</style>
