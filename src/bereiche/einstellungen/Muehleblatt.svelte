<script lang="ts">
  import Feld from '../../muster/Feld.svelte';
  // Muehleblatt — Teil G der Korrekturrunde: Geraete selbst pflegen, ohne
  // Code-Aenderung. Anders als Kaffeeblatt/Profilblatt speichert dieses
  // Formular NICHT pro Feld automatisch: rpmBereich und rpmEinstellbar
  // haengen ueber ein Zod-Refine zusammen (geraete.ts), ein Autosave je
  // Tastenanschlag wuerde bei jedem Zwischenzustand SchreibFehler werfen.
  // Ein Knopf "speichern"/"anlegen" schreibt den ganzen, konsistenten
  // Entwurf auf einmal.
  //
  // UX-Korrekturrunde: Loeschen ist raus (jetzt in MuehleAnsicht.svelte,
  // ueber Kontextmenue) — "speichern" ist damit die einzige Aktion auf
  // diesem Blatt (Regel 3).
  //
  // Visueller Redesign-Reset, Paket 4: Formularzeilen/Textfeld jetzt ueber
  // die globalen Utilities aus tokens.css (.formularzeile, .eingabefeld-
  // text) statt lokal nachgebauter --feld/--feld-rahmen-Boxen — dieselbe
  // Form wie Bruehgeraetblatt.svelte/Setupblatt.svelte (ux-regeln.md
  // Regel 6/12).

  import { untrack } from 'svelte';
  import { bestand, schreiben } from '../bestand.svelte';
  import { neueId } from '../../daten/id';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Segment from '../../muster/Segment.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { stufenBeispiel } from '../../domain/mahlskala';
  import { grundskala, skalaBereinigt } from '../../domain/rezept';
  import type { Muehle } from '../../daten/schema';

  let {
    muehleId,
    onZurueck,
  }: {
    muehleId?: string;
    onZurueck: () => void;
  } = $props();

  const bestehend = $derived(muehleId ? bestand.muehlen.find((m) => m.id === muehleId) : undefined);

  function leererEntwurf(): Muehle {
    return { id: neueId(), name: '', skala: grundskala('numerisch'), rpmEinstellbar: false };
  }

  // bestehend liefert nur die Startbelegung (Bearbeiten-Fall); danach lebt
  // der Entwurf lokal. untrack() macht das Nur-einmal-lesen explizit.
  // $state.snapshot() statt structuredClone(): bestehend ist ein Svelte-
  // reaktives Objekt (bestand.muehlen ist $state) — structuredClone
  // scheitert daran, sobald ein Array-Feld drin ist, mit "could not be
  // cloned" (gefunden beim Kaffee-Bearbeiten-Formular, dasselbe Muster).
  let entwurf = $state<Muehle>(untrack(() => (bestehend ? $state.snapshot(bestehend) : leererEntwurf())));
  let fehler = $state<string | undefined>(undefined);

  /** Andere Skalenart, andere Grenzen: 0–10 in Zehnteln passt zu keiner Klickmühle. */
  function skalaTypWechseln(typ: 'numerisch' | 'klicks') {
    if (typ === entwurf.skala.typ) return;
    entwurf.skala = bestehend?.skala.typ === typ ? $state.snapshot(bestehend.skala) : grundskala(typ);
  }

  async function speichern() {
    fehler = undefined;
    const zumSchreiben: Muehle = {
      ...entwurf,
      skala: skalaBereinigt(entwurf.skala),
      rpmBereich: entwurf.rpmEinstellbar ? entwurf.rpmBereich : undefined,
    };
    try {
      await schreiben('muehle', zumSchreiben);
      onZurueck();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

</script>

<Kopfzeile titel={bestehend ? 'Mühle bearbeiten' : 'Neue Mühle'} {onZurueck} />

<Blattliste>
<div class="formularzeile">
  <Feld label="Name" modus="formular" anordnung="links" bind:wert={entwurf.name} />
</div>
<div class="formularzeile spalte">
  <span class="formularzeile-label">Skala</span>
  <Segment
    optionen={[{ wert: 'numerisch', label: 'numerisch' }, { wert: 'klicks', label: 'Klicks' }]}
    wert={entwurf.skala.typ}
    onWahl={(w) => skalaTypWechseln(w as 'numerisch' | 'klicks')}
  />
</div>
<!-- Rueckmeldung 2026-09-07 ("Kaesten in Kaesten"): Werteliste bringt ihre
     eigene Karte mit und steckte deshalb als Karte *in* der Karte — genau der
     weisse Kasten um Min/Max/Schritt aus Julians Screenshot. Dieselben Werte
     jetzt als normale Formularzeilen in derselben einen Karte. -->
<div class="formularzeile">
  <Feld
    label="Min"
    typ="zahl"
    modus="formular"
    anordnung="links"
    bind:wert={() => entwurf.skala.min, (w) => (entwurf.skala = { ...entwurf.skala, min: (w ?? 0) })}
  />
</div>
<div class="formularzeile">
  <Feld
    label="Max"
    typ="zahl"
    modus="formular"
    anordnung="links"
    bind:wert={() => entwurf.skala.max, (w) => (entwurf.skala = { ...entwurf.skala, max: (w ?? 0) })}
  />
</div>
{#if entwurf.skala.typ === 'numerisch'}
<div class="formularzeile">
  <Feld
    label="Schritt"
    typ="zahl"
    modus="formular"
    anordnung="links"
    bind:wert={() => entwurf.skala.schritt, (w) => (entwurf.skala = { ...entwurf.skala, schritt: (w ?? 0) })}
  />
</div>
{:else}
<div class="formularzeile">
  <Feld
    label="Stufen je Zahl"
    typ="zahl"
    modus="formular"
    anordnung="links"
    stellen={0}
    hinweis={(entwurf.skala.stufen ?? 1) > 1 ? stufenBeispiel(entwurf.skala.stufen ?? 1) : 'Nur ganze Klicks: 15 · 16'}
    bind:wert={() => entwurf.skala.stufen ?? 1, (w) => (entwurf.skala = { ...entwurf.skala, stufen: Math.min(10, Math.max(1, Math.round(w ?? 1))) })}
  />
</div>
{/if}
<!-- E4 (Lastenheft 8): Regelwerk und KI lesen die Richtung von hier.
     Fehlt sie, gilt „höher = gröber“ (Sculptor, C5 Pro, K6). -->
<div class="formularzeile spalte">
  <span class="formularzeile-label">Richtung</span>
  <Segment
    optionen={[
      { wert: 'hoeher-groeber', label: 'höher = gröber' },
      { wert: 'hoeher-feiner', label: 'höher = feiner' },
    ]}
    wert={entwurf.richtung ?? 'hoeher-groeber'}
    onWahl={(w) => (entwurf.richtung = w === 'hoeher-feiner' ? 'hoeher-feiner' : undefined)}
  />
</div>
<!-- Julian, 18.12.2026: eine Muehle, die nicht mehr da ist, bleibt fuer alte
     Shots und Rezepte, erscheint aber nicht mehr in Auswahlen. -->
<div class="formularzeile">
  <Schalter
    label="nicht mehr vorhanden"
    an={entwurf.ausgemustert === true}
    onWahl={(a) => (entwurf.ausgemustert = a || undefined)}
  />
</div>
<div class="formularzeile">
  <Schalter label="Drehzahl einstellbar" an={entwurf.rpmEinstellbar} onWahl={(a) => (entwurf.rpmEinstellbar = a)} />
</div>
{#if entwurf.rpmEinstellbar}
  <div class="formularzeile">
    <Feld
      label="Drehzahl Min"
      typ="zahl"
      modus="formular"
      anordnung="links"
      bind:wert={() => entwurf.rpmBereich?.min ?? 0, (w) => (entwurf.rpmBereich = { min: (w ?? 0), max: entwurf.rpmBereich?.max ?? 0, schritt: entwurf.rpmBereich?.schritt ?? 1 })}
    />
  </div>
  <div class="formularzeile">
    <Feld
      label="Drehzahl Max"
      typ="zahl"
      modus="formular"
      anordnung="links"
      bind:wert={() => entwurf.rpmBereich?.max ?? 0, (w) => (entwurf.rpmBereich = { min: entwurf.rpmBereich?.min ?? 0, max: (w ?? 0), schritt: entwurf.rpmBereich?.schritt ?? 1 })}
    />
  </div>
  <div class="formularzeile">
    <Feld
      label="Drehzahl Schritt"
      typ="zahl"
      modus="formular"
      anordnung="links"
      bind:wert={() => entwurf.rpmBereich?.schritt ?? 1, (w) => (entwurf.rpmBereich = { min: entwurf.rpmBereich?.min ?? 0, max: entwurf.rpmBereich?.max ?? 0, schritt: (w ?? 0) })}
    />
  </div>
{/if}
</Blattliste>

<div class="knopfreihe">
  <Knopf stufe="primaer" onKlick={speichern} deaktiviert={entwurf.name.trim() === ''}>
    {bestehend ? 'Speichern' : 'Anlegen'}
  </Knopf>
</div>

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
  .knopfreihe {
    margin-top: var(--r4);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-top: var(--r3);
  }
</style>
