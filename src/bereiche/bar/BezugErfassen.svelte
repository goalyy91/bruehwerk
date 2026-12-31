<script lang="ts">
  // Werte je Bezug im Plan erfassen (E5c, Julian 20.12.2026: „Je Bezug Werte
  // erfassen können, nicht nur abhaken“).
  //
  // Vorausgefüllt aus dem Rezept, bzw. aus dem schon gebuchten Shot dieses
  // Bezugs. Gespeichert wird am Shot des Bezugs (Durchgang.shotId); gibt es
  // noch keinen, legt „Speichern“ ihn an und hakt den Bezug damit ab.
  // Was man nicht angefasst hat, bleibt „vorausgefüllt“ — wie in der
  // Shot-Erfassung, damit ein Rezeptwert nie als Messung gilt.
  //
  // Das Urteil bleibt offen (K57/K58: kein Urteil während der Bestellung).
  // Bewertet wird in der Historie, das eigene Getränk über die Karte im
  // Startbildschirm.
  import { untrack } from 'svelte';
  import { bestand, schreiben } from '../bestand.svelte';
  import { shotMitRezeptwerten } from '../shotAktionen';
  import { aufStufe, naechsteStufe } from '../../domain/mahlskala';
  import { mahlLabel, mahlStellen } from '../../domain/rezept';
  import Sheet from '../../muster/Sheet.svelte';
  import Stepper from '../../muster/Stepper.svelte';
  import Knopf from '../../muster/Knopf.svelte';
  import type { Durchgang, ZielWerte } from '../../daten/schema';

  let {
    durchgang,
    titel,
    offen = $bindable(false),
    onGespeichert,
  }: { durchgang: Durchgang; titel: string; offen?: boolean; onGespeichert?: (text: string) => void } = $props();

  const profil = $derived(bestand.profile.find((p) => p.id === durchgang.profilId));
  const muehle = $derived(profil ? bestand.muehleVonProfil(profil) : undefined);
  const bruehgeraet = $derived(profil ? bestand.bruehgeraetVonProfil(profil) : undefined);
  const shot = $derived(durchgang.shotId ? bestand.shots.find((s) => s.id === durchgang.shotId) : undefined);

  type Gemessen = 'output' | 'pre' | 'zeit';
  type Feldname = keyof Pick<ZielWerte, 'input' | 'mg' | 'temperatur' | 'output' | 'pre' | 'zeit'>;

  function start(): ZielWerte | undefined {
    if (shot) return { ...shot.ist };
    if (!profil) return undefined;
    const z = profil.ziel;
    return { input: z.input, mg: z.mg, rpm: z.rpm, kt: z.kt, temperatur: z.temperatur, output: z.output, pre: z.pre, zeit: z.zeit };
  }
  let entwurf = $state<ZielWerte | undefined>(untrack(start));
  let beruehrt = $state<Partial<Record<Feldname, boolean>>>({});
  let fehler = $state('');
  let blatt = $state<Sheet | undefined>();

  function setzen(feld: Feldname, wert: number | null) {
    if (!entwurf) return;
    beruehrt[feld] = true;
    if (feld === 'pre') entwurf.pre = wert ?? undefined;
    else if (wert !== null) entwurf[feld] = wert;
  }

  const zeitLabel = $derived(bruehgeraet?.fuehrungswert === 'durchlaufzeit' ? 'Durchlaufzeit' : 'Zeit');

  async function speichern() {
    if (!entwurf || !profil) return;
    fehler = '';
    try {
      const werte = $state.snapshot(entwurf);
      let basis = shot;
      if (!basis) {
        const portionen = Math.min(3, Math.max(1, durchgang.positionIds.length)) as 1 | 2 | 3;
        const neu = await shotMitRezeptwerten(profil, 'offen', { chargeId: durchgang.chargeId, portionen, durchgangId: durchgang.id });
        if (neu === 'keineCharge') {
          fehler = 'Zu dieser Bohne gibt es keine Packung.';
          return;
        }
        basis = neu;
        await schreiben('durchgang', { ...durchgang, shotId: neu.id, erledigt: true });
      }
      const bisher = (basis.vorausgefuellt ?? []) as Gemessen[];
      const vorausgefuellt = bisher.filter((f) => !beruehrt[f]);
      await schreiben('shot', {
        ...basis,
        ist: { ...basis.ist, ...werte },
        vorausgefuellt,
      });
      onGespeichert?.(`${titel} · Werte gespeichert`);
      blatt?.schliessen();
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<Sheet bind:this={blatt} bind:offen titel={titel} fertigText="Abbrechen">
  {#if entwurf}
    <div class="inhalt">
      <p class="erklaerung">Vorausgefüllt aus dem Rezept. Ändere, was du gemessen hast — bewertet wird später.</p>
      <div class="stepper-liste">
        <div class="wert-zeile">
          <span class="wert-label" aria-hidden="true">Output</span>
          <Stepper label="Output" wert={entwurf.output} schritt={0.1} stellen={1} min={0} einheit="g" onAendern={(w) => setzen('output', w)} />
        </div>
        {#if entwurf.pre !== undefined || bruehgeraet?.typ === 'espresso'}
          <div class="wert-zeile">
            <span class="wert-label" aria-hidden="true">Preinfusion</span>
            <Stepper label="Preinfusion" wert={entwurf.pre ?? null} schritt={1} stellen={0} min={0} einheit="s" onAendern={(w) => setzen('pre', w)} />
          </div>
        {/if}
        <div class="wert-zeile">
          <span class="wert-label" aria-hidden="true">{zeitLabel}</span>
          <Stepper label={zeitLabel} wert={entwurf.zeit} schritt={1} stellen={0} min={0} einheit="s" onAendern={(w) => setzen('zeit', w)} />
        </div>
        <div class="wert-zeile">
          <span class="wert-label" aria-hidden="true">Input</span>
          <Stepper label="Input" wert={entwurf.input} schritt={0.1} stellen={1} min={0.1} einheit="g" onAendern={(w) => setzen('input', w)} />
        </div>
        <div class="wert-zeile">
          <span class="wert-label" aria-hidden="true">{mahlLabel(muehle?.skala.typ)}</span>
          <Stepper
            label={mahlLabel(muehle?.skala.typ)}
            wert={entwurf.mg}
            schritt={muehle?.skala.schritt ?? 1}
            stellen={mahlStellen(muehle?.skala)}
            min={muehle?.skala.min}
            max={muehle?.skala.max}
            weiter={(w, r) => naechsteStufe(w, r, muehle?.skala)}
            runden={(w) => aufStufe(w, muehle?.skala)}
            onAendern={(w) => setzen('mg', w)}
          />
        </div>
        {#if bruehgeraet?.typ === 'pourover'}
          <div class="wert-zeile">
            <span class="wert-label" aria-hidden="true">Temperatur</span>
            <Stepper label="Temperatur" wert={entwurf.temperatur ?? null} schritt={1} stellen={0} min={0} max={100} startwert={94} einheit="°C" onAendern={(w) => setzen('temperatur', w)} />
          </div>
        {/if}
      </div>
      {#if fehler}<p class="fehler" role="alert">Nicht gespeichert: {fehler}</p>{/if}
      <div class="knopf">
        <Knopf stufe="primaer" onKlick={() => void speichern()}>Speichern</Knopf>
      </div>
    </div>
  {:else}
    <p class="erklaerung">Zu diesem Bezug fehlt das Rezept.</p>
  {/if}
</Sheet>

<style>
  .inhalt {
    display: flex;
    flex-direction: column;
    gap: var(--r4);
  }
  .erklaerung {
    margin: 0;
    font-size: var(--fs-neben);
    color: var(--gedaempft);
  }
  .stepper-liste {
    display: flex;
    flex-direction: column;
    gap: var(--r3);
  }
  .wert-zeile {
    display: grid;
    grid-template-columns: 7.5em 1fr;
    align-items: center;
    gap: var(--r3);
  }
  .wert-label {
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    color: var(--satz);
  }
  .fehler {
    margin: 0;
    color: var(--kritisch);
    font-size: var(--fs-neben);
  }
  .knopf {
    display: flex;
    flex-direction: column;
  }
</style>
