/**
 * Einstellungen → KI (Lastenheft E4, Abschnitt 7) — Vorgaben und die eine
 * Entscheidung, ob eine Anfrage an die KI geht oder das Regelwerk antwortet.
 */
import { KI_FUNKTIONEN, STANDARD_MODELL, type KiFunktion, type ModellId } from './modelle';

export type DialinAusloeser = 'knopf' | 'automatisch';

export interface KiEinstellungen {
  readonly funktionen: Readonly<Record<KiFunktion, { readonly an: boolean; readonly modell: ModellId }>>;
  /** Nur fuer eingestellte Rezepte; im Dial-in fragt „Daneben“ immer automatisch. */
  readonly dialinAusloeser: DialinAusloeser;
  readonly limitEuro: number;
  readonly kursEuroJeDollar: number;
  readonly ohneNetzRegelwerk: boolean;
}

export const KI_VORGABE: KiEinstellungen = {
  funktionen: Object.fromEntries(KI_FUNKTIONEN.map((f) => [f, { an: true, modell: STANDARD_MODELL[f] }])) as KiEinstellungen['funktionen'],
  dialinAusloeser: 'knopf',
  limitEuro: 8,
  kursEuroJeDollar: 0.86,
  ohneNetzRegelwerk: true,
};

type Teilweise = {
  funktionen?: Partial<Record<KiFunktion, { an?: boolean; modell?: ModellId }>>;
  dialinAusloeser?: DialinAusloeser;
  limitEuro?: number;
  kursEuroJeDollar?: number;
  ohneNetzRegelwerk?: boolean;
};

/** Gespeicherter Stand + Vorgaben. Fehlt etwas, gilt die Vorgabe — auch fuer eine spaeter ergaenzte Funktion. */
export function kiEinstellungen(roh: Teilweise | undefined): KiEinstellungen {
  const f = roh?.funktionen ?? {};
  return {
    funktionen: Object.fromEntries(
      KI_FUNKTIONEN.map((name) => [
        name,
        { an: f[name]?.an ?? KI_VORGABE.funktionen[name].an, modell: f[name]?.modell ?? KI_VORGABE.funktionen[name].modell },
      ]),
    ) as KiEinstellungen['funktionen'],
    dialinAusloeser: roh?.dialinAusloeser ?? KI_VORGABE.dialinAusloeser,
    limitEuro: roh?.limitEuro ?? KI_VORGABE.limitEuro,
    kursEuroJeDollar: roh?.kursEuroJeDollar ?? KI_VORGABE.kursEuroJeDollar,
    ohneNetzRegelwerk: roh?.ohneNetzRegelwerk ?? KI_VORGABE.ohneNetzRegelwerk,
  };
}

export type KiWeg =
  | { readonly weg: 'ki'; readonly modell: ModellId }
  | { readonly weg: 'regel'; readonly grund: 'aus' | 'nicht-verbunden' | 'offline' | 'limit' };

/**
 * Geht diese Anfrage an die KI? Reihenfolge der Gruende wie man sie
 * nachvollzieht: ausgeschaltet vor nicht verbunden vor offline vor Limit.
 */
export function kiWeg(
  e: KiEinstellungen,
  funktion: KiFunktion,
  lage: { readonly verbunden: boolean; readonly online: boolean; readonly limitErreicht: boolean },
): KiWeg {
  const f = e.funktionen[funktion];
  if (!f.an) return { weg: 'regel', grund: 'aus' };
  if (!lage.verbunden) return { weg: 'regel', grund: 'nicht-verbunden' };
  if (!lage.online) return { weg: 'regel', grund: 'offline' };
  if (lage.limitErreicht) return { weg: 'regel', grund: 'limit' };
  return { weg: 'ki', modell: f.modell };
}

/**
 * Lastenheft 2, „Auslöser Dial-in“: im Dial-in automatisch nach jedem
 * „Daneben“; eingestellt nur auf Knopfdruck, ausser die Einstellung sagt
 * „automatisch bei Daneben“.
 */
export function dialinAutomatisch(modus: 'dialin' | 'eingefahren', e: KiEinstellungen): boolean {
  return modus === 'dialin' || e.dialinAusloeser === 'automatisch';
}

/** Die vier Funktionen, wie sie in Einstellungen → KI heißen (Lastenheft 7). */
export const FUNKTION_NAME: Readonly<Record<KiFunktion, string>> = {
  dialin: 'Dial-in-Vorschlag',
  startwerte: 'Startwerte neuer Kaffee',
  muster: 'Muster über die Zeit',
  verkostung: 'Verkostung in Worte',
};
