<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // ChatKnopf — Rückmeldung 2026-09-19. Öffnet den Claude-Chat, in dem ein
  // Profil besprochen wird (Profil.chatLink, daten/schema/kaffee.ts). Nur
  // sichtbar, wenn ein Link hinterlegt ist — ein toter Knopf wäre eine offene
  // Frage (Aufrufer prüft das, nicht dieses Bauteil).
  //
  // Bauform 1:1 von AktivKnopf.svelte/BearbeitenKnopf.svelte übernommen
  // (rundes 44-px-Badge, Blattfläche, Akzentfarbe) — dieselbe Reihe im
  // Kopfzeile-aktion-Slot. Ein <a> statt <button>: das Telefon soll den Link
  // im Browser öffnen, nicht innerhalb der PWA-Hülle.

  let { href }: { href: string } = $props();
</script>

<a {href} target="_blank" rel="noopener noreferrer" class="knopf druck" aria-label="Chat öffnen">
  <svg class="symbol" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path
      d="M3 4.5h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8.5L4.5 18v-3.5H3a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z"
      stroke-linejoin="round"
    />
  </svg>
</a>

<style>
  /* Runder Icon-Knopf der Kopfzeile, Baukasten E1: 44 × 44 wie der
     Rückweg (Lastenheft: Tap-Ziel ≥ 44), Blatt mit weichem Schatten,
     Zeichen im Akzent, Druck-Feedback über .druck. */
  .knopf {
    flex-shrink: 0;
    width: var(--tap);
    height: var(--tap);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    background: var(--blatt);
    border: none;
    border-radius: 50%;
    box-shadow: var(--schatten-druck);
    color: var(--akzent);
    cursor: pointer;
  }
  .knopf:active,
  :global([data-vorschau='gedrueckt']) .knopf {
    background: var(--gedrueckt);
  }
  .symbol {
    width: 20px;
    height: 20px;
  }
</style>
