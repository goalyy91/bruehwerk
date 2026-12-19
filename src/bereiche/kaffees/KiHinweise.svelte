<script lang="ts">
  // E4 — was die KI zu einem Rezept zu sagen hat, im Rezept selbst und nicht
  // als Unterbrechung (Lastenheft 4.2 und 4.3):
  //
  //   Startwerte neuer Kaffee  „Übernehmen“ / „Nicht jetzt“, keiner
  //                            vorbelegt (K12). Übernommen gelten die Werte
  //                            als geschätzt (K54, „≈“ in den Zielkacheln).
  //   Muster über die Zeit     höchstens ein Satz; „Dial-in neu starten?“
  //                            nur, wenn das Modell es nahelegt und das
  //                            Rezept eingestellt ist.
  //
  // Ist die Funktion ausgeschaltet, steht hier nichts (Lastenheft 2).
  import Blattliste from '../../muster/Blattliste.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { funktionAn, startwerteUebernehmen, startwerteAblehnen, musterGesehen, dialinNeuStarten } from '../ki.svelte';
  import { parameterName, wertText } from '../../domain/ki/dialin';
  import { mitEinheit } from '../../domain/zahl';
  import { alsMinutenSekunden } from '../../domain/zeit';
  import type { Profil, Muehle, Bruehgeraet } from '../../daten/schema';

  let { profil, muehle, bruehgeraet }: { profil: Profil; muehle: Muehle | undefined; bruehgeraet: Bruehgeraet | undefined } =
    $props();

  const startwerte = $derived(
    profil.kiStartwerte?.zustand === 'offen' && funktionAn('startwerte') ? profil.kiStartwerte : undefined,
  );
  const muster = $derived(
    profil.kiMuster?.satz && !profil.kiMuster.gesehen && funktionAn('muster') ? profil.kiMuster : undefined,
  );

  const startwerteText = $derived.by(() => {
    if (!startwerte) return '';
    const z = startwerte.ziel;
    const skala = muehle?.skala;
    const teile = [
      `${parameterName('input')} ${wertText('input', z.input, skala)}`,
      `${parameterName('mg', skala?.typ)} ${wertText('mg', z.mg, skala)}`,
      `${parameterName('output')} ${wertText('output', z.output, skala)}`,
      bruehgeraet?.fuehrungswert === 'durchlaufzeit'
        ? `Durchlaufzeit ${alsMinutenSekunden(z.zeit)}`
        : `Zeit ${mitEinheit(z.zeit, 's', { stellen: 0 })}`,
    ];
    if (z.pre !== undefined) teile.push(`${parameterName('pre')} ${wertText('pre', z.pre, skala)}`);
    if (z.kt !== undefined) teile.push(`${parameterName('kt')} ${wertText('kt', z.kt, skala)}`);
    if (z.rpm !== undefined) teile.push(`${parameterName('rpm')} ${wertText('rpm', z.rpm, skala)}`);
    return teile.join(' · ');
  });
</script>

{#if startwerte}
  <section class="ki-hinweis" aria-label="Startwerte von der KI">
    <Blattliste>
      <div class="inhalt">
        <p class="meta">Startwerte · geschätzt</p>
        <p class="werte">≈ {startwerteText}</p>
        {#if startwerte.begruendung}<p class="satz">{startwerte.begruendung}</p>{/if}
        <!-- K12: zwei gleichwertige Knöpfe, keiner vorbelegt. -->
        <div class="knopfreihe">
          <Knopf stufe="sekundaer" onKlick={() => void startwerteAblehnen(profil)}>Nicht jetzt</Knopf>
          <Knopf stufe="sekundaer" onKlick={() => void startwerteUebernehmen(profil)}>Übernehmen</Knopf>
        </div>
      </div>
    </Blattliste>
  </section>
{/if}

{#if muster}
  <section class="ki-hinweis" aria-label="Muster über die Zeit">
    <Blattliste>
      <div class="inhalt">
        <p class="satz">{muster.satz}</p>
        <div class="knopfreihe">
          {#if muster.dialinNeu && profil.modus === 'eingefahren'}
            <Knopf stufe="sekundaer" onKlick={() => void dialinNeuStarten(profil)}>Dial-in neu starten</Knopf>
          {/if}
          <Knopf stufe="still" onKlick={() => void musterGesehen(profil)}>Verstanden</Knopf>
        </div>
      </div>
    </Blattliste>
  </section>
{/if}

<style>
  .ki-hinweis {
    margin: 0 0 var(--r4);
  }
  .inhalt {
    padding: var(--r3) 0;
  }
  .meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r1);
  }
  .werte {
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-variant-numeric: var(--zahl-features);
    color: var(--gedaempft-tief);
    margin: 0 0 var(--r2);
  }
  .satz {
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--satz);
    margin: 0 0 var(--r2);
  }
  .knopfreihe {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r2);
    margin-top: var(--r2);
  }
</style>
