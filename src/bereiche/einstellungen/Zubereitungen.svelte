<script lang="ts">
  // Zubereitungen — E2 (Lastenheft 3.1). Einmal zentral festgelegt:
  // Espresso, V60, Moka … mit ihren Standardgeraeten. Jeder Kaffee bekommt
  // daraus seine Rezepte (bereiche/rezepte.ts). Intern bleiben es Setups,
  // damit keine Id wechselt.
  //
  // Sortierliste aus E1 (Ziehgriff, Vibration): die Reihenfolge hier ist
  // die Reihenfolge von „Geeignet für“ und neuer Rezepte am Kaffee.
  import { bestand } from '../bestand.svelte';
  import { zubereitungenSortieren } from '../rezepte';
  import { kurzname } from '../../domain/rezept';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Sortierliste from '../../muster/Sortierliste.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Blattzeile from '../../muster/Blattzeile.svelte';
  import ProfilIcon, { standardIconVon, profilIconGroesse } from '../../muster/ProfilIcon.svelte';
  import type { Setup } from '../../daten/schema';

  let { onZurueck, onOeffnen }: { onZurueck: () => void; onOeffnen: (id?: string) => void } = $props();

  const liste = $derived(bestand.zubereitungen());

  function geraeteZeile(s: Setup): string {
    const m = bestand.muehlen.find((x) => x.id === s.muehleId);
    const b = bestand.bruehgeraete.find((x) => x.id === s.bruehgeraetId);
    return `${kurzname(b)} · ${kurzname(m)}`;
  }

  function anzahlRezepte(id: string): number {
    return bestand.profile.filter((p) => p.setupId === id).length;
  }
</script>

<Kopfzeile titel="Zubereitungen" {onZurueck} />

<p class="erklaerung">Jeder Kaffee bekommt für jede angehakte Zubereitung ein Rezept mit diesen Geräten. Im Rezept lässt sich ein Gerät abweichend wählen.</p>

{#if liste.length > 0}
  <Sortierliste
    eintraege={liste}
    schluessel={(s) => s.id}
    name={(s) => s.name}
    label="Zubereitungen"
    onUmsortieren={(neu) => void zubereitungenSortieren(neu)}
    onOeffnen={(s) => onOeffnen(s.id)}
  >
    {#snippet zeile(s)}
      {@const icon = standardIconVon(bestand.bruehgeraete.find((b) => b.id === s.bruehgeraetId)?.typ)}
      <span class="zeile">
        <span class="symbol" aria-hidden="true"><ProfilIcon {icon} groesse={profilIconGroesse(icon)} /></span>
        <span class="text">
          <span class="name">{s.name}</span>
          <span class="meta">{geraeteZeile(s)} · {anzahlRezepte(s.id)} {anzahlRezepte(s.id) === 1 ? 'Rezept' : 'Rezepte'}</span>
        </span>
      </span>
    {/snippet}
  </Sortierliste>
{/if}

<div class="neu">
  <Blattliste>
    <Blattzeile label="+ Zubereitung" akzent chevron={false} onKlick={() => onOeffnen()} />
  </Blattliste>
</div>

<style>
  .erklaerung {
    font-family: var(--schrift-sans);
    font-size: var(--fs-erklaerung);
    color: var(--gedaempft);
    margin: 0 0 var(--r4);
  }
  .zeile {
    display: flex;
    align-items: center;
    gap: var(--r3);
    min-width: 0;
  }
  .symbol {
    flex: none;
    display: inline-flex;
    color: var(--gedaempft);
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .name {
    color: var(--tinte);
  }
  .meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  .neu {
    margin-top: var(--r3);
  }
</style>
