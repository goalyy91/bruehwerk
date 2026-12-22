/**
 * Kategorien der Getränke — E7, Punkt 7. Eine Kategorie ist nur ihr Name;
 * „milchgetränk “ und „Milchgetränk“ sollen deshalb nie zwei werden.
 */
const glatt = (name: string) => name.trim().replace(/\s+/g, ' ');
const schluessel = (name: string) => glatt(name).toLocaleLowerCase('de');

/** Die vorhandenen Kategorien, jede einmal, alphabetisch. Es gilt die häufigste Schreibweise. */
export function kategorien(getraenke: readonly { readonly kategorie: string }[]): string[] {
  const zaehler = new Map<string, Map<string, number>>();
  for (const { kategorie } of getraenke) {
    const name = glatt(kategorie);
    if (!name) continue;
    const formen = zaehler.get(schluessel(name)) ?? new Map<string, number>();
    formen.set(name, (formen.get(name) ?? 0) + 1);
    zaehler.set(schluessel(name), formen);
  }
  return [...zaehler.values()].map((formen) => [...formen].sort((a, b) => b[1] - a[1])[0]![0]).sort((a, b) => a.localeCompare(b, 'de'));
}

/** Der Name, der gespeichert wird: die vorhandene Schreibweise, sonst die eingegebene ohne überflüssige Leerzeichen. */
export function kategorieName(eingabe: string, vorhandene: readonly string[]): string {
  return vorhandene.find((k) => schluessel(k) === schluessel(eingabe)) ?? glatt(eingabe);
}
