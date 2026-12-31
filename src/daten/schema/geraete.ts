/**
 * Der Geraetepark — Setup, Muehle, Bruehgeraet, Zubehoer, Ablauf.
 *
 * Aus docs/konzept.md "Datenmodell" und "Dein Geraetepark". Ein Profil haengt
 * immer an einem Setup, damit "MG 65" nie wieder mehrdeutig ist.
 */
import { z } from 'zod';
import { Id } from './common';

export const MuehleSkala = z.object({
  typ: z.enum(['numerisch', 'klicks']),
  min: z.number(),
  max: z.number(),
  schritt: z.number().positive(),
  /** Nur Klicks: Stufen je Zahl (domain/mahlskala.ts). 3 = 15,0 · 15,1 · 15,2 · 16,0; fehlt = ganze Klicks. */
  stufen: z.number().int().min(1).max(10).optional(),
});

/** rpm ist die zweite Mahlachse (siehe CLAUDE.md) — nicht jede Muehle hat sie. */
export const Muehle = z
  .object({
    id: Id,
    name: z.string().min(1),
    /** E2 — Kuerzel fuer die Marke „abweichend“ in der Rezeptliste („K6“). Fehlt: der Name. */
    kurzname: z.string().min(1).optional(),
    skala: MuehleSkala,
    rpmEinstellbar: z.boolean(),
    /**
     * E4 (Lastenheft 8): in welche Richtung die Skala zaehlt. Fehlt =
     * „höher = gröber“ — so zaehlen Sculptor, C5 Pro und K6. Regelwerk und
     * KI lesen die Richtung von hier, nicht aus dem Code.
     */
    richtung: z.enum(['hoeher-groeber', 'hoeher-feiner']).optional(),
    /**
     * Julian, 18.12.2026: eine Muehle, die nicht mehr da ist (der geliehene
     * K6), wird nicht geloescht — alte Shots und Rezepte haengen an ihr.
     * Sie erscheint nie mehr als Standard oder in einer Auswahl, ausser dort,
     * wo sie schon gewaehlt ist.
     */
    ausgemustert: z.boolean().optional(),
    rpmBereich: z.object({ min: z.number(), max: z.number(), schritt: z.number().positive() }).optional(),
  })
  .refine((m) => m.rpmEinstellbar || m.rpmBereich === undefined, {
    message: 'rpmBereich nur, wenn rpmEinstellbar — sonst waere das Feld eine offene Frage ohne Antwort',
    path: ['rpmBereich'],
  });
export type Muehle = z.infer<typeof Muehle>;

export const TempReferenzPunkt = z.object({
  kt: z.number(),
  gruppe: z.number(),
  // Optional: die Konzepttabelle traegt "-" fuer Reihen ohne Messdatum
  // (z. B. die geschaetzte Startbelegung).
  ts: z.number().int().nonnegative().optional(),
  herkunft: z.enum(['uebernommen', 'gemessen', 'geschaetzt']),
});
export type TempReferenzPunkt = z.infer<typeof TempReferenzPunkt>;

export const Sieb = z.object({
  art: z.enum(['einzel', 'doppel']),
});

/**
 * fuehrungswert: ein Wert je Geraet steht gross, der Rest begleitet — K7.
 * Moka hat keinen: es gibt beim Moka nichts zu fuehren, die Menge kommt aus
 * der Kanne, die Zeit wird nicht gesteuert. Erzwungen im Refine unten.
 */
export const Bruehgeraet = z
  .object({
    id: Id,
    name: z.string().min(1),
    /** E2 — Kuerzel fuer die Marke „abweichend“ in der Rezeptliste („V60“). Fehlt: der Name. */
    kurzname: z.string().min(1).optional(),
    typ: z.enum(['espresso', 'moka', 'pourover', 'coldbrew']),
    gruppen: z.number().int().positive(),
    dampflanze: z.boolean(),
    ktEinstellbar: z.boolean(),
    sieb: Sieb.optional(),
    fuehrungswert: z.enum(['output', 'durchlaufzeit']).nullable(),
    /** K8 — 1x immer, 2x am Doppelsieb, 3x an der 3er, Pour Over bis 2. */
    mengen: z.array(z.number().int().positive()).min(1),
    /** Cooling Flush in Sekunden. 0 = keiner. */
    flushDauer: z.number().nonnegative().optional(),
    tempReferenz: z.array(TempReferenzPunkt).default([]),
  })
  .refine((b) => b.typ !== 'moka' || b.fuehrungswert === null, {
    message: 'Moka fuehrt nichts — K7. fuehrungswert muss null sein.',
    path: ['fuehrungswert'],
  });
export type Bruehgeraet = z.infer<typeof Bruehgeraet>;

/** art ist bewusst offen (siehe Konzept: "…") — neue Zubehoerarten brauchen kein Schema-Update. */
export const Zubehoer = z.object({
  id: Id,
  name: z.string().min(1),
  art: z.string().min(1),
  volumen: z.number().positive().optional(),
  /** Milchkanne: nutzbar = volumen * fuellfaktor. */
  fuellfaktor: z.number().min(0).max(1).optional(),
  temperaturEinstellbar: z.boolean().optional(),
});
export type Zubehoer = z.infer<typeof Zubehoer>;

const AblaufSchritt = z.object({
  id: Id,
  name: z.string().min(1),
  dauer: z.number().nonnegative(),
  ressource: z.string().min(1),
  phase: z.string().min(1),
  unbeaufsichtigt: z.boolean(),
  bedingung: z.string().optional(),
});

const AblaufBuendel = z.object({
  name: z.string().min(1),
  schrittIds: z.array(Id).min(1),
  dauer: z.number().nonnegative().optional(),
});

/**
 * K48 — reines Rechenmodell. Traegt die geschaetzte Dauer und die Buendelung,
 * erscheint aber nirgends in der Oberflaeche. Keine Ansagen im Plan (K47).
 */
export const Ablauf = z.object({
  id: Id,
  schritte: z.array(AblaufSchritt),
  buendel: z.array(AblaufBuendel).default([]),
});
export type Ablauf = z.infer<typeof Ablauf>;

/**
 * parallelSchaeumen/sammelSchaeumen/begruendungKoffein/begruendungBohne
 * standen hier bis zur Korrekturrunde — "Setup" war im Konzept an dieser
 * Stelle als "allgemeine Einstellungen" gemeint, nicht als diese
 * Geraete-Kombination. Alle vier sind jetzt globale App-Einstellungen,
 * siehe schema/einstellungen.ts::AppEinstellungen.
 */
/**
 * E2 — in der Oberflaeche heisst ein Setup **Zubereitung** (Espresso, V60,
 * Moka …): einmal zentral festgelegt, mit Standardgeraeten. Der interne Name
 * bleibt, damit keine Id und kein Verweis (Profil, Shot) wechselt.
 *
 * `startwerte`: woraus ein neues Rezept startet, wenn es noch kein
 * aehnliches Rezept derselben Zubereitung gibt (domain/rezept.ts). Optional
 * je Wert — was fehlt, ergaenzt die Domaene aus dem Geraet, nie mit 0
 * (Audit F-12).
 */
export const Setup = z.object({
  id: Id,
  name: z.string().min(1),
  muehleId: Id,
  bruehgeraetId: Id,
  zubehoerIds: z.array(Id).default([]),
  ablaufId: Id,
  reihenfolge: z.number().optional(),
  startwerte: z
    .object({
      input: z.number().positive().optional(),
      mg: z.number().optional(),
      output: z.number().positive().optional(),
      zeit: z.number().positive().optional(),
      pre: z.number().nonnegative().optional(),
      kt: z.number().optional(),
      temperatur: z.number().optional(),
    })
    .optional(),
});
export type Setup = z.infer<typeof Setup>;
