/**
 * Umstellung des Bestands auf Stand 2 — E2 + E3 des Umbaus
 * (docs/umbau/lastenheft-e2-e3.md, Abschnitt 5).
 *
 * Arbeitet auf den rohen Sammlungen einer Export-Datei, nicht auf der
 * Datenbank: dieselbe Funktion stellt beim Start die Datenbank um (ueber
 * Export → umstellen → Import „ersetzen“, bereiche/bestand.svelte.ts) und
 * eine Datei mit `schemaVersion` 1 beim Import (export.ts). Eine Quelle fuer
 * beide Wege.
 *
 * Was sie tut:
 * - Setups (in der Oberflaeche: Zubereitungen) bekommen eine Reihenfolge.
 *   Namen bleiben; doppelte Geraetekombinationen werden **nicht**
 *   zusammengelegt, nur gemeldet.
 * - Profile (Rezepte): ein Name, der nur die Zubereitung wiederholt, faellt
 *   weg (domain/rezept.ts::istZubereitungsName). Gibt es in einer
 *   Kaffee-×-Zubereitung-Gruppe keinen solchen Namen, wird ein Getraenkename
 *   derselben Zubereitungsart („Cappuccino“ am Siebtraeger) zum Hauptrezept
 *   — die Notion-Migration schrieb Getraenkenamen als Profilnamen. Alles
 *   andere bleibt als Variantenname stehen. Das gewaehlte Symbol faellt weg
 *   (Audit F-48: das Symbol folgt der Zubereitung).
 * - Kaffees: `zubereitungIds` aus den vorhandenen Rezepten; eine
 *   Zubereitungsart aus „geeignet fuer“ ohne Rezept bekommt die erste
 *   passende Zubereitung und ein Rezept mit Startwerten. Blends bekommen ihre
 *   bisherige Herkunft als erste Komponente ohne Anteil.
 * - Shots aus der Bestellung, die nachweislich nur den Platzhalter „okay“
 *   tragen (keine Befunde, kein Vorschlag, kein Freitext, keine Verkostung),
 *   werden „offen“. Alle anderen bleiben und stehen im Bericht.
 * - Sculptor: die hinterlegte Skala 3,60–4,00 wird 0–10 (Audit F-12), aber
 *   nur, wenn sie noch genau so hinterlegt ist. Kurznamen der Stammgeraete.
 * - Geraetepark (Julian, 18.12.2026), nur solange die Chestnut C5 Pro noch
 *   fehlt: die C5 Pro kommt dazu und wird Standard fuer Pour Over, Moka und
 *   Cold Brew; der K6 ist „nicht mehr vorhanden“; die Stamm-Zubereitungen
 *   heissen kurz („Espresso“, „Pour Over“ …); die beiden Pour-Over-Setups
 *   werden eins. Vorher haelt die Umstellung fest, mit welcher Muehle jeder
 *   Shot wirklich gemacht wurde (`shot.muehleId`) und welche jedes Rezept
 *   hatte — ein Rezept, dessen Muehle danach nicht mehr der Standard ist,
 *   behaelt sie als „abweichend“.
 *
 * **Keine Id aendert sich.** Neu entstehen nur Rezepte, mit einer aus Kaffee
 * und Zubereitung abgeleiteten Id — ein zweiter Lauf findet sie und legt
 * nichts doppelt an.
 *
 * Idempotent im strengen Sinn: ein zweiter Lauf auf dem Ergebnis aendert
 * nichts mehr. Der Riegel dagegen, dass ein spaeter bewusst gesetztes
 * „okay“ nochmal angefasst wird, ist `einstellungen.datenstand` — die
 * Datenbank wird nur umgestellt, solange der Stand unter 2 liegt.
 */
import {
  aehnlichstesRezept,
  BRUEHTYP_LABEL,
  istZubereitungsName,
  startwerteAusZubereitung,
  type BruehTyp,
  type StartKandidat,
  type ZielKern,
} from '../../domain/rezept';
import { SPIELRAUM_VORGABE } from '../../domain/spielraum';
import { GETRAENK_ZU_ZUBEREITUNG } from '../schema/kaffee';

export const DATENSTAND_AKTUELL = 2;

type Roh = Record<string, unknown>;
export type RohSammlungen = Record<string, unknown[]>;

export interface UmstellungsBericht {
  /** Profile, deren Name als Variantenname bleibt. */
  readonly varianten: readonly { kaffee: string; name: string; zubereitung: string }[];
  /** Profile, deren Name wegfaellt, weil er nur die Zubereitung (oder ein Getraenk) nennt. */
  readonly ohneNamen: readonly { kaffee: string; bisher: string; zubereitung: string }[];
  readonly neueRezepte: readonly { kaffee: string; zubereitung: string }[];
  readonly offenGesetzt: number;
  readonly okayBelassen: readonly { shotId: string; grund: string }[];
  readonly blends: readonly string[];
  readonly skalaKorrigiert: boolean;
  readonly doppelteZubereitungen: readonly (readonly string[])[];
  /**
   * Profile, deren Name eine andere Zubereitungsart nennt als ihr Setup
   * („Pour Over“ am Espresso-Setup) — Erbe der Notion-Migration, die das
   * Setup aus dem Mahlgrad-Bereich riet. Sie werden auf eine Zubereitung
   * der genannten Art umgehaengt, mit derselben Muehle (sonst als
   * abweichende Muehle im Rezept). Shots ziehen mit.
   */
  readonly umgehaengt: readonly { kaffee: string; name: string; von: string; nach: string; muehleAbweichend: boolean; shots: number }[];
  /** Geraetepark 18.12.2026 — leer, wenn er schon umgestellt war. */
  readonly geraetepark: {
    readonly umgestellt: boolean;
    /** Rezepte, die von „Pour Over · K6 · V60“ in „Pour Over“ zogen. */
    readonly zusammengelegt: readonly { kaffee: string; name: string }[];
    /** Rezepte, die ihre bisherige Muehle als Abweichung behalten. */
    readonly muehleBehalten: readonly { kaffee: string; rezept: string; muehle: string }[];
    readonly shotsMitMuehle: number;
  };
}

/** Die neue Muehle (daten/stammdaten.ts) — fehlt sie, ist der Geraetepark noch der alte. */
const C5_PRO = {
  id: 'muehle-c5-pro',
  name: 'Timemore Chestnut C5 Pro',
  kurzname: 'C5 Pro',
  skala: { typ: 'klicks', min: 0, max: 200, schritt: 1 },
  rpmEinstellbar: false,
};
const K6_ID = 'muehle-k6';
/** Neue Namen und Standardmuehlen der Stamm-Zubereitungen. */
const STAMM_NEU: Readonly<Record<string, { name: string; muehleId: string }>> = {
  'setup-espresso': { name: 'Espresso', muehleId: 'muehle-sculptor' },
  'setup-pourover-sculptor': { name: 'Pour Over', muehleId: C5_PRO.id },
  'setup-moka-1': { name: 'Moka 1 Tasse', muehleId: C5_PRO.id },
  'setup-moka-3': { name: 'Moka 3 Tassen', muehleId: C5_PRO.id },
  'setup-coldbrew': { name: 'Cold Brew', muehleId: C5_PRO.id },
};
/** Zusammengelegt: aus → in, mit der Muehle, die das alte Setup hatte. */
const ZUSAMMENGELEGT: Readonly<Record<string, { nach: string; muehleId: string }>> = {
  'setup-pourover-k6': { nach: 'setup-pourover-sculptor', muehleId: K6_ID },
};

/**
 * Die Stammgeraete, wie sie vor E2 auf jedem Geraet lagen. Eine alte Datei
 * ohne eigene Geraete (der Beispielbestand) wird gegen diesen Stand
 * umgestellt, nicht gegen die schon umgestellten Geraete dieses Geraets —
 * sonst saehe die Umstellung die C5 Pro und hielte den Geraetepark fuer
 * erledigt.
 */
export const STAMM_V1: Readonly<Record<'muehle' | 'setup', readonly Roh[]>> = {
  muehle: [
    { id: 'muehle-sculptor', name: 'Timemore Sculptor 076S', skala: { typ: 'numerisch', min: 3.6, max: 4.0, schritt: 0.05 }, rpmEinstellbar: true },
    { id: K6_ID, name: 'KINGrinder K6', skala: { typ: 'klicks', min: 10, max: 240, schritt: 1 }, rpmEinstellbar: false },
  ],
  setup: [
    ['setup-espresso', 'Espresso · Sculptor · Mozzafiato', 'muehle-sculptor', 'bruehgeraet-mozzafiato', ['zubehoer-kaennchen-350', 'zubehoer-kaennchen-500']],
    ['setup-pourover-sculptor', 'Pour Over · Sculptor · V60', 'muehle-sculptor', 'bruehgeraet-hario-v60', ['zubehoer-schwanenhals']],
    ['setup-pourover-k6', 'Pour Over · K6 · V60', K6_ID, 'bruehgeraet-hario-v60', ['zubehoer-schwanenhals']],
    ['setup-moka-1', 'Moka · K6 · Bialetti 1 Tasse', K6_ID, 'bruehgeraet-bialetti-1', []],
    ['setup-moka-3', 'Moka · K6 · Bialetti 3 Tassen', K6_ID, 'bruehgeraet-bialetti-3', []],
    ['setup-coldbrew', 'Cold Brew · K6 · Karaffe', K6_ID, 'bruehgeraet-coldbrew-karaffe', []],
  ].map(([id, name, muehleId, bruehgeraetId, zubehoerIds]) => ({ id, name, muehleId, bruehgeraetId, zubehoerIds, ablaufId: 'ablauf-leer' })),
};

/** Stammreihenfolge der Start-Zubereitungen (daten/stammdaten.ts::SETUPS). */
const STAMM_REIHENFOLGE = [
  'setup-espresso',
  'setup-pourover-sculptor',
  'setup-moka-1',
  'setup-moka-3',
  'setup-coldbrew',
];

const STAMM_KURZNAMEN: Readonly<Record<string, string>> = {
  'muehle-sculptor': 'Sculptor',
  'muehle-k6': 'K6',
  'muehle-c5-pro': 'C5 Pro',
  'bruehgeraet-mozzafiato': 'Mozzafiato',
  'bruehgeraet-bialetti-1': 'Bialetti 1',
  'bruehgeraet-bialetti-3': 'Bialetti 3',
  'bruehgeraet-hario-v60': 'V60',
  'bruehgeraet-coldbrew-karaffe': 'Karaffe',
};

const str = (o: Roh, k: string): string | undefined => (typeof o[k] === 'string' ? (o[k] as string) : undefined);
const num = (o: Roh, k: string): number | undefined => (typeof o[k] === 'number' ? (o[k] as number) : undefined);
const kopie = (liste: unknown[] | undefined): Roh[] => (liste ?? []).map((e) => ({ ...(e as Roh) }));

/** Deterministische Id fuer ein von der Umstellung angelegtes Rezept. */
export function umstellungsRezeptId(kaffeeId: string, setupId: string): string {
  return `${kaffeeId}-rezept-${setupId}`;
}

export function stelleAufV2(eingang: RohSammlungen): { sammlungen: RohSammlungen; bericht: UmstellungsBericht } {
  const sammlungen: RohSammlungen = { ...eingang };
  const setups = kopie(eingang['setup']);
  const muehlen = kopie(eingang['muehle']);
  const bruehgeraete = kopie(eingang['bruehgeraet']);
  const kaffees = kopie(eingang['kaffee']);
  const profile = kopie(eingang['profil']);
  const shots = kopie(eingang['shot']);
  const tastings = (eingang['tasting'] ?? []) as Roh[];
  const getraenke = (eingang['getraenk'] ?? []) as Roh[];

  const varianten: { kaffee: string; name: string; zubereitung: string }[] = [];
  const ohneNamen: { kaffee: string; bisher: string; zubereitung: string }[] = [];
  const neueRezepte: { kaffee: string; zubereitung: string }[] = [];
  const okayBelassen: { shotId: string; grund: string }[] = [];
  const blends: string[] = [];

  // --- Geraete: Kurznamen, Sculptor-Skala -----------------------------------
  let skalaKorrigiert = false;
  for (const m of muehlen) {
    const id = str(m, 'id') ?? '';
    if (m['kurzname'] === undefined && STAMM_KURZNAMEN[id]) m['kurzname'] = STAMM_KURZNAMEN[id];
    const skala = m['skala'] as Roh | undefined;
    if (id === 'muehle-sculptor' && skala && skala['typ'] === 'numerisch' && skala['min'] === 3.6 && skala['max'] === 4) {
      m['skala'] = { ...skala, min: 0, max: 10 };
      skalaKorrigiert = true;
    }
  }
  for (const b of bruehgeraete) {
    const id = str(b, 'id') ?? '';
    if (b['kurzname'] === undefined && STAMM_KURZNAMEN[id]) b['kurzname'] = STAMM_KURZNAMEN[id];
  }

  // --- Geraetepark 18.12.2026 ------------------------------------------------
  // Erst festhalten, welche Muehle wirklich im Spiel war — danach aendern sich
  // die Standardmuehlen der Zubereitungen, und ohne diesen Schritt laese sich
  // jeder alte Moka-Shot als C5-Pro-Shot.
  const geraeteparkAlt =
    !muehlen.some((m) => m['id'] === C5_PRO.id) && muehlen.some((m) => m['id'] === K6_ID || m['id'] === 'muehle-sculptor');
  const kaffeeNameVon = (id: string) => str(kaffees.find((k) => k['id'] === id) ?? {}, 'name') ?? id;
  /** Die Muehle, mit der ein Rezept vor dem Umbau gemahlen hat — nur bei altem Geraetepark gefuellt. */
  const muehleVorher = new Map<string, string>();
  /** Alte Namen umbenannter Stamm-Zubereitungen — ein Profilname „V60“ wiederholte „Pour Over · Sculptor · V60“. */
  const nameVorher = new Map<string, string>();
  const zusammengelegt: { kaffee: string; name: string }[] = [];
  const muehleBehalten: { kaffee: string; rezept: string; muehle: string }[] = [];
  let shotsMitMuehle = 0;
  if (geraeteparkAlt) {
    const setupMuehle = (setupId: string): string | undefined =>
      str(setups.find((x) => x['id'] === setupId) ?? {}, 'muehleId') ?? ZUSAMMENGELEGT[setupId]?.muehleId;
    for (const p of profile) {
      const m = str(p, 'muehleId') ?? setupMuehle(str(p, 'setupId') ?? '');
      if (m) muehleVorher.set(str(p, 'id') ?? '', m);
    }
    for (const sh of shots) {
      if (sh['muehleId'] !== undefined) continue;
      const m = muehleVorher.get(str(sh, 'profilId') ?? '') ?? setupMuehle(str(sh, 'setupId') ?? '');
      if (m) {
        sh['muehleId'] = m;
        shotsMitMuehle++;
      }
    }
    muehlen.push({ ...C5_PRO, skala: { ...C5_PRO.skala } });
    for (const m of muehlen) if (m['id'] === K6_ID && m['ausgemustert'] === undefined) m['ausgemustert'] = true;
    for (const x of setups) {
      const neu = STAMM_NEU[str(x, 'id') ?? ''];
      if (neu) {
        nameVorher.set(str(x, 'id') ?? '', str(x, 'name') ?? '');
        x['name'] = neu.name;
        x['muehleId'] = neu.muehleId;
      }
    }
    // Pour Over: zwei Setups werden eins. Nur, wenn das Ziel existiert.
    for (const [aus, { nach }] of Object.entries(ZUSAMMENGELEGT)) {
      if (!setups.some((x) => x['id'] === nach)) continue;
      for (let i = setups.length - 1; i >= 0; i--) if (setups[i]!['id'] === aus) setups.splice(i, 1);
      for (const p of profile) {
        if (p['setupId'] !== aus) continue;
        p['setupId'] = nach;
        zusammengelegt.push({ kaffee: kaffeeNameVon(str(p, 'kaffeeId') ?? ''), name: str(p, 'name') ?? '(ohne Name)' });
      }
      for (const sh of shots) if (sh['setupId'] === aus) sh['setupId'] = nach;
      for (const k of kaffees) {
        if (!Array.isArray(k['zubereitungIds'])) continue;
        k['zubereitungIds'] = [...new Set((k['zubereitungIds'] as string[]).map((z) => (z === aus ? nach : z)))];
      }
    }
  }

  // --- Zubereitungen: Reihenfolge, Doppelte melden ---------------------------
  const rang = (s: Roh) => {
    const i = STAMM_REIHENFOLGE.indexOf(str(s, 'id') ?? '');
    return i === -1 ? STAMM_REIHENFOLGE.length : i;
  };
  const geordnet = [...setups].sort(
    (a, b) =>
      (num(a, 'reihenfolge') ?? Infinity) - (num(b, 'reihenfolge') ?? Infinity) ||
      rang(a) - rang(b) ||
      (str(a, 'name') ?? '').localeCompare(str(b, 'name') ?? '', 'de'),
  );
  geordnet.forEach((s, i) => {
    if (num(s, 'reihenfolge') === undefined) s['reihenfolge'] = i;
  });
  const setupVon = new Map(setups.map((s) => [str(s, 'id') ?? '', s]));
  const typVon = (setupId: string): BruehTyp | undefined => {
    const s = setupVon.get(setupId);
    const b = s ? bruehgeraete.find((g) => g['id'] === s['bruehgeraetId']) : undefined;
    return b ? (b['typ'] as BruehTyp) : undefined;
  };
  const kombis = new Map<string, string[]>();
  for (const s of geordnet) {
    const schluessel = `${str(s, 'muehleId')}|${str(s, 'bruehgeraetId')}`;
    kombis.set(schluessel, [...(kombis.get(schluessel) ?? []), str(s, 'name') ?? '?']);
  }
  const doppelteZubereitungen = [...kombis.values()].filter((namen) => namen.length > 1);

  // --- Rezepte: Namen ---------------------------------------------------------
  const getraenkTyp = (name: string): string | undefined => {
    const n = name.trim().toLocaleLowerCase('de');
    const ausBestand = getraenke.find((g) => (str(g, 'name') ?? '').trim().toLocaleLowerCase('de') === n);
    return ausBestand ? str(ausBestand, 'zubereitung') : GETRAENK_ZU_ZUBEREITUNG[n];
  };
  const kaffeeName = (id: string) => str(kaffees.find((k) => k['id'] === id) ?? {}, 'name') ?? id;

  // --- Rezepte: am falschen Setup? -------------------------------------------
  // Nennt der Name eine Zubereitungsart (oder ein Getraenk), die nicht zum
  // Bruehgeraet des Setups passt, haengt das Profil um. Ziel: dieselbe Art
  // mit derselben Muehle; gibt es die nicht, die erste dieser Art und die
  // bisherige Muehle als Abweichung — der Mahlgrad gehoert zu ihr.
  const umgehaengt: { kaffee: string; name: string; von: string; nach: string; muehleAbweichend: boolean; shots: number }[] = [];
  const umgehaengtIds: string[] = [];
  const typAusName = (name: string): BruehTyp | undefined => {
    const n = name.trim().toLocaleLowerCase('de');
    const ausLabel = (Object.entries(BRUEHTYP_LABEL) as [BruehTyp, string][]).find(([, label]) => label.toLocaleLowerCase('de') === n)?.[0];
    return ausLabel ?? (getraenkTyp(name) as BruehTyp | undefined);
  };
  for (const p of profile) {
    const name = str(p, 'name');
    const setupId = str(p, 'setupId') ?? '';
    const istTyp = typVon(setupId);
    const sollTyp = name ? typAusName(name) : undefined;
    if (!name || !istTyp || !sollTyp || sollTyp === istTyp) continue;
    const muehleId = muehleVorher.get(str(p, 'id') ?? '') ?? str(p, 'muehleId') ?? str(setupVon.get(setupId) ?? {}, 'muehleId');
    const derArt = geordnet.filter((s) => typVon(str(s, 'id') ?? '') === sollTyp);
    const ziel = derArt.find((s) => s['muehleId'] === muehleId) ?? derArt[0];
    if (!ziel) continue;
    const zielId = str(ziel, 'id') ?? '';
    const muehleAbweichend = muehleId !== undefined && ziel['muehleId'] !== muehleId;
    p['setupId'] = zielId;
    if (muehleAbweichend) p['muehleId'] = muehleId;
    let anzahl = 0;
    for (const s of shots) {
      if (s['profilId'] === p['id'] && s['setupId'] !== zielId) {
        s['setupId'] = zielId;
        anzahl++;
      }
    }
    umgehaengtIds.push(str(p, 'id') ?? '');
    umgehaengt.push({
      kaffee: kaffeeName(str(p, 'kaffeeId') ?? ''),
      name,
      von: str(setupVon.get(setupId) ?? {}, 'name') ?? setupId,
      nach: str(ziel, 'name') ?? zielId,
      muehleAbweichend,
      shots: anzahl,
    });
  }

  // --- Geraetepark: jedes Rezept behaelt seine Muehle -------------------------
  // Erst jetzt, nach Zusammenlegen und Umhaengen: weicht die Muehle von
  // vorher von der (neuen) Standardmuehle der Zubereitung ab, steht sie am
  // Rezept selbst — Rezepte mit K6 oder Sculptor bleiben dabei (Julian).
  for (const p of profile) {
    const vorher = muehleVorher.get(str(p, 'id') ?? '');
    if (!vorher) continue;
    const standard = str(setupVon.get(str(p, 'setupId') ?? '') ?? {}, 'muehleId');
    if (vorher === standard) {
      delete p['muehleId'];
    } else {
      p['muehleId'] = vorher;
      muehleBehalten.push({
        kaffee: kaffeeName(str(p, 'kaffeeId') ?? ''),
        rezept: str(p, 'name') ?? str(setupVon.get(str(p, 'setupId') ?? '') ?? {}, 'name') ?? '?',
        muehle: str(muehlen.find((m) => m['id'] === vorher) ?? {}, 'kurzname') ?? vorher,
      });
    }
  }
  umgehaengt.forEach((u, i) => {
    const p = profile.find((x) => x['id'] === umgehaengtIds[i]);
    if (p) u.muehleAbweichend = p['muehleId'] !== undefined;
  });
  const gruppen = new Map<string, Roh[]>();
  for (const p of profile) {
    const schluessel = `${str(p, 'kaffeeId')}|${str(p, 'setupId')}`;
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), p]);
  }
  for (const gruppe of gruppen.values()) {
    const setupId = str(gruppe[0]!, 'setupId') ?? '';
    const setup = setupVon.get(setupId);
    const zubereitungName = setup ? (str(setup, 'name') ?? '') : '';
    const typ = typVon(setupId);
    // Standard zuerst: bei zwei Kandidaten wird das Standardprofil Hauptrezept.
    const reihe = [...gruppe].sort((a, b) => Number(b['standard'] === true) - Number(a['standard'] === true));
    const ohneEigenenNamen = (p: Roh) => p['name'] === undefined;
    let hauptrezept = reihe.find(ohneEigenenNamen);
    if (!hauptrezept) {
      // Auch gegen die Namen von vor dem Umbenennen und Zusammenlegen.
      const namen = [
        zubereitungName,
        nameVorher.get(setupId),
        ...Object.entries(ZUSAMMENGELEGT)
          .filter(([, z]) => z.nach === setupId)
          .map(([aus]) => str(STAMM_V1.setup.find((x) => x['id'] === aus) ?? {}, 'name')),
      ].filter((n): n is string => !!n);
      hauptrezept = reihe.find((p) => namen.some((n) => istZubereitungsName(str(p, 'name') ?? '', n, typ)));
    }
    if (!hauptrezept && typ) {
      hauptrezept = reihe.find((p) => getraenkTyp(str(p, 'name') ?? '') === typ);
    }
    for (const p of reihe) {
      const name = str(p, 'name');
      if (p === hauptrezept && name !== undefined) {
        ohneNamen.push({ kaffee: kaffeeName(str(p, 'kaffeeId') ?? ''), bisher: name, zubereitung: zubereitungName });
        delete p['name'];
      } else if (name !== undefined) {
        varianten.push({ kaffee: kaffeeName(str(p, 'kaffeeId') ?? ''), name, zubereitung: zubereitungName });
      }
      delete p['icon'];
    }
  }

  // --- Kaffees: Zubereitungen, Blends, fehlende Rezepte ----------------------
  const letzterShot = new Map<string, number>();
  for (const s of shots) {
    const pid = str(s, 'profilId') ?? '';
    letzterShot.set(pid, Math.max(letzterShot.get(pid) ?? 0, num(s, 'ts') ?? 0));
  }
  const kandidaten: StartKandidat[] = profile.map((p) => ({
    rezeptId: str(p, 'id') ?? '',
    setupId: str(p, 'setupId') ?? '',
    ziel: p['ziel'] as ZielKern,
    roestgrad: num(kaffees.find((k) => k['id'] === p['kaffeeId']) ?? {}, 'roestgrad'),
    zuletztGenutzt: letzterShot.get(str(p, 'id') ?? ''),
  }));

  for (const k of kaffees) {
    const kaffeeId = str(k, 'id') ?? '';
    const eigene = profile.filter((p) => p['kaffeeId'] === kaffeeId);

    if (!Array.isArray(k['zubereitungIds'])) {
      const ids = [...new Set(eigene.map((p) => str(p, 'setupId') ?? ''))].sort(
        (a, b) => (num(setupVon.get(a) ?? {}, 'reihenfolge') ?? 0) - (num(setupVon.get(b) ?? {}, 'reihenfolge') ?? 0),
      );
      const typen = new Set(ids.map(typVon));
      const geeignet = Array.isArray(k['geeignetFuer']) ? (k['geeignetFuer'] as string[]) : [];
      for (const eintrag of geeignet) {
        const typ = (GETRAENK_ZU_ZUBEREITUNG[eintrag.trim().toLocaleLowerCase('de')] ?? eintrag) as BruehTyp;
        if (typen.has(typ)) continue;
        const erste = geordnet.find((s) => typVon(str(s, 'id') ?? '') === typ);
        if (!erste) continue;
        const setupId = str(erste, 'id') ?? '';
        ids.push(setupId);
        typen.add(typ);
        const rezeptId = umstellungsRezeptId(kaffeeId, setupId);
        if (!profile.some((p) => p['id'] === rezeptId)) {
          const muehleDes = (p: Roh) => p['muehleId'] ?? setupVon.get(str(p, 'setupId') ?? '')?.['muehleId'];
          profile.push(neuesRezept(k, erste, rezeptId, eigene.length === 0, kandidaten, muehlen, bruehgeraete, shots, profile, muehleDes));
          neueRezepte.push({ kaffee: str(k, 'name') ?? kaffeeId, zubereitung: str(erste, 'name') ?? setupId });
        }
      }
      k['zubereitungIds'] = ids;
    }

    if (k['art'] === 'blend' && (!Array.isArray(k['komponenten']) || (k['komponenten'] as unknown[]).length === 0)) {
      const herkunft = Array.isArray(k['herkunft']) ? (k['herkunft'] as string[]).join(', ') : '';
      if (herkunft !== '' || k['varietaet'] !== undefined || k['aufbereitung'] !== undefined) {
        k['komponenten'] = [
          {
            herkunft,
            ...(k['varietaet'] !== undefined ? { varietaet: k['varietaet'] } : {}),
            ...(k['aufbereitung'] !== undefined ? { aufbereitung: k['aufbereitung'] } : {}),
          },
        ];
        blends.push(str(k, 'name') ?? kaffeeId);
      }
    }
  }

  // Reihenfolge der Rezepte je Kaffee: Zubereitung, dann Hauptrezept vor Variante.
  for (const k of kaffees) {
    const eigene = profile.filter((p) => p['kaffeeId'] === k['id']);
    if (eigene.every((p) => num(p, 'reihenfolge') !== undefined)) continue;
    eigene
      .sort(
        (a, b) =>
          (num(setupVon.get(str(a, 'setupId') ?? '') ?? {}, 'reihenfolge') ?? 0) -
            (num(setupVon.get(str(b, 'setupId') ?? '') ?? {}, 'reihenfolge') ?? 0) ||
          Number(a['name'] !== undefined) - Number(b['name'] !== undefined) ||
          (str(a, 'name') ?? '').localeCompare(str(b, 'name') ?? '', 'de'),
      )
      .forEach((p, i) => {
        p['reihenfolge'] = i;
      });
  }

  // --- Shots: Platzhalter-Urteil der Bestellung -> offen ----------------------
  const mitVerkostung = new Set(tastings.map((t) => str(t, 'shotId')));
  let offenGesetzt = 0;
  for (const s of shots) {
    if (s['durchgangId'] === undefined || s['urteil'] !== 'okay') continue;
    const gruende: string[] = [];
    if (Array.isArray(s['befunde']) && (s['befunde'] as unknown[]).length > 0) gruende.push('Befunde');
    if (s['vorschlag'] !== undefined) gruende.push('Vorschlag');
    if (typeof s['freitext'] === 'string' && (s['freitext'] as string).trim() !== '') gruende.push('Notiz');
    if (s['tastingId'] !== undefined || mitVerkostung.has(str(s, 'id'))) gruende.push('Verkostung');
    if (gruende.length > 0) {
      okayBelassen.push({ shotId: str(s, 'id') ?? '?', grund: `hat ${gruende.join(', ')} — vermutlich bewusst bewertet` });
      continue;
    }
    s['urteil'] = 'offen';
    offenGesetzt += 1;
  }

  // --- Stand vermerken --------------------------------------------------------
  if (Array.isArray(eingang['einstellungen'])) {
    sammlungen['einstellungen'] = kopie(eingang['einstellungen']).map((e) => ({ ...e, datenstand: DATENSTAND_AKTUELL }));
  }

  sammlungen['setup'] = setups;
  sammlungen['muehle'] = muehlen;
  sammlungen['bruehgeraet'] = bruehgeraete;
  sammlungen['kaffee'] = kaffees;
  sammlungen['profil'] = profile;
  sammlungen['shot'] = shots;

  return {
    sammlungen,
    bericht: { varianten, ohneNamen, neueRezepte, offenGesetzt, okayBelassen, blends, skalaKorrigiert, doppelteZubereitungen, umgehaengt,
      geraetepark: { umgestellt: geraeteparkAlt, zusammengelegt, muehleBehalten, shotsMitMuehle } },
  };
}

function neuesRezept(
  kaffee: Roh,
  setup: Roh,
  id: string,
  standard: boolean,
  kandidaten: readonly StartKandidat[],
  muehlen: readonly Roh[],
  bruehgeraete: readonly Roh[],
  shots: readonly Roh[],
  profile: readonly Roh[],
  muehleDes: (profil: Roh) => unknown,
): Roh {
  const setupId = str(setup, 'id') ?? '';
  const aehnlich = aehnlichstesRezept(setupId, num(kaffee, 'roestgrad'), kandidaten);
  const muehle = muehlen.find((m) => m['id'] === setup['muehleId']);
  const bruehgeraet = bruehgeraete.find((b) => b['id'] === setup['bruehgeraetId']);
  const mitDerMuehle = new Set(
    profile.filter((p) => muehleDes(p) === setup['muehleId']).map((p) => p['id']),
  );
  const letzterMahlgrad = [...shots]
    .filter((s) => mitDerMuehle.has(s['profilId']))
    .sort((a, b) => (num(b, 'ts') ?? 0) - (num(a, 'ts') ?? 0))
    .map((s) => (s['ist'] as Roh | undefined)?.['mg'])
    .find((mg): mg is number => typeof mg === 'number' && mg !== 0);
  const ziel =
    aehnlich?.ziel ??
    startwerteAusZubereitung({
      typ: bruehgeraet?.['typ'] as BruehTyp | undefined,
      startwerte: setup['startwerte'] as Partial<ZielKern> | undefined,
      skala: muehle?.['skala'] as never,
      ktEinstellbar: bruehgeraet?.['ktEinstellbar'] === true,
      ktReferenz: ((bruehgeraet?.['tempReferenz'] as Roh[] | undefined) ?? []).map((t) => t['kt'] as number),
      letzterMahlgrad,
    });
  const typ = bruehgeraet?.['typ'];
  return {
    id,
    kaffeeId: kaffee['id'],
    setupId,
    standard,
    ziel: { ...ziel },
    spielraum: SPIELRAUM_VORGABE,
    modus: 'dialin',
    ...(typ === 'coldbrew' ? { ansatz: { verhaeltnis: '1:15', ziehzeit: 16, ort: 'Kühlschrank', filtern: true } } : {}),
  };
}
