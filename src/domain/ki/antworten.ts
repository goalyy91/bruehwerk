/**
 * Die festen Antwortformen der KI — Lastenheft E4, Abschnitt 3
 * („Strukturierte Antwort“) und 4.
 *
 * Diese Schemata gehen als strukturierte Ausgabe an die API (api/ki.ts,
 * `output_config.format`) und pruefen die Antwort dort ein zweites Mal. Sie
 * sind bewusst schlicht gehalten — keine Zahlengrenzen, keine Laengen —,
 * weil die API nicht jede zod-Einschraenkung in ihr JSON-Schema uebernimmt.
 * Was fachlich gilt (hoechstens zwei Aenderungen, Werte auf der Skala),
 * prueft danach die App (dialin.ts::pruefeDialinAntwort), nicht das Schema.
 *
 * Wird von api/ki.ts gelesen: nur zod importieren.
 */
import { z } from 'zod';

export const KI_PARAMETER = ['mg', 'kt', 'output', 'input', 'pre', 'rpm'] as const;
export type KiParameter = (typeof KI_PARAMETER)[number];

export const DialinAntwort = z.object({
  diagnose: z.string(),
  aenderungen: z.array(
    z.object({
      parameter: z.enum(KI_PARAMETER),
      alt: z.number(),
      neu: z.number(),
    }),
  ),
  handgriff: z.string().nullable(),
  begruendung: z.string(),
  sicherheit: z.enum(['hoch', 'mittel', 'niedrig']),
});
export type DialinAntwort = z.infer<typeof DialinAntwort>;

export const StartwerteAntwort = z.object({
  rezepte: z.array(
    z.object({
      rezeptId: z.string(),
      input: z.number(),
      mg: z.number(),
      output: z.number(),
      zeit: z.number(),
      pre: z.number().nullable(),
      kt: z.number().nullable(),
      rpm: z.number().nullable(),
      begruendung: z.string(),
    }),
  ),
});
export type StartwerteAntwort = z.infer<typeof StartwerteAntwort>;

export const MusterAntwort = z.object({
  /** null = nichts Wahres zu sagen. Dann schweigt die App (Regel wie meilenstein.ts). */
  satz: z.string().nullable(),
  dialinNeu: z.boolean(),
});
export type MusterAntwort = z.infer<typeof MusterAntwort>;

export const VerkostungAntwort = z.object({
  notiz: z.string(),
});
export type VerkostungAntwort = z.infer<typeof VerkostungAntwort>;

export const ANTWORT_SCHEMA = {
  dialin: DialinAntwort,
  startwerte: StartwerteAntwort,
  muster: MusterAntwort,
  verkostung: VerkostungAntwort,
} as const;
