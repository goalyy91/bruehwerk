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
  import { verschnittNehmer } from '../../domain/plan';
  import Auswahlchips from '../../muster/Auswahlchips.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import BezugErfassen from './BezugErfassen.svelte';
  import { mitEinheit } from '../../domain/zahl';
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

  // ---- „½ Shot übrig“ (Nachzug 20.12.2026, Julian) -------------------------
  // Leise: eine Zeile in der Karte, keine Warnung, „×“ legt sie weg. Wer den
  // halben Shot nehmen kann, rechnet domain/plan.ts::verschnittNehmer — nur
  // halbe Getränke derselben Bohne mit demselben Rezept, die noch nicht
  // abgehakt sind und einen Extra Shot zulassen.
  function nehmer(k: Karte): Position[] {
    if (!bestellung || istErledigt(k) || bestellung.verschnittVerworfen?.includes(k.schluessel)) return [];
    const offen = k.durchgaenge
      .filter((d) => !d.erledigt)
      .flatMap((d) => d.positionIds.map((id) => bestand.positionen.find((p) => p.id === id)))
      .filter((p): p is Position => !!p);
    const plan = offen.map((p) => ({
      id: p.id,
      getraenkId: p.getraenkId,
      kaffeeId: p.kaffeeId,
      profilId: k.durchgaenge[0]!.profilId,
      anteilBezug: bestand.getraenke.find((g) => g.id === p.getraenkId)?.basis.anteilBezug ?? 'ganz',
      modifikatoren: p.modifikatoren,
    }));
    const ids = new Set(verschnittNehmer(plan).map((p) => p.id));
    // Gleiche Person, gleiches Getränk: eine Wahl, nicht drei gleiche Chips.
    const gesehen = new Set<string>();
    return offen.filter((p) => {
      if (!ids.has(p.id) || !bestand.getraenke.find((g) => g.id === p.getraenkId)?.extraShotMoeglich) return false;
      const k = `${p.personId ?? ''}|${p.getraenkId}`;
      if (gesehen.has(k)) return false;
      gesehen.add(k);
      return true;
    });
  }

  function nehmerLabel(p: Position, alle: readonly Position[]): string {
    const ich = bestand.personen.find((x) => x.standard);
    const name = !p.personId ? getraenkName(p.getraenkId) : p.personId === ich?.id ? 'Mich' : (bestand.personen.find((x) => x.id === p.personId)?.vorname ?? 'Jemanden');
    const doppelt = alle.filter((x) => x.personId === p.personId).length > 1;
    return doppelt && p.personId ? `${name} (${getraenkName(p.getraenkId)})` : name;
  }

  async function extraShotFuer(pos: Position) {
    const b = bestellung;
    if (!b) return;
    tippen();
    try {
      await schreiben('position', { ...pos, modifikatoren: [...pos.modifikatoren, 'extra-shot'] });
      await durchgaengeSchreiben(bestand.offeneBestellung() ?? b);
      melden({
        text: `Extra Shot: ${fuer(pos)}`,
        rueckgaengig: () =>
          void (async () => {
            const jetzt = bestand.positionen.find((p) => p.id === pos.id);
            if (jetzt) await schreiben('position', { ...jetzt, modifikatoren: jetzt.modifikatoren.filter((m) => m !== 'extra-shot') });
            const offen = bestand.offeneBestellung();
            if (offen) await durchgaengeSchreiben(offen);
          })(),
      });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  /**
   * E5c: Werte je Bezug. Die Zeile unter der Karte öffnet ein Blatt mit den
   * Rezeptwerten; gespeichert wird am Shot des Bezugs.
   */
  let erfassen = $state<{ durchgang: Durchgang; titel: string } | undefined>(undefined);
  let erfassenOffen = $state(false);
  function erfassenOeffnen(d: Durchgang, i: number, k: Karte) {
    erfassen = { durchgang: d, titel: k.durchgaenge.length > 1 ? `Bezug ${i + 1} · ${kaffeeName(k.kaffeeId)}` : `Bezug · ${kaffeeName(k.kaffeeId)}` };
    erfassenOffen = true;
  }
  function bezugTitel(k: Karte, i: number): string {
    return k.durchgaenge.length > 1 ? `Bezug ${i + 1} · Werte` : 'Werte erfassen';
  }
  function bezugMeta(d: Durchgang): string {
    const shot = d.shotId ? bestand.shots.find((s) => s.id === d.shotId) : undefined;
    const gemessen = shot && (shot.vorausgefuellt?.length ?? 3) < 3;
    if (!shot || !gemessen) return 'aus dem Rezept · antippen zum Erfassen';
    return `${mitEinheit(shot.ist.output, 'g', { stellen: 1 })} · ${mitEinheit(shot.ist.zeit, 's', { stellen: 0 })} erfasst`;
  }

  async function verschnittWeglegen(k: Karte) {
    const b = bestellung;
    if (!b) return;
    await schreiben('bestellung', { ...b, verschnittVerworfen: [...(b.verschnittVerworfen ?? []), k.schluessel] });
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
          {#each k.durchgaenge as d, i (d.id)}
            <Zeile titel={bezugTitel(k, i)} meta={bezugMeta(d)} onKlick={() => erfassenOeffnen(d, i, k)} />
          {/each}
          {@const kandidaten = nehmer(k)}
          {#if kandidaten.length > 0}
            <div class="rest">
              <div class="rest-kopf">
                <p class="rest-satz">½ Shot übrig · als Extra Shot für</p>
                <button type="button" class="rest-weg druck" aria-label="½ Shot übrig weglegen" onclick={() => void verschnittWeglegen(k)}>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke-linecap="round" /></svg>
                </button>
              </div>
              <Auswahlchips
                name="Extra Shot für"
                optionen={kandidaten.map((p) => ({ wert: p.id, label: nehmerLabel(p, kandidaten) }))}
                gewaehlt={[]}
                onWahl={(w) => {
                  const pos = kandidaten.find((p) => p.id === w[0]);
                  if (pos) void extraShotFuer(pos);
                }}
              />
            </div>
          {/if}
        </Blattliste>
      {/each}
    </div>
  {/if}

  {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}

  {#if erfassen}
    {#key erfassen.durchgang.id}
      <BezugErfassen durchgang={erfassen.durchgang} titel={erfassen.titel} bind:offen={erfassenOffen} onGespeichert={(text) => melden({ text })} />
    {/key}
  {/if}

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
  /* ½ Shot übrig: leise, gedämpft, keine Warnfarbe. */
  .rest {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
    padding: var(--r2) 0 var(--r3);
    border-top: 1px solid var(--linie);
  }
  .rest-kopf {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r2);
  }
  .rest-satz {
    margin: 0;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .rest-weg {
    flex: none;
    width: var(--tap);
    height: var(--tap);
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--gedaempft);
    cursor: pointer;
  }
  .rest-weg svg {
    width: 16px;
    height: 16px;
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
