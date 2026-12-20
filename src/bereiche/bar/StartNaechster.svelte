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
  // Darunter „Oder lieber …“: die nächsten Kandidaten; antippen macht sie
  // zur Karte, nichts wird dabei gebucht.
  import { bestand } from '../bestand.svelte';
  import { rangiereGetraenke } from '../../domain/ranking';
  import { naechsteKandidaten, type NaechsterKandidat } from '../../domain/start';
  import { altersTage } from '../../domain/vorrat';
  import { mahlLabel, mahlText } from '../../domain/rezept';
  import { zahl } from '../../domain/zahl';
  import { quittieren, shotMitRezeptwerten } from '../shotAktionen';
  import Urteil from '../../muster/Urteil.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Schnellweg from './Schnellweg.svelte';

  let {
    onOeffnenShot,
    onOeffnenHistorieShot,
    onOeffnenKaffee,
  }: {
    onOeffnenShot: (kaffeeId: string, profilId: string) => void;
    onOeffnenHistorieShot: (shotId: string) => void;
    onOeffnenKaffee: (kaffeeId: string) => void;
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

  let gewaehltId = $state<string | undefined>(undefined);
  const aktuell = $derived(kandidaten.find((k) => k.getraenkId === gewaehltId) ?? kandidaten[0]);
  const andere = $derived(kandidaten.filter((k) => k !== aktuell));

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

  function kurz(k: NaechsterKandidat): string {
    const name = k.kaffeeId ? bestand.kaffees.find((x) => x.id === k.kaffeeId)?.name : undefined;
    return name ?? 'Bohne offen';
  }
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

  {#if andere.length > 0}
    <h2>Oder lieber …</h2>
    <div class="andere">
      {#each andere as k (k.getraenkId)}
        <button type="button" class="anderes druck" onclick={() => anderesWaehlen(k.getraenkId)}>
          <span class="anderes-name">{getraenkName(k.getraenkId)}</span>
          <span class="anderes-bohne">{kurz(k)}</span>
        </button>
      {/each}
    </div>
  {/if}
{/if}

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
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--r2);
    margin: 0;
  }
  .wert {
    background: var(--grund);
    border-radius: var(--r-feld);
    padding: var(--r2) var(--r3);
    min-width: 0;
  }
  dt {
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
  dd {
    margin: 0;
    font-size: var(--fs-text);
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
  .andere {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: var(--r2);
  }
  .anderes {
    min-height: var(--zeile);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    padding: var(--r2) var(--r3);
    border: 1px solid var(--linie);
    border-radius: var(--r-feld);
    background: var(--blatt);
    color: var(--tinte);
    text-align: left;
    cursor: pointer;
  }
  .anderes:active {
    background: var(--gedrueckt);
  }
  .anderes-name {
    font-family: var(--schrift-serif);
    font-size: var(--fs-text);
    font-weight: var(--gw-name);
  }
  .anderes-bohne {
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
</style>
