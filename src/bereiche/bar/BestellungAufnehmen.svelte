<script lang="ts">
  // Bestellung aufnehmen — E6 (Lastenheft E5+E6, 5.1, Artboard
  // `A-E6-Bestellung`). Ein Bildschirm, ein Nebenweg: Einstieg über „Für
  // mehrere“ im Startbildschirm. Für mich allein gibt es den Schnellweg.
  //
  //   Für wen?          Personen als Chips (feste Reihenfolge, F-35), „Ich“
  //                     vorausgewählt, „+ Person“ öffnet ein Blatt.
  //   Was trinkt Lena?  Getränke als Chips. Antippen fügt sofort eine
  //                     Position hinzu; der Chip zeigt, wie viele es für
  //                     diese Person sind („Cappuccino ×2“), ohne Snackbar (E7).
  //   Bestellt · 3      je Position Getränk (Serif), „für Lena · Bohne“, ×.
  //                     Entferntes lässt an seiner Stelle „Rückgängig“ stehen,
  //                     statt mit einer Snackbar die Liste zu verdecken (E7).
  //                     Antippen öffnet das Blatt mit Bohne, entkoffeiniert,
  //                     Extra Shot — Änderungen gelten sofort.
  //   unten fest        „Plan zeigen · 3 Getränke · ca. 5 Min“.
  //
  // Vorbelegung nach den bestehenden Regeln, nichts davon geändert (K12,
  // K25, 60/40-Tabelle): Koffein aus den letzten 20 Getränken der Person,
  // die Bohne nach der einen Regel aus vorschlag.ts. Wo die Tabelle
  // „fragen, ohne Vorbelegung“ sagt (40–60 %, oder noch nie bestellt), wird
  // nicht geraten: dann öffnet sich das Blatt zuerst, und die Position
  // entsteht erst mit der Antwort.
  //
  // Weggefallen (5.5): der Umschalter „Personen / Mengen“ und „für jemand
  // anderen“ als eigener Schritt.

  import { untrack } from 'svelte';
  import { bestand, schreiben, loeschen } from '../bestand.svelte';
  import { bohneFuer, getrunken } from '../vorschlag';
  import { neueId } from '../../daten/id';
  import { rangiereGetraenke, vorbelegung, vorbelegteAntwort } from '../../domain/ranking';
  import { bohnenSchnittmenge } from '../../domain/getraenk';
  import { mitPositionen } from '../../domain/bestellung';
  import { melden } from '../../muster/snackbar.svelte';
  import { tippen } from '../../muster/haptik.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import { untereAktion } from '../../muster/untereAktion';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Auswahlchips from '../../muster/Auswahlchips.svelte';
  import Auswahl from '../../muster/Auswahl.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Sheet from '../../muster/Sheet.svelte';
  import Feld from '../../muster/Feld.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import { planen, offenePositionen } from './bestellungPlanen';
  import type { Position } from '../../daten/schema';

  let { onZurueck, onWeiterZumPlan }: { onZurueck: () => void; onWeiterZumPlan: () => void } = $props();

  const bestellung = $derived(bestand.offeneBestellung());
  const positionen = $derived(
    bestellung ? bestellung.positionIds.map((id) => bestand.positionen.find((p) => p.id === id)).filter((p): p is Position => !!p) : [],
  );

  // ---- Für wen? -----------------------------------------------------------
  const ich = $derived(bestand.personen.find((p) => p.standard));
  const personen = $derived(bestand.personen.filter((p) => p.aktiv || p.standard));
  let wer = $state(untrack(() => bestand.personen.find((p) => p.standard)?.id ?? bestand.personen[0]?.id ?? ''));

  // ---- Wer bist du? (Nachzug 20.12.2026, Julian) --------------------------
  // Ohne „Ich“ gibt es nach der Bestellung keine Bewertungskarte (5.4). Beim
  // ersten „Für mehrere“ fragt die App deshalb einmal; ändern lässt es sich
  // unter Einstellungen → Personen („Das bin ich“).
  const werBistDuOffen = $derived(!ich);

  async function ichBin(personId: string) {
    const person = bestand.personen.find((p) => p.id === personId);
    if (!person) return;
    tippen();
    await schreiben('person', { ...person, standard: true });
    wer = person.id;
  }

  function personName(id: string | undefined): string {
    if (!id) return 'ohne Namen';
    if (id === ich?.id) return 'Ich';
    return bestand.personen.find((p) => p.id === id)?.vorname ?? 'unbekannt';
  }
  function fuerText(id: string | undefined): string {
    if (!id) return 'ohne Namen';
    return id === ich?.id ? 'für dich' : `für ${personName(id)}`;
  }
  const wasFrage = $derived(wer && wer !== ich?.id ? `Was trinkt ${personName(wer)}?` : 'Was trinkst du?');

  let personBlattOffen = $state(false);
  let personBlatt = $state<Sheet | undefined>();
  let neuerName = $state('');

  async function personAnlegen() {
    const vorname = neuerName.trim();
    if (!vorname) return;
    const neu = {
      id: neueId(),
      vorname,
      aktiv: true,
      // Neu angelegt, während „Wer bist du?“ offen ist: das ist man selbst.
      standard: !bestand.personen.some((p) => p.standard),
      favoriten: [],
      koffeinAnteil: 0,
      extraShotAnteil: 0,
    };
    await schreiben('person', neu);
    wer = neu.id;
    neuerName = '';
    personBlatt?.schliessen();
  }

  // ---- Was trinkt …? --------------------------------------------------------
  // Reihenfolge je Person einmal festgehalten: die Chips springen nicht,
  // während man bestellt (feste Position, F-35) — das Ranking zählt neue
  // Positionen sonst sofort mit.
  const reihenfolgeJePerson = new Map<string, string[]>();
  const getraenkeChips = $derived.by(() => {
    const aktive = bestand.getraenke.filter((g) => g.aktiv);
    let ids = reihenfolgeJePerson.get(wer);
    if (!ids || ids.length !== aktive.length) {
      ids = rangiereGetraenke(untrack(() => getrunken()), aktive, wer || undefined, Date.now()).map((g) => g.id);
      reihenfolgeJePerson.set(wer, ids);
    }
    return ids.map((id) => aktive.find((g) => g.id === id)).filter((g): g is NonNullable<typeof g> => !!g);
  });

  type Koffein = 'normal' | 'entkoffeiniert';

  function koffeinVorschlag(personId: string): Koffein | undefined {
    const eigene = getrunken().filter((g) => g.personId === personId);
    const antwort = vorbelegteAntwort(vorbelegung(eigene.map((p) => p.koffein === 'entkoffeiniert')));
    return antwort === undefined ? undefined : antwort ? 'entkoffeiniert' : 'normal';
  }

  function bohnenFuer(getraenkId: string, koffein: Koffein) {
    const g = bestand.getraenke.find((x) => x.id === getraenkId);
    return g ? bohnenSchnittmenge(bestand.kaffees, g.zubereitung, koffein) : [];
  }

  /** Wie überall die zuletzt für dieses Getränk genutzte Bohne; sonst die einzige passende. */
  function bohnenVorschlag(getraenkId: string, koffein: Koffein, personId: string): string | undefined {
    const passend = new Set(bohnenFuer(getraenkId, koffein).map((k) => k.id));
    return bohneFuer(getraenkId, personId, passend) ?? (passend.size === 1 ? [...passend][0] : undefined);
  }

  let fehler = $state('');

  async function positionSchreiben(neu: Position) {
    await schreiben('position', neu);
    // Audit F-24: die erste Position legt die Bestellung an.
    await schreiben('bestellung', mitPositionen(bestand.offeneBestellung(), [neu.id], { id: neueId(), ts: Date.now() }));
    entfernt = undefined;
    tippen();
  }

  /** Wie oft die gewählte Person dieses Getränk schon in der Bestellung hat. */
  function anzahlFuerWer(getraenkId: string): number {
    return positionen.filter((p) => p.getraenkId === getraenkId && p.personId === wer).length;
  }

  async function getraenkAntippen(getraenkId: string) {
    fehler = '';
    if (!wer) {
      fehler = 'Erst eine Person anlegen.';
      return;
    }
    const koffein = koffeinVorschlag(wer);
    const kaffeeId = koffein ? bohnenVorschlag(getraenkId, koffein, wer) : undefined;
    if (koffein && kaffeeId) {
      try {
        await positionSchreiben({ id: neueId(), personId: wer, getraenkId, kaffeeId, koffein, modifikatoren: [], ts: Date.now() });
      } catch (e) {
        fehler = e instanceof Error ? e.message : String(e);
      }
      return;
    }
    // Nicht raten (K25, mittlere Zeile): erst fragen, dann hinzufügen.
    entwurf = { personId: wer, getraenkId, koffein, kaffeeId, extraShot: false };
    blattPositionId = undefined;
    blattOffen = true;
  }

  // ---- Bestellt -------------------------------------------------------------
  /** Zuletzt entfernt — bleibt mit „Rückgängig“ an seiner Stelle in der Liste, bis zur nächsten Änderung. */
  let entfernt = $state.raw<{ pos: Position; stelle: number; bestellung: NonNullable<typeof bestellung> } | undefined>(undefined);
  const eintraege = $derived.by(() => {
    const liste = positionen.map((pos) => ({ id: pos.id, pos, weg: false }));
    if (entfernt && !positionen.some((p) => p.id === entfernt!.pos.id)) liste.splice(entfernt.stelle, 0, { id: entfernt.pos.id, pos: entfernt.pos, weg: true });
    return liste;
  });
  function getraenkNameVon(pos: Position): string {
    return bestand.getraenke.find((g) => g.id === pos.getraenkId)?.name ?? 'Getränk';
  }

  async function positionAusBestellungNehmen(positionId: string) {
    const b = bestand.offeneBestellung();
    const pos = bestand.positionen.find((p) => p.id === positionId);
    if (!pos) return;
    await loeschen('position', positionId);
    // Steckt die Position in einem noch nicht abgehakten Durchgang, verlässt
    // sie ihn; ein leerer Durchgang fällt weg. „Plan zeigen“ plant danach neu.
    const d = pos.durchgangId ? bestand.durchgaenge.find((x) => x.id === pos.durchgangId) : undefined;
    let durchgangIds = b?.durchgangIds ?? [];
    if (d && !d.erledigt) {
      const rest = d.positionIds.filter((id) => id !== positionId);
      if (rest.length === 0) {
        await loeschen('durchgang', d.id);
        durchgangIds = durchgangIds.filter((id) => id !== d.id);
      } else {
        await schreiben('durchgang', { ...d, positionIds: rest });
      }
    }
    if (!b) return;
    const uebrig = b.positionIds.filter((id) => id !== positionId);
    // Audit F-24, Gegenrichtung: ohne Position und ohne Durchgang keine Bestellung.
    if (uebrig.length === 0 && durchgangIds.length === 0) await loeschen('bestellung', b.id);
    else await schreiben('bestellung', { ...b, positionIds: uebrig, durchgangIds });
  }

  async function positionEntfernen(pos: Position) {
    fehler = '';
    if (!bestellung) return;
    const merke = { pos: { ...pos }, stelle: bestellung.positionIds.indexOf(pos.id), bestellung: { ...bestellung } };
    try {
      await positionAusBestellungNehmen(pos.id);
      entfernt = merke;
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  async function entfernenZuruecknehmen() {
    const e = entfernt;
    if (!e) return;
    fehler = '';
    try {
      const { durchgangId: _d, ...ohne } = e.pos;
      await schreiben('position', ohne);
      const offen = bestand.offeneBestellung();
      const ids = [...(offen?.positionIds ?? [])];
      ids.splice(e.stelle, 0, e.pos.id);
      await schreiben('bestellung', offen ? { ...offen, positionIds: ids } : { ...e.bestellung, positionIds: ids, durchgangIds: [] });
      entfernt = undefined;
    } catch (err) {
      fehler = err instanceof Error ? err.message : String(err);
    }
  }

  function istAbgehakt(pos: Position): boolean {
    return !!pos.durchgangId && !!bestand.durchgaenge.find((d) => d.id === pos.durchgangId)?.erledigt;
  }

  // ---- Blatt einer Position ---------------------------------------------------
  interface Entwurf {
    personId: string;
    getraenkId: string;
    koffein?: Koffein;
    kaffeeId?: string;
    extraShot: boolean;
  }
  let blattOffen = $state(false);
  let blatt = $state<Sheet | undefined>();
  /** Bestehende Position (Änderungen gelten sofort) oder neue (Entwurf, erst mit „Hinzufügen“). */
  let blattPositionId = $state<string | undefined>(undefined);
  let entwurf = $state<Entwurf | undefined>(undefined);

  const blattPosition = $derived(blattPositionId ? bestand.positionen.find((p) => p.id === blattPositionId) : undefined);
  const blattDaten = $derived.by((): Entwurf | undefined => {
    if (blattPosition)
      return {
        personId: blattPosition.personId ?? '',
        getraenkId: blattPosition.getraenkId,
        koffein: blattPosition.koffein,
        kaffeeId: blattPosition.kaffeeId,
        extraShot: blattPosition.modifikatoren.includes('extra-shot'),
      };
    return entwurf;
  });
  const blattGetraenk = $derived(blattDaten ? bestand.getraenke.find((g) => g.id === blattDaten.getraenkId) : undefined);
  const blattTitel = $derived(blattGetraenk ? `${blattGetraenk.name} ${fuerText(blattDaten?.personId)}` : 'Getränk');
  const blattBohnen = $derived(blattDaten?.koffein ? bohnenFuer(blattDaten.getraenkId, blattDaten.koffein) : []);
  const blattGesperrt = $derived(blattPosition ? istAbgehakt(blattPosition) : false);

  function positionOeffnen(pos: Position) {
    entwurf = undefined;
    blattPositionId = pos.id;
    blattOffen = true;
  }

  async function blattAendern(aenderung: Partial<Entwurf>) {
    if (blattGesperrt) return;
    if (!blattPosition) {
      if (entwurf) entwurf = { ...entwurf, ...aenderung };
      return;
    }
    const neu = { ...blattDaten!, ...aenderung };
    if (!neu.koffein) return;
    // Koffein gewechselt und die Bohne passt nicht mehr: die naheliegende.
    if (!bohnenFuer(neu.getraenkId, neu.koffein).some((k) => k.id === neu.kaffeeId)) {
      const vorschlag = bohnenVorschlag(neu.getraenkId, neu.koffein, neu.personId);
      if (!vorschlag) {
        fehler = 'Keine passende Bohne aktiv.';
        return;
      }
      neu.kaffeeId = vorschlag;
    }
    await schreiben('position', {
      ...blattPosition,
      koffein: neu.koffein,
      kaffeeId: neu.kaffeeId!,
      modifikatoren: neu.extraShot ? ['extra-shot'] : [],
    });
  }

  async function entwurfHinzufuegen() {
    const e = entwurf;
    if (!e?.koffein || !e.kaffeeId) return;
    try {
      await positionSchreiben({
        id: neueId(),
        personId: e.personId,
        getraenkId: e.getraenkId,
        kaffeeId: e.kaffeeId,
        koffein: e.koffein,
        modifikatoren: e.extraShot ? ['extra-shot'] : [],
        ts: Date.now(),
      });
      entwurf = undefined;
      blatt?.schliessen();
    } catch (err) {
      fehler = err instanceof Error ? err.message : String(err);
    }
  }

  // ---- Unten fest: Plan zeigen ------------------------------------------------
  const offen = $derived(bestellung ? offenePositionen(bestellung) : []);
  const dauerMin = $derived.by(() => {
    if (offen.length === 0) return 0;
    const planung = planen(offen);
    // Ohne planbaren Durchgang keine Dauer — „ca. 1 Min“ für nichts wäre falsch.
    return planung.durchgaenge.length > 0 ? Math.max(1, Math.ceil(planung.dauerSekunden / 60)) : 0;
  });
  const planText = $derived.by(() => {
    const n = positionen.length;
    if (n === 0) return 'Plan zeigen';
    const getraenke = n === 1 ? '1 Getränk' : `${n} Getränke`;
    return dauerMin > 0 ? `Plan zeigen · ${getraenke} · ca. ${dauerMin} Min` : `Plan zeigen · ${getraenke}`;
  });

  // ---- Verwerfen mit Rückgängig (5.3) -----------------------------------------
  async function verwerfen() {
    const b = bestellung;
    if (!b) {
      onZurueck();
      return;
    }
    tippen();
    await schreiben('bestellung', { ...b, status: 'abgebrochen' });
    melden({ text: 'Bestellung verworfen', rueckgaengig: () => void schreiben('bestellung', b) });
    onZurueck();
  }
</script>

<Kopfzeile titel="Bestellung" {onZurueck} pille={bestellung ? { label: 'Verwerfen', onKlick: () => void verwerfen() } : undefined} />

{#if werBistDuOffen}
<section class="abschnitt">
  <h2>Wer bist du?</h2>
  <p class="leer">Einmal, damit die App weiß, welches Getränk deins ist. Ändern geht unter Einstellungen → Personen.</p>
  <div class="personen">
    <Auswahlchips name="Wer bist du?" optionen={personen.map((p) => ({ wert: p.id, label: p.vorname }))} gewaehlt={[]} onWahl={(w) => { if (w[0]) void ichBin(w[0]); }} />
    <button type="button" class="person-neu druck" onclick={() => (personBlattOffen = true)}>+ Person</button>
  </div>
</section>
{:else}
<section class="abschnitt">
  <h2>Für wen?</h2>
  <div class="personen">
    <Auswahlchips
      name="Für wen?"
      optionen={personen.map((p) => ({ wert: p.id, label: p.id === ich?.id ? 'Ich' : p.vorname }))}
      gewaehlt={wer ? [wer] : []}
      pflicht
      onWahl={(w) => (wer = w[0] ?? wer)}
    />
    <button type="button" class="person-neu druck" onclick={() => (personBlattOffen = true)}>+ Person</button>
  </div>
</section>

<section class="abschnitt">
  <h2>{wasFrage}</h2>
  <div class="getraenke" role="group" aria-label={wasFrage}>
    {#each getraenkeChips as g (g.id)}
      {@const anzahl = anzahlFuerWer(g.id)}
      <button type="button" class="getraenk druck" class:gezaehlt={anzahl > 0} onclick={() => void getraenkAntippen(g.id)}>
        {g.name}{#if anzahl > 0}<span class="anzahl">×{anzahl}</span>{/if}
      </button>
    {/each}
  </div>
  {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
</section>

<section class="abschnitt">
  <h2>Bestellt · {positionen.length === 1 ? '1 Getränk' : `${positionen.length} Getränke`}</h2>
  {#if eintraege.length === 0}
    <p class="leer">Noch nichts. Tipp eine Person und ein Getränk an.</p>
  {:else}
    <Blattliste>
      {#each eintraege as { id, pos, weg } (id)}
        {#if weg}
          <div class="position weg" role="status">
            <span class="weg-text">{getraenkNameVon(pos)} entfernt</span>
            <Knopf stufe="still" onKlick={() => void entfernenZuruecknehmen()}>Rückgängig</Knopf>
          </div>
        {:else}
          <div class="position">
            <button type="button" class="position-haupt" onclick={() => positionOeffnen(pos)}>
              <span class="position-name">{getraenkNameVon(pos)}</span>
              <span class="position-meta">
                {fuerText(pos.personId)} · {bestand.kaffees.find((k) => k.id === pos.kaffeeId)?.name ?? 'Bohne'}{pos.koffein === 'entkoffeiniert' ? ' · entkoffeiniert' : ''}{pos.modifikatoren.includes('extra-shot') ? ' · Extra Shot' : ''}{istAbgehakt(pos) ? ' · fertig' : ''}
              </span>
            </button>
            <button type="button" class="entfernen druck" aria-label={`${getraenkNameVon(pos)} ${fuerText(pos.personId)} entfernen`} onclick={() => void positionEntfernen(pos)}>
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke-linecap="round" /></svg>
            </button>
          </div>
        {/if}
      {/each}
    </Blattliste>
  {/if}
</section>


<div class="unten" use:untereAktion>
  <Knopf stufe="primaer" deaktiviert={positionen.length === 0} onKlick={onWeiterZumPlan}>{planText}</Knopf>
</div>
{/if}

<Sheet bind:this={personBlatt} bind:offen={personBlattOffen} titel="Person anlegen">
  <Feld label="Vorname" modus="formular" bind:wert={neuerName} autocapitalize="words" onEnter={() => void personAnlegen()} />
  <div class="blatt-knopf">
    <Knopf stufe="primaer" deaktiviert={!neuerName.trim()} onKlick={() => void personAnlegen()}>Anlegen</Knopf>
  </div>
</Sheet>

<Sheet bind:this={blatt} bind:offen={blattOffen} titel={blattTitel} fertigText={blattPosition ? 'Fertig' : 'Abbrechen'} onGeschlossen={() => (entwurf = undefined)}>
  {#if blattDaten && blattGetraenk}
    {#if blattGesperrt}
      <p class="hinweis">Schon abgehakt — der Bezug ist gemacht.</p>
    {/if}
    <div class="blatt-felder">
      <Blattliste>
        <Schalter
          label="Entkoffeiniert"
          an={blattDaten.koffein === 'entkoffeiniert'}
          meta={blattDaten.koffein === undefined ? 'noch offen — bitte wählen' : undefined}
          deaktiviert={blattGesperrt}
          onWahl={(a) => void blattAendern({ koffein: a ? 'entkoffeiniert' : 'normal', ...(blattPosition ? {} : { kaffeeId: undefined }) })}
        />
        {#if blattGetraenk.extraShotMoeglich}
          <Schalter label="Extra Shot" an={blattDaten.extraShot} deaktiviert={blattGesperrt} onWahl={(a) => void blattAendern({ extraShot: a })} />
        {/if}
      </Blattliste>
      {#if !blattPosition && blattDaten.koffein === undefined}
        <div class="koffein-wahl">
          <Auswahlchips
            name="Koffein"
            optionen={[{ wert: 'normal', label: 'Mit Koffein' }, { wert: 'entkoffeiniert', label: 'Entkoffeiniert' }]}
            gewaehlt={[]}
            onWahl={(w) => {
              const k = w[0] as Koffein | undefined;
              if (k) void blattAendern({ koffein: k, kaffeeId: bohnenVorschlag(blattDaten!.getraenkId, k, blattDaten!.personId) });
            }}
          />
        </div>
      {/if}
      {#if blattDaten.koffein}
        <Auswahl
          label="Bohne"
          titel="Bohne"
          optionen={blattBohnen.map((k) => ({ wert: k.id, label: k.name }))}
          wert={blattDaten.kaffeeId ?? ''}
          deaktiviert={blattGesperrt}
          fehler={blattBohnen.length === 0 ? 'Keine passende Bohne aktiv.' : undefined}
          onWahl={(w) => void blattAendern({ kaffeeId: w })}
        />
      {/if}
    </div>
    {#if !blattPosition}
      <div class="blatt-knopf">
        <Knopf stufe="primaer" deaktiviert={!blattDaten.koffein || !blattDaten.kaffeeId} onKlick={() => void entwurfHinzufuegen()}>Hinzufügen</Knopf>
      </div>
    {/if}
  {/if}
</Sheet>

<style>
  .abschnitt {
    margin-bottom: var(--r5);
  }
  h2 {
    margin-top: 0;
  }
  .personen {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--chip-abstand);
  }
  .person-neu,
  .getraenk {
    min-height: var(--chip-hoehe);
    padding: 0 var(--r4);
    border-radius: var(--r-pille);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    cursor: pointer;
  }
  .person-neu {
    border: 1px dashed var(--feldrand);
    background: transparent;
    color: var(--akzent);
  }
  .getraenke {
    display: flex;
    flex-wrap: wrap;
    gap: var(--chip-abstand);
  }
  .getraenk {
    border: 1px solid var(--feldrand);
    background: var(--blatt);
    color: var(--tinte);
  }
  /* Die Anzahl nimmt sich ihren Platz aus dem Polster: der Chip wird nicht
     breiter, und keiner springt unter dem Finger weg (F-35). */
  .getraenk.gezaehlt {
    padding: 0 calc(var(--r4) - 0.5625rem);
    background: var(--akzent-flaeche);
  }
  .anzahl {
    display: inline-block;
    min-width: 1.125rem;
    text-align: right;
    font-size: var(--fs-klein);
    font-weight: var(--gw-stark);
    color: var(--akzent);
  }
  .getraenk:active,
  .person-neu:active {
    background: var(--gedrueckt);
  }
  .leer,
  .hinweis {
    font-size: var(--fs-neben);
    color: var(--gedaempft);
    margin: 0 0 var(--r3);
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-neben);
    margin: var(--r2) 0 0;
  }
  .position {
    display: flex;
    align-items: center;
    gap: var(--r2);
    min-height: var(--zeile);
  }
  .weg {
    justify-content: space-between;
  }
  .weg-text {
    min-width: 0;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .position-haupt {
    flex: 1;
    min-width: 0;
    min-height: var(--zeile);
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: var(--r2) 0;
    border: none;
    background: transparent;
    color: var(--tinte);
    font-family: var(--schrift-sans);
    text-align: left;
    cursor: pointer;
  }
  .position-name {
    font-family: var(--schrift-serif);
    font-size: var(--fs-name);
    font-weight: var(--gw-name);
    line-height: 1.25;
  }
  .position-meta {
    overflow-wrap: anywhere;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .entfernen {
    flex: none;
    width: var(--tap);
    height: var(--tap);
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--gedaempft);
    cursor: pointer;
  }
  .entfernen svg {
    width: 18px;
    height: 18px;
  }
  /* Unten fest: klebt an der Unterkante des Inhalts (Rahmen.svelte), wie die
     Bestätigung im Übungsmodus — der Knopf ist immer im Daumenbereich. */
  .unten {
    position: sticky;
    /* Bis an die Leiste: das Polster von .inhalt ließe sonst die Liste
       unter dem Knopf durchscheinen. */
    bottom: calc(-1 * var(--r4));
    z-index: 1;
    display: flex;
    flex-direction: column;
    margin: 0 calc(-1 * var(--seitenrand)) calc(-1 * var(--r4));
    padding: var(--r3) var(--seitenrand) var(--r4);
    background: var(--grund);
  }
  .blatt-felder {
    display: flex;
    flex-direction: column;
    gap: var(--r4);
  }
  .koffein-wahl {
    padding: 0 var(--r1);
  }
  .blatt-knopf {
    display: flex;
    flex-direction: column;
    margin-top: var(--r4);
  }
</style>
