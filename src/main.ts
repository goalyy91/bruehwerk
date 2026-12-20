import { mount } from 'svelte';
import './muster/tokens.css';
import App from './App.svelte';

const ziel = document.getElementById('app');
if (!ziel) throw new Error('Kein #app im Dokument');

/**
 * Letzte Rettung (20.12.2026): scheitert der Start schon vor der
 * Oberfläche — oder bleibt #app aus einem anderen Grund leer —, steht die
 * Meldung als schlichter Text im Bild statt eines leeren Bildschirms. Die
 * Fehler innerhalb der Oberfläche fängt die svelte:boundary in App.svelte.
 */
function notanzeige(fehler: unknown) {
  if (!ziel || ziel.childElementCount > 0) return;
  const text = fehler instanceof Error ? `${fehler.name}: ${fehler.message}\n${fehler.stack ?? ''}` : String(fehler);
  const pre = document.createElement('pre');
  pre.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;padding:24px 16px;font:14px/1.4 system-ui,sans-serif';
  pre.textContent = `Brühwerk konnte nicht starten. Deine Daten sind unverändert.\n\n${text}`;
  ziel.replaceChildren(pre);
}
window.addEventListener('error', (e) => notanzeige(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => notanzeige(e.reason));

let app: ReturnType<typeof mount> | undefined;
try {
  app = mount(App, { target: ziel });
} catch (fehler) {
  notanzeige(fehler);
}
export default app;
