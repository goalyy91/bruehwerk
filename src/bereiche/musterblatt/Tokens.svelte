<script lang="ts">
  // Musterblatt · Abschnitt „Tokens“ (E1, Fundament). Zeigt, was alle
  // Bausteine teilen: Farben mit Rolle, die fünf Schriftstufen, Radien,
  // Zahlformat, Druck-Feedback, Haptik und Fokus. Werte: tokens.css.
  import { zahl, mitEinheit } from '../../domain/zahl';
  import { haptik, tippen } from '../../muster/haptik.svelte';

  const FLAECHEN = [
    { token: 'grund', rolle: 'Hintergrund' },
    { token: 'blatt', rolle: 'Karten, Sheets, Felder' },
    { token: 'gedrueckt', rolle: 'Zeile gedrückt, Segment-Bahn' },
    { token: 'akzent-flaeche', rolle: 'Stepper, Icon-Kachel, Chip gewählt' },
    { token: 'gut-flaeche', rolle: '„Passt“' },
    { token: 'kritisch-flaeche', rolle: '„Daneben“' },
  ] as const;

  const TINTEN = [
    { token: 'tinte', rolle: 'Text' },
    { token: 'satz', rolle: 'Fließtext' },
    { token: 'gedaempft', rolle: 'Nebentext' },
    { token: 'akzent', rolle: 'Primäraktion, Auswahl, Link' },
    { token: 'gut', rolle: 'im Ziel' },
    { token: 'achtung', rolle: 'außerhalb Spielraum' },
    { token: 'kritisch', rolle: 'Löschen' },
  ] as const;

  const GRENZEN = [
    { token: 'linie', rolle: 'Trennlinie' },
    { token: 'feldrand', rolle: 'Feldgrenze (≥ 3:1)' },
    { token: 'schalter-aus', rolle: 'Schalter aus, Griff' },
  ] as const;

  const STUFEN = [
    { token: 'fs-titel-gross', name: 'Titel', serif: true, probe: 'Espresso' },
    { token: 'fs-abschnitt', name: 'Abschnittstitel', serif: true, probe: 'Rezept' },
    { token: 'fs-text', name: 'Text', serif: false, probe: 'Mahlgrad etwas feiner' },
    { token: 'fs-neben', name: 'Nebentext', serif: false, probe: 'zuletzt vor 2 Tagen' },
    { token: 'fs-klein', name: 'Kleinstes', serif: false, probe: 'GRUPPENTITEL' },
  ] as const;

  const RADIEN = [
    { token: 'r-feld', name: 'Feld, Knopf · 14' },
    { token: 'r-karte', name: 'Karte · 18' },
    { token: 'r-sheet', name: 'Sheet · 24' },
  ] as const;

  const ZAHLEN = [
    { label: 'Mahlgrad', text: zahl(2.55) },
    { label: 'Output', text: mitEinheit(17.8, 'g', { stellen: 1 }) },
    { label: 'Packung', text: mitEinheit(250, 'g') },
    { label: 'Brühtemperatur', text: `≈${mitEinheit(93, '°C', { stellen: 0 })}` },
    { label: 'Abweichung', text: mitEinheit(-0.4, 'g', { stellen: 1, vorzeichen: true }) },
  ] as const;
</script>

<section class="muster">
  <h2>Farben</h2>
  <div class="thema stapel">
    <div class="swatches">
      {#each FLAECHEN as f, i (i)}
        <div class="swatch">
          <span class="probe flaeche" style:background="var(--{f.token})"></span>
          <span class="name">--{f.token}</span>
          <span class="rolle">{f.rolle}</span>
        </div>
      {/each}
    </div>
    <div class="swatches">
      {#each TINTEN as t, i (i)}
        <div class="swatch">
          <span class="probe text" style:color="var(--{t.token})">Aa</span>
          <span class="name">--{t.token}</span>
          <span class="rolle">{t.rolle}</span>
        </div>
      {/each}
    </div>
    <div class="swatches">
      {#each GRENZEN as g, i (i)}
        <div class="swatch">
          <span class="probe grenze" style:border-color="var(--{g.token})"></span>
          <span class="name">--{g.token}</span>
          <span class="rolle">{g.rolle}</span>
        </div>
      {/each}
    </div>
    <div class="auf-akzent">Text auf Primärfläche</div>
    <div class="snackbar-probe">
      <span>Shot gespeichert</span>
      <span class="snackbar-aktion">Rückgängig</span>
    </div>
  </div>
</section>

<section class="muster">
  <h2>Schrift · fünf Stufen in rem</h2>
  <div class="thema stapel">
    {#each STUFEN as s, i (i)}
      <div class="stufe">
        <span class="stufe-probe" class:serif={s.serif} style:font-size="var(--{s.token})">{s.probe}</span>
        <span class="rolle">{s.name} · --{s.token}{s.serif ? ' · Serif 600' : ' · Sans'}</span>
      </div>
    {/each}
    <p class="hinweis">
      Alle Größen in rem: stellst du am Telefon die Schrift größer, wächst die App mit.
    </p>
  </div>
</section>

<section class="muster">
  <h2>Zahlen · deutsch, tabellarisch</h2>
  <div class="thema">
    <dl class="zahlen">
      {#each ZAHLEN as z, i (i)}
        <dt>{z.label}</dt>
        <dd class="zahl">{z.text}</dd>
      {/each}
    </dl>
  </div>
</section>

<section class="muster">
  <h2>Radien</h2>
  <div class="thema reihe">
    {#each RADIEN as r, i (i)}
      <div class="radius" style:border-radius="var(--{r.token})">{r.name}</div>
    {/each}
  </div>
</section>

<section class="muster">
  <h2>Druck, Haptik, Fokus</h2>
  <div class="thema stapel">
    <button type="button" class="probeknopf druck" onclick={tippen}>
      Drücken und halten
    </button>
    <p class="hinweis">
      Gedrückt wird der Knopf auf 96 % kleiner (120 ms).
      {haptik.an
        ? 'Auf Android vibriert er dabei kurz (8 ms).'
        : 'Die Vibration ist unter Einstellungen · Verhalten ausgeschaltet.'}
      Mit der Tab-Taste angesprungen zeigt er einen 2-px-Ring in Akzent.
    </p>
  </div>
</section>

<style>
  .swatches {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: var(--r3);
  }
  .swatch {
    display: grid;
    grid-template-columns: 2.25rem 1fr;
    grid-template-rows: auto auto;
    column-gap: var(--r2);
    align-items: center;
  }
  .probe {
    grid-row: span 2;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: var(--r2);
    display: grid;
    place-items: center;
  }
  .probe.flaeche {
    border: 1px solid var(--linie);
  }
  .probe.text {
    font-family: var(--schrift-serif);
    font-weight: var(--gw-titel);
    font-size: var(--fs-abschnitt);
    background: var(--blatt);
  }
  .probe.grenze {
    border: 2px solid;
    background: var(--blatt);
  }
  .name {
    font-size: var(--fs-klein);
    color: var(--tinte);
    font-weight: var(--gw-stark);
  }
  .rolle {
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
  .auf-akzent {
    background: var(--primaer);
    color: var(--auf-primaer);
    border-radius: var(--r-feld);
    padding: var(--r3) var(--r4);
    font-weight: var(--gw-stark);
  }
  .snackbar-probe {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: var(--snackbar);
    color: var(--snackbar-text);
    border-radius: var(--r-feld);
    padding: var(--r3) var(--r4);
  }
  .snackbar-aktion {
    color: var(--snackbar-aktion);
    font-weight: var(--gw-stark);
  }
  .stufe {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .stufe-probe {
    line-height: 1.2;
    color: var(--tinte);
  }
  .stufe-probe.serif {
    font-family: var(--schrift-serif);
    font-weight: var(--gw-titel);
  }
  .zahlen {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--r2) var(--r4);
    margin: 0;
  }
  .zahlen dt {
    color: var(--gedaempft);
  }
  .zahlen dd {
    margin: 0;
    text-align: right;
    font-family: var(--schrift-serif);
    font-size: var(--fs-abschnitt);
  }
  .radius {
    width: 6.5rem;
    height: 4.5rem;
    display: grid;
    place-items: center;
    text-align: center;
    padding: var(--r2);
    background: var(--blatt);
    border: 1px solid var(--feldrand);
    font-size: var(--fs-klein);
    color: var(--gedaempft);
  }
  .probeknopf {
    min-height: var(--primaer-hoehe);
    border: none;
    border-radius: var(--r-feld);
    background: var(--primaer);
    color: var(--auf-primaer);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    cursor: pointer;
  }
</style>
