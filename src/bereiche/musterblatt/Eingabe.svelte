<script lang="ts">
  // Musterblatt · Abschnitt „Eingabe“ (Strang A, plan-e1.md): Feld, Stepper,
  // Wertkachel, Messzeile — neu — und das neue Aussehen von Parameterkachel,
  // Ist gegen Ziel, Werteliste, Suchfeld, Doppelte Einheit.
  // Theme kommt vom Rahmen (Musterblatt.svelte, Umschalter hell/dunkel);
  // Abschnittsklassen .muster, .thema, .hinweis, .zustand stehen dort global.
  //
  // Zustände: normal, gedrückt (data-vorschau="gedrueckt"), Fokus
  // (data-vorschau="fokus"), gewählt, deaktiviert, Fehler, leer — je
  // Zustand ein Beispiel. Alle Beispiele sind bedienbar.
  import Feld from '../../muster/Feld.svelte';
  import Stepper from '../../muster/Stepper.svelte';
  import Wertkachel from '../../muster/Wertkachel.svelte';
  import Messzeile from '../../muster/Messzeile.svelte';
  import IstGegenZiel from '../../muster/IstGegenZiel.svelte';
  import DoppelteEinheit from '../../muster/DoppelteEinheit.svelte';
  import Werteliste from '../../muster/Werteliste.svelte';
  import Suchfeld from '../../muster/Suchfeld.svelte';
  import Parameterkachel from '../../muster/Parameterkachel.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Sheet from '../../muster/Sheet.svelte';
  import { mitEinheit } from '../../domain/zahl';

  // Feld · sofort: zeigt, was beim Verlassen gespeichert wurde.
  let sofortName = $state('Kenia Kiambu AA');
  let sofortProtokoll = $state('noch nichts gespeichert');
  let sofortMenge = $state<number | null>(250);

  // Feld · Formular: der Wert lebt im Formular, gespeichert wird per Knopf.
  let formName = $state('');
  let formInput = $state<number | null>(18);
  let formInputUngueltig = $state(false);
  let formGespeichert = $state('');

  let datum = $state('2026-12-18');

  // Stepper
  let mahlgrad = $state<number | null>(3.65);
  let wasser = $state<number | null>(250);
  let ohneWert = $state<number | null>(null);
  let amRand = $state<number | null>(0);

  // Messzeile
  let output = $state<number | null>(38.4);
  let zeit = $state<number | null>(31);
  let outputDrueber = $state<number | null>(40.4);
  let zeitKuerzer = $state<number | null>(24);
  let ungemessen = $state<number | null>(null);

  // Wertkachel → Stepper im Sheet (Lastenheft E1: „Antippen öffnet Stepper
  // im Sheet“). Die Kachel zeigt, das Sheet stellt ein.
  type Kachelwert = { label: string; wert: number | null; einheit?: string; schritt: number; stellen?: number; startwert?: number };
  type Kachelname = 'input' | 'mahlgrad' | 'output' | 'zeit' | 'drehzahl';
  let kacheln = $state<Record<Kachelname, Kachelwert>>({
    input: { label: 'Input', wert: 18, einheit: 'g', schritt: 0.1, stellen: 1 },
    mahlgrad: { label: 'Mahlgrad', wert: 3.65, schritt: 0.05, stellen: 2 },
    output: { label: 'Output', wert: 36.2, einheit: 'g', schritt: 0.1, stellen: 1 },
    zeit: { label: 'Zeit', wert: 35, einheit: 's', schritt: 1 },
    drehzahl: { label: 'Drehzahl', wert: null, einheit: 'rpm', schritt: 50, startwert: 1100 },
  });
  let offeneKachel = $state<Kachelname | null>(null);
  let kachelSheetOffen = $state(false);
  function oeffne(schluessel: Kachelname) {
    offeneKachel = schluessel;
    kachelSheetOffen = true;
  }

  let suchtext = $state('');
  let suchtextGefuellt = $state('Kenia');
</script>

<section class="muster">
  <h2>Feld · Text, Zahl, Datum</h2>
  <p class="hinweis">
    Label immer sichtbar, Grenze in Feldrand, Fokus 2 px Akzent, Einheit im Feld. Zahlen öffnen die
    Zifferntastatur und verstehen Komma und Punkt.
  </p>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">normal</span>
      <Feld label="Name" modus="formular" platzhalter="z. B. Kenia Kiambu AA" bind:wert={formName} />
    </div>
    <div class="zustand" data-vorschau="fokus">
      <span class="zustand-name">Fokus</span>
      <Feld label="Röster" modus="formular" wert="Bonanza" />
    </div>
    <div class="zustand">
      <span class="zustand-name">Zahl mit Einheit</span>
      <Feld label="Input" typ="zahl" modus="formular" einheit="g" bind:wert={formInput} bind:ungueltig={formInputUngueltig} />
    </div>
    <div class="zustand">
      <span class="zustand-name">Fehler</span>
      <Feld label="Output" typ="zahl" modus="formular" einheit="g" wert={null} fehler="Output fehlt — ohne ihn gibt es kein Verhältnis." />
    </div>
    <div class="zustand">
      <span class="zustand-name">Hinweis</span>
      <Feld label="Röstdatum" typ="datum" modus="formular" bind:wert={datum} hinweis="Vom Etikett, nicht das Kaufdatum." />
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert</span>
      <Feld label="Mühle" modus="formular" wert="Timemore Sculptor 078S" deaktiviert />
    </div>
    <div class="zustand">
      <span class="zustand-name">leer</span>
      <Feld label="Notiz" modus="formular" platzhalter="Was ist dir aufgefallen?" wert="" />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Feld · zwei Modi</h2>
  <p class="hinweis">
    <strong>sofort</strong> speichert beim Verlassen (Enter oder woandershin tippen), nie mit eigenem Knopf.
    <strong>Formular</strong> liefert nur den Wert; gespeichert wird über den Knopf des Bildschirms. Kein
    Bildschirm mischt beides.
  </p>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">sofort</span>
      <Feld
        label="Kaffee"
        modus="sofort"
        bind:wert={sofortName}
        onSpeichern={(w) => (sofortProtokoll = `gespeichert: „${w}“`)}
      />
      <Feld
        label="Bestand"
        typ="zahl"
        modus="sofort"
        einheit="g"
        bind:wert={sofortMenge}
        onSpeichern={(w) => (sofortProtokoll = `gespeichert: ${w === null ? 'leer' : mitEinheit(w, 'g')}`)}
      />
      <p class="hinweis" aria-live="polite">{sofortProtokoll}</p>
    </div>
    <div class="zustand">
      <span class="zustand-name">Formular</span>
      <Blattliste>
        <div class="formular">
          <Feld label="Name" modus="formular" anordnung="links" platzhalter="Pflicht" bind:wert={formName} />
          <Feld label="Input" typ="zahl" modus="formular" anordnung="links" einheit="g" bind:wert={formInput} bind:ungueltig={formInputUngueltig} />
        </div>
      </Blattliste>
      <Knopf
        stufe="primaer"
        onKlick={() =>
          (formGespeichert = !formName.trim()
            ? 'Es fehlt noch der Name.'
            : formInputUngueltig
              ? 'Input ist keine Zahl.'
              : `angelegt: ${formName}, ${formInput === null ? 'ohne Input' : mitEinheit(formInput, 'g')}`)}
      >
        Kaffee anlegen
      </Knopf>
      <p class="hinweis" aria-live="polite">{formGespeichert}</p>
    </div>
  </div>
</section>

<section class="muster">
  <h2>Stepper</h2>
  <p class="hinweis">Gedrückt halten wiederholt und wird schneller. Wert antippen öffnet die Ziffern.</p>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">Mahlgrad · Schritt 0,05</span>
      <Stepper label="Mahlgrad" bind:wert={mahlgrad} schritt={0.05} min={0} max={10} />
    </div>
    <div class="zustand">
      <span class="zustand-name">Wasser · Schritt 10 g</span>
      <Stepper label="Wasser" bind:wert={wasser} schritt={10} min={0} einheit="g" />
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Stepper label="Gedrückt-Beispiel" wert={18} schritt={0.1} stellen={1} einheit="g" />
    </div>
    <div class="zustand">
      <span class="zustand-name">am Rand (Minus aus)</span>
      <Stepper label="Preinfusion" bind:wert={amRand} min={0} einheit="s" />
    </div>
    <div class="zustand">
      <span class="zustand-name">leer · erster Schritt beginnt bei 93</span>
      <Stepper label="Temperatur" bind:wert={ohneWert} startwert={93} einheit="°C" />
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert</span>
      <Stepper label="Drehzahl" wert={1100} schritt={50} einheit="rpm" deaktiviert />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Messzeile</h2>
  <p class="hinweis">Abweichung als Satz, entschieden über den Spielraum der Domäne (± 0,4 g, ± 2 s).</p>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">genau im Ziel</span>
      <Messzeile label="Output" groesse="output" ziel={38.4} bind:wert={output} einheit="g" schritt={1} stellen={1} />
    </div>
    <div class="zustand">
      <span class="zustand-name">im Rahmen</span>
      <Messzeile label="Zeit" groesse="zeit" ziel={30} bind:wert={zeit} einheit="s" />
    </div>
    <div class="zustand">
      <span class="zustand-name">mehr als Ziel</span>
      <Messzeile label="Output" groesse="output" ziel={38.4} bind:wert={outputDrueber} einheit="g" schritt={1} stellen={1} />
    </div>
    <div class="zustand">
      <span class="zustand-name">kürzer als Ziel</span>
      <Messzeile label="Zeit" groesse="zeit" ziel={30} bind:wert={zeitKuerzer} einheit="s" />
    </div>
    <div class="zustand">
      <span class="zustand-name">leer · noch nicht gemessen</span>
      <Messzeile label="Durchlaufzeit" groesse="durchlaufzeit" ziel={180} bind:wert={ungemessen} einheit="s" schritt={5} />
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert</span>
      <Messzeile label="Output" groesse="output" ziel={36} wert={36.2} einheit="g" schritt={1} stellen={1} deaktiviert />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Wertkachel</h2>
  <p class="hinweis">Antippen öffnet den Stepper im Sheet; die Kachel zeigt den Wert, das Sheet stellt ihn ein.</p>
  <div class="thema stapel">
    <div class="parameter-raster">
      <Wertkachel symbol="input" label="Input" wert={kacheln.input.wert} einheit="g" unterzeile="Ziel 18 g" onOeffnen={() => oeffne('input')} />
      <Wertkachel symbol="mahlgrad" label="Mahlgrad" wert={kacheln.mahlgrad.wert} unterzeile="feiner als zuletzt" onOeffnen={() => oeffne('mahlgrad')} />
      <Wertkachel symbol="output" label="Output" wert={kacheln.output.wert} einheit="g" unterzeile="im Rahmen" ton="gut" onOeffnen={() => oeffne('output')} />
      <Wertkachel symbol="zeit" label="Zeit" wert={kacheln.zeit.wert} einheit="s" unterzeile="5 s länger als Ziel" ton="achtung" onOeffnen={() => oeffne('zeit')} />
    </div>
    <div class="parameter-raster">
      <div class="zustand" data-vorschau="gedrueckt">
        <span class="zustand-name">gedrückt</span>
        <Wertkachel label="Kessel" wert={121} einheit="°C" onOeffnen={() => {}} />
      </div>
      <div class="zustand">
        <span class="zustand-name">leer</span>
        <Wertkachel symbol="drehzahl" label="Drehzahl" wert={kacheln.drehzahl.wert} einheit="rpm" onOeffnen={() => oeffne('drehzahl')} />
      </div>
      <div class="zustand">
        <span class="zustand-name">deaktiviert</span>
        <Wertkachel label="Preinfusion" wert={4} einheit="s" onOeffnen={() => {}} deaktiviert />
      </div>
      <div class="zustand">
        <span class="zustand-name">nur Anzeige</span>
        <Wertkachel symbol="bruehgruppe" label="Brühgruppe" wert="≈ 94" einheit="°C" unterzeile="geschätzt" />
      </div>
    </div>
  </div>
</section>

{#if offeneKachel}
  {@const k = kacheln[offeneKachel]}
  <Sheet bind:offen={kachelSheetOffen} titel={k.label}>
    <div class="kachel-sheet">
      <Stepper
        label={k.label}
        bind:wert={k.wert}
        schritt={k.schritt}
        stellen={k.stellen}
        einheit={k.einheit}
        startwert={k.startwert}
        min={0}
        groesse="gross"
      />
    </div>
  </Sheet>
{/if}

<section class="muster">
  <h2>Parameterkachel · bisheriges Raster</h2>
  <p class="hinweis">Gleiche Schnittstelle wie vorher; tippen in der Kachel bleibt bis E5.</p>
  <div class="thema">
    <div class="parameter-raster">
      <Parameterkachel symbol="input" label="Input" wert={18} einheit="g" onAendern={() => {}} />
      <Parameterkachel symbol="mahlgrad" label="Mahlgrad" wert={3.65} onAendern={() => {}} />
      <Parameterkachel symbol="preinfusion" label="Preinfusion" wert={4} einheit="s" onAendern={() => {}} />
      <Parameterkachel symbol="bruehgruppe" label="Brühgruppe" wert="≈ 94" einheit="°C" />
      <Parameterkachel symbol="output" label="Output" wert={38.4} einheit="g" onAendern={() => {}} />
      <Parameterkachel symbol="zeit" label="Zeit" wert={undefined} einheit="s" onAendern={() => {}} />
    </div>
  </div>
</section>

<section class="muster">
  <h2>5 · Ist gegen Ziel</h2>
  <p class="hinweis">Output auf 40 ändern zeigt den Abweichungssatz, 45 die Messreihe.</p>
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
  <h2>Werteliste</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">mit Wertfeld</span>
      <Werteliste
        zeilen={[
          { label: 'Zeit ±', wert: 2, einheit: 's', onAendern: () => {} },
          { label: 'Output ±', wert: 0.4, einheit: 'g', onAendern: () => {} },
          { label: 'Durchlaufzeit ±', wert: 5, einheit: 's', onAendern: () => {}, hinweis: 'nur Pour Over' },
        ]}
      />
    </div>
    <div class="zustand">
      <span class="zustand-name">nur Anzeige</span>
      <Werteliste
        zeilen={[
          { label: 'Mühle', wert: 'Timemore Sculptor 078S' },
          { label: 'Kessel', wert: 121, einheit: '°C', hinweis: '≈ 94 °C Gruppe' },
        ]}
      />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Suchfeld</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">leer</span>
      <Suchfeld wert={suchtext} onWert={(w) => (suchtext = w)} label="Kaffee suchen" platzhalter="Kaffee suchen …" />
    </div>
    <div class="zustand">
      <span class="zustand-name">gefüllt · mit „leeren“</span>
      <Suchfeld wert={suchtextGefuellt} onWert={(w) => (suchtextGefuellt = w)} label="Kaffee suchen" />
    </div>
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

<style>
  .formular {
    display: flex;
    flex-direction: column;
    gap: var(--r3);
    padding: var(--r3) 0;
  }
  .kachel-sheet {
    display: flex;
    justify-content: center;
    padding: var(--r3) 0 var(--r4);
  }
</style>
