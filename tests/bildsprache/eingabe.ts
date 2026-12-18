import type { Regel } from './regel';

/**
 * Regeln von Strang A · Eingabe (Feld, Stepper, Wertkachel, Messzeile).
 * Diese Datei gehört dem Strang; die anderen Stränge schreiben hier nicht.
 * Jede Regel mit Begründung im Kommentar, wie in basis.ts.
 *
 * Die Regel „kein eigenes Eingabefeld außerhalb von Feld“ kommt in
 * Schritt 3, wenn die Bildschirme umgestellt sind (plan-e1.md).
 */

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
