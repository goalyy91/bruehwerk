<script lang="ts">
  // Startbildschirm „Mein nächster Kaffee“ (E5, Lastenheft 4.1, Artboard
  // `A-Bar-neu`). Standard seit E5; umschaltbar in den Einstellungen.
  //
  // Schlägt das wahrscheinlichste Getränk mit Bohne vor — nichts Neues
  // erfunden: Reihenfolge aus dem Decay-Ranking (K12/K25), Bohne wie beim
  // Schnellweg (domain/start.ts::naechsteKandidaten). Die Karte zeigt die
  // eingestellten Werte des Rezepts und fragt „Gemacht? Wie war er?“:
  //   - „Passt“ bucht den Shot direkt mit den Rezeptwerten (vorausgefüllt,
  //     keine Messung) — App auf, „Passt“, fertig. Quittung mit Stern und
  //     Rückgängig wie überall (shotAktionen.quittieren).
  //   - „Daneben“ bucht ihn ebenso und führt in den Dial-in (Historie:
  //     „Was war los?“, dann „Vorschlag holen“) — derselbe Weg wie die
  //     Bewertungskarte nach einer Bestellung (E6, 5.4).
  //   - „Werte anpassen“ öffnet die Erfassung, wenn man gemessen hat.
  // Darunter (E5c, Julian 20.12.) die Zeile „Anderes Getränk“, standardmäßig
  // zugeklappt: aufgeklappt die üblichen Kandidaten als Chips (feste
  // Reihenfolge, der gezeigte ist gewählt) und als letzter Chip „Alle
  // Getränke …“ — ein Blatt mit allen aktiven Getränken, auch denen, die nie
  // unter den Kandidaten auftauchen (Pour Over). Antippen macht das Getränk
  // zur Karte, nichts wird dabei gebucht. Darunter „Für mehrere“, kleiner.
  // Der Zwei-Tap-Pfad (App auf → „Passt“) bleibt unberührt: die Karte steht
  // oben, alles Neue liegt darunter und ist zugeklappt.
  import { bestand } from '../bestand.svelte';
  import { rangiereGetraenke } from '../../domain/ranking';
  import { naechsteKandidaten, type NaechsterKandidat } from '../../domain/start';
  import { altersTage } from '../../domain/vorrat';
  import { mahlLabel, mahlText } from '../../domain/rezept';
  import { zahl } from '../../domain/zahl';
  import { quittieren, shotMitRezeptwerten } from '../shotAktionen';
  import Urteil from '../../muster/Urteil.svelte';
  import Knopf from '../../muster/Knopf.svelte';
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
    onOeffnenShot: (kaffeeId: string, profilId: string) => void;
    onOeffnenHistorieShot: (shotId: string) => void;
    onOeffnenKaffee: (kaffeeId: string) => void;
    onFuerMehrere: () => void;
  } = $props();

  let schnellweg = $state<Schnellweg | undefined>();

  const standardPerson = $derived(bestand.personen.find((p) => p.standard));
  const kandidaten = $derived.by((): NaechsterKandidat[] => {
    if (!standardPerson) return [];
    const aktive = bestand.getraenke.filter((g) => g.aktiv);
    if (aktive.length === 0) return [];
    const gezaehlt = bestand.gezaehltePositionen();
    const rangiert = rangiereGetraenke(gezaehlt, aktive, standardPerson.id, Date.now());
    const eigene = gezaehlt.filter((p) => p.personId === standardPerson.id);
    return naechsteKandidaten(rangiert, eigene, new Set(bestand.kaffees.filter((k) => k.aktiv).map((k) => k.id)), 4);
  });

  /** Alle aktiven Getränke, gerankt — für „Alle Getränke …“. */
  const alleGetraenke = $derived.by(() => {
    if (!standardPerson) return [];
    const aktive = bestand.getraenke.filter((g) => g.aktiv);
    return rangiereGetraenke(bestand.gezaehltePositionen(), aktive, standardPerson.id, Date.now());
  });

  let gewaehltId = $state<string | undefined>(undefined);
  /**
   * Ein Getränk aus „Alle Getränke …“, das nicht unter den Kandidaten ist:
   * Bohne wie beim Schnellweg (die zuletzt dafür genommene), sonst offen.
   */
  const extra = $derived.by((): NaechsterKandidat | undefined => {
    if (!gewaehltId || kandidaten.some((k) => k.getraenkId === gewaehltId)) return undefined;
    if (!bestand.getraenke.some((g) => g.id === gewaehltId && g.aktiv)) return undefined;
    return { getraenkId: gewaehltId, kaffeeId: schnellweg?.bekannteBohne(gewaehltId), anzahl: 0, fenster: 0 };
  });
  const aktuell = $derived(extra ?? kandidaten.find((k) => k.getraenkId === gewaehltId) ?? kandidaten[0]);

  let anderesOffen = $state(false);
  let alleOffen = $state(false);
  let alleBlatt = $state<Sheet | undefined>();
  let vorgemerkt: string | undefined;
  const ALLE = '__alle';
  const chipOptionen = $derived([
    ...kandidaten.map((k) => ({ wert: k.getraenkId, label: getraenkName(k.getraenkId) })),
    ...(extra ? [{ wert: extra.getraenkId, label: getraenkName(extra.getraenkId) }] : []),
    { wert: ALLE, label: 'Alle Getränke …' },
  ]);
  function chipWahl(w: string[]) {
    const id = w[0];
    if (id === ALLE) {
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
    if (id) anderesWaehlen(id);
  }

  const getraenk = $derived(aktuell ? bestand.getraenke.find((g) => g.id === aktuell.getraenkId) : undefined);
  const kaffee = $derived(aktuell?.kaffeeId ? bestand.kaffees.find((k) => k.id === aktuell.kaffeeId) : undefined);
  const profil = $derived(kaffee && getraenk ? bestand.profilFuerZubereitung(kaffee.id, getraenk.zubereitung) : undefined);
  const muehle = $derived(profil ? bestand.muehleVonProfil(profil) : undefined);
  const charge = $derived(kaffee?.aktuelleChargeId ? bestand.chargen.find((c) => c.id === kaffee.aktuelleChargeId) : undefined);

  const bohnenZeile = $derived.by(() => {
    if (!kaffee) return 'Bohne noch offen';
    const alter = charge?.roestdatum ? altersTage(charge.roestdatum, Date.now()) : undefined;
    return alter !== undefined ? `${kaffee.name} · Röstalter ${alter} Tage` : kaffee.name;
  });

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

  /** Nach dem Urteil: „Gespeichert · Passt“ an der Karte, bis man ein anderes Getränk wählt. */
  let erledigt = $state<{ getraenkId: string; text: string } | undefined>(undefined);
  let fehler = $state('');

  async function urteil(stufe: 'daneben' | 'okay') {
    if (!profil || !aktuell) return;
    fehler = '';
    const id = aktuell.getraenkId;
    try {
      const shot = await shotMitRezeptwerten(profil, stufe);
      if (shot === 'keineCharge') {
        fehler = `Zu ${kaffee?.name ?? 'dieser Bohne'} gibt es noch keine Packung.`;
        return;
      }
      erledigt = { getraenkId: id, text: stufe === 'okay' ? 'Passt' : 'Daneben' };
      quittieren(shot, () => {
        if (erledigt?.getraenkId === id) erledigt = undefined;
      });
      if (stufe === 'daneben') onOeffnenHistorieShot(shot.id);
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  function anderesWaehlen(id: string) {
    gewaehltId = id;
    erledigt = undefined;
    fehler = '';
  }
</script>

{#if aktuell && getraenk}
  <section class="karte" aria-labelledby="naechster-name">
    <div class="kopf">
      <div class="namen">
        <p class="name" id="naechster-name">{getraenk.name}</p>
        <p class="bohne">{bohnenZeile}</p>
      </div>
      {#if aktuell.anzahl > 0}
        <span class="marke">{aktuell.anzahl} von {aktuell.fenster} zuletzt</span>
      {/if}
    </div>

    {#if werte.length > 0}
      <!-- E5c: Werte in einer Zeile statt drei Kacheln — die Karte wird
           kompakter, „Passt“ rückt nach oben. Reihenfolge K5: Input,
           Mahlgrad, Output. -->
      <dl class="werte">
        {#each werte as w (w.label)}
          <div class="wert">
            <dt>{w.label}</dt>
            <dd class="zahl">{w.wert}</dd>
          </div>
        {/each}
      </dl>
    {/if}

    {#if profil}
      {#if erledigt?.getraenkId === aktuell.getraenkId}
        <p class="gespeichert" role="status">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Gespeichert · {erledigt.text}
        </p>
      {:else}
        <p class="frage">Gemacht? Wie war er?</p>
        {#key aktuell.getraenkId}
          <Urteil onWahl={(s) => void urteil(s)} />
        {/key}
        <div class="anpassen">
          <Knopf stufe="still" onKlick={() => kaffee && onOeffnenShot(kaffee.id, profil!.id)}>Werte anpassen</Knopf>
        </div>
      {/if}
    {:else}
      <!-- Ohne bekannte Bohne oder ohne Rezept: der Schnellweg fragt nach. -->
      <div class="anpassen">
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

{#if alleGetraenke.length > 0}
  <section class="anderes">
    <button
      type="button"
      class="aufklapper druck"
      aria-expanded={anderesOffen}
      aria-controls="anderes-getraenk"
      onclick={() => (anderesOffen = !anderesOffen)}
    >
      <span>Anderes Getränk</span>
      <svg class="pfeil" class:offen={anderesOffen} viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 8l5 5 5-5" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    {#if anderesOffen}
      <div class="chips" id="anderes-getraenk">
        <Auswahlchips
          name="Anderes Getränk"
          optionen={chipOptionen}
          gewaehlt={aktuell ? [aktuell.getraenkId] : []}
          pflicht
          onWahl={chipWahl}
        />
      </div>
    {/if}
  </section>
{/if}

<div class="mehrere">
  <Knopf stufe="sekundaer" onKlick={onFuerMehrere}>Für mehrere</Knopf>
</div>

<Sheet bind:this={alleBlatt} bind:offen={alleOffen} titel="Alle Getränke" onGeschlossen={alleZu}>
  <div class="liste">
    {#each alleGetraenke as g (g.id)}
      <Zeile titel={g.name} chevron={false} onKlick={() => ausAlle(g.id)} />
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
    gap: var(--r3);
  }
  .kopf {
    display: flex;
    align-items: flex-start;
    gap: var(--r3);
  }
  .namen {
    flex: 1;
    min-width: 0;
  }
  .name {
    font-family: var(--schrift-serif);
    font-size: var(--fs-abschnitt);
    font-weight: var(--gw-titel);
    line-height: 1.2;
    margin: 0;
  }
  .bohne {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
    margin: var(--r1) 0 0;
  }
  .marke {
    flex: none;
    font-size: var(--fs-klein);
    color: var(--gedaempft);
    background: var(--gedrueckt);
    border-radius: var(--r-pille);
    padding: var(--r1) var(--r2);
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
  .frage {
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    margin: var(--r1) 0 0;
  }
  .anpassen {
    display: flex;
    flex-direction: column;
  }
  .gespeichert {
    display: flex;
    align-items: center;
    gap: var(--r2);
    min-height: var(--tap);
    margin: 0;
    color: var(--gut);
    font-weight: var(--gw-stark);
  }
  .gespeichert svg {
    width: 20px;
    height: 20px;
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
  .anderes {
    margin-top: var(--r3);
    background: var(--blatt);
    border-radius: var(--r-karte);
    box-shadow: var(--schatten-karte);
  }
  .aufklapper {
    width: 100%;
    min-height: var(--zeile);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    padding: 0 var(--r4);
    border: none;
    border-radius: var(--r-karte);
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    text-align: left;
    cursor: pointer;
  }
  .aufklapper:active {
    background: var(--gedrueckt);
  }
  .pfeil {
    width: 20px;
    height: 20px;
    flex: none;
    color: var(--gedaempft);
    transition: transform var(--t-auswahl) var(--e-rein);
  }
  .pfeil.offen {
    transform: rotate(180deg);
  }
  .chips {
    padding: 0 var(--r4) var(--r4);
  }
  .mehrere {
    display: flex;
    justify-content: center;
    margin-top: var(--r3);
  }
  .liste {
    display: flex;
    flex-direction: column;
  }
</style>
