<script lang="ts">
  // Profilblatt — K7 (Fuehrungswert je Geraet), Setup-Bindung (Befund 2:
  // "MG 65" ist nur mit Muehle eindeutig), K54 (Kessel/Gruppe als doppelte
  // Einheit), Spielraum je Groesse. Gussplan-Editor (Pour Over) steht direkt
  // unter "Ziel" (Rueckmeldung 2026-09-08) — Rezept und Gussplan gehoeren
  // beim Lesen zusammen.
  //
  // Visueller Redesign-Reset, Paket 3 (Handoff Abschnitt 6 "Profil/
  // Espresso-Setup"): "Ziel" steht jetzt als Parameterkachel-Raster statt
  // Werteliste-Zeilen — gleiche Felder, gleiche Reihenfolge, gleiche
  // Einheiten, gleiches onAendern-Verhalten (zielSpeichern). Kein Wert wird
  // groesser dargestellt als ein anderer — der Fuehrungswert (K7) hat hier
  // keine visuelle Sonderrolle.
  //
  // Der Satz stand hier bis 2026-09-08 mit dem Zusatz, die Groessenbetonung
  // gehoere "ausschliesslich in den Live-Kontext (ShotErfassung.svelte, dort
  // ueber IstGegenZiel)". Das stimmte nie: IstGegenZiel hatte nie eine, alle
  // Zeilen standen immer auf --fs-wert. Als es zur Entscheidung kam, sie dort
  // nachzubauen, fiel sie negativ aus — Julian: "den Fuehrungswert
  // keinesfalls groesser". Kein Wert wird also *irgendwo* groesser gesetzt,
  // weder im Rezept noch beim Loggen. Der Verweis ist entfernt, damit er
  // niemanden mehr auf eine Fahrte schickt, die es nicht gibt.
  // Werteliste.svelte bleibt fuer "Spielraum" zustaendig (echte Zeilenliste,
  // kein Kachel-Raster laut Handoff).

  import { bestand, schreiben, loeschen } from '../bestand.svelte';
  import { zahl } from '../../domain/zahl';
  import { kesselZuGruppe } from '../../domain/temperatur';
  import { EINHEIT, type GemesseneGroesse } from '../../domain/spielraum';
  import { findeTotzonen } from '../../domain/totzone';
  import { achsMarken, haeufigsteAromen, verschwundeneAuffaelligkeiten, findeRegimewechsel } from '../../domain/auswertung';
  import { kanonischesAromaLabel } from '../../daten/aromen';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import BearbeitenKnopf from '../../muster/BearbeitenKnopf.svelte';
  import ChatKnopf from '../../muster/ChatKnopf.svelte';
  import Kontextmenue from '../../muster/Kontextmenue.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Blattzeile from '../../muster/Blattzeile.svelte';
  import Werteliste, { type WertelisteZeile } from '../../muster/Werteliste.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import Verlaufskurve from '../../muster/Verlaufskurve.svelte';
  import Rangliste from '../../muster/Rangliste.svelte';
  import GussplanEditor from './GussplanEditor.svelte';
  import ZielwertKacheln from './ZielwertKacheln.svelte';
  import KiHinweise from './KiHinweise.svelte';
  import Auswahl from '../../muster/Auswahl.svelte';
  import { ausLinear, linearerSchritt, mahlLinear } from '../../domain/mahlskala';
  import { mahlText, startwerteAusZubereitung, wirksameGeraete } from '../../domain/rezept';
  import { istStartwert } from '../rezepte';
  import type { Profil } from '../../daten/schema';

  // Shot loggen ist seit dem Navigations-Umbau (UX-1) eine eigene Route
  // (Rahmen.svelte rendert dort direkt ShotErfassung) statt eines lokal
  // umgeschalteten Zustands hier — damit schliesst die Zurueck-Geste die
  // Erfassung, statt die App zu verlassen.
  let { profilId, onZurueck, onOeffnenShot, onBearbeiten, onGeloescht, onOeffnenVerkostung }: {
    profilId: string;
    onZurueck: () => void;
    onOeffnenShot: () => void;
    onBearbeiten: () => void;
    onGeloescht: () => void;
    onOeffnenVerkostung: (shotId: string) => void;
  } = $props();

  /** Etappe 8, Block C: Spielraum ist Einstellsache, keine Alltagsinformation — eingeklappter Start. */
  let spielraumOffen = $state(false);

  /**
   * Fehlender Umschalter (Fund 2026-09-06): `profil.modus` wird bei "+ Profil"
   * auf 'dialin' gesetzt (Kaffeeblatt.svelte) und danach nirgends mehr
   * geändert — die Dashboard-Meldung "Dial-in offen" (domain/hinweise.ts)
   * wäre ohne das hier unabstellbar.
   */
  async function dialinUmschalten() {
    if (!profil) return;
    await schreiben('profil', { ...profil, modus: profil.modus === 'dialin' ? 'eingefahren' : 'dialin' });
  }

  const profil = $derived(bestand.profile.find((p) => p.id === profilId));
  const bruehgeraet = $derived(profil ? bestand.bruehgeraetVonProfil(profil) : undefined);
  const muehle = $derived(profil ? bestand.muehleVonProfil(profil) : undefined);
  const setup = $derived(profil ? bestand.setups.find((s) => s.id === profil.setupId) : undefined);
  const geraete = $derived(profil ? wirksameGeraete(profil, setup) : undefined);
  const startwert = $derived(istStartwert(profilId));

  /** E2 (3.3): Geraet im Rezept abweichend waehlen — der Standard der Zubereitung heisst wieder „kein Eintrag“. */
  async function geraetWaehlen(art: 'muehleId' | 'bruehgeraetId', id: string) {
    if (!profil || !setup) return;
    speicherFehler = undefined;
    const neu: Profil = { ...$state.snapshot(profil), [art]: id === setup[art] ? undefined : id };
    // Andere Muehle, anderes Mahlwerk: der bisherige Mahlgrad ist dort keine
    // Zahl mit Bedeutung (7,20 an der Sculptor waeren 7 Klicks am K6). Das
    // Ziel startet neu — vom zuletzt genutzten Rezept derselben Art an
    // dieser Muehle, sonst aus der Skala. Nie 0 (F-12).
    if (art === 'muehleId' && id !== muehle?.id) {
      neu.ziel = { ...neu.ziel, mg: mahlgradFuerMuehle(id, neu) };
    }
    try {
      await schreiben('profil', neu);
    } catch (fehler) {
      speicherFehler = fehler instanceof Error ? fehler.message : String(fehler);
    }
  }

  function mahlgradFuerMuehle(muehleId: string, rezept: Profil): number {
    const typ = bestand.bruehgeraetVonProfil(rezept)?.typ;
    const zuletzt = (p: Profil) => Math.max(0, ...bestand.shots.filter((s) => s.profilId === p.id).map((s) => s.ts));
    const vorbild = bestand.profile
      .filter((p) => p.id !== rezept.id && bestand.muehleVonProfil(p)?.id === muehleId && bestand.bruehgeraetVonProfil(p)?.typ === typ)
      .sort((a, b) => zuletzt(b) - zuletzt(a))[0];
    const skala = bestand.muehlen.find((m) => m.id === muehleId)?.skala;
    const zubereitung = bestand.setups.find(
      (z) => z.muehleId === muehleId && bestand.bruehgeraete.find((g) => g.id === z.bruehgeraetId)?.typ === typ,
    );
    return vorbild?.ziel.mg ?? startwerteAusZubereitung({ typ, skala, startwerte: zubereitung?.startwerte }).mg;
  }

  // Ausgemustertes Gerät mit Kurzname, sonst schneidet die Zeile den Hinweis ab.
  function geraeteOptionen(liste: readonly { id: string; name: string; kurzname?: string; ausgemustert?: boolean }[], standardId: string | undefined) {
    return liste.map((g) => ({
      wert: g.id,
      label:
        g.id === standardId
          ? `${g.name} · Standard`
          : g.ausgemustert
            ? `${g.kurzname ?? g.name} · nicht mehr vorhanden`
            : g.name,
    }));
  }

  // Verlauf — K40 (Totzonen als schraffierter Streifen in der Kurve, keine
  // eigene Karte), Chargenwechsel als gestrichelte Senkrechte. Die Shots
  // dieses Profils, chronologisch — x ueber die Reihenfolge, y ueber die
  // Mahlgrad-Spannweite. Bei einem einzigen Shot gibt es keine Reihe zu
  // normalisieren; er landet mittig.
  const verlaufShots = $derived(
    bestand.shots.filter((s) => s.profilId === profilId).sort((a, b) => a.ts - b.ts),
  );
  /** Mahlgrad auf der gleichmäßigen Achse: 15,2 → 16,0 ist ein Schritt, keine acht (domain/mahlskala.ts). */
  const linear = (mg: number) => mahlLinear(mg, muehle?.skala);
  const mgSpanne = $derived.by(() => {
    const werte = verlaufShots.map((s) => linear(s.ist.mg));
    if (werte.length === 0) return undefined;
    const min = Math.min(...werte);
    const max = Math.max(...werte);
    return { min, max };
  });
  /**
   * x kommt aus der **Reihenfolge**, nicht aus der verstrichenen Zeit
   * (Fund 2026-09-08, Begruendung ausfuehrlich in domain/auswertung.ts).
   * Kurz: die importierten Shots tragen synthetische Zeitstempel im
   * Minutenabstand, der erste echte Shot danach sprengte die Spanne und
   * schob den ganzen Import in die ersten 0,45 % der Breite.
   */
  function normiereFolge(index: number): number {
    if (verlaufShots.length < 2) return 0.5;
    return index / (verlaufShots.length - 1);
  }

  function normiereMg(mg: number): number {
    const spanne = mgSpanne;
    if (!spanne || spanne.max === spanne.min) return 0.5;
    return (mg - spanne.min) / (spanne.max - spanne.min);
  }
  // Auf die Muehlen-Schrittweite runden, statt den rohen Mittelwert zu
  // zeigen: die Beschriftung soll ein Wert sein, den man an der Muehle
  // tatsaechlich einstellen kann (K6, "MG 65" nur mit Muehle eindeutig).
  function formatMg(mg: number): string {
    const schritt = linearerSchritt(muehle?.skala);
    const gerundet = Math.round(mg / schritt) * schritt;
    // E2: dieselbe Schreibweise wie ueberall (domain/rezept.ts::mahlText) —
    // vorher rundete die Stellenzahl 0,05 auf eine Stelle („2,6“ statt „2,55“).
    return mahlText(ausLinear(gerundet, muehle?.skala), muehle?.skala);
  }

  // Temperaturwechsel als zweites Ereignis (Rueckmeldung 2026-09-17): ein
  // Mahlgrad-Sprung direkt nach einer Temperaturaenderung ist keine
  // Streuung, sondern die erwartbare Folge einer anderen Stellgroesse — die
  // Kurve soll das nicht wie Rauschen aussehen lassen. Pour Over hat eine
  // direkte Brühtemperatur (ist.temperatur), sonst zaehlt die Kesseleinstellung
  // (ist.kt) — dieselbe Unterscheidung wie bei der Bruehgruppe-Kachel oben.
  const verlaufTemperatur = $derived(
    verlaufShots.map((s) => (bruehgeraet?.typ === 'pourover' ? s.ist.temperatur : s.ist.kt)),
  );
  const temperaturWechsel = $derived(findeRegimewechsel(verlaufTemperatur));
  const letzterTemperaturWechsel = $derived(temperaturWechsel.at(-1));

  const verlaufPunkte = $derived(
    verlaufShots.map((s, i) => ({
      x: normiereFolge(i),
      y: normiereMg(linear(s.ist.mg)),
      zustand:
        s.urteil === 'daneben'
          ? ('kritisch' as const)
          : // E4: „Passt“ ist gut; nur ein nicht bewerteter Shot bleibt in der Mitte.
            s.urteil === 'offen'
            ? ('achtung' as const)
            : ('gut' as const),
      frueher: letzterTemperaturWechsel !== undefined && i < letzterTemperaturWechsel,
    })),
  );
  const verlaufAchsMarken = $derived.by((): readonly [string, string, string] => {
    const spanne = mgSpanne;
    return spanne ? achsMarken(spanne.min, spanne.max, formatMg) : ['', '', ''];
  });
  // Drei Muehle-Schritte als Cluster-Toleranz — grob genug, um "3,75/3,80/3,90"
  // als ein Band zu erkennen, eng genug, um zwei echt getrennte Bereiche
  // nicht zu verschmelzen. Nur ueber die Shots seit dem letzten
  // Temperaturwechsel (K40-Analogie zur Drehzahl, CLAUDE.md "Drehzahl ist die
  // zweite Mahlachse"): ein toter Bereich, der bei einer anderen Temperatur
  // gelernt wurde, gilt fuer die aktuelle nicht mehr.
  const verlaufTotzonen = $derived.by(() => {
    const spanne = mgSpanne;
    if (!spanne || spanne.max === spanne.min) return [];
    const toleranz = (muehle ? linearerSchritt(muehle.skala) : (spanne.max - spanne.min) / 10) * 3;
    const aktuelleShots =
      letzterTemperaturWechsel !== undefined ? verlaufShots.slice(letzterTemperaturWechsel) : verlaufShots;
    return findeTotzonen(
      aktuelleShots.map((s) => ({ mg: linear(s.ist.mg), daneben: s.urteil === 'daneben' })),
      toleranz,
      muehle?.skala.stufen ? formatMg : undefined,
    ).map((z) => ({ vonY: normiereMg(z.von), bisY: normiereMg(z.bis), wort: z.satz }));
  });
  const verlaufEreignisse = $derived([
    ...verlaufShots
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => i > 0 && s.chargeId !== verlaufShots[i - 1]!.chargeId)
      .map(({ i }) => ({ x: normiereFolge(i), art: 'charge' as const })),
    ...temperaturWechsel.map((i) => ({ x: normiereFolge(i), art: 'temperatur' as const })),
  ]);
  const temperaturHinweis = $derived(
    letzterTemperaturWechsel !== undefined
      ? 'Temperatur geändert — der Mahlgrad davor ist damit nicht vergleichbar.'
      : undefined,
  );

  const gruppenTemperatur = $derived(
    profil?.ziel.kt !== undefined && bruehgeraet
      ? kesselZuGruppe(bruehgeraet.tempReferenz, profil.ziel.kt)
      : undefined,
  );

  // Brühgruppe-Kachel (Anpassung nach Paket 3): eigene Kachel mit eigenem
  // Symbol statt Text-Hinweis unter "Kessel" — die Komponente zeigt ihren
  // "fuehrendWert" selbst nochmal gross an, neben einem Eingabefeld fuer
  // denselben Wert waere das derselbe Wert doppelt auf dem Bildschirm
  // (gefundener Bug, offene-punkte-ux.md Nachzug). Zwei Zustaende: bekannt
  // -> echte Werte-Kachel; kt gesetzt, aber ausserhalb der Messreihe -> Satz
  // mit Halbzeichen statt Wert (K67/K75, kein Vorschlag ohne Beleg).
  const bruehgruppeWert = $derived.by(() => {
    if (!gruppenTemperatur?.bekannt) return undefined;
    const wert = gruppenTemperatur.herkunft === 'geschaetzt'
      ? zahl(gruppenTemperatur.wert, { stellen: 0 })
      : zahl(gruppenTemperatur.wert, { stellen: 1, fest: true });
    return `≈${wert}`;
  });
  const bruehgruppeAusserhalbMessreihe = $derived(
    profil?.ziel.kt !== undefined && !gruppenTemperatur?.bekannt,
  );

  // Auswertung, schmal (Paket 05, Rueckfrage 2026-08-26) — beschreibt, was
  // in den eigenen Verkostungen dieses Profils steht, ohne Ursachen oder
  // Korrelationen zu behaupten. Tasting traegt keine eigene Zeit (K38 —
  // Gerechnetes wird nie gespeichert), deshalb die Zeit ueber den Shot dazu.
  const verkostungenChronologisch = $derived(
    bestand.tastings
      .map((t) => {
        const shot = bestand.shots.find((s) => s.id === t.shotId);
        return shot && shot.profilId === profilId ? { tasting: t, ts: shot.ts } : undefined;
      })
      .filter((e): e is { tasting: (typeof bestand.tastings)[number]; ts: number } => e !== undefined)
      .sort((a, b) => a.ts - b.ts),
  );

  // Rueckmeldung 2026-09-11: das Verlaufsdiagramm je Kriterium (Saeure/
  // Koerper/Bitterkeit, je eine 180-px-Verlaufskurve) war fuer "viele
  // Messpunkte ueber Zeit" gebaut (Mahlgrad-Drift ueber Dutzende Shots),
  // nicht fuer eine gelegentliche, bewusste Verkostung — mit einer einzigen
  // Verkostung ergab das drei fast leere Charts uebereinander. Ersetzt durch
  // einen einzigen Link zur neuesten Verkostung; alle aelteren bleiben ueber
  // Historie erreichbar (kein zweiter Auswahlweg fuer dieselben Daten).
  const neuesteVerkostung = $derived(verkostungenChronologisch.at(-1));

  const haeufigeAromen = $derived(
    haeufigsteAromen(
      verkostungenChronologisch.flatMap((e) =>
        e.tasting.aromen.map((a) => ({ pfad: a.pfad, kanonischesLabel: kanonischesAromaLabel(a) })),
      ),
    ),
  );

  function symptomLabel(id: string): string {
    return bestand.symptome.find((s) => s.id === id)?.label ?? id;
  }
  const verschwundene = $derived(
    verschwundeneAuffaelligkeiten(
      verkostungenChronologisch.map((e) => ({ ts: e.ts, auffaelligkeitIds: e.tasting.auffaelligkeiten.map((a) => a.id) })),
    ).map(symptomLabel),
  );

  let speicherFehler = $state<string | undefined>(undefined);

  // Loeschen (Rueckmeldung 2026-09-11) — gleiches Muster wie SetupAnsicht.svelte
  // / MuehleAnsicht.svelte: kein Kaskadenloeschen, erst pruefen, wer das
  // Profil noch braucht. Ein Profil traegt drei Arten Verweise: Shots (echte
  // Messwerte), Durchgaenge (Buendelungs-Historie aus der Bestellung) und
  // Ansaetze (Cold-Brew-Vorrat) — jede davon wuerde ihr Profil verlieren.
  let loeschFehler = $state<string | undefined>(undefined);

  async function versuchLoeschen() {
    if (!profil) return;
    loeschFehler = undefined;
    const shots = bestand.shots.filter((s) => s.profilId === profil.id).length;
    if (shots > 0) {
      loeschFehler = `wird noch von ${shots} Shot${shots === 1 ? '' : 's'} benutzt und kann nicht gelöscht werden`;
      return;
    }
    const durchgaenge = bestand.durchgaenge.filter((d) => d.profilId === profil.id).length;
    if (durchgaenge > 0) {
      loeschFehler = `wird noch von ${durchgaenge} ${durchgaenge === 1 ? 'Durchgang' : 'Durchgängen'} benutzt und kann nicht gelöscht werden`;
      return;
    }
    const ansaetze = bestand.ansaetze.filter((a) => a.profilId === profil.id).length;
    if (ansaetze > 0) {
      loeschFehler = `wird noch von ${ansaetze} ${ansaetze === 1 ? 'Ansatz' : 'Ansätzen'} benutzt und kann nicht gelöscht werden`;
      return;
    }
    // Der Gussplan ist anders als Setup/Muehle/Geraet kein geteilter, sondern
    // ein exklusiv von diesem Profil angelegter Datensatz (gussplanAnlegen()
    // in GussplanEditor.svelte) — ohne das Profil hat er keinen Zweck mehr.
    if (profil.gussplanId) {
      await loeschen('gussplan', profil.gussplanId);
    }
    await loeschen('profil', profil.id);
    onGeloescht();
  }

  async function zielSpeichern<K extends keyof Profil['ziel']>(feld: K, wert: Profil['ziel'][K]) {
    if (!profil) return;
    speicherFehler = undefined;
    try {
      // E4: ein von Hand gesetzter Wert ist nicht mehr von der KI geschaetzt.
      const { [feld]: _weg, ...herkunft } = profil.zielHerkunft ?? {};
      await schreiben('profil', {
        ...profil,
        ziel: { ...profil.ziel, [feld]: wert },
        zielHerkunft: Object.keys(herkunft).length > 0 ? herkunft : undefined,
      });
    } catch (fehler) {
      speicherFehler = fehler instanceof Error ? fehler.message : String(fehler);
    }
  }

  async function spielraumSpeichern(groesse: GemesseneGroesse, wert: number) {
    if (!profil) return;
    speicherFehler = undefined;
    try {
      await schreiben('profil', { ...profil, spielraum: { ...profil.spielraum, [groesse]: wert } });
    } catch (fehler) {
      speicherFehler = fehler instanceof Error ? fehler.message : String(fehler);
    }
  }

  const GROESSE_LABEL: Record<GemesseneGroesse, string> = {
    zeit: 'Zeit ±',
    output: 'Output ±',
    durchlaufzeit: 'Durchlaufzeit ±',
  };

  // Regel 6/12: zweite Werteliste statt eigenem Grid-CSS (wie schon fuer
  // "Ziel" oben) — und ausgeschriebene Labels statt der rohen Enum-Schluessel
  // ("zeit", "durchlaufzeit").
  //
  // Rueckmeldung 2026-09-08: "zeit" und "durchlaufzeit" standen immer beide
  // da, unabhaengig vom Geraet — bei einem Pour-Over-Profil zwei Zeit-Zeilen
  // nebeneinander, obwohl K7 pro Geraet genau einen Fuehrungswert kennt.
  // Dieselbe Bedingung wie bei der Ziel-Kachel/IstGegenZiel (Zeile weiter
  // oben) waehlt jetzt nur die passende.
  const spielraumZeilen = $derived.by((): WertelisteZeile[] => {
    if (!profil) return [];
    const durchlaufzeit = bruehgeraet?.fuehrungswert === 'durchlaufzeit';
    const groessen: readonly GemesseneGroesse[] = durchlaufzeit ? ['durchlaufzeit', 'output'] : ['zeit', 'output'];
    return groessen.map((groesse) => ({
      label: GROESSE_LABEL[groesse],
      wert: profil.spielraum[groesse],
      einheit: EINHEIT[groesse],
      onAendern: (w: number) => spielraumSpeichern(groesse, w),
    }));
  });
</script>

{#if !profil}
  <Kopfzeile titel="Rezept" onZurueck={onZurueck} />
  <p class="hinweis">Rezept nicht gefunden.</p>
{:else}
  <Kopfzeile titel={bestand.rezeptName(profil)} {onZurueck} gross>
    {#snippet aktion()}
      <div class="kopf-aktionen">
        {#if profil.chatLink}<ChatKnopf href={profil.chatLink} />{/if}
        <BearbeitenKnopf onKlick={onBearbeiten} />
        <Kontextmenue eintraege={[{ text: 'Löschen', kritisch: true, onWahl: versuchLoeschen }]} />
      </div>
    {/snippet}
  </Kopfzeile>

  {#if loeschFehler}
    <p class="fehler">Nicht gelöscht: {loeschFehler}.</p>
  {/if}

  <!-- Reihenfolge Titel -> Setup-Kette -> Primäraktion laut Handoff-
       Screen-Mapping ("Profil/Espresso-Setup"): vorher stand die Pille vor
       der Setup-Kette. -->
  <p class="setup">
    {bestand.kaffees.find((k) => k.id === profil.kaffeeId)?.name ?? ''}{profil.name ? ` · Variante von ${setup?.name ?? '?'}` : ''}
  </p>
  <!-- E2: „Stand“ bleibt eine einfache Zeile; der Dial-in-Modus wird in E4 neu gedacht. -->
  <p class="stand">
    Stand: {profil.modus === 'dialin' ? 'Dial-in' : 'eingestellt'}{startwert ? ' · Startwerte, noch kein Shot' : ''}
  </p>
  <div class="knopfreihe">
    <Knopf stufe="primaer" onKlick={onOeffnenShot}>Shot loggen</Knopf>
  </div>

  <KiHinweise {profil} {muehle} {bruehgeraet} />

  <section class="geraete">
    <h2>Geräte</h2>
    <div class="geraete-zeilen">
      <Auswahl
        form="zeile"
        label={geraete?.bruehgeraetAbweichend ? 'Brühgerät · abweichend' : 'Brühgerät'}
        titel="Brühgerät"
        optionen={geraeteOptionen(bestand.bruehgeraete, setup?.bruehgeraetId)}
        wert={geraete?.bruehgeraetId ?? ''}
        onWahl={(w) => void geraetWaehlen('bruehgeraetId', w)}
      />
      <Auswahl
        form="zeile"
        label={geraete?.muehleAbweichend ? 'Mühle · abweichend' : 'Mühle'}
        titel="Mühle"
        optionen={geraeteOptionen(bestand.muehlenZurAuswahl(muehle?.id), setup?.muehleId)}
        wert={geraete?.muehleId ?? ''}
        onWahl={(w) => void geraetWaehlen('muehleId', w)}
      />
    </div>
    <p class="hinweis-text">Standard der Zubereitung „{setup?.name ?? '?'}“. Eine andere Wahl gilt nur für dieses Rezept.</p>
  </section>

  <section class="ziel">
    <h2>Ziel</h2>
    <ZielwertKacheln
      ziel={profil.ziel}
      {muehle}
      {bruehgeraet}
      startwert={startwert || Object.keys(profil.zielHerkunft ?? {}).length > 0}
      onAendern={(feld, w) => void zielSpeichern(feld, w)}
    />
    {#if bruehgruppeWert}
      <p class="hinweis-text bruehgruppe">Brühgruppe {bruehgruppeWert} °C — geschätzt aus dem Kessel.</p>
    {:else if bruehgruppeAusserhalbMessreihe}
      <p class="hinweis-text bruehgruppe">Brühgruppe außerhalb der Messreihe.</p>
    {/if}
  </section>

  

  {#if bruehgeraet?.typ === 'pourover'}
    <GussplanEditor {profilId} />
  {/if}

  <section class="spielraum">
    <button type="button" class="aufklappbar spielraum-kopf" aria-expanded={spielraumOffen} onclick={() => (spielraumOffen = !spielraumOffen)}>
      <span>Spielraum</span>
      <span class="pfeil" class:offen={spielraumOffen} aria-hidden="true">▾</span>
    </button>
    {#if spielraumOffen}
      <Werteliste zeilen={spielraumZeilen} />
    {/if}
  </section>

  <!-- Rueckmeldung 2026-09-08: "eingestellt und eingefahren klingt schrecklich".
       Der Knopf schaltet jetzt in beide Richtungen und nennt beim Namen, was er
       tut. Vorher gab es nur den Weg hinaus aus dem Dial-in und kein Zurueck. -->
  <button type="button" class="link" onclick={() => void dialinUmschalten()}>
    {profil.modus === 'dialin' ? 'Dial-in beenden' : 'Dial-in starten'}
  </button>

  <section class="verlauf">
    <h2>Verlauf</h2>
    <Verlaufskurve
      punkte={verlaufPunkte}
      achsMarken={verlaufAchsMarken}
      totzonen={verlaufTotzonen}
      ereignisse={verlaufEreignisse}
    />
    {#if temperaturHinweis}
      <p class="hinweis-text">{temperaturHinweis}</p>
    {/if}
  </section>

  {#if verkostungenChronologisch.length > 0}
    <section class="verkostungen">
      <h2>Verkostungen</h2>
      {#if neuesteVerkostung}
        <Blattliste>
          <Blattzeile
            label="Verkostung ansehen"
            meta={new Date(neuesteVerkostung.ts).toLocaleDateString('de-DE')}
            onKlick={() => onOeffnenVerkostung(neuesteVerkostung.tasting.shotId)}
          />
        </Blattliste>
      {/if}

      {#if haeufigeAromen.length > 0}
        <p class="teiltitel">Häufigste Aromen</p>
        <Rangliste
          person={bestand.rezeptName(profil)}
          eintraege={haeufigeAromen.map((a) => ({ id: a.label, name: a.label, wert: a.anzahl }))}
          mitBalken
        />
      {/if}

      {#if verschwundene.length > 0}
        <p class="verschwunden">Zuletzt nicht mehr aufgefallen: {verschwundene.join(' · ')}.</p>
      {/if}
    </section>
  {/if}



  {#if speicherFehler}
    <p class="fehler">Nicht gespeichert: {speicherFehler} — nochmal versuchen.</p>
  {/if}
{/if}

<style>
  .knopfreihe {
    margin-bottom: var(--r4);
  }
  .stand {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: calc(-1 * var(--r3)) 0 var(--r4);
  }
  .geraete-zeilen {
    display: flex;
    flex-direction: column;
    gap: var(--r2);
  }
  .bruehgruppe {
    margin: var(--r2) 0 0;
  }
  .setup {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: 0 0 var(--r4);
  }
  h2 {
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    color: var(--gedaempft);
    font-weight: var(--gw-stark);
    margin: var(--r5) 0 var(--r-kachelabstand);
  }
  .hinweis-text {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    line-height: 1.4;
    color: var(--gedaempft);
  }
  .spielraum {
    margin-top: var(--r5);
  }
  .verlauf {
    margin-top: var(--r5);
  }
  .verkostungen {
    margin-top: var(--r5);
    display: flex;
    flex-direction: column;
    gap: var(--r3);
  }
  .teiltitel {
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: var(--r3) 0 0;
  }
  .verschwunden {
    font-size: var(--fs-meta);
    color: var(--gedaempft);
    margin: var(--r2) 0 0;
  }
  .aufklappbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: var(--treffer);
    padding: 0;
    border: none;
    background: transparent;
    color: var(--gedaempft);
    font-family: var(--schrift-sans);
    font-size: var(--fs-meta);
    text-align: left;
    cursor: pointer;
  }
  .aufklappbar .pfeil {
    transition: transform var(--t-auswahl) var(--e-rein);
  }
  .aufklappbar .pfeil.offen {
    transform: rotate(180deg);
  }
  /* Spielraum-Falte: derselbe Gruppenkopf-Look wie das globale <h2> (Sans-
     Versalien, gedämpft) statt der leiseren Meta-Zeile von "Setup ändern" —
     Spielraum bleibt eine Abschnittsüberschrift, nur zuklappbar. Reihenfolge
     nach ".aufklappbar", damit diese Deklarationen die dortigen (Farbe,
     Schriftgröße) überschreiben. */
  .spielraum-kopf {
    font-family: var(--schrift-sans);
    font-size: var(--fs-gruppenkopf);
    color: var(--gedaempft);
    font-weight: var(--gw-stark);
  }
  .link {
    display: block;
    background: none;
    border: none;
    color: var(--akzent);
    font-family: var(--schrift-sans);
    font-size: var(--fs-bedienwort);
    min-height: var(--treffer);
    padding: 0;
    margin-top: var(--r2);
    cursor: pointer;
  }
  .hinweis {
    color: var(--gedaempft);
    font-size: var(--fs-meta);
  }
  .kopf-aktionen {
    display: flex;
    align-items: center;
    gap: var(--r2);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin-top: var(--r3);
  }
</style>
