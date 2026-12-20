/**
 * Durchgang, Position, Bestellung — aus docs/konzept.md "Die Bestellung".
 *
 * Durchgang ist das Kernobjekt (K18, K19, K20): was ein Geraet in einem Zug
 * bedient. Bohne und Profil sind je Durchgang identisch — das ist zugleich
 * die Buendelungsregel aus domain/plan.ts.
 */
import { z } from 'zod';
import { Id, Zeitpunkt } from './common';

export const Position = z.object({
  id: Id,
  /**
   * Redesign v2, Etappe 7 — optional statt Pflichtfeld: der Mengen-Modus
   * (docs/konzept.md "Die Bestellung") nimmt Positionen mengenbasiert auf,
   * ganz ohne Person. `undefined` bedeutet woertlich
   * "keine Personenzuordnung, keine Historie" — kein Sonderfall-Wert wie
   * eine "anonym"-Person, die die Personenliste verschmutzen wuerde.
   */
  personId: Id.optional(),
  getraenkId: Id,
  kaffeeId: Id,
  koffein: z.enum(['normal', 'entkoffeiniert']),
  /** Heute nur 'extra-shot' — bewusst Liste statt Flag, damit Spaeteres ein Datensatz ist. */
  modifikatoren: z.array(z.string().min(1)).default([]),
  durchgangId: Id.optional(),
  /**
   * Paket 06, Etappe E: das 20-Positionen-Fenster fuer die Koffein-/
   * Kaennchen-/Bohnen-Vorbelegung (domain/ranking.ts::vorbelegung,
   * konzept.md:1005) braucht eine chronologische Reihenfolge je Person.
   * IndexedDB sortiert einen Store ohne eigenen Index nach Schluessel
   * (bei UUID-Schluesseln also nicht nach Anlegezeitpunkt) — deshalb ein
   * eigener Zeitstempel statt sich auf die Lesereihenfolge zu verlassen.
   */
  ts: Zeitpunkt,
});
export type Position = z.infer<typeof Position>;

export const Durchgang = z.object({
  id: Id,
  geraetId: Id,
  kaffeeId: Id,
  chargeId: Id,
  profilId: Id,
  /** Was das Geraet in diesem Zug tatsaechlich bediente. */
  shotId: Id.optional(),
  /** Ein bis drei Getraenke — K18. */
  positionIds: z.array(Id).min(1).max(3),
  urteilGemeinsam: z.boolean().default(true),
  erledigt: z.boolean(),
});
export type Durchgang = z.infer<typeof Durchgang>;

/**
 * K57, K58 (angepasst E6, 19.12.2026) — kein Urteil *während* der
 * Bestellung, kein Abschluss-Bildschirm. Das eigene Getränk wird danach
 * über die Karte im Startbildschirm bewertet, sonst in der Historie.
 */
export const Bestellung = z.object({
  id: Id,
  ts: z.number().int().nonnegative(),
  positionIds: z.array(Id).default([]),
  durchgangIds: z.array(Id).default([]),
  /** Sekunden. Erscheint als Vorabschaetzung, nicht als laufende Uhr — kein Timer. */
  dauerGeschaetzt: z.number().nonnegative(),
  /** Gramm. Wird mitgerechnet, nicht als Warnung dargestellt. */
  verschnitt: z.number().nonnegative(),
  /**
   * 'abgebrochen' kam 2026-09-08 dazu: eine Bestellung, die liegen bleibt,
   * war vorher nur loszuwerden, indem man sie abschloss — was behauptet
   * haette, sie sei gemacht worden. Bereits geloggte Shots bleiben davon
   * unberuehrt: sie sind passiert, egal was mit der Bestellung geschieht.
   */
  status: z.enum(['offen', 'abgeschlossen', 'abgebrochen']),
  /**
   * E6 (Lastenheft E5+E6, 5.4): wann „Fertig“ getippt wurde. Die Karte
   * „Dein Cappuccino von eben · Wie war er?“ im Startbildschirm gilt
   * 12 Stunden ab hier (domain/bestellung.ts::bewertungsKarte).
   */
  abgeschlossenAm: z.number().int().nonnegative().optional(),
  /** E6: die Bewertungskarte mit „×“ weggelegt — der Shot bleibt „offen“ in der Historie. */
  bewertungVerworfen: z.boolean().optional(),
  /** E6-Nachzug: „½ Shot übrig“ mit „×“ weggelegt — je Bohne und Rezept (`kaffeeId|profilId`). */
  verschnittVerworfen: z.array(z.string()).optional(),
});
export type Bestellung = z.infer<typeof Bestellung>;
