/**
 * Der reaktive Verlauf — Gegenstueck zu bestand.svelte.ts, nur fuer "wo bin
 * ich" statt "was ist gespeichert". Der Browser-Verlauf ist die Wahrheit,
 * genau wie IndexedDB die Wahrheit fuer Daten ist: jeder Bildschirmwechsel
 * ist ein echter history-Eintrag, kein Zustand nur im Speicher. Damit
 * funktionieren die Android-Geste, der System-Zurueck-Knopf und der
 * Zurueck-Pfeil ueber denselben Weg.
 *
 * Lebt bewusst in bereiche/, nicht in daten/ — aus demselben Grund wie
 * bestand.svelte.ts (kein Svelte in daten/).
 */
import { ausPfad, elternVon, wurzelVon, zuPfad, START, type Bereich, type Route } from './route';

interface VerlaufsZustand {
  tiefe?: number;
}

function aktuellerPfad(): string {
  return decodeURIComponent(location.hash.slice(1));
}

class Navigation {
  aktuell = $state<Route>(START);

  // Fuer den Ebenenwechsel-Uebergang (Punkt 7 der Korrekturrunde): woher
  // kam der letzte Bildschirmwechsel. gehe() ist immer "vor", zurueck() und
  // ein echtes history.back() (Geste/System-Knopf/Pfeil) sind immer
  // "zurueck" — pushState loest nie ein popstate aus, ausschliesslich
  // history.back()/forward() tun das, und diese App ruft nie forward() auf.
  // Der Vergleich der Verlaufstiefe im popstate-Horcher ist trotzdem die
  // robustere Quelle als das blind anzunehmen.
  richtung = $state<'vor' | 'zurueck'>('vor');

  /** Vom Rahmen gesetzt (bind:this auf den Scroll-Container .inhalt). */
  scrollContainer: HTMLElement | undefined;

  // Wie viele Eintraege WIR selbst auf den Stapel gelegt haben. Nur wenn
  // > 0 fuehrt zurueck() zu history.back() — sonst gibt es nichts, wohin
  // der Browser zurueckgehen koennte (z. B. direkt nach einem Neuladen),
  // und wir setzen stattdessen den Pfad auf das Eltern-Blatt.
  #tiefe = 0;
  #scrollpositionen = new Map<string, number>();

  /** Einmal beim App-Start aufrufen. Gibt die Aufraeumfunktion zurueck. */
  starten(): () => void {
    this.aktuell = location.hash ? ausPfad(aktuellerPfad()) : START;
    if (!location.hash) {
      history.replaceState({ tiefe: 0 } satisfies VerlaufsZustand, '', `#${zuPfad(this.aktuell)}`);
    } else {
      this.#tiefe = this.#tiefeAusZustand();
    }

    const horcher = () => {
      const vorherigeTiefe = this.#tiefe;
      this.#tiefe = this.#tiefeAusZustand();
      // Zurück auf denselben Pfad = eine Überlagerung (Sheet, Datenblatt)
      // schließt sich. Die Seite darunter bleibt, wie sie war: kein
      // Richtungswechsel (der die Seitenanimation auslöste) und kein Scroll
      // auf die gemerkte bzw. Null-Position (Befund Strang B, E1).
      const pfad = zuPfad(location.hash ? ausPfad(aktuellerPfad()) : START);
      if (pfad === zuPfad(this.aktuell)) return;
      this.richtung = this.#tiefe < vorherigeTiefe ? 'zurueck' : 'vor';
      // Nie history.state blind uebernehmen — der Pfad wird immer neu
      // geparst, auch wenn state() beschaedigt oder fremd ist.
      this.aktuell = location.hash ? ausPfad(aktuellerPfad()) : START;
      this.#stelleScrollWieder();
    };
    window.addEventListener('popstate', horcher);
    return () => window.removeEventListener('popstate', horcher);
  }

  /** Eine Ebene tiefer — neuer Verlaufseintrag. Kein zweiter Eintrag, wenn
   *  das Ziel dem aktuellen Pfad entspricht (Doppel-Tap auf einen
   *  Navigations-Button hat sonst zwei Eintraege zur selben Seite zur
   *  Folge — man sieht keine Aenderung, muss aber doppelt so oft zurueck). */
  gehe(route: Route): void {
    if (zuPfad(route) === zuPfad(this.aktuell)) return;
    this.richtung = 'vor';
    this.#merkeScroll();
    this.#tiefe += 1;
    history.pushState({ tiefe: this.#tiefe } satisfies VerlaufsZustand, '', `#${zuPfad(route)}`);
    this.aktuell = route;
    this.#stelleScrollWieder();
  }

  /** Ersetzt den aktuellen Eintrag, ohne einen neuen anzulegen (K12-artig:
   *  ein leeres Anlege-Formular soll beim Zurueckgehen nicht wiederkommen). */
  ersetze(route: Route): void {
    history.replaceState({ tiefe: this.#tiefe } satisfies VerlaufsZustand, '', `#${zuPfad(route)}`);
    this.aktuell = route;
  }

  /** Eine Ebene zurueck — Geste, System-Knopf und Pfeil rufen alle das hier auf. */
  zurueck(): void {
    this.richtung = 'zurueck';
    this.#merkeScroll();
    if (this.#tiefe > 0) {
      history.back();
      return;
    }
    // Kein eigener Verlauf hinter uns (z. B. direkt auf einem tiefen Blatt
    // geladen) — auf das Eltern-Blatt springen, ohne die App zu verlassen.
    this.ersetze(elternVon(this.aktuell) ?? START);
    this.#stelleScrollWieder();
  }

  /**
   * Ganz zurück auf den Anfang des Verlaufs — für Abläufe, die auf dem
   * Startbildschirm beginnen und dort enden (Bestellung: Aufnahme → Plan →
   * „Fertig“). Zurück vom Startbildschirm führt danach nicht in den
   * abgeschlossenen Plan.
   */
  zurueckZumStart(): void {
    this.richtung = 'zurueck';
    this.#merkeScroll();
    if (this.#tiefe > 0) {
      history.go(-this.#tiefe);
      return;
    }
    this.ersetze(START);
    this.#stelleScrollWieder();
  }

  /**
   * Ein Overlay wie das Aromadatenblatt in einer laufenden Übung
   * (Uebungsmodus.svelte) liegt ÜBER der aktuellen Route, nicht als eigene
   * Route (dort bewusst: kein neuer Screen je Phase). Ohne eigenen
   * history-Eintrag poppt Hardware-Zurück (Geste/System-Knopf/Browser-Pfeil)
   * aber direkt durch die ganze Route statt nur das Overlay weg — Rückmeldung
   * "vom Datenblatt kommt man aufs Dashboard, nicht einen Schritt zurück".
   * Diese zwei Methoden geben einem Overlay einen einzigen zusätzlichen
   * Verlaufs-Schritt auf demselben Pfad (`location.href` unverändert, `zuPfad`
   * ändert sich nicht — kein Remount durch Rahmen.svelte).
   */
  ueberlagerungOeffnen(): void {
    this.#tiefe += 1;
    history.pushState({ tiefe: this.#tiefe } satisfies VerlaufsZustand, '', location.href);
  }

  /** Schliesst eine per ueberlagerungOeffnen() offene Ueberlagerung, wenn sie
   *  ueber ein eigenes Bedienelement (nicht Hardware-Zurueck) geschlossen
   *  wird — das laeuft stattdessen ganz normal ueber den popstate-Horcher. */
  ueberlagerungSchliessen(): void {
    if (this.#tiefe > 0) history.back();
  }

  /** Tab-Wechsel in der unteren Leiste — auf die Wurzel des Bereichs. */
  tabWechsel(bereich: Bereich): void {
    const wurzel = wurzelVon(bereich);
    if (this.aktuell.name === wurzel.name) return;
    this.gehe(wurzel);
  }

  #tiefeAusZustand(): number {
    const zustand = history.state as VerlaufsZustand | null;
    return typeof zustand?.tiefe === 'number' ? zustand.tiefe : 0;
  }

  #merkeScroll(): void {
    if (this.scrollContainer) this.#scrollpositionen.set(zuPfad(this.aktuell), this.scrollContainer.scrollTop);
  }

  #stelleScrollWieder(): void {
    const ziel = this.#scrollpositionen.get(zuPfad(this.aktuell)) ?? 0;
    requestAnimationFrame(() => {
      if (this.scrollContainer) this.scrollContainer.scrollTop = ziel;
    });
  }
}

export const navigation = new Navigation();
