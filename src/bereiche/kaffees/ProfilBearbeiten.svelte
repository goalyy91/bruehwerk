<script lang="ts">
  import Feld from '../../muster/Feld.svelte';
  // Rezept bearbeiten (intern: Profil) — eigene Route, Entwurfs-Muster wie
  // KaffeeBearbeiten.svelte: ein Knopf „speichern“, ein echtes „abbrechen“.
  // Loeschen sitzt im ⋯-Menue der Leseansicht (Profilblatt.svelte).
  //
  // E2: Ein Rezept hat keinen Pflichtnamen mehr. Leer heisst: es heisst wie
  // seine Zubereitung. Ein Name macht es zur Variante („Ristretto“). Das
  // Symbol ist weg (Audit F-48) — es folgt der Zubereitung. Geraete waehlt
  // man direkt im Rezept (Profilblatt.svelte, Zeilen mit Auswahl).

  import { untrack } from 'svelte';
  import { bestand, schreiben } from '../bestand.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import AuswahlListe from '../../muster/AuswahlListe.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import type { Profil } from '../../daten/schema';

  let { profilId, onZurueck }: { profilId: string; onZurueck: () => void } = $props();

  const bestehend = $derived(bestand.profile.find((p) => p.id === profilId));

  let entwurf = $state<Profil | undefined>(untrack(() => (bestehend ? $state.snapshot(bestehend) : undefined)));
  let fehler = $state<string | undefined>(undefined);

  const zubereitung = $derived(bestand.setups.find((s) => s.id === entwurf?.setupId));

  async function speichern() {
    if (!entwurf) return;
    fehler = undefined;
    const name = entwurf.name?.trim();
    try {
      await schreiben('profil', { ...$state.snapshot(entwurf), name: name ? name : undefined });
      // Eine neue Zubereitung muss am Kaffee angehakt sein, sonst verschwaende das Rezept aus der Liste.
      const kaffee = bestand.kaffees.find((k) => k.id === entwurf!.kaffeeId);
      if (kaffee && kaffee.zubereitungIds.length > 0 && !kaffee.zubereitungIds.includes(entwurf.setupId)) {
        await schreiben('kaffee', { ...$state.snapshot(kaffee), zubereitungIds: [...kaffee.zubereitungIds, entwurf.setupId] });
      }
      onZurueck();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }
</script>

{#if !entwurf}
  <Kopfzeile titel="Rezept bearbeiten" {onZurueck} />
  <p class="hinweis">Rezept nicht gefunden.</p>
{:else}
  <Kopfzeile titel="Rezept bearbeiten" {onZurueck} />

  <section class="gruppe">
    <Blattliste>
      <div class="formularzeile">
        <Feld
          label="Variante"
          modus="formular"
          anordnung="links"
          platzhalter={zubereitung?.name ?? 'kein eigener Name'}
          hinweis="Leer lassen: das Rezept heißt wie die Zubereitung."
          bind:wert={() => entwurf?.name ?? '', (w) => { if (entwurf) entwurf.name = w; }}
        />
      </div>
      <div class="formularzeile spalte">
        <span class="formularzeile-label">Zubereitung</span>
        <AuswahlListe
          optionen={bestand.zubereitungen().map((s) => ({ wert: s.id, label: s.name }))}
          wert={entwurf.setupId}
          onWahl={(w) => { if (entwurf) entwurf.setupId = w; }}
        />
      </div>
      <!-- Rückmeldung 2026-09-19: Link zum Claude-Chat, in dem dieses Rezept
           besprochen wird — leer lassen heisst "kein Link". -->
      <div class="formularzeile">
        <Feld
          label="Chat-Link"
          typ="url"
          modus="formular"
          anordnung="links"
          platzhalter="https://…"
          bind:wert={() => entwurf?.chatLink ?? '', (w) => { if (entwurf) entwurf.chatLink = w.trim() === '' ? undefined : w.trim(); }}
        />
      </div>
    </Blattliste>
  </section>

  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={speichern} deaktiviert={entwurf.setupId === ''}>Speichern</Knopf>
    <Knopf stufe="still" onKlick={onZurueck}>Abbrechen</Knopf>
  </div>

  {#if fehler}
    <p class="fehler">Nicht gespeichert: {fehler} — nochmal versuchen.</p>
  {/if}
{/if}

<style>
  .gruppe {
    margin-bottom: var(--r5);
  }
  .gruppe :global(.formularzeile) {
    border-bottom: none;
  }
  .formularzeile.spalte .formularzeile-label {
    width: auto;
  }
  .knopfreihe {
    display: flex;
    gap: var(--r3);
    margin-top: var(--r4);
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-satz);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-top: var(--r3);
  }
</style>
