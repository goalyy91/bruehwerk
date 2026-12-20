/**
 * Eine globale Einstellung schreiben (E5). Vorher stand dieselbe Funktion
 * samt Grundwerten in drei Bildschirmen; jetzt, mit Blättern für
 * Erscheinungsbild, Startbildschirm und Wochenziel an zwei Orten, an einer
 * Stelle.
 */
import { bestand, schreiben } from './bestand.svelte';
import { EINSTELLUNGEN_ID, type AppEinstellungen } from '../daten/schema';

export function einstellungenBasis(): AppEinstellungen {
  return (
    bestand.einstellungen ?? {
      id: EINSTELLUNGEN_ID,
      begruendungKoffein: true,
      begruendungBohne: true,
      sammelSchaeumen: 'einzeln',
      bestandKnappBezuege: 2,
      bestandFrischWochen: 8,
      bestandEingefrorenMonate: 8,
      thema: 'system',
    }
  );
}

export async function einstellungAendern<K extends keyof AppEinstellungen>(feld: K, wert: AppEinstellungen[K]): Promise<void> {
  await schreiben('einstellungen', { ...einstellungenBasis(), [feld]: wert });
}
