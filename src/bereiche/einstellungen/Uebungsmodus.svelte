<script lang="ts" module>
  /**
   * Übergabe über den Neu-Mount hinweg (Rahmen.svelte remountet bei jedem
   * Routenwechsel, auch 'uebung' → 'uebungLaufend'). Alles, was beim Start
   * einen Durchgang schreibt, findet die neue Instanz in der Datenbank
   * wieder (versucheWiederaufnahme). "Reverse üben" ohne Vorschlag legt aber
   * erst nach der Aromawahl einen Durchgang an — bis dahin gab es nichts
   * wiederzufinden, und die neue Instanz sprang sofort zurück auf die
   * Übersicht (Rückmeldung 08.11.2026, "Reverse üben" tat scheinbar nichts).
   * Wird beim ersten Lesen verbraucht.
   */
  let angeforderteAktivitaet: 'reverse' | 'frei' | undefined;
</script>

<script lang="ts">
  // Uebungsmodus — Aromapaket, Etappe 6 (Neubau nach Lastenheft, docs/konzept.md
  // "Übungsmodus"). Ersetzt die erste Fassung (offene Nummer vor der Antwort)
  // durch verdecktes Ziehen: die App legt zwölf Fläschchennummern fest — acht
  // abgefragt, vier Zusatzfläschchen —, du legst sie so bereit, dass du beim
  // Greifen nicht siehst, welches du erwischst, und tippst deine Antwort, bevor
  // du die Nummer abliest. Vier Phasen, ein Bildschirm: Übersicht → Bereitlegen
  // → Item (×8) → Ende. Kein neuer Screen/keine neue Route dafür — genau wie
  // die erste Fassung das Datenblatt-Overlay mit einem eigenen $state-Feld
  // gelöst hat, nicht mit einer zweiten Navigations-Ebene.
  //
  // Die Form je Item (Familie / Familie-dann-Aroma / freier Abruf) kommt aus
  // `item.formQuelleId` — dem Aroma an dieser Stelle von `durchgang.abgefragt`
  // — und dessen Stufe (`domain/uebung.ts::effektiverZustand`, zum
  // Planungszeitpunkt aufgelöst). Wichtig: **das ist keine Vorhersage, welches
  // Fläschchen gleich gezogen wird**, nur ein Mittel, überhaupt vorab eine
  // Form zeigen zu können. Bei einem echten blinden Griff aus zwölf
  // ununterscheidbaren Fläschchen ist es sogar der Regelfall, dass ein
  // *anderes* Aroma gezogen wird als das, dessen Stufe die Form geliefert hat
  // — nicht die Ausnahme. `domain/uebung.ts::werteAntwortAus` wertet deshalb
  // immer gegen das TATSÄCHLICHE, aufgedeckte Aroma aus, nie gegen die Quelle
  // der Form (siehe dort, Kopfkommentar zu `AntwortEingabe`).
  //
  // `unerwarteteNummer` ist etwas anderes als dieser Regelfall: es feuert nur,
  // wenn die abgelesene Nummer zu keinem der zwölf verdeckten Fläschchen
  // dieses Durchgangs gehört — ein echter, seltener Fehler beim Bereitlegen
  // (Lastenheft Abschnitt 10, Punkt 5), kein normales Ziehergebnis.
  //
  // Was während eines Items nie zu sehen ist: die Nummer des laufenden
  // Fläschchens (nur "3 von 8"), und die Antwort-/Nummernliste ist immer die
  // volle, unsortierte 60er-Liste — nie nur die zwölf dieses Durchgangs. Beides
  // würde den Kandidatenkreis verraten (CLAUDE.md, "Übungsmodus: verdecktes
  // Ziehen, keine offene Nummer").
  //
  // Aromapaket, Etappe 7: zwei weitere Durchgangsarten, eigene Phasen
  // ('kontrast'/'reverse'), beide von der Übersicht aus gestartet, `art` am
  // Durchgang entscheidet in `bereitgelegt()`, wohin es weitergeht.
  //
  // Kontrastdurchgang — die eine bewusste Ausnahme von "nie Namen vor der
  // Antwort": die App nennt vor dem Riechen beide Namen des Paares. Ohne das
  // wäre es nur ein zufällig auf zwei Fläschchen verengter freier Abruf, und
  // die eigentliche Leistung — zwei ähnliche Gerüche direkt gegeneinander
  // abwägen — fände nicht statt (CLAUDE.md, "Was nie sichtbar wird" im Plan-
  // Dokument dieses Umbaus). Eine einzige Zuordnungsfrage danach, nicht zwei
  // Einzelfragen — die zweite wäre nach der ersten durch Ausschluss geschenkt.
  // Seit Etappe 3 des Lern-Nachzugs: bis zu vier Paare je Durchgang, jedes
  // Paar für sich verdeckt; "durchgang starten" wählt selbst einen
  // Kontrastdurchgang, sobald ein Verwechslungspaar wieder dran ist — nie zwei
  // hintereinander (Nachzug 27.11.2026, domain/uebung.ts::waehleDurchgangsart).
  // Ein Paar bewegt keine Box, nur den Verwechslungszähler.
  //
  // Reverse — ungescort, ohne jede Wirkung auf Box/Fälligkeit: kein Aufruf
  // von `schreiben('uebung', …)` in reverseAufloesen(). Nicht blind: du
  // suchst das Fläschchen gezielt (Name + Nummer stehen offen), das ist der
  // Witz der Übung.
  //
  // Bekannte Lücke: die harte Obergrenze von 12 Riechvorgängen
  // (domain/uebung.ts::RIECHGRENZE, inklusive Nachriechen) gilt hier nur je
  // einzelnem Durchgang (8 normal + bis zu 4 Nachriechen, 2 Kontrast,
  // 1 Reverse) — nicht kumulativ über mehrere hintereinander gestartete
  // Durchgänge einer Sitzung. Eine sitzungsweite Zählung bräuchte einen
  // eigenen Zustand über Durchgänge hinweg, den es bewusst noch nicht gibt.
  import { untrack } from 'svelte';
  import { zahl } from '../../domain/zahl';
  import { bestand, schreiben } from '../bestand.svelte';
  import { navigation } from '../navigation.svelte';
  import { neueId } from '../../daten/id';
  import { flaeschchenId } from '../../daten/aromen';
  import type { SammlungWert } from '../../daten/ablage';
  import {
    planeDurchgang,
    effektiverZustand,
    werteAntwortAus,
    nachriechenAngebracht,
    verwechslungspaare,
    werteKontrastAus,
    kontrastpaare,
    waehleDurchgangsart,
    frischeVerwechslungspaare,
    kontrastNachriechenAngebracht,
    type Kontrastpaar,
    reverseVorschlag,
    DURCHGANG_GROESSE,
    type AromaOption,
    type GesamtStand,
    type AntwortAuswertung,
    pruefeNummer,
    type NummernBefund,
  } from '../../domain/uebung';
  import { einfuehrungErlaubt } from '../../domain/leitner';
  import {
    zielfrequenzAbgleich,
    zuletztKennengelernt,
    sicherGelernt,
    durchgangsMinuten,
    fokusSatz,
    wochenfortschritt,
    verwechseltePaare,
  } from '../../domain/uebungsauswertung';
  import Wertkachel from '../../muster/Wertkachel.svelte';
  import WochenzielBlatt from './WochenzielBlatt.svelte';
  import { nummernAusKaffees } from '../../domain/kaffeebruecke';
  import { meilensteinSatz } from '../../domain/meilenstein';
  import { durchgangsRueckblick } from '../../domain/rueckblick';
  import { uebungsBegruessung } from '../../domain/begruessung';
  import { datenblattZu, type AromaDatenblatt } from '../../daten/aroma-datenblaetter';
  import { merkhilfeZu, BESCHREIBUNGSWOERTER } from '../../daten/aroma-merkhilfen';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import AuswahlListe from '../../muster/AuswahlListe.svelte';
  import Segment from '../../muster/Segment.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Einzelauswahl from '../../muster/Einzelauswahl.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Blattzeile from '../../muster/Blattzeile.svelte';
  import Kontextmenue from '../../muster/Kontextmenue.svelte';
  import Aromadatenblatt from '../aromen/Aromadatenblatt.svelte';

  let {
    aktiv,
    onZurueck,
    onOeffnenStatistik,
    onStatistikNachDurchgang,
    kontrastAnfrage = false,
    onKontrastAnfrageAngenommen,
  }: {
    /** true = eine Aktivität läuft gerade (Route 'uebungLaufend'), false = Übersicht (Route 'uebung'). */
    aktiv: boolean;
    onZurueck: () => void;
    onOeffnenStatistik: () => void;
    /**
     * Vom Ende einer Aktivität in die Statistik — ERSETZT die laufende
     * Aktivität im Verlauf, statt eine Ebene draufzulegen: der Durchgang ist
     * vorbei, das Zurück aus der Statistik führt deshalb auf die Übersicht
     * der Aromaschule, nicht noch einmal auf den Ende-Bildschirm.
     */
    onStatistikNachDurchgang: () => void;
    /** Wunsch aus der Statistik: "als Kontrast üben" — wird einmal angenommen und gestartet. */
    kontrastAnfrage?: boolean;
    onKontrastAnfrageAngenommen?: () => void;
  } = $props();

  // Der Uebungsmodus fragt Flaeschchennummern ab — das ergibt nur bei einem
  // Set mit vialNummern einen Sinn. Heute ohnehin nur AROMASET_LENEZ.
  const set = $derived(bestand.aromasets.find((a) => a.vialNummern));

  const alleAromen = $derived<AromaOption[]>(
    (set?.kategorien ?? []).flatMap((k) =>
      k.gruppen.flatMap((g) =>
        g.aromen
          .filter((a) => a.nummer !== undefined)
          .map((a) => ({
            id: a.id,
            label: a.label,
            nummer: a.nummer,
            kategorieId: k.id,
            verwandte: datenblattZu(a.nummer!)?.verwandte.map((v) => flaeschchenId(v.nummer)),
          })),
      ),
    ),
  );

  /** Die neun Familien in Kartenreihenfolge (Blumig zuerst, Süß zuletzt) — dieselbe Reihenfolge wie im Aromarad. */
  const familien = $derived((set?.kategorien ?? []).map((k) => ({ wert: k.id, label: k.label })));

  function familieVon(kategorieId: string | undefined): string {
    return familien.find((f) => f.wert === kategorieId)?.label ?? '';
  }

  function standVon(aromaId: string): GesamtStand | undefined {
    return bestand.uebungen.find((u) => u.setId === set?.id && u.aromaId === aromaId);
  }
  const staende = $derived(new Map(alleAromen.map((a) => [a.id, standVon(a.id)] as const)));
  // Ohne die (nicht vorhandenen) Eintraege — domain/uebung.ts erwartet eine
  // Map, die nur bekannte Staende traegt, und behandelt "kein Eintrag" schon
  // selbst wie "nie geuebt" (effektiverZustand). Ein Wert `undefined` UNTER
  // einem vorhandenen Schluessel waere etwas anderes als ein fehlender
  // Schluessel und muss deshalb hier herausgefiltert werden.
  const bekannteStaende = $derived(
    new Map([...staende].filter((eintrag): eintrag is [string, GesamtStand] => eintrag[1] !== undefined)),
  );

  // Alle 60, in ihrer natürlichen Nummernfolge, nie auf die zwölf des
  // Durchgangs verkürzt. Beim Auflösen wird die Nummer seit 15.11.2026
  // angetippt (Snippet `nummernraster`); die Liste trägt noch die Reverse-Wahl,
  // das Protokoll und das Raster selbst.
  const alleNachNummer = $derived([...alleAromen].sort((a, b) => (a.nummer ?? 0) - (b.nummer ?? 0)));
  // Nur die Nummer, kein Name (Lern-Nachzug Etappe 4): der Name erscheint
  // erst beim Auflösen. Sonst stünde er schon beim Nummer-Suchen da — und ein
  // neues Aroma ließe sich nicht mehr blind beschreiben.
  const nummernOptionen = $derived(alleNachNummer.map((a) => ({ wert: a.id, label: `Nr. ${a.nummer}` })));
  const namenOptionen = $derived(alleAromen.map((a) => ({ wert: a.id, label: a.label })));
  // Frei riechen: Nummer und Name offen — hier wird nichts abgefragt, also
  // auch nichts verraten. Suchbar nach beidem.
  const freiOptionen = $derived(alleNachNummer.map((a) => ({ wert: a.id, label: `${a.nummer} · ${a.label}` })));

  // ---- Übersicht: Kennzahl-Kacheln statt roher Boxenliste --------------
  // (Livebetrieb-Rückmeldung: "Boxen ohne Namen" sagen niemandem etwas, der
  // die interne Leitner-Mechanik nicht kennt — und die Zahl, die die
  // "durchgang starten"-Entscheidung tragen würde, stand dort ohnehin nicht;
  // die App mischt beim Start automatisch aus fälligen, neuen und nötigenfalls
  // auch nicht-fälligen Aromen, die genaue Verteilung ändert daran nichts.)
  // Die volle Fünf-Boxen-Aufschlüsselung steht jetzt auf der Statistik-Seite
  // (UebungsAuswertung.svelte) — "wichtig manchmal", nicht auf den ersten
  // Blick. Hier stattdessen dasselbe Muster wie die Bar-Kennzahl-Kacheln
  // (domain/hinweise.ts::Kennzahl + waehleKennzahlen): zwei zufällig aus
  // einem Pool ehrlicher Fakten gezogen, einmal je Aufruf der Übersicht.

  let uebersichtJetzt = $state(Date.now());
  $effect(() => {
    if (!aktiv) uebersichtJetzt = Date.now();
  });

  const zustaende = $derived(alleAromen.map((a) => effektiverZustand(staende.get(a.id), uebersichtJetzt)));
  const eingefuehrteZustaende = $derived(zustaende.filter((z) => z.eingefuehrt));
  const sperreAktiv = $derived(!einfuehrungErlaubt(eingefuehrteZustaende.filter((z) => !z.zaeh).map((z) => z.box)));



  // Begrüßung analog zur Bar (domain/begruessung.ts::uebungsBegruessung) —
  // Livebetrieb-Rückmeldung: die Übersicht hatte keinen Kopf, der Raum
  // beansprucht. Gezogen im selben Effekt wie die Kennzahlen, nicht als
  // eigener Top-Level-`const` wie bei der Bar: dort remountet die Komponente
  // bei jeder Rückkehr komplett, hier teilen sich Übersicht und laufende
  // Aktivität dieselbe Komponente über den `aktiv`-Umschalter.
  let begruessungsText = $state<{ label?: string; satz: string }>({ satz: '' });

  // Reverse-Vorschlag (Julians Idee): ein zufällig gezogenes Aroma aus der
  // niedrigsten Box unter den eingeführten — "damit tust du dich schwer".
  // Zusätzlich zum bestehenden "reverse üben"-Knopf, nicht statt ihm.
  let reverseVorschlagOption = $state<AromaOption | undefined>(undefined);

  // Zielfrequenz-Hinweis, zurückgeholt von der Statistik-Seite auf die
  // Übersicht: domain/uebungsauswertung.ts::zielfrequenzAbgleich ist laut
  // eigenem Kopfkommentar "ausschließlich für den Hinweis auf der
  // Übersicht" gedacht — er schlägt vor, das Ziel zu senken, nicht mehr zu
  // üben, und erscheint erst nach einigen Wochen Geschichte.
  let zielfrequenzHinweis = $state<string | undefined>(undefined);

  $effect(() => {
    if (aktiv || !set) return;
    untrack(() => {
      const jetzt = Date.now();
      const eigeneDurchgaenge = bestand.uebungsdurchgaenge.filter((d) => d.setId === set.id);
      // Backlog 2026-09-14: nur tatsaechlich beendete "normal"-Durchgaenge
      // zaehlen fuer Kennzahl/Zielabgleich — sonst verfaelscht ein
      // abgebrochener oder noch laufender Durchgang die Zaehlbasis. Dieselbe
      // Filterung wie UebungsAuswertung.svelte::durchgaengeBegonnenAm.
      const durchgaengeBegonnenAm = eigeneDurchgaenge
        .filter((d) => d.art === 'normal' && d.status === 'abgeschlossen')
        .map((d) => d.begonnenAm);
      const zielProWoche = bestand.einstellungen?.uebungZielProWoche;

      const kuerzlichAbgeschlossen = eigeneDurchgaenge.some(
        (d) => d.status === 'abgeschlossen' && d.abgeschlossenAm !== undefined && jetzt - d.abgeschlossenAm < 15 * 60_000,
      );
      begruessungsText = uebungsBegruessung(new Date(jetzt), {
        geradeAbgeschlossen: kuerzlichAbgeschlossen,
        nochNichtsEingefuehrt: eingefuehrteZustaende.length === 0,
      });

      reverseVorschlagOption = reverseVorschlag(alleAromen, bekannteStaende, jetzt);

      const abgleich = zielProWoche ? zielfrequenzAbgleich(zielProWoche, durchgaengeBegonnenAm, jetzt) : undefined;
      zielfrequenzHinweis =
        abgleich?.weichtAb && zielProWoche
          ? `Faktisch ${zahl(abgleich.faktischProWoche, { stellen: 1, fest: true })}× pro Woche statt ${zielProWoche}× — Ziel anpassen?`
          : undefined;
    });
  });

  // Das am staerksten dokumentierte Verwechslungspaar, wenn eins die Schwelle
  // erreicht — die Grundlage fuer das Kontrastdurchgang-Angebot auf der
  // Uebersicht (Lastenheft Abschnitt 8).
  const zuletztKennengelerntOption = $derived.by(() => {
    if (!set) return undefined;
    const id = zuletztKennengelernt(bestand.uebungsantworten.filter((a) => a.setId === set!.id));
    return id ? alleAromen.find((a) => a.id === id) : undefined;
  });

  const kontrastKandidat = $derived(verwechslungspaare(bekannteStaende)[0]);
  const kontrastKandidatLabelA = $derived(alleAromen.find((a) => a.id === kontrastKandidat?.aId)?.label ?? '');
  const kontrastKandidatLabelB = $derived(alleAromen.find((a) => a.id === kontrastKandidat?.bId)?.label ?? '');

  // ---- Kopf (E5, Lastenheft 4.4) ---------------------------------------------
  /**
   * Eine Zeile über dem Titel: der Begrüßungssatz, der die Tageszeit schon
   * trägt („Spät dran — auch die Nase braucht Ruhe.“). Nur ohne Satz das
   * Tageszeit-Wort allein — beides zusammen ergab zwei Gedankenstriche.
   */
  const tageszeitZeile = $derived(begruessungsText.satz || begruessungsText.label || '');
  const sicherAnzahl = $derived(sicherGelernt(eingefuehrteZustaende));
  const fokus = $derived(
    fokusSatz({
      wiederDran: eingefuehrteZustaende.filter((z) => z.faellig <= uebersichtJetzt).length,
      neuErlaubt: !sperreAktiv,
      eingefuehrt: eingefuehrteZustaende.length,
    }),
  );
  const wocheZiel = $derived(bestand.einstellungen?.uebungZielProWoche);
  const wocheAnzahl = $derived(
    set
      ? wochenfortschritt(
          wocheZiel ?? 0,
          bestand.uebungsdurchgaenge
            .filter((d) => d.setId === set!.id && d.art === 'normal' && d.status === 'abgeschlossen')
            .map((d) => d.begonnenAm),
          uebersichtJetzt,
        ).anzahl
      : 0,
  );
  /** Häufigstes verwechseltes Paar; ohne Paar entfällt die Kachel. */
  const verwechseltKachel = $derived.by(() => {
    if (!set) return undefined;
    const paar = verwechseltePaare(bestand.uebungsantworten.filter((a) => a.setId === set!.id))[0];
    if (!paar || paar.anzahl < 2) return undefined;
    const a = alleAromen.find((x) => x.id === paar.aId)?.label;
    const b = alleAromen.find((x) => x.id === paar.bId)?.label;
    return a && b ? `${a} ↔ ${b}` : undefined;
  });
  let wochenzielOffen = $state(false);

  // ---- Phasen: Übersicht → Bereitlegen → Item (×8) / Kontrast / Reverse → Ende

  // 'uebersicht' gehört nicht mehr dazu — das ist jetzt `!aktiv` (Route
  // 'uebung'), keine Phase mehr. Startwert ohne Bedeutung: gerendert wird
  // er erst, sobald `aktiv` wahr ist, und dann setzt genau der Weg dorthin
  // (Start-Funktion oder versucheWiederaufnahme()) ihn ohnehin neu.
  type Phase = 'bereitlegen' | 'item' | 'kontrast' | 'reverse' | 'frei' | 'ende';
  let phase = $state<Phase>('bereitlegen');
  let durchgang = $state<SammlungWert['uebungsdurchgang'] | undefined>(undefined);
  let index = $state(0);
  let fehler = $state('');
  let datenblatt = $state<AromaDatenblatt | undefined>(undefined);

  /**
   * Höchstens ein laufender Durchgang je Set — ein alter, nie beendeter
   * (vor "abbrechen" weiter unten der Normalfall bei jedem Verlassen
   * mitten drin) wird beim Start eines neuen automatisch mitbeendet, statt
   * liegen zu bleiben und irgendwann zufällig statt des neuen gefunden zu
   * werden (`db.getAll` liefert nach UUID-Schlüssel, nicht nach Zeit —
   * siehe versucheWiederaufnahme() weiter unten).
   */
  async function alteLaufendeDurchgaengeAufraeumen() {
    if (!set) return;
    const alte = bestand.uebungsdurchgaenge.filter(
      (d) => d.setId === set!.id && (d.status === 'bereitlegen' || d.status === 'laufend'),
    );
    for (const alt of alte) {
      await schreiben('uebungsdurchgang', { ...alt, status: 'abgebrochen', abgeschlossenAm: Date.now() });
    }
  }

  async function durchgangStarten() {
    if (!set) return;
    // Kontrast nach Zustand (Nachzug 27.11.2026): sobald ein Verwechslungs-
    // paar wieder dran ist, nie zwei Kontraste hintereinander
    // (domain/uebung.ts::frischeVerwechslungspaare, waehleDurchgangsart).
    const frisch = frischeVerwechslungspaare(
      verwechslungspaare(bekannteStaende),
      bestand.uebungsantworten.filter((a) => a.setId === set!.id),
    );
    const letzter = bestand.uebungsdurchgaenge
      .filter((d) => d.setId === set!.id && d.status === 'abgeschlossen' && d.art !== 'reverse')
      .sort((x, y) => (y.abgeschlossenAm ?? y.begonnenAm) - (x.abgeschlossenAm ?? x.begonnenAm))[0];
    const letzteArt = letzter?.art === 'kontrast' ? 'kontrast' : letzter ? 'normal' : undefined;
    if (waehleDurchgangsart(frisch.length, letzteArt) === 'kontrast') {
      const paare = kontrastpaare(alleAromen, bekannteStaende, Date.now(), Math.random, undefined, frisch);
      if (paare.length > 0) {
        await kontrastdurchgangStarten(paare);
        return;
      }
    }
    await alteLaufendeDurchgaengeAufraeumen();
    const jetzt = Date.now();
    const plan = planeDurchgang(alleAromen, bekannteStaende, jetzt, DURCHGANG_GROESSE, Math.random, aromenAusKaffees(jetzt));
    const neu: SammlungWert['uebungsdurchgang'] = {
      id: neueId(),
      setId: set.id,
      art: 'normal',
      status: 'bereitlegen',
      verdeckt: [...plan.abgefragt, ...plan.zusatz].map((a) => a.id),
      abgefragt: plan.abgefragt.map((a) => a.id),
      zusatz: plan.zusatz.map((a) => a.id),
      beantwortet: [],
      nachgerochen: 0,
      begonnenAm: jetzt,
    };
    try {
      await schreiben('uebungsdurchgang', neu);
      durchgang = neu;
      phase = 'bereitlegen';
      navigation.gehe({ name: 'uebungLaufend' });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  /** Startet einen Kontrastdurchgang — ohne Argument (Vorschlagskarte) mit den aktuell besten Paaren. */
  /**
   * Kaffee-Brücke (Etappe 6): die Fläschchen zu Aromen, die in den eigenen
   * Verkostungen der letzten 60 Tage vorkamen — werden zuerst eingeführt.
   */
  function aromenAusKaffees(jetzt: number): ReadonlySet<string> {
    const leNez = alleAromen.filter((a) => a.nummer !== undefined).map((a) => ({ label: a.label, nummer: a.nummer! }));
    const verkostungen = bestand.tastings.map((t) => ({ ts: bestand.shots.find((s) => s.id === t.shotId)?.ts ?? 0, aromen: t.aromen }));
    return new Set([...nummernAusKaffees(verkostungen, leNez, jetzt)].map(flaeschchenId));
  }

  $effect(() => {
    if (!kontrastAnfrage || aktiv || !set) return;
    onKontrastAnfrageAngenommen?.();
    void untrack(() => kontrastdurchgangStarten());
  });

  async function kontrastdurchgangStarten(paare: readonly Kontrastpaar[] = kontrastpaare(alleAromen, bekannteStaende, Date.now())) {
    if (!set || paare.length === 0) return;
    await alteLaufendeDurchgaengeAufraeumen();
    const jetzt = Date.now();
    const ids = paare.flatMap((p) => [p.aId, p.bId]);
    const neu: SammlungWert['uebungsdurchgang'] = {
      id: neueId(),
      setId: set.id,
      art: 'kontrast',
      status: 'bereitlegen',
      verdeckt: ids,
      abgefragt: ids,
      zusatz: [],
      beantwortet: [],
      nachgerochen: 0,
      paare: paare.map((p) => [p.aId, p.bId] as [string, string]),
      begonnenAm: jetzt,
    };
    try {
      await schreiben('uebungsdurchgang', neu);
      durchgang = neu;
      kontrastIndex = 0;
      phase = 'bereitlegen';
      navigation.gehe({ name: 'uebungLaufend' });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  // Nummern der Verdeckten, aufsteigend — reine Anzeige fürs Bereitlegen, nie
  // Namen (die verrieten mehr, als das Lastenheft für diesen Schritt als
  // unproblematisch nennt: "die Zuordnung Reihenfolge → Nummer unbekannt"
  // reicht, eine Namensliste wäre etwas anderes). Gilt fuer "normal" (zwoelf)
  // und "kontrast" (zwei) gleichermassen — der Kontrastdurchgang nennt die
  // NAMEN separat als Ansage, siehe Vorlage weiter unten.
  const bereitlegenNummern = $derived(
    (durchgang?.verdeckt ?? [])
      .map((id) => alleAromen.find((a) => a.id === id)?.nummer)
      .filter((n): n is number => n !== undefined)
      .sort((a, b) => a - b),
  );

  /**
   * Die Paare eines Kontrastdurchgangs als Optionen, in Abfragereihenfolge.
   * Ein älterer Durchgang ohne `paare` hatte genau eins — aus `verdeckt`.
   */
  const kontrastPaarListe = $derived.by((): readonly (readonly [AromaOption, AromaOption])[] => {
    if (durchgang?.art !== 'kontrast') return [];
    const roh: readonly (readonly [string, string])[] =
      durchgang.paare && durchgang.paare.length > 0 ? durchgang.paare : [[durchgang.verdeckt[0] ?? '', durchgang.verdeckt[1] ?? '']];
    const zuOption = (id: string) => alleAromen.find((a) => a.id === id);
    return roh
      .map(([a, b]) => [zuOption(a), zuOption(b)] as const)
      .filter((p): p is readonly [AromaOption, AromaOption] => p[0] !== undefined && p[1] !== undefined);
  });
  /** Welches Paar gerade dran ist — beim Start 0, beim Fortsetzen aus `beantwortet`. */
  let kontrastIndex = $state(0);
  /** Die zwei Aromen des aktuellen Paars, in der beim Start festgelegten (beliebigen, aber stabilen) Reihenfolge. */
  const kontrastOptionen = $derived(kontrastPaarListe[kontrastIndex] ?? []);

  async function bereitgelegt() {
    if (!durchgang) return;
    const aktualisiert: SammlungWert['uebungsdurchgang'] = { ...durchgang, status: 'laufend' };
    try {
      await schreiben('uebungsdurchgang', aktualisiert);
      durchgang = aktualisiert;
      if (aktualisiert.art === 'kontrast') {
        kontrastIndex = 0;
        kontrastSchrittZuruecksetzen();
        phase = 'kontrast';
      } else {
        index = 0;
        naechstesItemVorbereiten();
        phase = 'item';
      }
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  // ---- Ein Item: raten → nummer → aufgeloest --------------------------------

  interface AktuellesItem {
    /** Das Aroma, dessen Stufe die Form dieses Platzes bestimmt hat — keine Vorhersage, was gezogen wird (siehe Kopfkommentar). */
    readonly formQuelleId: string;
    readonly formStufe: 'a' | 'b' | 'c';
  }
  let item = $state<AktuellesItem | undefined>(undefined);
  let itemPhase = $state<'raten' | 'nummer' | 'beschreiben' | 'aufgeloest'>('raten');
  /** Beim ersten Kontakt blind gewählte Wörter — ohne Wertung (Etappe 4). */
  let beschreibung = $state<string[]>([]);
  const beschreibungsOptionen = BESCHREIBUNGSWOERTER.map((w) => ({ wert: w, label: w }));

  function beschreibungUmschalten(wort: string) {
    beschreibung = beschreibung.includes(wort) ? beschreibung.filter((w) => w !== wort) : [...beschreibung, wort];
  }

  /**
   * Rückfrage vor der Wertung (Nachzug 15.11.2026, domain/uebung.ts::
   * pruefeNummer): eine Nummer außerhalb der Bereitgelegten oder eine schon
   * gezogene ist fast immer vertippt. Gewertet wird erst nach „stimmt so" —
   * sonst bewegte sie ein falsches Aroma oder führte es unter falschem Namen
   * ein. Eine neue Nummernwahl hebt die Rückfrage auf.
   */
  let nummerRueckfrage = $state<Exclude<NummernBefund, 'passt'> | undefined>(undefined);

  function nummerGewaehlt(w: string) {
    tipNummer = w;
    nummerRueckfrage = undefined;
  }

  // Nummernraster statt Auswahlliste (Nachzug 15.11.2026, Snippet
  // `nummernraster`): alle 60 Deckel wie in der Statistik, antippen, dann
  // „auflösen". Neutral — ohne Familienfarbe und Lernstand, sonst verriete
  // es vor dem blinden Beschreiben eines neuen Aromas die Familie. Immer alle
  // 60, nie nur die bereitgelegten (Kandidatenkreis bleibt verdeckt).

  /** Nach der Nummer: ein neues Aroma wird erst beschrieben, dann aufgelöst. */
  function nachNummer(bestaetigt = false) {
    if (!tipNummer || !durchgang) return;
    if (!bestaetigt) {
      const befund = pruefeNummer(tipNummer, durchgang.verdeckt, durchgang.beantwortet);
      if (befund !== 'passt') {
        nummerRueckfrage = befund;
        return;
      }
    }
    nummerRueckfrage = undefined;
    if (!effektiverZustand(staende.get(tipNummer), Date.now()).eingefuehrt) {
      itemPhase = 'beschreiben';
      return;
    }
    void aufloesen();
  }
  let itemBegonnenAm = $state(0);

  let tipFamilie = $state('');
  let tipAroma = $state('');
  /**
   * Freiwillig mitbenennen (Nachzug 14.11.2026): auf einem Platz, der nur die
   * Familie fragt, darf das Aroma trotzdem genannt werden. Die Antwort wird
   * dann als das gewertet, was sie ist — Aroma in der Familie (Form B). Ohne
   * Antippen bleibt Form A genau so kurz wie vorher.
   */
  let mitbenennen = $state(false);
  /**
   * Direkt benennen (Nachzug 29.11.2026): auf einem Platz in Familienform
   * (A oder B) darf das Aroma gleich frei benannt werden — Form C, aus allen
   * 60 Namen wie dort, also ohne etwas über den Durchgang zu verraten. Anlass:
   * ein schon sitzendes Aroma (Stufe C), das auf einem Familien-Platz gezogen
   * wird, blieb `ohneAussage` — eine leichtere Form beweist für Stufe C
   * nichts, ein freier Abruf schon. Für ein Aroma auf Stufe A gilt weiter
   * „direkt auf B, nie weiter" (domain/uebung.ts::werteAntwortAus).
   */
  let direktBenennen = $state(false);
  /** Die Form, die tatsächlich beantwortet wurde — nicht die gezeigte. */
  const antwortForm = $derived<'a' | 'b' | 'c' | undefined>(
    direktBenennen && item?.formStufe !== 'c'
      ? 'c'
      : item?.formStufe === 'a' && mitbenennen && tipAroma !== ''
        ? 'b'
        : item?.formStufe,
  );
  function direktBenennenUmschalten(an: boolean) {
    direktBenennen = an;
    tipFamilie = '';
    tipAroma = '';
    mitbenennen = false;
  }
  let tipNummer = $state('');
  /** "nur geraten" — ein Treffer zählt dann für die Box wie ein Teilerfolg (domain/uebung.ts::werteAntwortAus). */
  let tipGeraten = $state(false);

  interface LetzteAuswertung {
    readonly ergebnis: 'richtig' | 'teilweise' | 'falsch';
    readonly tatsaechlicheOption: AromaOption;
    readonly unerwarteteNummer: boolean;
    /** Nur gesetzt, wenn ein Familientipp danebenlag (Stufe A/B, ergebnis "falsch") — welche Familie es gewesen wäre. */
    readonly korrekteFamilie?: string;
    /** Ein Satz dazu, was die Antwort für den Lernstand des gezogenen Aromas heißt — nur, wenn es etwas zu sagen gibt. */
    readonly lernstandHinweis?: string;
    /** Was getippt wurde, als Wort — Familie (Form A) oder Aroma (Form B/C). "Deine Vermutung: …" statt "Daneben". */
    readonly vermutung: string;
    /** Die beim ersten Kontakt blind gewählten Wörter, zum Vergleich neben der Merkhilfe. */
    readonly beschreibung?: readonly string[];
    /**
     * Gesetzt, wenn zum Nachriechen aufgefordert wird (domain/uebung.ts::
     * nachriechenAngebracht): die Merkhilfe des gezogenen Aromas und — bei
     * einer echten Verwechslung — die des getippten daneben.
     */
    readonly nachriechen?: {
      readonly merkhilfe?: string;
      readonly tipp?: { readonly label: string; readonly merkhilfe?: string };
    };
  }
  /** true, sobald "nachgerochen" angetippt wurde — erst dann läuft die Riechpause. */
  let nachgerochenErledigt = $state(false);
  let letzteAuswertung = $state<LetzteAuswertung | undefined>(undefined);

  function naechstesItemVorbereiten() {
    if (!durchgang) return;
    const id = durchgang.abgefragt[index];
    if (!id) {
      phase = 'ende';
      return;
    }
    const stufe = effektiverZustand(staende.get(id), Date.now()).stufe;
    item = { formQuelleId: id, formStufe: stufe };
    itemPhase = 'raten';
    itemBegonnenAm = Date.now();
    tipFamilie = '';
    tipAroma = '';
    mitbenennen = false;
    direktBenennen = false;
    tipNummer = '';
    nummerRueckfrage = undefined;
    tipGeraten = false;
    nachgerochenErledigt = false;
    beschreibung = [];
    letzteAuswertung = undefined;
  }

  const tippVollstaendig = $derived(
    antwortForm === 'c'
      ? tipAroma !== ''
      : item?.formStufe === 'a'
      ? tipFamilie !== ''
      : item?.formStufe === 'b'
        ? tipFamilie !== '' && tipAroma !== ''
        : tipAroma !== '',
  );

  const aromenDerGewaehltenFamilie = $derived(
    tipFamilie ? alleAromen.filter((a) => a.kategorieId === tipFamilie).map((a) => ({ wert: a.id, label: a.label })) : [],
  );

  /**
   * Eingefrorene Zusammenfassung des Tipp-Schritts, sobald `itemPhase` weiter
   * ist als 'raten' — der Block selbst bleibt stehen statt zu verschwinden
   * (Livebetrieb-Rückmeldung: "baut sich über einen Screen hinweg auf" statt
   * sich bei jedem Schritt zu ersetzen, siehe Template weiter unten).
   */
  const tippZusammenfassung = $derived(
    !item
      ? ''
      : antwortForm === 'a'
        ? `Deine Familie: ${familieVon(tipFamilie)}`
        : antwortForm === 'b'
          ? `Deine Familie: ${familieVon(tipFamilie)} · dein Aroma: ${aromenDerGewaehltenFamilie.find((a) => a.wert === tipAroma)?.label ?? ''}`
          : `Dein Tipp: ${namenOptionen.find((a) => a.wert === tipAroma)?.label ?? ''}`,
  );

  function familieGewaehlt(wert: string) {
    tipFamilie = wert;
    tipAroma = ''; // eine neue Familie macht die vorige Aroma-Wahl ungueltig
  }

  function zurNummer() {
    itemPhase = 'nummer';
  }

  // ---- Riechpause: die eine Ausnahme von "kein Timer" (CLAUDE.md) ---------

  const PAUSE_SEKUNDEN = 25;
  let pauseRest = $state(0);
  let pauseHandle: ReturnType<typeof setInterval> | undefined;

  function starteRiechpause() {
    clearInterval(pauseHandle);
    pauseRest = PAUSE_SEKUNDEN;
    pauseHandle = setInterval(() => {
      pauseRest = Math.max(0, pauseRest - 1);
      if (pauseRest === 0 && pauseHandle) {
        clearInterval(pauseHandle);
        pauseHandle = undefined;
      }
    }, 1000);
  }

  $effect(() => {
    return () => clearInterval(pauseHandle);
  });

  async function aufloesen() {
    if (!durchgang || !item || !set || !tipNummer) return;
    const tatsaechlicheId = tipNummer;
    const tatsaechlicheOption = alleAromen.find((a) => a.id === tatsaechlicheId);
    if (!tatsaechlicheOption) return;
    const tatsaechlicherStand = staende.get(tatsaechlicheId);
    const jetzt = Date.now();

    const auswertung = werteAntwortAus(
      {
        formStufe: antwortForm ?? item.formStufe,
        tipFamilieId: tipFamilie || undefined,
        tipAromaId: tipAroma || undefined,
        tatsaechlicheAromaId: tatsaechlicheId,
        tatsaechlicheFamilieId: tatsaechlicheOption.kategorieId,
        tipAromaFamilieId: tipAroma ? alleAromen.find((a) => a.id === tipAroma)?.kategorieId : undefined,
        geraten: tipGeraten,
        tatsaechlicherStand,
      },
      jetzt,
    );
    // Ein echter Bereitlegen-Fehler (Lastenheft Abschnitt 10, Punkt 5) — die
    // abgelesene Nummer gehoert zu keinem der zwoelf verdeckten Flaeschchen
    // dieses Durchgangs. NICHT dasselbe wie "ein anderes als item.formQuelleId
    // gezogen" — das ist bei blindem Ziehen der Regelfall, siehe Kopfkommentar,
    // und verdient keine Meldung.
    const unerwarteteNummer = !durchgang.verdeckt.includes(tatsaechlicheId);

    // Verwechslungsliste nur, wenn wirklich ein falsches Aroma benannt wurde
    // (Stufe B/C) — bei Stufe A gibt es keinen konkreten falschen Namen,
    // nur eine falsche Familie, die keine Verwechslungs-Eintragung traegt.
    const verwechslungenBisher = tatsaechlicherStand?.verwechslungen ?? {};
    const verwechslungen =
      auswertung.ergebnis !== 'richtig' && tipAroma && tipAroma !== tatsaechlicheId
        ? { ...verwechslungenBisher, [tipAroma]: (verwechslungenBisher[tipAroma] ?? 0) + 1 }
        : verwechslungenBisher;

    try {
      const bisherigeUebung = bestand.uebungen.find((u) => u.setId === set!.id && u.aromaId === tatsaechlicheId);
      await schreiben('uebung', {
        ...bisherigeUebung,
        id: bisherigeUebung?.id ?? neueId(),
        setId: set.id,
        aromaId: tatsaechlicheId,
        benennen: bisherigeUebung?.benennen ?? { versuche: 0, treffer: 0 },
        unterscheiden: bisherigeUebung?.unterscheiden ?? { versuche: 0, treffer: 0 },
        verwechslungen,
        letzterVersuch: jetzt,
        box: auswertung.box,
        faellig: auswertung.faellig,
        stufe: auswertung.stufe,
        familienSerie: auswertung.familienSerie,
        abrufSerie: auswertung.abrufSerie,
        abrufSerieZuletzt: auswertung.abrufSerieZuletzt,
        familieFalschSerie: auswertung.familieFalschSerie,
        fehlerSerie: auswertung.fehlerSerie,
      });

      await schreiben('uebungsantwort', {
        id: neueId(),
        durchgangId: durchgang.id,
        setId: set.id,
        aromaId: tatsaechlicheId,
        getipptId: antwortForm === 'a' ? undefined : tipAroma || undefined,
        getipptFamilieId: tipFamilie || undefined,
        form: antwortForm === 'a' ? 'familie' : antwortForm === 'b' ? 'aromaInFamilie' : 'freierAbruf',
        stufe: antwortForm,
        freiwillig: antwortForm !== item.formStufe || undefined,
        ergebnis: auswertung.ergebnis,
        zeitstempel: jetzt,
        antwortdauerMs: Math.max(0, jetzt - itemBegonnenAm),
        unerwarteteNummer,
        geraten: tipGeraten || undefined,
        beschreibung: beschreibung.length > 0 ? [...beschreibung] : undefined,
      });

      const beantwortet = [...durchgang.beantwortet, tatsaechlicheId];
      const abgeschlossen = beantwortet.length >= durchgang.abgefragt.length;
      const durchgangAktualisiert: SammlungWert['uebungsdurchgang'] = {
        ...durchgang,
        beantwortet,
        status: abgeschlossen ? 'abgeschlossen' : durchgang.status,
        abgeschlossenAm: abgeschlossen ? jetzt : undefined,
      };
      await schreiben('uebungsdurchgang', durchgangAktualisiert);
      durchgang = durchgangAktualisiert;
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
      return;
    }

    // Bei Stufe A/B mit falscher Familie: die richtige nennen — bei
    // "teilweise" war die Familie schon richtig (nur das Aroma nicht), bei
    // Stufe C gab es gar keinen Familientipp.
    const korrekteFamilie =
      auswertung.ergebnis === 'falsch' && antwortForm !== 'c' && tatsaechlicheOption.kategorieId
        ? familieVon(tatsaechlicheOption.kategorieId)
        : undefined;

    letzteAuswertung = {
      ergebnis: auswertung.ergebnis,
      tatsaechlicheOption,
      unerwarteteNummer,
      korrekteFamilie,
      lernstandHinweis: lernstandHinweis(auswertung, tatsaechlicheOption.label),
      vermutung:
        antwortForm === 'a' || !tipAroma
          ? familieVon(tipFamilie)
          : (alleAromen.find((a) => a.id === tipAroma)?.label ?? ''),
      beschreibung: beschreibung.length > 0 ? [...beschreibung] : undefined,
      nachriechen: nachriechenAngebracht(auswertung, durchgang.nachgerochen)
        ? {
            merkhilfe: merkhilfeZu(tatsaechlicheOption.nummer),
            tipp: verwechseltMit(tipAroma, tatsaechlicheId),
          }
        : undefined,
    };
    itemPhase = 'aufgeloest';
    // Keine Pause nach dem letzten Item — niemand riecht danach noch etwas,
    // fuer das sich die Nase erholen muesste.
    // Mit Nachriechen startet die Pause erst nach dem zweiten Riechen (siehe
    // nachgerochen()) — sonst laege zwischen ihm und dem naechsten Fläschchen
    // nur der Rest der 25 Sekunden.
    if (!letzteAuswertung.nachriechen && index + 1 < DURCHGANG_GROESSE) starteRiechpause();
  }

  /**
   * Höchstens ein Satz, und nur wenn er etwas sagt (dieselbe Haltung wie
   * domain/meilenstein.ts): ein Stufenwechsel, eine Antwort ohne Aussage
   * über den Lernstand, ein als geraten markierter Treffer.
   */
  function lernstandHinweis(a: AntwortAuswertung, name: string): string | undefined {
    if (a.stufenwechsel === 'auf' && a.aufstiegMitNamen) {
      return `${name} gleich mit Namen erkannt. Ab jetzt geht es um das Aroma selbst.`;
    }
    if (a.stufenwechsel === 'auf') {
      return a.stufe === 'c' ? `${name} sitzt. Ab jetzt fragst du frei nach dem Namen.` : `Bei ${name} sitzt die Familie. Ab jetzt geht es um das Aroma selbst.`;
    }
    if (a.stufenwechsel === 'ab') return `${name} wieder mit Familienwahl — die Familie lag zweimal anderswo.`;
    if (a.wertung === 'aufgefrischt') return `Lange nicht gerochen — ${name} kommt bald wieder.`;
    if (a.wertung === 'ohneAussage') return `Zählt nicht für ${name} — es ist schon weiter als diese Frage.`;
    if (tipGeraten && a.ergebnis === 'richtig') return 'Als eher geraten markiert — zählt halb.';
    return undefined;
  }

  function verwechseltMit(getipptId: string, tatsaechlicheId: string): { label: string; merkhilfe?: string } | undefined {
    if (!getipptId || getipptId === tatsaechlicheId) return undefined;
    const getippt = alleAromen.find((a) => a.id === getipptId);
    return getippt ? { label: getippt.label, merkhilfe: merkhilfeZu(getippt.nummer) } : undefined;
  }

  async function nachgerochen() {
    if (!durchgang || nachgerochenErledigt) return;
    nachgerochenErledigt = true;
    const aktualisiert: SammlungWert['uebungsdurchgang'] = { ...durchgang, nachgerochen: durchgang.nachgerochen + 1 };
    try {
      await schreiben('uebungsdurchgang', aktualisiert);
      durchgang = aktualisiert;
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
    if (index + 1 < DURCHGANG_GROESSE) starteRiechpause();
  }

  function weiterNachAufloesung() {
    if (!durchgang) return;
    if (durchgang.status === 'abgeschlossen') {
      phase = 'ende';
      return;
    }
    index += 1;
    naechstesItemVorbereiten();
  }

  // ---- Kontrastdurchgang: zwei Fläschchen, eine Zuordnungsfrage -----------
  // (Aromapaket, Etappe 7) — Ablauf laut Lastenheft Abschnitt 6: erstes
  // Fläschchen riechen, NICHT auflösen; Riechpause (hier am wichtigsten: zwei
  // ähnliche Gerüche direkt hintereinander sind genau der Fall, für den
  // Geruchsadaptation gemacht ist); zweites riechen; eine Zuordnungsfrage;
  // Nummer des zuerst gezogenen eintragen, das zweite folgt aus den zwei
  // verdeckten Ids.

  let kontrastSchritt = $state<'erstesRiechen' | 'zweitesRiechen' | 'frage' | 'nummer' | 'aufgeloest'>('erstesRiechen');
  let kontrastReihenfolge = $state('');
  let kontrastErsteNummer = $state('');
  let kontrastUnerwartet = $state(false);
  let kontrastAuswertung = $state<
    | {
        readonly ergebnis: 'richtig' | 'falsch';
        readonly ersteOption: AromaOption;
        readonly zweiteOption: AromaOption;
        /** Gesetzt, wenn beide noch einmal gerochen werden sollen (domain/uebung.ts::kontrastNachriechenAngebracht). */
        readonly nachriechen?: { readonly ersteMerkhilfe?: string; readonly zweiteMerkhilfe?: string };
      }
    | undefined
  >(undefined);
  let kontrastNachgerochenErledigt = $state(false);

  const kontrastLetztesPaar = $derived(kontrastIndex + 1 >= kontrastPaarListe.length);

  const kontrastFrageOptionen = $derived(
    kontrastOptionen.length === 2
      ? [
          { wert: 'a-zuerst', label: `Probe 1: ${kontrastOptionen[0]!.label} · Probe 2: ${kontrastOptionen[1]!.label}` },
          { wert: 'b-zuerst', label: `Probe 1: ${kontrastOptionen[1]!.label} · Probe 2: ${kontrastOptionen[0]!.label}` },
        ]
      : [],
  );

  function kontrastSchrittZuruecksetzen() {
    kontrastSchritt = 'erstesRiechen';
    kontrastReihenfolge = '';
    kontrastErsteNummer = '';
    kontrastRueckfrage = false;
    kontrastUnerwartet = false;
    kontrastAuswertung = undefined;
    kontrastNachgerochenErledigt = false;
  }

  function kontrastErstesGerochen() {
    kontrastSchritt = 'zweitesRiechen';
    starteRiechpause();
  }

  /** Ein Paar ist erledigt: `beantwortet` wächst um beide Ids, beim letzten Paar endet der Durchgang. */
  function kontrastDurchgangNachPaar(d: SammlungWert['uebungsdurchgang'], paarIds: readonly string[], jetzt: number): SammlungWert['uebungsdurchgang'] {
    const letztes = kontrastLetztesPaar;
    return {
      ...d,
      beantwortet: [...d.beantwortet, ...paarIds],
      status: letztes ? 'abgeschlossen' : d.status,
      abgeschlossenAm: letztes ? jetzt : undefined,
    };
  }

  /** Schreibt nur die Verwechslungsliste fort — ein Kontrastpaar bewegt keine Box (domain/uebung.ts::werteKontrastAus). */
  async function verwechslungenSchreiben(aromaId: string, verwechslungen: Readonly<Record<string, number>>, jetzt: number) {
    const bisherige = bestand.uebungen.find((u) => u.setId === set!.id && u.aromaId === aromaId);
    await schreiben('uebung', {
      ...bisherige,
      id: bisherige?.id ?? neueId(),
      setId: set!.id,
      aromaId,
      benennen: bisherige?.benennen ?? { versuche: 0, treffer: 0 },
      unterscheiden: bisherige?.unterscheiden ?? { versuche: 0, treffer: 0 },
      verwechslungen: { ...verwechslungen },
      letzterVersuch: jetzt,
      familienSerie: bisherige?.familienSerie ?? 0,
      abrufSerie: bisherige?.abrufSerie ?? 0,
      familieFalschSerie: bisherige?.familieFalschSerie ?? 0,
      fehlerSerie: bisherige?.fehlerSerie ?? 0,
    });
  }

  /** Rückfrage vor der Wertung, wie `nummerRueckfrage` im normalen Durchgang. */
  let kontrastRueckfrage = $state(false);

  function kontrastNummerGewaehlt(w: string) {
    kontrastErsteNummer = w;
    kontrastRueckfrage = false;
  }

  async function kontrastAufloesen(bestaetigt = false) {
    if (!durchgang || !set || !kontrastErsteNummer || kontrastOptionen.length !== 2) return;
    const [optA, optB] = kontrastOptionen as readonly [AromaOption, AromaOption];
    const ersteId = kontrastErsteNummer;
    const jetzt = Date.now();

    if (!bestaetigt && pruefeNummer(ersteId, [optA.id, optB.id]) !== 'passt') {
      kontrastRueckfrage = true;
      return;
    }
    kontrastRueckfrage = false;

    if (ersteId !== optA.id && ersteId !== optB.id) {
      // Seltener echter Bereitlegen-Fehler: die Nummer gehört nicht zu diesem
      // Paar. Bei nur zwei Fläschchen trägt "das jeweils andere" als
      // Grundlage für die zweite Identität nicht mehr — dieses Paar bleibt
      // unbewertet, ehrlich benannt, und es geht mit dem nächsten weiter.
      try {
        const aktualisiert = kontrastDurchgangNachPaar(durchgang, [optA.id, optB.id], jetzt);
        await schreiben('uebungsdurchgang', aktualisiert);
        durchgang = aktualisiert;
        await schreiben('uebungsantwort', {
          id: neueId(),
          durchgangId: durchgang.id,
          setId: set.id,
          aromaId: ersteId,
          form: 'kontrast',
          zeitstempel: jetzt,
          unerwarteteNummer: true,
        });
      } catch (e) {
        fehler = e instanceof Error ? e.message : String(e);
        return;
      }
      kontrastUnerwartet = true;
      kontrastSchritt = 'aufgeloest';
      if (!kontrastLetztesPaar) starteRiechpause();
      return;
    }

    const ersteOption = ersteId === optA.id ? optA : optB;
    const zweiteOption = ersteId === optA.id ? optB : optA;
    const gewaehlteAWarErste = kontrastReihenfolge === 'a-zuerst';
    const tatsaechlichAWarErste = ersteId === optA.id;
    const auswertung = werteKontrastAus(gewaehlteAWarErste === tatsaechlichAWarErste, optA.id, optB.id, staende.get(optA.id), staende.get(optB.id));

    try {
      await verwechslungenSchreiben(optA.id, auswertung.aVerwechslungen, jetzt);
      await verwechslungenSchreiben(optB.id, auswertung.bVerwechslungen, jetzt);
      for (const option of [optA, optB]) {
        await schreiben('uebungsantwort', {
          id: neueId(),
          durchgangId: durchgang.id,
          setId: set.id,
          aromaId: option.id,
          form: 'kontrast',
          ergebnis: auswertung.ergebnis,
          zeitstempel: jetzt,
          unerwarteteNummer: false,
        });
      }
      const aktualisiert = kontrastDurchgangNachPaar(durchgang, [optA.id, optB.id], jetzt);
      await schreiben('uebungsdurchgang', aktualisiert);
      durchgang = aktualisiert;
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
      return;
    }

    const nachriechen = kontrastNachriechenAngebracht(auswertung.ergebnis, kontrastPaarListe.length, durchgang.nachgerochen)
      ? { ersteMerkhilfe: merkhilfeZu(ersteOption.nummer), zweiteMerkhilfe: merkhilfeZu(zweiteOption.nummer) }
      : undefined;
    kontrastAuswertung = { ergebnis: auswertung.ergebnis, ersteOption, zweiteOption, nachriechen };
    kontrastSchritt = 'aufgeloest';
    // Mit Nachriechen startet die Pause erst danach (kontrastNachgerochen).
    if (!nachriechen && !kontrastLetztesPaar) starteRiechpause();
  }

  async function kontrastNachgerochen() {
    if (!durchgang || kontrastNachgerochenErledigt) return;
    kontrastNachgerochenErledigt = true;
    const aktualisiert: SammlungWert['uebungsdurchgang'] = { ...durchgang, nachgerochen: durchgang.nachgerochen + 2 };
    try {
      await schreiben('uebungsdurchgang', aktualisiert);
      durchgang = aktualisiert;
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
    if (!kontrastLetztesPaar) starteRiechpause();
  }

  function kontrastWeiter() {
    if (kontrastLetztesPaar) {
      zurueckZurUebersicht();
      return;
    }
    kontrastIndex += 1;
    kontrastSchrittZuruecksetzen();
  }

  // ---- Reverse: Name zuerst, dann gezielt suchen — ungescort -------------
  // (Aromapaket, Etappe 7). Kein Bereitlegen (nicht blind), keine Wirkung
  // auf Box/Fälligkeit (siehe Kopfkommentar).

  let reverseSchritt = $state<'wahl' | 'riechen' | 'einschaetzung' | 'fertig'>('wahl');
  let reverseAromaId = $state('');
  let reverseBegonnenAm = $state(0);
  let reverseEinschaetzung = $state('');

  const reverseOption = $derived(alleAromen.find((a) => a.id === reverseAromaId));

  async function reverseDurchgangStarten() {
    if (!set || !reverseAromaId) return;
    await alteLaufendeDurchgaengeAufraeumen();
    const jetzt = Date.now();
    const neu: SammlungWert['uebungsdurchgang'] = {
      id: neueId(),
      setId: set.id,
      art: 'reverse',
      status: 'laufend',
      verdeckt: [reverseAromaId],
      abgefragt: [reverseAromaId],
      zusatz: [],
      beantwortet: [],
      nachgerochen: 0,
      begonnenAm: jetzt,
    };
    try {
      await schreiben('uebungsdurchgang', neu);
      durchgang = neu;
      reverseBegonnenAm = jetzt;
      reverseSchritt = 'riechen';
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  async function reverseAufloesen() {
    if (!durchgang || !set || !reverseAromaId || !reverseEinschaetzung) return;
    const jetzt = Date.now();
    try {
      await schreiben('uebungsantwort', {
        id: neueId(),
        durchgangId: durchgang.id,
        setId: set.id,
        aromaId: reverseAromaId,
        form: 'reverse',
        ergebnis: reverseEinschaetzung === 'getroffen' ? 'richtig' : 'falsch',
        zeitstempel: jetzt,
        antwortdauerMs: Math.max(0, jetzt - reverseBegonnenAm),
        unerwarteteNummer: false,
      });
      const durchgangAktualisiert: SammlungWert['uebungsdurchgang'] = {
        ...durchgang,
        beantwortet: [reverseAromaId],
        status: 'abgeschlossen',
        abgeschlossenAm: jetzt,
      };
      await schreiben('uebungsdurchgang', durchgangAktualisiert);
      durchgang = durchgangAktualisiert;
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
      return;
    }
    reverseSchritt = 'fertig';
  }

  // ---- Ende: was sass, was nicht — die Zusatzfläschchen bleiben unaufgeloest

  const ERGEBNIS_TEXT: Record<'richtig' | 'teilweise' | 'falsch', string> = {
    richtig: 'getroffen',
    teilweise: 'Familie stimmt',
    falsch: '',
  };

  /**
   * `aromaId` als Feld, NICHT als Schluessel fuer das {#each} unten: dasselbe
   * Aroma kann in `durchgang.beantwortet` zweimal stehen (wenn beim Ablesen
   * zweimal dieselbe Nummer eingetippt wird — ein Bereitlegen-Fehler, siehe
   * `unerwarteteNummer` oben, aber keiner, der die Auswertung verhindert).
   * Vorher schluesselte hier `muster/Werteliste.svelte` ueber `zeile.label` —
   * bei einem doppelten Aroma-Label ein doppelter Schluessel, und Svelte
   * bricht beim Rendern ab. Der Aufrufer unten schluesselt stattdessen ueber
   * den Index.
   */
  interface RundenZeile {
    readonly aromaId: string;
    readonly label: string;
    readonly ergebnis: 'richtig' | 'teilweise' | 'falsch' | undefined;
    readonly ergebnisText: string;
    readonly hinweis?: string;
    readonly nummer?: number;
    readonly kategorieId?: string;
  }

  const rundenZeilen = $derived<RundenZeile[]>(
    (durchgang?.beantwortet ?? []).map((aromaId) => {
      const antwort = bestand.uebungsantworten.find((a) => a.durchgangId === durchgang?.id && a.aromaId === aromaId);
      const option = alleAromen.find((a) => a.id === aromaId);
      // Nur bei Stufe A/B (Familientipp) — Stufe C (freier Abruf) hat keine
      // Familie getippt, bleibt ohne Hinweiszeile.
      // "Vermutung: …" bei allem, was kein Treffer war — getipptes Aroma,
      // sonst die getippte Familie. Kein "daneben" (Stimme der Aromaschule).
      const vermutung =
        antwort?.getipptId !== undefined
          ? alleAromen.find((a) => a.id === antwort.getipptId)?.label
          : antwort?.getipptFamilieId
            ? familieVon(antwort.getipptFamilieId)
            : undefined;
      const hinweis = antwort && antwort.ergebnis !== 'richtig' && vermutung ? `Vermutung: ${vermutung}` : undefined;
      return {
        aromaId,
        label: option?.label ?? '?',
        ergebnis: antwort?.ergebnis,
        ergebnisText: antwort?.ergebnis ? ERGEBNIS_TEXT[antwort.ergebnis] : '',
        hinweis,
        nummer: option?.nummer,
        kategorieId: option?.kategorieId,
      };
    }),
  );
  const richtigAnzahl = $derived(rundenZeilen.filter((z) => z.ergebnis === 'richtig').length);

  /**
   * Hoechstens ein Meilenstein-Satz, nur wenn er wahr ist (domain/meilenstein.ts,
   * dort ausfuehrlich begruendet: kein Zaehler, keine Serie — bei einem
   * schwachen Durchgang bleibt die Stelle leer, das ist der Punkt). Nur bei
   * abgeschlossenem "normal"-Durchgang, nicht waehrend eines Neu-Mounts, bei
   * dem `durchgang` noch nicht geladen ist.
   */
  const meilenstein = $derived.by(() => {
    const aktuellerDurchgang = durchgang;
    if (!aktuellerDurchgang || aktuellerDurchgang.status !== 'abgeschlossen') return undefined;
    const alleAntwortenDiesesSets = bestand.uebungsantworten.filter((a) => a.setId === aktuellerDurchgang.setId);
    return meilensteinSatz({
      durchgangAntworten: alleAntwortenDiesesSets.filter((a) => a.durchgangId === aktuellerDurchgang.id),
      vorherigeAntworten: alleAntwortenDiesesSets.filter((a) => a.durchgangId !== aktuellerDurchgang.id),
      labelVon: (id) => alleAromen.find((a) => a.id === id)?.label ?? id,
    });
  });

  /** Bis zu drei Sätze, was der Durchgang gebracht hat (domain/rueckblick.ts) — gleiche Datenbasis wie der Meilenstein. */
  const rueckblick = $derived.by(() => {
    const aktuellerDurchgang = durchgang;
    if (!aktuellerDurchgang || aktuellerDurchgang.status !== 'abgeschlossen' || aktuellerDurchgang.art !== 'normal') return [];
    const alleAntwortenDiesesSets = bestand.uebungsantworten.filter((a) => a.setId === aktuellerDurchgang.setId);
    return durchgangsRueckblick({
      durchgangAntworten: alleAntwortenDiesesSets.filter((a) => a.durchgangId === aktuellerDurchgang.id),
      vorherigeAntworten: alleAntwortenDiesesSets.filter((a) => a.durchgangId !== aktuellerDurchgang.id),
      labelVon: (id) => alleAromen.find((a) => a.id === id)?.label ?? id,
      familieVon: (id) => familieVon(alleAromen.find((a) => a.id === id)?.kategorieId) || undefined,
    });
  });

  /** Ende → Statistik: die abgeschlossene Aktivität wird ersetzt, nicht überlagert (siehe Prop). */
  function zurStatistik() {
    verlassen = true;
    onStatistikNachDurchgang();
  }

  function datenblattVorhanden(nummer: number | undefined): boolean {
    return nummer !== undefined && datenblattZu(nummer) !== undefined;
  }

  /**
   * Gesetzt, sobald diese Instanz die laufende Aktivität verlässt. Nicht
   * reaktiv, nur ein Riegel: zurueckZurUebersicht() leert `durchgang`, bevor
   * das (asynchrone) history.back() greift — ohne Riegel sah der
   * Wiederaufnahme-Effekt darunter `aktiv && !durchgang`, fand nichts
   * Laufendes und rief ein ZWEITES Zurück auf. Bei Kontrast, Reverse und
   * "abbrechen" landete man so nicht auf der Übersicht der Aromaschule,
   * sondern einen Schritt dahinter — meist auf dem Startbildschirm der App
   * (Rückmeldung 08.11.2026).
   */
  let verlassen = false;

  /**
   * Verlässt die laufende Aktivität — dieselbe Bewegung wie der
   * Kopfzeile-Pfeil (`onZurueck` = `navigation.zurueck()`), nicht ein
   * zweiter Weg zum selben Ziel: von der Route 'uebungLaufend' aus landet
   * das zuverlässig auf 'uebung', egal ob per echtem Verlauf-Zurück oder
   * (ohne eigene Tiefe) über elternVon.
   */
  function zurueckZurUebersicht() {
    verlassen = true;
    durchgang = undefined;
    item = undefined;
    kontrastIndex = 0;
    kontrastSchrittZuruecksetzen();
    reverseSchritt = 'wahl';
    reverseAromaId = '';
    reverseEinschaetzung = '';
    onZurueck();
  }

  /**
   * Bricht den laufenden Durchgang absichtlich ab (Kopfzeile-Kontextmenü,
   * nur waehrend er noch offen ist) — bisher gab es dafuer keinen Weg,
   * jedes Verlassen mitten drin liess einen ewig unfertigen Datensatz
   * zurueck. Bereits beantwortete Items bleiben als echte Uebungsantwort-
   * Eintraege stehen, nur die Huelle endet.
   */
  async function durchgangAbbrechen() {
    if (!durchgang) return;
    try {
      await schreiben('uebungsdurchgang', { ...durchgang, status: 'abgebrochen', abgeschlossenAm: Date.now() });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
      return;
    }
    zurueckZurUebersicht();
  }

  // ---- Frei riechen (Nachzug 27.11.2026, Lern-Review Aromatraining) --------
  // Ein Aroma suchen und mit Namen riechen, außerhalb jeder Abfrage. Ohne
  // jede Wirkung auf den Lernplan (ausdrückliche Entscheidung, siehe
  // daten/schema/riechprotokoll.ts): kein Durchgang, keine Antwort, kein
  // Schreiben in `uebung`. Protokolliert wird beim Öffnen des Datenblatts —
  // wer hier ein Aroma wählt, will es riechen; ein eigener "gerochen"-Knopf
  // wäre ein Tap ohne Information. Querverweise im Datenblatt werden nicht
  // protokolliert: dorthin führt Lesen, nicht die Wahl, es zu riechen.

  function freiRiechen() {
    phase = 'frei';
    angeforderteAktivitaet = 'frei';
    navigation.gehe({ name: 'uebungLaufend' });
  }

  async function freiGewaehlt(aromaId: string) {
    const option = alleAromen.find((a) => a.id === aromaId);
    if (!set || !option || option.nummer === undefined) return;
    try {
      await schreiben('riechprotokoll', { id: neueId(), setId: set.id, aromaId, zeitstempel: Date.now() });
    } catch (e) {
      // Das Protokoll ist Beiwerk — das Datenblatt öffnet trotzdem.
      fehler = e instanceof Error ? e.message : String(e);
    }
    datenblatt = datenblattZu(option.nummer);
  }

  /** Übersicht → Reverse: Aromawahl zurücksetzen, kein Durchgang bis zur Bestätigung. */
  function reverseUeben() {
    reverseSchritt = 'wahl';
    reverseAromaId = '';
    reverseEinschaetzung = '';
    phase = 'reverse';
    angeforderteAktivitaet = 'reverse';
    navigation.gehe({ name: 'uebungLaufend' });
  }

  /**
   * Übersicht → Reverse, direkt mit dem vorgeschlagenen Aroma — überspringt
   * den Such-Schritt ('wahl'). Reihenfolge ist hier der Kniff: erst
   * schreiben (reverseDurchgangStarten legt den Durchgang an und setzt
   * reverseSchritt = 'riechen'), erst danach navigieren. Der anschließende
   * Remount (siehe versucheWiederaufnahme()) liest den frisch geschriebenen
   * Durchgang zurück und stellt genau diesen Riechen-Schritt wieder her —
   * keine eigene Zustandsmaschine nötig.
   */
  async function reverseVorschlagUeben() {
    if (!reverseVorschlagOption) return;
    reverseAromaId = reverseVorschlagOption.id;
    phase = 'reverse';
    await reverseDurchgangStarten();
    navigation.gehe({ name: 'uebungLaufend' });
  }

  // ---- Wiederaufnehmen nach einem Neu-Mount --------------------------------
  // Rahmen.svelte baut bei jedem Routenwechsel per {#key zuPfad(route)} neu
  // auf, auch zwischen 'uebung' und 'uebungLaufend' — ein Wechsel dorthin ist
  // also immer ein frischer Componenten-Start, nicht die Fortsetzung des
  // Zustands von eben. Ohne dieses Nachziehen stünde hier bei jedem
  // Rücksprung aus einer Unteransicht (z. B. dem Datenblatt) oder jeder
  // Bildschirmsperre-Rückkehr ein leerer Bereitlegen-Bildschirm ohne
  // `durchgang`. Bewusst *grob*: der laufende Durchgang selbst kommt aus der
  // Datenbank zurück, aber ein noch nicht abgeschickter Einzeltipp (gewählte
  // Familie, angefangene Kontrastdurchgang-Eingabe) nicht — man landet am
  // Anfang des aktuellen Items/Schritts, nicht mitten in der Eingabe.
  // Wichtig: db.getAll (daten/ablage.ts) liefert Datensaetze nach UUID-
  // Schluessel (daten/id.ts::neueId), nicht nach Zeit — bei mehr als einem
  // unfertigen Durchgang waere ein blosses .find() Gluecksspiel. Kommt seit
  // alteLaufendeDurchgaengeAufraeumen() (oben) im Normalfall nicht mehr vor,
  // aber Altbestand aus der Zeit davor kann noch mehrere unfertige
  // Durchgaenge enthalten — deshalb bewusst nach zuletzt begonnen aufgeloest,
  // nicht auf "kommt nie vor" vertraut.
  function versucheWiederaufnahme() {
    if (!set) return;
    const eigene = bestand.uebungsdurchgaenge.filter((d) => d.setId === set!.id);

    const laufende = eigene.filter((d) => d.status === 'bereitlegen' || d.status === 'laufend');
    const laufender = laufende.reduce<(typeof laufende)[number] | undefined>(
      (bisher, d) => (!bisher || d.begonnenAm > bisher.begonnenAm ? d : bisher),
      undefined,
    );
    const angefordert = angeforderteAktivitaet;
    angeforderteAktivitaet = undefined;
    // Frei riechen gehört zu keinem Durchgang — auch ein noch offener
    // bleibt unberührt liegen und wird beim nächsten Start wieder gefunden.
    if (angefordert === 'frei') {
      phase = 'frei';
      return;
    }
    if (!laufender && angefordert === 'reverse') {
      reverseSchritt = 'wahl';
      reverseAromaId = '';
      reverseEinschaetzung = '';
      phase = 'reverse';
      return;
    }
    if (!laufender) {
      // Kein laufender Durchgang mehr — evtl. gerade eben (normal) fertig
      // geworden, aber durch einen Neu-Mount (z. B. Bildschirmsperre) noch
      // nicht angesehen: die Ende-Zusammenfassung ginge sonst ersatzlos
      // verloren (Livebetrieb-Rückmeldung "Zusammenfassung kam nicht").
      // Kurzes Fenster, damit ein laengst betrachteter Abschluss nicht
      // Wochen spaeter ungefragt wieder aufploppt. Nur "normal": Kontrast/
      // Reverse loesen synchron im selben Funktionsaufruf auf (kein Remount
      // dazwischen im Normalfall), und ihre genaue Auflösungs-Formulierung
      // laesst sich aus den gespeicherten Daten nicht mehr rekonstruieren —
      // anders als rundenZeilen, das vollstaendig aus Uebungsantwort neu
      // gebaut wird.
      const ENDE_ANSICHT_FENSTER_MS = 5 * 60_000;
      const geradeFertig = eigene
        .filter((d) => d.art === 'normal' && d.status === 'abgeschlossen' && d.abgeschlossenAm !== undefined)
        .filter((d) => Date.now() - d.abgeschlossenAm! < ENDE_ANSICHT_FENSTER_MS)
        .reduce<(typeof eigene)[number] | undefined>(
          (bisher, d) => (!bisher || d.abgeschlossenAm! > bisher.abgeschlossenAm! ? d : bisher),
          undefined,
        );
      if (geradeFertig) {
        durchgang = geradeFertig;
        index = geradeFertig.beantwortet.length;
        phase = 'ende';
        return;
      }
      // Kein Treffer — z. B. ein wiederhergestellter Verlaufseintrag nach
      // echtem Prozess-Neustart, fuer den auch die IndexedDB nichts
      // Laufendes mehr kennt. Sauber zurueck statt eines leeren Bildschirms.
      verlassen = true;
      onZurueck();
      return;
    }
    durchgang = laufender;
    if (laufender.status === 'bereitlegen') {
      phase = 'bereitlegen';
      return;
    }
    if (laufender.art === 'kontrast') {
      kontrastIndex = Math.floor(laufender.beantwortet.length / 2);
      kontrastSchrittZuruecksetzen();
      phase = 'kontrast';
    } else if (laufender.art === 'reverse') {
      reverseAromaId = laufender.verdeckt[0] ?? '';
      reverseBegonnenAm = Date.now();
      reverseEinschaetzung = '';
      reverseSchritt = 'riechen';
      phase = 'reverse';
    } else {
      index = laufender.beantwortet.length;
      naechstesItemVorbereiten();
      phase = 'item';
    }
  }

  // Erst, wenn der Bestand geladen ist — nach einem Neuladen mitten im
  // Durchgang sah die Suche sonst eine leere Datenbank, fand nichts
  // Laufendes und schickte zurück auf die Übersicht. `untrack`, damit
  // spätere Schreibvorgänge (z. B. "Reverse üben" vor der Aromawahl, ganz
  // ohne Durchgang) die Suche nicht erneut auslösen.
  $effect(() => {
    if (aktiv && !durchgang && !verlassen && bestand.geladen) untrack(versucheWiederaufnahme);
  });

  // ---- Datenblatt-Overlay: Hardware-Zurück schliesst nur das Overlay ------
  // (Livebetrieb-Rückmeldung: bisher poppte Zurueck durch die ganze
  // 'uebungLaufend'-Route, weil das Overlay keinen eigenen Verlaufs-Eintrag
  // hatte.) navigation.ueberlagerungOeffnen()/-Schliessen() (navigation.svelte.ts)
  // geben ihm genau einen.
  // Nur auf offen/zu reagieren, nicht auf das Blatt selbst: ein Verweis im
  // Datenblatt (onVerweis) tauscht das Blatt aus, und ein Effekt auf
  // `datenblatt` lief dabei ab und neu an — history.back() und pushState
  // direkt hintereinander, das Back kam danach an und schloss das eben
  // geöffnete Verweis-Blatt wieder.
  const datenblattOffen = $derived(datenblatt !== undefined);
  $effect(() => {
    if (!datenblattOffen) return;
    navigation.ueberlagerungOeffnen();
    let ueberHardwareZurueck = false;
    const schliessen = () => {
      ueberHardwareZurueck = true;
      datenblatt = undefined;
    };
    window.addEventListener('popstate', schliessen);
    return () => {
      window.removeEventListener('popstate', schliessen);
      // Geschlossen ueber den Pfeil im Datenblatt (datenblatt = undefined
      // direkt gesetzt), nicht ueber Hardware-Zurueck — dann steht der
      // zusaetzliche Verlaufs-Eintrag noch und muss selbst abgeraeumt werden.
      if (!ueberHardwareZurueck) navigation.ueberlagerungSchliessen();
    };
  });
</script>

<!-- Die Riechpause als ruhiger Ring (Gestaltung Aromaschule, 08.11.2026):
     schließt sich in 25 Sekunden, statt nur eine Zahl im Knopf herunterzu-
     zählen. Die eine erlaubte Uhr der App (CLAUDE.md, "Kein Timer") — sie
     soll das Warten zur Atempause machen, nicht zum Countdown. -->
{#snippet direktKnopf()}
  <div class="knopfreihe">
    <Knopf stufe="still" onKlick={() => direktBenennenUmschalten(true)}>Ich weiß es — direkt benennen</Knopf>
  </div>
{/snippet}

{#snippet nummernraster(gewaehlt: string, onWahl: (id: string) => void)}
  <div class="nummernraster" role="group" aria-label="Fläschchennummer">
    {#each alleNachNummer as a (a.id)}
      <button
        type="button"
        class="rasterdeckel"
        class:gewaehlt={a.id === gewaehlt}
        aria-pressed={a.id === gewaehlt}
        onclick={() => onWahl(a.id)}>{a.nummer}</button
      >
    {/each}
  </div>
{/snippet}

{#snippet atempause()}
  <div class="atempause">
    <svg class="atem-ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle class="atem-spur" cx="18" cy="18" r="15" />
      <circle class="atem-fortschritt" cx="18" cy="18" r="15" style:animation-duration={`${PAUSE_SEKUNDEN}s`} />
    </svg>
    <span>Kurz durchatmen — die Nase sortiert sich.</span>
  </div>
{/snippet}

{#if datenblatt}
  <Aromadatenblatt blatt={datenblatt} onZurueck={() => (datenblatt = undefined)} onVerweis={(nummer) => (datenblatt = datenblattZu(nummer) ?? datenblatt)} />
{:else}
  <!-- Aromaschule ist ein eigener Hauptbereich (Tab-Wurzel) — auf der
       Übersicht deshalb gar keine Kopfzeile, wie Bar.svelte: der Tab zeigt
       den Namen schon aktiv an, die Begrüßung darunter trägt die
       Headline-Rolle. In der laufenden Aktivität bleibt die kleine
       Kopfzeile mit Rückweg wie bisher. -->
  {#if aktiv}
    <Kopfzeile titel="Aromaschule" {onZurueck}>
      {#snippet aktion()}
        {#if durchgang && durchgang.status !== 'abgeschlossen'}
          <Kontextmenue eintraege={[{ text: 'Abbrechen', kritisch: true, onWahl: durchgangAbbrechen }]} />
        {/if}
      {/snippet}
    </Kopfzeile>
  {/if}

  {#if !set}
    <p class="hinweis">Noch keine Aromen mit Fläschchennummern erfasst.</p>
  {:else if alleAromen.length === 0}
    <p class="hinweis">Noch keine Fläschchen erfasst.</p>
  {:else if !aktiv}
    <!-- Kopf der Aromaschule (E5, Lastenheft 4.4, Artboard `A-E5-Aroma`):
         Tageszeit-Zeile, Titel, eine Karte für den nächsten Durchgang und
         drei Kacheln. Kein Satz in Orange, keine Technik im Text. -->
    <!-- E5c (Julian 20.12.): Überschrift im selben Stil wie die übrigen
         Hauptbildschirme — Kopfzeile, Serif, groß. -->
    {#if tageszeitZeile}<p class="tageszeit-zeile">{tageszeitZeile}</p>{/if}
    <Kopfzeile titel="Aromaschule" gross />
    <section class="naechster" aria-labelledby="naechster-titel">
      <p class="naechster-titel" id="naechster-titel">Nächster Durchgang</p>
      <p class="naechster-meta">{DURCHGANG_GROESSE} Fläschchen · ca. {durchgangsMinuten(DURCHGANG_GROESSE, PAUSE_SEKUNDEN)} Min</p>
      <p class="fokus">{fokus}</p>
      <div class="naechster-knopf">
        <Knopf stufe="primaer" onKlick={durchgangStarten}>Durchgang starten</Knopf>
      </div>
    </section>
    <div class="schulkacheln">
      <Wertkachel label="Sicher" wert={`${sicherAnzahl} / ${alleAromen.length}`} />
      <Wertkachel
        label="Diese Woche"
        wert={wocheZiel ? `${wocheAnzahl} von ${wocheZiel}` : `${wocheAnzahl}`}
        unterzeile={zielfrequenzHinweis ? 'Ziel anpassen?' : wocheZiel ? 'Ziel ändern' : 'Ziel setzen'}
        onOeffnen={() => (wochenzielOffen = true)}
      />
      {#if verwechseltKachel}
        <!-- E5c: ein Paar aus zwei Namen passt nie in ein Drittel —
             eigene Zeile über die volle Breite. -->
        <div class="voll"><Wertkachel label="Verwechselt" wert={verwechseltKachel} /></div>
      {/if}
    </div>
    <WochenzielBlatt bind:offen={wochenzielOffen} />

    {#if zuletztKennengelerntOption}
      {@const z = zuletztKennengelerntOption}
      <!-- Was zuletzt neu dazukam, mit seiner Merkhilfe — persönlich und
           ehrlich, ohne Zähler oder Sammel-Optik (ux-regeln Regel 10). -->
      <div class="frage-block kennengelernt">
        <div class="aufloesung-kopf" style:--familie={z.kategorieId ? `var(--kat-${z.kategorieId})` : 'var(--spur)'}>
          {#if z.nummer !== undefined}<span class="deckel">{z.nummer}</span>{/if}
          <div>
            <p class="familie-kicker"><span class="familie-punkt"></span>Zuletzt kennengelernt</p>
            <p class="aroma-name mittel">{z.label}</p>
          </div>
        </div>
        {#if merkhilfeZu(z.nummer)}<p class="hinweis">{merkhilfeZu(z.nummer)}</p>{/if}
      </div>
    {/if}

    <!-- Mehr üben (Nachschärfung Etappe 7): eine Liste im Stil der
         Statistik statt zweier gleich großer Knöpfe und loser Karten —
         ein dominanter Knopf oben (ux-regeln Regel 3). -->
    <h2>Mehr üben</h2>
    <Blattliste>
      {#if kontrastKandidat}
        {@const ka = alleAromen.find((a) => a.id === kontrastKandidat.aId)}
        {@const kb = alleAromen.find((a) => a.id === kontrastKandidat.bId)}
        <button type="button" class="uebung-zeile" onclick={() => kontrastdurchgangStarten()}>
          <span class="deckel-paar">
            <span class="deckel klein" style:--familie={ka?.kategorieId ? `var(--kat-${ka.kategorieId})` : 'var(--spur)'}>{ka?.nummer}</span>
            <span class="deckel klein" style:--familie={kb?.kategorieId ? `var(--kat-${kb.kategorieId})` : 'var(--spur)'}>{kb?.nummer}</span>
          </span>
          <span class="uebung-text">
            <span class="uebung-name">{kontrastKandidatLabelA} ↔ {kontrastKandidatLabelB}</span>
            <span class="uebung-meta">oft verwechselt — als Kontrast üben</span>
          </span>
        </button>
      {/if}
      {#if reverseVorschlagOption}
        {@const r = reverseVorschlagOption}
        <div class="uebung-zeile-rahmen">
          <button type="button" class="uebung-zeile" onclick={reverseVorschlagUeben}>
            <span class="deckel klein" style:--familie={r.kategorieId ? `var(--kat-${r.kategorieId})` : 'var(--spur)'}>{r.nummer}</span>
            <span class="uebung-text">
              <span class="uebung-name">{r.label}</span>
              <span class="uebung-meta">schwer getan — gezielt reverse üben</span>
            </span>
          </button>
          {#if r.nummer !== undefined && datenblattZu(r.nummer)}
            <button type="button" class="uebung-neben" onclick={() => (datenblatt = datenblattZu(r.nummer!))}>Datenblatt</button>
          {/if}
        </div>
      {/if}
      <Blattzeile label="Reverse üben" meta="ein Aroma nennen, suchen, riechen" onKlick={reverseUeben} />
      <Blattzeile label="Frei riechen" meta="ein Aroma suchen und riechen, ohne Abfrage" onKlick={freiRiechen} />
    </Blattliste>

    <!-- Statistik als eigenständiger Eintrag, abgesetzt von den Übungen. -->
    <div class="statistik-eintrag">
      <Blattliste>
        <Blattzeile label="Statistik" meta="Woran du arbeitest, was du verwechselst, wie weit du bist" akzent onKlick={onOeffnenStatistik} />
      </Blattliste>
    </div>
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
  {:else if phase === 'bereitlegen'}
    <div class="frage-block">
      {#if durchgang?.art === 'kontrast' && kontrastPaarListe.length > 0}
        <p class="frage-satz">
          Leg {kontrastPaarListe.length === 1 ? 'das Paar' : `jedes der ${kontrastPaarListe.length} Paare`} für sich bereit und misch die zwei
          verdeckt — welches welches ist, soll erst deine Nase wissen.
        </p>
        {#each kontrastPaarListe as [a, b], i (a.id)}
          <p class="hinweis auftrag">Paar {i + 1}: {a.label} oder {b.label}</p>
          <div class="nummernliste">
            {#each [a.nummer, b.nummer].filter((n) => n !== undefined).sort((x, y) => x! - y!) as nummer (nummer)}
              <span class="nummer">{nummer}</span>
            {/each}
          </div>
        {/each}
      {:else}
        <p class="frage-satz">
          Leg diese {bereitlegenNummern.length} Fläschchen verdeckt bereit. {DURCHGANG_GROESSE} davon wirst du riechen — welche, entscheidet
          dein Griff.
        </p>
        <div class="nummernliste">
          {#each bereitlegenNummern as nummer (nummer)}
            <span class="nummer">{nummer}</span>
          {/each}
        </div>
      {/if}
      <div class="knopfreihe">
        <Knopf stufe="primaer" onKlick={bereitgelegt}>Liegt bereit</Knopf>
      </div>
    </div>
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
  {:else if phase === 'item' && item}
    <p class="fortschritt">{index + 1} von {DURCHGANG_GROESSE}</p>

    <!-- Ein Item ist eine Karte, die wächst (Gestaltung Aromaschule,
         08.11.2026): Tipp und Nummer schrumpfen zu einer Protokollzeile, die
         Auflösung wächst darunter — statt drei gestapelter Karten. -->
    <div class="frage-block">
      {#if itemPhase === 'raten'}
        <p class="frage-satz">Zieh eins, ohne hinzusehen. Riech in Ruhe, ruhig zweimal.</p>
        {#if direktBenennen && item.formStufe !== 'c'}
          <p class="frage-titel">Was riechst du?</p>
          <AuswahlListe optionen={namenOptionen} wert={tipAroma} onWahl={(w) => (tipAroma = w)} platzhalter="dein Tipp …" suchbar />
          <div class="knopfreihe">
            <Knopf stufe="still" onKlick={() => direktBenennenUmschalten(false)}>Doch über die Familie</Knopf>
          </div>
        {:else if item.formStufe === 'a'}
          <p class="frage-titel">Welche Familie riechst du?</p>
          {#key item}
            <AuswahlListe optionen={familien} wert={tipFamilie} onWahl={familieGewaehlt} platzhalter="Familie wählen …" />
          {/key}
          {#if !tipFamilie}{@render direktKnopf()}{/if}
          {#if tipFamilie && !mitbenennen}
            <div class="knopfreihe">
              <Knopf stufe="still" onKlick={() => (mitbenennen = true)}>Auch das Aroma benennen</Knopf>
            </div>
          {:else if tipFamilie}
            <p class="frage-titel zweite-frage">Welches Aroma aus „{familieVon(tipFamilie)}“?</p>
            {#key tipFamilie}
              <AuswahlListe
                optionen={aromenDerGewaehltenFamilie}
                wert={tipAroma}
                onWahl={(w) => (tipAroma = w)}
                platzhalter="Aroma wählen …"
                suchbar
              />
            {/key}
            <div class="knopfreihe">
              <Knopf stufe="still" onKlick={() => ((mitbenennen = false), (tipAroma = ''))}>Nur die Familie</Knopf>
            </div>
          {/if}
        {:else if item.formStufe === 'b'}
          <p class="frage-titel">Welche Familie riechst du?</p>
          {#key item}
            <AuswahlListe optionen={familien} wert={tipFamilie} onWahl={familieGewaehlt} platzhalter="Familie wählen …" />
          {/key}
          {#if !tipFamilie}{@render direktKnopf()}{/if}
          {#if tipFamilie}
            <p class="frage-titel zweite-frage">Und welches Aroma aus „{familieVon(tipFamilie)}“?</p>
            {#key tipFamilie}
              <AuswahlListe
                optionen={aromenDerGewaehltenFamilie}
                wert={tipAroma}
                onWahl={(w) => (tipAroma = w)}
                platzhalter="Aroma wählen …"
                suchbar
              />
            {/key}
          {/if}
        {:else}
          <p class="frage-titel">Was riechst du?</p>
          {#key item}
            <AuswahlListe optionen={namenOptionen} wert={tipAroma} onWahl={(w) => (tipAroma = w)} platzhalter="dein Tipp …" suchbar />
          {/key}
        {/if}
        <Schalter label="eher geraten" an={tipGeraten} onWahl={(w) => (tipGeraten = w)} />
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={zurNummer} deaktiviert={!tippVollstaendig}>Weiter</Knopf>
        </div>
      {:else if itemPhase !== 'aufgeloest'}
        <p class="protokoll">
          {tippZusammenfassung}{#if itemPhase !== 'nummer' && tipNummer}<span class="protokoll-trenner">{'\u00a0·\u00a0'}</span>{nummernOptionen.find((n) => n.wert === tipNummer)?.label ?? ''}{/if}
        </p>
      {/if}

      {#if itemPhase === 'nummer'}
        <p class="frage-satz abschnitt">Augen auf. Welche Nummer trägt das Fläschchen?</p>
        {@render nummernraster(tipNummer, nummerGewaehlt)}
        <!-- Bestätigung klebt am unteren Rand (Rückmeldung 29.11.2026): nach
             dem Antippen einer Nummer weiter unten im Raster musste zum
             „auflösen" gescrollt werden. Kein Dialog darüber — „bewusst kein
             Bottom Sheet" (docs/ux-regeln.md, Regel 4); die Leiste bleibt im
             Seitenfluss und hängt sich nur an den Rand des Bildausschnitts. -->
        <div class="bestaetigung">
        {#if nummerRueckfrage}
          {@const nr = alleAromen.find((a) => a.id === tipNummer)}
          <p class="hinweis auftrag">
            {#if nummerRueckfrage === 'schonGezogen'}
              Nr. {nr?.nummer} war in diesem Durchgang schon dran. Stimmt die Nummer?
            {:else}
              Nr. {nr?.nummer} gehört nicht zu den Fläschchen, die für diesen Durchgang bereitliegen. Stimmt die Nummer?
            {/if}
          </p>
          {#if !effektiverZustand(staende.get(tipNummer), Date.now()).eingefuehrt}
            <p class="hinweis">Es wäre ein neues Aroma — mit einer falschen Nummer lernst du den Geruch unter falschem Namen.</p>
          {/if}
          <div class="knopfreihe">
            <Knopf stufe="primaer" onKlick={() => nummerGewaehlt('')}>Andere Nummer</Knopf>
            <Knopf onKlick={() => nachNummer(true)}>Stimmt so</Knopf>
          </div>
        {:else}
          <div class="knopfreihe">
            <Knopf stufe="primaer" onKlick={() => nachNummer()} deaktiviert={!tipNummer}>
              {tipNummer ? `Nr. ${alleAromen.find((a) => a.id === tipNummer)?.nummer} · auflösen` : 'auflösen'}
            </Knopf>
          </div>
        {/if}
        </div>
      {/if}

      {#if itemPhase === 'beschreiben'}
        <p class="hinweis auftrag abschnitt">Ein neuer Geruch. Bevor er einen Namen bekommt: wie riecht er für dich?</p>
        <p class="frage-satz">Tipp an, was passt. Mehrere gehen, keins ist falsch.</p>
        <Einzelauswahl optionen={beschreibungsOptionen} gewaehlt={beschreibung} onWahl={beschreibungUmschalten} />
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={aufloesen}>Auflösen</Knopf>
        </div>
      {/if}

      {#if itemPhase === 'aufgeloest' && letzteAuswertung}
        {@const aroma = letzteAuswertung.tatsaechlicheOption}
        <!-- Die Auflösung als Moment: der Name trägt, nicht das Urteil. Die
             Familienfarbe (K36, erweitert 08.11.2026) erscheint erst hier —
             vor der Antwort verriete sie die Familie. -->
        <div class="aufloesung" style:--familie={aroma.kategorieId ? `var(--kat-${aroma.kategorieId})` : 'var(--spur)'}>
          <div class="aufloesung-kopf">
            {#if aroma.nummer !== undefined}<span class="deckel">{aroma.nummer}</span>{/if}
            <div>
              {#if aroma.kategorieId}<p class="familie-kicker"><span class="familie-punkt"></span>{familieVon(aroma.kategorieId)}</p>{/if}
              <p class="aroma-name">{aroma.label}</p>
            </div>
          </div>
          <p class="urteil-zeile">
            {#if letzteAuswertung.ergebnis === 'richtig'}
              Getroffen.
            {:else if letzteAuswertung.ergebnis === 'teilweise'}
              Die Familie stimmt — deine Vermutung war {letzteAuswertung.vermutung}.
            {:else}
              Deine Vermutung: {letzteAuswertung.vermutung}.
            {/if}
          </p>
          {#if letzteAuswertung.lernstandHinweis}
            <p class="hinweis">{letzteAuswertung.lernstandHinweis}</p>
          {/if}
          {#if letzteAuswertung.nachriechen}
            <p class="hinweis auftrag">Noch einmal, jetzt mit Namen. So riecht {aroma.label}.</p>
            {#if letzteAuswertung.beschreibung}
              <p class="hinweis">Deine Worte: {letzteAuswertung.beschreibung.join(', ')}</p>
            {/if}
            {#if letzteAuswertung.nachriechen.merkhilfe}
              <p class="hinweis">{letzteAuswertung.beschreibung ? 'Datenblatt: ' : ''}{letzteAuswertung.nachriechen.merkhilfe}</p>
            {/if}
            {#if letzteAuswertung.nachriechen.tipp?.merkhilfe}
              <p class="hinweis">Zum Vergleich, {letzteAuswertung.nachriechen.tipp.label}: {letzteAuswertung.nachriechen.tipp.merkhilfe}</p>
            {/if}
          {/if}
          {#if letzteAuswertung.unerwarteteNummer}
            <p class="hinweis">Dieses Fläschchen gehörte nicht zu den zwölf, die für diesen Durchgang bereitlagen — trotzdem gewertet.</p>
          {/if}
          {#if aroma.verwandte && aroma.verwandte.length > 0}
            <p class="verwandte">
              Verwandt: {aroma.verwandte
                .map((id) => alleAromen.find((a) => a.id === id)?.label)
                .filter(Boolean)
                .join(', ')}
            </p>
          {/if}
          <div class="knopfreihe">
            {#if letzteAuswertung.nachriechen && !nachgerochenErledigt}
              <Knopf stufe="primaer" onKlick={nachgerochen}>Nachgerochen</Knopf>
            {:else}
              <Knopf stufe="primaer" onKlick={weiterNachAufloesung} deaktiviert={pauseRest > 0}>
                Weiter
              </Knopf>
            {/if}
            {#if aroma.nummer !== undefined && datenblattZu(aroma.nummer)}
              <Knopf onKlick={() => (datenblatt = datenblattZu(aroma.nummer!))}>Datenblatt ansehen</Knopf>
            {/if}
          </div>
          {#if pauseRest > 0}{@render atempause()}{/if}
        </div>
      {/if}
    </div>
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
  {:else if phase === 'kontrast' && kontrastOptionen.length === 2}
    <p class="fortschritt">Paar {kontrastIndex + 1} von {kontrastPaarListe.length}</p>
    <div class="frage-block">
      <p class="hinweis auftrag">{kontrastOptionen[0]!.label} oder {kontrastOptionen[1]!.label}</p>
      {#if kontrastSchritt === 'erstesRiechen'}
        <p class="frage-satz">Probe 1: zieh eins der beiden, ohne hinzusehen, und riech in Ruhe.</p>
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={kontrastErstesGerochen}>Gerochen</Knopf>
        </div>
      {:else if kontrastSchritt === 'zweitesRiechen'}
        <p class="frage-satz">Probe 2: das andere, wieder ohne hinzusehen.</p>
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={() => (kontrastSchritt = 'frage')} deaktiviert={pauseRest > 0}>
            Weiter
          </Knopf>
        </div>
        {#if pauseRest > 0}{@render atempause()}{/if}
      {:else if kontrastSchritt === 'frage'}
        <p class="frage-titel">Welche Probe war welche?</p>
        <Segment optionen={kontrastFrageOptionen} wert={kontrastReihenfolge} onWahl={(w) => (kontrastReihenfolge = w)} />
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={() => (kontrastSchritt = 'nummer')} deaktiviert={!kontrastReihenfolge}>Weiter</Knopf>
        </div>
      {:else if kontrastSchritt === 'nummer'}
        <p class="frage-satz">Augen auf. Welche Nummer trägt Probe 1?</p>
        {@render nummernraster(kontrastErsteNummer, kontrastNummerGewaehlt)}
        <div class="bestaetigung">
        {#if kontrastRueckfrage}
          <p class="hinweis auftrag">
            Nr. {alleAromen.find((a) => a.id === kontrastErsteNummer)?.nummer} ist keins der beiden angekündigten Fläschchen. Stimmt die Nummer?
          </p>
          <div class="knopfreihe">
            <Knopf stufe="primaer" onKlick={() => kontrastNummerGewaehlt('')}>Andere Nummer</Knopf>
            <Knopf onKlick={() => kontrastAufloesen(true)}>Stimmt so</Knopf>
          </div>
        {:else}
          <div class="knopfreihe">
            <Knopf stufe="primaer" onKlick={() => kontrastAufloesen()} deaktiviert={!kontrastErsteNummer}>
              {kontrastErsteNummer ? `Nr. ${alleAromen.find((a) => a.id === kontrastErsteNummer)?.nummer} · auflösen` : 'auflösen'}
            </Knopf>
          </div>
        {/if}
        </div>
      {:else if kontrastSchritt === 'aufgeloest'}
        {#if kontrastUnerwartet}
          <p class="hinweis">Diese Nummer gehörte zu keinem der beiden angekündigten Fläschchen — dieses Paar bleibt unbewertet.</p>
        {:else if kontrastAuswertung}
          <div class="aufloesung">
            {#each [kontrastAuswertung.ersteOption, kontrastAuswertung.zweiteOption] as probe, i (probe.id)}
              <div class="aufloesung-kopf" style:--familie={probe.kategorieId ? `var(--kat-${probe.kategorieId})` : 'var(--spur)'}>
                {#if probe.nummer !== undefined}<span class="deckel">{probe.nummer}</span>{/if}
                <div>
                  <p class="familie-kicker"><span class="familie-punkt"></span>Probe {i + 1}</p>
                  <p class="aroma-name mittel">{probe.label}</p>
                </div>
              </div>
            {/each}
            <p class="urteil-zeile">{kontrastAuswertung.ergebnis === 'richtig' ? 'Auseinandergehalten.' : 'Vertauscht.'}</p>
            {#if kontrastAuswertung.nachriechen}
              <p class="hinweis auftrag">
                Noch einmal beide, direkt nacheinander, jetzt mit Namen: erst {kontrastAuswertung.ersteOption.label}, dann {kontrastAuswertung.zweiteOption.label}.
              </p>
              {#if kontrastAuswertung.nachriechen.ersteMerkhilfe}
                <p class="hinweis">{kontrastAuswertung.ersteOption.label}: {kontrastAuswertung.nachriechen.ersteMerkhilfe}</p>
              {/if}
              {#if kontrastAuswertung.nachriechen.zweiteMerkhilfe}
                <p class="hinweis">{kontrastAuswertung.zweiteOption.label}: {kontrastAuswertung.nachriechen.zweiteMerkhilfe}</p>
              {/if}
            {/if}
          </div>
        {/if}
        <div class="knopfreihe">
          {#if kontrastAuswertung?.nachriechen && !kontrastNachgerochenErledigt}
            <Knopf stufe="primaer" onKlick={kontrastNachgerochen}>Nachgerochen</Knopf>
          {:else if kontrastLetztesPaar}
            <Knopf stufe="primaer" onKlick={zurueckZurUebersicht}>Zur Übersicht</Knopf>
            <Knopf stufe="sekundaer" onKlick={zurStatistik}>Zur Statistik</Knopf>
          {:else}
            <Knopf stufe="primaer" onKlick={kontrastWeiter} deaktiviert={pauseRest > 0}>
              Nächstes Paar
            </Knopf>
          {/if}
        </div>
        {#if pauseRest > 0}{@render atempause()}{/if}
      {/if}
    </div>
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
  {:else if phase === 'reverse'}
    <div class="frage-block">
      {#if reverseSchritt === 'wahl'}
        <p class="frage-satz">Welches Aroma willst du reverse üben?</p>
        <AuswahlListe
          optionen={nummernOptionen}
          wert={reverseAromaId}
          onWahl={(w) => (reverseAromaId = w)}
          platzhalter="Aroma oder Nummer suchen …"
          suchbar
        />
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={reverseDurchgangStarten} deaktiviert={!reverseAromaId}>Weiter</Knopf>
        </div>
      {:else if reverseSchritt === 'riechen' && reverseOption}
        <p class="frage-titel">{reverseOption.label}</p>
        <p class="frage-satz">
          Stell dir vor, wie es riecht. Dann öffne Nr. {reverseOption.nummer} und riech.
        </p>
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={() => (reverseSchritt = 'einschaetzung')}>Gerochen</Knopf>
        </div>
      {:else if reverseSchritt === 'einschaetzung'}
        <p class="frage-titel">Getroffen?</p>
        <Segment
          optionen={[
            { wert: 'getroffen', label: 'getroffen' },
            { wert: 'daneben', label: 'daneben' },
          ]}
          wert={reverseEinschaetzung}
          onWahl={(w) => (reverseEinschaetzung = w)}
        />
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={reverseAufloesen} deaktiviert={!reverseEinschaetzung}>Fertig</Knopf>
        </div>
      {:else if reverseSchritt === 'fertig'}
        <p class="frage-satz">Notiert — reine Übung, an deinem Lernplan ändert das nichts.</p>
        <div class="knopfreihe">
          <Knopf stufe="primaer" onKlick={zurueckZurUebersicht}>Zur Übersicht</Knopf>
          <Knopf stufe="sekundaer" onKlick={zurStatistik}>Zur Statistik</Knopf>
        </div>
      {/if}
    </div>
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
  {:else if phase === 'frei'}
    <div class="frage-block">
      <p class="frage-satz">Welches Aroma willst du riechen?</p>
      <AuswahlListe optionen={freiOptionen} wert="" onWahl={freiGewaehlt} platzhalter="Aroma oder Nummer suchen …" suchbar />
      <p class="hinweis">Ohne Abfrage — an deinem Lernplan ändert das nichts.</p>
    </div>
    {#if fehler}<p class="fehler">{fehler}</p>{/if}
  {:else if phase === 'ende'}
    {#snippet rundenInhalt(zeile: RundenZeile)}
      {#if zeile.nummer !== undefined}
        <span class="deckel klein" style:--familie={zeile.kategorieId ? `var(--kat-${zeile.kategorieId})` : 'var(--spur)'}>{zeile.nummer}</span>
      {/if}
      <span class="runden-haupt">
        <span class="runden-label">{zeile.label}</span>
        {#if zeile.hinweis}<span class="runden-hinweis">{zeile.hinweis}</span>{/if}
      </span>
      <span class="runden-ergebnis" class:richtig={zeile.ergebnis === 'richtig'}>{zeile.ergebnisText}</span>
    {/snippet}
    <div class="block">
      <p class="ende-kopf">Heute gerochen — {richtigAnzahl} von {rundenZeilen.length} getroffen.</p>
      {#if meilenstein}<p class="ende-meilenstein">{meilenstein}</p>{/if}
      {#if rueckblick.length > 0}
        <ul class="rueckblick">
          {#each rueckblick as satz, i (i)}<li>{satz}</li>{/each}
        </ul>
      {/if}
      <Blattliste>
        {#each rundenZeilen as zeile, index (index)}
          {#if datenblattVorhanden(zeile.nummer)}
            <button type="button" class="runden-zeile" onclick={() => (datenblatt = datenblattZu(zeile.nummer!))}>
              {@render rundenInhalt(zeile)}
            </button>
          {:else}
            <div class="runden-zeile runden-zeile-statisch">
              {@render rundenInhalt(zeile)}
            </div>
          {/if}
        {/each}
      </Blattliste>
      <p class="hinweis">Die Zusatzfläschchen bleiben unaufgelöst.</p>
    </div>
    <div class="knopfreihe">
      <Knopf stufe="primaer" onKlick={zurueckZurUebersicht}>Zur Übersicht</Knopf>
      <Knopf stufe="sekundaer" onKlick={zurStatistik}>Zur Statistik</Knopf>
    </div>
  {/if}
{/if}

<style>
  .block {
    margin-bottom: var(--r4);
  }
  /* Begrüßung — 1:1 aus Bar.svelte übernommen (dort ausführlich begründet:
     Abstand/Umbruch statt groesserer Schrift fuer Praesenz). Dritter
     Aufrufer desselben Musters nach den Kennzahl-Kacheln. Fuellt zusammen
     mit der Reverse-Vorschlag-Zeile unten die Flaeche, die vorher leer
     unter den Knoepfen stand (Livebetrieb-Rueckmeldung "sieht leer aus"). */
  /* Kopf der Aromaschule (E5, 4.4) — Tageszeit eine Zeile, gedämpft. */
  .tageszeit-zeile {
    margin: 0 0 var(--r1);
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .naechster {
    margin: 0 0 var(--r3);
    padding: var(--r4);
    border-radius: var(--r-karte);
    background: var(--blatt);
    box-shadow: var(--schatten-karte);
  }
  .naechster-titel {
    margin: 0;
    font-family: var(--schrift-serif);
    font-size: var(--fs-name);
    font-weight: var(--gw-name);
    color: var(--tinte);
  }
  .naechster-meta {
    margin: 2px 0 var(--r3);
    font-family: var(--schrift-sans);
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .fokus {
    margin: 0 0 var(--r4);
    font-family: var(--schrift-serif);
    font-size: var(--fs-text);
    line-height: 1.45;
    color: var(--tinte);
  }
  .naechster-knopf {
    display: flex;
    flex-direction: column;
  }
  .schulkacheln {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--r2);
    margin: 0 0 var(--r5);
  }
  .schulkacheln .voll {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
  }
  /* Kennzahl-Kacheln — 1:1 aus Bar.svelte übernommen (dort ausführlich
     begründet: Zeilenklammerung, Mindestbreite gegen horizontales Scrollen
     auf dem S25, kurze statt umgebrochener Labels). Zwei rotierende Fakten
     aus domain/uebungsauswertung.ts::uebungsKennzahlenPool statt der
     rohen Fünf-Boxen-Liste, die vorher hier stand (die volle Aufschlüsselung
     lebt jetzt auf der Statistik-Seite). */
  /* Rückmeldung 2026-09-17: die Übersicht sollte denselben Dashboard-
     Charakter haben wie Bar.svelte — eine klare Primäraktion ohne
     Kartenrahmen (wie dort "Getränk wählen"), statt in einer Knopfreihe mit
     zwei weiteren Aktionen zu stehen. */
  .statistik-eintrag {
    margin-top: var(--r5);
  }
  .uebung-zeile-rahmen {
    display: flex;
    align-items: center;
  }
  .uebung-zeile {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--r3);
    width: 100%;
    min-height: var(--blattzeile);
    /* 6 px seitlich wie die Blattzeilen darunter (dort der Standardeinzug
       eines Knopfs), damit Deckel und Zeilentexte auf einer Kante stehen. */
    padding: var(--r2) 6px;
    border: none;
    background: transparent;
    text-align: left;
    font-family: var(--schrift-sans);
    cursor: pointer;
  }
  .uebung-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  /* Aromanamen sind Inhalt — Serif in einem eigenen Block ohne cursor
     (tests/bildsprache.test.ts prüft je Block). */
  .uebung-name {
    font-family: var(--schrift);
    font-size: var(--fs-bedienwort);
    color: var(--tinte);
  }
  .uebung-meta {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  .uebung-neben {
    flex: none;
    min-height: var(--treffer);
    padding: 0 0 0 var(--r3);
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--akzent);
    cursor: pointer;
  }
  .deckel-paar {
    display: flex;
    flex: none;
  }
  .deckel-paar .deckel + .deckel {
    margin-left: -8px;
  }
  /* Vorschlags-Karten — 1:1 aus Bar.svelte übernommen (.bestandkarte/
     .bestandliste dort, Zeilen 712-781): Blattfläche + Schatten statt Rand,
     Serif für den Namen. Kontrastdurchgang- und Reverse-Vorschlag sind
     dieselbe Art Information wie Bars Bestandskarten — "das fällt gerade
     auf", ganze Karte tippbar, keine eigene Bildsprache dafür nötig. Ohne
     die dortigen Dringlichkeits-Farbvarianten (kritisch/achtung/info): hier
     ist kein Vorschlag dringend. */
  /* Weiße Fläche wie Bar.svelte (.fastway-frage, Getränke-Kacheln) statt
     freien Texts auf der Seitenfläche — Livebetrieb-Rückmeldung "sieht nicht
     sonderlich schön aus". Trägt jeden Schritt der laufenden Übung
     (Bereitlegen, jeder der drei gestapelten Item-Blöcke, Kontrast, Reverse)
     sowie auf der Übersicht die Knopfreihe und den Reverse-Vorschlag. */
  .frage-block {
    margin-bottom: var(--r5);
    background: var(--blatt);
    border-radius: var(--r-karte);
    padding: var(--r4);
  }
  .fortschritt {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r3);
  }
  /* Stimme der Aromaschule (08.11.2026): Sätze sind Inhalt, also Serif in
     Textfarbe — nicht der kleine graue Apparat-Ton. Sans bleibt für Zähler,
     Protokollzeile und Kicker. */
  .frage-titel {
    font-size: var(--fs-objekt);
    line-height: 1.25;
    letter-spacing: -0.01em;
    color: var(--tinte);
    margin: 0 0 var(--r2);
  }
  .frage-titel.zweite-frage {
    margin-top: var(--r4);
  }
  .frage-satz {
    font-family: var(--schrift);
    font-size: var(--fs-bedienwort);
    line-height: 1.45;
    color: var(--satz);
    margin: 0 0 var(--r3);
  }
  .verwandte {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r3);
  }
  .nummernliste {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r2);
  }
  .nummer {
    min-width: var(--treffer);
    min-height: var(--treffer);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 var(--r2);
    background: var(--vertiefung);
    border-radius: var(--r-pille);
    font-family: var(--schrift-sans);
    font-variant-numeric: var(--zahl-features);
    color: var(--tinte);
  }
  .knopfreihe {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--r2);
    margin-top: var(--r3);
  }
  .hinweis {
    color: var(--gedaempft);
    font-family: var(--schrift);
    font-size: var(--fs-satz);
    line-height: 1.55;
  }
  /* Die Aufforderung zum Nachriechen ist eine Handlung, kein Nebenbei — sie
     steht in Textfarbe über der gedämpften Merkhilfe. */
  .hinweis.auftrag {
    color: var(--satz);
    font-size: var(--fs-bedienwort);
  }

  /* ---- Ein Item als wachsende Karte, Auflösung als Moment (Gestaltung
     Aromaschule, 08.11.2026) ------------------------------------------- */
  /* Dieselbe Anordnung wie das Raster der Statistik (6 Spalten), damit eine
     Nummer an derselben Stelle steht — aber tippbar und neutral. */
  .nummernraster {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    /* Enger als die Statistik: zehn Reihen sollen samt „auflösen" auf einen
       Telefonbildschirm passen. 44 px bleibt die Mindest-Trefferfläche. */
    gap: var(--r1) var(--r2);
    justify-items: center;
    margin: var(--r3) 0;
  }
  .rasterdeckel {
    width: 100%;
    max-width: 44px;
    aspect-ratio: 1;
    border: none;
    border-radius: 50%;
    background: var(--vertiefung);
    color: var(--tinte);
    font-family: var(--schrift-sans);
    font-size: var(--fs-bedienwort);
    font-variant-numeric: tabular-nums lining-nums;
    cursor: pointer;
    transition: background var(--t-auswahl) var(--e-rein);
  }
  .rasterdeckel.gewaehlt {
    background: var(--fuellung);
    color: var(--auf-fuellung);
  }
  /* Klebt am unteren Rand von .inhalt (Rahmen.svelte), solange das Raster
     darüber hinausreicht — der Knopf ist nach jedem Tipp im Daumenbereich. */
  .bestaetigung {
    position: sticky;
    bottom: 0;
    z-index: 1;
    /* Volle Kartenbreite, damit das Raster nicht seitlich darunter
       hervorschaut; Blattfläche wie die Karte, sonst stünde ein Fremdkörper. */
    margin: 0 calc(-1 * var(--r4));
    padding: var(--r2) var(--r4) var(--r3);
    background: var(--blatt);
  }
  .bestaetigung .knopfreihe {
    margin-top: 0;
  }
  .protokoll {
    font-family: var(--schrift-sans);
    font-size: var(--fs-erklaerung);
    color: var(--gedaempft);
    margin: 0;
  }
  .protokoll-trenner {
    color: var(--spur);
  }
  .abschnitt {
    margin-top: var(--r4);
  }
  .aufloesung {
    margin-top: var(--r4);
    padding-top: var(--r4);
    border-top: 1px solid var(--linie);
    animation: auftauchen var(--t-uebernehmen) var(--e-rein);
  }
  /* Ohne Protokollzeile darüber (Item aufgelöst, Kontrast) beginnt die
     Auflösung oben in der Karte — keine Linie, kein leerer Streifen. */
  .aufloesung:first-child {
    margin-top: 0;
    padding-top: 0;
    border-top: none;
  }
  @keyframes auftauchen {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  .aufloesung-kopf {
    display: flex;
    align-items: center;
    gap: var(--r3);
    margin-bottom: var(--r3);
  }
  /* E5c: lange Namen („Zartbitterschokolade“) brechen um, statt aus der
     Karte zu laufen (gefunden von npm run pruefen:mobil). */
  .aufloesung-kopf > div {
    min-width: 0;
  }
  /* Der Deckel: dieselbe runde Nummer wie beim Bereitlegen, hier mit dem
     dünnen Rand in der Familienfarbe. */
  .deckel {
    flex: none;
    width: 56px;
    height: 56px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--vertiefung);
    box-shadow: inset 0 0 0 2px var(--familie);
    font-family: var(--schrift-sans);
    font-size: var(--fs-wert);
    font-weight: 500;
    font-variant-numeric: tabular-nums lining-nums;
    color: var(--tinte);
  }
  .familie-kicker {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 0 2px;
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    color: var(--gedaempft);
    font-weight: var(--gw-stark);
  }
  .familie-punkt {
    width: var(--zeichen);
    height: var(--zeichen);
    border-radius: 50%;
    background: var(--familie);
  }
  .aroma-name {
    margin: 0;
    overflow-wrap: anywhere;
    hyphens: auto;
    font-family: var(--schrift);
    font-size: var(--fs-blattitel);
    font-weight: 600;
    line-height: 1.12;
    letter-spacing: -0.02em;
    color: var(--tinte);
  }
  .urteil-zeile {
    margin: 0 0 var(--r2);
    font-size: var(--fs-bedienwort);
    font-style: italic;
    color: var(--satz);
  }
  .aroma-name.mittel {
    font-size: var(--fs-titel);
  }
  .deckel.klein {
    width: 36px;
    height: 36px;
    font-size: var(--fs-meta);
    box-shadow: inset 0 0 0 1.5px var(--familie);
  }
  .kennengelernt .hinweis {
    margin: 0;
  }
  .atempause {
    display: flex;
    align-items: center;
    gap: var(--r2);
    margin-top: var(--r3);
    font-family: var(--schrift);
    font-size: var(--fs-satz);
    font-style: italic;
    color: var(--gedaempft);
  }
  .atem-ring {
    width: 28px;
    height: 28px;
    flex: none;
    transform: rotate(-90deg);
  }
  .atem-spur,
  .atem-fortschritt {
    fill: none;
    stroke-width: 2.5;
  }
  .atem-spur {
    stroke: var(--vertiefung);
  }
  /* Umfang 2·π·15 ≈ 94,25 — der Ring schließt sich einmal, linear. */
  .atem-fortschritt {
    stroke: var(--akzent);
    stroke-linecap: round;
    stroke-dasharray: 94.25;
    stroke-dashoffset: 94.25;
    animation-name: atem-schliessen;
    animation-timing-function: linear;
    animation-fill-mode: forwards;
  }
  @keyframes atem-schliessen {
    to {
      stroke-dashoffset: 0;
    }
  }
  /* Ende-Screen (Rueckmeldung 2026-09-18: vorher ueber muster/Werteliste.svelte
     gebaut — ein Muster fuer Label+Zahl+Einheit, falsch fuer eine Ergebnis-
     liste. Der Aromaname ist hier der Inhalt, nicht das Label. */
  .ende-kopf {
    font-size: var(--fs-urteil);
    color: var(--tinte);
    margin: 0 0 4px;
  }
  .ende-meilenstein {
    /* E1b: ein Satz zum Lesen ist Inhalt — Serif. */
    font-family: var(--schrift-serif);
    font-size: var(--fs-satz);
    color: var(--gedaempft);
    margin: 0 0 var(--r3);
  }
  /* Rückblick am Ende — Sätze, keine Kennzahlen; derselbe ruhige Ton wie
     die Einordnung auf der Übersicht. */
  .rueckblick {
    /* E1b: ein Satz zum Lesen ist Inhalt — Serif. */
    font-family: var(--schrift-serif);
    list-style: none;
    margin: 0 0 var(--r4);
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
  .rueckblick li {
    font-size: var(--fs-bedienwort);
    line-height: 1.5;
    color: var(--satz);
    padding-left: var(--r3);
    border-left: 2px solid var(--spur);
  }
  .runden-zeile {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
    width: 100%;
    min-height: var(--blattzeile);
    border: none;
    background: transparent;
    font-family: var(--schrift-sans);
    text-align: left;
    cursor: pointer;
  }
  .runden-zeile-statisch {
    cursor: default;
  }
  .runden-haupt {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  /* Aromaname ist Inhalt, nicht Apparat — Serif nach der Projektregel
     "Serif traegt den Inhalt, Sans nur den Apparat". Eigener Block ohne
     cursor/background, deshalb ohne "Serif bewusst"-Vermerk noetig
     (tests/bildsprache.test.ts prueft pro Block, nicht pro Zeile). */
  .runden-label {
    font-family: var(--schrift);
    font-size: var(--fs-bedienwort);
    color: var(--tinte);
  }
  .runden-hinweis {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  .runden-ergebnis {
    flex-shrink: 0;
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
  }
  .runden-ergebnis.richtig {
    color: var(--satz);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-top: var(--r2);
  }
</style>
