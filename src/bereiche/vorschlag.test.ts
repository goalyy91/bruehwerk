import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { bestand } from './bestand.svelte';
import { begruessungsLage } from './vorschlag';
import { BRUEHGERAET_HARIO_V60, BRUEHGERAET_MOZZAFIATO, SETUP_ESPRESSO, SETUP_POUR_OVER } from '../daten/stammdaten';
import type { Charge, Getraenk, Kaffee, Person, Profil, Shot } from '../daten/schema';

/**
 * Nachzug 22.12.2026: „Frisch aufgemacht“ nur, wenn die Startkachel gerade
 * diese Bohne vorschlägt. Die Kachel zeigt das Getränk `vorschlagId` mit der
 * Bohne aus bohneFuer — genau dieselbe Quelle prüft dieser Test.
 */
const TAG = 86_400_000;
const JETZT = Date.now();

const kaffee = (id: string, aktuelleChargeId: string) => ({ id, name: id, aktiv: true, entkoffeiniert: id === 'decaf', geeignetFuer: ['espresso', 'pourover'], aktuelleChargeId }) as unknown as Kaffee;
const packung = (id: string, kaffeeId: string, tage: number, leer: boolean) => ({ id, kaffeeId, roestdatum: JETZT - tage * TAG, leer, einwaage: 250, eingefroren: false }) as unknown as Charge;
const profil = (id: string, kaffeeId: string, setupId: string) => ({ id, kaffeeId, setupId, standard: true, ziel: { input: 18, mg: 4 } }) as unknown as Profil;
const shot = (id: string, kaffeeId: string, chargeId: string, profilId: string, getraenkId: string, tage: number) =>
  ({ id, ts: JETZT - tage * TAG, kaffeeId, chargeId, profilId, getraenkId, urteil: 'okay', ist: { input: 18, mg: 4 }, befunde: [] }) as unknown as Shot;

describe('Begrüßung „neue Packung“ hängt an der Startkachel', () => {
  beforeEach(() => {
    bestand.positionen = [];
    bestand.bestellungen = [];
    bestand.personen = [{ id: 'ich', vorname: 'Ich', standard: true, aktiv: true } as unknown as Person];
    bestand.bruehgeraete = [BRUEHGERAET_MOZZAFIATO, BRUEHGERAET_HARIO_V60];
    bestand.setups = [SETUP_ESPRESSO, SETUP_POUR_OVER];
    bestand.getraenke = [
      { id: 'cappu', name: 'Cappuccino', zubereitung: 'espresso', aktiv: true },
      { id: 'pourover', name: 'Pour Over', zubereitung: 'pourover', aktiv: true },
    ] as unknown as Getraenk[];
    bestand.kaffees = [kaffee('decaf', 'd2'), kaffee('huila', 'h1')];
    bestand.chargen = [packung('d1', 'decaf', 60, true), packung('d2', 'decaf', 10, false), packung('h1', 'huila', 20, false)];
    bestand.profile = [profil('p-decaf', 'decaf', SETUP_ESPRESSO.id), profil('p-huila', 'huila', SETUP_POUR_OVER.id)];
    bestand.shots = [shot('s1', 'decaf', 'd1', 'p-decaf', 'cappu', 15), shot('s2', 'huila', 'h1', 'p-huila', 'pourover', 1)];
  });

  it('schlägt die Kachel die Bohne vor, darf ihre neue Packung begrüßt werden', () => {
    expect(begruessungsLage('cappu').neuePackung).toBe('d2');
  });

  it('schlägt sie eine andere vor oder gar nichts, bleibt es bei der normalen Auswahl', () => {
    expect(begruessungsLage('pourover').neuePackung).toBeUndefined();
    expect(begruessungsLage(undefined).neuePackung).toBeUndefined();
  });

  it('mit dem ersten Shot auf der Packung ist sie nicht mehr neu', () => {
    bestand.shots = [...bestand.shots, shot('s3', 'decaf', 'd2', 'p-decaf', 'cappu', 0)];
    expect(begruessungsLage('cappu').neuePackung).toBeUndefined();
  });
});
