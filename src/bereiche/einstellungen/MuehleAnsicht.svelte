<script lang="ts">
  // MuehleAnsicht — reine Leseansicht (offene-punkte-ux.md Punkt 2), analog
  // zu Kaffeeblatt.svelte. Formular bleibt Muehleblatt.svelte.
  //
  // UX-Korrekturrunde: Loeschen sitzt jetzt hier statt im Formular (Regel 3 —
  // "speichern" im Blatt soll die einzige dominante Aktion sein) und laeuft
  // ueber Kontextmenue.svelte statt native alert()/confirm() (Regel 6). Die
  // Referenzpruefung (kein stilles Kaskadenloeschen, offene-punkte-ux.md
  // Punkt 1) bleibt inhaltlich unveraendert.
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

  import { bestand, loeschen } from '../bestand.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Kontextmenue from '../../muster/Kontextmenue.svelte';
  import BearbeitenKnopf from '../../muster/BearbeitenKnopf.svelte';
  import Werteliste from '../../muster/Werteliste.svelte';

  let {
    muehleId,
    onZurueck,
    onBearbeiten,
    onGeloescht,
  }: {
    muehleId: string;
    onZurueck: () => void;
    onBearbeiten: () => void;
    onGeloescht: () => void;
  } = $props();

  const muehle = $derived(bestand.muehlen.find((m) => m.id === muehleId));

  let fehler = $state<string | undefined>(undefined);

  async function versuchLoeschen() {
    if (!muehle) return;
    fehler = undefined;
    const anzahl = bestand.setups.filter((s) => s.muehleId === muehle.id).length;
    if (anzahl > 0) {
      fehler = `wird noch von ${anzahl} Zubereitung${anzahl === 1 ? '' : 'en'} benutzt und kann nicht gelöscht werden`;
      return;
    }
    await loeschen('muehle', muehle.id);
    onGeloescht();
  }
</script>

{#if !muehle}
  <Kopfzeile titel="Mühle" {onZurueck} />
  <p class="hinweis">Mühle nicht gefunden.</p>
{:else}
  <Kopfzeile titel={muehle.name} {onZurueck}>
    {#snippet aktion()}
      <div class="kopf-aktionen">
        <BearbeitenKnopf onKlick={onBearbeiten} />
        <Kontextmenue eintraege={[{ text: 'Löschen', kritisch: true, onWahl: versuchLoeschen }]} />
      </div>
    {/snippet}
  </Kopfzeile>

  {#if muehle.ausgemustert}
    <p class="ausgemustert">Nicht mehr vorhanden — bleibt für alte Shots und Rezepte, erscheint in keiner Auswahl mehr.</p>
  {/if}

  {#if fehler}
    <p class="fehler">Nicht gelöscht: {fehler}.</p>
  {/if}

  <section class="gruppe">
    <h2>Skala</h2>
    <Werteliste
      zeilen={[
        { label: 'Typ', wert: muehle.skala.typ === 'numerisch' ? 'Numerisch' : 'Klicks' },
        { label: 'Min', wert: muehle.skala.min },
        { label: 'Max', wert: muehle.skala.max },
        muehle.skala.typ === 'klicks'
          ? { label: 'Stufen je Zahl', wert: muehle.skala.stufen ?? 1 }
          : { label: 'Schritt', wert: muehle.skala.schritt },
      ]}
    />
  </section>

  <section class="gruppe">
    <h2>Drehzahl</h2>
    <Werteliste
      zeilen={[
        { label: 'Einstellbar', wert: muehle.rpmEinstellbar ? 'Ja' : 'Nein' },
        ...(muehle.rpmEinstellbar && muehle.rpmBereich
          ? [
              { label: 'RPM Min', wert: muehle.rpmBereich.min },
              { label: 'RPM Max', wert: muehle.rpmBereich.max },
              { label: 'RPM Schritt', wert: muehle.rpmBereich.schritt },
            ]
          : []),
      ]}
    />
  </section>
{/if}

<style>
  .ausgemustert {
    font-family: var(--schrift-sans);
    font-size: var(--fs-satz);
    color: var(--gedaempft);
    margin: 0 0 var(--r4);
  }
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
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin: 0 0 var(--r4);
  }
</style>
