<script lang="ts">
  // Musterblatt · Abschnitt „Bedienung“. Strang C · Bedienung und Listen: Knopf, Kopfzeile, Zeile, Schalter, Segment, Chips, Auswahlchips, Leerzustand.
  // Theme kommt vom Rahmen (Musterblatt.svelte, Umschalter hell/dunkel);
  // Abschnittsklassen .muster, .thema, .hinweis stehen dort global.
  import Chips from '../../muster/Chips.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Blattzeile from '../../muster/Blattzeile.svelte';
  import Segment from '../../muster/Segment.svelte';
  import Kaffeekarte from '../../muster/Kaffeekarte.svelte';
  let schalterDemo = $state(true);
  let segmentDemo = $state('single');
</script>
<section class="muster">
  <h2>3 · Chip-Auswahl mit Stärke im Chip</h2>
  <div class="thema">
    <Chips
      gruppen={[
        {
          titel: 'Geschmack',
          chips: [
            { id: 'sauer', label: 'zu sauer' },
            { id: 'bitter', label: 'zu bitter' },
            { id: 'duenn', label: 'dünn' },
            { id: 'flach', label: 'flach' },
            { id: 'adstringent', label: 'adstringent' },
            { id: 'brandig', label: 'brandig' },
          ],
        },
        {
          titel: 'Lauf',
          chips: [
            { id: 'schnell', label: 'zu schnell' },
            { id: 'langsam', label: 'zu langsam' },
            { id: 'ungleich', label: 'ungleichmäßig' },
          ],
        },
      ]}
    />
  </div>
</section>

<section class="muster">
  <h2>Schalter · Formulare</h2>
  <div class="thema stapel">
    <Schalter label="entkoffeiniert" an={schalterDemo} onWahl={(a) => (schalterDemo = a)} />
  </div>
</section>

<section class="muster">
  <h2>Segment · Gleich breite Felder</h2>
  <div class="thema">
    <Segment
      optionen={[
        { wert: 'single', label: 'Single Origin' },
        { wert: 'blend', label: 'Blend' },
      ]}
      wert={segmentDemo}
      onWahl={(w) => (segmentDemo = w)}
    />
  </div>
</section>

<section class="muster">
  <h2>Kaffeekarte</h2>
  <div class="thema">
    <Kaffeekarte name="Espresso Entcoffeiniert" roester="Café Langen" roestgrad={4} bewertung={3.5} onOeffnen={() => {}} />
  </div>
</section>

<section class="muster">
  <h2>Kopfzeile · Standard</h2>
  <div class="thema">
    <Kopfzeile titel="Espresso Entcoffeiniert" onZurueck={() => {}} />
  </div>
</section>

<section class="muster">
  <h2>Kopfzeile · Groß (32/600)</h2>
  <div class="thema stapel">
    <Kopfzeile titel="Espresso Entcoffeiniert" onZurueck={() => {}} gross />
    <Kopfzeile titel="Kaffees" gross />
  </div>
</section>

<section class="muster">
  <h2>Knopf · Hierarchie</h2>
  <div class="thema reihe">
    <Knopf stufe="primaer"><span>speichern</span></Knopf>
    <Knopf stufe="sekundaer"><span>abbrechen</span></Knopf>
    <Knopf stufe="still"><span>verwerfen</span></Knopf>
    <Knopf stufe="kritisch"><span>löschen</span></Knopf>
    <Knopf stufe="primaer" deaktiviert><span>speichern</span></Knopf>
  </div>
</section>

<section class="muster">
  <h2>Blattliste · Blattzeile</h2>
  <div class="thema">
    <Blattliste>
      <Blattzeile label="Timemore Sculptor" betont onKlick={() => {}} />
      <Blattzeile label="Kaffeeklatsch, entkoffeiniert" meta="Espresso · ausgeblendet" gedaempft onKlick={() => {}} />
      <Blattzeile label="Geräte verwalten" akzent onKlick={() => {}} />
      <Blattzeile label="+ Setup" akzent chevron={false} onKlick={() => {}} />
    </Blattliste>
  </div>
</section>
