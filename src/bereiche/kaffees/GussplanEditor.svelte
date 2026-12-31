<script lang="ts">
  // Gussplan-Editor — E5 (Lastenheft E5+E6, 4.3, Artboard `A-Gussplan`).
  //
  // Julians Störpunkte vorher: Werte mussten bestätigt werden, Werte gingen
  // verloren, Schritte ließen sich nicht verschieben, die Zeile passte nicht
  // in die Breite. Jetzt:
  //
  //   - Schritte als Liste (muster/Sortierliste): Antippen öffnet den Schritt
  //     im Blatt, Ziehen am Griff sortiert um, jeder Platzwechsel vibriert.
  //   - Im Blatt Stepper statt Textfelder; jede Änderung gilt sofort, kein
  //     Bestätigen. „Fertig“ schließt nur — Abbrechen gibt es nicht, also
  //     kann auch nichts verworfen werden, was schon gilt.
  //   - Löschen nur über den Knopf im Blatt, mit Snackbar „Schritt gelöscht ·
  //     Rückgängig“. Keine Wischgeste (K44).
  //   - Kopf: Kaffee, Wasser, Verhältnis; darunter, wie die Mengen gelesen
  //     werden („Gesamtmenge“ = kumulativ, „Je Guss“ = inkrementell, K73).
  //
  // Rechnen bleibt in domain/gussplan.ts (Summe, Lesart, Umsortieren).

  import { untrack } from 'svelte';
  import { bestand, schreiben } from '../bestand.svelte';
  import { neueId } from '../../daten/id';
  import {
    gesamtwasser,
    verhaeltnis,
    umrechnen,
    bausteinZeile,
    bausteinEntfernen,
    nurUmgestellt,
    BAUSTEIN_LABEL,
    type Lesart,
  } from '../../domain/gussplan';
  import { melden } from '../../muster/snackbar.svelte';
  import { tippen } from '../../muster/haptik.svelte';
  import Sortierliste from '../../muster/Sortierliste.svelte';
  import Wertkachel from '../../muster/Wertkachel.svelte';
  import Segment from '../../muster/Segment.svelte';
  import Sheet from '../../muster/Sheet.svelte';
  import Stepper from '../../muster/Stepper.svelte';
  import Einzelauswahl from '../../muster/Einzelauswahl.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Feld from '../../muster/Feld.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import type { Gussplan, GussBaustein } from '../../daten/schema';

  let { profilId }: { profilId: string } = $props();

  const profil = $derived(bestand.profile.find((p) => p.id === profilId));
  const gussplan = $derived(bestand.gusslpaene.find((g) => g.id === profil?.gussplanId));

  let speicherFehler = $state<string | undefined>(undefined);

  /** Reduziert die Zod-Union auf die Felder, die domain/gussplan.ts braucht. */
  function alsDomain(bausteine: readonly GussBaustein[]) {
    return bausteine as never[];
  }

  const summe = $derived(gussplan ? gesamtwasser(alsDomain(gussplan.bausteine), gussplan.lesart) : 0);
  const verhaeltnisText = $derived(profil && gussplan ? verhaeltnis(profil.ziel.input, summe) : '—');

  // ---- Schlüssel ----------------------------------------------------------
  // Bausteine haben keine eigene ID (Schema), die Sortierliste braucht aber
  // einen stabilen Schlüssel je Zeile. Er lebt nur hier und wandert beim
  // Umsortieren mit; ändert sich der Plan von außen (anderes Gerät), werden
  // die Schlüssel neu vergeben.
  let schluessel = $state<string[]>([]);
  // Abgeglichen wird nur, wenn sich der Plan ändert (nicht, wenn die
  // Schlüssel vorauseilen, weil Hinzufügen/Löschen sie vor dem Schreiben setzt).
  $effect(() => {
    const n = gussplan?.bausteine.length ?? 0;
    untrack(() => {
      if (schluessel.length !== n) schluessel = Array.from({ length: n }, (_, i) => schluessel[i] ?? neueId());
    });
  });

  interface Eintrag {
    readonly k: string;
    readonly index: number;
    readonly baustein: GussBaustein;
    readonly titel: string;
    readonly detail: string;
    /** Freie Zeile des Schritts; bei „warten“ steckt sie schon im Detail. */
    readonly notiz?: string;
  }
  const eintraege = $derived.by((): Eintrag[] => {
    if (!gussplan) return [];
    let gussNr = 0;
    return gussplan.bausteine.map((b, i) => {
      let titel: string = BAUSTEIN_LABEL[b.typ];
      if (b.typ === 'guss') titel = `Guss ${++gussNr}`;
      return { k: schluessel[i] ?? `stelle-${i}`, index: i, baustein: b, titel, detail: bausteinZeile(b as never, gussplan.lesart), notiz: b.typ === 'warten' || b.typ === 'frei' ? undefined : b.notiz };
    });
  });

  // ---- Speichern ----------------------------------------------------------
  async function planSpeichern(bausteine: GussBaustein[]) {
    if (!gussplan) return;
    speicherFehler = undefined;
    const wasser = gesamtwasser(alsDomain(bausteine), gussplan.lesart);
    try {
      await schreiben('gussplan', { ...gussplan, bausteine, gesamtwasser: wasser > 0 ? wasser : gussplan.gesamtwasser });
    } catch (fehler) {
      speicherFehler = fehler instanceof Error ? fehler.message : String(fehler);
    }
  }

  async function gussplanAnlegen(art: 'durchlauf' | 'switch' = 'durchlauf') {
    if (!profil) return;
    speicherFehler = undefined;
    const neu: Gussplan = {
      id: neueId(),
      name: bestand.rezeptName(profil),
      gesamtwasser: profil.ziel.output || 1,
      lesart: 'kumulativ',
      bausteine:
        art === 'switch'
          ? [
              { typ: 'ventil', stellung: 'zu' },
              { typ: 'guss', zielmenge: profil.ziel.output },
              { typ: 'ziehen', dauer: 120 },
              { typ: 'ventil', stellung: 'auf' },
              { typ: 'warten', modus: 'bis-durchgelaufen' },
            ]
          : [
              { typ: 'bloom', menge: Math.round(profil.ziel.input * 2), dauer: 30 },
              { typ: 'guss', zielmenge: Math.round(profil.ziel.output * 0.5) },
              { typ: 'guss', zielmenge: profil.ziel.output },
              { typ: 'warten', modus: 'bis-durchgelaufen' },
            ],
    };
    try {
      await schreiben('gussplan', neu);
      await schreiben('profil', { ...profil, gussplanId: neu.id });
    } catch (fehler) {
      speicherFehler = fehler instanceof Error ? fehler.message : String(fehler);
    }
  }

  async function lesartWechseln(wert: string) {
    if (!gussplan) return;
    const ziel: Lesart = wert === 'inkrementell' ? 'inkrementell' : 'kumulativ';
    if (ziel === gussplan.lesart) return;
    const umgerechnet = umrechnen(alsDomain(gussplan.bausteine), gussplan.lesart, ziel) as unknown as GussBaustein[];
    speicherFehler = undefined;
    try {
      await schreiben('gussplan', { ...gussplan, lesart: ziel, bausteine: umgerechnet });
    } catch (fehler) {
      speicherFehler = fehler instanceof Error ? fehler.message : String(fehler);
    }
  }

  function umsortieren(neu: Eintrag[]) {
    if (!gussplan) return;
    const bausteine = neu.map((e) => e.baustein);
    // Sicherung gegen Datenverlust: nur speichern, was eine reine Umstellung ist.
    if (!nurUmgestellt(gussplan.bausteine, bausteine)) return;
    schluessel = neu.map((e) => e.k);
    void planSpeichern(bausteine);
  }

  // ---- Blatt eines Schritts -----------------------------------------------
  let blattOffen = $state(false);
  let blatt = $state<Sheet | undefined>();
  let offenerSchluessel = $state<string | undefined>(undefined);
  const offen = $derived(eintraege.find((e) => e.k === offenerSchluessel));

  function oeffnen(e: Eintrag) {
    offenerSchluessel = e.k;
    blattOffen = true;
  }

  function aendern(geaendert: GussBaustein) {
    if (!gussplan || !offen) return;
    const i = offen.index;
    void planSpeichern(gussplan.bausteine.map((b, j) => (j === i ? geaendert : b)));
  }

  function loeschen() {
    if (!gussplan || !offen) return;
    tippen();
    const { bausteine, wieder } = bausteinEntfernen(gussplan.bausteine, offen.index);
    const schluesselVorher = [...schluessel];
    schluessel = schluessel.filter((_, j) => j !== offen.index);
    blatt?.schliessen();
    void planSpeichern(bausteine);
    melden({
      text: 'Schritt gelöscht',
      rueckgaengig: () => {
        const aktuell = bestand.gusslpaene.find((g) => g.id === gussplan.id);
        if (!aktuell) return;
        schluessel = schluesselVorher;
        void planSpeichern(wieder(aktuell.bausteine));
      },
    });
  }

  /** Mengen-Label im Guss-Blatt: in der Lesart, in der gerade gelesen wird. */
  const gussLabel = $derived(gussplan?.lesart === 'inkrementell' ? 'Menge dieses Gusses' : 'Bis Gesamtmenge');

  // ---- Hinzufügen ---------------------------------------------------------
  let neuOffen = $state(false);
  let danachOeffnen: string | undefined;
  let neuBlatt = $state<Sheet | undefined>();
  const NEU: { typ: GussBaustein['typ']; titel: string; meta: string }[] = [
    { typ: 'bloom', titel: 'Bloom', meta: 'Vorquellen' },
    { typ: 'guss', titel: 'Guss', meta: 'Wasser bis Zielmenge' },
    { typ: 'agitation', titel: 'Agitation', meta: 'Schwenken, Rühren' },
    { typ: 'warten', titel: 'Warten', meta: 'Durchlaufen lassen' },
    { typ: 'ventil', titel: 'Ventil', meta: 'Switch: schließen oder öffnen' },
    { typ: 'ziehen', titel: 'Ziehen lassen', meta: 'Switch: Kaffee steht im Wasser' },
    { typ: 'bypass', titel: 'Bypass', meta: 'Wasser in den fertigen Kaffee' },
    { typ: 'vorbereiten', titel: 'Vorbereiten', meta: 'Spülen, vorwärmen, Notiz' },
  ];

  function hinzufuegen(typ: GussBaustein['typ']) {
    if (!gussplan) return;
    const naechsteZiel = gussplan.lesart === 'kumulativ' ? Math.round(summe + 50) : 50;
    // Das nächste Ventil ist das Gegenteil des letzten; ohne eines wird erst geschlossen.
    const ventilZuletzt = gussplan.bausteine.findLast((b) => b.typ === 'ventil')?.stellung;
    const neu: GussBaustein =
      typ === 'vorbereiten'
        ? { typ, filterSpuelen: true, gefaessVorwaermen: false }
        : typ === 'bloom'
          ? { typ, menge: profil ? Math.round(profil.ziel.input * 2) : 40, dauer: 30 }
          : typ === 'guss'
            ? { typ, zielmenge: naechsteZiel }
            : typ === 'agitation'
              ? { typ, art: 'schwenken' }
              : typ === 'warten'
                ? { typ, modus: 'bis-durchgelaufen' }
                : typ === 'ventil'
                  ? { typ, stellung: ventilZuletzt === 'zu' ? 'auf' : 'zu' }
                  : typ === 'ziehen'
                    ? { typ, dauer: 60 }
                    : { typ: 'bypass', menge: 20 };
    const k = neueId();
    schluessel = [...schluessel, k];
    void planSpeichern([...gussplan.bausteine, neu]);
    // Gleich zum Einstellen öffnen — aber erst, wenn die Auswahl wirklich zu
    // ist: ihr Zurück im Verlauf schlösse das neue Blatt sonst gleich mit.
    danachOeffnen = k;
    neuBlatt?.schliessen();
  }

  function auswahlGeschlossen() {
    if (!danachOeffnen) return;
    offenerSchluessel = danachOeffnen;
    danachOeffnen = undefined;
    blattOffen = true;
  }
</script>

{#if !profil}
  <!-- Kaffeeblatt/Profilblatt haben schon geprüft, dass es ein Profil gibt -->
{:else if !gussplan}
  <h2>Gussplan</h2>
  <Blattliste>
    <Zeile titel="Gussplan anlegen" meta="Bloom, zwei Güsse, Warten — danach anpassen" akzent chevron={false} onKlick={() => void gussplanAnlegen()} />
    <Zeile titel="Gussplan für den Switch anlegen" meta="Ventil zu, Guss, Ziehen, Ventil auf — danach anpassen" akzent chevron={false} onKlick={() => void gussplanAnlegen('switch')} />
  </Blattliste>
{:else}
  <h2>Gussplan</h2>
  <div class="kopf">
    <Wertkachel label="Kaffee" wert={profil.ziel.input} einheit="g" stellen={1} />
    <Wertkachel label="Wasser" wert={summe} einheit="g" stellen={0} />
    <Wertkachel label="Verhältnis" wert={verhaeltnisText} />
  </div>
  <div class="lesart">
    <Segment
      name="Mengen anzeigen als"
      optionen={[
        { wert: 'kumulativ', label: 'Gesamtmenge' },
        { wert: 'inkrementell', label: 'Je Guss' },
      ]}
      wert={gussplan.lesart}
      onWahl={(w) => void lesartWechseln(w)}
    />
  </div>

  <Sortierliste
    eintraege={eintraege}
    schluessel={(e) => e.k}
    name={(e) => e.titel}
    label="Schritte des Gussplans"
    onUmsortieren={umsortieren}
    onOeffnen={oeffnen}
  >
    {#snippet zeile(e)}
      <span class="schritt">
        <span class="nr zahl" aria-hidden="true">{e.index + 1}</span>
        <span class="text">
          <span class="titel">{e.titel}</span>
          {#if e.detail}<span class="detail">{e.detail}</span>{/if}
          {#if e.notiz}<span class="detail">{e.notiz}</span>{/if}
        </span>
      </span>
    {/snippet}
  </Sortierliste>
  <p class="hilfe">Antippen zum Bearbeiten · am Griff ziehen zum Umsortieren</p>

  <div class="neu">
    <Knopf stufe="sekundaer" onKlick={() => (neuOffen = true)}>+ Schritt</Knopf>
  </div>

  {#if speicherFehler}
    <p class="fehler" role="alert">Nicht gespeichert: {speicherFehler} — nochmal versuchen.</p>
  {/if}

  <Sheet bind:this={blatt} bind:offen={blattOffen} titel={offen?.titel ?? 'Schritt'}>
    {#if offen}
      {@const b = offen.baustein}
      <div class="blatt">
        {#if b.typ === 'bloom'}
          <div class="stepzeile"><span class="steplabel">Wasser</span><Stepper label="Wasser" groesse="gross" wert={b.menge} schritt={5} min={0} einheit="g" onAendern={(w) => aendern({ ...b, menge: w })} /></div>
          <div class="stepzeile"><span class="steplabel">Dauer</span><Stepper label="Dauer" groesse="gross" wert={b.dauer ?? null} startwert={30} schritt={5} min={0} einheit="s" onAendern={(w) => aendern({ ...b, dauer: w })} /></div>
        {:else if b.typ === 'guss'}
          <div class="stepzeile"><span class="steplabel">{gussLabel}</span><Stepper label={gussLabel} groesse="gross" wert={b.zielmenge} schritt={10} min={0} einheit="g" onAendern={(w) => aendern({ ...b, zielmenge: w })} /></div>
          <div class="wahl">
            <span class="steplabel">Muster</span>
            <Einzelauswahl
              optionen={[
                { wert: 'zentrum', label: 'Zentrum' },
                { wert: 'spirale', label: 'Spirale' },
                { wert: 'aussen', label: 'Außen halten' },
              ]}
              wert={b.muster ?? ''}
              onWahl={(w) => aendern({ ...b, muster: w as never })}
            />
          </div>
          <!-- Konzept „Temperatur abweichend?“ — typisch am Switch: heiß durchlaufen, kühler ziehen lassen. -->
          <Blattliste>
            <Schalter
              label="Andere Wassertemperatur"
              an={b.temperaturAbweichend !== undefined}
              onWahl={(a) => aendern({ ...b, temperaturAbweichend: a ? (profil?.ziel.temperatur ?? 94) : undefined })}
            />
          </Blattliste>
          {#if b.temperaturAbweichend !== undefined}
            <div class="stepzeile"><span class="steplabel">Temperatur</span><Stepper label="Temperatur" groesse="gross" wert={b.temperaturAbweichend} schritt={1} stellen={0} min={0} max={100} einheit="°C" onAendern={(w) => aendern({ ...b, temperaturAbweichend: w })} /></div>
          {/if}
        {:else if b.typ === 'agitation'}
          <div class="wahl">
            <span class="steplabel">Art</span>
            <Einzelauswahl
              optionen={[
                { wert: 'schwenken', label: 'Schwenken' },
                { wert: 'rao-spin', label: 'Rao Spin' },
                { wert: 'ruehren', label: 'Rühren' },
                { wert: 'klopfen', label: 'Klopfen' },
              ]}
              wert={b.art}
              onWahl={(w) => aendern({ ...b, art: w as never })}
            />
          </div>
        {:else if b.typ === 'warten'}
          <div class="wahl">
            <span class="steplabel">Wie lange?</span>
            <Einzelauswahl
              optionen={[
                { wert: 'bis-durchgelaufen', label: 'Bis durchgelaufen' },
                { wert: 'feste-dauer', label: 'Feste Dauer' },
              ]}
              wert={b.modus}
              onWahl={(w) => aendern({ ...b, modus: w as never })}
            />
          </div>
          {#if b.modus === 'feste-dauer'}
            <div class="stepzeile"><span class="steplabel">Dauer</span><Stepper label="Dauer" groesse="gross" wert={b.dauer ?? null} startwert={30} schritt={5} min={0} einheit="s" onAendern={(w) => aendern({ ...b, dauer: w })} /></div>
          {/if}
        {:else if b.typ === 'ventil'}
          <Segment
            name="Ventil"
            optionen={[
              { wert: 'zu', label: 'Schließen' },
              { wert: 'auf', label: 'Öffnen' },
            ]}
            wert={b.stellung}
            onWahl={(w) => aendern({ ...b, stellung: w === 'auf' ? 'auf' : 'zu' })}
          />
        {:else if b.typ === 'ziehen'}
          <div class="stepzeile"><span class="steplabel">Dauer</span><Stepper label="Dauer" groesse="gross" wert={b.dauer} schritt={15} stellen={0} min={0} einheit="s" onAendern={(w) => aendern({ ...b, dauer: w })} /></div>
        {:else if b.typ === 'bypass'}
          <div class="stepzeile"><span class="steplabel">Menge</span><Stepper label="Menge" groesse="gross" wert={b.menge} schritt={5} min={0} einheit="g" onAendern={(w) => aendern({ ...b, menge: w })} /></div>
        {:else if b.typ === 'vorbereiten'}
          <Blattliste>
            <Schalter label="Filter spülen" an={b.filterSpuelen} onWahl={(a) => aendern({ ...b, filterSpuelen: a })} />
            <Schalter label="Gefäß vorwärmen" an={b.gefaessVorwaermen} onWahl={(a) => aendern({ ...b, gefaessVorwaermen: a })} />
          </Blattliste>
        {:else if b.typ === 'frei'}
          <p class="hilfe">Altbestand aus der Notion-Übernahme — nur ansehbar.</p>
        {/if}
        {#if b.typ !== 'frei'}
          <Feld
            label={b.typ === 'warten' ? 'Bis' : 'Notiz'}
            modus="sofort"
            platzhalter={b.typ === 'warten' ? 'durchgelaufen' : undefined}
            wert={b.notiz ?? ''}
            onSpeichern={(w) => aendern({ ...b, notiz: w || undefined })}
          />
        {/if}
        <div class="loeschen">
          <Knopf stufe="kritisch" onKlick={loeschen}>Schritt löschen</Knopf>
        </div>
      </div>
    {/if}
  </Sheet>

  <Sheet bind:this={neuBlatt} bind:offen={neuOffen} titel="Schritt hinzufügen" fertigText="Abbrechen" onGeschlossen={auswahlGeschlossen}>
    <Blattliste>
      {#each NEU as n (n.typ)}
        <Zeile titel={n.titel} meta={n.meta} chevron={false} onKlick={() => hinzufuegen(n.typ)} />
      {/each}
    </Blattliste>
  </Sheet>
{/if}

<style>
  /* Drei Kacheln nebeneinander, auch bei 360 px: jede darf schrumpfen. */
  .kopf {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--r2);
    margin: var(--r2) 0 var(--r3);
  }
  .lesart {
    margin-bottom: var(--r3);
  }
  .schritt {
    display: flex;
    align-items: center;
    gap: var(--r3);
    min-width: 0;
  }
  .nr {
    flex: none;
    width: 1.5rem;
    color: var(--gedaempft);
    font-size: var(--fs-neben);
    text-align: center;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .titel {
    font-size: var(--fs-text);
    color: var(--tinte);
  }
  .detail {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
    overflow-wrap: anywhere;
  }
  .hilfe {
    margin: var(--r2) 0 0;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .neu {
    display: flex;
    flex-direction: column;
    margin-top: var(--r3);
  }
  .blatt {
    display: flex;
    flex-direction: column;
    gap: var(--r4);
  }
  .stepzeile {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    flex-wrap: wrap;
  }
  .wahl {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
  .steplabel {
    font-size: var(--fs-text);
    color: var(--tinte);
  }
  .loeschen {
    display: flex;
    flex-direction: column;
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-neben);
    margin-top: var(--r3);
  }
</style>
