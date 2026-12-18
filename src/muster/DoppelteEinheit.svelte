<script lang="ts">
  // Muster 6 · Doppelte Einheit.
  // Gestuft: der eingestellte Wert führt (121 °C Kessel), der abgeleitete
  // folgt kleiner mit Tilde (≈ 94 °C Gruppe). Nur einer bekannt → nur er
  // steht da. Der abgeleitete Wert trägt den gefüllten Punkt — gerechnet
  // gilt wie gemessen (K54).
  //
  // E1 (plan-e1.md Strang A): neues Aussehen bei gleicher Schnittstelle —
  // führender Wert als große Serif-Zahl, abgeleiteter in Nebentextgröße,
  // Gedämpft (5,6:1). Die Werte kommen als fertiger Text; deutsch setzen
  // (domain/zahl.ts) ist Sache des Aufrufers.

  let {
    fuehrendWert,
    fuehrendEinheit,
    abgeleitetWert,
    abgeleitetEinheit,
    leerzeichenVorEinheit = true,
  }: {
    fuehrendWert: string;
    fuehrendEinheit: string;
    abgeleitetWert?: string;
    abgeleitetEinheit?: string;
    // z. B. „g“ oder „min“ mit Leerzeichen (DIN), „°C“ ohne (K6).
    leerzeichenVorEinheit?: boolean;
  } = $props();

  const abstand = $derived(leerzeichenVorEinheit ? '\u00A0' : '');
</script>

<div class="doppelt">
  <span class="fuehrend"><span class="zahl">{fuehrendWert}</span>{abstand}<span class="einheit">{fuehrendEinheit}</span></span>
  {#if abgeleitetWert}
    <span class="abgeleitet">
      <span class="zeichen" aria-hidden="true"></span>
      <span class="zahl">≈ {abgeleitetWert}{abstand}{abgeleitetEinheit}</span>
    </span>
  {/if}
</div>

<style>
  .doppelt {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: var(--r3);
    row-gap: var(--r1);
  }
  /* Serif bewusst: große Zahl, reine Anzeige. */
  .fuehrend {
    font-family: var(--schrift-serif);
    font-size: var(--fs-abschnitt);
    font-weight: var(--gw-titel);
    color: var(--tinte);
  }
  .fuehrend .einheit {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-text);
    color: var(--gedaempft);
  }
  .abgeleitet {
    display: inline-flex;
    align-items: center;
    gap: var(--r1);
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .zeichen {
    display: inline-block;
    width: var(--zeichen);
    height: var(--zeichen);
    border-radius: 50%;
    background: var(--gedaempft);
  }
</style>
