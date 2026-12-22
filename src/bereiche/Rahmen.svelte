<script lang="ts">
  // Der Rahmen — Navigations-Umbau UX-1. Einziger Navigations-Eigentuemer
  // der gesamten App: jede Route aus route.ts wird hier gerendert, jeder
  // Bildschirmwechsel laeuft ueber navigation.svelte.ts und damit ueber
  // echte Browser-Verlaufseintraege. Zurueck-Pfeil, Android-Geste und
  // System-Zurueck-Knopf loesen dieselbe navigation.zurueck() aus.
  //
  // Vorher hatten Kaffees.svelte, Einstellungen.svelte und Profilblatt.svelte
  // je eine eigene Navigations-Ebene nur im Speicher — Neuladen sprang immer
  // auf "Bar" zurueck, und die Geste tat nichts. Diese Datei ist jetzt die
  // einzige Stelle, die $state fuer "wo bin ich" haelt (in navigation), das
  // hier ist nur noch Verdrahtung.
  //
  // Fuenf Bereiche (Navigation, docs/konzept.md), Trefferflaeche 56 px (E5),
  // Safe-Area unten. Alle fuenf sind inzwischen echte Bildschirme — Paket
  // 06 traegt noch die eigentliche Bestellung an der Bar nach (Etappen E/F).

  import { onMount } from 'svelte';
  import { bestand } from './bestand.svelte';
  import { navigation } from './navigation.svelte';
  import { tabVon, zuPfad, type Bereich } from './route';
  import Bar from './bar/Bar.svelte';
  import KaffeeListe from './kaffees/KaffeeListe.svelte';
  import Kaffeeblatt from './kaffees/Kaffeeblatt.svelte';
  import KaffeeBearbeiten from './kaffees/KaffeeBearbeiten.svelte';
  import Profilblatt from './kaffees/Profilblatt.svelte';
  import ProfilBearbeiten from './kaffees/ProfilBearbeiten.svelte';
  import ShotErfassung from './shot/ShotErfassung.svelte';
  import Einstellungen from './einstellungen/Einstellungen.svelte';
  import Aktualisierung from './Aktualisierung.svelte';
  import Snackbar from '../muster/Snackbar.svelte';
  import Geraete from './einstellungen/Geraete.svelte';
  import Verhalten from './einstellungen/Verhalten.svelte';
  import MuehleAnsicht from './einstellungen/MuehleAnsicht.svelte';
  import Muehleblatt from './einstellungen/Muehleblatt.svelte';
  import BruehgeraetAnsicht from './einstellungen/BruehgeraetAnsicht.svelte';
  import Bruehgeraetblatt from './einstellungen/Bruehgeraetblatt.svelte';
  import TempReferenzScreen from './einstellungen/TempReferenzScreen.svelte';
  import { bruehgeraetEntwurf } from './einstellungen/bruehgeraetEntwurf.svelte';
  import SetupAnsicht from './einstellungen/SetupAnsicht.svelte';
  import Setupblatt from './einstellungen/Setupblatt.svelte';
  import Zubereitungen from './einstellungen/Zubereitungen.svelte';
  import Musterblatt from './Musterblatt.svelte';
  import Beobachtungen from './einstellungen/Beobachtungen.svelte';
  import Historie from './historie/Historie.svelte';
  import Shotblatt from './historie/Shotblatt.svelte';
  import Verkostungsblatt from './tasting/Verkostungsblatt.svelte';
  import Verkostungsbogen from './tasting/Verkostungsbogen.svelte';
  import Uebungsmodus from './einstellungen/Uebungsmodus.svelte';
  import UebungsAuswertung from './einstellungen/UebungsAuswertung.svelte';
  import GetraenkeListe from './getraenke/GetraenkeListe.svelte';
  import Getraenkeblatt from './getraenke/Getraenkeblatt.svelte';
  import Personen from './einstellungen/Personen.svelte';
  import Sicherungen from './einstellungen/Sicherungen.svelte';
  import CloudSicherung from './einstellungen/CloudSicherung.svelte';
  import Ki from './einstellungen/Ki.svelte';
  import { kiStarten, nachholen, musterPruefen } from './ki.svelte';
  import BestellungAufnehmen from './bar/BestellungAufnehmen.svelte';
  import BestellungPlan from './bar/BestellungPlan.svelte';

  const BEREICHE: { id: Bereich; label: string; gebaut: boolean }[] = [
    { id: 'bar', label: 'Bar', gebaut: true },
    { id: 'kaffees', label: 'Kaffees', gebaut: true },
    { id: 'historie', label: 'Historie', gebaut: true },
    { id: 'aromaschule', label: 'Aromaschule', gebaut: true },
    { id: 'einstellungen', label: 'Einstellungen', gebaut: true },
  ];

  let inhaltElement = $state<HTMLElement | undefined>();
  /**
   * "als Kontrast üben" aus der Statistik (Etappe 7): die Statistik meldet den
   * Wunsch, die Übersicht der Aromaschule startet den Kontrastdurchgang —
   * statt einer eigenen Route nur dafür.
   */
  let kontrastAnfrage = $state(false);

  onMount(() => {
    // E4: nach dem Laden die KI anwerfen — Zugang lesen, liegengebliebene
    // Dial-in-Vorschläge nachholen, fällige Muster still ansehen.
    void bestand.laden().then(() => {
      kiStarten();
      void nachholen();
      void musterPruefen();
    });
    const stopNavigation = navigation.starten();
    return stopNavigation;
  });

  $effect(() => {
    navigation.scrollContainer = inhaltElement;
  });

  /**
   * Hell/dunkel/System (2026-09-08). Der Rahmen ist der einzige Ort, der die
   * ganze App umschliesst — deshalb steht die Zuweisung hier und nicht in den
   * Einstellungen, die sie nur setzen.
   *
   * `system` entfernt das Attribut, statt einen dritten Wert zu schreiben:
   * muster/tokens.css schaltet ueber `:root:not([data-theme])` auf die
   * Media-Abfrage zurueck, und die Systemeinstellung ist damit kein
   * gespeicherter Zustand, sondern die Abwesenheit einer Festlegung.
   */
  $effect(() => {
    const thema = bestand.einstellungen?.thema ?? 'system';
    if (thema === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', thema);

    // Die Systemleisten mitfaerben (2026-09-08, mit der PWA-Huelle): als
    // installierte App faerbt Android Status- und Navigationsleiste nach
    // theme-color. Die zwei Angaben in index.html decken nur die
    // Systemeinstellung ab — eine ausdrueckliche Wahl in den Einstellungen
    // muss hier nachgezogen werden, sonst steht ein heller Bildschirm unter
    // einer dunklen Leiste.
    // Gelesen wird die tatsaechlich gemalte Flaeche des body, nicht das Token
    // dahinter: eine Custom Property kann als unaufgeloeste var()-Kette
    // zurueckkommen, und eine ungueltige theme-color faellt bei Android auf
    // Schwarz zurueck — genau das gemeldete Bild. backgroundColor liefert
    // immer ein fertiges rgb(). Wiederholt wird die Farbe damit auch nicht,
    // was tests/tokens.test.ts ohnehin verbieten wuerde.
    const grund = getComputedStyle(document.body).backgroundColor;
    if (grund) {
      for (const marke of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
        marke.removeAttribute('media');
        marke.content = grund;
      }
    }
  });

  const route = $derived(navigation.aktuell);
</script>

<div class="rahmen">
  <main class="inhalt" bind:this={inhaltElement}>
    <!-- Punkt 7 der Korrekturrunde: Ebenenwechsel leicht versetzt
         eingeblendet, Richtung aus navigation.richtung. {#key} erzwingt
         einen echten Neuaufbau je Pfad, damit die CSS-Animation bei jedem
         Bildschirmwechsel neu anspringt — auch zwischen zwei Routen mit
         demselben Komponententyp (z. B. Kaffee A -> Kaffee B). Rein
         optisch, kein Zustand haengt daran; prefers-reduced-motion greift
         automatisch ueber den globalen Block in tokens.css. -->
    {#key zuPfad(route)}
      <div class="ebene" class:vor={navigation.richtung === 'vor'} class:zurueck={navigation.richtung === 'zurueck'}>
        {#if bestand.ladeFehler}
          <p class="fehler">Bestand konnte nicht geladen werden: {bestand.ladeFehler.message}</p>
        {:else if route.name === 'bar'}
      <Bar
        onOeffnenBestellung={() => navigation.gehe({ name: 'bestellungAufnehmen' })}
        onOeffnenPlan={() => navigation.gehe({ name: 'bestellungPlan' })}
        onOeffnenHistorieShot={(shotId) => navigation.gehe({ name: 'historieShot', shotId })}
        onOeffnenKaffee={(kaffeeId) => navigation.gehe({ name: 'kaffee', kaffeeId })}
        onOeffnenProfil={(kaffeeId, profilId) => navigation.gehe({ name: 'profil', kaffeeId, profilId })}
        onOeffnenBeobachtungen={() => navigation.gehe({ name: 'beobachtungen' })}
        onOeffnenShot={(kaffeeId, profilId, getraenkId) => navigation.gehe({ name: 'shot', kaffeeId, profilId, getraenkId })}
        onOeffnenUebung={() => navigation.gehe({ name: 'uebung' })}
        onOeffnenCloud={() => navigation.gehe({ name: 'cloudSicherung' })}
      />
    {:else if route.name === 'bestellungAufnehmen'}
      <BestellungAufnehmen
        onZurueck={() => navigation.zurueck()}
        onWeiterZumPlan={() => navigation.gehe({ name: 'bestellungPlan' })}
      />
    {:else if route.name === 'bestellungPlan'}
      <BestellungPlan
        onZurueck={() => navigation.zurueck()}
        onFertig={() => navigation.zurueckZumStart()}
      />
    {:else if route.name === 'kaffees'}
      <KaffeeListe
        onOeffnen={(id) => navigation.gehe({ name: 'kaffee', kaffeeId: id })}
        onNeu={() => navigation.gehe({ name: 'kaffeeNeu' })}
      />
    {:else if route.name === 'kaffeeNeu'}
      <KaffeeBearbeiten
        onZurueck={() => navigation.zurueck()}
        onAngelegt={(id) => navigation.ersetze({ name: 'kaffee', kaffeeId: id })}
      />
    {:else if route.name === 'kaffee'}
      <Kaffeeblatt
        kaffeeId={route.kaffeeId}
        neueCharge={route.neueCharge}
        onZurueck={() => navigation.zurueck()}
        onBearbeiten={() => navigation.gehe({ name: 'kaffeeBearbeiten', kaffeeId: route.kaffeeId })}
        onOeffnenProfil={(profilId) => navigation.gehe({ name: 'profil', kaffeeId: route.kaffeeId, profilId })}
      />
    {:else if route.name === 'kaffeeBearbeiten'}
      <KaffeeBearbeiten kaffeeId={route.kaffeeId} onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'profil'}
      <Profilblatt
        profilId={route.profilId}
        onZurueck={() => navigation.zurueck()}
        onOeffnenShot={() => navigation.gehe({ name: 'shot', kaffeeId: route.kaffeeId, profilId: route.profilId })}
        onBearbeiten={() => navigation.gehe({ name: 'profilBearbeiten', kaffeeId: route.kaffeeId, profilId: route.profilId })}
        onGeloescht={() => navigation.ersetze({ name: 'kaffee', kaffeeId: route.kaffeeId })}
        onOeffnenVerkostung={(shotId) => navigation.gehe({ name: 'verkostung', shotId })}
      />
    {:else if route.name === 'profilBearbeiten'}
      <ProfilBearbeiten profilId={route.profilId} onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'shot'}
      <ShotErfassung
        getraenkId={route.getraenkId}
        profilId={route.profilId}
        onZurueck={() => navigation.zurueck()}
        onFertig={() => navigation.zurueck()}
        onChargeAnlegen={() => navigation.gehe({ name: 'kaffee', kaffeeId: route.kaffeeId, neueCharge: true })}
      />
    {:else if route.name === 'historie'}
      <Historie onOeffnen={(shotId) => navigation.gehe({ name: 'historieShot', shotId })} />
    {:else if route.name === 'historieShot'}
      <Shotblatt
        shotId={route.shotId}
        onZurueck={() => navigation.zurueck()}
        onOeffnenVerkostung={() =>
          navigation.gehe(
            bestand.tastingVon(route.shotId)
              ? { name: 'verkostung', shotId: route.shotId }
              : { name: 'verkostungBearbeiten', shotId: route.shotId },
          )}
      />
    {:else if route.name === 'verkostung'}
      <Verkostungsblatt
        shotId={route.shotId}
        onZurueck={() => navigation.zurueck()}
        onBearbeiten={() => navigation.gehe({ name: 'verkostungBearbeiten', shotId: route.shotId })}
      />
    {:else if route.name === 'verkostungBearbeiten'}
      <Verkostungsbogen
        shotId={route.shotId}
        onZurueck={() => navigation.zurueck()}
        onFertig={() => navigation.gehe({ name: 'verkostung', shotId: route.shotId })}
      />
    {:else if route.name === 'getraenke'}
      <GetraenkeListe
        onOeffnen={(id) => navigation.gehe({ name: 'getraenk', id })}
        onNeu={() => navigation.gehe({ name: 'getraenkNeu', vorlageId: 'leer' })}
        onZurueck={() => navigation.zurueck()}
      />
    {:else if route.name === 'getraenk'}
      <Getraenkeblatt
        getraenkId={route.id}
        onZurueck={() => navigation.zurueck()}
        onGespeichert={() => navigation.zurueck()}
        onNeuAlsKopie={(vorlageId) => navigation.gehe({ name: 'getraenkNeu', vorlageId })}
      />
    {:else if route.name === 'getraenkNeu'}
      <Getraenkeblatt
        vorlageId={route.vorlageId}
        onZurueck={() => navigation.zurueck()}
        onGespeichert={(id) => navigation.ersetze({ name: 'getraenk', id })}
        onNeuAlsKopie={(vorlageId) => navigation.ersetze({ name: 'getraenkNeu', vorlageId })}
      />
    {:else if route.name === 'einstellungen'}
      <Einstellungen
        onOeffnenGeraete={() => navigation.gehe({ name: 'geraete' })}
        onOeffnenZubereitungen={() => navigation.gehe({ name: 'zubereitungen' })}
        onOeffnenVerhalten={() => navigation.gehe({ name: 'verhalten' })}
        onOeffnenBeobachtungen={() => navigation.gehe({ name: 'beobachtungen' })}
        onOeffnenGetraenke={() => navigation.gehe({ name: 'getraenke' })}
        onOeffnenPersonen={() => navigation.gehe({ name: 'personen' })}
        onOeffnenSicherungen={() => navigation.gehe({ name: 'sicherungen' })}
        onOeffnenCloud={() => navigation.gehe({ name: 'cloudSicherung' })}
        onOeffnenKi={() => navigation.gehe({ name: 'ki' })}
      />
    {:else if route.name === 'ki'}
      <Ki onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'verhalten'}
      <Verhalten onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'beobachtungen'}
      <Beobachtungen onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'uebung' || route.name === 'uebungLaufend'}
      <Uebungsmodus
        aktiv={route.name === 'uebungLaufend'}
        onZurueck={() => navigation.zurueck()}
        onOeffnenStatistik={() => navigation.gehe({ name: 'uebungStatistik' })}
        onStatistikNachDurchgang={() => {
          navigation.richtung = 'vor';
          navigation.ersetze({ name: 'uebungStatistik' });
        }}
        {kontrastAnfrage}
        onKontrastAnfrageAngenommen={() => (kontrastAnfrage = false)}
      />
    {:else if route.name === 'uebungStatistik'}
      <UebungsAuswertung
        onZurueck={() => navigation.zurueck()}
        onKontrastUeben={() => {
          kontrastAnfrage = true;
          navigation.zurueck();
        }}
      />
    {:else if route.name === 'personen'}
      <Personen onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'sicherungen'}
      <Sicherungen onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'cloudSicherung'}
      <CloudSicherung onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'zubereitungen'}
      <Zubereitungen
        onZurueck={() => navigation.zurueck()}
        onOeffnen={(id) => navigation.gehe(id ? { name: 'setup', id } : { name: 'setupNeu' })}
      />
    {:else if route.name === 'geraete'}
      <Geraete
        onZurueck={() => navigation.zurueck()}
        onOeffnenMuehle={(id) => navigation.gehe(id ? { name: 'muehle', id } : { name: 'muehleNeu' })}
        onOeffnenBruehgeraet={(id) => navigation.gehe(id ? { name: 'bruehgeraet', id } : { name: 'bruehgeraetNeu' })}
      />
    {:else if route.name === 'musterblatt'}
      <Musterblatt onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'muehle'}
      <MuehleAnsicht
        muehleId={route.id}
        onZurueck={() => navigation.zurueck()}
        onBearbeiten={() => navigation.gehe({ name: 'muehleBearbeiten', id: route.id })}
        onGeloescht={() => navigation.ersetze({ name: 'geraete' })}
      />
    {:else if route.name === 'muehleNeu'}
      <Muehleblatt onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'muehleBearbeiten'}
      <Muehleblatt muehleId={route.id} onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'bruehgeraet'}
      <BruehgeraetAnsicht
        bruehgeraetId={route.id}
        onZurueck={() => navigation.zurueck()}
        onBearbeiten={() => navigation.gehe({ name: 'bruehgeraetBearbeiten', id: route.id })}
        onGeloescht={() => navigation.ersetze({ name: 'geraete' })}
      />
    {:else if route.name === 'bruehgeraetNeu'}
      <Bruehgeraetblatt
        onZurueck={() => { bruehgeraetEntwurf.verwerfen(); navigation.zurueck(); }}
        onOeffnenTempReferenz={() => navigation.gehe({ name: 'tempReferenz' })}
      />
    {:else if route.name === 'bruehgeraetBearbeiten'}
      <Bruehgeraetblatt
        bruehgeraetId={route.id}
        onZurueck={() => { bruehgeraetEntwurf.verwerfen(); navigation.zurueck(); }}
        onOeffnenTempReferenz={() => navigation.gehe({ name: 'tempReferenz' })}
      />
    {:else if route.name === 'tempReferenz'}
      <TempReferenzScreen onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'setup'}
      <SetupAnsicht
        setupId={route.id}
        onZurueck={() => navigation.zurueck()}
        onBearbeiten={() => navigation.gehe({ name: 'setupBearbeiten', id: route.id })}
        onGeloescht={() => navigation.ersetze({ name: 'zubereitungen' })}
      />
    {:else if route.name === 'setupNeu'}
      <Setupblatt onZurueck={() => navigation.zurueck()} />
    {:else if route.name === 'setupBearbeiten'}
      <Setupblatt setupId={route.id} onZurueck={() => navigation.zurueck()} />
        {/if}
      </div>
    {/key}
  </main>

  <!-- Zwischen Inhalt und Leiste: sichtbar, ohne die untere Zeile des
       Bildschirms zu verdecken. Zeigt sich nur, wenn es etwas zu melden
       gibt (Aktualisierung.svelte). -->
  <Aktualisierung />

  <!-- Die eine Ausgabestelle fuer melden() (E3: Quittung, Rueckgaengig). -->
  <Snackbar />

  <nav class="leiste" aria-label="Bereiche">
    {#each BEREICHE as bereich (bereich.id)}
      <button
        type="button"
        class="eintrag"
        class:aktiv={tabVon(navigation.aktuell) === bereich.id}
        aria-current={tabVon(navigation.aktuell) === bereich.id ? 'page' : undefined}
        onclick={() => navigation.tabWechsel(bereich.id)}
      >
        <span class="symbol" aria-hidden="true">
          {#if bereich.id === 'bar'}
            <!-- Rueckmeldung 2026-08-24: dieselbe Tasse wie Parameterkachel.svelte
                 (Symbol "output") statt der bisherigen Milchkaenchen-Silhouette —
                 auf 24er-Raster skaliert (Quelle war 20er), gleiche Linienstaerke
                 wie die uebrigen Tab-Icons. -->
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 9.6h9.6v6a3 3 0 0 1-3 3h-3.6A3 3 0 0 1 6 15.6z" /><path d="M15.6 11.16h1.92a1.92 1.92 0 0 1 0 3.84H15.6" /><path d="M5.4 20.4h10.8" /></svg>
          {:else if bereich.id === 'kaffees'}
            <!-- Rueckmeldung 2026-08-24: dieselbe Bohnenform wie Bohnen.svelte
                 (Kontur + S-Rille), als Outline statt Fuellflaeche, damit sie zu
                 den uebrigen Strich-Icons der Leiste passt. -->
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 4.5C8.7 5.9 6.5 8.9 6.5 12S8.7 18.1 12 19.5c3.3-1.4 5.5-4.4 5.5-7.5S15.3 5.9 12 4.5Z" /><path d="M12 6.1c-1.6 1.9-1 3.8.1 5.9s1.7 4 .1 5.9" /></svg>
          {:else if bereich.id === 'historie'}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 12a8 8 0 1 1 2.6 5.9" /><path d="M4 6v6h6" /><path d="M12 8v4l3 2" /></svg>
          {:else if bereich.id === 'aromaschule'}
            <!-- Fläschchen — knüpft an das Le-Nez-Vokabular der Aromaschule
                 selbst an (Fläschchennummer, verdecktes Ziehen), statt ein
                 fremdes Symbol (Kappe/Mütze o. ä.) für "Schule" zu erfinden. -->
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 3h6" /><path d="M10 3v6l-3.2 8.5A2 2 0 0 0 8.7 20h6.6a2 2 0 0 0 1.9-2.5L14 9V3" /><path d="M8.3 14h7.4" /></svg>
          {:else}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3" /><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.4-2-3.4-2.3.9a7.7 7.7 0 0 0-2.6-1.5L14 2.5h-4l-.5 2.6a7.7 7.7 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.4a7.6 7.6 0 0 0 0 3l-2 1.4 2 3.4 2.3-.9c.8.65 1.65 1.15 2.6 1.5l.5 2.6h4l.5-2.6a7.7 7.7 0 0 0 2.6-1.5l2.3.9 2-3.4-2-1.4Z" /></svg>
          {/if}
        </span>
        <span class="beschriftung" data-wort={bereich.label}>{bereich.label}</span>
      </button>
    {/each}
  </nav>
</div>

<style>
  /* Rueckmeldung 2026-09-08 aus dem Livebetrieb (S25): auf den Einstellungen
     scrollte die Tab-Leiste unten aus dem Bild. Mit `height: 100dvh` haengt
     der Rahmen daran, dass die Seite darunter nicht auch noch scrollt — und
     genau das kann sie, sobald irgendetwas die Dokumenthoehe erhoeht.
     `position: fixed; inset: 0` nagelt den Rahmen ans Bildfenster: die
     Leiste kann jetzt gar nicht mehr wegwandern, egal wie hoch ein
     Bildschirm wird. Gescrollt wird ausschliesslich innen in .inhalt. */
  .rahmen {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .inhalt {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--r4) var(--seitenrand);
  }
  /* Punkt 7 der Korrekturrunde: Ebenenwechsel-Uebergang. Reine
     CSS-Animation statt Sveltes JS-Transitions — nur so greift der
     bestehende globale prefers-reduced-motion-Block (tokens.css), der
     animation-duration auf 1ms erzwingt.

     Rueckmeldung 2026-08-24 — echter Bug gefunden: "animation-fill-mode:
     both" liess Chrome dieses Element dauerhaft (auch nach Animationsende)
     als Containing Block fuer "position: fixed"-Nachfahren behandeln, weil
     ein CSS-Animation-Effekt mit Fill "both"/"forwards" wirksam bleibt,
     bis die Klasse ".vor"/".zurueck" wieder entfernt wird — das passiert
     hier nie, {#key} erzeugt bei jedem Bildschirmwechsel ein komplett
     neues Element. Ergebnis: KaffeeListe.svelte's schwebender "+"-Knopf
     (position: fixed) verhielt sich wie position: absolute relativ zu
     .ebene und scrollte mit dem Inhalt statt fix im Bild zu bleiben. Fill
     "both" war hier ohnehin wirkungslos, weil die einzig definierte
     Keyframe ("from") beim Animationsende ohnehin in die normale,
     unanimierte Basisdarstellung dieses Elements zurueckfaellt (kein
     "to" definiert) — das passiert mit oder ohne Fill-Mode identisch,
     nur ohne "both" endet die Animation danach auch wirklich. */
  .ebene {
    animation-duration: var(--t-ebene);
    animation-timing-function: var(--e-rein);
  }
  .ebene.vor {
    animation-name: ebene-vor-ein;
  }
  .ebene.zurueck {
    animation-name: ebene-zurueck-ein;
  }
  @keyframes ebene-vor-ein {
    from {
      opacity: 0;
      transform: translateX(12px);
    }
  }
  @keyframes ebene-zurueck-ein {
    from {
      opacity: 0;
      transform: translateX(-12px);
    }
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
  }
  .leiste {
    display: flex;
    flex-shrink: 0;
    /* Visueller Redesign-Reset (Handoff 3.8 "Tab-Leiste"): kein Rand nach
       oben mehr — die Fläche grenzt sich allein über Helligkeit ab
       (--blatt gegen --grund, drei Flächenebenen statt Linie + Schatten). */
    background: var(--blatt);
    padding: 0 var(--r1) var(--safe-unten);
  }
  /* E5 · Navigationsleiste, Variante a (Lastenheft E5+E6, Abschnitt 2):
     Beschriftung Sans 12 px, 500, aktiv 700 in Tinte. Das aktive Symbol
     sitzt in einer Kapsel (Akzent-Fläche, 56 × 32, Radius 16) und ist
     kupfern, die übrigen sind gedämpft. Kupfer trägt nur das Symbol, nicht
     das Wort — weniger Orange im Bild, und der Zustand ist trotzdem
     doppelt markiert (Kapsel und Gewicht). Trefferfläche je Tab ≥ 56 px. */
  .eintrag {
    /* E7: Platz nach Wortlänge statt fünf gleiche Spalten — bei 360 px
       stießen „Aromaschule“ und „Einstellungen“ sonst aneinander. */
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    gap: var(--r1);
    min-height: var(--navigation-tab);
    padding: var(--r2) 0 var(--r2);
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    font-size: var(--fs-navigation);
    font-weight: var(--gw-navigation);
    color: var(--gedaempft);
    cursor: pointer;
  }
  .symbol {
    width: var(--navigation-kapsel-breite);
    height: var(--navigation-kapsel-hoehe);
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--r-pille);
    color: var(--gedaempft);
    transition: background var(--t-auswahl) var(--e-rein);
  }
  .symbol svg {
    width: var(--symbol-tab);
    height: var(--symbol-tab);
  }
  /* Die drei kurzen Tabs sind schmaler als ihre Kapsel: sie darf überstehen,
     damit der Platz den langen Wörtern zugutekommt. */
  .symbol {
    margin: 0 calc(var(--r1) * -1);
  }
  .beschriftung {
    line-height: 1.1;
    white-space: nowrap;
  }
  /* Hält die Breite des fetten Worts frei: beim Wechsel des Tabs rückt nichts. */
  .beschriftung::after {
    content: attr(data-wort);
    display: block;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    font-weight: var(--gw-navigation-aktiv);
  }
  .eintrag.aktiv {
    /* E5c: im Hellen Kupfer wie vor E5, im Dunkeln Tinte (tokens.css). */
    color: var(--navigation-aktiv);
    font-weight: var(--gw-navigation-aktiv);
  }
  .eintrag.aktiv .symbol {
    background: var(--akzent-flaeche);
    color: var(--akzent);
  }
</style>
