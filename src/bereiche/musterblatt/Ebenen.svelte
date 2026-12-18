<script lang="ts">
  // Musterblatt · Abschnitt „Ebenen“. Strang B · Ebenen: Sheet, Auswahl, Snackbar, Sortierliste. Bis zum Umbau stehen hier die bisherigen Auswahl-Muster.
  // Theme kommt vom Rahmen (Musterblatt.svelte, Umschalter hell/dunkel);
  // Abschnittsklassen .muster, .thema, .hinweis stehen dort global.
  import Einzelauswahl from '../../muster/Einzelauswahl.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Kontextmenue from '../../muster/Kontextmenue.svelte';
  import AuswahlListe from '../../muster/AuswahlListe.svelte';
  let einzelauswahlDemo = $state('b');
  let auswahllisteDemo = $state('uebernommen');
</script>
<section class="muster">
  <h2>Einzelauswahl · Formulare</h2>
  <div class="thema stapel">
    <Einzelauswahl
      optionen={[
        { wert: 'a', label: 'Single' },
        { wert: 'b', label: 'Blend' },
      ]}
      wert={einzelauswahlDemo}
      onWahl={(w) => (einzelauswahlDemo = w)}
    />
  </div>
</section>

<section class="muster">
  <h2>AuswahlListe · Zuklappbares Auswahlfeld</h2>
  <div class="thema">
    <AuswahlListe
      optionen={[
        { wert: 'gemessen', label: 'gemessen', symbol: 'punkt' },
        { wert: 'uebernommen', label: 'übernommen', symbol: 'ring' },
        { wert: 'geschaetzt', label: 'geschätzt', symbol: 'gestrichelt' },
      ]}
      wert={auswahllisteDemo}
      onWahl={(w) => (auswahllisteDemo = w)}
    />
  </div>
</section>

<section class="muster">
  <h2>Kontextmenü · Sekundäraktionen</h2>
  <div class="thema reihe">
    <Kopfzeile titel="Timemore Sculptor" onZurueck={() => {}}>
      {#snippet aktion()}
        <Kontextmenue
          eintraege={[
            { text: 'bearbeiten', onWahl: () => {} },
            { text: 'löschen', kritisch: true, onWahl: () => {} },
          ]}
        />
      {/snippet}
    </Kopfzeile>
  </div>
</section>
