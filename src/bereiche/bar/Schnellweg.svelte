<script lang="ts">
  // Schnellweg (Fastway, Etappe 9 Block A; seit E5 aus Bar.svelte
  // herausgelöst, weil beide Startbildschirme ihn brauchen): ein Getränk
  // antippen springt direkt in die Shot-Erfassung, mit der zuletzt für
  // dieses Getränk genommenen Bohne, ohne Rückfrage.
  //
  // Koffein- und Bohnenfrage sind Rückfall, kein Normalfall: sie greifen
  // nur, wenn für dieses Getränk noch nie eine Bohne verwendet wurde
  // (Backlog 2026-09-14, bewusster Bruch zu K45/K46 für diesen Fall). Die
  // Koffeinfrage folgt der 60/40-Tabelle (K25): bei 50/50 ohne Vorbelegung.
  import { bestand } from '../bestand.svelte';
  import { vorbelegung } from '../../domain/ranking';
  import { bohnenSchnittmenge } from '../../domain/getraenk';
  import { insBildRuecken } from '../../muster/insBildRuecken';
  import VorbelegteFrage from '../../muster/VorbelegteFrage.svelte';
  import Einzelauswahl from '../../muster/Einzelauswahl.svelte';

  let { onOeffnenShot }: { onOeffnenShot: (kaffeeId: string, profilId: string) => void } = $props();

  type Phase = 'koffein' | 'bohne';
  interface Zustand {
    readonly getraenkId: string;
    readonly phase: Phase;
    readonly koffeinVorbelegung?: ReturnType<typeof vorbelegung>;
    readonly bohnenOptionen?: readonly { id: string; name: string }[];
  }
  let zustand = $state<Zustand | undefined>(undefined);
  let fehler = $state('');

  const standardPerson = $derived(bestand.personen.find((p) => p.standard));

  /** Die zuletzt für dieses Getränk genommene Bohne (Id), über alle Personen. */
  export function bekannteBohne(getraenkId: string): string | undefined {
    return [...bestand.positionen].filter((p) => p.getraenkId === getraenkId).sort((a, b) => b.ts - a.ts)[0]?.kaffeeId;
  }

  /** Getränk antippen — mit bekannter Bohne direkt in die Erfassung. */
  export async function waehlen(getraenkId: string, kaffeeId?: string): Promise<void> {
    fehler = '';
    zustand = undefined;
    const bohne = kaffeeId ?? bekannteBohne(getraenkId);
    if (bohne) {
      springen(getraenkId, bohne);
      return;
    }
    if (!standardPerson) return;
    const eigene = bestand
      .gezaehltePositionen()
      .filter((p) => p.personId === standardPerson.id)
      .sort((a, b) => a.ts - b.ts);
    const koffeinVorbelegung = vorbelegung(eigene.map((p) => p.koffein === 'entkoffeiniert'));
    if (koffeinVorbelegung.frage) {
      zustand = { getraenkId, phase: 'koffein', koffeinVorbelegung };
      return;
    }
    await bohneUndWeiter(getraenkId, 'normal');
  }

  async function koffeinBeantwortet(entkoffeiniert: boolean): Promise<void> {
    if (!zustand) return;
    const getraenkId = zustand.getraenkId;
    zustand = undefined;
    await bohneUndWeiter(getraenkId, entkoffeiniert ? 'entkoffeiniert' : 'normal');
  }

  async function bohneUndWeiter(getraenkId: string, koffein: 'normal' | 'entkoffeiniert'): Promise<void> {
    const getraenk = bestand.getraenke.find((g) => g.id === getraenkId);
    if (!getraenk) return;
    const optionen = bohnenSchnittmenge(bestand.kaffees, getraenk.zubereitung, koffein);
    if (optionen.length === 0) {
      fehler = 'Keine passende Bohne aktiv.';
      return;
    }
    if (optionen.length === 1) {
      springen(getraenkId, optionen[0]!.id);
      return;
    }
    zustand = { getraenkId, phase: 'bohne', bohnenOptionen: optionen.map((k) => ({ id: k.id, name: k.name })) };
  }

  function bohneBeantwortet(kaffeeId: string): void {
    if (!zustand) return;
    const getraenkId = zustand.getraenkId;
    zustand = undefined;
    springen(getraenkId, kaffeeId);
  }

  function springen(getraenkId: string, kaffeeId: string): void {
    const getraenk = bestand.getraenke.find((g) => g.id === getraenkId);
    if (!getraenk) return;
    const profil = bestand.profilFuerZubereitung(kaffeeId, getraenk.zubereitung);
    if (!profil) {
      fehler = 'Kein Rezept für diese Bohne und Zubereitung.';
      return;
    }
    onOeffnenShot(kaffeeId, profil.id);
  }
</script>

{#if zustand?.phase === 'koffein' && zustand.koffeinVorbelegung?.frage}
  <div class="frage" use:insBildRuecken>
    <VorbelegteFrage
      frage="Entkoffeiniert?"
      anteil={zustand.koffeinVorbelegung.anteil * 100}
      start={zustand.koffeinVorbelegung.vorbelegt ? true : undefined}
      onWahl={(ja) => void koffeinBeantwortet(ja)}
    />
  </div>
{:else if zustand?.phase === 'bohne' && zustand.bohnenOptionen}
  <div class="frage" use:insBildRuecken>
    <h2>Bohne</h2>
    <Einzelauswahl
      optionen={zustand.bohnenOptionen.map((k) => ({ wert: k.id, label: k.name }))}
      wert=""
      onWahl={(w) => bohneBeantwortet(w)}
    />
  </div>
{/if}
{#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}

<style>
  .frage {
    background: var(--blatt);
    border-radius: var(--r-karte);
    padding: var(--r4);
  }
  h2 {
    margin-top: 0;
  }
  .fehler {
    color: var(--kritisch);
    font-size: var(--fs-satz);
    margin: 0;
  }
</style>
