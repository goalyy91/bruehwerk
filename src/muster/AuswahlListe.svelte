<script lang="ts">
  // AuswahlListe — seit E1 (Strang B, 18.12.2026) eine Hülle um
  // muster/Auswahl.svelte, bei unveränderter Schnittstelle. Damit wirkt das
  // neue Verhalten in allen Bildschirmen sofort: statt einer Liste, die
  // mitten im Formular aufklappt und den Rest nach unten schiebt, öffnet
  // sich ein Sheet mit Radio rechts (Lastenheft E1, Abschnitt 4; Audit:
  // „Formulare, die mitten in der Seite aufklappen“).
  //
  // Unterschied zur alten Fassung, bewusst: die gewählte Option steht im
  // Sheet mit in der Liste (Radio gesetzt), statt ausgeblendet zu werden —
  // so sieht man im Sheet, was gerade gilt.
  //
  // Neue Bildschirme nutzen Auswahl direkt; diese Hülle bleibt, bis E5 die
  // Aufrufer umstellt.
  import Auswahl from './Auswahl.svelte';

  type Zeichen = 'punkt' | 'ring' | 'gestrichelt';

  let {
    optionen,
    wert,
    onWahl,
    platzhalter = 'wählen …',
    suchbar = false,
    titel,
  }: {
    optionen: readonly { wert: string; label: string; symbol?: Zeichen; farbe?: string }[];
    wert: string;
    onWahl: (wert: string) => void;
    platzhalter?: string;
    suchbar?: boolean;
    /** Titel des Sheets; ohne: der Platzhalter ohne „…“. */
    titel?: string;
  } = $props();
</script>

<Auswahl {optionen} {wert} {onWahl} {platzhalter} {suchbar} {titel} />
