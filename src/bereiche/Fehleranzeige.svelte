<script lang="ts">
  // Fehleranzeige statt leerem Bildschirm (20.12.2026, nach dem Merge von
  // E5c: „Es öffnet sich nur ein schwarzer bzw. weißer Bildschirm“).
  //
  // Fängt einen Fehler beim Aufbau der Oberfläche ab (svelte:boundary in
  // App.svelte) und zeigt, was passiert ist — als Text zum Kopieren, damit
  // er weitergegeben werden kann. Dazu zwei Auswege, die ohne den Rest der
  // App funktionieren: die Daten als Datei sichern (liest direkt aus
  // IndexedDB, nicht aus dem Bildschirmzustand) und neu laden.
  //
  // Die Daten selbst rührt diese Anzeige nicht an.
  import { exportiere } from '../daten/export';
  import Knopf from '../muster/Knopf.svelte';

  let { fehler, onNeuLaden }: { fehler: unknown; onNeuLaden: () => void } = $props();

  const text = $derived.by(() => {
    if (fehler instanceof Error) {
      const stapel = (fehler.stack ?? '').split('\n').slice(0, 6).join('\n');
      return `${fehler.name}: ${fehler.message}\n${stapel}`;
    }
    return String(fehler);
  });

  let meldung = $state('');

  async function kopieren() {
    try {
      await navigator.clipboard.writeText(`Brühwerk-Fehler\n${location.href}\n${navigator.userAgent}\n\n${text}`);
      meldung = 'Kopiert.';
    } catch {
      meldung = 'Kopieren ging nicht — bitte abfotografieren.';
    }
  }

  async function sichern() {
    try {
      const datei = await exportiere();
      const blob = new Blob([JSON.stringify(datei, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bruehwerk-export-${new Date(datei.erzeugtAm).toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      meldung = 'Sicherungsdatei gespeichert.';
    } catch (e) {
      meldung = `Sichern ging nicht: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
</script>

<main class="fehleranzeige">
  <h1>Hier ist etwas schiefgelaufen</h1>
  <p class="satz">Deine Daten sind unverändert auf dem Gerät. Schick mir bitte den Text unten — damit lässt sich der Fehler finden.</p>
  <pre class="text">{text}</pre>
  <div class="knoepfe">
    <Knopf stufe="primaer" onKlick={() => void kopieren()}>Fehlertext kopieren</Knopf>
    <Knopf stufe="sekundaer" onKlick={() => void sichern()}>Daten als Datei sichern</Knopf>
    <Knopf stufe="still" onKlick={onNeuLaden}>Neu laden</Knopf>
  </div>
  {#if meldung}<p class="satz" role="status">{meldung}</p>{/if}
</main>

<style>
  .fehleranzeige {
    min-height: 100dvh;
    padding: calc(var(--r6) + var(--safe-oben, 0px)) var(--seitenrand) var(--r6);
    background: var(--grund);
    color: var(--tinte);
    display: flex;
    flex-direction: column;
    gap: var(--r4);
  }
  h1 {
    margin: 0;
  }
  .satz {
    margin: 0;
    color: var(--satz);
  }
  .text {
    margin: 0;
    padding: var(--r3);
    background: var(--blatt);
    border: 1px solid var(--linie);
    border-radius: var(--r-feld);
    font-size: var(--fs-klein);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: text;
  }
  .knoepfe {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
</style>
