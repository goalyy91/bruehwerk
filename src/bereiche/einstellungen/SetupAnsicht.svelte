<script lang="ts">
  // SetupAnsicht — reine Leseansicht (offene-punkte-ux.md Punkt 2), analog
  // zu Kaffeeblatt.svelte. Formular bleibt Setupblatt.svelte.
  //
  // UX-Korrekturrunde: Loeschen sitzt jetzt hier statt im Formular (Regel 3)
  // und laeuft ueber Kontextmenue.svelte statt native alert()/confirm()
  // (Regel 6). Referenzpruefung inhaltlich unveraendert.
  //
  // Rueckmeldung 2026-09-11: "bearbeiten" stand hinter dem "⋯"-Menue
  // zusammen mit "loeschen" versteckt, obwohl es die weit haeufigere der
  // beiden Aktionen ist (Regel 4: "was regelmaessig gebraucht wird, bleibt
  // sichtbar"). Direkter Stift wie bei Kaffeeblatt/Getraenkeblatt
  // (BearbeitenKnopf.svelte), das "⋯"-Menue bleibt nur noch fuer das
  // seltene, destruktive Loeschen (samt eingebauter Zwei-Tap-Bestaetigung).
  //
  // Paket 4: h2-Typografie kommt jetzt aus tokens.css (global), hier nur
  // noch der lokale margin.
  //
  // Rueckmeldung (2026-08-24): Zubehoer-Zeile entfernt — es gibt keinen
  // Bildschirm, der Zubehoer anlegt (nur Setupblatt.svelte fuer Muehle/
  // Bruehgeraet), das Feld `zubehoerIds` bleibt im Schema, wird hier nur
  // nicht mehr angezeigt.

  import { bestand, loeschen } from '../bestand.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Kontextmenue from '../../muster/Kontextmenue.svelte';
  import BearbeitenKnopf from '../../muster/BearbeitenKnopf.svelte';
  import Werteliste from '../../muster/Werteliste.svelte';
  import { startwerteAusZubereitung, mahlLabel, mahlText } from '../../domain/rezept';
  import { mitEinheit } from '../../domain/zahl';

  let {
    setupId,
    onZurueck,
    onBearbeiten,
    onGeloescht,
  }: {
    setupId: string;
    onZurueck: () => void;
    onBearbeiten: () => void;
    onGeloescht: () => void;
  } = $props();

  const setup = $derived(bestand.setups.find((s) => s.id === setupId));
  const muehle = $derived(setup ? bestand.muehleVon(setup.id) : undefined);
  const bruehgeraet = $derived(setup ? bestand.bruehgeraetVon(setup.id) : undefined);
  const rezepte = $derived(setup ? bestand.profile.filter((p) => p.setupId === setup.id).length : 0);
  // E2: was ein neues Rezept bekommt, wenn es kein aehnliches gibt (domain/rezept.ts).
  const start = $derived(
    setup
      ? startwerteAusZubereitung({
          typ: bruehgeraet?.typ,
          startwerte: setup.startwerte,
          skala: muehle?.skala,
          ktEinstellbar: bruehgeraet?.ktEinstellbar,
          ktReferenz: bruehgeraet?.tempReferenz.map((t) => t.kt),
        })
      : undefined,
  );

  let fehler = $state<string | undefined>(undefined);

  async function versuchLoeschen() {
    if (!setup) return;
    fehler = undefined;
    const anzahl = bestand.profile.filter((p) => p.setupId === setup.id).length;
    if (anzahl > 0) {
      fehler = `${anzahl === 1 ? 'ein Rezept nutzt' : `${anzahl} Rezepte nutzen`} sie noch — erst dort eine andere Zubereitung wählen`;
      return;
    }
    await loeschen('setup', setup.id);
    onGeloescht();
  }
</script>

{#if !setup}
  <Kopfzeile titel="Zubereitung" {onZurueck} />
  <p class="hinweis">Zubereitung nicht gefunden.</p>
{:else}
  <Kopfzeile titel={setup.name} {onZurueck}>
    {#snippet aktion()}
      <div class="kopf-aktionen">
        <BearbeitenKnopf onKlick={onBearbeiten} />
        <Kontextmenue eintraege={[{ text: 'Löschen', kritisch: true, onWahl: versuchLoeschen }]} />
      </div>
    {/snippet}
  </Kopfzeile>

  {#if fehler}
    <p class="fehler">Nicht gelöscht: {fehler}.</p>
  {/if}

  <section class="gruppe">
    <h2>Standardgeräte</h2>
    <Werteliste
      zeilen={[
        { label: 'Brühgerät', wert: bruehgeraet?.name ?? '—' },
        { label: 'Mühle', wert: muehle?.name ?? '—' },
      ]}
    />
  </section>

  {#if start}
    <section class="gruppe">
      <h2>Startwerte für neue Rezepte</h2>
      <Werteliste
        zeilen={[
          { label: 'Input', wert: mitEinheit(start.input, 'g', { stellen: 1 }) },
          { label: mahlLabel(muehle?.skala.typ), wert: mahlText(start.mg, muehle?.skala) },
          { label: 'Output', wert: mitEinheit(start.output, 'g', { stellen: 1 }) },
          { label: 'Zeit', wert: mitEinheit(start.zeit, 's', { stellen: 0 }) },
        ]}
      />
      <p class="hinweis klein">Gilt nur, wenn es noch kein ähnliches Rezept dieser Zubereitung gibt — sonst startet ein neues Rezept von dort.</p>
    </section>
  {/if}

  <p class="hinweis klein">{rezepte === 0 ? 'Noch kein Rezept.' : rezepte === 1 ? 'Ein Rezept nutzt diese Zubereitung.' : `${rezepte} Rezepte nutzen diese Zubereitung.`}</p>
{/if}

<style>
  .kopf-aktionen {
    display: flex;
    align-items: center;
    gap: var(--r2);
  }
  h2 {
    margin: 0 0 var(--r-kachelabstand);
  }
  .gruppe {
    margin-bottom: var(--r5);
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-satz);
  }
  .klein {
    font-family: var(--schrift-sans);
    font-size: var(--fs-erklaerung);
    margin: var(--r2) 0 0;
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin: 0 0 var(--r4);
  }
</style>
