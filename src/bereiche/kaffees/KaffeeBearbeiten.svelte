<script lang="ts">
  import { modusFuer, startwerteHolen } from '../ki.svelte';
  import Feld from '../../muster/Feld.svelte';
  // Kaffee anlegen UND bearbeiten — ein Formular (Lastenheft E2, Abschnitt
  // „Kaffee anlegen“, Audit F-11). Vorher gab es ein Minimalformular zum
  // Anlegen und ein zweites zum Bearbeiten; nach dem Anlegen war der Kaffee
  // ohne Packung und ohne Rezept nicht loggbar. Jetzt: ein Entwurf, ein
  // Knopf (Feld im Formularmodus), beim Anlegen zusaetzlich die erste
  // Packung — danach ist der Kaffee sofort loggbar, weil das Speichern die
  // Rezepte der angehakten Zubereitungen gleich mit anlegt (rezepteAbgleichen).
  //
  // Entwurfs-Muster wie Muehleblatt.svelte: lokaler Entwurf per
  // untrack()+$state.snapshot, ein Knopf „speichern“, ein echtes „abbrechen“.

  import { untrack } from 'svelte';
  import { bestand, schreiben, chargeStatusAktualisieren } from '../bestand.svelte';
  import { geeignetFuerAus, rezepteAbgleichen } from '../rezepte';
  import { komponentenSumme } from '../../domain/rezept';
  import { neueId } from '../../daten/id';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Bohnen from '../../muster/Bohnen.svelte';
  import Sterne from '../../muster/Sterne.svelte';
  import Segment from '../../muster/Segment.svelte';
  import AuswahlListe from '../../muster/AuswahlListe.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import type { Kaffee, Aufbereitung, Charge, Komponente } from '../../daten/schema';

  let {
    kaffeeId,
    onZurueck,
    onAngelegt,
  }: { kaffeeId?: string; onZurueck: () => void; onAngelegt?: (kaffeeId: string) => void } = $props();

  const neu = untrack(() => kaffeeId === undefined);
  const bestehend = $derived(kaffeeId ? bestand.kaffees.find((k) => k.id === kaffeeId) : undefined);

  function leererKaffee(): Kaffee {
    return {
      id: neueId(),
      name: '',
      roester: '',
      aktiv: true,
      art: 'single',
      herkunft: [],
      entkoffeiniert: false,
      geeignetFuer: [],
      zubereitungIds: [],
      komponenten: [],
      chargeIds: [],
      erkenntnisse: [],
    };
  }

  // $state.snapshot() statt structuredClone(): bestehend ist ein Svelte-
  // reaktives Objekt — structuredClone scheitert an seinen Array-Feldern.
  let entwurf = $state<Kaffee | undefined>(
    untrack(() => (neu ? leererKaffee() : bestehend ? $state.snapshot(bestehend) : undefined)),
  );
  let fehler = $state<string | undefined>(undefined);
  let speichert = $state(false);

  // Erste Packung — nur beim Anlegen. Roestdatum vorbelegt mit heute wie
  // beim „+ Packung“ am Kaffeeblatt; Menge 250 g (uebliche Beutelgroesse).
  let roestdatum = $state(new Date().toISOString().slice(0, 10));
  let menge = $state<number | null>(250);
  let eingefroren = $state(false);

  const zubereitungen = $derived(bestand.zubereitungen());

  function zubereitungUmschalten(id: string, an: boolean) {
    if (!entwurf) return;
    const ids = an ? [...entwurf.zubereitungIds, id] : entwurf.zubereitungIds.filter((z) => z !== id);
    // In der Reihenfolge der Zubereitungen halten, nicht in Tipp-Reihenfolge.
    entwurf.zubereitungIds = zubereitungen.map((z) => z.id).filter((z) => ids.includes(z));
  }

  function herkunftAendern(text: string) {
    if (!entwurf) return;
    entwurf.herkunft = text
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

  function botanikAendern(feld: 'arabicaProzent' | 'robustaProzent', wert: number) {
    if (!entwurf) return;
    const basis = entwurf.botanik ?? { arabicaProzent: 100, robustaProzent: 0 };
    entwurf.botanik = { ...basis, [feld]: wert };
  }

  // Blend: Komponenten statt einer Herkunftszeile. Ein Blend ohne
  // Komponenten bekommt beim Umschalten eine leere erste Zeile.
  function artWaehlen(art: Kaffee['art']) {
    if (!entwurf) return;
    entwurf.art = art;
    if (art === 'blend' && entwurf.komponenten.length === 0) {
      entwurf.komponenten = entwurf.herkunft.length > 0 ? [{ herkunft: entwurf.herkunft.join(', ') }] : [{ herkunft: '' }];
    }
  }
  function komponenteHinzufuegen() {
    entwurf?.komponenten.push({ herkunft: '' });
  }
  function komponenteEntfernen(i: number) {
    entwurf?.komponenten.splice(i, 1);
  }
  const summe = $derived(entwurf ? komponentenSumme(entwurf.komponenten.map((k) => k.anteil)) : undefined);

  const vollstaendig = $derived(
    entwurf !== undefined && entwurf.name.trim() !== '' && entwurf.roester.trim() !== '' && (!neu || roestdatum !== ''),
  );

  async function speichern() {
    if (!entwurf || !vollstaendig || speichert) return;
    fehler = undefined;
    speichert = true;
    const komponenten: Komponente[] =
      entwurf.art === 'blend' ? entwurf.komponenten.filter((k) => k.herkunft.trim() !== '').map((k) => ({ ...k, herkunft: k.herkunft.trim() })) : entwurf.komponenten;
    const kaffee: Kaffee = {
      ...$state.snapshot(entwurf),
      name: entwurf.name.trim(),
      roester: entwurf.roester.trim(),
      komponenten,
      // Blend: die Herkunftszeile folgt den Komponenten, damit Liste und
      // Suche weiter etwas zu zeigen haben.
      herkunft: entwurf.art === 'blend' ? komponenten.map((k) => k.herkunft) : entwurf.herkunft,
      geeignetFuer: geeignetFuerAus(entwurf.zubereitungIds),
    };
    try {
      if (neu) {
        const packung: Charge = {
          id: neueId(),
          kaffeeId: kaffee.id,
          roestdatum: new Date(`${roestdatum}T00:00:00`).getTime(),
          leer: false,
          einwaage: menge !== null && menge > 0 ? menge : undefined,
          eingefroren,
        };
        kaffee.chargeIds = [packung.id];
        await schreiben('charge', packung);
        await schreiben('kaffee', kaffee);
        await rezepteAbgleichen(kaffee);
        await chargeStatusAktualisieren(kaffee.id);
        // E4, Lastenheft 4.2: Startwerte je Rezept von der KI — im
        // Hintergrund, ohne zu warten. Ohne KI passiert nichts;
        // „auf Knopfdruck“ wartet der Knopf im Rezept (KiHinweise.svelte).
        if (modusFuer('startwerte') === 'automatisch') void startwerteHolen(kaffee.id).catch(() => undefined);
        onAngelegt?.(kaffee.id);
      } else {
        await schreiben('kaffee', kaffee);
        await rezepteAbgleichen(kaffee);
        onZurueck();
      }
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    } finally {
      speichert = false;
    }
  }

  const AUFBEREITUNG_OPTIONEN: { wert: Aufbereitung; label: string }[] = [
    { wert: 'washed', label: 'Washed' },
    { wert: 'honey', label: 'Honey' },
    { wert: 'natural', label: 'Natural' },
    { wert: 'anaerob', label: 'Anaerob' },
    { wert: 'wet-hulled', label: 'Wet-hulled' },
    { wert: 'sonstige', label: 'Sonstige' },
  ];

  const titel = neu ? 'Neuer Kaffee' : 'Kaffee bearbeiten';
</script>

<Kopfzeile {titel} {onZurueck} />

{#if !entwurf}
  <p class="hinweis">Kaffee nicht gefunden.</p>
{:else}
  <section class="gruppe">
    <Blattliste>
      <div class="formularzeile">
        <Feld label="Name" modus="formular" anordnung="links" bind:wert={entwurf.name} />
      </div>
      <div class="formularzeile">
        <Feld label="Röster" modus="formular" anordnung="links" bind:wert={entwurf.roester} />
      </div>
      <div class="formularzeile spalte">
        <span class="formularzeile-label">Art</span>
        <Segment
          optionen={[
            { wert: 'single', label: 'Single Origin' },
            { wert: 'blend', label: 'Blend' },
          ]}
          wert={entwurf.art}
          onWahl={(w) => artWaehlen(w as Kaffee['art'])}
        />
      </div>
      <div class="formularzeile">
        <Schalter label="entkoffeiniert" an={entwurf.entkoffeiniert} onWahl={(a) => (entwurf!.entkoffeiniert = a)} />
      </div>
    </Blattliste>
  </section>

  <section class="gruppe">
    <h2>Geeignet für</h2>
    <Blattliste>
      {#each zubereitungen as z (z.id)}
        <div class="formularzeile">
          <Schalter label={z.name} an={entwurf.zubereitungIds.includes(z.id)} onWahl={(a) => zubereitungUmschalten(z.id, a)} />
        </div>
      {/each}
    </Blattliste>
    {#if zubereitungen.length === 0}
      <p class="hinweis">Noch keine Zubereitung angelegt — unter Einstellungen → Zubereitungen.</p>
    {:else}
      <p class="hinweis">Für jede angehakte Zubereitung legt Brühwerk ein Rezept an, mit Startwerten aus dem ähnlichsten Kaffee.</p>
    {/if}
  </section>

  <section class="gruppe">
    <h2>Röstung &amp; Herkunft</h2>
    <Blattliste>
      <div class="blick-zeile">
        <div class="blick-eintrag">
          <span class="blick-label">Röstgrad</span>
          <Bohnen stufe={entwurf.roestgrad} onWahl={(s) => (entwurf!.roestgrad = s)} />
        </div>
        {#if !neu}
          <div class="blick-trenner" aria-hidden="true"></div>
          <div class="blick-eintrag">
            <span class="blick-label">Bewertung</span>
            <Sterne wert={entwurf.bewertung} onWahl={(w) => (entwurf!.bewertung = w)} />
          </div>
        {/if}
      </div>
      {#if entwurf.art === 'single'}
        <div class="formularzeile">
          <Feld
            label="Herkunft"
            modus="formular"
            anordnung="links"
            platzhalter="Land, Region"
            bind:wert={() => entwurf!.herkunft.join(', '), (w) => herkunftAendern(w)}
          />
        </div>
        <div class="formularzeile">
          <Feld
            label="Varietät"
            modus="formular"
            anordnung="links"
            bind:wert={() => entwurf!.varietaet ?? '', (w) => (entwurf!.varietaet = w || undefined)}
          />
        </div>
        <div class="formularzeile spalte">
          <span class="formularzeile-label">Aufbereitung</span>
          <AuswahlListe
            optionen={AUFBEREITUNG_OPTIONEN}
            wert={entwurf.aufbereitung ?? ''}
            onWahl={(w) => (entwurf!.aufbereitung = w as Aufbereitung)}
          />
        </div>
      {/if}
    </Blattliste>
  </section>

  {#if entwurf.art === 'blend'}
    <section class="gruppe">
      <h2>Komponenten</h2>
      {#each entwurf.komponenten as k, i (i)}
        <Blattliste>
          <div class="formularzeile">
            <Feld label="Herkunft" modus="formular" anordnung="links" platzhalter="Land, Region" bind:wert={k.herkunft} />
          </div>
          <div class="formularzeile">
            <Feld
              label="Varietät"
              modus="formular"
              anordnung="links"
              hinweis="optional"
              bind:wert={() => k.varietaet ?? '', (w) => (k.varietaet = w || undefined)}
            />
          </div>
          <div class="formularzeile">
            <Feld
              label="Aufbereitung"
              modus="formular"
              anordnung="links"
              hinweis="optional"
              bind:wert={() => k.aufbereitung ?? '', (w) => (k.aufbereitung = w || undefined)}
            />
          </div>
          <div class="formularzeile">
            <Feld
              label="Anteil"
              typ="zahl"
              modus="formular"
              anordnung="links"
              stellen={0}
              einheit="%"
              bind:wert={() => k.anteil ?? null, (w) => (k.anteil = w ?? undefined)}
            />
          </div>
          {#if entwurf.komponenten.length > 1}
            <div class="formularzeile">
              <Knopf stufe="still" onKlick={() => komponenteEntfernen(i)}>Komponente entfernen</Knopf>
            </div>
          {/if}
        </Blattliste>
      {/each}
      <div class="komponenten-fuss">
        <Knopf stufe="sekundaer" onKlick={komponenteHinzufuegen}>Komponente hinzufügen</Knopf>
        {#if summe}
          <span class="summe" class:aus={!summe.stimmt}>{summe.satz}</span>
        {/if}
      </div>
    </section>
  {/if}

  {#if neu}
    <section class="gruppe">
      <h2>Erste Packung</h2>
      <Blattliste>
        <div class="formularzeile">
          <Feld label="Röstdatum" typ="datum" modus="formular" anordnung="links" bind:wert={roestdatum} />
        </div>
        <div class="formularzeile">
          <Feld label="Menge" typ="zahl" modus="formular" anordnung="links" stellen={0} einheit="g" hinweis="optional" bind:wert={menge} />
        </div>
        <div class="formularzeile">
          <Schalter label="eingefroren" an={eingefroren} onWahl={(a) => (eingefroren = a)} />
        </div>
      </Blattliste>
    </section>
  {:else}
    <section class="gruppe">
      <h2>Botanik</h2>
      <Blattliste>
        <div class="formularzeile">
          <Feld
            label="Anbauhöhe"
            typ="zahl"
            modus="formular"
            anordnung="links"
            stellen={0}
            einheit="m"
            bind:wert={() => entwurf!.anbauhoehe ?? null, (w) => (entwurf!.anbauhoehe = (w ?? 0) || undefined)}
          />
        </div>
        <div class="formularzeile">
          <Feld
            label="Arabica"
            typ="zahl"
            modus="formular"
            anordnung="links"
            stellen={0}
            einheit="%"
            bind:wert={() => entwurf!.botanik?.arabicaProzent ?? null, (w) => botanikAendern('arabicaProzent', w ?? 0)}
          />
        </div>
        <div class="formularzeile">
          <Feld
            label="Robusta"
            typ="zahl"
            modus="formular"
            anordnung="links"
            stellen={0}
            einheit="%"
            bind:wert={() => entwurf!.botanik?.robustaProzent ?? null, (w) => botanikAendern('robustaProzent', w ?? 0)}
          />
        </div>
      </Blattliste>
    </section>
  {/if}

  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={speichern} deaktiviert={!vollstaendig || speichert}>
      {neu ? 'Anlegen' : 'Speichern'}
    </Knopf>
    <Knopf stufe="still" onKlick={onZurueck}>Abbrechen</Knopf>
  </div>

  {#if fehler}
    <p class="fehler">Nicht gespeichert: {fehler} — nochmal versuchen.</p>
  {/if}
{/if}

<style>
  .gruppe :global(.formularzeile) {
    border-bottom: none;
  }
  h2 {
    margin: 0 0 var(--r-kachelabstand);
  }
  .gruppe {
    margin-bottom: var(--r5);
  }
  .gruppe :global(.blattliste + .blattliste) {
    margin-top: var(--r3);
  }
  .formularzeile.spalte .formularzeile-label {
    width: auto;
  }
  .blick-zeile {
    display: flex;
    align-items: center;
    gap: var(--seitenrand);
    padding: var(--r4) 0;
  }
  .blick-eintrag {
    display: flex;
    flex-direction: column;
    gap: var(--r-kachelabstand);
  }
  .blick-label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    color: var(--gedaempft);
    font-weight: var(--gw-stark);
  }
  .blick-trenner {
    align-self: stretch;
    width: 1px;
    background: var(--linie);
  }
  .komponenten-fuss {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    margin-top: var(--r3);
  }
  .summe {
    font-family: var(--schrift-sans);
    font-size: var(--fs-satz);
    color: var(--gedaempft);
  }
  .summe.aus {
    color: var(--achtung);
  }
  .knopfreihe {
    display: flex;
    gap: var(--r3);
    margin-top: var(--r4);
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-satz);
    margin-top: var(--r2);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-top: var(--r3);
  }
</style>
