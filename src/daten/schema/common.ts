/**
 * Gemeinsame Bausteine der Schemata — Id, Zeitpunkt, Herkunft.
 *
 * `daten/` kennt IndexedDB, aber `domain/` bleibt aussen vor (K siehe
 * CLAUDE.md "Architektur: die Schichten"). Diese Datei importiert deshalb
 * nichts aus `domain/` ausser reinen Typen, die keine Laufzeit-Abhaengigkeit
 * erzeugen.
 */
import { z } from 'zod';

/** Jede Sammlung bekommt eine textuelle Id — vom Aufrufer vergeben, nicht autoinkrementiert. */
export const Id = z.string().min(1);

/** Millisekunden seit Epoche, wie `Date.now()`. */
export const Zeitpunkt = z.number().int().nonnegative();

/**
 * Die drei Herkunftszeichen — K54, K13. Absichtlich nur drei, nicht vier:
 * ein gerechneter Wert bekommt kein eigenes Zeichen, er ist so sicher wie
 * seine Eingaben und traegt deshalb denselben gefuellten Punkt wie ein
 * gemessener.
 */
export const Herkunft = z.enum(['gemessen', 'uebernommen', 'geschaetzt']);
export type Herkunft = z.infer<typeof Herkunft>;

/**
 * Bewertungsstufen am Shot. Kein numerischer Score — feste Woerter.
 *
 * Die Bedienung kennt seit 2026-09-08 nur noch drei ('daneben', 'okay',
 * 'sehr gut'). 'referenz' bleibt hier stehen, weil bereits geloggte Shots es
 * tragen — wer es aus dem Schema nimmt, macht diese Shots ungueltig. Neu
 * vergeben wird es nicht mehr, angezeigt wird es als 'sehr gut'
 * (domain/tasting.ts::berechneGesamt).
 *
 * E4 (Lastenheft 5): die Bedienung kennt nur noch zwei — 'daneben' und
 * 'okay' (in der Oberflaeche „Passt“) — und einen Stern am Shot
 * (`Shot.stern`). 'sehr gut' und 'referenz' bleiben im Schema, damit alte
 * Dateien lesbar bleiben; die Umstellung auf Datenstand 3 schreibt sie als
 * 'okay' mit Stern um, neu vergeben werden sie nie.
 *
 * 'offen' (E3, Audit F-10): noch nicht bewertet. Shots aus der Bestellung
 * bekommen es statt des frueheren Platzhalters 'okay' — ein Platzhalter, der
 * wie ein Urteil aussieht, ist eine Behauptung, die nie jemand getroffen hat.
 */
export const Urteil = z.enum(['offen', 'daneben', 'okay', 'sehr gut', 'referenz']);
export type Urteil = z.infer<typeof Urteil>;

export const Staerke = z.enum(['leicht', 'deutlich']);
export type Staerke = z.infer<typeof Staerke>;
