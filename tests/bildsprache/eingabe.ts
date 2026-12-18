import type { Regel } from './regel';

/**
 * Regeln von Strang A · Eingabe (Feld, Stepper, Wertkachel, Messzeile).
 * Diese Datei gehört dem Strang; die anderen Stränge schreiben hier nicht.
 * Jede Regel mit Begründung im Kommentar, wie in basis.ts.
 *
 * Seit Schritt 3 (Anschluss) gilt zusätzlich „kein eigenes Eingabefeld
 * außerhalb von Feld“ und „jedes Eingabefeld in einem Baustein hat einen
 * zugänglichen Namen“.
 */

/**
 * Bausteine, die selbst ein <input> tragen dürfen: Feld und die
 * Eingabe-Bausteine, die dasselbe Aussehen und Verhalten haben (Rand,
 * Fokus, Zifferntastatur, liesZahl), aber eine eigene Form brauchen —
 * Stepper (Wert in der Mitte), Suchfeld und die Suche in der Auswahl
 * (type="search" mit Löschen), Werteliste/Parameterkachel/IstGegenZiel
 * (Wert in Zeile oder Kachel, m:ss). Wer hier etwas einträgt, begründet es.
 */
const EINGABE_BAUSTEINE = ['Feld', 'Stepper', 'Suchfeld', 'Auswahl', 'Werteliste', 'Parameterkachel', 'IstGegenZiel'];

/**
 * Alle Tags eines Elements, auch über mehrere Zeilen. Kein Regex bis zum
 * ersten „>“: Svelte-Attribute enthalten Pfeilfunktionen (`=>`) — das Tag
 * endet erst am „>“ außerhalb von {…} und Anführungszeichen.
 */
function tags(datei: string, element: string): string[] {
  // Nur das Markup: Skripte, Stile und Kommentare nennen „<input>“ auch in Prosa.
  const s = datei
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const funde: string[] = [];
  const start = new RegExp(`<${element}\\b`, 'g');
  for (const m of s.matchAll(start)) {
    let tiefe = 0;
    let zeichen: string | null = null;
    for (let i = m.index; i < s.length; i++) {
      const c = s[i];
      if (zeichen) {
        if (c === zeichen) zeichen = null;
      } else if (c === '"' || c === "'" || c === '`') {
        if (tiefe === 0 || c === '`') zeichen = c;
      } else if (c === '{') tiefe++;
      else if (c === '}') tiefe--;
      else if (c === '>' && tiefe === 0) {
        funde.push(s.slice(m.index, i + 1));
        break;
      }
    }
  }
  return funde;
}

const eingabeTags = (s: string) => tags(s, 'input');

/** Datei-Upload ist kein Eingabefeld (unsichtbar, ausgelöst über einen Knopf). */
const istEingabefeld = (tag: string) => !/type="(file|hidden)"/.test(tag);

export const ANSCHLUSS_REGELN: readonly Regel[] = [
  {
    /**
     * Lastenheft E1, Abschnitt 6: kein eigenes Eingabefeld außerhalb von
     * Feld. Bildschirme nehmen <Feld>, nie ein rohes <input> oder
     * <textarea> — jede Kopie driftet (sichtbare Grenze, Fokus,
     * Zifferntastatur mit Komma, Speichermodus).
     */
    gilt: 'bereiche',
    name: 'rohes <input>/<textarea> statt muster/Feld.svelte',
    pruefen: (s: string) => eingabeTags(s).some(istEingabefeld) || tags(s, 'textarea').length > 0,
  },
  {
    gilt: 'muster',
    name: 'Baustein mit eigenem <input>, der nicht als Eingabe-Baustein geführt ist (EINGABE_BAUSTEINE)',
    pruefen: (s: string, datei: string) => {
      const name = /muster\/(\w+)\.svelte$/.exec(datei)?.[1] ?? '';
      return eingabeTags(s).some(istEingabefeld) && !EINGABE_BAUSTEINE.includes(name);
    },
  },
  {
    /**
     * Strang A, Vorschlag für Schritt 3: jedes Eingabefeld in einem
     * Baustein hat einen zugänglichen Namen (axe „label“, Audit F-22).
     */
    gilt: 'muster',
    name: 'Eingabefeld ohne zugänglichen Namen (id mit <label for>, aria-label oder aria-labelledby)',
    pruefen: (s: string) =>
      eingabeTags(s)
        .filter(istEingabefeld)
        .some((tag) => !/\baria-label(?:ledby)?=/.test(tag) && !(/\bid=/.test(tag) || /\{id\}/.test(tag))),
  },
];

export const REGELN: readonly Regel[] = [
  {
    /**
     * Lastenheft E1, Abschnitt 4 „Feld“: das Label steht immer sichtbar
     * über dem Feld. `label` ist an Feld.svelte Pflicht (TypeScript), aber
     * `label=""` ginge durch — und wäre genau das Feld, das nur mit seinem
     * Platzhalter sagt, wofür es ist, bis man hineintippt.
     */
    gilt: 'beide',
    name: 'Feld ohne sichtbares Label (<Feld> ohne label oder mit label="")',
    pruefen: (s: string) =>
      tags(s, 'Feld').some((tag) => !/\blabel=/.test(tag) || /\blabel=(""|''|\{''\}|\{""\})/.test(tag)),
  },
  {
    /**
     * Zahlfelder öffnen die Zifferntastatur mit Komma (Lastenheft E1).
     * type="number" tut das auf vielen Android-Tastaturen nicht, verschluckt
     * „2,“ beim Tippen und liefert dann ''. Deshalb: type="text" mit
     * inputmode="decimal" und liesZahl().
     */
    gilt: 'muster',
    name: 'Zahlfeld mit type="number" statt inputmode="decimal"',
    pruefen: (s: string) => eingabeTags(s).some((tag) => /type="number"/.test(tag)),
  },
  {
    /**
     * Ein Baustein, der eine Eingabe als Zahl liest, muss die
     * Zifferntastatur anfordern — sonst öffnet sich am Telefon die
     * Buchstabentastatur und die Ziffern liegen eine Ebene tiefer.
     */
    gilt: 'muster',
    name: 'Zahlfeld ohne inputmode (Baustein liest Zahlen, Feld fordert keine Zifferntastatur an)',
    pruefen: (s: string) =>
      /liesZahl\(|ausMinutenSekunden\(/.test(s) &&
      eingabeTags(s).some((tag) => !/\binputmode=/.test(tag) && !/type="(date|search|checkbox|radio)"/.test(tag) && !/type=\{/.test(tag)),
  },
];
