<script lang="ts">
  // Einstellungen — E5 (Lastenheft E5+E6, 4.2, Artboard „Main“).
  //
  // Kompakte Gruppen: Bar & Bestand · Ausrüstung · Darstellung · KI · Daten
  // · Aromaschule. Jede Zeile schreibt ihr Label in Tinte, rechts steht der
  // Wert, ein Pfeil führt weiter. Kupfer bleibt den echten Handgriffen
  // (Datei exportieren/importieren) — Lastenheft Abschnitt 2.
  //
  // Erscheinungsbild, Startbildschirm und Wochenziel öffnen ein Blatt statt
  // eines eigenen Bildschirms. Alles hier gilt sofort (Feld-Modus
  // „sofort“, 4.6) — der Bildschirm hat keinen Speichern-Knopf.
  //
  // „Vibration beim Tippen“ wohnt seit E5 hier unter Darstellung (Artboard),
  // nicht mehr unter Verhalten: es ist eine Frage des Geräts, nicht dessen,
  // wann die App von sich aus redet.

  import { bestand } from '../bestand.svelte';
  import { einstellungAendern } from '../einstellungAendern';
  import { offeneBeobachtungen } from '../../domain/beobachtungen';
  import { startbildschirmVon, STARTBILDSCHIRM_NAMEN, type Startbildschirm } from '../../domain/start';
  import { haptik, haptikSetzen, tippen } from '../../muster/haptik.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import Auswahl from '../../muster/Auswahl.svelte';
  import Backup from './Backup.svelte';
  import WochenzielBlatt from './WochenzielBlatt.svelte';

  let { onOeffnenZubereitungen, onOeffnenGeraete, onOeffnenVerhalten, onOeffnenBeobachtungen, onOeffnenGetraenke, onOeffnenPersonen, onOeffnenSicherungen, onOeffnenCloud, onOeffnenKi }: {
    onOeffnenZubereitungen: () => void;
    onOeffnenGeraete: () => void;
    onOeffnenVerhalten: () => void;
    onOeffnenBeobachtungen: () => void;
    onOeffnenGetraenke: () => void;
    onOeffnenPersonen: () => void;
    onOeffnenSicherungen: () => void;
    onOeffnenCloud: () => void;
    onOeffnenKi: () => void;
  } = $props();

  const THEMEN = [
    { wert: 'system', label: 'System' },
    { wert: 'hell', label: 'Hell' },
    { wert: 'dunkel', label: 'Dunkel' },
  ] as const;

  const anzahlGetraenke = $derived(bestand.getraenke.filter((g) => g.aktiv).length);
  const anzahlPersonen = $derived(bestand.personen.filter((p) => p.aktiv).length);
  const anzahlGeraete = $derived(bestand.muehlen.length + bestand.bruehgeraete.length);
  const anzahlZubereitungen = $derived(bestand.setups.length);
  const anzahlBeobachtungen = $derived(offeneBeobachtungen(bestand.shots, bestand.beobachtungen).length);
  const ziel = $derived(bestand.einstellungen?.uebungZielProWoche);

  let zielOffen = $state(false);
</script>

<Kopfzeile titel="Einstellungen" />

<div class="gruppen">
  <Blattliste titel="Bar & Bestand">
    <Zeile titel="Getränke" akzent wert={String(anzahlGetraenke)} onKlick={onOeffnenGetraenke} />
    <Zeile titel="Personen" akzent wert={String(anzahlPersonen)} onKlick={onOeffnenPersonen} />
    <Zeile titel="Verhalten & Bestand" akzent onKlick={onOeffnenVerhalten} />
    <Zeile titel="Offene Beobachtungen" akzent zaehler={anzahlBeobachtungen > 0 ? anzahlBeobachtungen : undefined} onKlick={onOeffnenBeobachtungen} />
  </Blattliste>

  <Blattliste titel="Ausrüstung">
    <Zeile titel="Zubereitungen" akzent wert={String(anzahlZubereitungen)} onKlick={onOeffnenZubereitungen} />
    <Zeile titel="Geräte" akzent wert={String(anzahlGeraete)} onKlick={onOeffnenGeraete} />
  </Blattliste>

  <Blattliste titel="Darstellung">
    <Auswahl
      form="zeile"
      label="Erscheinungsbild"
      optionen={THEMEN}
      wert={bestand.einstellungen?.thema ?? 'system'}
      onWahl={(w) => void einstellungAendern('thema', w as 'system' | 'hell' | 'dunkel')}
    />
    <Auswahl
      form="zeile"
      label="Startbildschirm"
      optionen={(['naechster', 'bar'] as const).map((w) => ({ wert: w, label: STARTBILDSCHIRM_NAMEN[w] }))}
      wert={startbildschirmVon(bestand.einstellungen)}
      onWahl={(w) => void einstellungAendern('startbildschirm', w as Startbildschirm)}
    />
    <!-- Geräte-Einstellung, liegt im localStorage und nicht im Export
         (muster/haptik.svelte.ts). -->
    <Zeile
      titel="Vibration beim Tippen"
      an={haptik.an}
      onSchalter={(a) => {
        haptikSetzen(a);
        tippen();
      }}
    />
  </Blattliste>

  <Blattliste titel="KI">
    <Zeile titel="Dial-in mit KI" akzent onKlick={onOeffnenKi} />
  </Blattliste>

  <section>
    <h2 class="gruppenname">Daten</h2>
    <Backup {onOeffnenSicherungen} {onOeffnenCloud} />
    <!-- Fund 2026-09-08: ohne ausdrückliche Anforderung darf der Browser die
         Datenbank bei Speicherdruck räumen (daten/speicher.ts). -->
    <p class="erklaerung">
      {#if bestand.speicher === 'dauerhaft'}
        Deine Daten bleiben auf diesem Gerät erhalten.
      {:else if bestand.speicher === 'nicht-dauerhaft'}
        Bei wenig Speicherplatz könnte das Gerät deine Daten löschen — exportiere hin und wieder eine Sicherungsdatei.
      {:else}
        Unklar, ob deine Daten dauerhaft bleiben — exportiere hin und wieder eine Sicherungsdatei, um sicherzugehen.
      {/if}
    </p>
  </section>

  <Blattliste titel="Aromaschule">
    <Zeile titel="Wochenziel" wert={ziel ? `${ziel} Durchgänge` : 'kein Ziel'} onKlick={() => (zielOffen = true)} />
  </Blattliste>
</div>

<WochenzielBlatt bind:offen={zielOffen} />

<style>
  .gruppen {
    display: flex;
    flex-direction: column;
    gap: var(--r5);
  }
  /* Gleich wie der Kopf einer Blattliste mit titel (Blattliste.svelte). */
  .gruppenname {
    margin: 0 0 var(--r2) var(--r4);
  }
  .erklaerung {
    font-family: var(--schrift-sans);
    font-size: var(--fs-erklaerung);
    color: var(--gedaempft);
    margin: var(--r1) var(--r4) 0;
  }
</style>
