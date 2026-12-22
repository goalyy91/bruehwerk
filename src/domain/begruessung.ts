/**
 * Begrüßung auf dem Startbildschirm und in der Aromaschule.
 *
 * Der Startbildschirm (E7, Julian 22.12.2026) spricht wie ein Barista mit
 * seinem Stammkunden: feste Sätze, jeder an einen Anlass gebunden, der sich
 * aus den Daten oder der Uhrzeit ergibt. Reine Regeln, keine KI, nichts
 * dazuerfunden — ein Satz, der nicht stimmt, ist schlimmer als keiner.
 * Die Aromaschule behält ihre eigenen Sätze.
 *
 * Ein „seit X Tagen nichts geloggt“-Satz bleibt für beide verworfen: er
 * erzeugt nur ein Streak-Schuldgefühl. „Mal wieder ein Pour Over?“ ist das
 * nicht — es zählt nichts und lädt nur ein.
 *
 * Die Koffein-Vorbelegung (domain/ranking.ts::vorbelegung) hängt weiterhin
 * nicht an der Tageszeit („würde die Historie halbieren“).
 */

export type Tageszeit = 'frueh' | 'vormittag' | 'mittag' | 'nachmittag' | 'abend' | 'nacht';

const FENSTER: { key: Tageszeit; label: string; abAb: number }[] = [
  { key: 'frueh', label: 'Früh', abAb: 5 },
  { key: 'vormittag', label: 'Vormittag', abAb: 9 },
  { key: 'mittag', label: 'Mittag', abAb: 11 },
  { key: 'nachmittag', label: 'Nachmittag', abAb: 14 },
  { key: 'abend', label: 'Abend', abAb: 17 },
  { key: 'nacht', label: 'Nacht', abAb: 21 },
];

export function tageszeitVon(stunde: number): { key: Tageszeit; label: string } {
  // Fenster ueberlappen die Mitternacht (nacht: 21–5) — deshalb rueckwaerts
  // suchen und bei keinem Treffer auf das letzte Fenster (nacht) zurueckfallen.
  let treffer = FENSTER[0]!;
  for (const fenster of FENSTER) {
    if (stunde >= fenster.abAb) treffer = fenster;
  }
  if (stunde < FENSTER[0]!.abAb) treffer = FENSTER[FENSTER.length - 1]!;
  return { key: treffer.key, label: treffer.label };
}

/* ------------------------------------------------------------------ */
/* Startbildschirm (E7): Barista zu seinem Stammkunden                  */
/* ------------------------------------------------------------------ */

/** Anlässe aus den Daten. Alle anderen hängen an der Uhr. */
const DATEN_ANLAESSE = [
  'wieGestern',
  'immerDasselbe',
  'letzterDaneben',
  'sternGestern',
  'bohneLangeNicht',
  'pourOverLangeNicht',
  'genauZweiHeute',
  'abZweiHeute',
] as const;
const ZEIT_ANLAESSE = [
  'frueh',
  'vormittag',
  'vormittagOhneShot',
  'mittag',
  'nachmittag',
  'abend',
  'abendWerktag',
  'nacht',
  'sonntagVor14',
] as const;

export type Anlass = 'offeneBestellung' | 'neuePackung' | (typeof DATEN_ANLAESSE)[number] | (typeof ZEIT_ANLAESSE)[number];

/**
 * **Die Sätze.** Julians Liste: hier streichen oder ergänzen, sonst
 * nirgends. `{Getränk}` und `{Bohne}` füllt die App aus. Ein Satz erscheint
 * nur, wenn sein Anlass gerade stimmt (`zutreffendeAnlaesse`).
 */
export const BEGRUESSUNGSSAETZE: readonly { readonly anlass: Anlass; readonly satz: string }[] = [
  { anlass: 'offeneBestellung', satz: 'Da steht noch eine Bestellung.' },

  { anlass: 'neuePackung', satz: 'Frisch aufgemacht. Magst du probieren?' },
  { anlass: 'neuePackung', satz: 'Hab was Frisches da. Auch einen?' },

  { anlass: 'wieGestern', satz: 'Das Übliche?' },
  { anlass: 'wieGestern', satz: 'Wie gestern?' },
  { anlass: 'immerDasselbe', satz: '{Getränk}? Oder heute mal mutig?' },
  { anlass: 'immerDasselbe', satz: '{Getränk}, nehm ich an.' },
  { anlass: 'immerDasselbe', satz: 'Muss ich überhaupt noch fragen?' },
  { anlass: 'letzterDaneben', satz: 'Komm, einen noch.' },
  { anlass: 'letzterDaneben', satz: 'Nochmal von vorn?' },
  { anlass: 'sternGestern', satz: 'Den von gestern nochmal?' },
  { anlass: 'sternGestern', satz: 'Der gestern war gut. Nochmal so?' },
  { anlass: 'bohneLangeNicht', satz: 'Mal wieder {Bohne}?' },
  { anlass: 'bohneLangeNicht', satz: '{Bohne} hätt ich auch noch da.' },
  { anlass: 'pourOverLangeNicht', satz: 'Mal wieder ein Pour Over?' },
  { anlass: 'pourOverLangeNicht', satz: 'Heute Zeit für einen Filter?' },
  { anlass: 'genauZweiHeute', satz: 'Der Dritte heute. Ich sag nichts.' },
  { anlass: 'abZweiHeute', satz: 'Noch einer? Klar.' },

  { anlass: 'frueh', satz: 'Erst Kaffee, dann reden.' },
  { anlass: 'frueh', satz: 'So früh schon?' },
  { anlass: 'frueh', satz: 'Morgen. Bin auch noch nicht ganz wach.' },
  { anlass: 'vormittag', satz: 'Morgen. Was darf’s sein?' },
  { anlass: 'vormittagOhneShot', satz: 'Na, heute schon einen gehabt?' },
  { anlass: 'mittag', satz: 'Mahlzeit. Einen danach?' },
  { anlass: 'mittag', satz: 'Erst essen oder gleich Kaffee?' },
  { anlass: 'nachmittag', satz: 'Nachmittagstief? Da hilft nur eins.' },
  { anlass: 'nachmittag', satz: 'Kuchen hab ich keinen. Kaffee schon.' },
  { anlass: 'abendWerktag', satz: 'Feierabend. Was darf’s sein?' },
  { anlass: 'abend', satz: 'Einen noch, dann ist Schluss?' },
  { anlass: 'nacht', satz: 'Eigentlich hab ich schon zu.' },
  { anlass: 'nacht', satz: 'Um die Zeit noch? Respekt.' },
  { anlass: 'sonntagVor14', satz: 'Sonntag. Heute darf’s länger dauern.' },
];

const TAG_MS = 24 * 60 * 60 * 1000;
const LANGE_NICHT_MS = 14 * TAG_MS;
/** Ein Tag beginnt mit „Früh“: ein Kaffee um halb eins gehört noch zum Abend davor. */
const TAGESBEGINN = FENSTER[0]!.abAb;
/** Länger wird der Satz bei 360 px dreizeilig (gemessen in npm run pruefen:mobil). */
export const HOECHSTLAENGE = 40;

/** Fortlaufende Nummer des Kaffeetags (ab 5 Uhr), sommerzeitfest über das Kalenderdatum. */
function kaffeetag(ts: number): number {
  const d = new Date(ts);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < TAGESBEGINN ? 1 : 0)) / TAG_MS);
}

export interface BegruessungsLage {
  readonly offeneBestellung: boolean;
  /** Das Getränk, das der Startbildschirm gerade vorschlägt. */
  readonly vorschlagId?: string;
  /** Eigene Kaffees; `getraenkId` fehlt bei Shots von vor E7. */
  readonly eigene: readonly { readonly ts: number; readonly getraenkId?: string }[];
  readonly shots: readonly { readonly ts: number; readonly urteil: string; readonly stern?: boolean; readonly pourover: boolean }[];
  readonly getraenkName: (id: string) => string | undefined;
  /** Neue Packung ohne jeden Shot (Auslöser aus packung.ts) — nur die der Bohne, die der Startbildschirm gerade vorschlägt. */
  readonly neuePackung?: string;
  /** Aktive Bohnen mit offener Packung, mit dem Zeitpunkt ihres letzten Shots. */
  readonly bohnen: readonly { readonly name: string; readonly letzterShot?: number }[];
}

export interface Gemerkt {
  /** Die zuletzt gezeigten Sätze, jüngster zuletzt. */
  readonly saetze: readonly string[];
  /** Packungen, die schon begrüßt wurden. */
  readonly packungen: readonly string[];
}

export interface Begruessung {
  readonly satz: string;
  /** Die Vorlage („{Getränk}, nehm ich an.“) — das merkt sich die App, nicht den fertigen Satz. */
  readonly vorlage: string;
  readonly anlass: Anlass;
  /** Bei „neue Packung“: welche damit begrüßt ist. */
  readonly packungId?: string;
}

/** Alle Anlässe, die gerade wirklich stimmen — ohne Vorrang und Auswahl. */
export function zutreffendeAnlaesse(jetzt: Date, lage: BegruessungsLage): Set<Anlass> {
  const wahr = new Set<Anlass>();
  const wenn = (anlass: Anlass, stimmt: boolean) => {
    if (stimmt) wahr.add(anlass);
  };
  const t = jetzt.getTime();
  const heute = kaffeetag(t);
  const zeit = tageszeitVon(jetzt.getHours()).key;
  const eigene = [...lage.eigene].sort((a, b) => a.ts - b.ts);
  const shots = [...lage.shots].sort((a, b) => a.ts - b.ts);

  wenn('offeneBestellung', lage.offeneBestellung);
  wenn('neuePackung', lage.neuePackung !== undefined);
  wenn(
    'wieGestern',
    lage.vorschlagId !== undefined &&
      eigene.some(
        (e) => e.getraenkId === lage.vorschlagId && kaffeetag(e.ts) === heute - 1 && tageszeitVon(new Date(e.ts).getHours()).key === zeit,
      ),
  );
  const letzteFuenf = eigene.slice(-5);
  wenn(
    'immerDasselbe',
    letzteFuenf.length === 5 && letzteFuenf[0]!.getraenkId !== undefined && letzteFuenf.every((e) => e.getraenkId === letzteFuenf[0]!.getraenkId),
  );
  wenn('letzterDaneben', shots.at(-1)?.urteil === 'daneben');
  wenn('sternGestern', shots.some((s) => s.stern && kaffeetag(s.ts) === heute - 1));
  wenn('bohneLangeNicht', langeNichtGenutzt(t, lage) !== undefined);
  const letzterPourOver = shots.filter((s) => s.pourover).at(-1);
  wenn('pourOverLangeNicht', !!letzterPourOver && t - letzterPourOver.ts >= LANGE_NICHT_MS);
  const heuteEigene = eigene.filter((e) => kaffeetag(e.ts) === heute).length;
  wenn('genauZweiHeute', heuteEigene === 2);
  wenn('abZweiHeute', heuteEigene >= 2);

  wenn(zeit, true);
  wenn('vormittagOhneShot', zeit === 'vormittag' && heuteEigene === 0 && !shots.some((s) => kaffeetag(s.ts) === heute));
  const wochentag = jetzt.getDay();
  wenn('abendWerktag', zeit === 'abend' && wochentag >= 1 && wochentag <= 5);
  wenn('sonntagVor14', wochentag === 0 && jetzt.getHours() >= TAGESBEGINN && jetzt.getHours() < 14);
  return wahr;
}

/** Die Bohne, die am längsten liegt — schon benutzt, aber seit 14 Tagen nicht mehr. */
function langeNichtGenutzt(jetzt: number, lage: BegruessungsLage): string | undefined {
  return lage.bohnen
    .filter((b) => b.letzterShot !== undefined && jetzt - b.letzterShot >= LANGE_NICHT_MS)
    .sort((a, b) => a.letzterShot! - b.letzterShot!)[0]?.name;
}

/**
 * Wählt den Satz: erst die offene Bestellung, dann eine neue Packung
 * (höchstens einmal je Packung). Sonst etwa halb Datenanlass, halb
 * Tageszeit, und keiner der letzten drei Sätze — außer es passt nur der.
 */
export function begruessung(jetzt: Date, lage: BegruessungsLage, gemerkt: Gemerkt, zufall: () => number = Math.random): Begruessung {
  const wahr = zutreffendeAnlaesse(jetzt, lage);
  const letztesGetraenk = [...lage.eigene].sort((a, b) => a.ts - b.ts).at(-1)?.getraenkId;
  const einsetzen: Record<string, string | undefined> = {
    '{Getränk}': letztesGetraenk ? lage.getraenkName(letztesGetraenk) : undefined,
    '{Bohne}': langeNichtGenutzt(jetzt.getTime(), lage),
  };
  const passend = BEGRUESSUNGSSAETZE.filter((s) => wahr.has(s.anlass)).flatMap((s): Begruessung[] => {
    let satz = s.satz;
    for (const [platz, wert] of Object.entries(einsetzen)) {
      if (!satz.includes(platz)) continue;
      if (!wert) return [];
      satz = satz.replace(platz, wert);
    }
    return satz.length <= HOECHSTLAENGE ? [{ satz, vorlage: s.satz, anlass: s.anlass }] : [];
  });
  const mitAnlass = (anlaesse: readonly Anlass[]) => passend.filter((s) => anlaesse.includes(s.anlass));

  const bestellung = mitAnlass(['offeneBestellung'])[0];
  if (bestellung) return bestellung;

  const zuletzt = new Set(gemerkt.saetze.slice(-3));
  const frisch = (saetze: Begruessung[]) => saetze.filter((s) => !zuletzt.has(s.vorlage));
  const einer = (saetze: Begruessung[]) => saetze[Math.min(saetze.length - 1, Math.floor(zufall() * saetze.length))]!;

  const packungId = lage.neuePackung;
  if (packungId && !gemerkt.packungen.includes(packungId)) {
    const saetze = mitAnlass(['neuePackung']);
    if (saetze.length > 0) return { ...einer(frisch(saetze).length > 0 ? frisch(saetze) : saetze), packungId };
  }

  const daten = mitAnlass(DATEN_ANLAESSE);
  const zeit = mitAnlass(ZEIT_ANLAESSE);
  const gruppen = [frisch(daten), frisch(zeit)].filter((g) => g.length > 0);
  if (gruppen.length === 2) return einer(zufall() < 0.5 ? gruppen[0]! : gruppen[1]!);
  return einer(gruppen[0] ?? [...daten, ...zeit]);
}

/** Was nach dem Zeigen gemerkt wird. Die offene Bestellung zählt nicht mit: sie ist kein Zufall. */
export function gemerktNach(gemerkt: Gemerkt, gezeigt: Begruessung): Gemerkt {
  if (gezeigt.anlass === 'offeneBestellung') return gemerkt;
  return {
    saetze: [...gemerkt.saetze, gezeigt.vorlage].slice(-3),
    packungen: gezeigt.packungId ? [...gemerkt.packungen, gezeigt.packungId].slice(-50) : gemerkt.packungen,
  };
}

/* ------------------------------------------------------------------ */
/* Aromaschule                                                         */
/* ------------------------------------------------------------------ */

const UEBUNGS_SAETZE: Record<Tageszeit, [string, string]> = {
  frueh: ['Die Nase ist morgens am wachsten.', 'Früh dran — ein paar Aromen vor dem ersten Kaffee?'],
  vormittag: ['Ein guter Moment für die Nase.', 'Der Vormittag hat noch Platz für ein paar Aromen.'],
  mittag: ['Kurze Pause, kurzer Durchgang.', 'Mittagspause — passt auch für ein paar Aromen.'],
  nachmittag: ['Der Nachmittag hat noch Platz für ein paar Aromen.', 'Lust auf ein paar Aromen?'],
  abend: ['Der Abend hat noch Platz zum Üben.', 'Ein ruhiger Moment für die Nase.'],
  nacht: ['Spät dran — auch die Nase braucht Ruhe.', 'Noch wach? Ein kurzer Durchgang geht auch jetzt.'],
};

/**
 * Begrüßung der Übungsmodus-Übersicht. Zwei Kontext-Overrides statt einem —
 * `geradeAbgeschlossen` sticht `nochNichtsEingefuehrt`, beide stechen die
 * Tageszeit.
 */
export function uebungsBegruessung(
  jetzt: Date,
  kontext: { geradeAbgeschlossen: boolean; nochNichtsEingefuehrt: boolean },
  zufall: () => number = Math.random,
): { label?: string; satz: string } {
  if (kontext.geradeAbgeschlossen) {
    return { satz: zufall() < 0.5 ? 'Gut gemacht eben.' : 'Die Nase hat gerade was gelernt.' };
  }
  if (kontext.nochNichtsEingefuehrt) {
    return { satz: zufall() < 0.5 ? 'Bereit für die ersten Aromen?' : '60 Aromen warten — fang irgendwo an.' };
  }
  const { key, label } = tageszeitVon(jetzt.getHours());
  const [a, b] = UEBUNGS_SAETZE[key];
  const satz = zufall() < 0.5 ? a : b;
  return { label, satz };
}
