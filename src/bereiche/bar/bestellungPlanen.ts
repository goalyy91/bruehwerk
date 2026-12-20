/**
 * Planen einer Bestellung — E6 (Lastenheft E5+E6, 5.1 und 5.2). Vorher
 * stand diese Rechnung im Plan-Bildschirm; jetzt brauchen sie zwei Stellen:
 * die Aufnahme („Plan zeigen · 3 Getränke · ca. 5 Min“) und der Plan.
 *
 * Gerechnet wird mit dem, was schon da ist (domain/plan.ts für die
 * Bündelung, domain/ablauf.ts für Reihenfolge und Dauer). Nichts davon
 * erscheint als Ansage (K47, K48) — Verschnitt und Dauer sind Zahlen.
 */
import { bestand, schreiben, loeschen, chargeStatusAktualisieren } from '../bestand.svelte';
import { neueId } from '../../daten/id';
import { planeBezuege, type Position as PlanPosition, type Durchgang as PlanDurchgang } from '../../domain/plan';
import { geschaetzteDauer, reihenfolge, type SetupNutzung } from '../../domain/ablauf';
import type { Bestellung, Durchgang, Position } from '../../daten/schema';

export interface Planung {
  /** Geordnete Durchgänge (lange Pole zuerst, K-Reihenfolge aus ablauf.ts). */
  readonly durchgaenge: readonly PlanDurchgang[];
  readonly dauerSekunden: number;
  readonly verschnittGramm: number;
  /** Positionen, die sich nicht planen lassen, mit Grund (kein Rezept, keine Packung). */
  readonly unplanbar: readonly { readonly position: Position; readonly grund: string }[];
}

function kaffeeName(id: string): string {
  return bestand.kaffees.find((k) => k.id === id)?.name ?? 'unbekannt';
}

/** Plant die gegebenen Positionen; schreibt nichts. */
export function planen(positionen: readonly Position[]): Planung {
  const planbare: PlanPosition[] = [];
  const unplanbar: { position: Position; grund: string }[] = [];
  for (const pos of positionen) {
    const getraenk = bestand.getraenke.find((g) => g.id === pos.getraenkId);
    if (!getraenk) {
      unplanbar.push({ position: pos, grund: 'Getränk nicht gefunden' });
      continue;
    }
    const profil = bestand.profilFuerZubereitung(pos.kaffeeId, getraenk.zubereitung);
    if (!profil) {
      unplanbar.push({ position: pos, grund: `${kaffeeName(pos.kaffeeId)} hat noch kein Rezept dafür — unter „Kaffees“ eines anlegen` });
      continue;
    }
    const kaffee = bestand.kaffees.find((k) => k.id === pos.kaffeeId);
    if (!kaffee?.aktuelleChargeId) {
      unplanbar.push({ position: pos, grund: `${kaffeeName(pos.kaffeeId)} hat keine offene Packung mehr — unter „Kaffees“ eine neue anlegen oder im Blatt eine andere Bohne wählen` });
      continue;
    }
    planbare.push({
      id: pos.id,
      getraenkId: pos.getraenkId,
      kaffeeId: pos.kaffeeId,
      profilId: profil.id,
      anteilBezug: getraenk.basis.anteilBezug,
      modifikatoren: pos.modifikatoren,
    });
  }

  const inputProProfil = new Map(bestand.profile.map((p) => [p.id, p.ziel.input]));
  const plan = planeBezuege(planbare, inputProProfil);

  const eingabe = plan.durchgaenge.map((d, i) => {
    const profil = bestand.profile.find((p) => p.id === d.profilId);
    const bruehgeraet = profil ? bestand.bruehgeraetVonProfil(profil) : undefined;
    const empfindlichkeit = Math.max(
      0,
      ...d.positionIds.map((id) => {
        const pos = positionen.find((p) => p.id === id);
        return bestand.getraenke.find((g) => g.id === pos?.getraenkId)?.empfindlichkeit ?? 0;
      }),
    );
    return { id: `${d.kaffeeId}|${d.profilId}|${i}`, bruehgeraetTyp: bruehgeraet?.typ ?? 'espresso', setupId: profil?.setupId ?? '', empfindlichkeit, durchgang: d };
  });
  const geordnet = reihenfolge(eingabe);

  const zaehler = new Map<string, number>();
  for (const e of eingabe) zaehler.set(e.setupId, (zaehler.get(e.setupId) ?? 0) + 1);
  const nutzung: SetupNutzung[] = [...zaehler.entries()].map(([setupId, anzahlDurchgaenge]) => ({ setupId, anzahlDurchgaenge }));
  const ablaufProSetup = new Map(bestand.setups.map((s) => [s.id, bestand.ablaufVon(s.ablaufId) ?? { schritte: [], buendel: [] }]));

  return {
    durchgaenge: geordnet.map((e) => e.durchgang),
    dauerSekunden: geschaetzteDauer(nutzung, ablaufProSetup),
    verschnittGramm: plan.verschnittGramm,
    unplanbar,
  };
}

/** Die Positionen einer Bestellung, in Aufnahme-Reihenfolge. */
export function positionenVon(bestellung: Pick<Bestellung, 'positionIds'>): Position[] {
  return bestellung.positionIds.map((id) => bestand.positionen.find((p) => p.id === id)).filter((p): p is Position => !!p);
}

/** Durchgänge einer Bestellung, in Plan-Reihenfolge. */
export function durchgaengeVon(bestellung: Pick<Bestellung, 'durchgangIds'>): Durchgang[] {
  return bestellung.durchgangIds.map((id) => bestand.durchgaenge.find((d) => d.id === id)).filter((d): d is Durchgang => !!d);
}

/** Was noch zu planen ist: alles, was nicht in einem abgehakten Durchgang steckt. */
export function offenePositionen(bestellung: Pick<Bestellung, 'positionIds'>): Position[] {
  return positionenVon(bestellung).filter((p) => !p.durchgangId || !bestand.durchgaenge.find((d) => d.id === p.durchgangId)?.erledigt);
}

/**
 * „Plan zeigen“: plant alles, was noch nicht abgehakt ist, neu und schreibt
 * die Durchgänge. Abgehakte Durchgänge bleiben, wie sie sind (K49: kommt
 * mitten in der Bestellung etwas dazu, wird nur das Neue geplant — hier
 * zusätzlich alles noch nicht Begonnene, damit zwei halbe Cappuccini aus
 * zwei Runden doch in einen Bezug finden).
 */
export async function durchgaengeSchreiben(bestellung: Bestellung): Promise<Bestellung> {
  const alte = durchgaengeVon(bestellung);
  const erledigte = alte.filter((d) => d.erledigt);
  for (const d of alte.filter((x) => !x.erledigt)) await loeschen('durchgang', d.id);

  const offen = offenePositionen(bestellung).map((p) => ({ ...p, durchgangId: undefined }));
  const planung = planen(offen);
  const neueIds: string[] = [];
  const idJeIndex = new Map<number, string>();
  for (const [i, d] of planung.durchgaenge.entries()) {
    const profil = bestand.profile.find((p) => p.id === d.profilId);
    const setup = profil ? bestand.setups.find((s) => s.id === profil.setupId) : undefined;
    // Audit F-03: Rotation vor dem Festlegen der Packung.
    if (profil) await chargeStatusAktualisieren(d.kaffeeId, profil.ziel.input);
    const kaffee = bestand.kaffees.find((k) => k.id === d.kaffeeId);
    if (!profil || !setup || !kaffee?.aktuelleChargeId) continue;
    const neu: Durchgang = {
      id: neueId(),
      geraetId: setup.bruehgeraetId,
      kaffeeId: d.kaffeeId,
      chargeId: kaffee.aktuelleChargeId,
      profilId: d.profilId,
      positionIds: [...d.positionIds],
      urteilGemeinsam: true,
      erledigt: false,
    };
    await schreiben('durchgang', neu);
    neueIds.push(neu.id);
    idJeIndex.set(i, neu.id);
  }
  // Positionen neu zuordnen (auch die, deren Durchgang eben gelöscht wurde).
  for (const pos of offen) {
    const id = idJeIndex.get(planung.durchgaenge.findIndex((d) => d.positionIds.includes(pos.id)));
    const { durchgangId: _alt, ...ohne } = pos;
    await schreiben('position', id ? { ...ohne, durchgangId: id } : ohne);
  }
  const gesamt = planen(positionenVon(bestellung));
  const aktualisiert: Bestellung = {
    ...bestellung,
    durchgangIds: [...erledigte.map((d) => d.id), ...neueIds],
    dauerGeschaetzt: gesamt.dauerSekunden,
    verschnitt: gesamt.verschnittGramm,
  };
  await schreiben('bestellung', aktualisiert);
  return aktualisiert;
}
