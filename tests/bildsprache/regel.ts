/**
 * Eine Regel der Bildsprache. `gilt` sagt, wo sie prüft:
 *   - 'bereiche': Bildschirme unter src/bereiche (dürfen nichts nachbauen),
 *   - 'muster':   Bausteine unter src/muster (müssen selbst sauber sein),
 *   - 'beide'.
 * `pruefen` bekommt den Dateiinhalt und meldet true bei einem Verstoß.
 */
export interface Regel {
  gilt: 'bereiche' | 'muster' | 'beide';
  name: string;
  /** `datei`: Pfad relativ zu src, z. B. 'muster/Feld.svelte'. */
  pruefen: (inhalt: string, datei: string) => boolean;
}
