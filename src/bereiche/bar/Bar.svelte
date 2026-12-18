<script lang="ts">
  // Die Bar — Start. Paket 07: Begruessung + Zwei-Tap-Kacheln nach
  // Decay-Ranking (domain/ranking.ts::rangiereGetraenke), kein Anheften —
  // reine Reihenfolge, wie besprochen und in domain/ranking.test.ts geprueft.
  //
  // Kopfzeile "Bar" ist bewusst entfernt — Abweichung von der pauschalen
  // Root-Tab-Regel (siehe Kommentar in muster/Kopfzeile.svelte). Die
  // Begruessung uebernimmt die Headline-Rolle, die Tab-Leiste zeigt "Bar"
  // ohnehin schon aktiv an — ein dritter Hinweis waere Redundanz.
  //
  // "Getraenk waehlen" statt "Bestellung aufnehmen": der alte Text war
  // Personal-/Gastro-Sprache ("eine Bestellung entgegennehmen"), falsch fuer
  // den Fall "ich will einen dritten Kaffee, nur fuer mich". Die Technik
  // dahinter aendert sich kaum — BestellungAufnehmen.svelte waehlt die
  // Standardperson schon heute automatisch vor.

  import { untrack } from 'svelte';
  import { zahl } from '../../domain/zahl';
  import { bestand, schreiben } from '../bestand.svelte';
  import { rangiereGetraenke, vorbelegung } from '../../domain/ranking';
  import { begruessung } from '../../domain/begruessung';
  import { zustandLesen, zustandBeobachten, wartetSeit, type CloudZustand } from '../../daten/cloud';
  import { bohnenSchnittmenge } from '../../domain/getraenk';
  import { restGramm, geschaetzteBezuege, benoetigtProBezug, altersTage, brauchtAufmerksamkeit } from '../../domain/vorrat';
  import { offeneBeobachtungen } from '../../domain/beobachtungen';
  import { insBildRuecken } from '../../muster/insBildRuecken';
  import {
    sortiereUndDeckeln,
    restmengeUnbekannt,
    dialinOffen,
    anzahlUebungFaellig,
    kennzahlenPool,
    waehleKennzahlen,
    meistgenutzteKaffeeId,
    type MeldungsArt,
    type Kennzahl,
  } from '../../domain/hinweise';
  import { effektiverZustand } from '../../domain/uebung';
  import { wochenfortschritt } from '../../domain/uebungsauswertung';
  import Knopf from '../../muster/Knopf.svelte';
  import VorbelegteFrage from '../../muster/VorbelegteFrage.svelte';
  import Einzelauswahl from '../../muster/Einzelauswahl.svelte';
  import { fortsetzenBei } from '../../domain/bestellung';

  let {
    onOeffnenBestellung,
    onOeffnenAbarbeiten,
    onOeffnenKaffee,
    onOeffnenProfil,
    onOeffnenBeobachtungen,
    onOeffnenShot,
    onOeffnenUebung,
    onOeffnenCloud,
  }: {
    onOeffnenBestellung: () => void;
    /** Audit F-13: eine Bestellung mit Durchgängen setzt in der Abarbeitung fort. */
    onOeffnenAbarbeiten: () => void;
    onOeffnenKaffee: (kaffeeId: string) => void;
    onOeffnenProfil: (kaffeeId: string, profilId: string) => void;
    onOeffnenBeobachtungen: () => void;
    /** Fastway (Etappe 9, Block A) — Kachel antippen springt direkt zum Shot. */
    onOeffnenShot: (kaffeeId: string, profilId: string) => void;
    /** Aromapaket, Etappe 8 — Prio-A-Meldung "uebungFaellig" öffnet den Übungsmodus. */
    onOeffnenUebung: () => void;
    /** Cloud-Sicherung, 14.11.2026 — die Meldung "sicherungWartet" öffnet ihren Bildschirm. */
    onOeffnenCloud: () => void;
  } = $props();

  // Nicht im reaktiven Bestand: der Zustand liegt im localStorage
  // (daten/cloud.ts), nicht in IndexedDB. Beobachtet, damit die Meldung
  // verschwindet, sobald eine Sicherung gelingt.
  let cloud = $state<CloudZustand>(zustandLesen());
  $effect(() => zustandBeobachten((z) => (cloud = z)));

  /** Rückmeldung 2026-09-06: 1-2 sichtbar, optimiert fürs Galaxy S25 — kein Scrollen auf dem Dashboard. */
  const MAX_MELDUNGEN = 2;
  const TAGE_RUHEZUSTAND = 30;

  const letzterShot = $derived(
    bestand.shots.length === 0 ? undefined : [...bestand.shots].sort((a, b) => b.ts - a.ts)[0],
  );
  const kaffeeName = $derived(bestand.kaffees.find((k) => k.id === letzterShot?.kaffeeId)?.name);
  const offeneBestellung = $derived(bestand.offeneBestellung());

  // Einmalig berechnet, nicht reaktiv auf die Uhr — "kein Timer" gilt auch
  // hier: der Satz wechselt beim naechsten Oeffnen, nicht waehrend man auf
  // dem Bildschirm ist. untrack() macht die bewusste Momentaufnahme fuer den
  // Compiler explizit (gleiches Muster wie Chips.svelte fuer `start`).
  const begruessungsText = begruessung(new Date(), { offeneBestellung: untrack(() => !!offeneBestellung) });

  /**
   * Eine liegengebliebene Bestellung abbrechen. Der Status wird auf
   * 'abgebrochen' gesetzt, nicht auf 'abgeschlossen' — sie wurde ja nicht
   * gemacht. Bereits geloggte Shots bleiben unberuehrt: die sind passiert.
   */
  /** Zweiter Tap bestaetigt — dieselbe Mechanik wie Kontextmenue.svelte. */
  let abbrechenBestaetigen = $state(false);

  async function bestellungAbbrechen() {
    const b = offeneBestellung;
    if (!b) return;
    if (!abbrechenBestaetigen) {
      abbrechenBestaetigen = true;
      return;
    }
    abbrechenBestaetigen = false;
    fehler = '';
    try {
      await schreiben('bestellung', { ...b, status: 'abgebrochen' });
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  const standardPerson = $derived(bestand.personen.find((p) => p.standard));

  /** Bis zu zwei Kacheln — kein Karussell, kein Ranking-Wert im Bild. */
  const eigeneKacheln = $derived.by(() => {
    if (!standardPerson) return [];
    const aktive = bestand.getraenke.filter((g) => g.aktiv);
    if (aktive.length === 0) return [];
    return rangiereGetraenke(bestand.gezaehltePositionen(), aktive, standardPerson.id, Date.now()).slice(0, 2);
  });

  /** Zuletzt verwendete Bohne fuer dieses Getraenk — reine Anzeige, keine Vorbelegung. */
  function bohneFuerGetraenk(getraenkId: string): string | undefined {
    const juengste = [...bestand.positionen]
      .filter((p) => p.getraenkId === getraenkId)
      .sort((a, b) => b.ts - a.ts)[0];
    return juengste ? bestand.kaffees.find((k) => k.id === juengste.kaffeeId)?.name : undefined;
  }

  /** Dieselbe Suche wie bohneFuerGetraenk(), aber die Id statt des Namens — fuer den Fastway (unten). */
  function juengsteBohneIdFuerGetraenk(getraenkId: string): string | undefined {
    return [...bestand.positionen].filter((p) => p.getraenkId === getraenkId).sort((a, b) => b.ts - a.ts)[0]?.kaffeeId;
  }

  const alleShotsAlsVerbrauch = $derived(
    bestand.shots.map((s) => ({ chargeId: s.chargeId, ts: s.ts, inputGramm: s.ist.input })),
  );
  const bestandSchwellen = $derived(
    bestand.einstellungen
      ? {
          knappBezuege: bestand.einstellungen.bestandKnappBezuege,
          frischWochen: bestand.einstellungen.bestandFrischWochen,
          eingefrorenMonate: bestand.einstellungen.bestandEingefrorenMonate,
        }
      : { knappBezuege: 2, frischWochen: 8, eingefrorenMonate: 8 },
  );

  interface MeldungsAnzeige {
    /**
     * each-Schlüssel, immer aus IDs (F-02): der Name ist Text, den Menschen
     * vergeben — zwei Profile „Espresso“ an zwei Kaffees ergaben denselben
     * Schlüssel, Svelte warf each_key_duplicate, und die Meldungen fehlten.
     */
    readonly id: string;
    readonly art: MeldungsArt;
    readonly name: string;
    readonly meta: string;
    readonly wert?: number;
    readonly einheit?: string;
    readonly onKlick: () => void;
  }

  /**
   * Meldungs-Kandidaten, Etappe 8 (domain/hinweise.ts) — sechs Arten, priorisiert
   * und auf MAX_MELDUNGEN gedeckelt (sortiereUndDeckeln). Ersetzt die alte
   * "bestandHinweise", die eine Bohne ohne Einwaage stillschweigend übersprang
   * (rest === undefined -> return undefined) statt die Lücke selbst zu meckern.
   * "uebungFaellig" kam mit dem Aromapaket, Etappe 8, dazu — Prio A, siehe
   * domain/hinweise.ts.
   */
  const meldungsKandidaten = $derived.by((): MeldungsAnzeige[] => {
    const jetzt = Date.now();
    const kandidaten: MeldungsAnzeige[] = [];

    // Vor allem anderen: die Cloud-Sicherung wartet seit mindestens drei
    // Tagen (daten/cloud.ts::wartetSeit). Wortlaut nach K65 — das Wichtige
    // zuerst, kein "Fehler", denn lokal ist nichts verloren.
    const wartetSeitAm = wartetSeit(cloud, jetzt);
    if (wartetSeitAm !== undefined) {
      const tage = Math.floor((jetzt - wartetSeitAm) / (24 * 60 * 60 * 1000));
      kandidaten.push({
        id: 'sicherungWartet',
        art: 'sicherungWartet',
        name: 'Cloud-Sicherung',
        meta: `lokal gesichert · Sicherung wartet seit ${tage} Tagen`,
        onKlick: onOeffnenCloud,
      });
    }

    // Prio A: Aroma-Training. Rückmeldung 2026-09-17 — zeigt jetzt vorrangig
    // den rollierenden Wochenabgleich (domain/uebungsauswertung.ts::
    // wochenfortschritt), wenn ein Wochenziel eingestellt ist: "hinkst du
    // gerade hinterher" ist die griffigere Frage für einen Dashboard-Anstoß
    // als eine rohe Leitner-Box-Fälligkeit. Ohne eingestelltes Ziel bleibt
    // die bisherige Fälligkeits-Meldung als Rückfall — niemand verliert den
    // Hinweis ganz, nur weil kein Ziel hinterlegt ist.
    const uebungsSet = bestand.aromasets.find((a) => a.vialNummern);
    if (uebungsSet) {
      const zielProWoche = bestand.einstellungen?.uebungZielProWoche;
      if (zielProWoche) {
        const eigeneDurchgaenge = bestand.uebungsdurchgaenge.filter(
          (d) => d.setId === uebungsSet.id && d.art === 'normal' && d.status === 'abgeschlossen',
        );
        const fortschritt = wochenfortschritt(zielProWoche, eigeneDurchgaenge.map((d) => d.begonnenAm), jetzt);
        if (fortschritt.hinterher) {
          kandidaten.push({
            id: 'uebungFaellig',
            art: 'uebungFaellig',
            name: 'Aroma-Training',
            // Dieselbe Formulierung wie die Kennzahl "Durchgänge diese
            // Woche" (domain/uebungsauswertung.ts::uebungsKennzahlenPool) —
            // dieselbe Zahl, jetzt zusätzlich proaktiv hier sichtbar.
            meta: `${fortschritt.anzahl} von ${fortschritt.ziel} Durchgänge diese Woche`,
            onKlick: onOeffnenUebung,
          });
        }
      } else {
        // Dieselbe Extraktion (Aromaset -> Ids mit Nummer) wie
        // bereiche/einstellungen/Uebungsmodus.svelte, hier nur so weit, wie
        // die boolesche Frage "ist etwas fällig" sie braucht.
        const uebungsZustaende = uebungsSet.kategorien
          .flatMap((k) => k.gruppen.flatMap((g) => g.aromen))
          .filter((a) => a.nummer !== undefined)
          .map((a) => effektiverZustand(bestand.uebungen.find((u) => u.setId === uebungsSet.id && u.aromaId === a.id), jetzt));
        const anzahlFaellig = anzahlUebungFaellig(uebungsZustaende, jetzt);
        if (anzahlFaellig > 0) {
          kandidaten.push({
            id: 'uebungFaellig',
            art: 'uebungFaellig',
            name: 'Aroma-Training',
            meta: anzahlFaellig === 1 ? '1 Aroma fällig' : `${anzahlFaellig} Aromen fällig`,
            onKlick: onOeffnenUebung,
          });
        }
      }
    }

    for (const k of bestand.kaffees.filter((k2) => k2.aktiv && k2.aktuelleChargeId)) {
      const charge = bestand.chargen.find((c) => c.id === k.aktuelleChargeId);
      if (!charge) continue;
      const rest = restGramm(charge, charge.id, alleShotsAlsVerbrauch);
      if (rest === undefined) {
        if (restmengeUnbekannt(charge)) {
          kandidaten.push({
            id: `restUnbekannt:${k.id}`,
            art: 'restUnbekannt',
            name: k.name,
            meta: 'Restmenge unbekannt — Einwaage nachtragen',
            onKlick: () => onOeffnenKaffee(k.id),
          });
        }
        continue;
      }
      const standardInput = bestand.profileVon(k.id).find((p) => p.standard)?.ziel.input;
      const bezuege = geschaetzteBezuege(rest, benoetigtProBezug(charge, charge.id, alleShotsAlsVerbrauch, standardInput));
      const status = brauchtAufmerksamkeit(bezuege, altersTage(charge.roestdatum, jetzt), charge.eingefroren, bestandSchwellen);
      if (!status) continue;
      kandidaten.push({
        id: `${status}:${k.id}`,
        art: status === 'knapp' ? 'knapp' : 'alt',
        name: k.name,
        meta: `${zahl(rest, { stellen: 0 })} g${status === 'alt' ? ' · sollte bald raus' : ''}`,
        wert: bezuege,
        einheit: 'Bezüge',
        onKlick: () => onOeffnenKaffee(k.id),
      });
    }

    for (const profil of bestand.profile) {
      const kaffee = bestand.kaffees.find((k) => k.id === profil.kaffeeId);
      if (!kaffee?.aktiv) continue;
      const eigeneShots = bestand.shots.filter((s) => s.profilId === profil.id).length;
      if (!dialinOffen(profil, eigeneShots)) continue;
      kandidaten.push({
        id: `dialinOffen:${profil.id}`,
        art: 'dialinOffen',
        name: bestand.rezeptName(profil),
        meta: `Dial-in offen · seit ${eigeneShots} Shots`,
        onKlick: () => onOeffnenProfil(profil.kaffeeId, profil.id),
      });
    }

    const beobachtungen = offeneBeobachtungen(bestand.shots, bestand.beobachtungen);
    if (beobachtungen.length > 0) {
      kandidaten.push({
        id: 'beobachtung',
        art: 'beobachtung',
        name: 'Offene Beobachtungen',
        meta: `${beobachtungen.length} Begriff${beobachtungen.length === 1 ? '' : 'e'} wartet auf eine Entscheidung`,
        onKlick: onOeffnenBeobachtungen,
      });
    }

    return kandidaten;
  });

  const meldungen = $derived(sortiereUndDeckeln(meldungsKandidaten, MAX_MELDUNGEN));

  /** Ruhezustand: keine Meldung offen -> die Bohne, mit der gerade gearbeitet wird, statt einer Lücke. */
  const ruhezustandBohne = $derived.by(() => {
    if (meldungen.sichtbar.length > 0) return undefined;
    const jetzt = Date.now();
    const kaffeeId = meistgenutzteKaffeeId(bestand.shots, TAGE_RUHEZUSTAND, jetzt);
    const kaffee = kaffeeId ? bestand.kaffees.find((k) => k.id === kaffeeId && k.aktiv) : undefined;
    if (!kaffee?.aktuelleChargeId) return undefined;
    const charge = bestand.chargen.find((c) => c.id === kaffee.aktuelleChargeId);
    if (!charge) return undefined;
    const rest = restGramm(charge, charge.id, alleShotsAlsVerbrauch);
    const standardInput = bestand.profileVon(kaffee.id).find((p) => p.standard)?.ziel.input;
    const bezuege = rest !== undefined ? geschaetzteBezuege(rest, benoetigtProBezug(charge, charge.id, alleShotsAlsVerbrauch, standardInput)) : undefined;
    return {
      name: kaffee.name,
      meta: `${rest !== undefined ? `${zahl(rest, { stellen: 0 })} g · ` : ''}${altersTage(charge.roestdatum, jetzt)} Tage`,
      bezuege,
      kaffeeId: kaffee.id,
    };
  });

  /**
   * Kennzahl-Kacheln — zwei zufällig aus dem Pool gezogen, einmal je Aufruf
   * dieses Bildschirms (nicht bei jeder Datenänderung während man drauf
   * schaut). `{#key zuPfad(route)}` in Rahmen.svelte baut Bar.svelte bei
   * jeder Rückkehr zur Bar neu auf — der Effekt greift dann erneut, sobald
   * `bestand.geladen` (wieder) wahr ist. Die eigentliche Berechnung steht in
   * untrack(): nur "geladen" soll den Effekt auslösen, nicht jede spätere
   * Shot-Änderung.
   */
  let kennzahlenAuswahl = $state<readonly Kennzahl[]>([]);
  $effect(() => {
    if (!bestand.geladen) return;
    untrack(() => {
      const zubereitungVonShot = (profilId: string): string | undefined => {
        const profil = bestand.profile.find((p) => p.id === profilId);
        return profil ? bestand.bruehgeraetVonProfil(profil)?.typ : undefined;
      };
      const pool = kennzahlenPool(
        bestand.shots.map((s) => ({ ts: s.ts, kaffeeId: s.kaffeeId, zubereitung: zubereitungVonShot(s.profilId) })),
        bestand.kaffees.map((k) => ({ id: k.id, name: k.name, aktiv: k.aktiv, entkoffeiniert: k.entkoffeiniert })),
        Date.now(),
      );
      kennzahlenAuswahl = waehleKennzahlen(pool, 2);
    });
  });

  let fehler = $state('');

  // Audit F-24: hier entsteht keine Bestellung mehr — erst die erste
  // Position legt sie an (BestellungAufnehmen.svelte, domain/bestellung.ts).
  // Vorher erzeugte schon das blosse Ansehen ein „Fortsetzen ×“.
  // Audit F-13: mit Durchgaengen geht es in die Abarbeitung, nicht in die
  // Aufnahme und von dort in einen leeren Plan.
  function getraenkWaehlen(): void {
    fehler = '';
    if (offeneBestellung && fortsetzenBei(offeneBestellung) === 'abarbeiten') onOeffnenAbarbeiten();
    else onOeffnenBestellung();
  }

  // ---------------------------------------------------------------------
  // Fastway (Etappe 9, Block A) — Kachel antippen springt direkt zu
  // ShotErfassung, ohne Bestellung/Plan/Abarbeiten. Vorher legte kachelWaehlen()
  // eine Bestellung an und oeffnete BestellungAufnehmen — das war seit dem
  // Umbau des Mengen-Modus (Etappe 7, damals "Café-Style" genannt) ein Umweg von Person/Getraenk/Koffein/Bohne/
  // hinzufuegen/Plan/Abarbeiten statt des in CLAUDE.md versprochenen
  // Zwei-Tap-Wegs. Profilblatt.svelte springt schon heute direkt zu
  // ShotErfassung (navigation.gehe({name:'shot', kaffeeId, profilId})) —
  // der Fastway macht denselben Sprung, nur mit automatisch aufgeloester
  // Bohne/Profil statt manueller Navigation ueber Kaffees -> Profil.
  //
  // Backlog 2026-09-14, Nutzer-Entscheidung: die Kachel zeigt bereits die
  // zuletzt fuer dieses Getraenk verwendete Bohne an (bohneFuerGetraenk()) —
  // Fastway nimmt jetzt genau die, ohne jede Rueckfrage. Bewusster
  // Konzeptbruch zu K45/K46 (Koffein wird vor der Bohne gefragt und filtert
  // die Bohnenliste) fuer diesen einen Spezialfall. Koffein-/Bohnenfrage
  // sind kein Normalfall mehr, sondern **Fallback**: sie greifen nur, wenn
  // fuer dieses Getraenk noch nie eine Bohne verwendet wurde (Kachel zeigt
  // keine) — dann fehlt die Grundlage fuer den direkten Sprung tatsaechlich.
  type FastwayPhase = 'koffein' | 'bohne';
  interface FastwayZustand {
    readonly getraenkId: string;
    readonly phase: FastwayPhase;
    readonly koffeinVorbelegung?: ReturnType<typeof vorbelegung>;
    readonly bohnenOptionen?: readonly { id: string; name: string }[];
  }
  let fastway = $state<FastwayZustand | undefined>(undefined);

  async function kachelWaehlen(getraenkId: string): Promise<void> {
    fehler = '';
    fastway = undefined;
    const bekannteBohneId = juengsteBohneIdFuerGetraenk(getraenkId);
    if (bekannteBohneId) {
      fastwaySpringen(getraenkId, bekannteBohneId);
      return;
    }
    // Fallback: noch nie mit diesem Getraenk verwendet, keine Bohne auf der
    // Kachel bekannt — hier braucht es wirklich eine Entscheidung.
    if (!standardPerson) return; // Kacheln erscheinen nur, wenn standardPerson existiert
    const eigenePositionenChronologisch = bestand
      .gezaehltePositionen()
      .filter((p) => p.personId === standardPerson.id)
      .sort((a, b) => a.ts - b.ts);
    const koffeinVorbelegung = vorbelegung(eigenePositionenChronologisch.map((p) => p.koffein === 'entkoffeiniert'));
    if (koffeinVorbelegung.frage) {
      fastway = { getraenkId, phase: 'koffein', koffeinVorbelegung };
      return;
    }
    await fastwayBohneUndWeiter(getraenkId, 'normal');
  }

  async function fastwayKoffeinBeantwortet(entkoffeiniert: boolean): Promise<void> {
    if (!fastway) return;
    const getraenkId = fastway.getraenkId;
    fastway = undefined;
    await fastwayBohneUndWeiter(getraenkId, entkoffeiniert ? 'entkoffeiniert' : 'normal');
  }

  async function fastwayBohneUndWeiter(getraenkId: string, koffein: 'normal' | 'entkoffeiniert'): Promise<void> {
    const getraenk = bestand.getraenke.find((g) => g.id === getraenkId);
    if (!getraenk) return;
    const optionen = bohnenSchnittmenge(bestand.kaffees, getraenk.zubereitung, koffein);
    if (optionen.length === 0) {
      fehler = 'Keine passende Bohne aktiv.';
      return;
    }
    // Nur im Fallback erreicht (kachelWaehlen hat bereits geprueft, dass
    // keine Bohne fuer dieses Getraenk bekannt ist) — die einzig verbleibende
    // Frage ist, ob genau eine Bohne passt.
    if (optionen.length === 1) {
      fastwaySpringen(getraenkId, optionen[0]!.id);
      return;
    }
    fastway = { getraenkId, phase: 'bohne', bohnenOptionen: optionen.map((k) => ({ id: k.id, name: k.name })) };
  }

  function fastwayBohneBeantwortet(kaffeeId: string): void {
    if (!fastway) return;
    const getraenkId = fastway.getraenkId;
    fastway = undefined;
    fastwaySpringen(getraenkId, kaffeeId);
  }

  /**
   * E1b: das Kachel-Label bricht, wenn überhaupt, vor dem Zeitraum um
   * („Häufigste Zubereitung / · 30 Tage“), nie mitten darin. Geschützte
   * Leerzeichen halten „· 30 Tage“ zusammen; passt alles in eine Zeile,
   * bleibt es eine.
   */
  function etikettZeilen(label: string): string {
    return label.replace(/ · (.+)$/, (_, zeitraum: string) => ` ·\u00a0${zeitraum.replace(/ /g, '\u00a0')}`);
  }

  function fastwaySpringen(getraenkId: string, kaffeeId: string): void {
    const getraenk = bestand.getraenke.find((g) => g.id === getraenkId);
    if (!getraenk) return;
    const profil = bestand.profilFuerZubereitung(kaffeeId, getraenk.zubereitung);
    if (!profil) {
      fehler = 'Kein Rezept für diese Bohne und Zubereitung.';
      return;
    }
    onOeffnenShot(kaffeeId, profil.id);
  }
</script>

<header class="begruessungsblock">
  {#if begruessungsText.label}<p class="tageszeit-label">{begruessungsText.label}</p>{/if}
  <p class="begruessung">{begruessungsText.satz}</p>
</header>

{#if !(letzterShot && kaffeeName)}
  <!-- K4 aufgehoben (Livebetrieb-Rueckmeldung 2026-09-11): die Quittungszeile
       ("Kaffeename · Urteil") ist raus, der Einstiegs-Hinweis fuer einen
       Nutzer ganz ohne Shots bleibt — das ist Einstieg, keine Quittung. -->
  <!-- Audit F-11: die Charge gehört in den Satz — ohne sie scheitert der erste Shot. -->
  <p class="hinweis">Noch kein Shot geloggt. Loggen geht ab einem Kaffee mit Rezept und Packung — unter „Kaffees".</p>
{/if}

<!-- Zone "Jetzt" — Kacheln + Primäraktion als ein zusammenhängender Block,
     enger Abstand statt eines Kartenrahmens (eine vierte Flächenebene wäre
     dafür nötig gewesen — siehe Mockup-Anmerkung, Etappe 8 Block A). -->
<div class="jetzt-zone">
  {#if eigeneKacheln.length > 0}
    <h2>Dein Espresso</h2>
    <div class="kachelreihe">
      {#each eigeneKacheln as getraenk, i (getraenk.id)}
        <button type="button" class="kachel" class:primaer={i === 0} onclick={() => kachelWaehlen(getraenk.id)}>
          <span class="kachel-name">{getraenk.name}</span>
          {#if bohneFuerGetraenk(getraenk.id)}<span class="kachel-meta">{bohneFuerGetraenk(getraenk.id)}</span>{/if}
        </button>
      {/each}
    </div>
  {/if}

  <!-- Fastway-Rückfrage (Etappe 9, Block A) — Ausnahme, keine Regel: nur
       wenn die Koffein-Vorbelegung selbst unsicher ist oder mehrere Bohnen
       gleichzeitig passen und die zuletzt verwendete nicht mehr dazugehört. -->
  {#if fastway?.phase === 'koffein' && fastway.koffeinVorbelegung?.frage}
    <div class="fastway-frage" use:insBildRuecken>
      <VorbelegteFrage
        frage="Entkoffeiniert?"
        anteil={fastway.koffeinVorbelegung.anteil * 100}
        start={fastway.koffeinVorbelegung.vorbelegt ? true : undefined}
        onWahl={(ja) => fastwayKoffeinBeantwortet(ja)}
      />
    </div>
  {:else if fastway?.phase === 'bohne' && fastway.bohnenOptionen}
    <div class="fastway-frage" use:insBildRuecken>
      <h2>Bohne</h2>
      <Einzelauswahl
        optionen={fastway.bohnenOptionen.map((k) => ({ wert: k.id, label: k.name }))}
        wert=""
        onWahl={(w) => fastwayBohneBeantwortet(w)}
      />
    </div>
  {/if}

  {#if fehler}<p class="fehler">{fehler}</p>{/if}

  <!-- Rückmeldung 2026-09-08: eine liegengebliebene Bestellung war nur
       loszuwerden, indem man sie abschloss — was behauptet hätte, sie sei
       gemacht worden. Das Abbrechen steht hier klein neben „Fortsetzen“,
       weil hier auffällt, dass etwas liegen geblieben ist. Als Zeichen statt
       als Wort, damit es die Primäraktion nicht bedrängt. -->
  <div class="bestellzeile" class:geteilt={!!offeneBestellung}>
    <div class="hauptknopf">
      <Knopf stufe="primaer" onKlick={getraenkWaehlen}>
        {offeneBestellung ? 'Fortsetzen' : 'Getränk wählen'}
      </Knopf>
    </div>
    {#if offeneBestellung}
      <div class="abbrechen-feld">
        <button
          type="button"
          class="abbrechen"
          class:bestaetigen={abbrechenBestaetigen}
          onclick={() => void bestellungAbbrechen()}
          aria-label={abbrechenBestaetigen ? 'Bestellung wirklich verwerfen' : 'Bestellung verwerfen'}
        >
          {abbrechenBestaetigen ? 'wirklich?' : '×'}
        </button>
      </div>
    {/if}
  </div>
</div>

<!-- Zone "Meldungen" (Rückmeldung 2026-09-17: hieß "Bestand", passte nicht
     mehr zu allem, was hier erscheinen kann — Dial-in offen, Beobachtungen,
     Aroma-Training, nicht nur Bohnenbestand) — feste Zone statt
     Alles-oder-nichts (Etappe 8 Block A):
     1-2 Meldungen wenn vorhanden, sonst die Bohne, mit der gerade gearbeitet
     wird. Ganz ohne Daten (frische Installation) bleibt die Zone weg.

     Rückmeldung 2026-09-19: ohne echte Meldung hieß die Überschrift trotzdem
     "Meldungen" — die Ruhezustands-Karte hat keine Dringlichkeit (keine
     "kritisch"/"achtung"-Kante), sah unter dieser Überschrift aber wie eine
     aus. Eigene, neutrale Überschrift statt eigener Optik. -->
{#if meldungen.sichtbar.length > 0 || ruhezustandBohne}
  <div class="abschnitt">
    <h2>{meldungen.sichtbar.length > 0 ? 'Meldungen' : 'Im Einsatz'}</h2>
    <div class="bestandliste">
      {#if meldungen.sichtbar.length > 0}
        {#each meldungen.sichtbar as eintrag (eintrag.id)}
          <button
            type="button"
            class="bestandkarte"
            class:kritisch={eintrag.art === 'knapp'}
            class:achtung={eintrag.art === 'alt'}
            class:info={
              eintrag.art === 'restUnbekannt' ||
              eintrag.art === 'dialinOffen' ||
              eintrag.art === 'beobachtung' ||
              eintrag.art === 'uebungFaellig' ||
              eintrag.art === 'sicherungWartet'
            }
            onclick={eintrag.onKlick}
          >
            <div class="bestandkarte-text">
              <span class="bestandkarte-name">{eintrag.name}</span>
              <span class="bestandkarte-meta">{eintrag.meta}</span>
            </div>
            {#if eintrag.wert !== undefined}
              <div class="bestandkarte-wert">
                <span class="zahl zahl-buehne">{eintrag.wert}</span><span class="bestandkarte-einheit">{eintrag.einheit}</span>
              </div>
            {/if}
          </button>
        {/each}
        {#if meldungen.weitere > 0}
          <p class="weitere-zeile">und {meldungen.weitere} weitere</p>
        {/if}
      {:else if ruhezustandBohne}
        <button type="button" class="bestandkarte" onclick={() => onOeffnenKaffee(ruhezustandBohne.kaffeeId)}>
          <div class="bestandkarte-text">
            <span class="bestandkarte-name">{ruhezustandBohne.name}</span>
            <span class="bestandkarte-meta">{ruhezustandBohne.meta}</span>
          </div>
          {#if ruhezustandBohne.bezuege !== undefined}
            <div class="bestandkarte-wert">
              <span class="zahl zahl-buehne">{ruhezustandBohne.bezuege}</span><span class="bestandkarte-einheit">Bezüge</span>
            </div>
          {/if}
        </button>
      {/if}
    </div>
  </div>
{/if}

<!-- Fuß: zwei Kennzahl-Kacheln aus dem Fakten-Pool (Rückmeldung 2026-09-06),
     Bauform 1:1 aus Parameterkachel.svelte — Label oben, große Zahl darunter. -->
{#if kennzahlenAuswahl.length > 0}
  <div class="kennzahl-raster" class:einzeln={kennzahlenAuswahl.length === 1}>
    {#each kennzahlenAuswahl as fakt, i (i)}
      <div class="kennzahl-kachel">
        <span class="kennzahl-label">{etikettZeilen(fakt.label)}</span>
        <span class="zahl kennzahl-zahl">{fakt.wert}</span>
      </div>
    {/each}
  </div>
{/if}

<style>
  /* Luft nach oben, damit der Satz auf der Fläche steht statt an ihr zu
     hängen — der eigentliche Grund für "sieht oben hängend aus". */
  .bestellzeile {
    display: flex;
    align-items: center;
  }
  /* Spalte statt Zeile: darin streckt sich der Knopf von selbst auf die
     volle Breite des Felds — genau das, was er vorher als direktes Kind der
     Spalte .jetzt-zone tat. Ohne das schrumpft er auf die Wortbreite. */
  .hauptknopf {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  /* Rueckmeldung 2026-09-08: ohne Abbrechen bleibt der Knopf so breit wie
     vorher — volle Blattbreite. Erst wenn abgebrochen werden kann, teilt sich
     die Zeile, und zwar in genau demselben Verhaeltnis wie die zwei
     Getraenkekacheln darueber (1.7 : 1, gleicher Abstand): der Hauptknopf
     steht unter der ersten Kachel, das Abbrechen mittig unter der zweiten.
     Zwei Kanten uebereinander statt vier. */
  .bestellzeile.geteilt {
    gap: var(--r-kachelabstand);
  }
  .bestellzeile.geteilt .hauptknopf {
    flex: 1.7;
  }
  .abbrechen-feld {
    flex: 1;
    display: flex;
    justify-content: center;
  }
  /* Nahezu quadratisch, nur ein Zeichen — die Primaeraktion daneben soll die
     Zeile fuehren, nicht der Rueckzug. Trefferflaeche trotzdem 48 px. */
  .abbrechen {
    width: var(--treffer);
    height: var(--treffer);
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: var(--r-kachel);
    background: var(--vertiefung);
    color: var(--gedaempft-tief);
    font-family: var(--schrift-sans);
    font-size: var(--fs-abschnitt);
    line-height: 1;
    cursor: pointer;
  }
  /* Der zweite Tap braucht ein Wort — ein Zeichen allein sagt nicht, dass
     jetzt scharf geschaltet ist. Nur dafuer wird der Knopf breiter. */
  .abbrechen.bestaetigen {
    width: auto;
    padding: 0 var(--r3);
    color: var(--kritisch);
    font-size: var(--fs-meta);
  }
  /* Rueckmeldung 2026-09-08 aus dem Livebetrieb: das Dashboard passte nicht
     mehr aufs Bild. Gespart wird an den Abstaenden zwischen den Zonen, nicht
     an den Zonen selbst — vier Gruppenabstaende von 24 auf 18 und der Kopf
     dichter an die Oberkante ("den Kopf bisschen hoeher nehmen") ergeben
     zusammen rund 50 px, und genau so viel fehlte bei zwei Bestandsmeldungen.
     Schriftgroessen und Trefferflaechen bleiben unangetastet. */
  .begruessungsblock {
    padding: var(--r3) 0 var(--r3);
  }
  .tageszeit-label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-label);
    letter-spacing: var(--label-spacing);
    text-transform: uppercase;
    color: var(--akzent);
    margin: 0 0 6px;
  }
  /* Rückmeldung 2026-09-08: "sieht bisschen oben hängend aus … etwas
     präsenter gestalten ohne größer zu machen". Der Satz klebte ohne Luft am
     oberen Rand und lief auf 26 px ins Nichts.
     Präsenz kommt hier aus Raum und Umbruch, nicht aus Punkten: Abstand
     darüber, damit er auf der Fläche steht statt an ihr zu hängen; engere
     Zeilen, damit er als ein Block liest; `text-wrap: balance`, damit zwei
     Zeilen etwa gleich lang brechen statt als lange Zeile plus Rest. Die
     Schriftgröße bleibt unverändert. */
  /* E1b (Julian, 18.12.2026): der Satz ist Inhalt und trägt wieder Serif,
     in der Größe von vor E1 (26 px). In Sans las er sich wie eine
     Systemmeldung. */
  .begruessung {
    font-family: var(--schrift-serif);
    font-size: var(--fs-titel);
    font-weight: var(--gw-titel);
    letter-spacing: -0.02em;
    line-height: 1.15;
    text-wrap: balance;
    max-width: 22ch;
    margin: 0;
  }
  .hinweis {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: var(--r3) 0 0;
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
  }
  .abschnitt {
    margin-top: var(--r4);
  }
  /* Einzige erlaubte Abweichung vom globalen h2 (tokens.css): dieser
     Gruppenkopf steht direkt unter der Kopfzeile und braucht deshalb
     keinen Abstand nach oben. Die uebrigen sechs Eigenschaften waren
     eine wortgleiche Kopie und sind entfallen. */
  h2 {
    margin-top: 0;
  }
  .kachelreihe {
    display: flex;
    gap: var(--r-kachelabstand);
    align-items: stretch;
  }
  .kachel {
    flex: 1;
    min-height: 72px;
    padding: var(--r3) var(--r4);
    border: none;
    border-radius: var(--r-karte);
    background: var(--vertiefung);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-start;
    text-align: left;
    cursor: pointer;
    /* Serif bewusst: die Kachel traegt einen Getraenkenamen, keinen
       Bedienbegriff — Namen bleiben in der Anzeigenschrift. */
    font-family: var(--schrift);
  }
  .kachel.primaer {
    flex: 1.7;
    background: var(--blatt);
  }
  /* E1b: Objektname in einer Karte — Serif 18 px, 500, in beiden Kacheln
     gleich. Den Vorrang trägt die Fläche (Blatt, breiter), nicht die Schrift. */
  .kachel-name {
    font-size: var(--fs-name);
    font-weight: var(--gw-name);
    line-height: 1.25;
    color: var(--tinte);
  }
  .kachel-meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin-top: 3px;
  }
  .jetzt-zone {
    margin-top: var(--r4);
    display: flex;
    flex-direction: column;
    gap: var(--r3);
  }
  .fastway-frage {
    background: var(--blatt);
    border-radius: var(--r-karte);
    padding: var(--r4);
  }
  .bestandliste {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .bestandkarte {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 12px 18px;
    border: none;
    border-radius: 18px;
    background: var(--blatt);
    box-shadow: 0 6px 16px -10px var(--schatten-weich);
    border-left: 3px solid transparent;
    cursor: pointer;
    text-align: left;
    /* Serif bewusst: die Karte traegt einen Kaffeenamen und eine Menge. */
    font-family: var(--schrift);
  }
  .bestandkarte.achtung {
    border-left-color: var(--achtung);
  }
  .bestandkarte.kritisch {
    border-left-color: var(--kritisch);
  }
  /* Restmenge unbekannt / Dial-in offen / offene Beobachtungen — keine
     Dringlichkeit, nur eine Wissenslücke bzw. Erinnerung, deshalb Spurfarbe
     statt Kritisch-/Achtung-Ton (Mockup-Rückfrage, unwidersprochen). */
  .bestandkarte.info {
    border-left-color: var(--spur);
  }
  .weitere-zeile {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    text-align: center;
    margin: 2px 0 0;
  }
  .bestandkarte-text {
    flex: 1;
    min-width: 0;
  }
  .bestandkarte-name {
    font-size: var(--fs-name);
    font-weight: var(--gw-name);
    line-height: 1.25;
    color: var(--tinte);
    display: block;
  }
  .bestandkarte-meta {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    display: block;
    margin-top: 3px;
  }
  .bestandkarte-wert {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
  }
  .bestandkarte-einheit {
    font-family: var(--schrift-sans);
    font-size: var(--fs-klein);
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--gedaempft);
  }
  /* Kennzahl-Kacheln — Bauform 1:1 aus Parameterkachel.svelte (Label oben,
     Wert darunter), nur ohne Symbol-Kopf (kein festes Icon-Set für beliebige
     Fakten) und mit der größeren Bühnen-Zahl (26px, wie in der Bestandkarte)
     statt der normalen 19px-Wertgröße — Rückmeldung 2026-09-06: "höher,
     dafür nicht so breit" statt einer einzelnen breiten Zeile. */
  .kennzahl-raster {
    margin-top: var(--r4);
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r-kachelabstand);
  }
  .kennzahl-raster.einzeln {
    grid-template-columns: 1fr;
  }
  .kennzahl-kachel {
    background: var(--blatt);
    border-radius: var(--r-kachel);
    padding: 12px 16px 11px;
    /* War 68px. Livebetrieb-Rueckmeldung 2026-09-11: die Quittungszeile
       ("Kaffeename · Urteil", K4) ist aufgehoben — die frei werdende Hoehe
       (~34px im Regelfall) steckt jetzt hier, damit Label auf drei statt
       zwei Zeilen und der Wert notfalls zweizeilig statt abgeschnitten
       passen (siehe .kennzahl-label/.kennzahl-zahl unten). */
    min-height: 100px;
    /* Regression aus dem vorigen Fix: Grid-Zellen sind standardmaessig
       min-width:auto — ein "white-space: nowrap"-Kind (.kennzahl-zahl,
       unten) zwingt die Spalte dann auf die volle Textbreite statt zu
       kuerzen, und die ganze Seite bekam horizontales Scrollen. min-width:0
       erlaubt der Zelle, unter ihren Inhalt zu schrumpfen — text-overflow:
       ellipsis auf .kennzahl-zahl greift erst dadurch ueberhaupt. */
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  /* Befund 2026-09-08 (Livebetrieb, S25): lange Labels im Fakten-Pool
     (domain/hinweise.ts::kennzahlenPool) liessen eine Kachel auf drei Zeilen
     Label + zwei Zeilen Wert wachsen — mehr als das Doppelte der anderen
     Kennzahlen, und genug, um das Dashboard übers Bild hinauszuschieben.
     Zeilenklammerung auf beiden Zeilen macht jede Kachel unabhängig vom
     Inhalt gleich hoch.
     Livebetrieb-Rückmeldung 2026-09-11: die Klammerung allein loeste die
     "…"-Kuerzung nicht — das war ein Breitenproblem (zwei Spalten auf einem
     360-px-Telefon), keine Hoehenfrage. Behoben durch kuerzere Labels
     ("Meistgenutzte Bohne · 30 Tage" statt "…, letzte 30 Tage") UND mehr
     Zeilen, seit die Quittungszeile (K4) aufgehoben ist. */
  .kennzahl-label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    color: var(--gedaempft);
    line-height: 1.35;
    text-wrap: balance;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    font-weight: var(--gw-stark);
  }
  /* Rückmeldung 2026-09-08: „finde die KPIs noch arg plakativ". 26 px war
     größer als jede andere Zahl der App (--fs-wert ist 19). Die zwei Kacheln
     sind Beiwerk am Fuß des Bildschirms, nicht seine Aussage — sie stehen
     jetzt auf derselben Zahlengröße wie überall sonst.
     Zweizeilig statt einzeilig abgeschnitten (2026-09-11) — derselbe Grund
     wie beim Label: ein freier Kaffeename passt selten in eine 153-px-Spalte. */
  .kennzahl-zahl {
    font-size: var(--fs-wert);
    line-height: 1.15;
    color: var(--tinte);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: break-word;
  }
</style>
