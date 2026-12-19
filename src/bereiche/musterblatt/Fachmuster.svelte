<script lang="ts">
  // Musterblatt · Abschnitt „Fachmuster“. Fachmuster aus Paket 01b (Urteil, Treppe, Kurven …). Sie erben in E1 nur die neuen Tokens; neu gebaut werden sie in E5.
  // Theme kommt vom Rahmen (Musterblatt.svelte, Umschalter hell/dunkel);
  // Abschnittsklassen .muster, .thema, .hinweis stehen dort global.
  import Urteil from '../../muster/Urteil.svelte';
  import Treppe from '../../muster/Treppe.svelte';
  import Vorschlag from '../../muster/Vorschlag.svelte';
  import Herkunft from '../../muster/Herkunft.svelte';
  import Ablaufliste from '../../muster/Ablaufliste.svelte';
  import BausteinListe from '../../muster/BausteinListe.svelte';
  import DrillDown from '../../muster/DrillDown.svelte';
  import Rangliste from '../../muster/Rangliste.svelte';
  import VorbelegteFrage from '../../muster/VorbelegteFrage.svelte';
  import Verlaufskurve from '../../muster/Verlaufskurve.svelte';
  import Trendkurve from '../../muster/Trendkurve.svelte';
  import LesartUmschalter from '../../muster/LesartUmschalter.svelte';
  import Bohnen from '../../muster/Bohnen.svelte';
  import Sterne from '../../muster/Sterne.svelte';

</script>
<section class="muster">
  <h2>1 · Urteil</h2>
  <div class="thema"><Urteil start="okay" /></div>
</section>

<section class="muster">
  <h2>2 · Fünf-Stufen-Skala als Treppe</h2>
  <div class="thema stapel">
    <Treppe titel="Säure" art="bipolar" woerter={['flach', 'zurückhaltend', 'saftig', 'lebhaft', 'spitz']} start={2} />
    <Treppe titel="Aroma-Intensität" art="einseitig" woerter={['kaum', 'verhalten', 'klar', 'ausgeprägt', 'intensiv']} start={3} />
  </div>
</section>

<section class="muster">
  <h2>4 · Vorschlag mit Übernehmen</h2>
  <div class="thema stapel">
    <Vorschlag
      diagnose="Sauer und zu schnell – unterextrahiert"
      empfehlung="Mahlgrad 3,65 → 3,60 · ein Schritt feiner, weil zu sauer + dünn"
      herkunft="aus deiner Historie"
      start="offen"
    />
    <Vorschlag diagnose="Sauer und zu schnell – unterextrahiert" empfehlung="Mahlgrad 3,75 → 3,65" start="uebernommen" />
    <Vorschlag diagnose="KT zu hoch" empfehlung="KT −1" start="abgelehnt" datum="12.08." />
    <Vorschlag
      diagnose="außerhalb der Messreihe"
      start="fehlt"
      begruendungFehlt="30 bis 42 g bisher gemessen · Vorschlag entfällt"
    />
    <Vorschlag form="duenn" diagnose="Double Shot sinnvoll verwenden" start="offen" />
  </div>
</section>

<section class="muster">
  <h2>7 · Herkunftskennzeichnung</h2>
  <div class="thema reihe">
    <Herkunft art="gemessen" wert="3,65" />
    <Herkunft art="gerechnet" wert="0,71" />
    <Herkunft art="uebernommen" wert="94" einheit="°C" />
    <Herkunft art="geschaetzt" wert="3,6" mitLegende />
  </div>
</section>

<section class="muster">
  <h2>8 · Abhakbare Ablaufliste</h2>
  <div class="thema stapel">
    <Ablaufliste
      zeilen={[
        { id: 'd1', label: 'Cappuccino · Julian', erledigt: true },
        { id: 'd2', label: 'Espresso · Max' },
        { id: 'd3', label: 'Latte Macchiato · Julian' },
      ]}
      aktivId="d2"
    />
    <Ablaufliste variant="erststart" zeilen={[{ id: 'k', label: 'Kaffee' }, { id: 'g', label: 'Getränk' }, { id: 'ge', label: 'Gerät' }]} />
    <Ablaufliste zeilen={[]} />
  </div>
</section>

<section class="muster">
  <h2>9 · Baustein-Liste</h2>
  <div class="thema stapel">
    <BausteinListe
      zeilen={[
        { typ: 'Bloom', kopfwert: '40 g Wasser', notiz: '0:00', id: 'b1' },
        { typ: 'Guss', kopfwert: '200 g Wasser', notiz: 'Spirale', meta: '1:15', id: 'b2' },
        { typ: 'Warten', kopfwert: 'bis 2:45', id: 'b3' },
      ]}
    />
    <BausteinListe
      buendel={{
        titel: 'Bezug 1 · Espresso Entcoffeiniert',
        summe: '2 Getränke',
        zeilen: [
          { typ: 'Cappuccino', kopfwert: 'Julian', id: 'z1' },
          { typ: 'Cappuccino', kopfwert: 'Max', id: 'z2' },
        ],
      }}
    />
  </div>
</section>

<section class="muster">
  <h2>10 · Drill-down</h2>
  <div class="thema">
    <DrillDown
      ebenen={[
        {
          id: 'blumig',
          label: 'Blumig',
          kinder: [
            { id: 'jasmin', label: 'Jasmin' },
            { id: 'rose', label: 'Rose' },
          ],
        },
        {
          id: 'frucht',
          label: 'Frucht',
          kinder: [
            { id: 'beere', label: 'Beere', kinder: [{ id: 'himbeere', label: 'Himbeere' }, { id: 'brombeere', label: 'Brombeere' }] },
            { id: 'zitrus', label: 'Zitrus' },
          ],
        },
      ]}
    />
  </div>
</section>

<section class="muster">
  <h2>11 · Rangliste</h2>
  <div class="thema stapel">
    <Rangliste person="Julian" eintraege={[{ id: 'r1', name: 'Cappuccino' }, { id: 'r2', name: 'Espresso' }, { id: 'r3', name: 'Latte Macchiato' }]} />
    <Rangliste person="Auswertung · Julian" mitBalken eintraege={[{ id: 'r1', name: 'Cappuccino', wert: 42 }, { id: 'r2', name: 'Espresso', wert: 18 }]} />
  </div>
</section>

<section class="muster">
  <h2>12 · Vorbelegte Frage</h2>
  <div class="thema stapel">
    <VorbelegteFrage frage="Wieder entkoffeiniert?" anteil={70} begruendung="7 von 8 zuletzt" />
    <VorbelegteFrage frage="500er Kännchen?" anteil={50} begruendung="10 von 20 zuletzt" />
    <p class="hinweis">≤ 40 %: der Aufrufer bindet das Bauteil dann gar nicht erst ein (Fund 2026-09-06 — das Bauteil selbst blendet sich nicht mehr aus).</p>
  </div>
</section>

<section class="muster">
  <h2>14 · Verlaufskurve</h2>
  <div class="thema stapel">
    <Verlaufskurve
      punkte={[
        { x: 0.05, y: 0.3, zustand: 'kritisch', frueher: true },
        { x: 0.25, y: 0.35, zustand: 'achtung', frueher: true },
        { x: 0.5, y: 0.55 },
        { x: 0.75, y: 0.6 },
        { x: 0.95, y: 0.62 },
      ]}
      achsMarken={['3,60', '3,75', '3,90']}
      totzonen={[{ vonY: 0.25, bisY: 0.4, wort: 'toter Bereich' }]}
      ereignisse={[
        { x: 0.3, art: 'charge' },
        { x: 0.5, art: 'temperatur' },
      ]}
    />
    <Verlaufskurve punkte={[]} achsMarken={['3,60', '3,75', '3,90']} />
  </div>
</section>

<section class="muster">
  <h2>14b · Trendkurve</h2>
  <div class="thema stapel">
    <Trendkurve
      punkte={[0.2, 0.25, 0.22, 0.35, 0.48, 0.52, 0.6, 0.62].map((w, i) => ({
        x: i / 7,
        wert: w,
        beschriftung: `${Math.round(w * 100)} %`,
        zeit: i === 7 ? 'diese Woche' : `vor ${7 - i} Wochen`,
      }))}
      minWert={0}
      maxWert={1}
      titel="Trefferquote je Woche"
      xLinks="vor 7 Wochen"
    />
  </div>
</section>

<section class="muster">
  <h2>15 · Lesart-Umschalter</h2>
  <div class="thema">
    <LesartUmschalter optionA="auf 360 g" optionB="+ 50 g" />
  </div>
</section>

<section class="muster">
  <h2>13 · Jetzt-Zeile</h2>
  <p class="hinweis">
  Vorgemerkt und bis heute nicht gebraucht (K41) — kein Bildschirm verlangt sie. Absichtlich nicht gebaut.
  </p>
</section>

<section class="muster">
  <h2>Röstgrad & Bewertung · K79</h2>
  <div class="thema stapel">
    <Bohnen stufe={4} />
    <Bohnen stufe={undefined} />
    <Sterne wert={3.5} />
    <Sterne wert={undefined} />
  </div>
</section>
