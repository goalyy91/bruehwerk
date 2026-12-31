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
  import { quittieren, sternUmschalten } from '../shotAktionen';
  import SternKnopf from '../../muster/SternKnopf.svelte';
  import { hatStern } from '../../domain/tasting';
  import { aufStufe } from '../../domain/mahlskala';
  import { fuerMuehle, mahlLabel, mahlText } from '../../domain/rezept';
  import { neueId } from '../../daten/id';
  import { istAusErfassung } from '../../domain/erfassung';
  import { bildeMessreihe } from '../../domain/messreihe';
  import type { Befund } from '../../domain/diagnose';
  import { dialinSitzt, warumZeile, type Werte } from '../../domain/ki/dialin';
  import type { KiParameter } from '../../domain/ki/antworten';
  import {
    dialinFragtAutomatisch,
    offenerVorschlag,
    uebernommenerVorschlag,
    type DialinErgebnis,
  } from '../ki.svelte';
  import DialinBlatt from './DialinBlatt.svelte';
  import { driftHinweis } from '../../domain/drift';
  import { getraenkZumShot } from '../../domain/getrunken';
  import { getrunken, ichId, neuePackungHinweis } from '../vorschlag';
  import Auswahlchips from '../../muster/Auswahlchips.svelte';
  import IstGegenZiel, { type IstGegenZielZeile } from '../../muster/IstGegenZiel.svelte';
  import Parameterkachel from '../../muster/Parameterkachel.svelte';
  import Urteil from '../../muster/Urteil.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { untereAktion } from '../../muster/untereAktion';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import ChatKnopf from '../../muster/ChatKnopf.svelte';
  import Chips from '../../muster/Chips.svelte';
  import Gussplanansicht from '../../muster/Gussplanansicht.svelte';
  import type { Shot, Urteil as UrteilTyp } from '../../daten/schema';

  // UX-Korrekturrunde (Regel 12): Kopfzeile setzt jeder Bildschirm selbst
  // statt Rahmen.svelte sie von aussen aufsetzt (siehe Musterblatt.svelte).
  let {
    profilId,
    getraenkId,
    onZurueck,
    onFertig,
    onChargeAnlegen,
  }: { profilId: string; /** E7: aus Start oder Schnellweg; über den Kaffee kommt keines mit. */ getraenkId?: string; onZurueck: () => void; onFertig: () => void; onChargeAnlegen: () => void } = $props();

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
  let temperatur = $state<number | undefined>(undefined);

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
    werteAusZiel(profil);
  });

  function werteAusZiel(p: NonNullable<typeof profil>) {
    input = p.ziel.input;
    mg = p.ziel.mg;
    rpm = p.ziel.rpm;
    kt = p.ziel.kt;
    temperatur = p.ziel.temperatur;
  }

  // E4: welche gemessenen Zeilen jemand angefasst hat (IstGegenZiel meldet es mit).
  let istBeruehrt = $state<Partial<Record<IstZeileKey, boolean>>>({});

  type Phase =
    | 'eingabe'
    | 'schreibfehler'
    | 'keineCharge'
    | 'diagnose'
    | 'vorschlagAngebot'
    | 'alltagskorrektur'
    | 'dialinEnde'
    | 'fertig';
  let phase = $state<Phase>('eingabe');
  let schreibFehlerText = $state('');
  let entwurf = $state<Shot | undefined>(undefined);
  let mgAbweichung = $state<{ alt: number; neu: number } | undefined>(undefined);

  // E7, Punkt 1: welches Getränk wird das? Aus Start und Schnellweg steht es
  // fest. Über den Kaffee gibt es entweder nur eines, das passt, oder
  // freiwillige Chips — vorbelegt höchstens nach der 60-%-Regel (K25).
  const passendeGetraenke = $derived(bruehgeraet ? bestand.getraenke.filter((g) => g.aktiv && g.zubereitung === bruehgeraet.typ) : []);
  const zumShot = $derived(getraenkZumShot(passendeGetraenke, getrunken().filter((g) => g.personId === ichId())));
  /** `null` heißt ausdrücklich abgewählt. */
  let getraenkGewaehlt = $state<string | null | undefined>(undefined);
  const getraenkAmShot = $derived(getraenkId ?? zumShot.fest ?? (getraenkGewaehlt === undefined ? zumShot.vorschlag : (getraenkGewaehlt ?? undefined)));
  const getraenkFragen = $derived(!getraenkId && !zumShot.fest && passendeGetraenke.length > 1);

  // E7, Punkt 6, Stufe 1 — neue Packung, VOR dem Bezug. Reine Anzeige: die
  // App erinnert, das Rezept ändert sich dadurch nie.
  const profilShots = $derived(bestand.shots.filter((s) => s.profilId === profilId));
  const neuePackungText = $derived(profil ? neuePackungHinweis(profil) : undefined);

  // Drift (siebte Regelzeile) — seit Audit F-08 erst nach zwei schnellen
  // Shots in Folge, nie nach einem Stern (frueher "sehr gut"), und nicht mehr als eigener Schritt
  // mit Pflicht-Tap nach dem Loggen: der Hinweis steht wie der zur neuen
  // Packung vor dem naechsten Bezug, also genau dort, wo man den
  // Mahlgrad einstellt.
  const driftHinweisText = $derived.by(() => {
    // Auf einer neuen Packung sagen die Zeiten der alten nichts mehr.
    if (!profil || neuePackungText) return undefined;
    const durchlaufzeit = bruehgeraet?.fuehrungswert === 'durchlaufzeit';
    const chronologisch = [...profilShots].sort((a, b) => a.ts - b.ts).map((s) => ({ zeit: s.ist.zeit, urteil: s.urteil, stern: s.stern }));
    return driftHinweis(chronologisch, profil.ziel.zeit, durchlaufzeit ? 'durchlaufzeit' : 'zeit', profil.spielraum);
  });

  // „Was war los?“ (nur bei „Daneben“) — Chips melden ihre Auswahl per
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

  // E4, Lastenheft 4.1 — der Vorschlag kommt im Blatt (DialinBlatt.svelte),
  // von der KI oder als Rueckfall vom Regelwerk (bereiche/ki.svelte.ts).
  let blattOffen = $state(false);
  let blattShot = $state<Shot | undefined>(undefined);
  let blattVorhanden = $state<DialinErgebnis | undefined>(undefined);
  let blattZumAbschluss = false;

  // Ein offener Vorschlag vom letzten Shot steht oben (Lastenheft 4.1, Punkt 7).
  const offen = $derived(phase === 'eingabe' ? offenerVorschlag(profilId) : undefined);
  // Nach „Übernehmen“: „aus Vorschlag“ an den Werten und die Warum-Zeile.
  const ausVorschlag = $derived(phase === 'eingabe' ? uebernommenerVorschlag(profilId) : undefined);
  const ausVorschlagParameter = $derived(new Set(ausVorschlag?.vorschlag.aenderungen.map((a) => a.parameter) ?? []));
  const warum = $derived.by(() => {
    if (!ausVorschlag) return undefined;
    const s = ausVorschlag.shot;
    const symptom = (id: string) => bestand.symptome.find((x) => x.id === id)?.label ?? id;
    return warumZeile(
      {
        ist: s.ist as Werte,
        befunde: s.befunde.map((b) => ({ label: symptom(b.symptomId) })),
        zeitVorausgefuellt: s.vorausgefuellt?.includes('zeit'),
      },
      ausVorschlag.vorschlag,
      muehle?.skala,
      bruehgeraet?.fuehrungswert === 'durchlaufzeit',
    );
  });
  function marke(p: KiParameter): string | undefined {
    return ausVorschlagParameter.has(p) ? 'aus Vorschlag' : undefined;
  }

  function offenenVorschlagAnsehen() {
    if (!offen) return;
    blattShot = offen.shot;
    blattVorhanden = { art: 'vorschlag', vorschlag: offen.vorschlag, modell: offen.shot.vorschlag?.modell };
    blattZumAbschluss = false;
    blattOffen = true;
  }

  /** „Fertig“ unter „Was war los?“: Befunde an den Shot, dann je nach Rezept fragen oder anbieten. */
  async function wasWarLosFertig() {
    if (!entwurf || !profil) return;
    if (!bestand.shots.some((s) => s.id === entwurf!.id)) return; // inzwischen zurueckgenommen
    const aktualisiert: Shot = { ...entwurf, befunde: diagnoseBefunde, freitext: diagnoseFreitext.trim() || undefined };
    try {
      await schreiben('shot', aktualisiert);
    } catch (fehler) {
      schreibFehlerText = fehler instanceof Error ? fehler.message : String(fehler);
      phase = 'schreibfehler';
      return;
    }
    entwurf = aktualisiert;
    if (dialinFragtAutomatisch(profil, aktualisiert)) vorschlagHolen();
    else phase = 'vorschlagAngebot';
  }

  function vorschlagHolen() {
    if (!entwurf) return;
    blattShot = bestand.shots.find((s) => s.id === entwurf!.id) ?? entwurf;
    blattVorhanden = undefined;
    blattZumAbschluss = true;
    blattOffen = true;
  }

  function blattEnde(entscheidung: 'uebernommen' | 'abgelehnt' | 'spaeter') {
    if (!blattZumAbschluss) {
      // Offener Vorschlag vom letzten Shot: weiter auf der Eingabe, mit den
      // uebernommenen Werten in den Feldern.
      if (entscheidung === 'uebernommen' && profil) werteAusZiel(profil);
      return;
    }
    abschliessen();
  }

  function abschliessen() {
    phase = 'fertig';
    onFertig();
  }

  /** Der eben geschriebene Shot, frisch aus dem Bestand (Stern, Befunde). */
  const gespeichert = $derived(entwurf ? bestand.shots.find((x) => x.id === entwurf!.id) : undefined);

  async function urteilGewaehlt(stufe: 'daneben' | 'okay') {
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
      ist: istAusErfassung({ input, mg, rpm, kt, temperatur }, istWerte, profil.ziel),
      istHerkunft: {},
      // E4: welche gemessenen Werte unberuehrt im Feld standen — der
      // Dial-in-Vorschlag liest sie nicht als Messung.
      vorausgefuellt: istZeilen.filter((z) => !istBeruehrt[z.key]).map((z) => z.key),
      portionen: 1,
      urteil,
      befunde: [],
      ...(getraenkAmShot ? { getraenkId: getraenkAmShot } : {}),
    };
    entwurf = shot;
    await schreibversuch(shot);
  }

  async function schreibversuch(shot: Shot) {
    try {
      await schreiben('shot', shot);
      // E3 / F-16: Quittung mit Rueckgaengig, egal wie es danach weitergeht.
      // Wer zuruecknimmt, waehrend „Was war los?“ oder eine Frage noch
      // offen ist, landet wieder auf der Eingabe — nichts schreibt den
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
        diagnoseBefunde = [];
        diagnoseFreitext = '';
        phase = 'diagnose';
        return;
      }
      if (!profil) return abschliessen();

      // E4, Lastenheft 2: zwei Shots in Folge „Passt“ und im Spielraum →
      // „Sitzt. Als Ausgangswert behalten?“ — nur im Dial-in, keine KI.
      const sitzt = dialinSitzt(
        bestand.shots.filter((s) => s.profilId === profil.id),
        { ziel: profil.ziel as Werte, spielraum: profil.spielraum, modus: profil.modus },
        bruehgeraet?.fuehrungswert,
        profil.dialinEndeAb,
      );
      if (sitzt) {
        phase = 'dialinEnde';
        return;
      }
      if (mg !== profil.ziel.mg) {
        // K12 — Alltagskorrektur: Mahlgrad bewusst verstellt und es passt.
        // Ausdruecklich ohne Vorbelegung. Bis E4 nur nach „sehr gut“.
        mgAbweichung = { alt: profil.ziel.mg, neu: mg };
        phase = 'alltagskorrektur';
      } else {
        abschliessen();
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
    abschliessen();
  }

  /**
   * „Eingestellt“: die Werte dieses Shots werden Ausgangswert, das Rezept
   * verlaesst den Dial-in. „Weiter einstellen“: es bleibt im Dial-in, und
   * die Frage zaehlt erst Shots nach diesem.
   */
  async function dialinEndeAntwort(eingestellt: boolean) {
    if (!profil || !entwurf) return abschliessen();
    const s = entwurf;
    try {
      if (eingestellt) {
        const ziel = { ...profil.ziel, input: s.ist.input, mg: s.ist.mg, rpm: s.ist.rpm ?? profil.ziel.rpm, kt: s.ist.kt ?? profil.ziel.kt, temperatur: s.ist.temperatur ?? profil.ziel.temperatur };
        await schreiben('profil', { ...profil, ziel, modus: 'eingefahren', dialinEndeAb: s.ts, zielHerkunft: undefined });
      } else {
        await schreiben('profil', { ...profil, dialinEndeAb: s.ts });
      }
    } catch {
      // wie bei der Alltagskorrektur: der Shot ist geloggt, die Antwort laesst sich im Rezept nachholen
    }
    abschliessen();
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
    <!-- E5 (Lastenheft 3): nach „Passt“ der Stern oben rechts, solange
         dieser Bildschirm noch eine Frage stellt. -->
    {#if gespeichert && gespeichert.urteil === 'okay' && phase !== 'eingabe'}
      <SternKnopf an={hatStern(gespeichert)} onWahl={(an) => void sternUmschalten(gespeichert!.id, an)} />
    {/if}
  {/snippet}
</Kopfzeile>

{#if gespeichert && gespeichert.urteil === 'okay' && phase !== 'eingabe' && hatStern(gespeichert)}
  <p class="marke">★ Bester bisher</p>
{/if}

{#if !profil || !kaffee}
  <p class="hinweis">Rezept nicht gefunden.</p>
{:else if phase === 'schreibfehler'}
  <p class="fehler-titel">Nicht gespeichert</p>
  <p class="hinweis">{schreibFehlerText}</p>
  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={nochmalSpeichern}>Nochmal speichern</Knopf>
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
  <!-- E4, Lastenheft 6: „Was war los?“ statt „Was stört?“ — so fragt man am
       Tresen. Die Chips heissen im Code weiter Befunde/Auffaelligkeiten. -->
  <p class="frage-titel">Was war los?</p>
  <p class="hinweis">Bleibt am Shot, auch ohne Auswahl.</p>

  <Chips
    gruppen={chipGruppen}
    onAenderung={(befunde) => (diagnoseBefunde = befunde)}
    onFreitext={(text) => (diagnoseFreitext = text)}
  />

  <!-- untereAktion: die Quittung darüber darf „Fertig“ nicht verdecken (E7). -->
  <div class="knopfreihe" use:untereAktion>
    <Knopf stufe="primaer" onKlick={() => void wasWarLosFertig()}>Fertig</Knopf>
  </div>
{:else if phase === 'vorschlagAngebot'}
  <!-- Rezept eingestellt (Standard): kein automatischer Vorschlag, nur auf Knopfdruck. -->
  <p class="frage-titel">Gespeichert.</p>
  <p class="hinweis">Soll ich mir die letzten Shots ansehen?</p>
  <div class="knopfreihe">
    <Knopf stufe="sekundaer" onKlick={vorschlagHolen}>Vorschlag holen</Knopf>
    <Knopf stufe="still" onKlick={abschliessen}>Fertig</Knopf>
  </div>
{:else if phase === 'dialinEnde'}
  <p class="frage-titel">Sitzt.</p>
  <p class="frage">Als Ausgangswert behalten?</p>
  <!-- K12: keine Vorbelegung, zwei gleichwertige Knöpfe. -->
  <div class="knopfreihe gleich">
    <Knopf stufe="sekundaer" onKlick={() => void dialinEndeAntwort(false)}>Weiter einstellen</Knopf>
    <Knopf stufe="sekundaer" onKlick={() => void dialinEndeAntwort(true)}>Eingestellt</Knopf>
  </div>
{:else if phase === 'alltagskorrektur' && mgAbweichung}
  <p class="frage-titel">
    {mahlText(mgAbweichung.neu, muehle?.skala, true)} statt {mahlText(mgAbweichung.alt, muehle?.skala)} — und er passt.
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

  {#if offen}
    <!-- Lastenheft 4.1, Punkt 7: der offene Vorschlag vom letzten Shot steht oben. -->
    <button type="button" class="offener-vorschlag" onclick={offenenVorschlagAnsehen}>
      <span class="ov-meta">Vorschlag vom letzten Shot</span>
      <span class="ov-satz">{fuerMuehle(offen.vorschlag.diagnose, muehle?.skala.typ)}</span>
    </button>
  {/if}
  {#if warum}
    <p class="hinweis warum">{warum}</p>
  {/if}

  {#if neuePackungText}
    <p class="hinweis charge-hinweis">{neuePackungText}</p>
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
      <Parameterkachel symbol="input" label="Input" wert={input} einheit="g" marke={marke('input')} onAendern={(w) => (input = w)} />
      <Parameterkachel
        symbol="mahlgrad"
        label={mahlLabel(muehle?.skala.typ)}
        wert={mg}
        marke={marke('mg')}
        format={(w) => mahlText(w, muehle?.skala)}
        runden={(w) => aufStufe(w, muehle?.skala)}
        onAendern={(w) => (mg = w)}
      />
      {#if muehle?.rpmEinstellbar}
        <Parameterkachel symbol="drehzahl" label="Drehzahl" wert={rpm ?? ''} einheit="rpm" marke={marke('rpm')} onAendern={(w) => (rpm = w)} />
      {/if}
      {#if bruehgeraet?.ktEinstellbar}
        <Parameterkachel symbol="kessel" label="Kessel" wert={kt ?? ''} einheit="°C" marke={marke('kt')} onAendern={(w) => (kt = w)} />
      {/if}
      {#if bruehgeraet?.typ === 'pourover'}
        <Parameterkachel symbol="kessel" label="Temperatur" wert={temperatur ?? ''} einheit="°C" onAendern={(w) => (temperatur = w)} />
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
    onAenderung={(werte, beruehrt) => {
      const neu: Partial<Record<IstZeileKey, number>> = {};
      const angefasst: Partial<Record<IstZeileKey, boolean>> = {};
      istZeilen.forEach((z, i) => {
        neu[z.key] = werte[i];
        angefasst[z.key] = beruehrt[i] ?? false;
      });
      istWerte = neu;
      istBeruehrt = angefasst;
    }}
  />

  {#if getraenkFragen}
    <div class="getraenk">
      <h2>Getränk</h2>
      <Auswahlchips
        name="Getränk"
        optionen={passendeGetraenke.map((g) => ({ wert: g.id, label: g.name }))}
        gewaehlt={getraenkAmShot ? [getraenkAmShot] : []}
        onWahl={(w) => (getraenkGewaehlt = w[0] ?? null)}
      />
    </div>
  {/if}

  <div class="urteil-block">
    <p class="frage-objekt">Wie war er?</p>
    <Urteil onWahl={(stufe) => void urteilGewaehlt(stufe)} />
  </div>
{/if}

{#if blattShot}
  <DialinBlatt bind:offen={blattOffen} shot={blattShot} vorhanden={blattVorhanden} onEnde={blattEnde} />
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
  .marke {
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    font-weight: var(--gw-stark);
    color: var(--akzent);
    margin: calc(var(--r5) * -1 + var(--r2)) 0 var(--r4);
  }
  .getraenk {
    margin-top: var(--r5);
  }
  .urteil-block {
    margin-top: var(--r5);
  }
  .offener-vorschlag {
    display: flex;
    flex-direction: column;
    gap: var(--r1);
    width: 100%;
    min-height: var(--tap);
    margin: 0 0 var(--r4);
    padding: var(--r3) var(--r4);
    text-align: left;
    background: var(--blatt);
    border: 1px solid var(--akzent);
    border-radius: var(--r-kachel);
    color: var(--tinte);
    cursor: pointer;
  }
  .ov-meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  .ov-satz {
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
  }
  .warum {
    margin: 0 0 var(--r4);
  }
  .knopfreihe.gleich {
    display: grid;
    grid-template-columns: 1fr 1fr;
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
