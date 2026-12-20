<script lang="ts" module>
  /**
   * Stapel der offenen Sheets (E5c, Julian 20.12.: „Bohne antippen schließt
   * das Blatt, aber es ist nichts ausgewählt“). Ein Sheet in einem Sheet —
   * die Bohnenwahl im Positionsblatt der Bestellung — schließt per
   * history.back(); das eine popstate erreichte beide Sheets, und das äußere
   * ging mit zu und verwarf seinen Entwurf. Jetzt reagiert auf ein Zurück
   * nur das oberste.
   */
  const stapel: symbol[] = [];
  const behandelt = new WeakSet<Event>();
</script>

<script lang="ts">
  // Sheet — Ebene von unten für Bearbeiten und Auswählen (Lastenheft E1,
  // Abschnitt 4). Ersetzt aufklappende Formulare mitten in der Seite.
  //
  // Aufbau: Griff · Titel · Inhalt (scrollt allein) · „Fertig“. Schließen
  // auf vier Wegen: Wischen nach unten, Tippen auf den Schleier, „Fertig“,
  // Zurück (Taste, Android-Geste, Escape). **Wischen schließt nur, es löscht
  // nie** (K44, Julian 18.12.2026) — kein Inhalt eines Sheets reagiert auf
  // eine Wischgeste.
  //
  // Zurück: das Sheet legt beim Öffnen genau einen Verlaufseintrag auf
  // denselben Pfad (navigation.ueberlagerungOeffnen, wie das Datenblatt im
  // Übungsmodus). So schließt die Android-Geste das Sheet, statt den
  // Bildschirm zu verlassen. Jedes Schließen läuft deshalb über
  // history.back(); erst wenn der Browser das bestätigt (popstate), gilt das
  // Sheet als zu und `onGeschlossen` läuft. Das ist Absicht: ein Aufrufer,
  // der nach einer Wahl selbst navigiert (löschen → zurück), käme sonst mit
  // dem eigenen back() des Sheets ins Gehege und landete eine Ebene zu weit.
  //
  // Ein Zurück auf denselben Pfad lässt navigation.svelte.ts unberührt:
  // Scrollhöhe und Seitenübergang bleiben, wie sie beim Öffnen waren.
  //
  // Fokus: beim Öffnen auf das Sheet selbst (nicht auf ein Feld — sonst
  // ginge auf dem Telefon die Tastatur auf und deckte die Liste zu), Tab
  // bleibt im Sheet, alles dahinter ist `inert`. Beim Schließen kehrt der
  // Fokus zum Auslöser zurück.
  //
  // Das Sheet hängt sich an <body>: `.rahmen` ist position: fixed und die
  // Ebenen-Animation macht ihr Element zeitweise zum Containing Block — ein
  // Sheet darin läge sonst unter der Tab-Leiste oder scrollte mit.
  import { untrack, type Snippet } from 'svelte';
  import { navigation } from '../bereiche/navigation.svelte';

  let {
    offen = $bindable(false),
    titel,
    fertigText = 'Fertig',
    hoch = false,
    onGeschlossen,
    children,
  }: {
    offen?: boolean;
    titel: string;
    fertigText?: string;
    /**
     * Volle Höhe von Anfang an (E5c): für Sheets mit Suchfeld. Sonst
     * schrumpft das Sheet mit jeder Trefferzahl, und das Feld springt.
     */
    hoch?: boolean;
    /** Läuft, wenn das Sheet wirklich zu ist (Verlauf bereinigt). */
    onGeschlossen?: () => void;
    children: Snippet;
  } = $props();

  /** Dauer des Ausfahrens; entspricht --t-sheet in tokens.css. */
  const SHEET_MS = 260;

  const titelId = `sheet-titel-${Math.random().toString(36).slice(2, 9)}`;

  let flaeche = $state<HTMLElement | undefined>();
  let zug = $state(0); // aktuelle Wischstrecke nach unten in px
  let ziehtGerade = $state(false);
  let schliesst = $state(false); // Schließen angestoßen, Ausfahren läuft
  let ausfahrend = $state(false); // schon zu, aber noch sichtbar (Animation)

  // Zustand je Öffnung — kein $state, nur Buchhaltung.
  let ausloeser: HTMLElement | null = null;
  let eintragOffen = false; // unser Verlaufseintrag liegt noch auf dem Stapel
  let ausfallTimer: ReturnType<typeof setTimeout> | undefined;
  let inertGesetzt: Element[] = [];

  function wenigerBewegung(): boolean {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  /** Hängt das Sheet an <body> (siehe Kopfkommentar). */
  function anBody(knoten: HTMLElement) {
    document.body.appendChild(knoten);
    return {
      destroy() {
        knoten.remove();
      },
    };
  }

  function hintergrundSperren(knoten: HTMLElement) {
    inertGesetzt = [];
    for (const kind of Array.from(document.body.children)) {
      if (kind === knoten || kind.hasAttribute('inert')) continue;
      kind.setAttribute('inert', '');
      inertGesetzt.push(kind);
    }
  }

  function hintergrundFreigeben() {
    for (const kind of inertGesetzt) kind.removeAttribute('inert');
    inertGesetzt = [];
  }

  const marke = Symbol('sheet');

  function beiZurueck(e?: Event) {
    if (!eintragOffen) return;
    if (e) {
      if (behandelt.has(e) || stapel[stapel.length - 1] !== marke) return;
      behandelt.add(e);
    }
    eintragOffen = false;
    const i = stapel.indexOf(marke);
    if (i >= 0) stapel.splice(i, 1);
    window.removeEventListener('popstate', beiZurueck);
    clearTimeout(ausfallTimer);
    zumachen();
  }

  /** Das Sheet ist zu: Wert an den Aufrufer, dann ausfahren lassen. */
  function zumachen() {
    schliesst = true;
    ausfahrend = true;
    offen = false;
    ziehtGerade = false;
    onGeschlossen?.();
    setTimeout(
      () => {
        ausfahrend = false;
        schliesst = false;
        zug = 0;
      },
      wenigerBewegung() ? 0 : SHEET_MS,
    );
  }

  /** Jeder Schließweg aus dem Sheet heraus (Fertig, Schleier, Wischen, Escape). */
  export function schliessen() {
    if (!offen || schliesst) return;
    schliesst = true;
    if (eintragOffen) {
      navigation.ueberlagerungSchliessen();
      // Kommt kein popstate (Verlauf von außen verändert), schließt es trotzdem.
      ausfallTimer = setTimeout(() => beiZurueck(), 400);
    } else {
      zumachen();
    }
  }

  $effect(() => {
    if (!offen) return;
    // untrack: navigation.richtung ist $state — ohne untrack liefe dieser
    // Effekt bei jedem Richtungswechsel ab und schlösse das Sheet.
    untrack(() => {
      ausloeser = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      schliesst = false;
      ausfahrend = false;
      zug = 0;
      navigation.ueberlagerungOeffnen();
      eintragOffen = true;
      stapel.push(marke);
    });
    window.addEventListener('popstate', beiZurueck);

    return () => {
      window.removeEventListener('popstate', beiZurueck);
      clearTimeout(ausfallTimer);
      const i = stapel.indexOf(marke);
      if (i >= 0) stapel.splice(i, 1);
      // Von außen zugemacht (offen = false durch den Aufrufer) oder der
      // Bildschirm verschwindet: den eigenen Eintrag selbst abräumen.
      if (eintragOffen) {
        eintragOffen = false;
        navigation.ueberlagerungSchliessen();
      }
      hintergrundFreigeben();
      const ziel = ausloeser;
      ausloeser = null;
      if (ziel?.isConnected) ziel.focus({ preventScroll: true });
    };
  });

  /**
   * Sichtbarer Bereich (E5c, Julian 20.12.): Chrome auf Android verkleinert
   * bei offener Tastatur nur den visuellen Viewport — ein `position: fixed`
   * am unteren Rand läge darunter. Die Ebene folgt deshalb dem
   * visualViewport: Suchfeld und Liste bleiben über der Tastatur, die Liste
   * scrollt in sich.
   */
  let sichtOben = $state(0);
  let sichtHoehe = $state<number | undefined>(undefined);
  $effect(() => {
    if (!offen) return;
    const vv = globalThis.visualViewport;
    if (!vv) return;
    const messen = () => {
      sichtOben = vv.offsetTop;
      sichtHoehe = vv.height;
    };
    messen();
    vv.addEventListener('resize', messen);
    vv.addEventListener('scroll', messen);
    return () => {
      vv.removeEventListener('resize', messen);
      vv.removeEventListener('scroll', messen);
    };
  });

  // Fokus ins Sheet, sobald es im DOM steht.
  $effect(() => {
    if (!offen || !flaeche) return;
    hintergrundSperren(flaeche.parentElement!);
    flaeche.focus({ preventScroll: true });
  });

  function tasten(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      schliessen();
      return;
    }
    if (e.key !== 'Tab' || !flaeche) return;
    // Fokus bleibt im Sheet (inert hält ohnehin alles dahinter fern; das
    // hier schließt den Kreis von letztem zu erstem Element).
    const ziele = Array.from(
      flaeche.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    );
    if (ziele.length === 0) return;
    const erstes = ziele[0]!;
    const letztes = ziele[ziele.length - 1]!;
    if (e.shiftKey && (document.activeElement === erstes || document.activeElement === flaeche)) {
      e.preventDefault();
      letztes.focus();
    } else if (!e.shiftKey && document.activeElement === letztes) {
      e.preventDefault();
      erstes.focus();
    }
  }

  // ---- Wischen nach unten (nur Griff und Kopf; der Inhalt scrollt) ----
  let startY = 0;
  let startZeit = 0;

  function ziehenStart(e: PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    ziehtGerade = true;
    startY = e.clientY;
    startZeit = performance.now();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function ziehenBewegen(e: PointerEvent) {
    if (!ziehtGerade) return;
    // Nach oben gibt es nichts zu holen — nur ein Hauch Widerstand.
    const dy = e.clientY - startY;
    zug = dy > 0 ? dy : dy / 6;
  }

  function ziehenEnde() {
    if (!ziehtGerade) return;
    ziehtGerade = false;
    const hoehe = flaeche?.offsetHeight ?? 1;
    const tempo = zug / Math.max(1, performance.now() - startZeit); // px/ms
    if (zug > hoehe * 0.3 || (zug > 24 && tempo > 0.5)) {
      schliessen();
    } else {
      zug = 0;
    }
  }
</script>

{#if offen || ausfahrend}
  <div
    class="ebene"
    class:schliesst
    use:anBody
    style:top={sichtHoehe !== undefined ? `${sichtOben}px` : undefined}
    style:height={sichtHoehe !== undefined ? `${sichtHoehe}px` : undefined}
  >
    <button type="button" class="schleier" tabindex="-1" aria-label="schließen" onclick={schliessen}></button>
    <div
      bind:this={flaeche}
      class="flaeche"
      class:zieht={ziehtGerade}
      class:hoch
      class:still={wenigerBewegung()}
      style:--zug="{zug}px"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titelId}
      tabindex="-1"
      onkeydown={tasten}
    >
      <!-- Wischfläche nur für Zeiger; Tastatur schließt mit Escape oder „Fertig“. -->
      <div
        class="kopf"
        role="presentation"
        onpointerdown={ziehenStart}
        onpointermove={ziehenBewegen}
        onpointerup={ziehenEnde}
        onpointercancel={ziehenEnde}
      >
        <span class="griff" aria-hidden="true"></span>
        <div class="titelzeile">
          <h2 class="titel" id={titelId}>{titel}</h2>
          <button type="button" class="fertig" onclick={schliessen}>{fertigText}</button>
        </div>
      </div>
      <div class="inhalt">
        {@render children()}
      </div>
    </div>
  </div>
{/if}

<style>
  .ebene {
    position: fixed;
    inset: 0;
    z-index: var(--z-sheet);
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }
  .schleier {
    position: absolute;
    inset: 0;
    border: none;
    padding: 0;
    background: var(--schleier);
    cursor: default;
    animation: schleier-ein var(--t-sheet) var(--e-sheet);
  }
  .ebene.schliesst {
    pointer-events: none;
  }
  .ebene.schliesst .schleier {
    opacity: 0;
    transition: opacity var(--t-sheet) var(--e-sheet);
  }
  .flaeche {
    position: relative;
    display: flex;
    flex-direction: column;
    max-height: min(var(--sheet-max), calc(100% - var(--r7)));
    background: var(--blatt);
    color: var(--tinte);
    border-radius: var(--r-sheet) var(--r-sheet) 0 0;
    box-shadow: 0 -8px 32px -12px var(--schatten);
    transform: translateY(var(--zug));
    transition: transform var(--t-sheet) var(--e-sheet);
    animation: sheet-ein var(--t-sheet) var(--e-sheet);
    outline: none;
  }
  .flaeche.zieht {
    transition: none;
  }
  .flaeche.hoch {
    height: min(var(--sheet-max), calc(100% - var(--r7)));
  }
  .ebene.schliesst .flaeche {
    transform: translateY(100%);
  }
  .flaeche.still {
    animation: none;
  }
  .kopf {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--r1);
    padding: var(--r2) var(--seitenrand) var(--r2);
    touch-action: none;
    cursor: grab;
    user-select: none;
  }
  .griff {
    width: var(--griff-breite);
    height: var(--griff-hoehe);
    border-radius: var(--r-pille);
    background: var(--schalter-aus);
  }
  .titelzeile {
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--r3);
  }
  .titel {
    /* Überschrift, kein Gruppenkopf: das globale h2 hier überschreiben. */
    margin: 0;
    font-family: var(--schrift-serif);
    font-size: var(--fs-abschnitt);
    font-weight: var(--gw-titel);
    letter-spacing: normal;
    text-transform: none;
    color: var(--tinte);
  }
  .inhalt {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 0 var(--seitenrand);
  }
  .inhalt {
    padding-bottom: calc(var(--r4) + var(--safe-unten));
  }
  /* „Fertig“ oben rechts als Textknopf, wie in Systemsheets: kein zweiter
     Primärknopf auf dem Bildschirm, und der Daumen erreicht ihn neben dem
     Griff. Sans, nie Serif. */
  .fertig {
    flex: none;
    min-width: var(--tap);
    min-height: var(--tap);
    margin-right: calc(var(--r3) * -1);
    padding: 0 var(--r3);
    border: none;
    border-radius: var(--r-feld);
    background: transparent;
    color: var(--akzent);
    font-family: var(--schrift-sans);
    font-size: var(--fs-text);
    font-weight: var(--gw-stark);
    cursor: pointer;
  }
  .fertig:active {
    background: var(--gedrueckt);
  }
  @keyframes sheet-ein {
    from {
      transform: translateY(100%);
    }
  }
  @keyframes schleier-ein {
    from {
      opacity: 0;
    }
  }
</style>
