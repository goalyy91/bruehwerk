<script module lang="ts">
  // Exportiert (Aufrufer: ShotErfassung.svelte), damit dort dieselbe Form
  // benutzt statt ein zweites Mal abgetippt wird — dieselbe Loesung wie
  // Parameterkachel.svelte's exportiertes ParameterSymbol.
  export type IstGegenZielZeile = {
    // 'Durchlaufzeit' ergaenzt fuer Pour-Over-Geraete mit Fuehrungswert
    // 'durchlaufzeit' (K7) — ShotErfassung.svelte beschriftet die dritte
    // Zeile je nach Bruehgeraet, dieselbe Logik wie Profilblatt.svelte.
    label: 'Output' | 'Preinfusion' | 'Zeit' | 'Durchlaufzeit';
    einheit: string;
    ziel: number;
    spielraum: number;
    messreihe?: { min: number; max: number };
    /** Zeigt/liest diese Zeile als m:ss statt Sekunden (K7, Durchlaufzeit). */
    mmss?: boolean;
  };
</script>

<script lang="ts">
  // Muster 5 · Ist gegen Ziel (Übergabe, Abschnitt 2 · K3 K5 K6).
  // Ziel im Gruppenkopf (11 px Versalien), Ist-Werte mit dem Ziel vorbelegt.
  // Reihenfolge Output → Preinfusion → Zeit. Alle Werte rechtsbündig in
  // fester Spalte — als CSS-Grid über alle Zeilen, damit die Spalte
  // unabhängig von den einzelnen Zeileninhalten bündig bleibt.
  //
  // E1 (Lastenheft Abschnitt 4, plan-e1.md Strang A): neues Aussehen bei
  // gleicher Schnittstelle — Felder mit sichtbarer Grenze und Fokus, Zahlen
  // deutsch, Abweichungssatz aus muster/abweichung.ts („2 g mehr als Ziel“,
  // dieselbe Formulierung wie die Messzeile). Nachfolger der Ist-Zeile ist
  // Messzeile.svelte (Stepper statt Tippen); der Umbau der Shot-Erfassung
  // darauf ist E5.
  //
  // Visueller Redesign-Reset (Handoff 3.9, Fassung „Finalisierung"): der
  // Führungswert bekommt keine Sonderauszeichnung mehr — kein 44-px-Sprung,
  // kein gefüllter Kreis, kein Wort. Er steht als gewöhnlicher erster
  // Zielwert da; fachlich bleibt er führend, visuell ist er es nicht mehr
  // (Designprinzip 9 des Handoffs).
  //
  // Zustände je Zeile: vorbelegt (Ring) · überschrieben (gefüllter Punkt) ·
  // außerhalb des Spielraums (Abweichung als Satz) · außerhalb der
  // Messreihe (halbes Zeichen, kein Vorschlag) K67 K75.

  import { untrack } from 'svelte';
  import { alsMinutenSekunden, ausMinutenSekunden } from '../domain/zeit';
  import { pruefeSpielraum, SPIELRAUM_VORGABE, type GemesseneGroesse } from '../domain/spielraum';
  import { zahl, mitEinheit, liesZahl } from '../domain/zahl';
  import { beschreibeAbweichung } from './abweichung';

  let {
    titel,
    zeilen,
    onAenderung,
  }: { titel: string; zeilen: IstGegenZielZeile[]; onAenderung?: (werte: readonly number[], beruehrt: readonly boolean[]) => void } = $props();

  // zeilen liefert nur die Startbelegung (K3: Ist mit dem Ziel vorbelegt);
  // danach lebt der Zustand in der Komponente. untrack() macht das
  // Nur-einmal-lesen explizit.
  const ist = $state<number[]>(untrack(() => zeilen.map((z) => z.ziel)));
  const beruehrt = $state<boolean[]>(untrack(() => zeilen.map(() => false)));

  // Optionaler Auswaertsweg fuer echte Bildschirme (Shot-Erfassung, Paket
  // 03): die Musterblatt-Demo braucht ihn nicht, deshalb bleibt er ein Prop
  // statt eines Pflichtfelds.
  $effect(() => {
    // E4: `beruehrt` sagt, welche Werte nur vorausgefuellt stehen blieben.
    onAenderung?.(ist, beruehrt);
  });

  // E1: liesZahl statt Number(): versteht Komma und Punkt, und ein leeres
  // oder unlesbares Feld wird nicht still zu 0 (K64) — es zeigt wieder den
  // letzten Wert.
  function aendern(i: number, feld: HTMLInputElement) {
    const zeile = zeilen[i];
    if (!zeile) return;
    const neu = zeile.mmss ? (feld.value.trim() === '' ? null : ausMinutenSekunden(feld.value)) : liesZahl(feld.value);
    if (neu === null) {
      feld.value = anzeige(zeile, ist[i] ?? zeile.ziel);
      return;
    }
    ist[i] = neu;
    beruehrt[i] = true;
    feld.value = anzeige(zeile, neu);
  }

  function anzeige(zeile: IstGegenZielZeile, wert: number): string {
    return zeile.mmss ? alsMinutenSekunden(wert) : zahl(wert, { stellen: 2 });
  }

  const id = $props.id();

  // Preinfusion hat keinen eigenen Spielraum und misst sich wie die Zeit
  // (der Aufrufer reicht dafuer spielraum.zeit herein).
  const GROESSE: Record<IstGegenZielZeile['label'], GemesseneGroesse> = {
    Output: 'output',
    Preinfusion: 'zeit',
    Zeit: 'zeit',
    Durchlaufzeit: 'durchlaufzeit',
  };

  // Eine Quelle fuer den Spielraum (Audit F-17 + F-46): vorher rechnete diese
  // Zeile selbst, ohne das Epsilon der Domaene — Ziel 25,2 g, Ist 25,6 g galt
  // als ausserhalb.
  function ausserhalbSpielraum(zeile: IstGegenZielZeile, wert: number): boolean {
    const groesse = GROESSE[zeile.label];
    return !pruefeSpielraum(groesse, zeile.ziel, wert, { ...SPIELRAUM_VORGABE, [groesse]: zeile.spielraum }).innerhalb;
  }

  function ausserhalbMessreihe(zeile: IstGegenZielZeile, wert: number): boolean {
    if (!zeile.messreihe) return false;
    return wert < zeile.messreihe.min || wert > zeile.messreihe.max;
  }
</script>

<div class="feld" role="group" aria-labelledby="{id}-titel">
  <div class="gruppenkopf" id="{id}-titel">{titel}</div>
  {#each zeilen as zeile, i (zeile.label)}
    {@const wert = ist[i] ?? zeile.ziel}
    {@const beruehrtI = beruehrt[i] ?? false}
    {@const ausserMessreihe = ausserhalbMessreihe(zeile, wert)}
    <div class="zeile">
      <span
        class="zeichen"
        class:halb={ausserMessreihe}
        class:voll={beruehrtI && !ausserMessreihe}
        class:ring={!beruehrtI}
        aria-hidden="true"
      ></span>
      <label class="label" for="{id}-{i}">{zeile.label}</label>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="rahmen" onclick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
        <input
          id="{id}-{i}"
          class="wert"
          type="text"
          inputmode={zeile.mmss ? 'text' : 'decimal'}
          value={anzeige(zeile, wert)}
          aria-describedby={ausserMessreihe || (beruehrtI && ausserhalbSpielraum(zeile, wert)) ? `${id}-${i}-satz` : undefined}
          onchange={(e) => aendern(i, e.currentTarget)}
        />
        <!-- m:ss traegt die Einheit schon im Doppelpunkt — "3:05 s" waere doppelt. -->
        {#if !zeile.mmss}<span class="einheit">{zeile.einheit}</span>{/if}
      </div>
    </div>
    {#if ausserMessreihe}
      <div class="satz" id="{id}-{i}-satz">
        außerhalb der Messreihe · {zahl(zeile.messreihe?.min ?? 0)} bis {mitEinheit(zeile.messreihe?.max ?? 0, zeile.einheit)} ·
        Vorschlag entfällt
      </div>
    {:else if beruehrtI && ausserhalbSpielraum(zeile, wert)}
      <div class="satz" id="{id}-{i}-satz">
        {beschreibeAbweichung(GROESSE[zeile.label], zeile.ziel, wert, { spielraum: zeile.spielraum, einheit: zeile.einheit, stellen: zeile.mmss ? 0 : 1 }).satz}
        · Spielraum ± {mitEinheit(zeile.spielraum, zeile.einheit)}
      </div>
    {/if}
  {/each}
</div>

<style>
  .feld {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    column-gap: var(--r3);
    row-gap: var(--r2);
    padding: var(--r4);
    background: var(--blatt);
    border-radius: var(--r-karte);
  }
  .gruppenkopf {
    grid-column: 1 / -1;
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    font-weight: var(--gw-stark);
    color: var(--gedaempft);
  }
  .zeile {
    display: contents;
  }
  .label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    color: var(--tinte);
  }
  /* Feld nach Lastenheft: sichtbare Grenze (Feldrand), Fokus 2 px Akzent,
     Einheit im Feld. Feste Breite: ein <input> in einer auto-Spalte nähme
     sonst die Browser-Standardbreite (~20 Zeichen) — Rückmeldung 2026-09-11. */
  .rahmen {
    display: flex;
    align-items: center;
    gap: var(--r1);
    width: var(--wertfeld-breite);
    min-height: var(--tap);
    padding: 0 var(--r3);
    background: var(--blatt);
    border: 1px solid var(--feldrand);
    border-radius: var(--r-feld);
    cursor: text;
  }
  .rahmen:focus-within {
    border-color: var(--akzent);
    box-shadow: 0 0 0 1px var(--akzent);
  }
  .wert {
    flex: 1;
    min-width: 0;
    height: calc(var(--tap) - 2px);
    padding: 0;
    border: none;
    background: transparent;
    text-align: right;
    font-family: var(--schrift-sans);
    font-size: var(--fs-abschnitt);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
  }
  .wert:focus,
  .wert:focus-visible {
    outline: none;
  }
  .einheit {
    flex: none;
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .satz {
    grid-column: 2 / -1;
    margin-top: calc(var(--r1) * -1);
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--achtung);
  }

  /* Herkunft (K54): Ring = übernommen (vorbelegt), Punkt = gemessen,
     halb = außerhalb der Messreihe. */
  .zeichen {
    flex: none;
    width: var(--zeichen);
    height: var(--zeichen);
    border-radius: 50%;
  }
  .zeichen.ring {
    border: 1px solid var(--gedaempft);
  }
  .zeichen.voll {
    background: var(--tinte);
  }
  .zeichen.halb {
    border: 1px solid var(--achtung);
    background: linear-gradient(90deg, var(--achtung) 50%, transparent 50%);
  }
</style>
