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
}

/** Stammreihenfolge der Start-Zubereitungen (daten/stammdaten.ts::SETUPS). */
const STAMM_REIHENFOLGE = [
  'setup-espresso',
  'setup-pourover-sculptor',
  'setup-pourover-k6',
  'setup-moka-1',
  'setup-moka-3',
  'setup-coldbrew',
];

const STAMM_KURZNAMEN: Readonly<Record<string, string>> = {
  'muehle-sculptor': 'Sculptor',
  'muehle-k6': 'K6',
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
    const muehleId = str(p, 'muehleId') ?? str(setupVon.get(setupId) ?? {}, 'muehleId');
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
    umgehaengt.push({
      kaffee: kaffeeName(str(p, 'kaffeeId') ?? ''),
      name,
      von: str(setupVon.get(setupId) ?? {}, 'name') ?? setupId,
      nach: str(ziel, 'name') ?? zielId,
      muehleAbweichend,
      shots: anzahl,
    });
  }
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
      hauptrezept = reihe.find((p) => istZubereitungsName(str(p, 'name') ?? '', zubereitungName, typ));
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
    bericht: { varianten, ohneNamen, neueRezepte, offenGesetzt, okayBelassen, blends, skalaKorrigiert, doppelteZubereitungen, umgehaengt },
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
