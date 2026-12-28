<script lang="ts">
  // Shotblatt — Paket 05, K32/K57: der einzige Ort, an dem ein Urteil
  // nachtraeglich entsteht oder sich aendert, ohne Zeitdruck. Deshalb ist
  // "Wie war er?" (Urteil.svelte mit `start`) die dominante Primaeraktion
  // dieses Bildschirms (ux-regeln.md Regel 3) — alles andere ist Kontext
  // dafuer oder fuehrt zum vollen Verkostungsbogen.
  //
  // Ist-Werte als Parameterkachel-Raster (eingestellt) + Werteliste
  // (gemessen) — dieselbe Aufteilung wie ShotErfassung.svelte, nur lesend.

  import { untrack } from 'svelte';
  import { bestand, schreiben } from '../bestand.svelte';
  import { hatStern, urteilStufe, zusammenfassung } from '../../domain/tasting';
  import { sternUmschalten, sternGesperrt } from '../shotAktionen';
  import SternKnopf from '../../muster/SternKnopf.svelte';
  import { fuerMuehle, mahlLabel } from '../../domain/rezept';
  import { bildeMessreihe, messreiheSatz } from '../../domain/messreihe';
  import { ermittleDiagnose, berechneNeuenWert, type Befund, type RegelParameter } from '../../domain/diagnose';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Parameterkachel from '../../muster/Parameterkachel.svelte';
  import Werteliste from '../../muster/Werteliste.svelte';
  import Urteil from '../../muster/Urteil.svelte';
  import Chips from '../../muster/Chips.svelte';
  import Vorschlag from '../../muster/Vorschlag.svelte';
  import KiVorschlagKarte from './KiVorschlagKarte.svelte';
  import DialinBlatt from '../shot/DialinBlatt.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { untereAktion } from '../../muster/untereAktion';
  import { kiVorschlagAnzeige } from '../../domain/ki/dialin';
  import { ausShotVorschlag, dialinFragtAutomatisch, vorschlagAblehnen, vorschlagUebernehmen, wegFuer } from '../ki.svelte';

  let { shotId, onZurueck, onOeffnenVerkostung }: { shotId: string; onZurueck: () => void; onOeffnenVerkostung: () => void } = $props();

  const shot = $derived(bestand.shots.find((s) => s.id === shotId));
  const kaffee = $derived(shot ? bestand.kaffees.find((k) => k.id === shot.kaffeeId) : undefined);
  const profil = $derived(shot ? bestand.profile.find((p) => p.id === shot.profilId) : undefined);
  const bruehgeraet = $derived(profil ? bestand.bruehgeraetVonProfil(profil) : undefined);
  const muehle = $derived(shot ? bestand.muehleVonShot(shot) : undefined);
  const tasting = $derived(bestand.tastingVon(shotId));
  const tastingZusammenfassung = $derived(
    tasting
      ? zusammenfassung(
          { saeure: tasting.groessen.saeure, koerper: tasting.groessen.koerper, bitterkeit: tasting.groessen.bitterkeit },
          tasting.aromen.length,
          tasting.auffaelligkeiten.length,
        )
      : '',
  );
  const tastingAromen = $derived((tasting?.aromen ?? []).map((a) => a.pfad[a.pfad.length - 1]).join(' · '));

  function befundLabel(symptomId: string): string {
    return bestand.symptome.find((s) => s.id === symptomId)?.label ?? symptomId;
  }

  let fehler = $state('');

  async function urteilGeaendert(urteil: 'daneben' | 'okay') {
    if (!shot) return;
    try {
      // Ein alter Shot mit 'sehr gut' behaelt seinen Stern, wenn er „Passt“ bleibt (E4).
      // Nach „Daneben“ gibt es keinen Stern (E4, A4) — er fällt mit weg.
      const { stern: _stern, ...ohneStern } = shot;
      await schreiben('shot', { ...ohneStern, urteil, ...(urteil === 'okay' && hatStern(shot) ? { stern: true } : {}) });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  // Aromapaket-Rueckmeldung 2026-09-11: "in Historie bei daneben auch
  // naeher beurteilen und dadurch ggf. anpassen". Dieselbe Chips ->
  // domain/diagnose.ts -> Vorschlag-Kette wie im Alltagspfad
  // (ShotErfassung.svelte), nur nachtraeglich und ohne Zeitdruck aufrufbar.
  // Nur bei "daneben" — bei einem guten Shot ergaebe eine Diagnose selten
  // einen sinnvollen Vorschlag (Regelwerk ist auf "etwas war auffaellig"
  // ausgelegt).
  const CHIP_GRUPPEN: { titel: string; gruppe: 'geschmack' | 'lauf' }[] = [
    { titel: 'Geschmack', gruppe: 'geschmack' },
    { titel: 'Lauf', gruppe: 'lauf' },
  ];
  const chipGruppen = $derived(
    CHIP_GRUPPEN.map((g) => ({
      titel: g.titel,
      chips: bestand.symptome.filter((s) => s.gruppe === g.gruppe).map((s) => ({ id: s.id, label: s.label })),
    })),
  );

  let diagnoseBefunde = $state<Befund[]>(untrack(() => shot?.befunde ?? []));
  let diagnoseFreitext = $state(untrack(() => shot?.freitext ?? ''));

  const vorherigeProfilShots = $derived(
    shot
      ? bestand.shots
          .filter((s) => s.profilId === shot.profilId && s.id !== shot.id)
          .map((s) => ({ ts: s.ts, vorschlagRegelId: s.vorschlag?.regelId, vorschlagZustand: s.vorschlag?.zustand }))
      : [],
  );
  const diagnoseAuswertung = $derived(
    shot
      ? ermittleDiagnose(diagnoseBefunde, bestand.symptome, shot.ts, vorherigeProfilShots, !!bruehgeraet?.ktEinstellbar)
      : { ergebnis: undefined, unterdrueckt: false },
  );

  // K67/K75 — derselbe Messreihen-Check wie im Alltagspfad: liegt der
  // Ist-Wert des betroffenen Parameters ausserhalb der bisherigen Messreihe
  // dieses Profils, entfaellt der Vorschlag mit Begruendung.
  const EINHEIT_PARAMETER: Record<RegelParameter, string> = { mg: '', kt: '°C', output: 'g', input: 'g' };
  const ausserhalbMessreihe = $derived.by(() => {
    const aenderung = diagnoseAuswertung.ergebnis?.aenderung;
    if (!aenderung || !shot) return undefined;
    const werte = bestand.shots
      .filter((s) => s.profilId === shot.profilId && s.id !== shot.id)
      .map((s) => s.ist[aenderung.parameter])
      .filter((w): w is number => w !== undefined);
    const reihe = bildeMessreihe(werte);
    if (!reihe) return undefined;
    const istWert = shot.ist[aenderung.parameter];
    if (istWert === undefined || (istWert >= reihe.min && istWert <= reihe.max)) return undefined;
    const einheit = aenderung.parameter === 'mg' && muehle?.skala.typ === 'klicks' ? 'Klicks' : EINHEIT_PARAMETER[aenderung.parameter];
    return `${messreiheSatz(reihe, einheit)} bisher · Vorschlag entfällt`;
  });

  // Ein bereits an diesem Shot haengender Vorschlag bleibt sichtbar und
  // bedienbar, unabhaengig von einer frischen K76-Pruefung — die gilt fuer
  // "einen neuen Vorschlag nicht ungefragt nachreichen", nicht dafuer, einen
  // schon bestehenden beim erneuten Ansehen zu verstecken.
  const zeigeVorschlag = $derived(
    !!diagnoseAuswertung.ergebnis &&
      ((shot?.vorschlag && shot.vorschlag.regelId === diagnoseAuswertung.ergebnis.regelId) || !diagnoseAuswertung.unterdrueckt),
  );
  const vorschlagStart = $derived.by((): 'offen' | 'uebernommen' | 'abgelehnt' | 'fehlt' => {
    if (ausserhalbMessreihe) return 'fehlt';
    if (shot?.vorschlag && diagnoseAuswertung.ergebnis && shot.vorschlag.regelId === diagnoseAuswertung.ergebnis.regelId) {
      return shot.vorschlag.zustand;
    }
    return 'offen';
  });

  // Nachzug E4b: ein KI-Vorschlag am Shot wird gezeigt, wie er kam — das
  // Regelwerk rechnet nicht darüber. Regelwerk-Vorschläge laufen wie bisher.
  const kiAnzeige = $derived(kiVorschlagAnzeige(shot?.vorschlag, muehle?.skala));

  async function befundeSichern() {
    if (!shot) return;
    const freitext = diagnoseFreitext.trim() || undefined;
    if (JSON.stringify(shot.befunde) === JSON.stringify(diagnoseBefunde) && shot.freitext === freitext) return;
    await schreiben('shot', { ...shot, befunde: diagnoseBefunde, freitext });
  }

  // E7, Punkt 6, Stufe 2: „Daneben“ aus der Startkachel oder der Karte nach
  // einer Bestellung landet hier. Kommt der Vorschlag von selbst (Dial-in,
  // „automatisch“, neue Packung), läuft es wie in der Erfassung: „Fertig“
  // unter „Was war los?“ öffnet ihn. Nur beim jüngsten Shot des Rezepts —
  // beim Blättern in alten Shots drängt sich nichts auf.
  const fragtAutomatisch = $derived(
    !!shot && !!profil && !bestand.shots.some((s) => s.profilId === shot.profilId && s.ts > shot.ts) && dialinFragtAutomatisch(profil, shot),
  );

  // 28.12.2026: steht am Shot nur ein Vorschlag vom Regelwerk (KI war aus,
  // offline, am Limit), lässt sich die KI hier nachträglich dazuholen.
  const kiFragbar = $derived(!!shot?.vorschlag && shot.vorschlag.quelle !== 'llm' && shot.vorschlag.zustand !== 'uebernommen' && wegFuer('dialin').weg === 'ki');

  let blattOffen = $state(false);
  /** Neues Blatt je „KI fragen“ — das alte hält sonst sein erstes Ergebnis fest. */
  let blattNr = $state(0);
  async function vorschlagHolen() {
    try {
      await befundeSichern();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
      return;
    }
    blattOffen = true;
  }

  async function kiVorschlagEntscheiden(uebernehmen: boolean) {
    if (!shot?.vorschlag) return;
    const v = shot.vorschlag;
    try {
      await befundeSichern();
      if (uebernehmen) {
        if (!(await vorschlagUebernehmen(shot.id, ausShotVorschlag(v), v.modell))) fehler = 'Konnte nicht übernommen werden.';
      } else {
        await vorschlagAblehnen(shot.id, ausShotVorschlag(v), v.modell);
      }
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  function mgSchrittgroesse(parameter: RegelParameter): number {
    return parameter === 'mg' && muehle ? muehle.skala.schritt : 1;
  }

  // Anders als "Später" im Alltagspfad (bleibt "offen", K10 — man wird beim
  // naechsten Shot erneut gefragt) ist eine Ablehnung hier eine bewusste,
  // nachtraegliche Entscheidung: sie speichert "abgelehnt" und macht damit
  // "doch übernehmen" (Vorschlag.svelte) zum echten Rueckweg.
  async function diagnoseAbschliessen(uebernommen: boolean) {
    if (!shot || !profil) return;
    const ergebnis = diagnoseAuswertung.ergebnis;
    let aktualisiert = { ...shot, befunde: diagnoseBefunde, freitext: diagnoseFreitext.trim() || undefined };
    if (ergebnis && !ausserhalbMessreihe) {
      aktualisiert = {
        ...aktualisiert,
        vorschlag: {
          regelId: ergebnis.regelId,
          diagnose: ergebnis.diagnose,
          empfehlungstext: ergebnis.empfehlungstext,
          parameter: ergebnis.aenderung?.parameter,
          richtung: ergebnis.aenderung?.richtung,
          // Audit F-06: Ausgangswert ist das Ist dieses Shots, nicht das Ziel —
          // sonst schlaegt die App genau das vor, was gerade nicht gereicht hat.
          alt: ergebnis.aenderung ? (shot.ist[ergebnis.aenderung.parameter] ?? profil.ziel[ergebnis.aenderung.parameter]) : undefined,
          neu:
            ergebnis.aenderung && uebernommen
              ? berechneNeuenWert(
                  ergebnis.aenderung,
                  shot.ist[ergebnis.aenderung.parameter] ?? profil.ziel[ergebnis.aenderung.parameter] ?? 0,
                  mgSchrittgroesse(ergebnis.aenderung.parameter),
                  muehle?.richtung !== 'hoeher-feiner',
                )
              : undefined,
          quelle: 'regel',
          zustand: uebernommen ? 'uebernommen' : 'abgelehnt',
          ts: Date.now(),
        },
      };
    }
    try {
      await schreiben('shot', aktualisiert);
      if (uebernommen && ergebnis?.aenderung && aktualisiert.vorschlag?.neu !== undefined) {
        await schreiben('profil', { ...profil, ziel: { ...profil.ziel, [ergebnis.aenderung.parameter]: aktualisiert.vorschlag.neu } });
      }
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<!-- Der Kopf traegt den Kaffeenamen, nicht die Gattung (Rueckmeldung
     2026-09-08) — wie im Kaffeeblatt. -->
<Kopfzeile titel={kaffee?.name ?? 'Shot'} {onZurueck}>
  {#snippet aktion()}
    <!-- E5 (Lastenheft 3, Variante a): der Stern oben rechts, wie ein Favorit. -->
    {#if shot}
      <SternKnopf
        an={hatStern(shot) && urteilStufe(shot.urteil) === 'okay'}
        gesperrt={urteilStufe(shot.urteil) !== 'okay'}
        onWahl={(an) => void sternUmschalten(shot.id, an)}
        onGesperrt={sternGesperrt}
      />
    {/if}
  {/snippet}
</Kopfzeile>

{#if !shot}
  <p class="hinweis">Shot nicht gefunden.</p>
{:else}
  <p class="meta">{profil ? bestand.rezeptName(profil) : ''} · {new Date(shot.ts).toLocaleDateString('de-DE')} {new Date(shot.ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</p>
  {#if hatStern(shot) && urteilStufe(shot.urteil) === 'okay'}<p class="marke">★ Bester bisher</p>{/if}

  <div class="urteil-block">
    <p class="frage-objekt">Wie war er?</p>
    <!-- E3: ein offener Shot (aus einer Bestellung, F-10) zeigt keine Wahl vor. -->
    <Urteil start={urteilStufe(shot.urteil)} onWahl={(s) => void urteilGeaendert(s)} />
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
  </div>

  <div class="block">
    <h2>Parameter</h2>
    <div class="parameter-raster">
      <Parameterkachel symbol="input" label="Input" wert={shot.ist.input} einheit="g" />
      <Parameterkachel symbol="mahlgrad" label={mahlLabel(muehle?.skala.typ)} wert={shot.ist.mg} />
      {#if shot.ist.rpm !== undefined}
        <Parameterkachel symbol="drehzahl" label="Drehzahl" wert={shot.ist.rpm} einheit="rpm" />
      {/if}
      {#if shot.ist.kt !== undefined}
        <Parameterkachel symbol="kessel" label="Kessel" wert={shot.ist.kt} einheit="°C" />
      {/if}
      {#if shot.ist.temperatur !== undefined}
        <Parameterkachel symbol="kessel" label="Temperatur" wert={shot.ist.temperatur} einheit="°C" />
      {/if}
    </div>
  </div>

  <div class="block">
    <h2>Ergebnis</h2>
    <Werteliste
      zeilen={[
        { label: 'Output', wert: shot.ist.output, einheit: 'g' },
        { label: 'Preinfusion', wert: shot.ist.pre ?? '—', einheit: 's' },
        { label: bruehgeraet?.fuehrungswert === 'durchlaufzeit' ? 'Durchlaufzeit' : 'Zeit', wert: shot.ist.zeit, einheit: 's' },
      ]}
    />
  </div>

  {#if shot.urteil === 'daneben'}
    <div class="block">
      <h2>Diagnose</h2>
      <p class="hinweis">Was störte? Bleibt am Shot stehen, auch ohne Auswahl.</p>
      <Chips
        gruppen={chipGruppen}
        start={diagnoseBefunde}
        freitextStart={diagnoseFreitext}
        onAenderung={(b) => (diagnoseBefunde = b)}
        onFreitext={(t) => (diagnoseFreitext = t)}
      />
      {#if kiAnzeige}
        <KiVorschlagKarte
          anzeige={kiAnzeige}
          skalaTyp={muehle?.skala.typ}
          onUebernehmen={() => void kiVorschlagEntscheiden(true)}
          onAblehnen={() => void kiVorschlagEntscheiden(false)}
        />
      {:else if !shot.vorschlag}
        <!-- E6 (Lastenheft 5.4): „Daneben“ aus der Bewertungskarte nach einer
             Bestellung führt hierher — in denselben Dial-in-Ablauf wie die
             Erfassung (E4): erst „Was war los?“, dann der Vorschlag im Blatt,
             von der KI oder als Rückfall vom Regelwerk. -->
        <div class="knopfreihe" use:untereAktion>
          {#if fragtAutomatisch}
            <Knopf stufe="primaer" breit onKlick={() => void vorschlagHolen()}>Fertig</Knopf>
          {:else}
            <Knopf stufe="sekundaer" onKlick={() => void vorschlagHolen()}>Vorschlag holen</Knopf>
          {/if}
        </div>
      {:else if zeigeVorschlag && diagnoseAuswertung.ergebnis}
        <div class="diagnose-vorschlag">
          <Vorschlag
            diagnose={fuerMuehle(diagnoseAuswertung.ergebnis.diagnose, muehle?.skala.typ)}
            empfehlung={fuerMuehle(diagnoseAuswertung.ergebnis.empfehlungstext, muehle?.skala.typ)}
            herkunft={diagnoseAuswertung.ergebnis.geschaetzt ? 'geschätzt aus Einzelbefund' : undefined}
            start={vorschlagStart}
            begruendungFehlt={ausserhalbMessreihe}
            datum={shot.vorschlag?.ts ? new Date(shot.vorschlag.ts).toLocaleDateString('de-DE') : undefined}
            onUebernehmen={() => void diagnoseAbschliessen(true)}
            onSpaeter={() => void diagnoseAbschliessen(false)}
            onDochUebernehmen={() => void diagnoseAbschliessen(true)}
          />
        </div>
      {/if}
      {#if kiFragbar}
        <div class="knopfreihe">
          <Knopf stufe="sekundaer" onKlick={() => { blattNr += 1; void vorschlagHolen(); }}>KI fragen</Knopf>
        </div>
      {/if}
      {#if fehler}<p class="fehler">{fehler}</p>{/if}
    </div>
  {:else if shot.befunde.length > 0 || shot.vorschlag}
    <div class="block gedaempft-block">
      <h2>Dial-in</h2>
      {#if shot.befunde.length > 0}
        <p class="befunde">{shot.befunde.map((b) => `${b.staerke} ${befundLabel(b.symptomId)}`).join(' · ')}</p>
      {/if}
      {#if shot.vorschlag}
        <p class="vorschlag">
          {fuerMuehle(shot.vorschlag.diagnose, muehle?.skala.typ)}{#if shot.vorschlag.empfehlungstext} — {fuerMuehle(shot.vorschlag.empfehlungstext, muehle?.skala.typ)}{/if}
          <span class="vorschlag-zustand">· {shot.vorschlag.zustand}</span>
        </p>
      {/if}
    </div>
  {/if}

  <div class="block">
    <h2>Verkostung</h2>
    {#if tasting}
      <!-- Rueckmeldung 2026-08-26: Ergebnis und erkannte Aromen stehen
           direkt hier, ohne dass man dafuer erst in den vollen Bogen
           wechseln muesste — der bleibt fuer alle, die tiefer wollen,
           einen Tap entfernt. -->
      <p class="tasting-satz">{tastingZusammenfassung}</p>
      {#if tastingAromen}
        <p class="tasting-aromen">{tastingAromen}</p>
      {/if}
      <Blattliste>
        <button type="button" class="verkostung-zeile" onclick={onOeffnenVerkostung}>
        <span>Bogen ansehen</span>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
      </Blattliste>
    {:else}
      <Blattliste>
        <button type="button" class="verkostung-zeile" onclick={onOeffnenVerkostung}>
        <span>Verkostungsbogen ausfüllen</span>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
      </Blattliste>
    {/if}
  </div>

  {#if shot.freitext}
    <p class="freitext">„{shot.freitext}“</p>
  {/if}

  {#key blattNr}
    <DialinBlatt bind:offen={blattOffen} {shot} />
  {/key}
{/if}

<style>
  .meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r5);
  }
  /* E5: Marke unter dem Titel, solange der Stern gesetzt ist. */
  .marke {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
    color: var(--akzent);
    margin: calc(var(--r5) * -1 + var(--r2)) 0 var(--r5);
  }
  .urteil-block {
    margin-bottom: var(--r5);
  }
  .frage-objekt {
    font-size: var(--fs-objekt);
    letter-spacing: -0.01em;
    color: var(--tinte);
    margin: 0 0 var(--r3);
  }
  .block {
    margin-bottom: var(--r5);
  }
  /* Einzige erlaubte Abweichung vom globalen h2 (tokens.css): kein
     Abstand nach oben, weil der Kopf direkt an seinem Block klebt.
     Die uebrigen Eigenschaften waren eine wortgleiche Kopie. */
  h2 {
    margin-top: 0;
  }
  .parameter-raster {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r2);
  }
  .gedaempft-block .befunde,
  .gedaempft-block .vorschlag {
    font-size: var(--fs-satz);
    color: var(--gedaempft);
    margin: 0 0 var(--r2);
  }
  .knopfreihe {
    display: flex;
    margin-top: var(--r4);
  }
  .diagnose-vorschlag {
    margin-top: var(--r5);
  }
  .vorschlag-zustand {
    font-size: var(--fs-meta);
  }
  .tasting-satz {
    /* E1b: ein Satz zum Lesen ist Inhalt — Serif. */
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--satz);
    margin: 0 0 var(--r2);
  }
  .tasting-aromen {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r3);
  }
  /* Rückmeldung 2026-09-08: „das Grau gehört da nicht hin". Stimmt — und es
     kam von mir: beim Umbau auf Blattliste (Runde 4) habe ich die
     Kartenfläche aus dieser Regel genommen, ohne `background: transparent`
     zu setzen. Ein <button> ohne eigene Fläche bekommt die des Browsers
     (ButtonFace, hellgrau).
     Das Polster ist ebenfalls raus: die Karte bringt ihr eigenes mit, die
     Zeile war doppelt eingerückt. */
  .verkostung-zeile {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    min-height: 56px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-bedienwort);
    text-align: left;
    cursor: pointer;
  }
  .chevron {
    color: var(--spur);
    font-size: var(--fs-bedienwort);
  }
  .freitext {
    /* E1b: ein Satz zum Lesen ist Inhalt — Serif. */
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--satz);
    font-style: italic;
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-satz);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
  }
</style>
