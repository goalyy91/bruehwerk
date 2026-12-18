<script lang="ts">
  // @bedienbaustein — Regeln in tests/bildsprache/bedienung.ts
  // Blattzeile — seit E1 ein dünner Name für Zeile.svelte, damit die 27
  // bestehenden Aufrufer (label, meta, akzent, chevron, betont, gedaempft,
  // onKlick) ohne Änderung das neue Aussehen bekommen. Neue Bildschirme
  // nehmen Zeile direkt (Icon-Kachel, Wert, Schalter, Zähler, Status).
  //
  // Eine Änderung gegenüber früher, mit Absicht: Objektnamen standen hier in
  // Serif. Eine Zeile ist ein Bedienelement, und Serif gehört nur an
  // Überschriften und große Zahlen (Lastenheft E1, Abschnitt 3).
  import Zeile from './Zeile.svelte';

  let {
    label,
    meta,
    akzent = false,
    chevron = true,
    betont = false,
    gedaempft = false,
    onKlick,
  }: {
    label: string;
    meta?: string;
    akzent?: boolean;
    chevron?: boolean;
    betont?: boolean;
    gedaempft?: boolean;
    onKlick: () => void;
  } = $props();
</script>

<Zeile titel={label} {meta} {akzent} {chevron} {betont} {gedaempft} {onKlick} />
