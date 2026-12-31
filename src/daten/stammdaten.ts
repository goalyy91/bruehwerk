/**
 * Der Geraetepark als Startbelegung — docs/konzept.md "Dein Geraetepark".
 *
 * Nur das, was das Konzept tatsaechlich beziffert. Keine Platzhalter, die
 * spaeter wie eine Messung aussehen (siehe CLAUDE.md "Offen — noch nicht
 * geliefert"): die Temperatur-Referenztabelle traegt deshalb nur die
 * Startbelegung Kessel-27K, nicht erfundene Zwischenwerte.
 *
 * Setups (Muehle+Bruehgeraet+Ablauf gebunden) stehen ab Paket 03 — der
 * Ablauf dahinter ist bewusst leer (K48), die echten Ruestzeiten-Buendel
 * spezifiziert erst der Planer in Paket 06.
 */
import type { Muehle, Bruehgeraet, Zubehoer, Ablauf, Setup, Symptom, Person } from './schema';
import { SYMPTOME } from '../domain/diagnose';

export const MUEHLE_SCULPTOR: Muehle = {
  id: 'muehle-sculptor',
  name: 'Timemore Sculptor 076S',
  kurzname: 'Sculptor',
  // E2 (Audit F-12): hinterlegt war 3,60–4,00 — die echten Werte liegen um
  // 2,55. Die Skala ist jetzt bewusst weit (0–10), damit kein Stepper einen
  // echten Wert abschneidet; die Grenzen der Muehle selbst sind nicht
  // gemessen (docs/umbau/annahmen-e2-e3.md, A6).
  skala: { typ: 'numerisch', min: 0, max: 10, schritt: 0.05 },
  rpmEinstellbar: true,
};

/** Geliehen und zurueckgegeben (Julian, 18.12.2026) — bleibt fuer alte Shots und Rezepte, nie mehr als Vorschlag. */
export const MUEHLE_K6: Muehle = {
  id: 'muehle-k6',
  name: 'KINGrinder K6',
  kurzname: 'K6',
  skala: { typ: 'klicks', min: 10, max: 240, schritt: 1 },
  rpmEinstellbar: false,
  ausgemustert: true,
};

/**
 * Handmuehle, Klicks, ohne Drehzahl — Standard fuer Pour Over, Moka und
 * Cold Brew (Julian, 18.12.2026). Die Grenzen der Skala sind bewusst
 * grosszuegig und keine Herstellerangabe (docs/umbau/annahmen-e2-e3.md, A26):
 * eine zu enge Grenze wuerde den Stepper an einer echten Einstellung stoppen.
 */
export const MUEHLE_C5_PRO: Muehle = {
  id: 'muehle-c5-pro',
  name: 'Timemore Chestnut C5 Pro',
  kurzname: 'C5 Pro',
  // Drei Stufen je Zahl: 15,0 · 15,1 · 15,2 · 16,0 (Julian, 31.12.2026).
  skala: { typ: 'klicks', min: 0, max: 200, schritt: 1, stufen: 3 },
  rpmEinstellbar: false,
};

export const BRUEHGERAET_MOZZAFIATO: Bruehgeraet = {
  id: 'bruehgeraet-mozzafiato',
  name: 'Rocket Mozzafiato R',
  kurzname: 'Mozzafiato',
  typ: 'espresso',
  gruppen: 1,
  dampflanze: true,
  ktEinstellbar: true,
  sieb: { art: 'doppel' },
  fuehrungswert: 'output',
  mengen: [1, 2],
  flushDauer: 3,
  // Startbelegung Kessel - 27K, Herkunft geschaetzt (Waermetauscher-
  // Gattungsregel, keine Messung an dieser Maschine). Deckt den genutzten
  // KT-Bereich 119-121 ab; die echte Messreihe ersetzt das spaeter.
  tempReferenz: [
    { kt: 119, gruppe: 92, herkunft: 'geschaetzt' },
    { kt: 120, gruppe: 93, herkunft: 'geschaetzt' },
    { kt: 121, gruppe: 94, herkunft: 'geschaetzt' },
  ],
};

export const BRUEHGERAET_BIALETTI_1: Bruehgeraet = {
  id: 'bruehgeraet-bialetti-1',
  name: 'Bialetti 1 Tasse',
  kurzname: 'Bialetti 1',
  typ: 'moka',
  gruppen: 1,
  dampflanze: false,
  ktEinstellbar: false,
  fuehrungswert: null, // K7 — beim Moka gibt es nichts zu fuehren
  mengen: [1],
  tempReferenz: [],
};

export const BRUEHGERAET_BIALETTI_3: Bruehgeraet = {
  id: 'bruehgeraet-bialetti-3',
  name: 'Bialetti 3 Tassen',
  kurzname: 'Bialetti 3',
  typ: 'moka',
  gruppen: 1,
  dampflanze: false,
  ktEinstellbar: false,
  fuehrungswert: null, // K7
  mengen: [3],
  tempReferenz: [],
};

export const BRUEHGERAET_HARIO_V60: Bruehgeraet = {
  id: 'bruehgeraet-hario-v60',
  name: 'Hario V60 02',
  kurzname: 'V60',
  typ: 'pourover',
  gruppen: 1,
  dampflanze: false,
  ktEinstellbar: false, // Temperatur kommt von der Schwanenhalskanne, nicht vom Geraet selbst
  fuehrungswert: 'durchlaufzeit',
  mengen: [1, 2], // K8 — Pour Over bis 2
  tempReferenz: [],
};

/**
 * Cold Brew — Startwert "Karaffe" aus der Tabelle konzept.md:944-951.
 * fuehrungswert: keiner (konzept.md:966, wie Moka gibt es hier nichts zu
 * fuehren — ein Vorrat mit Fertig-Zeitpunkt, keine laufende Groesse).
 */
export const BRUEHGERAET_COLDBREW_KARAFFE: Bruehgeraet = {
  id: 'bruehgeraet-coldbrew-karaffe',
  name: 'Cold-Brew-Karaffe',
  kurzname: 'Karaffe',
  typ: 'coldbrew',
  gruppen: 1,
  dampflanze: false,
  ktEinstellbar: false,
  fuehrungswert: null,
  mengen: [1],
  tempReferenz: [],
};

export const ZUBEHOER_KAENNCHEN_350: Zubehoer = {
  id: 'zubehoer-kaennchen-350',
  name: 'Milchkaennchen 350 ml',
  art: 'milchkanne',
  volumen: 350,
  fuellfaktor: 0.6, // 210 ml nutzbar — eine Cappuccino-Portion
};

export const ZUBEHOER_KAENNCHEN_500: Zubehoer = {
  id: 'zubehoer-kaennchen-500',
  name: 'Milchkaennchen 500 ml',
  art: 'milchkanne',
  volumen: 500,
  fuellfaktor: 0.6, // 300 ml nutzbar — das einzige Kaennchen fuer zwei Cappuccino-Portionen
};

export const ZUBEHOER_SCHWANENHALS: Zubehoer = {
  id: 'zubehoer-schwanenhals',
  name: 'Schwanenhalskanne 700 ml',
  art: 'wasserkocher',
  volumen: 700,
  temperaturEinstellbar: true,
};

export const MUEHLEN: readonly Muehle[] = [MUEHLE_SCULPTOR, MUEHLE_C5_PRO, MUEHLE_K6];

export const BRUEHGERAETE: readonly Bruehgeraet[] = [
  BRUEHGERAET_MOZZAFIATO,
  BRUEHGERAET_BIALETTI_1,
  BRUEHGERAET_BIALETTI_3,
  BRUEHGERAET_HARIO_V60,
  BRUEHGERAET_COLDBREW_KARAFFE,
];

export const ZUBEHOER: readonly Zubehoer[] = [
  ZUBEHOER_KAENNCHEN_350,
  ZUBEHOER_KAENNCHEN_500,
  ZUBEHOER_SCHWANENHALS,
];

/**
 * K48 — Ablauf ist reines Rechenmodell (Ressourcen, Ruestzeiten,
 * Buendel) und erscheint nirgends in der Oberflaeche. Die echten
 * Ruestzeiten-Buendel sind erst mit dem Planer (Paket 06) spezifiziert;
 * bis dahin traegt jedes Setup einen leeren Ablauf, damit die
 * Pflichtbindung Setup.ablaufId nie unerfuellt bleibt.
 */
export const ABLAUF_LEER: Ablauf = {
  id: 'ablauf-leer',
  schritte: [],
  buendel: [],
};

/**
 * Eine Zubereitung je Art, kurze Namen, die Geraete stehen nur in der
 * Unterzeile (Julian, 18.12.2026). Jedes Rezept haengt an einer Zubereitung,
 * damit ein Mahlgrad nie ohne Muehle gelesen wird (Befund 2); ein Rezept mit
 * anderer Muehle traegt sie selbst (`Profil.muehleId`, „abweichend“).
 *
 * Bis E2 gab es zwei Pour-Over-Setups (Sculptor und K6). Sie sind in
 * `setup-pourover-sculptor` zusammengelegt — die Id bleibt, obwohl die Muehle
 * jetzt die C5 Pro ist: Ids sind Verweise, keine Beschreibung. Die
 * Umstellung (daten/migration/v2.ts) haengt Rezepte und Shots von
 * `setup-pourover-k6` um.
 */
export const SETUP_ESPRESSO: Setup = {
  id: 'setup-espresso',
  reihenfolge: 0,
  name: 'Espresso',
  muehleId: MUEHLE_SCULPTOR.id,
  bruehgeraetId: BRUEHGERAET_MOZZAFIATO.id,
  zubehoerIds: [ZUBEHOER_KAENNCHEN_350.id, ZUBEHOER_KAENNCHEN_500.id],
  ablaufId: ABLAUF_LEER.id,
};

export const SETUP_POUR_OVER: Setup = {
  id: 'setup-pourover-sculptor',
  reihenfolge: 1,
  name: 'Pour Over',
  muehleId: MUEHLE_C5_PRO.id,
  bruehgeraetId: BRUEHGERAET_HARIO_V60.id,
  zubehoerIds: [ZUBEHOER_SCHWANENHALS.id],
  ablaufId: ABLAUF_LEER.id,
};

export const SETUP_MOKA_1: Setup = {
  id: 'setup-moka-1',
  reihenfolge: 2,
  name: 'Moka 1 Tasse',
  muehleId: MUEHLE_C5_PRO.id,
  bruehgeraetId: BRUEHGERAET_BIALETTI_1.id,
  zubehoerIds: [],
  ablaufId: ABLAUF_LEER.id,
};

export const SETUP_MOKA_3: Setup = {
  id: 'setup-moka-3',
  reihenfolge: 3,
  name: 'Moka 3 Tassen',
  muehleId: MUEHLE_C5_PRO.id,
  bruehgeraetId: BRUEHGERAET_BIALETTI_3.id,
  zubehoerIds: [],
  ablaufId: ABLAUF_LEER.id,
};

/** Cold Brew — "deutlich groeber" als der Moka-Bereich (konzept.md:949), die konkrete Zahl liefert der erste Ansatz. */
export const SETUP_COLDBREW: Setup = {
  id: 'setup-coldbrew',
  reihenfolge: 4,
  name: 'Cold Brew',
  muehleId: MUEHLE_C5_PRO.id,
  bruehgeraetId: BRUEHGERAET_COLDBREW_KARAFFE.id,
  zubehoerIds: [],
  ablaufId: ABLAUF_LEER.id,
};

/**
 * Die elf System-Chips (Paket 04) als Symptom-Datensaetze — domain/diagnose.ts
 * traegt den Katalog, hier wird daraus nur der Store-Eintrag. Ids sind die
 * Katalog-Ids selbst (stabil, menschenlesbar), keine UUIDs — das Regelwerk
 * verweist per Id auf sie und darf sich beim Seeden nicht verschieben.
 */
export const SYMPTOME_STAMM: readonly Symptom[] = SYMPTOME.map((s) => ({
  id: s.id,
  label: s.label,
  gruppe: s.gruppe,
  quelle: 'system' as const,
}));

/**
 * Die Fehlerliste des Verkostungsbogens (K53) — zehn SCA-Standardfehler,
 * eigener Katalog neben den elf Dial-in-Symptomen oben: andere Gruppe
 * ('auffaelligkeit'), andere Chip-Reihe (Verkostungsbogen.svelte statt
 * ShotErfassung.svelte), kein Regelwerk dahinter. Wie die Dial-in-Chips
 * traegt jeder Chip seine Staerke selbst (Chips.svelte, leicht/deutlich),
 * nicht diese Liste.
 */
export const AUFFAELLIGKEITEN_STAMM: readonly Symptom[] = [
  { id: 'papierig', label: 'papierig', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'holzig', label: 'holzig', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'gummig', label: 'gummig', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'fermentiert', label: 'fermentiert', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'phenolisch', label: 'phenolisch', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'erdig', label: 'erdig', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'muffig', label: 'muffig', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'ranzig', label: 'ranzig', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'medizinisch', label: 'medizinisch', gruppe: 'auffaelligkeit', quelle: 'system' },
  { id: 'aschig', label: 'aschig', gruppe: 'auffaelligkeit', quelle: 'system' },
];

/** Standard ist Julian, ueberall umstellbar (konzept.md:683, :1039). */
export const PERSON_JULIAN: Person = {
  id: 'person-julian',
  vorname: 'Julian',
  aktiv: true,
  standard: true,
  favoriten: [],
  koffeinAnteil: 0,
  extraShotAnteil: 0,
};

export const SETUPS: readonly Setup[] = [
  SETUP_ESPRESSO,
  SETUP_POUR_OVER,
  SETUP_MOKA_1,
  SETUP_MOKA_3,
  SETUP_COLDBREW,
];
