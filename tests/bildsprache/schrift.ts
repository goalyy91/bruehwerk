import type { Regel } from './regel';

/**
 * Schrift · Nachzug E1b (Julian, 18.12.2026).
 *
 * Serif trägt den INHALT: Begrüßung, Kaffee- und Getränkenamen, Sätze und
 * Notizen, Titel, große Anzeigezahlen. Sans trägt die BEDIENUNG: Labels,
 * Knöpfe, Felder, Chips, Werte in Formularen, Navigation.
 *
 * E1 hatte die Grundschrift auf Sans gestellt und Serif fast nur noch an
 * Titeln gelassen — „Charakter ging verloren“. Die erste Regel unten hält
 * die Bedienung frei von Serif, die zweite hält fest, dass der Inhalt sie
 * behält: ohne die zweite könnte dieselbe Vereinfachung ein zweites Mal
 * passieren, und kein Test würde es merken.
 */

const SERIF = /font-family:\s*var\(--schrift(?:-serif)?\)/;

/** Alle CSS-Blöcke einer Datei: Selektor und Rumpf. */
function bloecke(s: string): { selektor: string; rumpf: string }[] {
  const stil = s.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? s;
  return [...stil.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selektor: m[1]!.replace(/\/\*[\s\S]*?\*\//g, '').trim(),
    rumpf: m[2]!,
  }));
}

/**
 * Woran man ein Bedienelement im CSS erkennt: es ist antippbar (cursor:
 * pointer), liegt in der alten Feldfläche, oder der Selektor nennt ein
 * Formular- oder Knopfelement bzw. eine Bedienklasse.
 */
const BEDIEN_SELEKTOR =
  /(^|[\s,>+~(])(button|input|select|textarea|label|nav)\b|\.(knopf|chip|eingabe|ziffern|segment|schalter|tab|label|einheit)\b/;

function istBedienung(selektor: string, rumpf: string): boolean {
  return /cursor:\s*pointer/.test(rumpf) || /background: var\(--vertiefung\)/.test(rumpf) || BEDIEN_SELEKTOR.test(selektor);
}

export const SCHRIFT_REGELN: readonly Regel[] = [
  {
    /**
     * Ein Bedienelement in Serif liest sich wie Text, nicht wie etwas, das
     * man drücken kann. Es gibt begründete Einzelfälle (eine antippbare
     * Kachel, die einen Getränkenamen zeigt): sie tragen `Serif bewusst` im
     * selben Block — das erzwingt eine Entscheidung, statt sie
     * stillschweigend durchzulassen.
     */
    gilt: 'beide',
    name: 'Serif auf einem Bedienelement (Knopf, Feld, Label, Chip, Formularwert) statt --schrift-sans',
    pruefen: (s: string) =>
      bloecke(s).some(
        ({ selektor, rumpf }) => SERIF.test(rumpf) && !rumpf.includes('Serif bewusst') && istBedienung(selektor, rumpf),
      ),
  },
];

/**
 * Wo Inhalt Serif tragen muss — Datei und Selektor. Die Liste ist klein mit
 * Absicht: sie nennt die Stellen, an denen Julian den Charakter vermisst
 * hat, nicht jede Stelle mit Serif.
 */
export const INHALT_IN_SERIF: readonly { datei: string; selektor: string; was: string }[] = [
  { datei: 'bereiche/bar/Bar.svelte', selektor: '.titel', was: 'Begrüßungssatz' },
  { datei: 'bereiche/bar/Bar.svelte', selektor: '.bewertung-titel', was: 'Getränkename in der Bewertungskarte' },
  { datei: 'bereiche/bar/StartBar.svelte', selektor: '.name', was: 'Getränkename in der Kachel' },
  { datei: 'bereiche/bar/StartNaechster.svelte', selektor: '.name', was: 'Getränkename im nächsten Kaffee' },
  { datei: 'bereiche/bar/StartNaechster.svelte', selektor: '.anderes-name', was: 'Getränkename bei „Oder lieber“' },
  { datei: 'bereiche/bar/BestellungAufnehmen.svelte', selektor: '.position-name', was: 'Getränkename in der Bestellung' },
  { datei: 'bereiche/bar/BestellungPlan.svelte', selektor: '.titel', was: 'Kaffeename im Plan' },
  { datei: 'muster/Kaffeekarte.svelte', selektor: '.name', was: 'Kaffeename in der Karte' },
  { datei: 'bereiche/getraenke/GetraenkeListe.svelte', selektor: '.inhalt', was: 'Getränkename in der Liste' },
  { datei: 'bereiche/historie/Shotblatt.svelte', selektor: '.freitext', was: 'Notiz zum Shot' },
];

export function traegtSerif(inhalt: string, selektor: string): boolean {
  return bloecke(inhalt).some(({ selektor: s, rumpf }) => s === selektor && SERIF.test(rumpf));
}
