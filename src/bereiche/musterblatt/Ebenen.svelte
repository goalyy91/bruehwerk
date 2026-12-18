<script lang="ts">
  // Musterblatt · Abschnitt „Ebenen“ — Strang B von E1 (docs/umbau/plan-e1.md):
  // Sheet, Auswahl (samt AuswahlListe), Einzelauswahl, Snackbar,
  // Sortierliste, Kontextmenü. Jeder Baustein in seinen Zuständen.
  // Theme kommt vom Rahmen (Musterblatt.svelte, Umschalter hell/dunkel);
  // Abschnittsklassen .muster, .thema, .hinweis, .zustand stehen dort global.
  import Sheet from '../../muster/Sheet.svelte';
  import Auswahl from '../../muster/Auswahl.svelte';
  import AuswahlListe from '../../muster/AuswahlListe.svelte';
  import Einzelauswahl from '../../muster/Einzelauswahl.svelte';
  import Snackbar from '../../muster/Snackbar.svelte';
  import Sortierliste from '../../muster/Sortierliste.svelte';
  import Kontextmenue from '../../muster/Kontextmenue.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import { melden } from '../../muster/snackbar.svelte';

  // ---- Sheet ----
  let sheetOffen = $state(false);

  // ---- Auswahl ----
  const ZUBEREITUNGEN = [
    { wert: 'espresso', label: 'Espresso' },
    { wert: 'filter', label: 'Filter (V60)' },
    { wert: 'aeropress', label: 'AeroPress' },
    { wert: 'moka', label: 'Moka' },
    { wert: 'coldbrew', label: 'Cold Brew' },
  ];
  const HERKUNFT = [
    { wert: 'gemessen', label: 'gemessen', symbol: 'punkt' as const },
    { wert: 'uebernommen', label: 'übernommen', symbol: 'ring' as const },
    { wert: 'geschaetzt', label: 'geschätzt', symbol: 'gestrichelt' as const },
  ];
  const AROMEN = [
    ['erdbeere', 'Erdbeere', 'fruchtig'],
    ['himbeere', 'Himbeere', 'fruchtig'],
    ['zitrone', 'Zitrone', 'fruchtig'],
    ['apfel', 'Apfel', 'fruchtig'],
    ['jasmin', 'Jasmin', 'blumig'],
    ['rose', 'Rose', 'blumig'],
    ['honig', 'Honig', 'suess'],
    ['karamell', 'Karamell', 'suess'],
    ['vanille', 'Vanille', 'suess'],
    ['haselnuss', 'Haselnuss', 'nussig-kakao'],
    ['mandel', 'Mandel', 'nussig-kakao'],
    ['dunkle-schokolade', 'Dunkle Schokolade', 'nussig-kakao'],
    ['zimt', 'Zimt', 'gewuerze'],
    ['nelke', 'Nelke', 'gewuerze'],
    ['erbse', 'Erbse', 'gruen-pflanzlich'],
    ['tabak', 'Tabak', 'roestig'],
  ].map(([wert, label, kat]) => ({ wert: wert!, label: label!, farbe: `var(--kat-${kat})` }));

  let zubereitung = $state('filter');
  let leer = $state('');
  let herkunft = $state('geschaetzt');
  let aroma = $state('');
  let mahlwerk = $state('flach');

  // ---- Einzelauswahl ----
  let einzel = $state('blend');
  let mehrfach = $state<string[]>(['fruchtig']);

  // ---- Sortierliste ----
  type Schritt = { id: string; name: string; menge: string };
  let schritte = $state<Schritt[]>([
    { id: 'bloom', name: 'Bloom', menge: '50 g · 0:45' },
    { id: 'a1', name: 'Aufguss 1', menge: '100 g' },
    { id: 'a2', name: 'Aufguss 2', menge: '100 g' },
    { id: 'ruehren', name: 'Rühren', menge: 'zweimal' },
    { id: 'drawdown', name: 'Drawdown', menge: 'bis 3:00' },
  ]);
  let bearbeitet = $state<Schritt | undefined>();
  let bearbeitenOffen = $state(false);
  let bearbeitenName = $state('');

  function schrittOeffnen(s: Schritt) {
    bearbeitet = s;
    bearbeitenName = s.name;
    bearbeitenOffen = true;
  }
  function schrittGeschlossen() {
    const s = bearbeitet;
    if (!s) return;
    const neu = bearbeitenName.trim();
    if (neu && neu !== s.name) {
      schritte = schritte.map((x) => (x.id === s.id ? { ...x, name: neu } : x));
      melden({ text: `„${neu}“ gespeichert` });
    }
    bearbeitet = undefined;
  }
</script>

<section class="muster">
  <h2>Sheet · Ebene von unten</h2>
  <div class="thema stapel">
    <p class="hinweis">
      Griff, Titel, Inhalt, „Fertig“. Schließt per Wischen nach unten, Tippen daneben, „Fertig“ oder Zurück — Wischen
      löscht nie (K44).
    </p>
    <Knopf stufe="sekundaer" onKlick={() => (sheetOffen = true)}>ein Sheet öffnen</Knopf>
  </div>
  <Sheet bind:offen={sheetOffen} titel="Mahlgrad anpassen">
    <div class="sheet-beispiel">
      <p>Hier steht, was bearbeitet wird — ein Stepper, eine Auswahl, ein kurzes Formular.</p>
      <p class="hinweis">Lange Inhalte scrollen im Sheet; Kopf und „Fertig“ bleiben stehen.</p>
      <p class="lang">
        Ein längerer Inhalt, damit man sieht, wie das Sheet scrollt: Mahlgrad, Drehzahl, Input und Output stehen hier
        untereinander, jeweils mit ihrem Stepper. Das Sheet wächst bis knapp unter den oberen Rand und scrollt dann in
        sich, ohne die Seite dahinter zu bewegen.
      </p>
    </div>
  </Sheet>
</section>

<section class="muster">
  <h2>Auswahl · Feld öffnet Sheet</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">normal</span>
      <Auswahl label="Zubereitung" optionen={ZUBEREITUNGEN} wert={zubereitung} onWahl={(w) => (zubereitung = w)} />
    </div>
    <div class="zustand">
      <span class="zustand-name">leer</span>
      <Auswahl label="Zubereitung" optionen={ZUBEREITUNGEN} wert={leer} onWahl={(w) => (leer = w)} platzhalter="Zubereitung wählen …" />
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Auswahl label="Zubereitung" optionen={ZUBEREITUNGEN} wert={zubereitung} onWahl={(w) => (zubereitung = w)} />
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert</span>
      <Auswahl label="Zubereitung" optionen={ZUBEREITUNGEN} wert="espresso" onWahl={() => {}} deaktiviert />
    </div>
    <div class="zustand">
      <span class="zustand-name">Fehler</span>
      <Auswahl
        label="Zubereitung"
        optionen={ZUBEREITUNGEN}
        wert={leer}
        onWahl={(w) => (leer = w)}
        platzhalter="Zubereitung wählen …"
        fehler="Ohne Zubereitung kein Rezept."
      />
    </div>
    <div class="zustand">
      <span class="zustand-name">mit Herkunftszeichen (AuswahlListe, alte Schnittstelle)</span>
      <AuswahlListe optionen={HERKUNFT} wert={herkunft} onWahl={(w) => (herkunft = w)} titel="Herkunft" />
    </div>
    <div class="zustand">
      <span class="zustand-name">suchbar, mit Kategorie-Punkt</span>
      <AuswahlListe optionen={AROMEN} wert={aroma} onWahl={(w) => (aroma = w)} platzhalter="dein Tipp …" suchbar />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Auswahl · als Zeile</h2>
  <Blattliste>
    <div class="zeilen-polster">
      <Auswahl
        form="zeile"
        label="Mahlwerk"
        optionen={[
          { wert: 'flach', label: 'Flachmahlwerk' },
          { wert: 'konisch', label: 'Kegelmahlwerk' },
        ]}
        wert={mahlwerk}
        onWahl={(w) => (mahlwerk = w)}
      />
    </div>
  </Blattliste>
</section>

<section class="muster">
  <h2>Einzelauswahl · ein Tipp wählt</h2>
  <div class="thema stapel">
    <p class="hinweis">Bleibt in E1 als Chipreihe: im Schnellweg wäre ein Sheet ein Tipp mehr.</p>
    <div class="zustand">
      <span class="zustand-name">normal · gewählt</span>
      <Einzelauswahl
        optionen={[
          { wert: 'single', label: 'Single Origin' },
          { wert: 'blend', label: 'Blend' },
          { wert: 'entkoffeiniert', label: 'entkoffeiniert' },
        ]}
        wert={einzel}
        onWahl={(w) => (einzel = w)}
      />
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Einzelauswahl
        optionen={[
          { wert: 'single', label: 'Single Origin' },
          { wert: 'x', label: 'Blend' },
        ]}
        wert="x"
        onWahl={() => {}}
      />
    </div>
    <div class="zustand">
      <span class="zustand-name">Mehrfachauswahl · feste Position</span>
      <Einzelauswahl
        optionen={[
          { wert: 'fruchtig', label: 'fruchtig' },
          { wert: 'blumig', label: 'blumig' },
          { wert: 'suess', label: 'süß' },
          { wert: 'nussig', label: 'nussig' },
        ]}
        gewaehlt={mehrfach}
        onWahl={(w) => (mehrfach = mehrfach.includes(w) ? mehrfach.filter((x) => x !== w) : [...mehrfach, w])}
      />
    </div>
    <div class="zustand">
      <span class="zustand-name">mit Herkunftszeichen</span>
      <Einzelauswahl optionen={HERKUNFT} wert={herkunft} onWahl={(w) => (herkunft = w)} />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Snackbar · Rückmeldung mit Rückgängig</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">nur Meldung</span>
      <Snackbar vorschau={{ text: 'Shot gespeichert' }} />
    </div>
    <div class="zustand">
      <span class="zustand-name">mit Rückgängig</span>
      <Snackbar vorschau={{ text: 'Profil gelöscht', aktionText: 'Rückgängig' }} />
    </div>
    <div class="knopfreihe">
      <Knopf stufe="sekundaer" onKlick={() => melden({ text: 'Shot gespeichert' })}>speichern melden</Knopf>
      <Knopf
        stufe="sekundaer"
        onKlick={() => melden({ text: 'Profil gelöscht', rueckgaengig: () => melden({ text: 'Profil wiederhergestellt' }) })}
      >
        löschen melden
      </Knopf>
    </div>
    <p class="hinweis">Live: erscheint unten über der Tab-Leiste, 4 s, hält an, solange Finger oder Fokus darauf liegen.</p>
  </div>
  <Snackbar />
</section>

<section class="muster">
  <h2>Sortierliste · Gussplan-Schritte</h2>
  <div class="thema stapel">
    <p class="hinweis">Am Griff ziehen; Zeile antippen bearbeitet im Sheet. Per Tastatur: Griff, dann Pfeil hoch/runter.</p>
    <Sortierliste
      eintraege={schritte}
      schluessel={(s) => s.id}
      name={(s) => s.name}
      label="Gussplan-Schritte"
      onUmsortieren={(neu) => (schritte = neu)}
      onOeffnen={schrittOeffnen}
    >
      {#snippet zeile(s)}
        <span class="schritt">
          <span class="schritt-name">{s.name}</span>
          <span class="schritt-menge">{s.menge}</span>
        </span>
      {/snippet}
    </Sortierliste>
  </div>
  <Sheet bind:offen={bearbeitenOffen} titel="Schritt bearbeiten" onGeschlossen={schrittGeschlossen}>
    <label class="feld-beispiel">
      <span>Name</span>
      <input class="eingabefeld-text" type="text" bind:value={bearbeitenName} />
    </label>
  </Sheet>
</section>

<section class="muster">
  <h2>Kontextmenü · seltene Aktionen</h2>
  <div class="thema stapel">
    <p class="hinweis">„⋯“ öffnet ein Sheet. Kritische Einträge fragen im Sheet nach: zweimal tippen.</p>
    <Kopfzeile titel="Timemore Sculptor" onZurueck={() => {}}>
      {#snippet aktion()}
        <Kontextmenue
          eintraege={[
            { text: 'neu als Kopie', onWahl: () => melden({ text: 'Kopie angelegt' }) },
            { text: 'löschen', kritisch: true, onWahl: () => melden({ text: 'Mühle gelöscht', rueckgaengig: () => {} }) },
          ]}
        />
      {/snippet}
    </Kopfzeile>
  </div>
</section>

<style>
  .sheet-beispiel {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
  .sheet-beispiel p {
    margin: 0;
  }
  .lang {
    min-height: 60vh;
  }
  .zeilen-polster {
    padding: 0 var(--r4);
  }
  .knopfreihe {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r2);
  }
  .schritt {
    display: flex;
    flex-direction: column;
  }
  .schritt-name {
    color: var(--tinte);
  }
  .schritt-menge {
    color: var(--gedaempft);
    font-size: var(--fs-neben);
    font-variant-numeric: var(--zahl-features);
  }
  .feld-beispiel {
    display: flex;
    flex-direction: column;
    gap: var(--r1);
    padding-bottom: var(--r4);
    font-size: var(--fs-neben);
    color: var(--satz);
  }
</style>
