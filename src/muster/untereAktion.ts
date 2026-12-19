/**
 * Untere Aktionsfläche (E5, Lastenheft 4.5): die Snackbar darf Knöpfe, die
 * man gerade braucht, nicht verdecken — die Urteilsknöpfe, „Plan zeigen“,
 * „Später weitermachen“. Elemente mit `use:untereAktion` melden sich hier
 * an; die Snackbar hebt sich über das oberste von ihnen, sobald es in ihren
 * Bereich ragt, und bleibt sonst an ihrem Platz über der Tab-Leiste.
 */
const angemeldet = new Set<HTMLElement>();

export function untereAktion(node: HTMLElement): { destroy: () => void } {
  angemeldet.add(node);
  return { destroy: () => void angemeldet.delete(node) };
}

/**
 * Wie weit die Snackbar (Unterkante bei `unterkante`, Höhe `hoehe`, in
 * Viewport-Pixeln) nach oben muss, damit sie keine der Flächen überdeckt.
 * Rein rechnerisch, damit testbar.
 */
export function anhebungFuer(
  flaechen: readonly { readonly top: number; readonly bottom: number }[],
  unterkante: number,
  hoehe: number,
  abstand = 8,
): number {
  let anheben = 0;
  for (const f of flaechen) {
    const oben = unterkante - anheben - hoehe;
    const unten = unterkante - anheben;
    // Überlappt die Fläche den Bereich der Snackbar?
    if (f.top < unten && f.bottom > oben) anheben = Math.max(anheben, unterkante - f.top + abstand);
  }
  return anheben;
}

/** Die angemeldeten Flächen, die gerade sichtbar sind. */
export function sichtbareFlaechen(viewportHoehe: number): { top: number; bottom: number }[] {
  return [...angemeldet]
    .map((n) => n.getBoundingClientRect())
    .filter((r) => r.height > 0 && r.bottom > 0 && r.top < viewportHoehe)
    .map((r) => ({ top: r.top, bottom: r.bottom }));
}
