<script lang="ts">
  // Musterblatt — Abnahmefläche für E1 (docs/umbau/lastenheft-e1.md, Abschnitt 5).
  //
  // Seit E1 ein Rahmen: jeder Abschnitt liegt in einer eigenen Datei unter
  // ./musterblatt/, damit die drei Baustein-Stränge parallel arbeiten, ohne
  // sich in dieser Datei zu begegnen. Hell und dunkel stehen nicht mehr
  // untereinander, sondern werden umgeschaltet: Sheets und Snackbar liegen
  // über der ganzen Seite und lassen sich nicht zweimal nebeneinander zeigen.
  // Der Umschalter setzt das Theme der ganzen App (wie Einstellungen ·
  // Darstellung), damit auch Tab-Leiste, Sheet und Snackbar mitwechseln;
  // beim Verlassen gilt wieder, was vorher galt.
  import Kopfzeile from '../muster/Kopfzeile.svelte';
  import Segment from '../muster/Segment.svelte';
  import Tokens from './musterblatt/Tokens.svelte';
  import Eingabe from './musterblatt/Eingabe.svelte';
  import Ebenen from './musterblatt/Ebenen.svelte';
  import Bedienung from './musterblatt/Bedienung.svelte';
  import Fachmuster from './musterblatt/Fachmuster.svelte';

  // UX-Korrekturrunde (Regel 12): Kopfzeile setzt jeder Bildschirm selbst.
  let { onZurueck }: { onZurueck: () => void } = $props();

  const vorher = document.documentElement.getAttribute('data-theme');
  let thema = $state<'hell' | 'dunkel'>(
    vorher === 'dunkel' || (vorher === null && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dunkel' : 'hell',
  );

  $effect(() => {
    document.documentElement.setAttribute('data-theme', thema);
  });
  $effect(() => () => {
    if (vorher === null) document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', vorher);
  });
</script>

<div class="musterblatt">
  <Kopfzeile titel="Musterblatt" {onZurueck} />
  <p class="unterschrift">Baukasten E1 · jeder Baustein in allen Zuständen.</p>

  <div class="umschalter">
    <Segment
      optionen={[
        { wert: 'hell', label: 'hell' },
        { wert: 'dunkel', label: 'dunkel' },
      ]}
      wert={thema}
      onWahl={(w) => (thema = w as 'hell' | 'dunkel')}
    />
  </div>

  <Tokens />
  <Bedienung />
  <Eingabe />
  <Ebenen />
  <Fachmuster />
</div>

<style>
  .musterblatt {
    display: flex;
    flex-direction: column;
    gap: var(--r6);
    padding-bottom: calc(var(--r7) + var(--safe-unten));
  }
  .unterschrift {
    margin: calc(var(--r5) * -1) 0 0;
    color: var(--gedaempft);
    font-size: var(--fs-neben);
  }
  .umschalter {
    position: sticky;
    top: 0;
    z-index: 2;
    padding: var(--r2) 0;
    background: var(--grund);
  }

  /* Gemeinsame Abschnittsform für alle Dateien unter ./musterblatt/. */
  .musterblatt :global(.muster) {
    display: flex;
    flex-direction: column;
    gap: var(--r3);
  }
  .musterblatt :global(.muster > h2) {
    margin: 0;
  }
  .musterblatt :global(.thema) {
    background: var(--grund);
    color: var(--tinte);
    border: 1px dashed var(--linie);
    border-radius: var(--r-karte);
    padding: var(--r4);
  }
  .musterblatt :global(.thema.stapel) {
    display: flex;
    flex-direction: column;
    gap: var(--r4);
  }
  .musterblatt :global(.thema.reihe) {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r4);
    align-items: center;
  }
  .musterblatt :global(.hinweis) {
    margin: 0;
    color: var(--gedaempft);
    font-size: var(--fs-neben);
  }
  /* Beschriftung eines Zustands („gedrückt“, „deaktiviert“, „Fehler“ …)
     über dem Beispiel. Die Stränge zeigen Zustände damit einheitlich. */
  .musterblatt :global(.zustand) {
    display: flex;
    flex-direction: column;
    gap: var(--r1);
  }
  .musterblatt :global(.zustand > .zustand-name) {
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
</style>
