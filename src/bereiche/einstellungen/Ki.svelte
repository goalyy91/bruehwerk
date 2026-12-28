<script lang="ts">
  // Einstellungen → KI (Lastenheft E4, Abschnitt 7, Mockup `A-E4-KI`).
  //
  // Oben die Kosten des Monats mit Balken bis zum App-Limit, dann die vier
  // Funktionen (Name, Modell, Kosten, rechts wann sie fragt; Antippen öffnet
  // ein Blatt mit „Wann?“ — automatisch, auf Knopfdruck, aus — und der
  // Modellwahl), Grenzen,
  // Verbindung, und der Satz, was an die API geht.
  //
  // Kein Speichern-Knopf: jedes Feld speichert beim Verlassen (Feld
  // modus="sofort"), jeder Schalter sofort. Der Zugangsschlüssel liegt nur
  // im localStorage (daten/ki.ts), nie in IndexedDB und nie im Export.
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Feld from '../../muster/Feld.svelte';
  import Sheet from '../../muster/Sheet.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { bestand } from '../bestand.svelte';
  import { kiLage, kiEinstellungenJetzt, kostenJetzt, kiEinstellungenAendern } from '../ki.svelte';
  import { zugangPruefen, zugangEntfernen, zugangLesen } from '../../daten/ki';
  import { KI_FUNKTIONEN, MODELL_IDS, MODELL_INFO, type KiFunktion, type ModellId } from '../../domain/ki/modelle';
  import { FUNKTION_NAME, MODUS_NAME, kiModus, type DialinAusloeser, type KiModus } from '../../domain/ki/einstellungen';
  import { mitEinheit, zahl } from '../../domain/zahl';

  let { onZurueck }: { onZurueck: () => void } = $props();

  const e = $derived.by(() => {
    void bestand.einstellungen; // neu lesen, wenn gespeichert wurde
    return kiEinstellungenJetzt();
  });
  const kosten = $derived.by(() => {
    void bestand.kinutzung.length;
    return kostenJetzt();
  });
  const anteil = $derived(e.limitEuro > 0 ? Math.min(1, kosten.euro / e.limitEuro) : 1);
  const limitErreicht = $derived(kosten.euro >= e.limitEuro);

  function euro(w: number): string {
    return mitEinheit(w, '€', { stellen: 2, fest: true });
  }

  let blattFunktion = $state<KiFunktion | undefined>(undefined);
  let blattOffen = $state(false);
  function oeffnen(f: KiFunktion) {
    blattFunktion = f;
    blattOffen = true;
  }

  async function funktionSetzen(f: KiFunktion, teil: { modell: ModellId }) {
    await kiEinstellungenAendern((alt) => ({
      ...alt,
      funktionen: { ...alt.funktionen, [f]: { ...alt.funktionen[f], ...teil } },
    }));
  }

  interface WannOption {
    readonly modus: KiModus;
    /** Nur Dial-in: im Dial-in oder nach jedem „Daneben“. */
    readonly ausloeser?: DialinAusloeser;
    readonly titel: string;
    readonly meta: string;
  }
  const AUS: WannOption = { modus: 'aus', titel: 'Aus', meta: 'Erscheint nicht' };
  const WANN: Record<KiFunktion, readonly WannOption[]> = {
    dialin: [
      { modus: 'automatisch', ausloeser: 'knopf', titel: 'Automatisch im Dial-in', meta: 'Auch auf einer neuen Packung. Eingestellte Rezepte: auf Knopfdruck' },
      { modus: 'automatisch', ausloeser: 'automatisch', titel: 'Automatisch bei jedem Daneben', meta: 'Auch bei eingestellten Rezepten' },
      { modus: 'knopf', titel: 'Auf Knopfdruck', meta: 'Nie von selbst. „Vorschlag holen“ steht am Shot' },
      { modus: 'aus', titel: 'Aus', meta: 'Das Regelwerk schlägt vor' },
    ],
    startwerte: [
      { modus: 'automatisch', titel: 'Automatisch', meta: 'Sobald du einen Kaffee anlegst' },
      { modus: 'knopf', titel: 'Auf Knopfdruck', meta: 'Im Rezept, solange es keinen Shot hat' },
      AUS,
    ],
    muster: [
      { modus: 'automatisch', titel: 'Automatisch', meta: 'Höchstens einmal pro Woche je Rezept' },
      { modus: 'knopf', titel: 'Auf Knopfdruck', meta: 'Im Rezept, ab fünf Shots' },
      AUS,
    ],
    verkostung: [{ modus: 'knopf', titel: 'Auf Knopfdruck', meta: 'Im Verkostungsbogen' }, AUS],
  };
  function istGewaehlt(f: KiFunktion, o: WannOption): boolean {
    return kiModus(e, f) === o.modus && (o.ausloeser === undefined || e.dialinAusloeser === o.ausloeser);
  }
  async function wannSetzen(f: KiFunktion, o: WannOption) {
    await kiEinstellungenAendern((alt) => ({
      ...alt,
      dialinAusloeser: o.ausloeser ?? alt.dialinAusloeser,
      funktionen: { ...alt.funktionen, [f]: { ...alt.funktionen[f], an: o.modus !== 'aus', knopf: o.modus === 'knopf' } },
    }));
  }

  // Verbindung
  let schluessel = $state(zugangLesen()?.schluessel ?? '');
  let prueft = $state(false);
  let pruefFehler = $state<string | undefined>(undefined);

  async function pruefen(neu: string) {
    prueft = true;
    pruefFehler = undefined;
    const r = await zugangPruefen(neu);
    kiLage.zugang = zugangLesen();
    prueft = false;
    if (!r.verbunden && r.grund === 'offline') pruefFehler = 'Kein Netz — geprüft wird, sobald es wieder da ist.';
    else if (!r.verbunden && r.grund === 'nicht-verbunden' && neu.trim()) pruefFehler = 'Schlüssel passt nicht.';
    else if (!r.verbunden && neu.trim()) pruefFehler = 'Die Funktion antwortet gerade nicht.';
  }

  function entfernen() {
    zugangEntfernen();
    kiLage.zugang = undefined;
    schluessel = '';
    pruefFehler = undefined;
  }

  const verbindungText = $derived(prueft ? 'prüfe …' : kiLage.zugang?.verbunden ? 'verbunden' : 'nicht verbunden');
</script>

<Kopfzeile titel="KI" {onZurueck} />

<h2>Diesen Monat</h2>
<Blattliste>
  <div class="kosten">
    <p class="betrag">{euro(kosten.euro)} <span class="von">von {euro(e.limitEuro)}</span></p>
    <div
      class="balken"
      role="meter"
      aria-label="Kosten dieses Monats"
      aria-valuemin={0}
      aria-valuemax={e.limitEuro}
      aria-valuenow={Math.round(kosten.euro * 100) / 100}
    >
      <span class="fuellung" class:voll={limitErreicht} style:width="{anteil * 100}%"></span>
    </div>
    <p class="erklaerung">
      {kosten.anfragen === 1 ? '1 Anfrage' : `${kosten.anfragen} Anfragen`}. Umgerechnet mit {zahl(e.kursEuroJeDollar, { stellen: 2, fest: true })} € je $.
      {limitErreicht ? 'Limit erreicht: bis Monatsende schlägt das Regelwerk vor.' : 'Ist das Limit erreicht, schlägt bis Monatsende das Regelwerk vor.'}
    </p>
  </div>
</Blattliste>

<h2>Funktionen</h2>
<Blattliste>
  {#each KI_FUNKTIONEN as f (f)}
    <Zeile
      titel={FUNKTION_NAME[f]}
      meta="{MODELL_INFO[e.funktionen[f].modell].name} · {euro(kosten.jeFunktion[f] ?? 0)}"
      onKlick={() => oeffnen(f)}
      wert={MODUS_NAME[kiModus(e, f)]}
    />
  {/each}
</Blattliste>
<p class="erklaerung ausserhalb">
  Auf Knopfdruck: die KI fragt nie von selbst, du holst sie am Shot oder im Rezept dazu.
</p>

<h2>Grenzen</h2>
<Blattliste>
  <div class="formularzeile">
    <Feld
      label="Monatslimit"
      typ="zahl"
      modus="sofort"
      anordnung="links"
      stellen={2}
      einheit="€"
      wert={e.limitEuro}
      onSpeichern={(w) => void kiEinstellungenAendern((alt) => ({ ...alt, limitEuro: Math.max(0, w ?? alt.limitEuro) }))}
    />
  </div>
  <div class="formularzeile">
    <Feld
      label="Kurs"
      typ="zahl"
      modus="sofort"
      anordnung="links"
      stellen={2}
      einheit="€ je $"
      wert={e.kursEuroJeDollar}
      onSpeichern={(w) =>
        void kiEinstellungenAendern((alt) => ({ ...alt, kursEuroJeDollar: w && w > 0 ? w : alt.kursEuroJeDollar }))}
    />
  </div>
  <div class="einstellung-zeile">
    <Schalter
      label="Ohne Netz: Regelwerk"
      an={e.ohneNetzRegelwerk}
      onWahl={(an) => void kiEinstellungenAendern((alt) => ({ ...alt, ohneNetzRegelwerk: an }))}
    />
    <p class="erklaerung">
      {e.ohneNetzRegelwerk
        ? 'Ohne Netz schlägt das Regelwerk vor; die KI schaut nach, sobald es wieder da ist.'
        : 'Ohne Netz kommt kein Vorschlag.'}
    </p>
  </div>
</Blattliste>

<h2>Verbindung</h2>
<Blattliste>
  <div class="formularzeile">
    <Feld
      label="Zugangsschlüssel"
      typ="passwort"
      modus="sofort"
      anordnung="links"
      autocomplete="off"
      spellcheck={false}
      wert={schluessel}
      fehler={pruefFehler}
      onSpeichern={(w) => {
        schluessel = w;
        void pruefen(w);
      }}
    />
  </div>
  <Zeile
    titel={verbindungText}
    status={{ art: kiLage.zugang?.verbunden ? 'gut' : 'achtung', text: verbindungText }}
  />
</Blattliste>
{#if kiLage.zugang}
  <div class="knopfreihe">
    <Knopf stufe="still" onKlick={() => void pruefen(schluessel)} deaktiviert={prueft}>Nochmal prüfen</Knopf>
    <Knopf stufe="still" onKlick={entfernen}>Schlüssel entfernen</Knopf>
  </div>
{/if}
<p class="erklaerung ausserhalb">
  Den Schlüssel legst du selbst in Vercel fest (BRUEHWERK_KI_SCHLUESSEL). Er bleibt nur auf diesem Gerät, nie in einer
  Export-Datei.
</p>

<p class="satz">
  Das Modell lernt nicht mit. Brühwerk schickt bei jeder Anfrage nur Rezept, Kaffee und die letzten Shots.
</p>

{#if blattFunktion}
  {@const f = blattFunktion}
  <Sheet bind:offen={blattOffen} titel={FUNKTION_NAME[f]}>
    <h3 class="blatt-kopf">Wann?</h3>
    <Blattliste>
      {#each WANN[f] as o, i (i)}
        <Zeile titel={o.titel} meta={o.meta} wert={istGewaehlt(f, o) ? '✓ gewählt' : undefined} chevron={false} onKlick={() => void wannSetzen(f, o)} />
      {/each}
    </Blattliste>
    <h3 class="blatt-kopf">Modell</h3>
    <Blattliste>
      {#each MODELL_IDS as m (m)}
        <Zeile
          titel={MODELL_INFO[m].name}
          meta={MODELL_INFO[m].einordnung}
          wert={e.funktionen[f].modell === m ? '✓ gewählt' : undefined}
          chevron={false}
          onKlick={() => void funktionSetzen(f, { modell: m })}
        />
      {/each}
    </Blattliste>
  </Sheet>
{/if}

<style>
  .kosten {
    padding: var(--r3) 0;
  }
  .betrag {
    font-family: var(--schrift-sans);
    font-size: var(--fs-abschnitt);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
    margin: 0 0 var(--r2);
  }
  .von {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .balken {
    position: relative;
    height: var(--r2);
    border-radius: var(--r-pille);
    background: var(--spur);
    overflow: hidden;
  }
  .fuellung {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--akzent);
    border-radius: inherit;
  }
  .fuellung.voll {
    background: var(--kritisch);
  }
  .einstellung-zeile {
    padding: var(--r3) 0;
  }
  .erklaerung {
    font-family: var(--schrift-sans);
    font-size: var(--fs-erklaerung);
    color: var(--gedaempft);
    margin: var(--r2) 0 0;
  }
  .erklaerung.ausserhalb {
    margin: var(--r1) 0 var(--r5);
  }
  .satz {
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--satz);
    margin: var(--r5) 0;
  }
  .blatt-kopf {
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    font-weight: 600;
    color: var(--gedaempft);
    margin: var(--r3) 0 var(--r2);
  }
  .knopfreihe {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r2);
    margin-top: var(--r3);
  }
</style>
