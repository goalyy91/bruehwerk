<script lang="ts">
  // Shot-Erfassung — das Herzstueck von Paket 03. K3 (Ziel im Gruppenkopf,
  // Ist vorbelegt), K5 (Output -> Preinfusion -> Zeit), K6 (Spielraum, K4
  // (die Quittung entsteht ueber bestand.shots in Bar.svelte, nicht hier),
  // K12 (Alltagskorrektur ohne Vorbelegung), K66 (Schreibfehler haelt die
  // Werte im Feld).
  //
  // "Wie war er?" schreibt den Shot sofort (ein Tap, K4). Bei "daneben"
  // folgt die Diagnose (Paket 04, Etappe A): Chips -> Regelwerk
  // (domain/diagnose.ts) -> Vorschlag mit Uebernehmen. Der Shot ist zu dem
  // Zeitpunkt schon geschrieben; Chips/Vorschlag aktualisieren ihn per
  // zweitem schreiben('shot', ...).

  // Visueller Redesign-Reset, Paket 3 (Handoff Abschnitt 6 "Shot-Logging"):
  // Einstellwerte (Input/Mahlgrad/Drehzahl/Kessel) stehen jetzt als
  // Parameterkachel-Raster statt Werteliste-Zeilen — gleiche Felder,
  // gleiches onAendern-Verhalten. "Ziel" (Output/Preinfusion/Zeit) bleibt
  // IstGegenZiel — das ist laut Handoff-Referenz weiterhin eine Zeilenliste
  // mit Herkunftskreisen, kein Kachel-Raster (die beiden Blöcke haben
  // unterschiedliche fachliche Bedeutung: eingestellt vs. gemessen).

  import { bestand, schreiben, chargeStatusAktualisieren } from '../bestand.svelte';
  import { quittieren } from '../shotAktionen';
  import { fuerMuehle, mahlLabel, mahlText } from '../../domain/rezept';
  import { neueId } from '../../daten/id';
  import { istAusErfassung } from '../../domain/erfassung';
  import { bildeMessreihe, messreiheSatz } from '../../domain/messreihe';
  import { ermittleDiagnose, berechneNeuenWert, type Befund, type RegelParameter } from '../../domain/diagnose';
  import { ermittleUebergaenge, chargenHinweis, driftHinweis } from '../../domain/drift';
  import IstGegenZiel, { type IstGegenZielZeile } from '../../muster/IstGegenZiel.svelte';
  import Parameterkachel from '../../muster/Parameterkachel.svelte';
  import Urteil from '../../muster/Urteil.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import ChatKnopf from '../../muster/ChatKnopf.svelte';
  import Chips from '../../muster/Chips.svelte';
  import Vorschlag from '../../muster/Vorschlag.svelte';
  import Gussplanansicht from '../../muster/Gussplanansicht.svelte';
  import type { Shot, Urteil as UrteilTyp } from '../../daten/schema';

  // UX-Korrekturrunde (Regel 12): Kopfzeile setzt jeder Bildschirm selbst
  // statt Rahmen.svelte sie von aussen aufsetzt (siehe Musterblatt.svelte).
  let {
    profilId,
    onZurueck,
    onFertig,
    onChargeAnlegen,
  }: { profilId: string; onZurueck: () => void; onFertig: () => void; onChargeAnlegen: () => void } = $props();

  const profil = $derived(bestand.profile.find((p) => p.id === profilId));
  const kaffee = $derived(profil ? bestand.kaffees.find((k) => k.id === profil.kaffeeId) : undefined);
  const bruehgeraet = $derived(profil ? bestand.bruehgeraetVonProfil(profil) : undefined);
  const muehle = $derived(profil ? bestand.muehleVonProfil(profil) : undefined);
  // Nur ansehbar hier (K7 "Was je Gerät gilt") — bearbeitet wird der Plan
  // ausschliesslich im Profilblatt (GussplanEditor.svelte).
  const gussplan = $derived(bestand.gusslpaene.find((g) => g.id === profil?.gussplanId));

  // Messreihe je Groesse, ueber alle Shots DIESES Profils (nicht des ganzen
  // Kaffees) — Espresso-Output und Pour-Over-Durchlaufzeit sind keine
  // vergleichbaren Groessen, auch bei derselben Bohne.
  const messreiheOutput = $derived(
    bildeMessreihe(bestand.shots.filter((s) => s.profilId === profilId).map((s) => s.ist.output)),
  );
  const messreiheZeit = $derived(
    bildeMessreihe(bestand.shots.filter((s) => s.profilId === profilId).map((s) => s.ist.zeit)),
  );

  // Input/Mahlgrad haben keinen Spielraum (K6) — reine Eingabefelder,
  // mit dem Ziel vorbelegt, jede Aenderung ist Absicht.
  let input = $state(0);
  let mg = $state(0);
  let rpm = $state<number | undefined>(undefined);
  let kt = $state<number | undefined>(undefined);

  /**
   * Fehler von vor dem 2026-09-08 (gefunden beim Preinfusion-Ausblenden):
   * `istWerte` war ein `readonly number[]`, gelesen ueber feste Positionen
   * (`istWerte[0]`, `istWerte[2]`). Faellt eine Zeile weg — Preinfusion nur
   * noch am Siebtraeger —, rutscht "Zeit" auf Position 1 und die App haette
   * eine falsche Zahl geschrieben. `istZeilen` unten ist die einzige Quelle
   * fuer Reihenfolge UND Zuordnung; `onAenderung` zippt ihre Werte gegen
   * dieselbe Liste, keine zweite, separat gepflegte Positionsliste mehr.
   */
  // 'pre' wird seit Audit F-04 auch gespeichert (domain/erfassung.ts) —
  // vorher schrieb urteilGewaehlt stur `profil.ziel.pre`, die Eingabe ging verloren.
  type IstZeileKey = 'output' | 'pre' | 'zeit';
  let istWerte = $state<Partial<Record<IstZeileKey, number>>>({});

  const istZeilen = $derived.by((): { key: IstZeileKey; zeile: IstGegenZielZeile }[] => {
    if (!profil) return [];
    const zeilen: { key: IstZeileKey; zeile: IstGegenZielZeile }[] = [
      { key: 'output', zeile: { label: 'Output', einheit: 'g', ziel: profil.ziel.output, spielraum: profil.spielraum.output, messreihe: messreiheOutput } },
    ];
    // Preinfusion nur am Siebtraeger (Rueckmeldung 2026-09-08) — am V60/
    // Moka/Cold Brew steht sie nicht, das Feld war dort immer leer.
    if (bruehgeraet?.typ === 'espresso') {
      zeilen.push({ key: 'pre', zeile: { label: 'Preinfusion', einheit: 's', ziel: profil.ziel.pre ?? 0, spielraum: profil.spielraum.zeit } });
    }
    const durchlaufzeit = bruehgeraet?.fuehrungswert === 'durchlaufzeit';
    zeilen.push({
      key: 'zeit',
      zeile: {
        label: durchlaufzeit ? 'Durchlaufzeit' : 'Zeit',
        einheit: 's',
        ziel: profil.ziel.zeit,
        spielraum: durchlaufzeit ? profil.spielraum.durchlaufzeit : profil.spielraum.zeit,
        messreihe: messreiheZeit,
        mmss: durchlaufzeit,
      },
    });
    return zeilen;
  });

  let vorherigeProfilId: string | undefined;
  $effect(() => {
    if (!profil || profil.id === vorherigeProfilId) return;
    vorherigeProfilId = profil.id;
    input = profil.ziel.input;
    mg = profil.ziel.mg;
    rpm = profil.ziel.rpm;
    kt = profil.ziel.kt;
  });

  type Phase = 'eingabe' | 'schreibfehler' | 'keineCharge' | 'diagnose' | 'alltagskorrektur' | 'fertig';
  let phase = $state<Phase>('eingabe');
  let schreibFehlerText = $state('');
  let entwurf = $state<Shot | undefined>(undefined);
  let mgAbweichung = $state<{ alt: number; neu: number } | undefined>(undefined);

  // Chargenwechsel-Hinweis (konzept.md:528) — proaktiv VOR dem Bezug, wenn
  // dieser Shot der erste auf der aktuellen Charge waere. Reine Anzeige,
  // keine Aktion: die App warnt, sie greift nicht ein.
  const profilShots = $derived(bestand.shots.filter((s) => s.profilId === profilId));
  const isErsterShotAufCharge = $derived(
    !!kaffee?.aktuelleChargeId && !profilShots.some((s) => s.chargeId === kaffee.aktuelleChargeId),
  );
  const chargenHinweisText = $derived.by(() => {
    if (!isErsterShotAufCharge) return undefined;
    const uebergaenge = ermittleUebergaenge(profilShots.map((s) => ({ chargeId: s.chargeId, ts: s.ts, zeit: s.ist.zeit })));
    return chargenHinweis(uebergaenge);
  });

  // Drift (siebte Regelzeile) — seit Audit F-08 erst nach zwei schnellen
  // Shots in Folge, nie nach "sehr gut", und nicht mehr als eigener Schritt
  // mit Pflicht-Tap nach dem Loggen: der Hinweis steht wie der
  // Chargenhinweis vor dem naechsten Bezug, also genau dort, wo man den
  // Mahlgrad einstellt.
  const driftHinweisText = $derived.by(() => {
    if (!profil) return undefined;
    const durchlaufzeit = bruehgeraet?.fuehrungswert === 'durchlaufzeit';
    const chronologisch = [...profilShots].sort((a, b) => a.ts - b.ts).map((s) => ({ zeit: s.ist.zeit, urteil: s.urteil }));
    return driftHinweis(chronologisch, profil.ziel.zeit, durchlaufzeit ? 'durchlaufzeit' : 'zeit', profil.spielraum);
  });

  // Diagnose-Schritt (nur bei "daneben") — Chips melden ihre Auswahl per
  // onAenderung/onFreitext (Chips.svelte, kontrollierte Fassung).
  let diagnoseBefunde = $state<Befund[]>([]);
  let diagnoseFreitext = $state('');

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

  // Diagnose + K68/K76-Unterdrueckung in einem Aufruf (domain/diagnose.ts —
  // dieselbe Funktion, die Shotblatt.svelte fuer die nachtraegliche Diagnose
  // aus der Historie nutzt, statt einer zweiten Kopie). `entwurf` ist beim
  // Aufruf immer der juengste Shot dieses Profils, "vorherig" (ts < ts)
  // trifft hier also ohnehin nur echte Vorgaenger.
  const vorherigeProfilShots = $derived(
    bestand.shots
      .filter((s) => s.profilId === profilId && s.id !== entwurf?.id)
      .map((s) => ({ ts: s.ts, vorschlagRegelId: s.vorschlag?.regelId, vorschlagZustand: s.vorschlag?.zustand })),
  );
  const diagnoseAuswertung = $derived(
    ermittleDiagnose(diagnoseBefunde, bestand.symptome, entwurf?.ts ?? Date.now(), vorherigeProfilShots, !!bruehgeraet?.ktEinstellbar),
  );
  const diagnoseErgebnis = $derived(diagnoseAuswertung.ergebnis);
  const diagnoseUnterdrueckt = $derived(diagnoseAuswertung.unterdrueckt);

  // K67/K75 — liegt der Ist-Wert des betroffenen Parameters ausserhalb der
  // bisherigen Messreihe dieses Profils, entfaellt der Vorschlag mit
  // Begruendung statt eine Diagnose zu erzwingen.
  const messreiheAenderung = $derived.by(() => {
    const aenderung = diagnoseErgebnis?.aenderung;
    if (!aenderung) return undefined;
    const werte = bestand.shots
      .filter((s) => s.profilId === profilId && s.id !== entwurf?.id)
      .map((s) => s.ist[aenderung.parameter])
      .filter((w): w is number => w !== undefined);
    return bildeMessreihe(werte);
  });
  const EINHEIT_PARAMETER: Record<RegelParameter, string> = { mg: '', kt: '°C', output: 'g', input: 'g' };
  const ausserhalbMessreihe = $derived.by(() => {
    const aenderung = diagnoseErgebnis?.aenderung;
    const reihe = messreiheAenderung;
    if (!aenderung || !reihe || !entwurf) return undefined;
    const istWert = entwurf.ist[aenderung.parameter];
    if (istWert === undefined) return undefined;
    if (istWert >= reihe.min && istWert <= reihe.max) return undefined;
    const einheit = aenderung.parameter === 'mg' && muehle?.skala.typ === 'klicks' ? 'Klicks' : EINHEIT_PARAMETER[aenderung.parameter];
    return `${messreiheSatz(reihe, einheit)} bisher · Vorschlag entfällt`;
  });

  async function diagnoseAbschliessen(uebernommen: boolean) {
    if (!entwurf || !profil) return;
    if (!bestand.shots.some((s) => s.id === entwurf!.id)) return; // inzwischen zurueckgenommen
    let aktualisiert: Shot = { ...entwurf, befunde: diagnoseBefunde, freitext: diagnoseFreitext.trim() || undefined };
    const ergebnis = diagnoseErgebnis;
    if (ergebnis && !ausserhalbMessreihe) {
      aktualisiert = {
        ...aktualisiert,
        vorschlag: {
          regelId: ergebnis.regelId,
          diagnose: ergebnis.diagnose,
          empfehlungstext: ergebnis.empfehlungstext,
          parameter: ergebnis.aenderung?.parameter,
          richtung: ergebnis.aenderung?.richtung,
          alt: ergebnis.aenderung ? profil.ziel[ergebnis.aenderung.parameter] : undefined,
          neu:
            ergebnis.aenderung && uebernommen
              ? berechneNeuenWert(ergebnis.aenderung, profil.ziel[ergebnis.aenderung.parameter] ?? 0, mgSchrittgroesse(ergebnis.aenderung.parameter))
              : undefined,
          zustand: uebernommen ? 'uebernommen' : 'offen',
          ts: Date.now(),
        },
      };
    }
    try {
      await schreiben('shot', aktualisiert);
      if (uebernommen && ergebnis?.aenderung && aktualisiert.vorschlag?.neu !== undefined) {
        await schreiben('profil', { ...profil, ziel: { ...profil.ziel, [ergebnis.aenderung.parameter]: aktualisiert.vorschlag.neu } });
      }
    } catch (fehler) {
      schreibFehlerText = fehler instanceof Error ? fehler.message : String(fehler);
      phase = 'schreibfehler';
      return;
    }
    phase = 'fertig';
    onFertig();
  }

  function mgSchrittgroesse(parameter: RegelParameter): number {
    return parameter === 'mg' && muehle ? muehle.skala.schritt : 1;
  }

  async function urteilGewaehlt(stufe: 'daneben' | 'okay' | 'sehr gut') {
    if (!profil || !kaffee) return;
    // Audit F-03: die Rotation VOR dem Buchen, nicht nur danach. Steht der
    // Zeiger noch auf einer alten Charge (auf Julians Geraet: dem
    // Migrations-Platzhalter), landete sonst genau dieser Shot noch dort.
    try {
      await chargeStatusAktualisieren(kaffee.id, profil.ziel.input);
    } catch {
      // Lesen/Schreiben des Zeigers gescheitert — dann gilt der bisherige.
    }
    const chargeId = bestand.kaffees.find((k) => k.id === kaffee.id)?.aktuelleChargeId;
    if (!chargeId) {
      // Audit F-11: vorher "Nicht gespeichert · nochmal speichern" — eine
      // Schleife, die nie gelingen konnte. Jetzt der direkte Weg.
      phase = 'keineCharge';
      return;
    }

    const urteil: UrteilTyp = stufe;
    const shot: Shot = {
      id: neueId(),
      ts: Date.now(),
      kaffeeId: kaffee.id,
      chargeId,
      profilId: profil.id,
      setupId: profil.setupId,
      // E2: die Muehle, mit der wirklich gemahlen wurde — weicht das Rezept
      // von der Zubereitung ab, gilt seine. Haelt die Einheit des Mahlgrads
      // (Klicks oder Skala) am Shot fest, auch wenn das Rezept spaeter wechselt.
      muehleId: muehle?.id,
      ist: istAusErfassung({ input, mg, rpm, kt }, istWerte, profil.ziel),
      istHerkunft: {},
      portionen: 1,
      urteil,
      befunde: [],
    };
    entwurf = shot;
    await schreibversuch(shot);
  }

  async function schreibversuch(shot: Shot) {
    try {
      await schreiben('shot', shot);
      // E3 / F-16: Quittung mit Rueckgaengig, egal wie es danach weitergeht.
      // Wer zuruecknimmt, waehrend Diagnose oder Uebernahme-Frage noch
      // offen sind, landet wieder auf der Eingabe — nichts schreibt den
      // Shot danach noch einmal.
      quittieren(shot, () => {
        if (entwurf?.id === shot.id) {
          entwurf = undefined;
          if (phase !== 'fertig') phase = 'eingabe';
        }
      });
      // FIFO-Chargenrotation (Rückmeldung 2026-09-04): reicht der Rest der
      // genutzten Charge nach diesem Bezug fuer keinen weiteren mehr,
      // uebernimmt hier automatisch die naechste Charge.
      await chargeStatusAktualisieren(shot.kaffeeId, profil?.ziel.input);
      if (shot.urteil === 'daneben') {
        // Paket 04, Etappe A — Diagnose statt direktem Abschluss.
        phase = 'diagnose';
        return;
      }

      if (shot.urteil === 'sehr gut' && profil && mg !== profil.ziel.mg) {
        // K12 — Alltagskorrektur nur bei 'sehr gut' UND abweichendem
        // Mahlgrad, und ausdruecklich ohne Vorbelegung.
        mgAbweichung = { alt: profil.ziel.mg, neu: mg };
        phase = 'alltagskorrektur';
      } else {
        phase = 'fertig';
        onFertig();
      }
    } catch (fehler) {
      schreibFehlerText = fehler instanceof Error ? fehler.message : String(fehler);
      phase = 'schreibfehler';
    }
  }

  function nochmalSpeichern() {
    if (entwurf) void schreibversuch(entwurf);
  }

  function shotVerwerfen() {
    entwurf = undefined;
    phase = 'eingabe';
  }

  async function alltagskorrekturAntwort(ja: boolean) {
    if (ja && profil && mgAbweichung) {
      try {
        await schreiben('profil', { ...profil, ziel: { ...profil.ziel, mg: mgAbweichung.neu } });
      } catch {
        // Der Shot ist schon geloggt (K4) — ein Fehler hier betrifft nur
        // die Uebernahme, nicht das Logging. Kein zweiter Fehlerpfad noetig,
        // die Uebernahme laesst sich am Profilblatt nachholen.
      }
    }
    phase = 'fertig';
    onFertig();
  }
</script>

<!-- Rueckmeldung 2026-09-08: der Kopf traegt den Kaffeenamen, nicht die
     Gattung. Vorher stand "Shot loggen" in 26/600 ueber dem Namen in
     20/400 — das nichtssagende Wort war das groesste im Bild. Fehlt der
     Kaffee (Nichtgefunden-Fall), bleibt die Aufgabe als Titel. -->
<!-- Rückmeldung 2026-09-19: der Chat-Link (Profil.chatLink) soll bis zum
     Ende des Bezugs erreichbar bleiben, nicht nur auf dem Profilblatt. -->
<Kopfzeile titel={kaffee?.name ?? 'Shot loggen'} {onZurueck} gross={!!kaffee}>
  {#snippet aktion()}
    {#if profil?.chatLink}<ChatKnopf href={profil.chatLink} />{/if}
  {/snippet}
</Kopfzeile>

{#if !profil || !kaffee}
  <p class="hinweis">Rezept nicht gefunden.</p>
{:else if phase === 'schreibfehler'}
  <p class="fehler-titel">Nicht gespeichert</p>
  <p class="hinweis">{schreibFehlerText}</p>
  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={nochmalSpeichern}>nochmal speichern</Knopf>
    <Knopf stufe="still" onKlick={shotVerwerfen}>Shot verwerfen</Knopf>
  </div>
{:else if phase === 'keineCharge'}
  <p class="fehler-titel">Nicht gespeichert</p>
  <p class="hinweis">Zu {kaffee.name} gibt es noch keine Packung — jeder Shot zählt auf eine. Lege sie an, dann geht es hier weiter.</p>
  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={onChargeAnlegen}>Packung anlegen</Knopf>
    <Knopf stufe="still" onKlick={shotVerwerfen}>Shot verwerfen</Knopf>
  </div>
{:else if phase === 'diagnose'}
  <p class="frage-titel">Was stört?</p>
  <p class="hinweis">Bleibt am Shot stehen, auch ohne Auswahl — „fertig" reicht.</p>

  <Chips
    gruppen={chipGruppen}
    onAenderung={(befunde) => (diagnoseBefunde = befunde)}
    onFreitext={(text) => (diagnoseFreitext = text)}
  />

  {#if diagnoseErgebnis && !diagnoseUnterdrueckt}
    <div class="diagnose-vorschlag">
      <Vorschlag
        diagnose={fuerMuehle(diagnoseErgebnis.diagnose, muehle?.skala.typ)}
        empfehlung={fuerMuehle(diagnoseErgebnis.empfehlungstext, muehle?.skala.typ)}
        herkunft={diagnoseErgebnis.geschaetzt ? 'geschätzt aus Einzelbefund' : undefined}
        start={ausserhalbMessreihe ? 'fehlt' : 'offen'}
        begruendungFehlt={ausserhalbMessreihe}
        onUebernehmen={() => void diagnoseAbschliessen(true)}
        onSpaeter={() => void diagnoseAbschliessen(false)}
      />
    </div>
  {:else if diagnoseErgebnis && diagnoseUnterdrueckt}
    <!-- K68/K76 — es GIBT eine passende Regel, sie wurde aber schon beim
         letzten Mal gezeigt und nicht uebernommen; sie kehrt erst zurueck,
         wenn zwei aufeinanderfolgende Shots denselben Befund zeigen. Ohne
         diesen Satz sah das aus wie eine Sackgasse: Chips ausgewaehlt,
         nichts passiert. -->
    <p class="hinweis">Diese Diagnose kam beim letzten Mal schon — sie erscheint erst wieder, wenn sich der Befund beim nächsten Shot wiederholt.</p>
  {:else if diagnoseBefunde.length > 0}
    <!-- Kein REGELN-Eintrag passt zu genau dieser Kombination — laut Konzept
         (docs/konzept.md:459) bewusst keine erzwungene Diagnose. Ohne diesen
         Satz blieb unklar, ob die App das ueberhaupt gesehen hat. -->
    <p class="hinweis">Zu dieser Auswahl gibt es noch keinen Vorschlag. Die Befunde bleiben trotzdem am Shot.</p>
  {/if}

  {#if !diagnoseErgebnis || diagnoseUnterdrueckt || ausserhalbMessreihe}
    <div class="knopfreihe">
      <Knopf stufe="primaer" onKlick={() => void diagnoseAbschliessen(false)}>fertig</Knopf>
    </div>
  {/if}
{:else if phase === 'alltagskorrektur' && mgAbweichung}
  <p class="frage-titel">
    {mahlText(mgAbweichung.neu, muehle?.skala, true)} statt {mahlText(mgAbweichung.alt, muehle?.skala)} — und er war sehr gut.
  </p>
  <p class="frage">Als neuen Ausgangswert übernehmen?</p>
  <!-- K12: eine Rezepturaenderung wird nie vorbelegt — deshalb kein
       VorbelegteFrage.svelte (deren "anteil" echte Ranking-Fenster-Bedeutung
       hat, die es fuer diese Einzelentscheidung nicht gibt), sondern zwei
       gleichwertig anklickbare Knoepfe, nur mit Knopf-Hierarchie (Regel 3),
       ohne Default-Auswahl. -->
  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={() => alltagskorrekturAntwort(true)}>Ja</Knopf>
    <Knopf stufe="still" onKlick={() => alltagskorrekturAntwort(false)}>Nein</Knopf>
  </div>
{:else}
  <p class="setup">{bestand.rezeptName(profil)}</p>

  {#if chargenHinweisText}
    <p class="hinweis charge-hinweis">{chargenHinweisText}</p>
  {/if}
  {#if driftHinweisText}
    <p class="hinweis charge-hinweis">{driftHinweisText}</p>
  {/if}

  <!-- Vor den Einstellwerten, nicht danach: man liest den Plan, bevor man
       zu giessen anfaengt, nicht danach (K7 "Der Gussplan ist im
       Zubereitungsweg erreichbar, aber nur ansehbar"). -->
  {#if bruehgeraet?.typ === 'pourover' && gussplan}
    <div class="gussplan-block">
      <Gussplanansicht bausteine={gussplan.bausteine} lesart={gussplan.lesart} />
    </div>
  {/if}

  <div class="eingestellt">
    <h2>Parameter</h2>
    <div class="parameter-raster">
      <Parameterkachel symbol="input" label="Input" wert={input} einheit="g" onAendern={(w) => (input = w)} />
      <Parameterkachel
        symbol="mahlgrad"
        label={mahlLabel(muehle?.skala.typ)}
        wert={mg}
        einheit={muehle?.skala.typ === 'klicks' ? 'Klicks' : undefined}
        onAendern={(w) => (mg = w)}
      />
      {#if muehle?.rpmEinstellbar}
        <Parameterkachel symbol="drehzahl" label="Drehzahl" wert={rpm ?? ''} einheit="rpm" onAendern={(w) => (rpm = w)} />
      {/if}
      {#if bruehgeraet?.ktEinstellbar}
        <Parameterkachel symbol="kessel" label="Kessel" wert={kt ?? ''} einheit="°C" onAendern={(w) => (kt = w)} />
      {/if}
    </div>
  </div>

  <!-- Spielraum-Zuordnung Zeit/Durchlaufzeit gefolgt der Profilblatt-Logik
       (Profilblatt.svelte, Ziel-Parameterkacheln): welches Spielraum-Feld
       gilt, haengt am Fuehrungswert des Bruehgeraets (K7), nicht am
       Wortlaut "Zeit" allein
       — vorher waren Preinfusion und Zeit vertauscht (Preinfusion bekam
       spielraum.zeit, was als Naeherung passt, weil es keinen eigenen
       Preinfusion-Spielraum gibt; Zeit bekam faelschlich spielraum.durchlaufzeit,
       auch bei Espresso-Geraeten ohne Durchlaufzeit-Fuehrungswert). -->
  <IstGegenZiel
    titel="Ziel"
    zeilen={istZeilen.map((z) => z.zeile)}
    onAenderung={(werte) => {
      const neu: Partial<Record<IstZeileKey, number>> = {};
      istZeilen.forEach((z, i) => (neu[z.key] = werte[i]));
      istWerte = neu;
    }}
  />

  <div class="urteil-block">
    <p class="frage-objekt">Wie war er?</p>
    <Urteil onWahl={(stufe) => void urteilGewaehlt(stufe)} />
  </div>
{/if}

<style>
  /* Objektname (Handoff 3.2: 20-21/400/-.01em) statt Screentitel-Groesse —
     der Kaffeename ist hier Inhalt, keine Ueberschrift mit Rueckweg
  .setup {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r4);
  }
  /* Einzige erlaubte Abweichung vom globalen h2 (tokens.css): dieser
     Gruppenkopf steht direkt unter der Kopfzeile und braucht deshalb
     keinen Abstand nach oben. Die uebrigen sechs Eigenschaften waren
     eine wortgleiche Kopie und sind entfallen. */
  h2 {
    margin-top: 0;
  }
  .gussplan-block {
    margin-bottom: var(--r4);
  }
  .eingestellt {
    margin-bottom: var(--r4);
  }
  .urteil-block {
    margin-top: var(--r5);
  }
  .diagnose-vorschlag {
    margin-top: var(--r5);
  }
  .charge-hinweis {
    margin: 0 0 var(--r4);
  }
  .frage {
    font-size: var(--fs-satz);
    color: var(--satz);
    margin: 0 0 var(--r3);
  }
  /* "Wie war er?" ist der Objektname-Prompt der Handoff-Referenz C3
     (20/400/-.01em), keine Meta-Rueckfrage wie die uebrigen .frage-Zeilen. */
  .frage-objekt {
    font-size: var(--fs-objekt);
    letter-spacing: -0.01em;
    color: var(--tinte);
    margin: 0 0 var(--r3);
  }
  .frage-titel {
    font-size: var(--fs-urteil);
    color: var(--tinte);
    margin: 0 0 var(--r2);
  }
  .fehler-titel {
    font-size: var(--fs-urteil);
    color: var(--kritisch);
    margin: 0 0 var(--r2);
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-satz);
  }
  .knopfreihe {
    display: flex;
    gap: var(--r3);
    margin-top: var(--r4);
  }
</style>
