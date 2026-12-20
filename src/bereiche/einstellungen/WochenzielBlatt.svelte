<script lang="ts">
  // Wochenziel der Aromaschule als Blatt (E5, Lastenheft 4.2 und 4.4):
  // aus den Einstellungen und aus der Kachel „Diese Woche“ dieselbe Stelle.
  // Jede Änderung gilt sofort (Feld-Modus „sofort“, 4.6) — „Fertig“
  // schließt nur. Das Ziel steuert nur Hinweise, nie die Leitner-Intervalle.
  import Sheet from '../../muster/Sheet.svelte';
  import Stepper from '../../muster/Stepper.svelte';
  import { bestand } from '../bestand.svelte';
  import { einstellungAendern } from '../einstellungAendern';

  let { offen = $bindable(false) }: { offen?: boolean } = $props();

  const ziel = $derived(bestand.einstellungen?.uebungZielProWoche ?? null);

  async function aendern(wert: number) {
    await einstellungAendern('uebungZielProWoche', wert > 0 ? wert : undefined);
  }
</script>

<Sheet bind:offen titel="Wochenziel">
  <p class="erklaerung">Übungsdurchgänge pro Woche. Das Ziel steuert nur die Hinweise, nicht, wann ein Aroma wieder dran ist.</p>
  <div class="stepper">
    <Stepper label="Wochenziel" wert={ziel} startwert={2} schritt={1} min={0} max={14} einheit="×" groesse="gross" onAendern={(w) => void aendern(w)} />
  </div>
</Sheet>

<style>
  .erklaerung {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
    margin: 0 0 var(--r4);
  }
  .stepper {
    display: flex;
    justify-content: center;
    padding: var(--r2) 0 var(--r4);
  }
</style>
