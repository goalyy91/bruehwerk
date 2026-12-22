<script lang="ts">
  // Startbildschirm „Mein nächster Kaffee“ (E5, Lastenheft 4.1; Kachel in E7
  // kompakter). Standard seit E5; umschaltbar in den Einstellungen.
  //
  // Schlägt das wahrscheinlichste Getränk mit Bohne vor: Reihenfolge aus dem
  // Decay-Ranking (K12/K25), Bohne nach der einen Regel aus vorschlag.ts.
  // Die Karte zeigt die eingestellten Werte des Rezepts und fragt „Gemacht?
  // Wie war er?“:
  //   - „Passt“ bucht den Shot direkt mit den Rezeptwerten (vorausgefüllt,
  //     keine Messung) — App auf, „Passt“, fertig. Quittung, Stern und
  //     Rückgängig stehen in der Kachel, ohne Snackbar (E7).
  //   - „Daneben“ bucht ihn ebenso und führt in den Dial-in (Historie) —
  //     dort ist die Kachel nicht mehr zu sehen, deshalb quittiert die Snackbar.
  //   - Der Stift oben rechts öffnet die Erfassung, wenn man gemessen hat.
  //   - Die Bohnenzeile öffnet die passenden Bohnen. Eine Wahl ändert nur,
  //     was die Kachel zeigt; gebucht wird erst mit dem Urteil.
  // Darunter „Anderes Getränk“ (zugeklappt) und „Für mehrere“ in einer
  // Zeile, die aufgeklappten Chips in voller Breite. Die Reihenfolge wird
  // beim Aufklappen festgehalten — unter dem Finger sortiert sich nichts um.
  // Der Zwei-Tap-Pfad (App auf → „Passt“) bleibt unberührt.
  import { bestand } from '../bestand.svelte';
  import { bohneFuer, neuePackungHinweis, offenePackung, passendeBohnen, rangierteGetraenke } from '../vorschlag';
  import { naechsteKandidaten, type NaechsterKandidat } from '../../domain/start';
  import { altersTage } from '../../domain/vorrat';
  import { mahlLabel, mahlText } from '../../domain/rezept';
  import { hatStern } from '../../domain/tasting';
  import { zahl } from '../../domain/zahl';
  import { quittieren, shotEntfernen, shotMitRezeptwerten, sternSetzen } from '../shotAktionen';
  import Urteil from '../../muster/Urteil.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import BearbeitenKnopf from '../../muster/BearbeitenKnopf.svelte';
  import Auswahlchips from '../../muster/Auswahlchips.svelte';
  import Sheet from '../../muster/Sheet.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import Schnellweg from './Schnellweg.svelte';

  let {
    onOeffnenShot,
    onOeffnenHistorieShot,
    onOeffnenKaffee,
    onFuerMehrere,
  }: {
    onOeffnenShot: (kaffeeId: string, profilId: string, getraenkId: string) => void;
    onOeffnenHistorieShot: (shotId: string) => void;
    onOeffnenKaffee: (kaffeeId: string) => void;
    onFuerMehrere: () => void;
  } = $props();

  let schnellweg = $state<Schnellweg | undefined>();

  const rangiert = $derived(rangierteGetraenke());
  const kandidaten = $derived(naechsteKandidaten(rangiert, (id) => bohneFuer(id), 4));

  let gewaehltId = $state<string | undefined>(undefined);
  /** Von Hand gewählte Bohne je Getränk, solange der Bildschirm offen ist. */
  let gewaehlteBohne = $state<Record<string, string>>({});

  const aktuell = $derived.by((): NaechsterKandidat | undefined => {
    const id = gewaehltId && rangiert.some((g) => g.id === gewaehltId) ? gewaehltId : kandidaten[0]?.getraenkId;
    return id ? { getraenkId: id, kaffeeId: gewaehlteBohne[id] ?? bohneFuer(id) } : undefined;
  });

  // ---- Anderes Getränk ------------------------------------------------------
  let anderesOffen = $state(false);
  let alleOffen = $state(false);
  let alleBlatt = $state<Sheet | undefined>();
  let vorgemerkt: string | undefined;
  /** Beim Öffnen festgehalten: die üblichen Kandidaten bzw. alle Getränke. */
  let chipIds = $state<readonly string[]>([]);
  let alleIds = $state<readonly string[]>([]);
  const ALLE = '__alle';
  const chipOptionen = $derived([...chipIds.map((id) => ({ wert: id, label: getraenkName(id) })), { wert: ALLE, label: 'Alle Getränke …' }]);
  function anderesUmschalten() {
    if (!anderesOffen) chipIds = [...new Set([...kandidaten.map((k) => k.getraenkId), ...(aktuell ? [aktuell.getraenkId] : [])])];
    anderesOffen = !anderesOffen;
  }
  function chipWahl(w: string[]) {
    const id = w[0];
    if (id === ALLE) {
      alleIds = rangiert.map((g) => g.id);
      alleOffen = true;
      return;
    }
    if (id) anderesWaehlen(id);
  }
  function ausAlle(id: string) {
    vorgemerkt = id;
    alleBlatt?.schliessen();
  }
  function alleZu() {
    const id = vorgemerkt;
    vorgemerkt = undefined;
    if (!id) return;
    if (!chipIds.includes(id)) chipIds = [...chipIds, id];
    anderesWaehlen(id);
  }
  function anderesWaehlen(id: string) {
    gewaehltId = id;
    erledigt = undefined;
    fehler = '';
  }

  const getraenk = $derived(aktuell ? bestand.getraenke.find((g) => g.id === aktuell.getraenkId) : undefined);
  const kaffee = $derived(aktuell?.kaffeeId ? bestand.kaffees.find((k) => k.id === aktuell.kaffeeId) : undefined);
  const profil = $derived(kaffee && getraenk ? bestand.profilFuerZubereitung(kaffee.id, getraenk.zubereitung) : undefined);
  const muehle = $derived(profil ? bestand.muehleVonProfil(profil) : undefined);
  const neuePackung = $derived(profil ? neuePackungHinweis(profil) : undefined);

  // ---- Bohne ------------------------------------------------------------------
  const bohnen = $derived(getraenk ? passendeBohnen(getraenk.id) : []);
  let bohnenOffen = $state(false);
  let bohnenBlatt = $state<Sheet | undefined>();
  let vorgemerkteBohne: string | undefined;

  function roestalter(kaffeeId: string): string | undefined {
    const packung = offenePackung(kaffeeId);
    if (!packung) return undefined;
    const tage = altersTage(packung.roestdatum, Date.now());
    return `Röstalter ${tage} ${tage === 1 ? 'Tag' : 'Tage'}`;
  }
  const bohnenZeile = $derived(kaffee ? [kaffee.name, roestalter(kaffee.id)].filter(Boolean).join(' · ') : 'Bohne noch offen');

  function bohneAntippen(id: string) {
    vorgemerkteBohne = id;
    bohnenBlatt?.schliessen();
  }
  function bohnenZu() {
    const id = vorgemerkteBohne;
    vorgemerkteBohne = undefined;
    if (!id || !aktuell || id === aktuell.kaffeeId) return;
    const getraenkId = aktuell.getraenkId;
    anderesWaehlen(getraenkId);
    gewaehlteBohne = { ...gewaehlteBohne, [getraenkId]: id };
  }

  const werte = $derived(
    profil
      ? [
          { label: 'Input', wert: `${zahl(profil.ziel.input, { stellen: 1 })}\u00a0g` },
          { label: mahlLabel(muehle?.skala.typ), wert: mahlText(profil.ziel.mg, muehle?.skala) },
          { label: 'Output', wert: `${zahl(profil.ziel.output, { stellen: 1 })}\u00a0g` },
        ]
      : [],
  );

  function getraenkName(id: string): string {
    return bestand.getraenke.find((g) => g.id === id)?.name ?? '?';
  }

  // ---- Urteil -------------------------------------------------------------------
  /** Der eben gebuchte Shot: „Gespeichert · Passt“ steht an der Karte, bis man etwas anderes wählt. */
  let erledigt = $state<string | undefined>(undefined);
  const gebucht = $derived(erledigt ? bestand.shots.find((s) => s.id === erledigt) : undefined);
  let fehler = $state('');

  async function urteil(stufe: 'daneben' | 'okay') {
    if (!profil || !aktuell?.kaffeeId) return;
    fehler = '';
    const { getraenkId, kaffeeId } = aktuell;
    // Festhalten, was gerade gebucht wird: der neue Shot verschiebt Ranking
    // und Packung, die Kachel soll darunter nicht wegspringen.
    gewaehltId = getraenkId;
    gewaehlteBohne = { ...gewaehlteBohne, [getraenkId]: kaffeeId };
    try {
      const shot = await shotMitRezeptwerten(profil, stufe, { getraenkId });
      if (shot === 'keineCharge') {
        fehler = `Zu ${kaffee?.name ?? 'dieser Bohne'} gibt es noch keine Packung.`;
        return;
      }
      erledigt = shot.id;
      if (stufe === 'daneben') {
        quittieren(shot);
        onOeffnenHistorieShot(shot.id);
      }
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  async function zuruecknehmen() {
    const id = erledigt;
    if (!id) return;
    try {
      await shotEntfernen(id);
      erledigt = undefined;
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }
</script>

{#if aktuell && getraenk}
  <section class="karte" aria-labelledby="naechster-name">
    <div class="kopf">
      <p class="name" id="naechster-name">{getraenk.name}</p>
      {#if profil && kaffee && !gebucht}
        <BearbeitenKnopf label="Werte anpassen" onKlick={() => onOeffnenShot(kaffee.id, profil.id, getraenk.id)} />
      {/if}
    </div>
    {#if bohnen.length > 0}
      <button type="button" class="bohne druck" aria-haspopup="dialog" aria-label={`Bohne wechseln: ${bohnenZeile}`} onclick={() => (bohnenOffen = true)}>
        <span class="bohne-text">{bohnenZeile}</span>
        <svg class="pfeil" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7.5 4l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    {:else}
      <p class="bohne">{bohnenZeile}</p>
    {/if}

    {#if werte.length > 0}
      <!-- Werte in einer Zeile (E5c). Reihenfolge K5: Input, Mahlgrad, Output. -->
      <dl class="werte">
        {#each werte as w (w.label)}
          <div class="wert">
            <dt>{w.label}</dt>
            <dd class="zahl">{w.wert}</dd>
          </div>
        {/each}
      </dl>
    {/if}
    {#if neuePackung}<p class="packung">{neuePackung}</p>{/if}

    {#if profil}
      {#if gebucht}
        <p class="gespeichert" role="status">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Gespeichert · {gebucht.urteil === 'okay' ? 'Passt' : 'Daneben'}
        </p>
        <div class="danach">
          {#if gebucht.urteil === 'okay'}
            <button type="button" class="stern druck" aria-pressed={hatStern(gebucht)} onclick={() => void sternSetzen(gebucht!.id, !hatStern(gebucht!))}>
              <span aria-hidden="true">{hatStern(gebucht) ? '★' : '☆'}</span> Bester bisher
            </button>
          {/if}
          <Knopf stufe="still" onKlick={() => void zuruecknehmen()}>Rückgängig</Knopf>
        </div>
      {:else}
        <p class="frage">Gemacht? Wie war er?</p>
        {#key `${aktuell.getraenkId}:${aktuell.kaffeeId}`}
          <Urteil onWahl={(s) => void urteil(s)} />
        {/key}
      {/if}
    {:else}
      <!-- Ohne bekannte Bohne oder ohne Rezept: der Schnellweg fragt nach. -->
      <div class="zubereiten">
        <Knopf stufe="primaer" onKlick={() => void schnellweg?.waehlen(aktuell!.getraenkId)}>Zubereiten</Knopf>
      </div>
    {/if}
    {#if fehler}
      <p class="fehler" role="alert">
        {fehler}
        {#if kaffee}<button type="button" class="link" onclick={() => onOeffnenKaffee(kaffee!.id)}>Packung anlegen</button>{/if}
      </p>
    {/if}
  </section>

  <Schnellweg bind:this={schnellweg} {onOeffnenShot} />
{/if}

<div class="nebenwege" class:einzeln={rangiert.length === 0}>
  {#if rangiert.length > 0}
    <button type="button" class="aufklapper druck" aria-expanded={anderesOffen} aria-controls="anderes-getraenk" onclick={anderesUmschalten}>
      <span>Anderes Getränk</span>
      <svg class="pfeil" class:offen={anderesOffen} viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 8l5 5 5-5" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
  {/if}
  <Knopf stufe="sekundaer" onKlick={onFuerMehrere}>Für mehrere</Knopf>
</div>
{#if anderesOffen}
  <div class="chips" id="anderes-getraenk">
    <Auswahlchips name="Anderes Getränk" optionen={chipOptionen} gewaehlt={aktuell ? [aktuell.getraenkId] : []} pflicht onWahl={chipWahl} />
  </div>
{/if}

<Sheet bind:this={alleBlatt} bind:offen={alleOffen} titel="Alle Getränke" onGeschlossen={alleZu}>
  <div class="liste">
    {#each alleIds as id (id)}
      <Zeile titel={getraenkName(id)} chevron={false} onKlick={() => ausAlle(id)} />
    {/each}
  </div>
</Sheet>

<Sheet bind:this={bohnenBlatt} bind:offen={bohnenOffen} titel={getraenk ? `Bohne für ${getraenk.name}` : 'Bohne'} onGeschlossen={bohnenZu}>
  <div class="liste">
    {#each bohnen as k (k.id)}
      <Zeile titel={k.name} meta={roestalter(k.id)} wert={k.id === aktuell?.kaffeeId ? 'gewählt' : undefined} chevron={false} onKlick={() => bohneAntippen(k.id)} />
    {/each}
  </div>
</Sheet>

<style>
  .karte {
    background: var(--blatt);
    border-radius: var(--r-karte);
    box-shadow: var(--schatten-karte);
    padding: var(--r4);
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
  .kopf {
    display: flex;
    align-items: center;
    gap: var(--r3);
    min-height: var(--tap);
  }
  .name {
    flex: 1;
    min-width: 0;
    font-family: var(--schrift-serif);
    font-size: var(--fs-abschnitt);
    font-weight: var(--gw-titel);
    line-height: 1.2;
    margin: 0;
  }
  .bohne {
    display: flex;
    align-items: center;
    gap: var(--r2);
    min-height: var(--tap);
    /* Die 44 px Trefferhöhe bringen ihren Abstand schon mit. */
    margin: calc(var(--r2) * -1) 0;
    padding: 0;
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
    text-align: left;
  }
  button.bohne {
    cursor: pointer;
  }
  .bohne-text {
    min-width: 0;
  }
  .werte {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--r4);
    row-gap: var(--r1);
    margin: 0;
  }
  .wert {
    display: flex;
    align-items: baseline;
    gap: var(--r1);
    min-width: 0;
  }
  dt {
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
  dd {
    margin: 0;
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    color: var(--tinte);
  }
  .packung {
    font-size: var(--fs-neben);
    color: var(--tinte);
    margin: var(--r1) 0 0;
  }
  .frage {
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    margin: var(--r2) 0 var(--r1);
  }
  .zubereiten {
    display: flex;
    flex-direction: column;
  }
  .gespeichert {
    display: flex;
    align-items: center;
    gap: var(--r2);
    margin: var(--r2) 0 0;
    color: var(--gut);
    font-weight: var(--gw-stark);
  }
  .gespeichert svg {
    width: 20px;
    height: 20px;
  }
  .danach {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    /* Die Textknöpfe haben eigenes Polster — ihr Wort soll mit der Karte fluchten. */
    margin: 0 calc(var(--r3) * -1);
  }
  .stern {
    min-height: var(--tap);
    padding: 0 var(--r3);
    border: none;
    border-radius: var(--r-feld);
    background: transparent;
    color: var(--akzent);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    white-space: nowrap;
    cursor: pointer;
  }
  .stern:active {
    background: var(--gedrueckt);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-neben);
    margin: 0;
  }
  .link {
    min-height: var(--tap);
    border: none;
    background: transparent;
    color: var(--akzent);
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
  }
  .nebenwege {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r2);
  }
  .nebenwege.einzeln {
    grid-template-columns: 1fr;
  }
  /* Gleiche Form wie Knopf „sekundaer“ daneben, dazu der Pfeil. */
  .aufklapper {
    min-width: 0;
    min-height: var(--tap);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--r1);
    padding: 0 var(--r2);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    background: var(--blatt);
    color: var(--akzent);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    white-space: nowrap;
    cursor: pointer;
  }
  .aufklapper:active {
    background: var(--gedrueckt);
  }
  .pfeil {
    width: 18px;
    height: 18px;
    flex: none;
    transition: transform var(--t-auswahl) var(--e-rein);
  }
  .pfeil.offen {
    transform: rotate(180deg);
  }
  .liste {
    display: flex;
    flex-direction: column;
  }
</style>
