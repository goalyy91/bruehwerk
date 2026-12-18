<script lang="ts">
  // Musterblatt · Abschnitt „Eingabe“. Strang A · Eingabe: Feld, Stepper, Wertkachel, Messzeile. Bis zum Umbau stehen hier die bisherigen Eingabe-Muster.
  // Theme kommt vom Rahmen (Musterblatt.svelte, Umschalter hell/dunkel);
  // Abschnittsklassen .muster, .thema, .hinweis stehen dort global.
  import IstGegenZiel from '../../muster/IstGegenZiel.svelte';
  import DoppelteEinheit from '../../muster/DoppelteEinheit.svelte';
  import Werteliste from '../../muster/Werteliste.svelte';
  import Suchfeld from '../../muster/Suchfeld.svelte';
  import Parameterkachel from '../../muster/Parameterkachel.svelte';
  let suchfeldDemo = $state('');
  import Blattliste from '../../muster/Blattliste.svelte';
</script>
<section class="muster">
  <h2>5 · Ist gegen Ziel</h2>
  <div class="thema">
    <IstGegenZiel
      titel="Espresso Entcoffeiniert"
      zeilen={[
        { label: 'Output', einheit: 'g', ziel: 38.4, spielraum: 0.4, messreihe: { min: 30, max: 42 } },
        { label: 'Preinfusion', einheit: 's', ziel: 4, spielraum: 2 },
        { label: 'Zeit', einheit: 's', ziel: 30, spielraum: 2 },
      ]}
    />
  </div>
</section>

<section class="muster">
  <h2>6 · Doppelte Einheit</h2>
  <div class="thema">
    <DoppelteEinheit
      fuehrendWert="121"
      fuehrendEinheit="°C Kessel"
      abgeleitetWert="94"
      abgeleitetEinheit="°C Gruppe"
      leerzeichenVorEinheit={false}
    />
  </div>
</section>

<section class="muster">
  <h2>Suchfeld</h2>
  <div class="thema">
    <Suchfeld wert={suchfeldDemo} onWert={(w) => (suchfeldDemo = w)} />
  </div>
</section>

<section class="muster">
  <h2>Parameterkachel · Raster</h2>
  <div class="thema">
    <div class="parameter-raster">
      <Parameterkachel symbol="input" label="Input" wert={18} einheit="g" onAendern={() => {}} />
      <Parameterkachel symbol="mahlgrad" label="Mahlgrad" wert="3,65" onAendern={() => {}} />
      <Parameterkachel symbol="preinfusion" label="Preinfusion" wert={4} einheit="s" onAendern={() => {}} />
      <Parameterkachel symbol="bruehgruppe" label="Brühgruppe" wert="≈94" einheit="°C" />
      <Parameterkachel symbol="output" label="Output" wert={38.4} einheit="g" onAendern={() => {}} />
      <Parameterkachel symbol="zeit" label="Zeit" wert={undefined} einheit="s" onAendern={() => {}} />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Werteliste · Zeilen mit Wertfeld</h2>
  <div class="thema">
    <Werteliste
      zeilen={[
        { label: 'Zeit ±', wert: 2, einheit: 's', onAendern: () => {} },
        { label: 'Output ±', wert: 0.4, einheit: 'g', onAendern: () => {} },
        { label: 'Durchlaufzeit ±', wert: 5, einheit: 's', onAendern: () => {} },
      ]}
    />
  </div>
</section>

<section class="muster">
  <h2>Formularzeile · Eingabefeld Text</h2>
  <div class="thema">
    <Blattliste>
      <div class="formularzeile">
        <span class="formularzeile-label">Bezeichnung</span>
        <input class="eingabefeld-text" type="text" value="Timemore Sculptor" />
      </div>
      <div class="formularzeile">
        <span class="formularzeile-label">Nicht änderbar</span>
        <input class="eingabefeld-text" type="text" value="gesperrt" disabled />
      </div>
    </Blattliste>
  </div>
</section>
