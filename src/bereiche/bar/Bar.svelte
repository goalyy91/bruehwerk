<script lang="ts">
  // Der Startbildschirm — E5 (Lastenheft E5+E6, 4.1) mit zwei Varianten:
  // „Mein nächster Kaffee“ (StartNaechster.svelte, Standard) und „Bar“
  // (StartBar.svelte, wie bisher). Welche, steht in den Einstellungen
  // unter Darstellung. Bis Julian nach vier Wochen entscheidet, bleiben die
  // zwei Varianten sauber getrennt; hier steht nur, was beide teilen:
  //
  //   - die Begrüßung (E7, domain/begruessung.ts),
  //   - oben die Karte „Bestellung läuft · Fortsetzen“ (E6, 5.3) und die
  //     Bewertungskarte „Dein Cappuccino von eben“ (E6, 5.4),
  //   - der Knopf „Für mehrere“ (Einstieg Bestellung, E6),
  //   - Hinweise (Bestand, Dial-in, Aroma-Training, Sicherung) und die
  //     zwei Kennzahlen am Fuß.
  //
  // Kopfzeile „Bar“ bleibt bewusst weg: die Begrüßung übernimmt die Rolle,
  // die Leiste zeigt „Bar“ ohnehin aktiv.

  import { untrack } from 'svelte';
  import { zahl } from '../../domain/zahl';
  import { bestand, schreiben } from '../bestand.svelte';
  import { begruessung, gemerktNach } from '../../domain/begruessung';
  import { begruessungGemerkt, begruessungMerken } from '../../daten/begruessungMerker';
  import { begruessungsLage, rangierteGetraenke } from '../vorschlag';
  import { zustandLesen, zustandBeobachten, wartetSeit, type CloudZustand } from '../../daten/cloud';
  import { restGramm, geschaetzteBezuege, benoetigtProBezug, altersTage, brauchtAufmerksamkeit } from '../../domain/vorrat';
  import { offeneBeobachtungen } from '../../domain/beobachtungen';
  import {
    sortiereUndDeckeln,
    restmengeUnbekannt,
    dialinOffen,
    anzahlUebungFaellig,
    kennzahlenPool,
    waehleKennzahlen,
    startKennzahlen,
    meistgenutzteKaffeeId,
    type MeldungsArt,
    type Kennzahl,
  } from '../../domain/hinweise';
  import { effektiverZustand } from '../../domain/uebung';
  import { wochenfortschritt } from '../../domain/uebungsauswertung';
  import { fortsetzenBei, bestellFortschritt, bewertungsKarte } from '../../domain/bestellung';
  import { startbildschirmVon } from '../../domain/start';
  import { melden } from '../../muster/snackbar.svelte';
  import { sternSetzen } from '../shotAktionen';
  import Knopf from '../../muster/Knopf.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import Urteil from '../../muster/Urteil.svelte';
  import Wertkachel from '../../muster/Wertkachel.svelte';
  import StartNaechster from './StartNaechster.svelte';
  import StartBar from './StartBar.svelte';

  let {
    onOeffnenBestellung,
    onOeffnenPlan,
    onOeffnenKaffee,
    onOeffnenProfil,
    onOeffnenBeobachtungen,
    onOeffnenShot,
    onOeffnenHistorieShot,
    onOeffnenUebung,
    onOeffnenCloud,
  }: {
    onOeffnenBestellung: () => void;
    /** E6: eine Bestellung mit Durchgängen setzt im Plan fort (F-13). */
    onOeffnenPlan: () => void;
    onOeffnenKaffee: (kaffeeId: string) => void;
    onOeffnenProfil: (kaffeeId: string, profilId: string) => void;
    onOeffnenBeobachtungen: () => void;
    /** Schnellweg — Getränk antippen springt direkt zur Erfassung. */
    onOeffnenShot: (kaffeeId: string, profilId: string, getraenkId: string) => void;
    /** „Daneben“ aus einer Karte: in den Dial-in am gebuchten Shot. */
    onOeffnenHistorieShot: (shotId: string) => void;
    onOeffnenUebung: () => void;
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

  // Die Begrüßung wird einmal je Öffnen gewählt und bleibt dann stehen, auch
  // wenn inzwischen ein Shot dazukommt (untrack). Als neues Öffnen zählt auch
  // die Rückkehr nach einer längeren Pause: eine PWA bleibt am Telefon oft
  // tagelang im Speicher, und „So früh schon?“ wäre am Abend gelogen.
  const PAUSE_MS = 30 * 60 * 1000;
  let oeffnung = $state(0);
  let gruss = $state('');
  $effect(() => {
    if (!bestand.geladen) return;
    void oeffnung;
    untrack(() => {
      const gemerkt = begruessungGemerkt();
      const gezeigt = begruessung(new Date(), begruessungsLage(rangierteGetraenke()[0]?.id), gemerkt);
      begruessungMerken(gemerktNach(gemerkt, gezeigt));
      gruss = gezeigt.satz;
    });
  });
  $effect(() => {
    let verstecktSeit: number | undefined;
    const sichtbarkeit = () => {
      if (document.visibilityState === 'hidden') verstecktSeit = Date.now();
      else if (verstecktSeit !== undefined && Date.now() - verstecktSeit >= PAUSE_MS) oeffnung += 1;
    };
    document.addEventListener('visibilitychange', sichtbarkeit);
    return () => document.removeEventListener('visibilitychange', sichtbarkeit);
  });

  const standardPerson = $derived(bestand.personen.find((p) => p.standard));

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
  /** E5c: „Mein nächster Kaffee“ — Bohne und Woche fest, eine wechselnd. */
  let startZahlen = $state<ReturnType<typeof startKennzahlen>>({});
  $effect(() => {
    if (!bestand.geladen) return;
    untrack(() => {
      const zubereitungVonShot = (profilId: string): string | undefined => {
        const profil = bestand.profile.find((p) => p.id === profilId);
        return profil ? bestand.bruehgeraetVonProfil(profil)?.typ : undefined;
      };
      const chargeById = new Map(bestand.chargen.map((c) => [c.id, c]));
      const pool = kennzahlenPool(
        bestand.shots.map((s) => {
          const charge = chargeById.get(s.chargeId);
          return {
            ts: s.ts,
            kaffeeId: s.kaffeeId,
            zubereitung: zubereitungVonShot(s.profilId),
            // E5c: nur gemessene Zeiten, nie die aus dem Rezept vorausgefüllte.
            zeit: s.vorausgefuellt?.includes('zeit') ? undefined : s.ist.zeit,
            roestalterTage: charge ? altersTage(charge.roestdatum, s.ts) : undefined,
          };
        }),
        bestand.kaffees.map((k) => ({ id: k.id, name: k.name, aktiv: k.aktiv, entkoffeiniert: k.entkoffeiniert })),
        Date.now(),
      );
      kennzahlenAuswahl = waehleKennzahlen(pool, 2);
      startZahlen = startKennzahlen(pool);
    });
  });

  const variante = $derived(startbildschirmVon(bestand.einstellungen));
  let startBar = $state<StartBar | undefined>();

  // ---- E6 · Bestellung läuft (Lastenheft 5.3) ---------------------------
  const fortschritt = $derived(offeneBestellung ? bestellFortschritt(offeneBestellung, bestand.durchgaenge) : undefined);
  const bestellText = $derived.by(() => {
    if (!offeneBestellung || !fortschritt) return '';
    if (fortschritt.gesamt > 0) return `${fortschritt.fertig} von ${fortschritt.gesamt} fertig`;
    const n = offeneBestellung.positionIds.length;
    return n === 1 ? '1 Getränk aufgenommen' : `${n} Getränke aufgenommen`;
  });
  function fortsetzen() {
    if (!offeneBestellung) return;
    if (fortsetzenBei(offeneBestellung) === 'plan') onOeffnenPlan();
    else onOeffnenBestellung();
  }

  // ---- E6 · Bewertung danach (Lastenheft 5.4) ----------------------------
  // Einmal beim Öffnen gerechnet, wie der Rest dieses Bildschirms: nach
  // 12 Stunden ist die Karte beim nächsten Öffnen weg, ohne Uhr im Bild.
  const jetzt = Date.now();
  const bewertung = $derived(
    bewertungsKarte({
      bestellungen: bestand.bestellungen,
      positionen: bestand.positionen,
      durchgaenge: bestand.durchgaenge,
      shots: bestand.shots,
      eigenePersonId: standardPerson?.id,
      jetzt,
    }),
  );
  const bewertungGetraenk = $derived(bewertung ? (bestand.getraenke.find((g) => g.id === bewertung.getraenkId)?.name ?? 'Getränk') : '');

  async function bewerten(stufe: 'daneben' | 'okay') {
    const karte = bewertung;
    const shot = karte ? bestand.shots.find((x) => x.id === karte.shotId) : undefined;
    if (!karte || !shot) return;
    try {
      await schreiben('shot', { ...shot, urteil: stufe });
      if (stufe === 'daneben') {
        onOeffnenHistorieShot(shot.id);
        return;
      }
      melden({
        text: 'Gespeichert',
        zweite: { text: '☆ Bester bisher', aktion: () => void sternSetzen(shot.id, true) },
        rueckgaengig: () => void schreiben('shot', shot),
      });
    } catch (e) {
      melden({ text: e instanceof Error ? e.message : String(e) });
    }
  }

  async function bewertungWeglegen() {
    const karte = bewertung;
    const b = karte ? bestand.bestellungen.find((x) => x.id === karte.bestellungId) : undefined;
    if (!b) return;
    await schreiben('bestellung', { ...b, bewertungVerworfen: true });
    melden({ text: 'Bleibt offen in der Historie', rueckgaengig: () => void schreiben('bestellung', b) });
  }

  const STATUS_JE_ART: Partial<Record<MeldungsArt, { art: 'achtung' | 'kritisch'; text: string }>> = {
    knapp: { art: 'kritisch', text: 'knapp' },
    alt: { art: 'achtung', text: 'sollte bald raus' },
    sicherungWartet: { art: 'achtung', text: 'Sicherung wartet' },
  };
</script>

<header class="kopf">
  <h1 class="titel">{gruss || '\u00a0'}</h1>
</header>

{#if offeneBestellung}
  <button type="button" class="laufend druck" onclick={fortsetzen}>
    <span class="laufend-text">
      <span class="laufend-titel">Bestellung läuft</span>
      <span class="laufend-stand">{bestellText}</span>
    </span>
    <span class="laufend-aktion">Fortsetzen ›</span>
  </button>
{/if}

{#if bewertung}
  <section class="bewertung" aria-labelledby="bewertung-titel">
    <div class="bewertung-kopf">
      <div>
        <p class="bewertung-titel" id="bewertung-titel">Dein {bewertungGetraenk} von eben</p>
        <p class="bewertung-frage">Wie war er?</p>
      </div>
      <button type="button" class="weg druck" aria-label="Später in der Historie bewerten" onclick={() => void bewertungWeglegen()}>
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke-linecap="round" /></svg>
      </button>
    </div>
    {#key bewertung.shotId}
      <Urteil onWahl={(s) => void bewerten(s)} />
    {/key}
  </section>
{/if}

{#if !(letzterShot && kaffeeName)}
  <!-- Einstieg für jemanden ganz ohne Shots (Audit F-11: die Packung gehört in den Satz). -->
  <p class="hinweis">Noch kein Shot geloggt. Loggen geht ab einem Kaffee mit Rezept und Packung — unter „Kaffees“.</p>
{/if}

<div class="variante">
  {#if variante === 'naechster'}
    <!-- Nach einer längeren Pause frisch: „Gespeichert · Passt“ von gestern ist dann erledigt. -->
    {#key oeffnung}
      <StartNaechster {onOeffnenShot} {onOeffnenHistorieShot} {onOeffnenKaffee} onFuerMehrere={onOeffnenBestellung} />
    {/key}
  {:else}
    <StartBar bind:this={startBar} {onOeffnenShot} />
    <div class="knopfreihe">
      <Knopf stufe="primaer" onKlick={() => startBar?.getraenkWaehlen()}>Getränk wählen</Knopf>
      <Knopf stufe="sekundaer" onKlick={onOeffnenBestellung}>Für mehrere</Knopf>
    </div>
  {/if}
</div>

<!-- Hinweise: 1–2 echte Meldungen, sonst die Bohne, mit der gerade
     gearbeitet wird (Etappe 8 Block A). Im neuen Look als Zeilen einer
     Karte, Dringlichkeit als Statuspunkt (mit Text für Screenreader). -->
{#if meldungen.sichtbar.length > 0 || ruhezustandBohne}
  <div class="abschnitt">
    <Blattliste titel={meldungen.sichtbar.length > 0 ? 'Hinweise' : 'Im Einsatz'}>
      {#if meldungen.sichtbar.length > 0}
        {#each meldungen.sichtbar as eintrag (eintrag.id)}
          <Zeile
            titel={eintrag.name}
            meta={eintrag.meta}
            wert={eintrag.wert !== undefined ? `${eintrag.wert} ${eintrag.einheit ?? ''}`.trim() : undefined}
            status={STATUS_JE_ART[eintrag.art]}
            onKlick={eintrag.onKlick}
          />
        {/each}
      {:else if ruhezustandBohne}
        <Zeile
          titel={ruhezustandBohne.name}
          meta={ruhezustandBohne.meta}
          wert={ruhezustandBohne.bezuege !== undefined ? `${ruhezustandBohne.bezuege} Bezüge` : undefined}
          onKlick={() => onOeffnenKaffee(ruhezustandBohne.kaffeeId)}
        />
      {/if}
    </Blattliste>
    {#if meldungen.weitere > 0}
      <p class="weitere">und {meldungen.weitere} weitere</p>
    {/if}
  </div>
{/if}

<!-- Fuß: zwei Kennzahlen aus dem Fakten-Pool (Rückmeldung 2026-09-06), seit
     E5 als Wertkachel aus dem Baukasten. -->
{#if variante === 'naechster'}
  <!-- E5c (Julian 20.12.): ganz unten wieder Statistik — meistgenutzte
       Bohne über die volle Breite (Namen sind lang), darunter Bezüge diese
       Woche und eine wechselnde Kennzahl aus echten Daten. -->
  {#if startZahlen.bohne || startZahlen.woche || startZahlen.wechselnd}
    <div class="kennzahlen">
      {#if startZahlen.bohne}
        <div class="voll"><Wertkachel label={startZahlen.bohne.label} wert={startZahlen.bohne.wert} /></div>
      {/if}
      {#if startZahlen.woche}<Wertkachel label={startZahlen.woche.label} wert={startZahlen.woche.wert} />{/if}
      {#if startZahlen.wechselnd}<Wertkachel label={startZahlen.wechselnd.label} wert={startZahlen.wechselnd.wert} />{/if}
    </div>
  {/if}
{:else if kennzahlenAuswahl.length > 0}
  <div class="kennzahlen" class:einzeln={kennzahlenAuswahl.length === 1}>
    {#each kennzahlenAuswahl as fakt, i (i)}
      <Wertkachel label={fakt.label} wert={String(fakt.wert)} />
    {/each}
  </div>
{/if}

<style>
  .kopf {
    padding: var(--r3) 0 var(--r4);
  }
  /* E1b: der Satz ist Inhalt und trägt Serif (Begrüßung, 26 px). */
  .titel {
    font-family: var(--schrift-serif);
    font-size: var(--fs-titel);
    font-weight: var(--gw-titel);
    letter-spacing: -0.02em;
    line-height: 1.15;
    text-wrap: balance;
    margin: 0;
  }
  .laufend {
    width: 100%;
    min-height: var(--zeile);
    display: flex;
    align-items: center;
    gap: var(--r3);
    padding: var(--r3) var(--r4);
    margin-bottom: var(--r3);
    border: 1px solid var(--akzent);
    border-radius: var(--r-karte);
    background: var(--akzent-flaeche);
    color: var(--tinte);
    text-align: left;
    cursor: pointer;
  }
  .laufend-text {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .laufend-titel {
    font-weight: var(--gw-stark);
  }
  .laufend-stand {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .laufend-aktion {
    color: var(--akzent);
    font-weight: var(--gw-stark);
  }
  .bewertung {
    background: var(--blatt);
    border-radius: var(--r-karte);
    box-shadow: var(--schatten-karte);
    padding: var(--r4);
    margin-bottom: var(--r3);
    display: flex;
    flex-direction: column;
    gap: var(--r3);
  }
  .bewertung-kopf {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--r2);
  }
  .bewertung-titel {
    font-family: var(--schrift-serif);
    font-size: var(--fs-name);
    font-weight: var(--gw-name);
    margin: 0;
  }
  .bewertung-frage {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
    margin: 0;
  }
  .weg {
    flex: none;
    width: var(--tap);
    height: var(--tap);
    margin: calc(var(--r2) * -1) calc(var(--r2) * -1) 0 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--gedaempft);
    cursor: pointer;
  }
  .weg svg {
    width: 18px;
    height: 18px;
  }
  .hinweis {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r3);
  }
  .variante {
    display: flex;
    flex-direction: column;
    gap: var(--r3);
  }
  .knopfreihe {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r2);
  }
  .abschnitt {
    margin-top: var(--r5);
  }
  .weitere {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    text-align: center;
    margin: var(--r2) 0 0;
  }
  .kennzahlen {
    margin-top: var(--r4);
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--r-kachelabstand);
  }
  .kennzahlen .voll {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
  }
  .kennzahlen.einzeln {
    grid-template-columns: 1fr;
  }
  .kennzahlen > :global(*) {
    min-width: 0;
  }
</style>
