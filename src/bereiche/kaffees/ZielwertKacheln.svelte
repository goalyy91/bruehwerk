<script lang="ts">
  // Zielwerte eines Rezepts als Kacheln mit Stepper (Lastenheft E2, 3.6):
  // die Kachel zeigt, das Sheet stellt ein — das Muster aus E1
  // (Musterblatt → Wertkachel). Welche Werte erscheinen, folgt dem Geraet:
  // Mahlgrad bzw. Klicks nach der Muehle, Kessel nur mit einstellbarem
  // Kessel, Preinfusion nur am Siebtraeger, Temperatur nur am Pour Over,
  // Drehzahl nur, wenn die Muehle eine hat.
  //
  // Gespeichert wird beim Schliessen des Sheets (Feld-Modus „sofort“ des
  // Bildschirms, ein Bildschirm ohne Speichern-Knopf).
  import Wertkachel from '../../muster/Wertkachel.svelte';
  import Sheet from '../../muster/Sheet.svelte';
  import Stepper from '../../muster/Stepper.svelte';
  import type { ParameterSymbol } from '../../muster/Parametersymbol.svelte';
  import { aufStufe, naechsteStufe } from '../../domain/mahlskala';
  import { mahlLabel, mahlStellen, mahlText } from '../../domain/rezept';
  import { zeitText } from '../../domain/rezept';
  import type { Bruehgeraet, Muehle, Profil } from '../../daten/schema';

  type Feldname = 'input' | 'mg' | 'rpm' | 'kt' | 'temperatur' | 'pre' | 'output' | 'zeit';

  let {
    ziel,
    muehle,
    bruehgeraet,
    startwert = false,
    onAendern,
  }: {
    ziel: Profil['ziel'];
    muehle: Muehle | undefined;
    bruehgeraet: Bruehgeraet | undefined;
    /** Noch kein Shot: Werte sind Startwerte (Audit F-12, „≈“). */
    startwert?: boolean;
    onAendern: (feld: Feldname, wert: number) => void;
  } = $props();

  type Kachel = {
    feld: Feldname;
    label: string;
    symbol: ParameterSymbol;
    einheit?: string;
    schritt: number;
    stellen: number;
    min?: number;
    max?: number;
    text?: string;
  };

  const kacheln = $derived.by((): Kachel[] => {
    const skala = muehle?.skala;
    const liste: Kachel[] = [
      { feld: 'input', label: 'Input', symbol: 'input', einheit: 'g', schritt: 0.1, stellen: 1, min: 0 },
      {
        feld: 'mg',
        label: mahlLabel(skala?.typ),
        symbol: 'mahlgrad',
        schritt: skala?.schritt ?? 1,
        stellen: mahlStellen(skala),
        min: skala?.min,
        max: skala?.max,
        text: mahlText(ziel.mg, skala),
      },
    ];
    if (muehle?.rpmEinstellbar) liste.push({ feld: 'rpm', label: 'Drehzahl', symbol: 'drehzahl', einheit: 'rpm', schritt: muehle.rpmBereich?.schritt ?? 50, stellen: 0, min: muehle.rpmBereich?.min, max: muehle.rpmBereich?.max });
    if (bruehgeraet?.ktEinstellbar) liste.push({ feld: 'kt', label: 'Kessel', symbol: 'kessel', einheit: '°C', schritt: 1, stellen: 0 });
    if (bruehgeraet?.typ === 'pourover') liste.push({ feld: 'temperatur', label: 'Temperatur', symbol: 'kessel', einheit: '°C', schritt: 1, stellen: 0, min: 0, max: 100 });
    if (bruehgeraet?.typ === 'espresso') liste.push({ feld: 'pre', label: 'Preinfusion', symbol: 'preinfusion', einheit: 's', schritt: 1, stellen: 0, min: 0 });
    const durchlauf = bruehgeraet?.fuehrungswert === 'durchlaufzeit';
    liste.push({ feld: 'output', label: 'Output', symbol: 'output', einheit: 'g', schritt: durchlauf ? 1 : 0.1, stellen: durchlauf ? 0 : 1, min: 0 });
    liste.push({
      feld: 'zeit',
      label: durchlauf ? 'Durchlaufzeit' : 'Zeit',
      symbol: 'zeit',
      einheit: durchlauf ? undefined : 's',
      schritt: durchlauf ? 5 : 1,
      stellen: 0,
      min: 0,
      text: durchlauf ? zeitText(ziel.zeit) : undefined,
    });
    return liste;
  });

  let offen = $state<Kachel | null>(null);
  let sheetOffen = $state(false);
  let wert = $state<number | null>(null);

  function oeffne(k: Kachel) {
    offen = k;
    wert = ziel[k.feld] ?? null;
    sheetOffen = true;
  }

  function geschlossen() {
    if (offen && wert !== null && wert !== (ziel[offen.feld] ?? null)) onAendern(offen.feld, wert);
    offen = null;
  }
</script>

<div class="parameter-raster">
  {#each kacheln as k (k.feld)}
    <Wertkachel
      symbol={k.symbol}
      label={k.label}
      wert={k.text ?? ziel[k.feld]}
      einheit={k.einheit}
      stellen={k.stellen}
      unterzeile={startwert ? 'Startwert' : undefined}
      onOeffnen={() => oeffne(k)}
    />
  {/each}
</div>

{#if offen}
  <Sheet bind:offen={sheetOffen} titel={offen.label} onGeschlossen={geschlossen}>
    <div class="kachel-sheet">
      <Stepper
        label={offen.label}
        bind:wert
        schritt={offen.schritt}
        stellen={offen.stellen}
        einheit={offen.einheit ?? (offen.feld === 'zeit' ? 's' : undefined)}
        min={offen.min}
        max={offen.max}
        weiter={offen.feld === 'mg' ? (w, r) => naechsteStufe(w, r, muehle?.skala) : undefined}
        runden={offen.feld === 'mg' ? (w) => aufStufe(w, muehle?.skala) : undefined}
        startwert={offen.feld === 'kt' ? 120 : offen.feld === 'temperatur' ? 94 : undefined}
        groesse="gross"
      />
    </div>
  </Sheet>
{/if}

<style>
  .kachel-sheet {
    display: flex;
    justify-content: center;
    padding: var(--r3) 0 var(--r4);
  }
</style>
