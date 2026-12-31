<script lang="ts">
  import Feld from '../../muster/Feld.svelte';
  // Setupblatt — Teil G der Korrekturrunde. ablaufId bleibt fest auf
  // ABLAUF_LEER: Ablauf ist reines, oberflaechenloses Rechenmodell (K48),
  // die echten Ruestzeiten-Buendel spezifiziert erst der Planer (Paket 06).
  //
  // parallelSchaeumen/sammelSchaeumen/Begruendungsschalter sind hier raus —
  // "Setup" meinte an diesen Konzeptstellen allgemeine Einstellungen, nicht
  // diese Geraete-Kombination. Stehen jetzt global in Einstellungen.svelte.
  //
  // UX-Korrekturrunde: Loeschen ist raus (jetzt in SetupAnsicht.svelte, ueber
  // Kontextmenue) — "speichern" ist damit die einzige Aktion auf diesem
  // Blatt (Regel 3). Mühle/Brühgerät laufen jetzt über AuswahlListe statt
  // Einzelauswahl — freie Geräte-Namen, keine feste kurze Optionsmenge
  // (Regel 5, AuswahlListe.svelte nennt "Setup-Auswahl mit freien Namen"
  // wörtlich als ihren Fall).
  //
  // Visueller Redesign-Reset, Paket 4: Formularzeilen/Textfeld ueber die
  // globalen Utilities aus tokens.css (.formularzeile, muster/Feld).

  import { untrack } from 'svelte';
  import { bestand, schreiben } from '../bestand.svelte';
  import { neueId } from '../../daten/id';
  import { ABLAUF_LEER } from '../../daten/stammdaten';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import AuswahlListe from '../../muster/AuswahlListe.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import type { Setup } from '../../daten/schema';
  import { aufStufe } from '../../domain/mahlskala';
  import { mahlLabel, mahlStellen } from '../../domain/rezept';

  let {
    setupId,
    onZurueck,
  }: {
    setupId?: string;
    onZurueck: () => void;
  } = $props();

  const bestehend = $derived(setupId ? bestand.setups.find((s) => s.id === setupId) : undefined);

  function leererEntwurf(): Setup {
    return {
      id: neueId(),
      name: '',
      muehleId: bestand.muehlenZurAuswahl()[0]?.id ?? '',
      bruehgeraetId: bestand.bruehgeraete[0]?.id ?? '',
      zubehoerIds: [],
      ablaufId: ABLAUF_LEER.id,
      reihenfolge: bestand.setups.length,
    };
  }

  // $state.snapshot() statt structuredClone(): bestehend ist ein Svelte-
  // reaktives Objekt — structuredClone scheitert am Array-Feld
  // (zubehoerIds) mit "could not be cloned" (gefunden beim
  // Kaffee-Bearbeiten-Formular, dasselbe Muster).
  let entwurf = $state<Setup>(untrack(() => (bestehend ? $state.snapshot(bestehend) : leererEntwurf())));
  let fehler = $state<string | undefined>(undefined);

  // E2: Startwerte fuer neue Rezepte dieser Zubereitung — leer heisst
  // „aus dem Geraet“ (domain/rezept.ts::startwerteAusZubereitung), nie 0.
  const muehle = $derived(bestand.muehlen.find((m) => m.id === entwurf.muehleId));
  type StartFeld = 'input' | 'mg' | 'output' | 'zeit';
  function startwert(feld: StartFeld): number | null {
    return entwurf.startwerte?.[feld] ?? null;
  }
  function startwertSetzen(feld: StartFeld, wert: number | null) {
    const neu = { ...(entwurf.startwerte ?? {}) };
    if (wert === null || wert <= 0) delete neu[feld];
    else neu[feld] = wert;
    entwurf.startwerte = Object.keys(neu).length > 0 ? neu : undefined;
  }

  async function speichern() {
    fehler = undefined;
    try {
      await schreiben('setup', $state.snapshot(entwurf));
      onZurueck();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<Kopfzeile titel={bestehend ? 'Zubereitung bearbeiten' : 'Neue Zubereitung'} {onZurueck} />

{#if bestand.muehlen.length === 0 || bestand.bruehgeraete.length === 0}
  <p class="hinweis">Erst eine Mühle und ein Brühgerät anlegen (Einstellungen → Geräte).</p>
{:else}
<Blattliste>
  <div class="formularzeile">
    <Feld label="Name" modus="formular" anordnung="links" platzhalter="z. B. Espresso, V60" bind:wert={entwurf.name} />
  </div>
  <div class="formularzeile spalte">
    <span class="formularzeile-label">Brühgerät</span>
    <AuswahlListe
      optionen={bestand.bruehgeraete.map((b) => ({ wert: b.id, label: b.name }))}
      wert={entwurf.bruehgeraetId}
      onWahl={(w) => (entwurf.bruehgeraetId = w)}
    />
  </div>
  <div class="formularzeile spalte">
    <span class="formularzeile-label">Mühle</span>
    <AuswahlListe
      optionen={bestand.muehlenZurAuswahl(entwurf.muehleId).map((m) => ({ wert: m.id, label: m.ausgemustert ? `${m.name} · nicht mehr vorhanden` : m.name }))}
      wert={entwurf.muehleId}
      onWahl={(w) => (entwurf.muehleId = w)}
    />
  </div>
</Blattliste>

<h2>Startwerte für neue Rezepte</h2>
<Blattliste>
  <div class="formularzeile">
    <Feld label="Input" typ="zahl" modus="formular" anordnung="links" einheit="g" stellen={1} platzhalter="aus dem Gerät" bind:wert={() => startwert('input'), (w) => startwertSetzen('input', w)} />
  </div>
  <div class="formularzeile">
    <Feld label={mahlLabel(muehle?.skala.typ)} typ="zahl" modus="formular" anordnung="links" stellen={mahlStellen(muehle?.skala)} platzhalter="zuletzt an der Mühle" bind:wert={() => startwert('mg'), (w) => startwertSetzen('mg', w === null ? w : aufStufe(w, muehle?.skala))} />
  </div>
  <div class="formularzeile">
    <Feld label="Output" typ="zahl" modus="formular" anordnung="links" einheit="g" stellen={1} platzhalter="aus dem Gerät" bind:wert={() => startwert('output'), (w) => startwertSetzen('output', w)} />
  </div>
  <div class="formularzeile">
    <Feld label="Zeit" typ="zahl" modus="formular" anordnung="links" einheit="s" stellen={0} platzhalter="aus dem Gerät" bind:wert={() => startwert('zeit'), (w) => startwertSetzen('zeit', w)} />
  </div>
</Blattliste>
<p class="hinweis">Leer lassen heißt: Werte, die zum Brühgerät passen; beim Mahlgrad der zuletzt an dieser Mühle eingestellte. Nie 0.</p>

  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={speichern} deaktiviert={entwurf.name.trim() === ''}>
      {bestehend ? 'Speichern' : 'Anlegen'}
    </Knopf>
  </div>
{/if}

{#if fehler}
  <p class="fehler">Nicht gespeichert: {fehler}</p>
{/if}

<style>
  /* Die Karte (Blattliste) zieht die Trennlinien zwischen ihren Kindern
     selbst — die eigene Unterlinie der globalen .formularzeile wuerde sich
     sonst verdoppeln. */
  :global(.formularzeile) {
    border-bottom: none;
  }
  .hinweis {
    color: var(--gedaempft);
    font-family: var(--schrift-sans);
    font-size: var(--fs-erklaerung);
    margin: var(--r1) 0 0;
  }
  .knopfreihe {
    margin-top: var(--r4);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-top: var(--r3);
  }
</style>
