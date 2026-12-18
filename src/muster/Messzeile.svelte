<script lang="ts">
  // Messzeile — großer Stepper mit Label und Abweichung darunter
  // (Lastenheft E1, Abschnitt 4; plan-e1.md Strang A). Nachfolger der
  // Ist-Zeile in IstGegenZiel.
  //
  // Die Abweichung steht als Satz, nicht als Zahl mit Vorzeichen: „2 g mehr
  // als Ziel“ in Achtung, „im Rahmen“ / „genau im Ziel“ in Gut (K6). Ob es
  // eine Abweichung ist, entscheidet die Domäne (pruefeSpielraum über
  // beschreibeAbweichung) — diese Zeile rechnet nicht selbst (F-46).
  //
  // Nur gemessene Größen (Output, Zeit, Durchlaufzeit; Preinfusion misst
  // sich wie die Zeit). Input und Mahlgrad haben keinen Spielraum und
  // gehören nicht hierher, sondern in einen Stepper oder eine Wertkachel.
  import type { GemesseneGroesse } from '../domain/spielraum';
  import { mitEinheit } from '../domain/zahl';
  import { beschreibeAbweichung } from './abweichung';
  import Stepper from './Stepper.svelte';

  let {
    label,
    groesse,
    ziel,
    wert = $bindable(null),
    onAendern,
    spielraum,
    einheit,
    schritt = 1,
    stellen,
    min = 0,
    max,
    deaktiviert = false,
  }: {
    label: string;
    groesse: GemesseneGroesse;
    ziel: number;
    /** `null` = noch nicht gemessen: keine Abweichung, der erste Schritt beginnt beim Ziel. */
    wert?: number | null;
    onAendern?: (wert: number) => void;
    /** Spielraum dieses Profils; ohne Angabe die Vorgabe (± 2 s, ± 0,4 g, ± 5 s). */
    spielraum?: number;
    einheit: string;
    schritt?: number;
    stellen?: number;
    min?: number;
    max?: number;
    deaktiviert?: boolean;
  } = $props();

  const id = $props.id();
  const nachkomma = $derived(stellen ?? (String(schritt).split('.')[1]?.length ?? 0));
  const abweichung = $derived(
    wert === null || wert === undefined
      ? null
      : beschreibeAbweichung(groesse, ziel, wert, { spielraum, einheit, stellen: nachkomma }),
  );
</script>

<div class="messzeile" role="group" aria-labelledby="{id}-label">
  <div class="kopf">
    <span class="label" id="{id}-label">{label}</span>
    <span class="ziel">Ziel {mitEinheit(ziel, einheit, { stellen: nachkomma })}</span>
  </div>
  <Stepper
    {label}
    bind:wert
    {onAendern}
    {schritt}
    {min}
    {max}
    stellen={nachkomma}
    {einheit}
    groesse="gross"
    {deaktiviert}
    startwert={ziel}
  />
  <p class="abweichung {abweichung?.ton ?? ''}" aria-live="polite">
    {#if abweichung}
      <span class="punkt" aria-hidden="true"></span>{abweichung.satz}
    {:else}
      noch nicht gemessen
    {/if}
  </p>
</div>

<style>
  .messzeile {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
    padding: var(--r4);
    background: var(--blatt);
    border-radius: var(--r-karte);
  }
  .kopf {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--r3);
  }
  .label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    color: var(--tinte);
  }
  .ziel {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-variant-numeric: var(--zahl-features);
    color: var(--gedaempft);
  }
  .abweichung {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--r2);
    min-height: 1.5em;
    margin: 0;
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
    color: var(--gedaempft);
  }
  .abweichung.gut {
    color: var(--gut);
  }
  .abweichung.achtung {
    color: var(--achtung);
  }
  .punkt {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }
</style>
