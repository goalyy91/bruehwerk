/**
 * Beispielbestand für Vorschau und Abnahme (E1, Julian 18.12.2026: „auf der
 * Vercel-Vorschau ist Brühwerk leer … bitte einen realistischen
 * Beispielbestand per Import einspielen“).
 *
 * Erfunden, aber im Muster echter Nutzung: vier Kaffees (einer entkoffeiniert,
 * einer ausgetrunken), Espresso- und Pour-Over-Profile mit Gussplan, gut
 * fünf Wochen Shots mit Dial-in, Urteilen, Befunden und Verkostungen,
 * Bestellungen mit Durchgängen und ein angefangenes Aroma-Training.
 *
 * Stammdaten (Geräte, Getränke, Personen, Aromasets) fehlen absichtlich: die
 * legt die App beim ersten Start selbst an, und eine Sammlung, die nicht in
 * der Datei steht, bleibt beim Import unangetastet (daten/export.ts).
 *
 * Erzeugen: `BEISPIEL_SCHREIBEN=1 npx vitest run tests/beispielbestand.test.ts`
 * schreibt docs/umbau/beispielbestand.json.
 */
import type { ExportSammlungen } from '../src/daten/export';
import { AROMASET_SCA, AROMASET_LENEZ, flaeschchenId } from '../src/daten/aromen';

type S = Partial<ExportSammlungen>;
/**
 * E2 + E3: der Beispielbestand bleibt bewusst im Format von Stand 1 — so
 * geht er beim Import durch dieselbe Umstellung (daten/migration/v2.ts) wie
 * Julians echte Daten beim Update, und die Vorschau zeigt deren Ergebnis.
 */
type KaffeeV1 = Omit<ExportSammlungen['kaffee'][number], 'zubereitungIds' | 'komponenten'>;
type Shot = ExportSammlungen['shot'][number];

const TAG = 86_400_000;

/** Kleiner deterministischer Zufall, damit die Datei bei jedem Lauf gleich ist. */
function zufall(saat: number) {
  let x = saat;
  return () => {
    x = (x * 1_103_515_245 + 12_345) % 2 ** 31;
    return x / 2 ** 31;
  };
}

function scaPfad(aromaId: string): string[] {
  for (const k of AROMASET_SCA.kategorien)
    for (const g of k.gruppen) for (const a of g.aromen) if (a.id === aromaId) return [k.label, g.label, a.label];
  throw new Error(`SCA-Aroma ${aromaId} unbekannt`);
}

function lenezFamilie(nummer: number): string {
  for (const k of AROMASET_LENEZ.kategorien)
    for (const g of k.gruppen) if (g.aromen.some((a) => a.nummer === nummer)) return k.id;
  throw new Error(`Fläschchen ${nummer} unbekannt`);
}

export function baueBeispielbestand(jetzt: number) {
  const r = zufall(42);
  const heute = new Date(jetzt);
  heute.setHours(0, 0, 0, 0);
  const tag = (vorTagen: number, stunde: number, minute = 0) => heute.getTime() - vorTagen * TAG + (stunde * 60 + minute) * 60_000;

  // ---- Kaffees und Chargen ----
  const kaffee: KaffeeV1[] = [
    {
      id: 'bsp-kaffee-kenia', name: 'Kenia Kiambu AA', roester: 'Rösterei Hafenblick', aktiv: true, art: 'single',
      herkunft: ['Kenia'], varietaet: 'SL28, SL34', anbauhoehe: 1750, aufbereitung: 'washed', roestgrad: 2,
      entkoffeiniert: false, geeignetFuer: ['espresso', 'pourover'], chargeIds: ['bsp-charge-kenia-1', 'bsp-charge-kenia-2'],
      aktuelleChargeId: 'bsp-charge-kenia-2', bewertung: 4.5,
      erkenntnisse: [{ ts: tag(9, 8), text: 'Ab 3,60 kippt er ins Bittere — lieber länger laufen lassen als feiner mahlen.', herkunft: 'gemessen' }],
    },
    {
      id: 'bsp-kaffee-haus', name: 'Hausmischung Nord', roester: 'Röstwerk Nord', aktiv: true, art: 'blend',
      herkunft: ['Brasilien', 'Indien'], botanik: { arabicaProzent: 80, robustaProzent: 20 }, roestgrad: 4,
      entkoffeiniert: false, geeignetFuer: ['espresso', 'moka'], chargeIds: ['bsp-charge-haus-1'],
      aktuelleChargeId: 'bsp-charge-haus-1', bewertung: 3.5, erkenntnisse: [],
    },
    {
      id: 'bsp-kaffee-decaf', name: 'Kolumbien Decaf', roester: 'Rösterei Hafenblick', aktiv: true, art: 'single',
      herkunft: ['Kolumbien'], aufbereitung: 'washed', roestgrad: 3, entkoffeiniert: true, entkoffeinierung: 'ea',
      geeignetFuer: ['espresso'], chargeIds: ['bsp-charge-decaf-1'], aktuelleChargeId: 'bsp-charge-decaf-1', erkenntnisse: [],
    },
    {
      id: 'bsp-kaffee-guji', name: 'Äthiopien Guji Natural', roester: 'Röstwerk Nord', aktiv: false, art: 'single',
      herkunft: ['Äthiopien'], aufbereitung: 'natural', roestgrad: 1, entkoffeiniert: false, geeignetFuer: ['pourover'],
      chargeIds: ['bsp-charge-guji-1'], bewertung: 4, erkenntnisse: [],
    },
  ];

  const charge: ExportSammlungen['charge'] = [
    { id: 'bsp-charge-kenia-1', kaffeeId: 'bsp-kaffee-kenia', roestdatum: tag(52, 0), leer: true, einwaage: 250, eingefroren: false },
    { id: 'bsp-charge-kenia-2', kaffeeId: 'bsp-kaffee-kenia', roestdatum: tag(21, 0), leer: false, einwaage: 500, eingefroren: false },
    { id: 'bsp-charge-haus-1', kaffeeId: 'bsp-kaffee-haus', roestdatum: tag(30, 0), leer: false, einwaage: 1000, eingefroren: false },
    { id: 'bsp-charge-decaf-1', kaffeeId: 'bsp-kaffee-decaf', roestdatum: tag(25, 0), leer: false, einwaage: 250, eingefroren: false },
    { id: 'bsp-charge-guji-1', kaffeeId: 'bsp-kaffee-guji', roestdatum: tag(70, 0), leer: true, einwaage: 250, eingefroren: false },
  ];

  // ---- Profile und Gussplan ----
  const spielraum = { zeit: 2, output: 0.4, durchlaufzeit: 5 };
  const profil: ExportSammlungen['profil'] = [
    {
      id: 'bsp-profil-kenia-espresso', kaffeeId: 'bsp-kaffee-kenia', setupId: 'setup-espresso', name: 'Espresso', standard: true,
      ziel: { input: 18, mg: 3.7, rpm: 1100, kt: 121, output: 40, pre: 4, zeit: 30 }, spielraum, modus: 'eingefahren', icon: 'espresso',
    },
    {
      id: 'bsp-profil-kenia-v60', kaffeeId: 'bsp-kaffee-kenia', setupId: 'setup-pourover-sculptor', name: 'V60', standard: false,
      ziel: { input: 15, mg: 7.2, rpm: 800, temperatur: 94, output: 250, zeit: 180 }, spielraum, gussplanId: 'bsp-gussplan-v60',
      modus: 'dialin', icon: 'pourover',
    },
    {
      id: 'bsp-profil-haus-espresso', kaffeeId: 'bsp-kaffee-haus', setupId: 'setup-espresso', name: 'Espresso', standard: true,
      ziel: { input: 18.5, mg: 3.9, rpm: 1000, kt: 118, output: 37, pre: 3, zeit: 28 }, spielraum, modus: 'eingefahren', icon: 'espresso',
    },
    {
      id: 'bsp-profil-haus-moka', kaffeeId: 'bsp-kaffee-haus', setupId: 'setup-moka-3', name: 'Moka groß', standard: false,
      ziel: { input: 15, mg: 62, output: 120, zeit: 300 }, spielraum, modus: 'eingefahren', icon: 'moka',
    },
    {
      id: 'bsp-profil-decaf-espresso', kaffeeId: 'bsp-kaffee-decaf', setupId: 'setup-espresso', name: 'Espresso', standard: true,
      ziel: { input: 18, mg: 3.55, rpm: 1100, kt: 121, output: 38, pre: 4, zeit: 29 }, spielraum, modus: 'dialin', icon: 'espresso',
    },
    {
      id: 'bsp-profil-guji-v60', kaffeeId: 'bsp-kaffee-guji', setupId: 'setup-pourover-k6', name: 'V60', standard: true,
      ziel: { input: 15, mg: 68, temperatur: 93, output: 250, zeit: 190 }, spielraum, modus: 'eingefahren', icon: 'pourover',
    },
  ];

  const gussplan: ExportSammlungen['gussplan'] = [
    {
      id: 'bsp-gussplan-v60', name: 'V60 · fünf Güsse', gesamtwasser: 250, lesart: 'kumulativ',
      bausteine: [
        { typ: 'vorbereiten', filterSpuelen: true, gefaessVorwaermen: true },
        { typ: 'bloom', menge: 45, dauer: 40 },
        { typ: 'agitation', art: 'schwenken' },
        { typ: 'guss', zielmenge: 100, dauer: 15, muster: 'spirale' },
        { typ: 'guss', zielmenge: 150, dauer: 15, muster: 'spirale' },
        { typ: 'guss', zielmenge: 200, dauer: 15, muster: 'zentrum' },
        { typ: 'guss', zielmenge: 250, dauer: 15, muster: 'zentrum' },
        { typ: 'agitation', art: 'rao-spin' },
        { typ: 'warten', modus: 'bis-durchgelaufen' },
      ],
    },
  ];

  // ---- Shots ----
  const shot: Shot[] = [];
  const tasting: ExportSammlungen['tasting'] = [];
  let nr = 0;
  function neuerShot(
    vorTagen: number, stunde: number, profilId: string, chargeId: string,
    ist: Partial<Shot['ist']>, urteil: Shot['urteil'], extra: Partial<Shot> = {},
  ): Shot {
    const p = profil.find((x) => x.id === profilId)!;
    const s: Shot = {
      id: `bsp-shot-${++nr}`, ts: tag(vorTagen, stunde, Math.floor(r() * 50)), kaffeeId: p.kaffeeId, chargeId, profilId,
      setupId: p.setupId, ist: { ...p.ziel, ...ist }, istHerkunft: {}, portionen: 1, urteil, befunde: [], ...extra,
    };
    shot.push(s);
    return s;
  }

  // Kenia, alte Charge: Dial-in vor gut fünf Wochen.
  const dialin: [number, number, number, Shot['urteil'], string?][] = [
    // mg, output, zeit, urteil, befund
    [3.9, 41.5, 22, 'daneben', 'sauer'],
    [3.8, 40.6, 25, 'daneben', 'sauer'],
    [3.75, 40.2, 27, 'okay', 'duenn'],
    [3.7, 40.1, 29, 'sehr gut'],
    [3.7, 39.8, 31, 'sehr gut'],
  ];
  dialin.forEach(([mg, output, zeit, urteil, befund], i) => {
    neuerShot(38 - i, 8, 'bsp-profil-kenia-espresso', 'bsp-charge-kenia-1', { mg, output, zeit }, urteil, {
      befunde: befund ? [{ symptomId: befund, staerke: i === 0 ? 'deutlich' : 'leicht' }] : [],
    });
  });

  // Alltag: morgens Kenia, nachmittags Decaf, am Wochenende Hausmischung.
  for (let t = 32; t >= 1; t--) {
    const neueCharge = t <= 20;
    const chargeId = neueCharge ? 'bsp-charge-kenia-2' : 'bsp-charge-kenia-1';
    // Neue Charge läuft anfangs schneller (domain/drift.ts) — zwei Tage feiner nachstellen.
    const mg = neueCharge && t > 18 ? 3.7 : neueCharge ? 3.65 : 3.7;
    const zeit = neueCharge && t > 18 ? 26 : 29 + Math.round(r() * 3);
    const output = Math.round((39.6 + r() * 0.9) * 10) / 10;
    const urteil: Shot['urteil'] = neueCharge && t > 18 ? 'okay' : r() > 0.25 ? 'sehr gut' : 'okay';
    neuerShot(t, 7, 'bsp-profil-kenia-espresso', chargeId, { mg, output, zeit }, urteil, {
      befunde: urteil === 'okay' && r() > 0.5 ? [{ symptomId: 'adstringent', staerke: 'leicht' }] : [],
      portionen: r() > 0.7 ? 2 : 1,
    });
    if (t % 3 === 0) {
      neuerShot(t, 15, 'bsp-profil-decaf-espresso', 'bsp-charge-decaf-1',
        { mg: t > 15 ? 3.6 : 3.55, output: Math.round((37.6 + r()) * 10) / 10, zeit: t > 15 ? 25 : 29 },
        t > 15 ? 'okay' : 'sehr gut',
        { befunde: t > 15 ? [{ symptomId: 'schnell', staerke: 'leicht' }] : [] });
    }
    if (t % 7 === 2 || t % 7 === 3) {
      neuerShot(t, 10, 'bsp-profil-haus-espresso', 'bsp-charge-haus-1',
        { output: Math.round((36.8 + r() * 0.8) * 10) / 10, zeit: 27 + Math.round(r() * 3) }, 'sehr gut', { portionen: 2 });
    }
    if (t % 10 === 4) {
      neuerShot(t, 11, 'bsp-profil-kenia-v60', chargeId,
        { mg: t > 20 ? 7.4 : 7.2, output: 248, zeit: t > 20 ? 165 : 182 }, t > 20 ? 'okay' : 'sehr gut',
        { befunde: t > 20 ? [{ symptomId: 'duenn', staerke: 'leicht' }] : [] });
    }
  }
  // Ein offener Vorschlag am letzten schwachen Decaf und ein Referenz-Shot.
  const referenz = shot.filter((s) => s.profilId === 'bsp-profil-kenia-espresso' && s.urteil === 'sehr gut').at(-3)!;
  referenz.urteil = 'referenz';
  referenz.freitext = 'Saftig, Johannisbeere, lange süß — so soll er sein.';

  // Guji, ausgetrunken: ein paar Pour Over vor zwei Monaten.
  [64, 62, 60, 58].forEach((t, i) =>
    neuerShot(t, 9, 'bsp-profil-guji-v60', 'bsp-charge-guji-1', { mg: 68, output: 250, zeit: 185 + i * 3 }, i === 0 ? 'okay' : 'sehr gut'),
  );

  // Verkostungen an einigen Shots.
  const verkostet: [Shot, string[], Partial<ExportSammlungen['tasting'][number]['groessen']>][] = [
    [referenz, ['brombeere', 'grapefruit', 'honig'], { saeure: 3, suesse: 3, nachklang: 3 }],
    [shot.find((s) => s.profilId === 'bsp-profil-kenia-v60' && s.urteil === 'sehr gut')!, ['schwarzer-tee', 'zitrone', 'himbeere'], { saeure: 3, koerper: 1 }],
    [shot.find((s) => s.profilId === 'bsp-profil-haus-espresso')!, ['zartbitterschokolade', 'haselnuss'], { bitterkeit: 2, koerper: 3, saeure: 1 }],
    [shot.find((s) => s.profilId === 'bsp-profil-guji-v60' && s.urteil === 'sehr gut')!, ['blaubeere', 'erdbeere', 'jasmin'], { suesse: 3, aroma: 4 }],
  ];
  verkostet.forEach(([s, aromen, groessen], i) => {
    const id = `bsp-tasting-${i + 1}`;
    s.tastingId = id;
    tasting.push({
      id, shotId: s.id,
      groessen: { saeure: 2, koerper: 2, bitterkeit: 1, aroma: 3, suesse: 2, nachklang: 2, ...groessen },
      auffaelligkeiten: i === 2 ? [{ id: 'holzig', staerke: 'leicht' }] : [],
      aromen: aromen.map((a) => ({ set: AROMASET_SCA.id, pfad: scaPfad(a) })),
    });
  });

  // ---- Personen, Bestellungen, Durchgänge ----
  const person: ExportSammlungen['person'] = [
    { id: 'bsp-person-mara', vorname: 'Mara', aktiv: true, standard: false, favoriten: ['getraenk-cappuccino'], koffeinAnteil: 0.3, extraShotAnteil: 0 },
    { id: 'bsp-person-tom', vorname: 'Tom', aktiv: true, standard: false, favoriten: ['getraenk-long-black'], koffeinAnteil: 1, extraShotAnteil: 0.5 },
  ];
  const position: ExportSammlungen['position'] = [];
  const durchgang: ExportSammlungen['durchgang'] = [];
  const bestellung: ExportSammlungen['bestellung'] = [];
  let pNr = 0;
  let dNr = 0;
  // Je Bestellung: Liste aus [Person, Getränk, Kaffee, extra Shot].
  const bestellungen: [number, number, [string | undefined, string, string, boolean][]][] = [
    [27, 16, [['person-julian', 'getraenk-cappuccino', 'bsp-kaffee-kenia', false], ['bsp-person-mara', 'getraenk-cappuccino', 'bsp-kaffee-kenia', false], ['bsp-person-tom', 'getraenk-long-black', 'bsp-kaffee-kenia', true]]],
    [20, 11, [['person-julian', 'getraenk-cappuccino', 'bsp-kaffee-haus', false], ['bsp-person-mara', 'getraenk-latte-macchiato', 'bsp-kaffee-decaf', false]]],
    [13, 15, [['person-julian', 'getraenk-espresso', 'bsp-kaffee-kenia', false], ['bsp-person-tom', 'getraenk-doppio', 'bsp-kaffee-kenia', false], ['bsp-person-mara', 'getraenk-cappuccino', 'bsp-kaffee-decaf', false]]],
    [6, 10, [['person-julian', 'getraenk-cappuccino', 'bsp-kaffee-haus', false], ['bsp-person-mara', 'getraenk-cappuccino', 'bsp-kaffee-haus', false], ['bsp-person-tom', 'getraenk-cappuccino', 'bsp-kaffee-haus', false]]],
    [2, 16, [['person-julian', 'getraenk-cappuccino', 'bsp-kaffee-kenia', false], ['bsp-person-mara', 'getraenk-cappuccino', 'bsp-kaffee-decaf', false]]],
  ];
  const profilFuer = (kaffeeId: string) => profil.find((p) => p.kaffeeId === kaffeeId && p.setupId === 'setup-espresso')!;
  const chargeFuer = (kaffeeId: string) => kaffee.find((k) => k.id === kaffeeId)!.aktuelleChargeId!;
  for (const [t, stunde, eintraege] of bestellungen) {
    const ts = tag(t, stunde);
    const positionen = eintraege.map(([personId, getraenkId, kaffeeId, extra]) => {
      const p: ExportSammlungen['position'][number] = {
        id: `bsp-position-${++pNr}`, personId, getraenkId, kaffeeId,
        koffein: kaffeeId === 'bsp-kaffee-decaf' ? 'entkoffeiniert' : 'normal',
        modifikatoren: extra ? ['extra-shot'] : [], ts,
      };
      position.push(p);
      return p;
    });
    // Bündeln wie domain/plan.ts: zwei Halbe derselben Bohne ergeben einen Bezug.
    const gruppen = new Map<string, typeof positionen>();
    for (const p of positionen) {
      const ganz = p.modifikatoren.includes('extra-shot') || p.getraenkId === 'getraenk-doppio';
      const schluessel = ganz ? `${p.id}` : p.kaffeeId;
      gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), p]);
    }
    const ids: string[] = [];
    for (const gruppe of gruppen.values()) {
      for (let i = 0; i < gruppe.length; i += 2) {
        const teil = gruppe.slice(i, i + 2);
        const kaffeeId = teil[0]!.kaffeeId;
        const prof = profilFuer(kaffeeId);
        // Wie die App bis E3 schrieb: Platzhalter „okay“ (Audit F-10); jeder
        // dritte ist nachtraeglich in der Historie bewertet worden.
        const s = neuerShot(t, stunde, prof.id, chargeFuer(kaffeeId), {}, (dNr + 1) % 3 === 0 ? 'sehr gut' : 'okay', { portionen: 2 });
        const d = {
          id: `bsp-durchgang-${++dNr}`, geraetId: 'bruehgeraet-mozzafiato', kaffeeId, chargeId: s.chargeId, profilId: prof.id,
          shotId: s.id, positionIds: teil.map((p) => p.id), urteilGemeinsam: true, erledigt: true,
        };
        s.durchgangId = d.id;
        for (const p of teil) p.durchgangId = d.id;
        durchgang.push(d);
        ids.push(d.id);
      }
    }
    const verschnitt = [...gruppen.values()].filter((g) => g.length % 2 === 1 && !g[0]!.modifikatoren.includes('extra-shot') && g[0]!.getraenkId !== 'getraenk-doppio').length * 9;
    bestellung.push({
      id: `bsp-bestellung-${bestellung.length + 1}`, ts, positionIds: positionen.map((p) => p.id), durchgangIds: ids,
      dauerGeschaetzt: 240 + positionen.length * 90, verschnitt, status: 'abgeschlossen',
    });
  }

  // ---- Aroma-Training (Le Nez): 14 Aromen eingeführt, vier Durchgänge ----
  const eingefuehrt = [1, 4, 7, 12, 15, 19, 23, 26, 30, 33, 38, 41, 47, 52];
  const boxen: Record<number, [1 | 2 | 3 | 4 | 5, 'a' | 'b' | 'c']> = {
    1: [4, 'b'], 4: [3, 'b'], 7: [2, 'a'], 12: [5, 'c'], 15: [3, 'a'], 19: [1, 'a'], 23: [4, 'b'],
    26: [2, 'a'], 30: [3, 'b'], 33: [1, 'a'], 38: [2, 'a'], 41: [3, 'a'], 47: [2, 'a'], 52: [1, 'a'],
  };
  const intervall = { 1: 0, 2: 2, 3: 5, 4: 12, 5: 30 } as const;
  const uebung: ExportSammlungen['uebung'] = eingefuehrt.map((n) => {
    const [box, stufe] = boxen[n]!;
    const letzter = tag(box === 5 ? 9 : 2 + (n % 5), 20);
    const versuche = 3 + box * 2;
    return {
      id: `bsp-uebung-${n}`, setId: AROMASET_LENEZ.id, aromaId: flaeschchenId(n),
      benennen: { versuche, treffer: Math.max(1, versuche - 4 + box) > versuche ? versuche : Math.max(1, versuche - 4 + box) },
      unterscheiden: { versuche: 0, treffer: 0 },
      verwechslungen: n === 19 ? { [flaeschchenId(23)]: 2 } : n === 33 ? { [flaeschchenId(30)]: 1 } : {},
      letzterVersuch: letzter, box, faellig: letzter + intervall[box] * TAG, stufe,
      familienSerie: 0, abrufSerie: 0, familieFalschSerie: 0, fehlerSerie: box === 1 ? 1 : 0,
    };
  });

  const uebungsdurchgang: ExportSammlungen['uebungsdurchgang'] = [];
  const uebungsantwort: ExportSammlungen['uebungsantwort'] = [];
  const zusatzpool = [2, 9, 14, 21, 28, 35, 44, 50, 55, 58];
  [16, 11, 6, 2].forEach((t, i) => {
    const id = `bsp-uebungsdurchgang-${i + 1}`;
    const abgefragt = Array.from({ length: 8 }, (_, k) => eingefuehrt[(i * 3 + k) % eingefuehrt.length]!);
    const zusatz = Array.from({ length: 4 }, (_, k) => zusatzpool[(i * 2 + k) % zusatzpool.length]!);
    const beginn = tag(t, 20);
    abgefragt.forEach((n, k) => {
      const richtig = r() > 0.3 - i * 0.05;
      const teil = !richtig && r() > 0.5;
      const stufe = boxen[n]![1];
      uebungsantwort.push({
        id: `${id}-antwort-${k + 1}`, durchgangId: id, setId: AROMASET_LENEZ.id, aromaId: flaeschchenId(n),
        getipptId: richtig ? flaeschchenId(n) : teil ? undefined : flaeschchenId(abgefragt[(k + 1) % 8]!),
        getipptFamilieId: lenezFamilie(n),
        form: stufe === 'a' ? 'familie' : stufe === 'b' ? 'aromaInFamilie' : 'freierAbruf', stufe,
        ergebnis: richtig ? 'richtig' : teil ? 'teilweise' : 'falsch',
        zeitstempel: beginn + (k + 1) * 60_000, antwortdauerMs: 4_000 + Math.round(r() * 9_000), unerwarteteNummer: false,
      });
    });
    const alle = [...abgefragt.map(flaeschchenId), ...zusatz.map(flaeschchenId)];
    uebungsdurchgang.push({
      id, setId: AROMASET_LENEZ.id, art: 'normal', status: 'abgeschlossen', verdeckt: alle, abgefragt: abgefragt.map(flaeschchenId),
      zusatz: zusatz.map(flaeschchenId), beantwortet: abgefragt.map(flaeschchenId), nachgerochen: i, begonnenAm: beginn,
      abgeschlossenAm: beginn + 9 * 60_000,
    });
  });

  const sammlungen: S = {
    kaffee: kaffee as ExportSammlungen['kaffee'], charge, profil, gussplan, shot, tasting, person, position, durchgang, bestellung,
    uebung, uebungsdurchgang, uebungsantwort,
  };
  return { schemaVersion: 1, erzeugtAm: jetzt, sammlungen };
}
