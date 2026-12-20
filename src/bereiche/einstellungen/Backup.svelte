<script lang="ts">
  // Backup — Teil F der Korrekturrunde. daten/export.ts (exportiere/
  // importiere) war fertig und getestet, aber an keiner Stelle verdrahtet.
  // CLAUDE.md nennt den manuellen Datei-Export ausdruecklich als zweiten,
  // anbieterfreien Backup-Weg neben dem noch nicht gewaehlten Cloud-Backend.
  //
  // Visueller Redesign-Reset, Paket 4: Sekundaer-Knoepfe (Vertiefung/
  // Radius-Pille) statt eckig umrandeter Flaeche.
  //
  // Rueckmeldung (2026-08-24): als freistehende Knoepfe ohne Blattflaeche
  // war nicht erkennbar, dass "Datei exportieren"/"Datei importieren"
  // antippbar sind — jetzt dieselbe Blattzeile wie ueberall sonst auf der
  // Einstellungen-Seite (Geraete verwalten, Beobachtungen, …), nur ohne
  // Chevron: eine Blattzeile mit "›" verspricht einen Bildschirmwechsel,
  // hier passiert die Aktion aber sofort an Ort und Stelle.
  //
  // Etappe 8, Block E (2026-09-06): die eigene "Backup"-Ueberschrift entfaellt
  // — Einstellungen.svelte traegt jetzt "Daten" als gemeinsame Ueberschrift
  // fuer Migration und Backup (vier Gruppen statt sieben).
  //
  // Rueckmeldung 2026-09-17: die Sicherungen-Liste (Restore-Punkte, die die
  // App selbst vor jeder Aktualisierung anlegt) ist in einen eigenen Screen
  // gezogen (Sicherungen.svelte) — hier bleibt nur noch die dritte Zeile,
  // die dorthin fuehrt, neben Export/Import.

  import { exportiere, pruefeImport, ImportFehler } from '../../daten/export';
  import { dateiEinspielen } from '../../daten/schnappschuss';
  import Knopf from '../../muster/Knopf.svelte';
  import { bestand } from '../bestand.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Blattzeile from '../../muster/Blattzeile.svelte';

  import { zustandLesen, zustandBeobachten, statusSatz, type CloudZustand } from '../../daten/cloud';

  let { onOeffnenSicherungen, onOeffnenCloud }: { onOeffnenSicherungen: () => void; onOeffnenCloud: () => void } = $props();

  let cloud = $state<CloudZustand>(zustandLesen());
  $effect(() => zustandBeobachten((z) => (cloud = z)));

  let exportFehler = $state<string | undefined>(undefined);
  let importFehler = $state<string[] | undefined>(undefined);
  let importErfolg = $state(false);
  let dateiEingabe = $state<HTMLInputElement | undefined>();

  async function datenExportieren() {
    exportFehler = undefined;
    try {
      const datei = await exportiere();
      const blob = new Blob([JSON.stringify(datei, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const datum = new Date(datei.erzeugtAm).toISOString().slice(0, 10);
      link.download = `bruehwerk-export-${datum}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (fehler) {
      exportFehler = fehler instanceof Error ? fehler.message : String(fehler);
    }
  }

  // Audit F-07: vorher schrieb die Auswahl der Datei sofort per put über den
  // Bestand — ohne Rückfrage und ohne Sicherung, eine ältere Datei setzte
  // neuere Änderungen still zurück. Jetzt: Datei prüfen, fragen („ersetzen“
  // oder „ergänzen“, keins vorbelegt — beides ändert den Bestand, K12), dann
  // Gerätesicherung wie vor der Aktualisierung, dann Import.
  let importVorschau = $state<{ inhalt: unknown; erzeugtAm: number; shots: number; kaffees: number } | undefined>(undefined);
  let importLaeuft = $state(false);

  function importFehlerMelden(fehler: unknown) {
    if (fehler instanceof ImportFehler) {
      importFehler = fehler.einzelfehler.map((e2) => `${e2.sammlung}[${e2.index}]: ${e2.ursache.issues.map((i) => i.message).join('; ')}`);
    } else {
      importFehler = [fehler instanceof Error ? fehler.message : String(fehler)];
    }
  }

  async function dateiAusgewaehlt(e: Event) {
    const datei = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!datei) return;
    importFehler = undefined;
    importErfolg = false;
    importVorschau = undefined;
    try {
      const inhalt: unknown = JSON.parse(await datei.text());
      importVorschau = { inhalt, ...pruefeImport(inhalt) };
    } catch (fehler) {
      importFehlerMelden(fehler);
    } finally {
      if (dateiEingabe) dateiEingabe.value = '';
    }
  }

  async function importAusfuehren(modus: 'ersetzen' | 'ergaenzen') {
    if (!importVorschau || importLaeuft) return;
    importLaeuft = true;
    try {
      await dateiEinspielen(importVorschau.inhalt, modus);
      importVorschau = undefined;
      importErfolg = true;
      await bestand.laden();
    } catch (fehler) {
      importFehlerMelden(fehler);
    } finally {
      importLaeuft = false;
    }
  }

  function datumVon(ms: number): string {
    return new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  }
</script>

<!-- Rückmeldung 2026-09-08: der Satz "Alles, was in der App steht, als
     Datei zum Mitnehmen." erklärte nichts, was "Datei exportieren"/"Datei
     importieren" nicht schon selbst sagen — ersatzlos entfernt. -->
<div class="aktionen">
  <Blattliste>
    <!-- E5 (Artboard „Main“): Cloud zuerst, sie läuft ohne Zutun; dann
         die zwei Handgriffe, zuletzt die Sicherungen auf dem Gerät. -->
    <Blattzeile label="Cloud-Sicherung" meta={statusSatz(cloud, Date.now())} akzent onKlick={onOeffnenCloud} />
    <Blattzeile label="Datei exportieren" akzent chevron={false} onKlick={datenExportieren} />
    <Blattzeile label="Datei importieren" akzent chevron={false} onKlick={() => dateiEingabe?.click()} />
    <Blattzeile label="Sicherungen auf dem Gerät" akzent onKlick={onOeffnenSicherungen} />
  </Blattliste>
</div>
<input bind:this={dateiEingabe} type="file" accept="application/json" onchange={dateiAusgewaehlt} hidden />

{#if exportFehler}
  <p class="fehler">Export fehlgeschlagen: {exportFehler}</p>
{/if}
{#if importVorschau}
  <p class="hinweis">
    Datei vom {datumVon(importVorschau.erzeugtAm)} · {importVorschau.shots} Shots, {importVorschau.kaffees} Kaffees.
    Vorher legt die App eine Sicherung an (unter „Sicherungen“).
  </p>
  <p class="hinweis">
    <strong>Ersetzen</strong>: danach steht hier genau, was in der Datei steht. <strong>Ergänzen</strong>: was hier
    fehlt, kommt dazu; steht etwas auf beiden Seiten, gilt das neuere, bei Gleichstand das auf diesem Gerät.
  </p>
  <div class="knopfreihe">
    <Knopf onKlick={() => void importAusfuehren('ersetzen')} deaktiviert={importLaeuft}>Ersetzen</Knopf>
    <Knopf onKlick={() => void importAusfuehren('ergaenzen')} deaktiviert={importLaeuft}>Ergänzen</Knopf>
    <Knopf stufe="still" onKlick={() => (importVorschau = undefined)} deaktiviert={importLaeuft}>Abbrechen</Knopf>
  </div>
{/if}
{#if importErfolg}
  <p class="hinweis">Import abgeschlossen. Der Stand davor liegt unter „Sicherungen“.</p>
{/if}
{#if importFehler}
  <p class="fehler">Import abgelehnt — kein Datensatz wurde geschrieben:</p>
  <ul class="fehlerliste">
    <!-- Kein Schluessel: zwei Datensaetze koennen an derselben Sache
         scheitern und denselben Text ergeben — mit dem Text als Schluessel
         bricht Svelte dabei ab (siehe muster/Verlaufskurve.svelte). -->
    {#each importFehler as f}<li>{f}</li>{/each}
  </ul>
{/if}

<style>
  .hinweis {
    font-family: var(--schrift-sans);
    color: var(--gedaempft);
    font-size: var(--fs-meta);
    margin: 0 0 var(--r3);
  }
  /* Blattliste.svelte traegt die Flaeche selbst, hier nur der Abstand zu den
     Melde-Zeilen darunter (frueher .panel.schmal { margin-bottom }). Der
     Wrapper ".aktionen" ist noetig, damit der :global()-Teil ausschliesslich
     die Blattliste dieser Datei trifft, nicht jede andere auf der Seite. */
  .aktionen :global(.blattliste) {
    margin-bottom: var(--r3);
  }
  .knopfreihe {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r3);
    margin-bottom: var(--r3);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-top: var(--r3);
  }
  .fehlerliste {
    margin: var(--r2) 0 0;
    padding-left: var(--r4);
    font-size: var(--fs-meta);
    color: var(--kritisch);
  }
</style>
