<script lang="ts">
  // Einstellungen — seit dem Navigations-Umbau (UX-1) nur noch der
  // Startbildschirm des Bereichs. Geraete-Teilbaum und Musterblatt sind
  // eigene Routen, die Rahmen.svelte direkt rendert — hier bleiben nur
  // globale App-Einstellungen und Backup.
  //
  // Visueller Redesign-Reset, Paket 4 (Handoff Abschnitt 6 "Einstellungen"):
  // Kopfzeile im gross-Modus (Root-Tab, kein Rueckweg). "Geraete verwalten"
  // als Blattzeile im Akzent statt reinem Textlink. Gruppe "Verhalten" als
  // Blatt mit Haarlinien statt eckig umrandeter Karte.
  //
  // Rueckmeldung 2026-09-08: die Gruppen "Verhalten" und "Bestand" liegen
  // jetzt hinter einer Navigationszeile (Verhalten.svelte). Hier bleiben die
  // Wege hinein, die Darstellung und die Daten.

  import { bestand, schreiben } from '../bestand.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Segment from '../../muster/Segment.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Blattzeile from '../../muster/Blattzeile.svelte';
  import Backup from './Backup.svelte';
  import type { AppEinstellungen } from '../../daten/schema';
  import { EINSTELLUNGEN_ID } from '../../daten/schema';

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

  async function einstellungAendern<K extends keyof AppEinstellungen>(feld: K, wert: AppEinstellungen[K]) {
    const basis = bestand.einstellungen ?? {
      id: EINSTELLUNGEN_ID,
      begruendungKoffein: true,
      begruendungBohne: true,
      sammelSchaeumen: 'einzeln' as const,
      bestandKnappBezuege: 2,
      bestandFrischWochen: 8,
      bestandEingefrorenMonate: 8,
      thema: 'system' as const,
    };
    await schreiben('einstellungen', { ...basis, [feld]: wert });
  }

</script>

<Kopfzeile titel="Einstellungen" gross />

<!-- Etappe 8, Block E (Rückmeldung 2026-09-06): sieben Überschriften für im
     Kern sechs Navigationszeilen liest sich wie ein Stapel Zettel — Gruppen
     statt Einzelzettel.

     Rückmeldung 2026-09-08: „Verhalten" und „Bestand" standen als aufgeklappte
     Gruppen mitten auf dem Startbildschirm — sechs Schalter und Zahlenfelder,
     die man im Alltag nie anfasst, vor allem anderen. Sie liegen jetzt hinter
     einer Zeile (Verhalten.svelte), wie „Geräte verwalten". Übrig bleiben hier
     die Wege hinein, die Darstellung und die Daten. -->
<h2>Verwalten</h2>
<Blattliste>
  <Blattzeile label="Zubereitungen" akzent onKlick={onOeffnenZubereitungen} />
  <Blattzeile label="Getränke verwalten" akzent onKlick={onOeffnenGetraenke} />
  <Blattzeile label="Geräte verwalten" akzent onKlick={onOeffnenGeraete} />
  <Blattzeile label="Personen verwalten" akzent onKlick={onOeffnenPersonen} />
  <Blattzeile label="Verhalten und Bestand" akzent onKlick={onOeffnenVerhalten} />
  <Blattzeile label="Offene Beobachtungen" akzent onKlick={onOeffnenBeobachtungen} />
  <!-- E4: Einstellungen → KI (Lastenheft E4, Abschnitt 7). -->
  <Blattzeile label="KI" akzent onKlick={onOeffnenKi} />
</Blattliste>

<h2>Darstellung</h2>
{#if bestand.einstellungen}
  <!-- Rückmeldung 2026-09-08: das Feldlabel "Erscheinungsbild" wiederholte
       nur die Gruppenüberschrift direkt darüber — weg damit, und mit ihm
       der .formularzeile-Rahmen (Label+Feld-Zeile mit Trennlinie), der ohne
       ein zweites Feld nur noch eine Linie ins Leere gezogen hätte. Das
       Segment steht jetzt direkt im Blatt-Polster. -->
  <Blattliste>
    <div class="darstellung-feld">
      <Segment
        optionen={[
          { wert: 'system', label: 'System' },
          { wert: 'hell', label: 'Hell' },
          { wert: 'dunkel', label: 'Dunkel' },
        ]}
        wert={bestand.einstellungen.thema}
        onWahl={(w) => einstellungAendern('thema', w as 'system' | 'hell' | 'dunkel')}
      />
    </div>
  </Blattliste>
  <p class="erklaerung ausserhalb">„System" folgt der Einstellung des Telefons und wechselt mit ihr.</p>
{/if}

<h2>Daten</h2>
<!-- Audit F-26 + F-27: der Block „Migration aus Notion“ ist entfernt — die
     Migration ist erledigt, der Block zeigte Entwicklertext und zog den
     Notion-Seed (Seiten-URLs, Collection-ID) ins öffentliche Bundle. -->
<Backup {onOeffnenSicherungen} {onOeffnenCloud} />
<!-- Fund 2026-09-08: ohne ausdrückliche Anforderung darf der Browser die
     Datenbank bei Speicherdruck räumen. Angefragt wird beim Start
     (daten/speicher.ts); zugesagt wird sie nicht immer. Der Satz steht
     hier, weil „nicht dauerhaft" eine Nachricht ist, die man gesehen
     haben muss — solange es kein Cloud-Backup gibt, hängt dann alles am
     Datei-Export darüber. Rückmeldung 2026-09-17: Formulierung direkter,
     weniger nach Browser-API-Status, Inhalt unverändert. -->
<p class="erklaerung ausserhalb">
  {#if bestand.speicher === 'dauerhaft'}
    Deine Daten bleiben auf diesem Gerät erhalten.
  {:else if bestand.speicher === 'nicht-dauerhaft'}
    Bei wenig Speicherplatz könnte das Gerät deine Daten löschen —
    exportiere hin und wieder eine Sicherungsdatei.
  {:else}
    Unklar, ob deine Daten dauerhaft bleiben — exportiere hin und wieder
    eine Sicherungsdatei, um sicherzugehen.
  {/if}
</p>

<style>
  /* Blattliste polstert nur horizontal (padding: 0 var(--r4)) — das direkte
     Kind bringt seine eigene vertikale Luft mit, wie es .formularzeile
     vorher tat. */
  .darstellung-feld {
    padding: var(--r3) 0;
  }
  .erklaerung {
    font-family: var(--schrift-sans);
    font-size: var(--fs-erklaerung);
    color: var(--gedaempft);
    margin: var(--r1) 0 0;
  }
  /* Erklaersatz unter einem ganzen Panel statt unter einer einzelnen Zeile. */
  .erklaerung.ausserhalb {
    margin: var(--r1) 0 var(--r5);
  }
</style>
