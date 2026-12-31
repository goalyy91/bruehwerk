/**
 * Der reaktive Bestand — Bindeglied zwischen daten/ablage.ts (IndexedDB als
 * Wahrheit) und den Bildschirmen. Lebt bewusst in bereiche/, nicht in
 * daten/: daten/ darf kein Svelte importieren, das erzwingt
 * tests/schichten.test.ts.
 *
 * Schreiben ist sofort und offline (siehe CLAUDE.md "Datenquelle") — ein
 * schreiben() aktualisiert den Speicher direkt aus dem Rueckgabewert von
 * ablage.schreiben(), es folgt kein Neuladen der ganzen Sammlung.
 */
import { alle, schreiben as ablageSchreiben, loeschen as ablageLoeschen, type SammlungWert } from '../daten/ablage';
import { seedFallsLeer } from '../daten/seed';
import { MUEHLE_C5_PRO } from '../daten/stammdaten';
import { bestandUmstellen } from '../daten/umstellung';
import { speicherSichern, type SpeicherZustand } from '../daten/speicher';
import type { Sammlung } from '../daten/db';
import { chargeAusgeschieden, naechsteAktiveCharge, benoetigtProBezug } from '../domain/vorrat';
import { rezeptName, skalaBereinigt, wirksameGeraete } from '../domain/rezept';

class Bestand {
  kaffees = $state<SammlungWert['kaffee'][]>([]);
  chargen = $state<SammlungWert['charge'][]>([]);
  profile = $state<SammlungWert['profil'][]>([]);
  gusslpaene = $state<SammlungWert['gussplan'][]>([]);
  shots = $state<SammlungWert['shot'][]>([]);
  symptome = $state<SammlungWert['symptom'][]>([]);
  tastings = $state<SammlungWert['tasting'][]>([]);
  aromasets = $state<SammlungWert['aromaset'][]>([]);
  uebungen = $state<SammlungWert['uebung'][]>([]);
  uebungsantworten = $state<SammlungWert['uebungsantwort'][]>([]);
  uebungsdurchgaenge = $state<SammlungWert['uebungsdurchgang'][]>([]);
  riechprotokoll = $state<SammlungWert['riechprotokoll'][]>([]);
  kinutzung = $state<SammlungWert['kinutzung'][]>([]);
  beobachtungen = $state<SammlungWert['beobachtung'][]>([]);
  getraenke = $state<SammlungWert['getraenk'][]>([]);
  personen = $state<SammlungWert['person'][]>([]);
  ansaetze = $state<SammlungWert['ansatz'][]>([]);
  muehlen = $state<SammlungWert['muehle'][]>([]);
  bruehgeraete = $state<SammlungWert['bruehgeraet'][]>([]);
  zubehoer = $state<SammlungWert['zubehoer'][]>([]);
  setups = $state<SammlungWert['setup'][]>([]);
  ablaeufe = $state<SammlungWert['ablauf'][]>([]);
  durchgaenge = $state<SammlungWert['durchgang'][]>([]);
  positionen = $state<SammlungWert['position'][]>([]);
  bestellungen = $state<SammlungWert['bestellung'][]>([]);
  /** Singleton, keine Liste — daher eigenes Feld statt eines Arrays. */
  einstellungen = $state<SammlungWert['einstellungen'] | undefined>(undefined);

  geladen = $state(false);
  ladeFehler = $state<Error | undefined>(undefined);

  /**
   * Darf der Browser die Datenbank bei Speicherdruck raeumen? Wird beim Start
   * einmal angefragt (daten/speicher.ts) und in den Einstellungen angezeigt —
   * "nicht dauerhaft" soll ein sichtbarer Zustand sein, keine stille Annahme.
   */
  speicher = $state<SpeicherZustand>('unbekannt');

  async laden(): Promise<void> {
    this.ladeFehler = undefined;
    try {
      // Vor dem ersten Schreiben um dauerhaften Speicher bitten: ohne das
      // gilt die Datenbank dem Browser als verzichtbar (daten/speicher.ts).
      this.speicher = await speicherSichern();
      // Beim allerersten Start ist die DB leer — dann traegt seedFallsLeer
      // den Geraetepark aus stammdaten.ts ein, bevor gelesen wird.
      await seedFallsLeer();
      // E2 + E3: einmalige Umstellung auf Zubereitungen/Rezepte, mit Sicherung
      // davor. Scheitert sie, laeuft die App auf dem alten Stand weiter —
      // die neuen Bildschirme lesen ihn mit (Rezept ohne zubereitungIds
      // zeigt alle Rezepte, ein Profilname bleibt dann Variantenname).
      try {
        await bestandUmstellen();
      } catch (fehler) {
        console.error('Umstellung auf Stand 2 nicht gelaufen', fehler);
      }
      const [
        kaffees,
        chargen,
        profile,
        gusslpaene,
        shots,
        symptome,
        tastings,
        aromasets,
        uebungen,
        uebungsantworten,
        uebungsdurchgaenge,
        riechprotokoll,
        kinutzung,
        beobachtungen,
        muehlen,
        bruehgeraete,
        zubehoer,
        setups,
        ablaeufe,
        einstellungen,
        getraenke,
        personen,
        ansaetze,
        durchgaenge,
        positionen,
        bestellungen,
      ] = await Promise.all([
        alle('kaffee'),
        alle('charge'),
        alle('profil'),
        alle('gussplan'),
        alle('shot'),
        alle('symptom'),
        alle('tasting'),
        alle('aromaset'),
        alle('uebung'),
        alle('uebungsantwort'),
        alle('uebungsdurchgang'),
        alle('riechprotokoll'),
        alle('kinutzung'),
        alle('beobachtung'),
        alle('muehle'),
        alle('bruehgeraet'),
        alle('zubehoer'),
        alle('setup'),
        alle('ablauf'),
        alle('einstellungen'),
        alle('getraenk'),
        alle('person'),
        alle('ansatz'),
        alle('durchgang'),
        alle('position'),
        alle('bestellung'),
      ]);
      this.kaffees = kaffees;
      this.chargen = chargen;
      this.profile = profile;
      this.gusslpaene = gusslpaene;
      this.shots = shots;
      this.symptome = symptome;
      this.tastings = tastings;
      this.aromasets = aromasets;
      this.uebungen = uebungen;
      this.uebungsantworten = uebungsantworten;
      this.uebungsdurchgaenge = uebungsdurchgaenge;
      this.riechprotokoll = riechprotokoll;
      this.kinutzung = kinutzung;
      this.beobachtungen = beobachtungen;
      // Hier statt je Bildschirm: Stepper, Regelwerk und KI lesen dieselbe Skala.
      // Die C5 Pro lag vor dem 31.12.2026 ohne Stufen im Gerät.
      this.muehlen = muehlen.map((m) => ({
        ...m,
        skala: skalaBereinigt(m.id === MUEHLE_C5_PRO.id && m.skala.typ === 'klicks' ? { stufen: MUEHLE_C5_PRO.skala.stufen, ...m.skala } : m.skala),
      }));
      this.bruehgeraete = bruehgeraete;
      this.zubehoer = zubehoer;
      this.setups = setups;
      this.ablaeufe = ablaeufe;
      this.getraenke = getraenke;
      this.personen = personen;
      this.ansaetze = ansaetze;
      this.durchgaenge = durchgaenge;
      this.positionen = positionen;
      this.bestellungen = bestellungen;
      this.einstellungen = einstellungen[0];
      this.geladen = true;
    } catch (fehler) {
      this.ladeFehler = fehler instanceof Error ? fehler : new Error(String(fehler));
    }
  }

  chargenVon(kaffeeId: string): SammlungWert['charge'][] {
    return this.chargen.filter((c) => c.kaffeeId === kaffeeId);
  }

  profileVon(kaffeeId: string): SammlungWert['profil'][] {
    return this.profile.filter((p) => p.kaffeeId === kaffeeId);
  }

  bruehgeraetVon(setupId: string): SammlungWert['bruehgeraet'] | undefined {
    const setup = this.setups.find((s) => s.id === setupId);
    return setup ? this.bruehgeraete.find((b) => b.id === setup.bruehgeraetId) : undefined;
  }

  muehleVon(setupId: string): SammlungWert['muehle'] | undefined {
    const setup = this.setups.find((s) => s.id === setupId);
    return setup ? this.muehlen.find((m) => m.id === setup.muehleId) : undefined;
  }

  /** E2 — die Geraete, mit denen ein Rezept tatsaechlich arbeitet (Abweichung vom Standard der Zubereitung eingerechnet). */
  bruehgeraetVonProfil(profil: SammlungWert['profil']): SammlungWert['bruehgeraet'] | undefined {
    const setup = this.setups.find((s) => s.id === profil.setupId);
    const id = wirksameGeraete(profil, setup).bruehgeraetId;
    return this.bruehgeraete.find((b) => b.id === id);
  }

  muehleVonProfil(profil: SammlungWert['profil']): SammlungWert['muehle'] | undefined {
    const setup = this.setups.find((s) => s.id === profil.setupId);
    const id = wirksameGeraete(profil, setup).muehleId;
    return this.muehlen.find((m) => m.id === id);
  }

  /** Die Muehle eines Shots: die beim Loggen festgehaltene, sonst die seines Rezepts. */
  muehleVonShot(shot: SammlungWert['shot']): SammlungWert['muehle'] | undefined {
    if (shot.muehleId) return this.muehlen.find((m) => m.id === shot.muehleId);
    const profil = this.profile.find((p) => p.id === shot.profilId);
    return profil ? this.muehleVonProfil(profil) : this.muehleVon(shot.setupId);
  }

  /**
   * Muehlen, die man waehlen kann: keine ausgemusterte (der zurueckgegebene
   * K6, Julian 18.12.2026) — ausser der, die schon gewaehlt ist, sonst
   * stuende in der Auswahl ein Wert ohne Zeile.
   */
  muehlenZurAuswahl(gewaehltId?: string): SammlungWert['muehle'][] {
    return this.muehlen.filter((m) => !m.ausgemustert || m.id === gewaehltId);
  }

  /** E2 — Zubereitungen in der festgelegten Reihenfolge. */
  zubereitungen(): SammlungWert['setup'][] {
    return [...this.setups].sort(
      (a, b) => (a.reihenfolge ?? Infinity) - (b.reihenfolge ?? Infinity) || a.name.localeCompare(b.name, 'de'),
    );
  }

  /** „Espresso“ bzw. der Variantenname. */
  rezeptName(profil: SammlungWert['profil']): string {
    return rezeptName(profil, this.setups.find((s) => s.id === profil.setupId));
  }

  tastingVon(shotId: string): SammlungWert['tasting'] | undefined {
    return this.tastings.find((t) => t.shotId === shotId);
  }

  ablaufVon(ablaufId: string): SammlungWert['ablauf'] | undefined {
    return this.ablaeufe.find((a) => a.id === ablaufId);
  }

  /** Es gibt hoechstens eine offene Bestellung gleichzeitig (Paket 06, Etappe E). */
  offeneBestellung(): SammlungWert['bestellung'] | undefined {
    return this.bestellungen.find((b) => b.status === 'offen');
  }

  /**
   * Das Profil, das ein Kaffee fuer eine Zubereitungsart einsetzt — bevorzugt
   * das Standardprofil, sonst das erste passende. `zubereitung` nutzt
   * dieselben Woerter wie Bruehgeraet.typ (siehe daten/stammdaten-getraenke.ts).
   */
  profilFuerZubereitung(kaffeeId: string, zubereitung: string): SammlungWert['profil'] | undefined {
    const passende = this.profileVon(kaffeeId).filter((p) => this.bruehgeraetVonProfil(p)?.typ === zubereitung);
    return passende.find((p) => p.standard) ?? passende[0];
  }
}

export const bestand = new Bestand();

/** Schreibt einen Datensatz und haelt den Speicher synchron — wirft SchreibFehler weiter (K66). */
export async function schreiben<S extends Sammlung>(sammlung: S, wert: SammlungWert[S]): Promise<void> {
  await ablageSchreiben(sammlung, wert);
  if (sammlung === 'einstellungen') {
    bestand.einstellungen = wert as SammlungWert['einstellungen'];
    return;
  }
  const liste = listeFuer(sammlung);
  if (!liste) return;
  const index = liste.findIndex((eintrag) => (eintrag as { id: string }).id === (wert as { id: string }).id);
  if (index === -1) liste.push(wert as never);
  else liste[index] = wert as never;
}

/**
 * FIFO-Chargenrotation (Redesign v2, Rückmeldung 2026-09-04) — bestimmt neu,
 * welche Charge eines Kaffees "aktuell" sein sollte, und schreibt
 * `kaffee.aktuelleChargeId` nur, wenn sich das wirklich geaendert hat. Lebt
 * hier statt in domain/vorrat.ts, weil sie schreibt (domain/ kennt kein idb).
 *
 * Aufrufen nach jeder Handlung, die eine Charge zum Ausscheiden bringen
 * kann: ein neu geloggter Shot, eine Bestand-Korrektur, eine neue Charge
 * (falls die alte schon vorher ausgeschieden war), "als leer markieren".
 *
 * `benoetigtFallback` ist die Referenzmenge fuer "reicht das noch fuer
 * einen Bezug" (typischerweise `profil.ziel.input`) — greift nur, wenn eine
 * Charge noch keine eigenen Shots hat (siehe durchschnittlicherInput).
 */
export async function chargeStatusAktualisieren(kaffeeId: string, benoetigtFallback?: number): Promise<void> {
  const kaffee = bestand.kaffees.find((k) => k.id === kaffeeId);
  if (!kaffee) return;

  const shotsVerbrauch = bestand.shots.map((s) => ({ chargeId: s.chargeId, ts: s.ts, inputGramm: s.ist.input }));
  const benoetigtVon = (charge: SammlungWert['charge']) =>
    benoetigtProBezug(charge, charge.id, shotsVerbrauch, benoetigtFallback);

  // Die hinterlegte aktuelle Charge, die rechnerisch nicht mehr fuer einen
  // Bezug reicht, zusaetzlich als leer schreiben — einheitliche Anzeige mit
  // manuell geleerten Chargen ("faellt aus der View raus").
  const bisherige = bestand.chargen.find((c) => c.id === kaffee.aktuelleChargeId);
  if (bisherige && !bisherige.leer && chargeAusgeschieden(bisherige, shotsVerbrauch, benoetigtVon(bisherige))) {
    await schreiben('charge', { ...bisherige, leer: true });
  }

  const chargenDesKaffees = bestand.chargenVon(kaffeeId);
  const naechste = naechsteAktiveCharge(chargenDesKaffees, shotsVerbrauch, benoetigtVon);
  if (naechste?.id !== kaffee.aktuelleChargeId) {
    await schreiben('kaffee', { ...kaffee, aktuelleChargeId: naechste?.id });
  }
}

/** Loescht einen Datensatz und haelt den Speicher synchron. Kein Kaskadenloeschen — wer abhaengige Datensaetze schuetzen will, prueft vorher selbst (siehe Geraete.svelte). */
export async function loeschen(sammlung: Sammlung, id: string): Promise<void> {
  await ablageLoeschen(sammlung, id);
  const liste = listeFuer(sammlung);
  if (!liste) return;
  const index = liste.findIndex((eintrag) => (eintrag as { id: string }).id === id);
  if (index !== -1) liste.splice(index, 1);
}

function listeFuer(sammlung: Sammlung): unknown[] | undefined {
  switch (sammlung) {
    case 'kaffee':
      return bestand.kaffees;
    case 'charge':
      return bestand.chargen;
    case 'profil':
      return bestand.profile;
    case 'gussplan':
      return bestand.gusslpaene;
    case 'shot':
      return bestand.shots;
    case 'symptom':
      return bestand.symptome;
    case 'tasting':
      return bestand.tastings;
    case 'aromaset':
      return bestand.aromasets;
    case 'uebung':
      return bestand.uebungen;
    case 'uebungsantwort':
      return bestand.uebungsantworten;
    case 'uebungsdurchgang':
      return bestand.uebungsdurchgaenge;
    case 'riechprotokoll':
      return bestand.riechprotokoll;
    case 'kinutzung':
      return bestand.kinutzung;
    case 'beobachtung':
      return bestand.beobachtungen;
    case 'getraenk':
      return bestand.getraenke;
    case 'person':
      return bestand.personen;
    case 'ansatz':
      return bestand.ansaetze;
    case 'durchgang':
      return bestand.durchgaenge;
    case 'position':
      return bestand.positionen;
    case 'bestellung':
      return bestand.bestellungen;
    case 'ablauf':
      return bestand.ablaeufe;
    case 'muehle':
      return bestand.muehlen;
    case 'bruehgeraet':
      return bestand.bruehgeraete;
    case 'zubehoer':
      return bestand.zubehoer;
    case 'setup':
      return bestand.setups;
    default:
      return undefined;
  }
}
