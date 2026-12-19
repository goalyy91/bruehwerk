<script lang="ts">
  // Der Plan — E6 (Lastenheft E5+E6, 5.2, Artboard `A-E6-Bestellung`).
  //
  //   Plan
  //   2 Durchgänge · ca. 5 Min · geht weiter, auch wenn du die App schließt
  //   [○] 2 Bezüge · Chevere Koffeinfrei
  //       Cappuccino für dich, Cappuccino für Lena, Cappuccino für Tom
  //   [○] 1 Bezug · Espresso Entkoffeiniert
  //       Espresso für Lena
  //   unten:  Später weitermachen  →  „Fertig“, sobald alles abgehakt ist
  //
  // Eine Karte fasst die Bezüge derselben Bohne mit demselben Rezept
  // zusammen (in den Daten ist jeder Bezug ein eigener Durchgang mit eigenem
  // Shot). Abgehakt wird die Karte, nie ein Handgriff (K2, K37).
  //
  // Keine Ansagen (K47), keine Rüstzeiten (K48), kein Urteil (K57, K58).
  // Der Verschnitt wird gerechnet (Bohnenverbrauch, bestellung.verschnitt),
  // aber nicht angesagt — das frühere Verschnitt-Angebot mit vier Wegen
  // entfällt, die Extra-Shot-Frage stellt das Blatt der Position.
  //
  // Abhaken legt je Bezug einen Shot mit den Rezeptwerten an, Urteil offen.
  // Das eigene Getränk wird nach „Fertig“ über die Karte auf dem
  // Startbildschirm bewertet (5.4), alles andere bleibt offen in der Historie.

  import { onMount } from 'svelte';
  import { bestand, schreiben, loeschen } from '../bestand.svelte';
  import { shotMitRezeptwerten } from '../shotAktionen';
  import { melden } from '../../muster/snackbar.svelte';
  import { tippen } from '../../muster/haptik.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import { untereAktion } from '../../muster/untereAktion';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { durchgaengeSchreiben, durchgaengeVon, planen, positionenVon } from './bestellungPlanen';
  import type { Durchgang, Position } from '../../daten/schema';

  let { onZurueck, onFertig }: { onZurueck: () => void; onFertig: () => void } = $props();

  const bestellung = $derived(bestand.offeneBestellung());
  let bereit = $state(false);
  let fehler = $state('');

  // Beim Öffnen neu planen, was noch nicht abgehakt ist — in der Aufnahme
  // kann sich seit dem letzten Mal eine Bohne, ein Extra Shot oder eine
  // ganze Position geändert haben.
  onMount(() => {
    const b = bestand.offeneBestellung();
    if (!b) {
      bereit = true;
      return;
    }
    durchgaengeSchreiben(b)
      .catch((e) => (fehler = e instanceof Error ? e.message : String(e)))
      .finally(() => (bereit = true));
  });

  const durchgaenge = $derived(bestellung ? durchgaengeVon(bestellung) : []);
  const unplanbar = $derived(bestellung && bereit ? planen(positionenVon(bestellung).filter((p) => !p.durchgangId)).unplanbar : []);

  interface Karte {
    readonly schluessel: string;
    readonly kaffeeId: string;
    readonly durchgaenge: Durchgang[];
  }
  const karten = $derived.by((): Karte[] => {
    const liste: Karte[] = [];
    for (const d of durchgaenge) {
      const schluessel = `${d.kaffeeId}|${d.profilId}`;
      const vorhanden = liste.find((k) => k.schluessel === schluessel);
      if (vorhanden) vorhanden.durchgaenge.push(d);
      else liste.push({ schluessel, kaffeeId: d.kaffeeId, durchgaenge: [d] });
    }
    return liste;
  });

  function kaffeeName(id: string): string {
    return bestand.kaffees.find((k) => k.id === id)?.name ?? 'Bohne';
  }
  function getraenkName(id: string): string {
    return bestand.getraenke.find((g) => g.id === id)?.name ?? 'Getränk';
  }
  function fuer(pos: Position): string {
    const ich = bestand.personen.find((p) => p.standard);
    const wer = !pos.personId ? '' : pos.personId === ich?.id ? ' für dich' : ` für ${bestand.personen.find((p) => p.id === pos.personId)?.vorname ?? 'jemanden'}`;
    return `${getraenkName(pos.getraenkId)}${wer}${pos.modifikatoren.includes('extra-shot') ? ' mit Extra Shot' : ''}`;
  }
  function titel(k: Karte): string {
    const n = k.durchgaenge.length;
    return `${n === 1 ? '1 Bezug' : `${n} Bezüge`} · ${kaffeeName(k.kaffeeId)}`;
  }
  function fuerZeile(k: Karte): string {
    return k.durchgaenge
      .flatMap((d) => d.positionIds.map((id) => bestand.positionen.find((p) => p.id === id)))
      .filter((p): p is Position => !!p)
      .map(fuer)
      .join(', ');
  }
  const istErledigt = (k: Karte) => k.durchgaenge.every((d) => d.erledigt);

  const fertigeKarten = $derived(karten.filter(istErledigt).length);
  const allesFertig = $derived(karten.length > 0 && fertigeKarten === karten.length);
  const dauerMin = $derived(bestellung && bestellung.dauerGeschaetzt > 0 ? Math.max(1, Math.ceil(bestellung.dauerGeschaetzt / 60)) : 0);
  const info = $derived.by(() => {
    const n = karten.length;
    if (n === 0) return 'Noch nichts zu planen.';
    const teile = [n === 1 ? '1 Durchgang' : `${n} Durchgänge`];
    if (dauerMin > 0) teile.push(`ca. ${dauerMin} Min`);
    return `${teile.join(' · ')} · geht weiter, auch wenn du die App schließt`;
  });

  let beschaeftigt = $state(false);

  async function abhaken(k: Karte) {
    if (beschaeftigt) return;
    beschaeftigt = true;
    fehler = '';
    tippen();
    const vorher = k.durchgaenge.map((d) => ({ ...d }));
    try {
      if (istErledigt(k)) {
        await zuruecknehmen(vorher);
        return;
      }
      const angelegt: string[] = [];
      for (const d of k.durchgaenge.filter((x) => !x.erledigt)) {
        const profil = bestand.profile.find((p) => p.id === d.profilId);
        if (!profil) throw new Error('Rezept nicht gefunden');
        const portionen = Math.min(3, Math.max(1, d.positionIds.length)) as 1 | 2 | 3;
        const shot = await shotMitRezeptwerten(profil, 'offen', { chargeId: d.chargeId, portionen, durchgangId: d.id });
        if (shot === 'keineCharge') throw new Error(`Keine Packung an ${kaffeeName(d.kaffeeId)}`);
        angelegt.push(shot.id);
        await schreiben('durchgang', { ...d, shotId: shot.id, erledigt: true });
      }
      melden({ text: `${titel(k)} fertig`, rueckgaengig: () => void zuruecknehmen(vorher, angelegt) });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    } finally {
      beschaeftigt = false;
    }
  }

  /** Haken zurücknehmen: der Durchgang ist wieder offen, sein noch unbewerteter Shot fällt weg. */
  async function zuruecknehmen(vorher: readonly Durchgang[], shotIds?: readonly string[]) {
    for (const d of vorher) {
      const aktuell = bestand.durchgaenge.find((x) => x.id === d.id) ?? d;
      const shotId = aktuell.shotId;
      const shot = shotId ? bestand.shots.find((s) => s.id === shotId) : undefined;
      if (shot && shot.urteil === 'offen' && (!shotIds || shotIds.includes(shot.id))) await loeschen('shot', shot.id);
      const { shotId: _s, ...ohne } = aktuell;
      await schreiben('durchgang', { ...ohne, erledigt: false });
    }
  }

  async function abschliessen() {
    const b = bestellung;
    if (!b) return;
    tippen();
    if (!allesFertig) {
      onFertig();
      return;
    }
    try {
      await schreiben('bestellung', { ...b, status: 'abgeschlossen', abgeschlossenAm: Date.now() });
      onFertig();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<Kopfzeile titel="Plan" {onZurueck} />

{#if !bestellung}
  <p class="info">Keine offene Bestellung.</p>
{:else}
  <p class="info">{info}</p>

  {#if unplanbar.length > 0}
    <p class="fehler" role="alert">
      {#each unplanbar as u (u.position.id)}
        {fuer(u.position)}: {u.grund}.<br />
      {/each}
    </p>
  {/if}

  {#if bereit}
    <div class="karten">
      {#each karten as k (k.schluessel)}
        {@const fertig = istErledigt(k)}
        <Blattliste>
          <button type="button" class="karte" class:fertig aria-pressed={fertig} disabled={beschaeftigt} onclick={() => void abhaken(k)}>
            <span class="haken" aria-hidden="true">
              {#if fertig}
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 10.5l3.2 3.2L15 7" stroke-linecap="round" stroke-linejoin="round" /></svg>
              {/if}
            </span>
            <span class="text">
              <span class="titel">{titel(k)}</span>
              <span class="fuer">{fuerZeile(k)}</span>
            </span>
          </button>
        </Blattliste>
      {/each}
    </div>
  {/if}

  {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}

  <div class="unten" use:untereAktion>
    <Knopf stufe={allesFertig ? 'primaer' : 'sekundaer'} onKlick={() => void abschliessen()}>{allesFertig ? 'Fertig' : 'Später weitermachen'}</Knopf>
  </div>
{/if}

<style>
  .info {
    margin: 0 0 var(--r4);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .karten {
    display: flex;
    flex-direction: column;
    gap: var(--r3);
    margin-bottom: var(--r5);
  }
  .karte {
    width: 100%;
    min-height: var(--zeile);
    display: flex;
    align-items: center;
    gap: var(--r3);
    padding: var(--r2) 0;
    border: none;
    background: transparent;
    color: var(--tinte);
    text-align: left;
    cursor: pointer;
  }
  .haken {
    flex: none;
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid var(--gedaempft);
    border-radius: 50%;
    color: var(--auf-primaer);
  }
  .haken svg {
    width: 18px;
    height: 18px;
  }
  .fertig .haken {
    border-color: var(--primaer);
    background: var(--primaer);
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .titel {
    font-family: var(--schrift-serif);
    font-size: var(--fs-name);
    font-weight: var(--gw-name);
    line-height: 1.25;
  }
  .fuer {
    overflow-wrap: anywhere;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  /* Abgehakt: durchgestrichen und gedämpft in der Farbe, nie über halbe
     Deckkraft (tests/bildsprache). */
  .fertig .titel {
    text-decoration: line-through;
    color: var(--gedaempft);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-neben);
  }
  .unten {
    position: sticky;
    bottom: 0;
    z-index: 1;
    display: flex;
    flex-direction: column;
    margin: 0 calc(-1 * var(--seitenrand));
    padding: var(--r3) var(--seitenrand);
    background: var(--grund);
  }
</style>
