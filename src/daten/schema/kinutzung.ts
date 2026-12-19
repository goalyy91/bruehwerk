/**
 * KI-Nutzung — E4, Lastenheft Abschnitt 3 („Nutzung messen“).
 *
 * Ein Datensatz je Anfrage an die KI: wann, welche Funktion, welches Modell,
 * wie viele Tokens (Cache-Anteile getrennt). Dollar und Euro werden bei
 * jeder Anzeige aus der Preistabelle gerechnet (domain/ki/kosten.ts), nicht
 * gespeichert — gespeichert ist, was die API gemeldet hat.
 *
 * Eine eigene Sammlung in SAMMLUNGEN, damit die Summen einen Export und die
 * Cloud-Sicherung ueberleben (Lastenheft 3). Der Zugangsschluessel steht
 * hier nie — der liegt nur im localStorage (daten/ki.ts).
 */
import { z } from 'zod';
import { Id, Zeitpunkt } from './common';

export const KiNutzung = z.object({
  id: Id,
  ts: Zeitpunkt,
  funktion: z.enum(['dialin', 'startwerte', 'muster', 'verkostung']),
  modell: z.string().min(1),
  eingabe: z.number().int().nonnegative(),
  ausgabe: z.number().int().nonnegative(),
  cacheSchreiben: z.number().int().nonnegative().default(0),
  cacheLesen: z.number().int().nonnegative().default(0),
});
export type KiNutzung = z.infer<typeof KiNutzung>;
