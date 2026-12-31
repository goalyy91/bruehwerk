/**
 * npm run pruefen:mobil — Prüfung am Telefonmaß (E5c, Julian 20.12.2026).
 *
 * Startet den Vite-Entwicklungsserver, spielt den Beispielbestand ein
 * (docs/umbau/beispielbestand.json, Mara daraus als „Das bin ich“) und öffnet in Chromium bei 360 × 780 px, hell und dunkel:
 *
 *   1. alle Hauptbildschirme — Fehler bei Text, der aus seinem Container
 *      läuft (über den Rand einer Karte, einer Kachel, eines Knopfs oder des
 *      Bildschirms, oder mit „…“ abgeschnitten), und bei einer Seite, die
 *      breiter ist als das Telefon;
 *   2. Klickwege für die Punkte aus dem Nachzug E5c:
 *        2  Startbildschirm: „Anderes Getränk“ aufklappen, „Alle Getränke …“
 *        4  Aromaschule: Suche beim Riechen bleibt über der Tastatur
 *        6  Bestellung: Bohne wählen, Position steht mit Bohne in „Bestellt“
 *        7  Plan: Werte je Bezug erfassen, Urteil bleibt offen
 *        9  Historie: „Diagnose und Verkostung“ öffnet das Shot-Blatt
 *       10  Einstellungen → Getränke: neues Getränk anlegen (E7: Kategorie
 *           wählen und neu anlegen, ohne Doppelte)
 *   3. Klickwege aus E7 (Funktion e7): Begrüßung, untere Leiste, Bohne in der
 *      Kachel wechseln, Stift, „Passt“ mit Stern und Rückgängig ohne
 *      Snackbar, drei Getränke bestellen ohne verdeckte Liste, neue Packung
 *      Stufe 1 und 2 (die KI ist gemockt, nichts geht ins Netz), KI auf
 *      Knopfdruck, Gussplan für den Hario Switch, Notiz bei „Vorbereiten“,
 *      Klicks mit Stufen (15,2 → 16,0) in Rezept, Erfassung und Mühle.
 *
 * Hell und dunkel, Bildschirme und E7-Wege laufen gleichzeitig, jeder in
 * seinem eigenen Browserkontext mit eigenem Bestand. Nur ein Teil:
 * `npm run pruefen:mobil -- e7` bzw. `-- bildschirme`.
 *
 * Bricht mit Exit-Code 1 ab, sobald etwas fehlschlägt. Mit PRUEFEN_BILDER=<Ordner>
 * legt es zu jedem Bildschirm ein Bildschirmfoto ab.
 *
 * Bewusst nicht Teil von `npm test`: es braucht einen Browser und dauert
 * gut eine Minute. Es läuft vor jedem PR, der Bildschirme anfasst.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const WURZEL = path.resolve(__dirname, '..');
const PORT = Number(process.env.PRUEFEN_PORT ?? 5197);
const BASIS = `http://localhost:${PORT}/`;
const BILDER = process.env.PRUEFEN_BILDER;
const BREITE = 360;
const HOEHE = 780;
const TEILE = ['bildschirme', 'e7'].filter((t) => !process.argv[2] || process.argv[2] === t);

const fehler = [];
const erfolge = [];
function fehlschlag(text) {
  fehler.push(text);
  console.log(`  ✗ ${text}`);
}
function ok(text) {
  erfolge.push(text);
  console.log(`  ✓ ${text}`);
}
function pruefe(bedingung, text, details = '') {
  if (bedingung) ok(text);
  else fehlschlag(details ? `${text} — ${details}` : text);
}

async function serverStarten() {
  const server = spawn(process.execPath, [path.join(WURZEL, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], {
    cwd: WURZEL,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  server.stdout.on('data', (d) => (log += d));
  server.stderr.on('data', (d) => (log += d));
  const start = Date.now();
  while (Date.now() - start < 30_000) {
    try {
      const antwort = await fetch(BASIS);
      if (antwort.ok) return server;
    } catch {
      // noch nicht bereit
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  server.kill();
  throw new Error(`Vite startet nicht:\n${log}`);
}

/**
 * Läuft im Browser. Findet Text, der aus seinem Container läuft.
 *
 * Container ist das nächste Element mit eigener Fläche (Hintergrund, Rand,
 * Schatten) oder mit beschnittenem Überlauf. Geprüft wird jedes Rechteck
 * jedes sichtbaren Textknotens gegen
 *   - jedes Element dazwischen mit `overflow: hidden/clip` (abgeschnitten,
 *     auch „…“), und
 *   - den Container selbst (waagerecht immer, senkrecht, wenn er nicht scrollt).
 * Elemente, die waagerecht scrollen dürfen (overflow-x auto/scroll), sind
 * ausgenommen, ebenso Text nur für Screenreader.
 */
function ueberlaufFinden() {
  const TOLERANZ = 1.5;
  const funde = [];
  const vw = window.innerWidth;
  if (document.documentElement.scrollWidth > vw + 1) {
    funde.push({ text: '(Seite)', wo: 'html', warum: `Seite ist ${document.documentElement.scrollWidth} px breit, Telefon ${vw} px` });
  }
  const hatFlaeche = (cs) => {
    const bg = cs.backgroundColor;
    const transparent = bg === 'transparent' || /rgba\(.*,\s*0\)$/.test(bg);
    const rand = ['Top', 'Right', 'Bottom', 'Left'].some((s) => cs[`border${s}Style`] !== 'none' && parseFloat(cs[`border${s}Width`]) > 0);
    return !transparent || rand || (cs.boxShadow && cs.boxShadow !== 'none');
  };
  const beschnitten = (wert) => wert === 'hidden' || wert === 'clip';
  const scrollt = (wert) => wert === 'auto' || wert === 'scroll';
  const pfad = (el) => {
    const teile = [];
    for (let e = el; e && e !== document.body && teile.length < 4; e = e.parentElement) {
      const klasse = [...e.classList].filter((k) => !k.startsWith('svelte-')).slice(0, 2).join('.');
      teile.unshift(`${e.tagName.toLowerCase()}${klasse ? `.${klasse}` : ''}`);
    }
    return teile.join(' > ');
  };
  const nurVorlesen = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return true;
      if (cs.position === 'absolute' && (cs.clip !== 'auto' || cs.clipPath !== 'none') && e.offsetWidth <= 1) return true;
      if (e.getAttribute('aria-hidden') === 'true' && e.offsetWidth === 0) return true;
    }
    return false;
  };

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const gemeldet = new Set();
  for (let knoten = walker.nextNode(); knoten; knoten = walker.nextNode()) {
    const text = knoten.textContent.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = knoten.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'TITLE', 'OPTION'].includes(el.tagName)) continue;
    if (nurVorlesen(el)) continue;
    range.selectNodeContents(knoten);
    const rechtecke = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (rechtecke.length === 0) continue;

    let behaelter;
    let ausgenommen = false;
    const zwischen = [];
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (scrollt(cs.overflowX)) {
        ausgenommen = true;
        break;
      }
      if (hatFlaeche(cs)) {
        behaelter = { e, cs };
        break;
      }
      if (beschnitten(cs.overflowX) || beschnitten(cs.overflowY)) zwischen.push({ e, cs });
    }
    if (ausgenommen) continue;
    const pruefen = [...zwischen];
    if (behaelter) pruefen.push(behaelter);
    for (const { e, cs } of pruefen) {
      const box = e.getBoundingClientRect();
      const links = box.left + parseFloat(cs.borderLeftWidth);
      const rechts = box.right - parseFloat(cs.borderRightWidth);
      const oben = box.top + parseFloat(cs.borderTopWidth);
      const unten = box.bottom - parseFloat(cs.borderBottomWidth);
      const senkrecht = !scrollt(cs.overflowY);
      for (const r of rechtecke) {
        const raus =
          r.left < links - TOLERANZ ||
          r.right > rechts + TOLERANZ ||
          (senkrecht && (r.top < oben - TOLERANZ || r.bottom > unten + TOLERANZ));
        if (!raus) continue;
        const schluessel = `${text}|${pfad(el)}`;
        if (gemeldet.has(schluessel)) continue;
        gemeldet.add(schluessel);
        funde.push({
          text: text.slice(0, 60),
          wo: pfad(el),
          warum: `Text ${Math.round(r.left)}–${Math.round(r.right)} × ${Math.round(r.top)}–${Math.round(r.bottom)}, Container ${pfad(e)} ${Math.round(links)}–${Math.round(rechts)} × ${Math.round(oben)}–${Math.round(unten)}`,
        });
        break;
      }
    }
  }
  return funde;
}

async function main() {
  const daten = JSON.parse(fs.readFileSync(path.join(WURZEL, 'docs/umbau/beispielbestand.json'), 'utf8'));
  if (BILDER) fs.mkdirSync(BILDER, { recursive: true });
  const server = await serverStarten();
  const browser = await chromium.launch();
  try {
    console.log(`Hell und dunkel · ${BREITE} × ${HOEHE}\n`);
    // allSettled: bricht ein Thema ab, soll das andere trotzdem fertig werden.
    const laeufe = await Promise.allSettled(
      ['hell', 'dunkel'].flatMap((thema) => TEILE.map((teil) => ({ thema, teil }))).map(async ({ thema, teil }) => {
        const ctx = await browser.newContext({
          viewport: { width: BREITE, height: HOEHE },
          deviceScaleFactor: Number(process.env.PRUEFEN_SCHAERFE ?? 1),
          colorScheme: thema === 'hell' ? 'light' : 'dark',
          locale: 'de-DE',
          timezoneId: 'Europe/Berlin',
          hasTouch: true,
        });
        const page = await ctx.newPage();
        page.setDefaultTimeout(12_000);
        page.on('pageerror', (e) => fehlschlag(`[${thema}] Fehler in der Seite: ${e.message}`));
        await durchlauf(page, thema, daten, teil);
        await ctx.close();
      }),
    );
    for (const l of laeufe) if (l.status === 'rejected') fehlschlag(`Abgebrochen: ${l.reason?.stack ?? l.reason}`);
  } finally {
    await browser.close();
    server.kill();
  }
  console.log(`\n${erfolge.length} geprüft, ${fehler.length} Fehler.`);
  if (fehler.length > 0) {
    console.log('\nFehler:');
    for (const f of fehler) console.log(`  - ${f}`);
    process.exit(1);
  }
}

async function durchlauf(page, thema, daten, teil) {
  const warte = (ms) => page.waitForTimeout(ms);
  const geh = async (route) => {
    await page.evaluate(async (r) => {
      const { navigation } = await import('/src/bereiche/navigation.svelte.ts');
      navigation.gehe(r);
    }, route);
    await warte(600);
  };
  const bestand = (fn, arg) =>
    page.evaluate(
      async ([quelle, a]) => {
        const { bestand: b } = await import('/src/bereiche/bestand.svelte.ts');
        return new Function('bestand', 'arg', `return (${quelle})(bestand, arg);`)(b, a);
      },
      [fn.toString(), arg],
    );
  const einstellung = (feld, wert) =>
    page.evaluate(
      async ([f, w]) => {
        const m = await import('/src/bereiche/einstellungAendern.ts');
        await m.einstellungAendern(f, w);
      },
      [feld, wert],
    );
  const bild = async (name) => {
    if (BILDER) await page.screenshot({ path: path.join(BILDER, `${name}-${thema}.png`), fullPage: false });
  };
  /** Ganze Seite in Bildschirmhöhen abfahren und jeweils prüfen. */
  const ueberlauf = async (name) => {
    await warte(350);
    const hoehe = await page.evaluate(() => document.scrollingElement.scrollHeight);
    const funde = new Map();
    for (let y = 0; y < hoehe; y += HOEHE - 120) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await warte(120);
      for (const f of await page.evaluate(ueberlaufFinden)) funde.set(`${f.text}|${f.wo}`, f);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await bild(name);
    if (funde.size === 0) ok(`[${thema}] ${name}: kein Text läuft über`);
    for (const f of funde.values()) fehlschlag(`[${thema}] ${name}: „${f.text}“ läuft über (${f.wo}; ${f.warum})`);
  };

  // ---- Bestand ----------------------------------------------------------
  await page.goto(BASIS);
  await warte(1200);
  await page.evaluate(async (d) => {
    const m = await import('/src/daten/export.ts');
    await m.importiere(d, { modus: 'ersetzen' });
  }, daten);
  await page.reload();
  await warte(1200);
  // „Das bin ich“: Mara aus dem Beispielbestand — sie hat Bestellungen, das
  // Ranking und die Bohnenvorschläge haben also echte Daten.
  await page.evaluate(async () => {
    const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
    const mara = b.personen.find((p) => p.vorname === 'Mara');
    await schreiben('person', { ...JSON.parse(JSON.stringify(mara)), standard: true });
  });
  // Ein verwechseltes Paar mit den zwei längsten Aromanamen — sonst zeigt
  // die Aromaschule die Kachel „Verwechselt“ gar nicht (Punkt 3).
  await page.evaluate(async () => {
    const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
    const vorlage = b.uebungsantworten[0];
    const set = b.aromasets.find((a) => a.id === vorlage.setId);
    const aromen = set.kategorien.flatMap((k) => k.gruppen.flatMap((g) => g.aromen)).filter((a) => a.nummer !== undefined);
    const [x, y] = [...aromen].sort((p, q) => q.label.length - p.label.length);
    for (let i = 0; i < 3; i++) {
      await schreiben('uebungsantwort', {
        ...JSON.parse(JSON.stringify(vorlage)),
        id: `pruefen-verwechselt-${i}`,
        aromaId: i % 2 ? x.id : y.id,
        getipptId: i % 2 ? y.id : x.id,
        getipptFamilieId: undefined,
        ergebnis: 'falsch',
        form: 'freierAbruf',
        stufe: 'c',
        zeitstempel: Date.now() - (i + 1) * 3_600_000,
      });
    }
  });
  await einstellung('thema', thema);
  await einstellung('startbildschirm', 'naechster');
  await warte(400);

  // Gegenprobe des Detektors: eine Karte mit zu langem Wort und eine mit
  // „…“ abgeschnittene Zeile müssen beide gemeldet werden.
  const gegenprobe = await page.evaluate((finden) => {
    const f = new Function(`return (${finden})`)();
    const kasten = document.createElement('div');
    kasten.innerHTML =
      '<div style="width:120px;background:#fff;border:1px solid #000;white-space:nowrap">Verwechslungsgefahr Kandidat</div>' +
      '<div style="width:120px;background:#fff"><span style="display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Mandel ↔ Haselnuss ↔ Walnuss</span></div>';
    document.body.prepend(kasten);
    const funde = f().filter((x) => /Verwechslungsgefahr|Mandel ↔/.test(x.text));
    kasten.remove();
    return funde.length;
  }, ueberlaufFinden.toString());
  pruefe(gegenprobe === 2, `[${thema}] Gegenprobe: der Detektor meldet Überlauf und „…“`, `${gegenprobe} von 2 gemeldet`);

  if (teil === 'e7') return e7(page, thema, { warte, geh, bestand, ueberlauf, bild });

  // ---- 1 · Hauptbildschirme --------------------------------------------
  const kaffee = await bestand((b) => b.kaffees.find((k) => k.aktiv && b.profileVon(k.id).length > 0));
  const profil = await bestand((b, kid) => b.profileVon(kid)[0], kaffee.id);
  const shotId = await bestand((b) => [...b.shots].sort((x, y) => y.ts - x.ts)[0].id);
  const getraenkId = await bestand((b) => b.getraenke[0].id);
  const bildschirme = [
    ['start-naechster', { name: 'bar' }],
    ['kaffees', { name: 'kaffees' }],
    ['kaffee', { name: 'kaffee', kaffeeId: kaffee.id }],
    ['rezept', { name: 'profil', kaffeeId: kaffee.id, profilId: profil.id }],
    ['historie', { name: 'historie' }],
    ['shotblatt', { name: 'historieShot', shotId }],
    ['aromaschule', { name: 'uebung' }],
    ['aromaschule-statistik', { name: 'uebungStatistik' }],
    ['einstellungen', { name: 'einstellungen' }],
    ['getraenke', { name: 'getraenke' }],
    ['getraenk', { name: 'getraenk', id: getraenkId }],
    ['personen', { name: 'personen' }],
    ['zubereitungen', { name: 'zubereitungen' }],
    ['geraete', { name: 'geraete' }],
    ['bestellung', { name: 'bestellungAufnehmen' }],
  ];
  for (const [name, route] of bildschirme) {
    await geh(route);
    await ueberlauf(name);
  }
  await geh({ name: 'uebungStatistik' });
  await page.getByRole('radio', { name: 'Nach Tageszeit' }).click();
  await warte(300);
  pruefe(await page.getByRole('heading', { name: 'Morgen' }).isVisible(), `[${thema}] Statistik „Nach Tageszeit“ zeigt die Tageszeiten`);
  await ueberlauf('aromaschule-statistik-tageszeit');
  await einstellung('startbildschirm', 'bar');
  await geh({ name: 'historie' });
  await geh({ name: 'bar' });
  await ueberlauf('start-bar');
  await einstellung('startbildschirm', 'naechster');
  await geh({ name: 'historie' });
  await geh({ name: 'bar' });

  // ---- 2 · Startbildschirm: Anderes Getränk ----------------------------
  await bild('start-vor-klickweg');
  const passt = page.getByRole('radio', { name: 'Passt' }).or(page.getByRole('button', { name: 'Passt' })).first();
  const passtBox = await passt.boundingBox();
  pruefe(!!passtBox && passtBox.y + passtBox.height <= HOEHE - 72, `[${thema}] „Passt“ steht ohne Scrollen über der Tab-Leiste (Zwei-Tap-Pfad)`, passtBox ? `unten bei ${Math.round(passtBox.y + passtBox.height)} px` : 'nicht gefunden');
  const aufklapper = page.getByRole('button', { name: 'Anderes Getränk' });
  pruefe((await aufklapper.getAttribute('aria-expanded')) === 'false', `[${thema}] „Anderes Getränk“ ist zugeklappt`);
  await aufklapper.click();
  await warte(300);
  const alle = page.getByRole('button', { name: 'Alle Getränke …' });
  pruefe(await alle.isVisible(), `[${thema}] aufgeklappt: Chip „Alle Getränke …“ sichtbar`);
  const chipTexte = await page.locator('#anderes-getraenk button').allInnerTexts();
  pruefe(chipTexte.at(-1)?.trim() === 'Alle Getränke …' && chipTexte.length >= 2, `[${thema}] Kandidaten als Chips, „Alle Getränke …“ zuletzt`, JSON.stringify(chipTexte));
  await ueberlauf('start-anderes-getraenk');
  await alle.click();
  await warte(500);
  const blattTitel = page.getByRole('dialog').getByRole('heading', { name: 'Alle Getränke' });
  pruefe(await blattTitel.isVisible(), `[${thema}] „Alle Getränke …“ öffnet das Blatt mit allen Getränken`);
  await ueberlauf('start-alle-getraenke');
  await page.getByRole('dialog').getByRole('button', { name: 'Pour Over', exact: true }).click();
  await warte(700);
  const kartenName = (await page.locator('#naechster-name').innerText()).trim();
  pruefe(kartenName === 'Pour Over', `[${thema}] Pour Over gewählt, steht auf der Karte`, `Karte zeigt „${kartenName}“`);
  pruefe(await page.getByRole('button', { name: 'Für mehrere' }).isVisible(), `[${thema}] „Für mehrere“ steht unter „Anderes Getränk“`);
  await ueberlauf('start-pour-over');

  // ---- 4 · Aromaschule: Suche beim Riechen -----------------------------
  await geh({ name: 'uebung' });
  await page.getByRole('button', { name: 'Durchgang starten' }).click();
  await warte(700);
  await page.getByRole('button', { name: 'Liegt bereit' }).click();
  await warte(700);
  await page.getByRole('button', { name: 'Ich weiß es — direkt benennen' }).click();
  await warte(400);
  await page.getByRole('button', { name: /dein Tipp/ }).click();
  await warte(500);
  // Tastatur simulieren: Chrome auf Android verkleinert nur den visuellen
  // Viewport. Desktop-Chromium hat keine Bildschirmtastatur — der
  // visualViewport wird deshalb auf 480 px gesetzt und `resize` ausgelöst,
  // genau das Ereignis, auf das das Blatt hört.
  const TASTATUR_OBERKANTE = 480;
  await page.evaluate((h) => {
    const vv = window.visualViewport;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => h });
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
    vv.dispatchEvent(new Event('resize'));
  }, TASTATUR_OBERKANTE);
  const suche = page.getByRole('dialog').getByRole('searchbox');
  await suche.focus();
  const lagen = [];
  for (const eingabe of ['', 'a', 'ma', 'man', 'xyz', 'e']) {
    await suche.fill(eingabe);
    await warte(250);
    const lage = await page.evaluate(() => {
      const feld = document.querySelector('[role="dialog"] input[type="search"]').getBoundingClientRect();
      const flaeche = document.querySelector('[role="dialog"]').getBoundingClientRect();
      const liste = document.querySelector('[role="dialog"] [role="radiogroup"]');
      const inhalt = liste?.closest('.inhalt') ?? document.querySelector('[role="dialog"] .inhalt');
      return {
        feldOben: Math.round(feld.top),
        feldUnten: Math.round(feld.bottom),
        blattUnten: Math.round(flaeche.bottom),
        scrolltInSich: inhalt ? inhalt.scrollHeight > inhalt.clientHeight : false,
        treffer: liste ? liste.querySelectorAll('[role="radio"]').length : 0,
      };
    });
    lagen.push({ eingabe, ...lage });
  }
  const ersteLage = lagen[0];
  pruefe(lagen.every((l) => l.feldOben === ersteLage.feldOben), `[${thema}] Suchfeld springt nicht bei wechselnder Trefferzahl`, JSON.stringify(lagen.map((l) => [l.eingabe, l.treffer, l.feldOben])));
  pruefe(lagen.every((l) => l.blattUnten <= TASTATUR_OBERKANTE + 1 && l.feldUnten <= TASTATUR_OBERKANTE), `[${thema}] Feld und Liste bleiben über der Tastatur`, JSON.stringify(lagen.map((l) => l.blattUnten)));
  pruefe(lagen[0].scrolltInSich, `[${thema}] die volle Liste scrollt in sich`);
  await bild('aromaschule-suche-tastatur');
  await page.keyboard.press('Escape');
  await warte(500);
  // Tastatur wieder zu.
  await page.evaluate(() => {
    const vv = window.visualViewport;
    delete vv.height;
    delete vv.offsetTop;
    vv.dispatchEvent(new Event('resize'));
  });
  // Durchgang wieder verwerfen, damit die Übersicht beim nächsten Thema frei ist.
  await page.evaluate(async () => {
    const { bestand: b, loeschen } = await import('/src/bereiche/bestand.svelte.ts');
    for (const d of b.uebungsdurchgaenge.filter((x) => x.status !== 'abgeschlossen')) await loeschen('uebungsdurchgang', d.id);
  });

  // ---- 6 · Bestellung: Bohne wählen ------------------------------------
  await geh({ name: 'bestellungAufnehmen' });
  // Ein Gast ohne Vorgeschichte: für ihn ist nichts vorbelegt, das Blatt
  // fragt Koffein und Bohne — genau der Weg aus Julians Fehlerbericht.
  await page.getByRole('button', { name: '+ Person' }).click();
  await warte(500);
  await page.getByRole('dialog').getByRole('textbox', { name: 'Vorname' }).fill(`Gast ${thema}`);
  pruefe((await page.getByRole('dialog').getByRole('button', { name: 'Fertig', exact: true }).count()) === 0, `[${thema}] Person anlegen: kein „Fertig“, das den Namen verwirft`);
  await page.getByRole('dialog').getByRole('button', { name: 'Anlegen' }).click();
  await warte(700);
  pruefe((await page.getByRole('group', { name: 'Für wen?' }).getByRole('button', { name: `Gast ${thema}` }).getAttribute('aria-pressed')) === 'true', `[${thema}] neue Person ist angelegt und ausgewählt`);
  await page.locator('.getraenke button', { hasText: /^Cappuccino$/ }).click();
  await warte(600);
  const dialog = page.getByRole('dialog');
  pruefe(await dialog.isVisible(), `[${thema}] Getränk antippen öffnet das Positionsblatt`);
  const mitKoffein = dialog.getByRole('button', { name: 'Mit Koffein' });
  pruefe(
    (await dialog.getByRole('switch', { name: 'Entkoffeiniert' }).count()) === 0 && (await dialog.getByRole('button', { name: 'Entkoffeiniert' }).count()) === 1,
    `[${thema}] Koffein steht genau einmal zur Wahl`,
  );
  pruefe((await dialog.locator('[aria-pressed="true"]').count()) === 0, `[${thema}] ohne Vorgeschichte ist nichts vorbelegt`);
  await ueberlauf('bestellung-koffein-offen');
  if (await mitKoffein.isVisible().catch(() => false)) {
    await mitKoffein.click();
    await warte(300);
  }
  const bohnen = await bestand((b) => b.kaffees.filter((k) => k.aktiv && !k.entkoffeiniert).map((k) => k.name));
  const vorher = (await dialog.locator('.ausloeser .wert-text').innerText()).trim();
  const ziel = bohnen.find((n) => n !== vorher) ?? bohnen[0];
  await dialog.locator('.ausloeser').click();
  await warte(500);
  await page.getByRole('dialog', { name: 'Bohne' }).getByRole('radio', { name: ziel }).click();
  await warte(900);
  const positionsblatt = page.getByRole('dialog');
  pruefe((await positionsblatt.count()) === 1 && (await positionsblatt.isVisible()), `[${thema}] Bohne antippen schließt nur die Bohnenwahl, das Positionsblatt bleibt`);
  const gewaehlt = (await positionsblatt.locator('.ausloeser .wert-text').innerText().catch(() => '')).trim();
  pruefe(gewaehlt === ziel, `[${thema}] gewählte Bohne steht im Blatt`, `„${gewaehlt}“ statt „${ziel}“`);
  await positionsblatt.getByRole('button', { name: 'Hinzufügen' }).click();
  await warte(900);
  const bestellt = await page.locator('.position-haupt').allInnerTexts();
  pruefe(bestellt.some((t) => t.includes('Cappuccino') && t.includes(ziel)), `[${thema}] Position steht mit der Bohne in „Bestellt“`, JSON.stringify(bestellt));
  await ueberlauf('bestellung-bestellt');

  // ---- 7 · Plan: Werte je Bezug ----------------------------------------
  await page.locator('.unten button').click();
  await warte(1200);
  await ueberlauf('plan');
  const werteZeile = page.getByRole('button', { name: /Werte erfassen|Bezug 1 · Werte/ }).first();
  await werteZeile.click();
  await warte(500);
  const erfassung = page.getByRole('dialog');
  pruefe(await erfassung.isVisible(), `[${thema}] „Werte erfassen“ öffnet die Erfassung je Bezug`);
  await ueberlauf('plan-werte');
  await erfassung.getByRole('button', { name: 'Output erhöhen' }).click();
  await erfassung.getByRole('button', { name: 'Output erhöhen' }).click();
  await erfassung.getByRole('button', { name: 'Speichern' }).click();
  await warte(900);
  const bezug = await page.evaluate(async () => {
    const { bestand: b } = await import('/src/bereiche/bestand.svelte.ts');
    const shot = [...b.shots].filter((s) => s.durchgangId).sort((x, y) => y.ts - x.ts)[0];
    const d = shot ? b.durchgaenge.find((x) => x.id === shot.durchgangId) : undefined;
    const profil = shot ? b.profile.find((p) => p.id === shot.profilId) : undefined;
    return shot && d ? { urteil: shot.urteil, output: shot.ist.output, ziel: profil?.ziel.output, vorausgefuellt: shot.vorausgefuellt, erledigt: d.erledigt, shotId: d.shotId === shot.id } : undefined;
  });
  pruefe(!!bezug && bezug.erledigt, `[${thema}] Bezug mit Werten ist abgehakt`, JSON.stringify(bezug));
  pruefe(!!bezug && Math.abs(bezug.output - (bezug.ziel + 0.2)) < 0.01 && !bezug.vorausgefuellt?.includes('output'), `[${thema}] gemessener Output am Shot des Bezugs gespeichert`, JSON.stringify(bezug));
  pruefe(!!bezug && bezug.urteil === 'offen', `[${thema}] Urteil bleibt offen`);
  pruefe(await page.getByText(/erfasst$/).first().isVisible(), `[${thema}] Zeile zeigt die erfassten Werte`);
  await ueberlauf('plan-erfasst');
  // Bestellung abräumen
  await page.evaluate(async () => {
    const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
    const offen = b.offeneBestellung();
    if (offen) await schreiben('bestellung', { ...offen, status: 'abgebrochen' });
  }).catch(() => {});

  // ---- 8 + 9 · Historie: Stern und „Diagnose und Verkostung“ ------------
  await geh({ name: 'historie' });
  await page.locator('button.zeile').first().click();
  await warte(600);
  const shotBlatt = page.getByRole('dialog');
  pruefe(await shotBlatt.getByRole('button', { name: /Bester bisher|Stern/i }).first().isVisible().catch(() => false), `[${thema}] Shot-Blatt: Stern-Knopf oben`);
  pruefe((await shotBlatt.getByRole('switch', { name: /Bester bisher/ }).count()) === 0, `[${thema}] Shot-Blatt: keine Schalter-Zeile „Bester bisher“ mehr`);
  await ueberlauf('historie-shot-blatt');
  await shotBlatt.getByRole('button', { name: 'Diagnose und Verkostung' }).click();
  await warte(1200);
  const pfad = decodeURIComponent(new URL(page.url()).hash.slice(1));
  pruefe(/^\/historie\/[^/]+$/.test(pfad), `[${thema}] „Diagnose und Verkostung“ führt ins Shot-Blatt und bleibt dort`, pfad);
  await ueberlauf('historie-diagnose');

  // ---- 10 · Neues Getränk ------------------------------------------------
  await geh({ name: 'einstellungen' });
  await page.getByRole('button', { name: /^Getränke/ }).first().click();
  await warte(600);
  await page.getByRole('button', { name: '+ Getränk' }).click();
  await warte(600);
  pruefe(await page.getByRole('heading', { name: 'Neues Getränk' }).isVisible(), `[${thema}] „+ Getränk“ öffnet ein leeres Getränk`);
  await ueberlauf('getraenk-neu');
  const kategorieOeffnen = async () => {
    await page.locator('.formularzeile', { hasText: 'Kategorie' }).first().getByRole('button').click();
    await warte(500);
  };
  const kategorienJetzt = () => bestand((b) => [...new Set(b.getraenke.map((g) => g.kategorie))]);
  const vorhandene = await kategorienJetzt();
  await page.getByRole('textbox', { name: 'Name' }).fill('Flat White');
  await kategorieOeffnen();
  const angebot = (await page.getByRole('dialog').getByRole('radio').allInnerTexts()).map((t) => t.trim());
  pruefe(angebot.at(-1) === 'Neu anlegen' && angebot.length === vorhandene.length + 1, `[${thema}] Kategorie: die vorhandenen, zuletzt „Neu anlegen“`, JSON.stringify(angebot));
  await ueberlauf('kategorie-auswahl');
  await page.getByRole('dialog').getByRole('radio', { name: 'Neu anlegen' }).click();
  await warte(700);
  await page.getByRole('textbox', { name: 'Name der Kategorie' }).fill(` ${vorhandene[0].toUpperCase()}  `);
  await ueberlauf('kategorie-neu');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await warte(800);
  const angelegt = await bestand((b) => b.getraenke.find((g) => g.name === 'Flat White'));
  pruefe(!!angelegt && angelegt.aktiv, `[${thema}] neues Getränk ist angelegt und aktiv`);
  pruefe(angelegt?.kategorie === vorhandene[0], `[${thema}] Kategorie in anderer Schreibweise wird keine zweite`, JSON.stringify(angelegt?.kategorie));
  await geh({ name: 'getraenk', id: angelegt.id });
  await kategorieOeffnen();
  await page.getByRole('dialog').getByRole('radio', { name: 'Neu anlegen' }).click();
  await warte(700);
  await page.getByRole('textbox', { name: 'Name der Kategorie' }).fill('Sommerkarte ');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await warte(800);
  pruefe((await kategorienJetzt()).includes('Sommerkarte'), `[${thema}] neue Kategorie ist angelegt`);
}

/** Klickwege aus E7 Teil 1. */
async function e7(page, thema, { warte, geh, bestand, ueberlauf, bild }) {
  const snackbar = page.locator('.snackbar');
  const frisch = async () => {
    await geh({ name: 'historie' });
    await geh({ name: 'bar' });
  };
  const anzahlShots = () => bestand((b) => b.shots.length);

  // ---- 9 · Untere Leiste ---------------------------------------------------
  const abstaende = [];
  for (const tab of ['Bar', 'Kaffees', 'Historie', 'Aromaschule', 'Einstellungen']) {
    await page.locator('nav.leiste button', { hasText: tab }).click();
    await warte(400);
    abstaende.push(
      await page.evaluate(() => {
        const range = document.createRange();
        const r = [...document.querySelectorAll('nav.leiste .beschriftung')].map((e) => {
          range.selectNodeContents(e);
          return range.getBoundingClientRect();
        });
        return Math.min(r[0].left, innerWidth - r.at(-1).right, ...r.slice(1).map((x, i) => x.left - r[i].right));
      }),
    );
  }
  pruefe(Math.min(...abstaende) >= 6, `[${thema}] Leiste: alle fünf Wörter mit Abstand zueinander und zum Rand`, abstaende.map((a) => a.toFixed(1)).join(' · '));

  // ---- 5 · Begrüßung -------------------------------------------------------
  await frisch();
  const titel = page.locator('header.kopf h1');
  const satz = (await titel.innerText()).trim();
  pruefe(satz.length > 1 && satz !== 'Dein nächster Kaffee', `[${thema}] Begrüßung steht über der Kachel`, satz);
  const gruss = await page.evaluate(async () => {
    const m = await import('/src/domain/begruessung.ts');
    const { bestand: b } = await import('/src/bereiche/bestand.svelte.ts');
    const h1 = document.querySelector('header.kopf h1');
    const vorher = h1.textContent;
    const zeilen = (text) => {
      h1.textContent = text;
      return Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight));
    };
    const zuLang = [];
    const saetze = m.BEGRUESSUNGSSAETZE.flatMap(({ satz: s }) =>
      s.includes('{') ? [...b.getraenke.map((g) => s.replace('{Getränk}', g.name)), ...b.kaffees.map((k) => s.replace('{Bohne}', k.name))] : [s],
    ).filter((s) => !s.includes('{') && s.length <= m.HOECHSTLAENGE);
    // Der breiteste denkbare Fall: ein Name, der die Höchstlänge ausschöpft.
    saetze.push(`Mal wieder ${'Guatemala Huehuetenango Washed Anaerob'.slice(0, m.HOECHSTLAENGE - 12)}?`);
    for (const s of saetze) if (zeilen(s) > 2) zuLang.push(s);
    const serif = getComputedStyle(h1).fontFamily;
    h1.textContent = vorher;
    return { zuLang, serif, geprueft: saetze.length };
  });
  pruefe(gruss.zuLang.length === 0, `[${thema}] alle ${gruss.geprueft} Begrüßungen passen in zwei Zeilen`, JSON.stringify(gruss.zuLang));

  // ---- 2 · Bohne in der Kachel wechseln ---------------------------------------
  await frisch();
  await page.getByRole('button', { name: 'Anderes Getränk' }).click();
  await page.locator('#anderes-getraenk').getByRole('button', { name: 'Cappuccino', exact: true }).click();
  await warte(300);
  const vorShots = await anzahlShots();
  const bohnenZeile = page.getByRole('button', { name: /^Bohne wechseln/ });
  const zeilenBox = await bohnenZeile.boundingBox();
  pruefe(!!zeilenBox && zeilenBox.height >= 44, `[${thema}] Bohnenzeile ist mindestens 44 px hoch`, `${zeilenBox?.height}`);
  const bohneVorher = (await bohnenZeile.innerText()).trim();
  const begruessungVorher = await titel.innerText();
  await bohnenZeile.click();
  await warte(500);
  const bohnenBlatt = page.getByRole('dialog');
  const bohnenTexte = await bohnenBlatt.locator('button.zeile').allInnerTexts();
  pruefe(bohnenTexte.length >= 2 && bohnenTexte.every((t) => /Röstalter \d+ Tag/.test(t)), `[${thema}] Blatt zeigt die passenden Bohnen mit Röstalter`, JSON.stringify(bohnenTexte));
  await ueberlauf('start-bohnen');
  await bohnenBlatt.locator('button.zeile', { hasNotText: 'gewählt' }).first().click();
  await warte(800);
  const bohneNachher = (await bohnenZeile.innerText()).trim();
  pruefe(bohneNachher !== bohneVorher, `[${thema}] Bohnenwahl aktualisiert die Kachel`, `${bohneVorher} / ${bohneNachher}`);
  pruefe((await anzahlShots()) === vorShots, `[${thema}] Bohnenwahl bucht nichts`);

  // ---- 3 · Stift ------------------------------------------------------------
  await page.getByRole('button', { name: 'Werte anpassen' }).click();
  await warte(700);
  const hash = decodeURIComponent(new URL(page.url()).hash);
  pruefe(/\/shot\/[^/]+$/.test(hash), `[${thema}] Stift öffnet die Erfassung mit Getränk`, hash);
  await ueberlauf('erfassung');
  await page.goBack();
  await warte(700);

  // ---- 4 · „Passt“, Stern, Rückgängig -------------------------------------------
  await page.getByRole('button', { name: 'Passt', exact: true }).click();
  await warte(700);
  pruefe(await page.getByText('Gespeichert · Passt').isVisible(), `[${thema}] „Gespeichert · Passt“ steht in der Kachel`);
  pruefe((await snackbar.count()) === 0, `[${thema}] nach „Passt“ keine Snackbar`);
  const letzter = () => bestand((b) => JSON.parse(JSON.stringify([...b.shots].sort((x, y) => y.ts - x.ts)[0])));
  pruefe(!!(await letzter()).getraenkId, `[${thema}] der Shot kennt sein Getränk`);
  await page.getByRole('button', { name: 'Bester bisher' }).click();
  await warte(400);
  pruefe((await letzter()).stern === true && (await snackbar.count()) === 0, `[${thema}] Stern in der Kachel gesetzt, ohne Snackbar`);
  await ueberlauf('start-gespeichert');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await warte(500);
  pruefe((await anzahlShots()) === vorShots && (await page.getByText('Gemacht? Wie war er?').isVisible()), `[${thema}] Rückgängig nimmt den Shot zurück, die Kachel fragt wieder`);

  // ---- 4 · Bestellung: drei Getränke -------------------------------------------
  await geh({ name: 'bestellungAufnehmen' });
  await page.getByRole('group', { name: 'Für wen?' }).getByRole('button', { name: 'Ich', exact: true }).click();
  await warte(200);
  const chip = page.locator('.getraenke button', { hasText: /^\s*Cappuccino/ });
  const chipVorher = await chip.boundingBox();
  const koffeinBlatt = page.getByRole('dialog');
  for (let i = 0; i < 3; i++) {
    await chip.click();
    await warte(500);
    if (await koffeinBlatt.isVisible().catch(() => false)) {
      const mit = koffeinBlatt.getByRole('button', { name: 'Mit Koffein' });
      if (await mit.isVisible().catch(() => false)) await mit.click();
      await warte(300);
      await koffeinBlatt.getByRole('button', { name: 'Hinzufügen' }).click();
      await warte(700);
    }
  }
  const chipNachher = await chip.boundingBox();
  pruefe((await chip.innerText()).replace(/\s+/g, ' ').trim() === 'Cappuccino ×3' || (await chip.innerText()).replace(/\s+/g, '').includes('×3'), `[${thema}] Chip zeigt ×3`, await chip.innerText());
  pruefe(Math.abs(chipNachher.width - chipVorher.width) < 1.5 && Math.abs(chipNachher.x - chipVorher.x) < 1, `[${thema}] der Chip wird dabei nicht breiter`, `${chipVorher.width} / ${chipNachher.width}`);
  pruefe((await snackbar.count()) === 0 && (await page.locator('.position-haupt').count()) === 3, `[${thema}] drei Getränke bestellt, keine Snackbar über der Liste`);
  await ueberlauf('bestellung-drei');
  await page.getByRole('button', { name: /^Cappuccino .* entfernen$/ }).nth(1).click();
  await warte(500);
  pruefe((await page.locator('.position-haupt').count()) === 2 && (await snackbar.count()) === 0, `[${thema}] nach dem Entfernen verdeckt nichts die Liste`);
  const weg = page.locator('.position').nth(1);
  pruefe((await weg.innerText()).includes('entfernt'), `[${thema}] „Rückgängig“ steht an der Stelle des Entfernten`);
  await ueberlauf('bestellung-entfernt');
  await weg.getByRole('button', { name: 'Rückgängig' }).click();
  await warte(500);
  pruefe((await page.locator('.position-haupt').count()) === 3, `[${thema}] Rückgängig stellt es wieder her`);
  // Keine Zubereitung hat Zeiten hinterlegt: dann steht nirgends eine Dauer.
  const planKnopf = page.getByRole('button', { name: /^Plan zeigen/ });
  pruefe((await planKnopf.innerText()).trim() === 'Plan zeigen · 3 Getränke', `[${thema}] ohne hinterlegte Zeiten keine Dauer am Knopf`, await planKnopf.innerText());
  const bestellungVerwerfen = () =>
    page.evaluate(async () => {
      const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
      const offen = b.offeneBestellung();
      if (offen) await schreiben('bestellung', { ...JSON.parse(JSON.stringify(offen)), status: 'abgebrochen' });
    });
  await bestellungVerwerfen();

  // ---- Koffein je Zubereitung -------------------------------------------------------
  // Allein geloggt: Cappuccino entkoffeiniert, dazu jüngere Pour Over mit Koffein.
  // Eigene Packungs-Id, damit die Probe keine echte Packung leer trinkt.
  const probeShots = (anzahl, getraenk, profilId, chargeId) =>
    page.evaluate(
      async ([n, name, pid, cid]) => {
        const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
        const getraenkId = b.getraenke.find((g) => g.name === name).id;
        const profil = pid
          ? b.profile.find((p) => p.id === pid)
          : b.profile.find((p) => b.bruehgeraetVonProfil(p)?.typ === 'pourover' && !b.kaffees.find((k) => k.id === p.kaffeeId)?.entkoffeiniert && b.shots.some((s) => s.profilId === p.id));
        const vorlage = JSON.parse(JSON.stringify(b.shots.find((s) => s.profilId === profil.id)));
        const { durchgangId: _d, vorschlag: _v, stern: _s, ...rest } = vorlage;
        for (let i = 0; i < n; i++) await schreiben('shot', { ...rest, id: `pruefen-probe-${name}-${i}`, ts: Date.now() - (i + 1) * 60_000, getraenkId, urteil: 'okay', befunde: [], chargeId: cid ?? 'pruefen-probe-ohne-packung' });
      },
      [anzahl, getraenk, profilId, chargeId],
    );
  const probeShotsWeg = () =>
    page.evaluate(async () => {
      const { bestand: b, loeschen } = await import('/src/bereiche/bestand.svelte.ts');
      for (const id of b.shots.map((s) => s.id).filter((x) => x.startsWith('pruefen-probe-'))) await loeschen('shot', id);
    });
  // Die Kenia-Packung ist im Beispielbestand fast leer; der Plan unten braucht eine volle.
  await page.evaluate(async () => {
    const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
    const packung = JSON.parse(JSON.stringify(b.chargen.find((c) => c.id === 'bsp-charge-kenia-2')));
    await schreiben('charge', { ...packung, leer: false, einwaage: 2000 });
    await schreiben('kaffee', { ...JSON.parse(JSON.stringify(b.kaffees.find((k) => k.id === packung.kaffeeId))), aktuelleChargeId: packung.id });
  });
  await probeShots(20, 'Cappuccino', 'bsp-profil-decaf-espresso');
  await probeShots(14, 'Pour Over');
  await geh({ name: 'bestellungAufnehmen' });
  await page.getByRole('group', { name: 'Für wen?' }).getByRole('button', { name: 'Ich', exact: true }).click();
  for (const [name, koffein] of [['Cappuccino', 'entkoffeiniert'], ['Pour Over', 'normal']]) {
    await page.locator('.getraenke button', { hasText: new RegExp(`^\\s*${name}`) }).click();
    await warte(600);
    const wahl = page.getByRole('dialog').getByRole('button', { name: koffein === 'normal' ? 'Mit Koffein' : 'Entkoffeiniert' });
    pruefe((await wahl.getAttribute('aria-pressed')) === 'true', `[${thema}] ${name} für mich fragt nach, vorbelegt ${koffein}`);
    if (name === 'Cappuccino') await ueberlauf('bestellung-koffein-vorbelegt');
    await page.getByRole('dialog').getByRole('button', { name: 'Hinzufügen' }).click();
    await warte(700);
    const neu = await bestand((b) => b.positionen.find((p) => p.id === b.offeneBestellung()?.positionIds.at(-1))?.koffein);
    pruefe(neu === koffein, `[${thema}] ${name} kommt ${koffein === 'normal' ? 'mit Koffein' : 'entkoffeiniert'} dazu`, `${neu}`);
  }
  await bild('bestellung-koffein');
  await planKnopf.click();
  await warte(900);
  const planText = await page.locator('body').innerText();
  pruefe(/\d Durchg(ang|änge) · geht weiter/.test(planText), `[${thema}] … und keine Dauer im Plan`, planText.replace(/\s+/g, ' ').slice(0, 500));
  await bestellungVerwerfen();
  await probeShotsWeg();

  // ---- Pour Over: Wassertemperatur (28.12.2026) ------------------------------------
  const po = await bestand((b) => {
    const p = b.profile.find((x) => b.bruehgeraetVonProfil(x)?.typ === 'pourover' && x.ziel.temperatur !== undefined && x.gussplanId && b.kaffees.find((k) => k.id === x.kaffeeId)?.aktuelleChargeId);
    return { kaffeeId: p.kaffeeId, profilId: p.id, temperatur: p.ziel.temperatur, getraenkId: b.getraenke.find((g) => g.name === 'Pour Over').id };
  });
  await geh({ name: 'shot', kaffeeId: po.kaffeeId, profilId: po.profilId, getraenkId: po.getraenkId });
  const wasser = page.getByRole('textbox', { name: 'Temperatur' });
  pruefe((await wasser.inputValue()) === String(po.temperatur), `[${thema}] Pour Over: die Erfassung zeigt die Wassertemperatur`, await wasser.inputValue());
  await ueberlauf('erfassung-pour-over');
  await wasser.scrollIntoViewIfNeeded();
  await bild('erfassung-pour-over-werte');
  await wasser.fill('91');
  await wasser.blur();
  await page.getByRole('button', { name: 'Passt', exact: true }).click();
  await warte(900);
  const poShot = await letzter();
  pruefe(poShot.profilId === po.profilId && poShot.ist.temperatur === 91, `[${thema}] … und speichert sie am Shot`, JSON.stringify(poShot.ist));
  await page.evaluate(async (id) => {
    const { loeschen } = await import('/src/bereiche/bestand.svelte.ts');
    await loeschen('shot', id);
  }, poShot.id);
  await warte(4500); // Quittung ausblenden lassen

  // ---- Snackbar mit zwei Aktionen -------------------------------------------------
  await geh({ name: 'historie' });
  await page.evaluate(async () => {
    const { melden } = await import('/src/muster/snackbar.svelte.ts');
    melden({ text: 'Gespeichert', zweite: { text: '☆ Bester bisher', aktion: () => {} }, rueckgaengig: () => {} });
  });
  await warte(400);
  const lage = await page.evaluate(() => {
    const text = document.querySelector('.snackbar .text').getBoundingClientRect();
    const knoepfe = [...document.querySelectorAll('.snackbar .aktion')].map((k) => {
      const range = document.createRange();
      range.selectNodeContents(k);
      return { oben: k.getBoundingClientRect().top, zeilen: new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top))).size };
    });
    return { textUnten: text.bottom, knoepfe };
  });
  pruefe(lage.knoepfe.length === 2 && lage.knoepfe.every((k) => k.oben >= lage.textUnten - 1 && k.zeilen === 1), `[${thema}] Snackbar mit zwei Aktionen: Text oben, Aktionen darunter, kein Umbruch`, JSON.stringify(lage));
  await bild('snackbar-zwei-aktionen');
  await warte(4500);

  // ---- 6 · Neue Packung -------------------------------------------------------------
  // Julians Fall „Espresso Entcoffeiniert“: Packung 1 passt zuletzt bei 4,05,
  // Packung 2 bei 4,20, Packung 3 ist neu.
  await page.evaluate(async () => {
    const { bestand: b, schreiben, loeschen } = await import('/src/bereiche/bestand.svelte.ts');
    const kopie = (x) => JSON.parse(JSON.stringify(x));
    const TAG = 86_400_000;
    const profil = kopie(b.profile.find((p) => p.id === 'bsp-profil-decaf-espresso'));
    const vorlage = kopie(b.shots.find((s) => s.profilId === profil.id));
    for (const s of b.shots.filter((x) => x.profilId === profil.id).map(kopie)) await loeschen('shot', s.id);
    for (const c of b.chargen.filter((x) => x.kaffeeId === profil.kaffeeId).map(kopie)) await schreiben('charge', { ...c, leer: true });
    const packung = (n, tage, leer) => ({ id: `pruefen-packung-${n}`, kaffeeId: profil.kaffeeId, roestdatum: Date.now() - tage * TAG, leer, einwaage: 250, eingefroren: false });
    await schreiben('charge', packung(1, 90, true));
    await schreiben('charge', packung(2, 50, true));
    await schreiben('charge', packung(3, 9, false));
    const { durchgangId: _d, vorschlag: _v, stern: _s, muehleId: _m, ...rest } = vorlage;
    const shot = (n, packungNr, tage, mg, urteil) => ({ ...rest, id: `pruefen-packung-shot-${n}`, ts: Date.now() - tage * TAG, chargeId: `pruefen-packung-${packungNr}`, urteil, befunde: [], ist: { ...rest.ist, mg } });
    await schreiben('shot', shot(1, 1, 60, 4.05, 'okay'));
    await schreiben('shot', shot(2, 2, 40, 4.1, 'daneben'));
    await schreiben('shot', shot(3, 2, 20, 4.2, 'okay'));
    await schreiben('profil', { ...profil, modus: 'eingefahren', ziel: { ...profil.ziel, mg: 4.2 } });
    await schreiben('kaffee', { ...kopie(b.kaffees.find((k) => k.id === profil.kaffeeId)), aktuelleChargeId: 'pruefen-packung-3' });
    localStorage.setItem('bruehwerk.ki.zugang', JSON.stringify({ schluessel: 'nur-pruefung', verbunden: true, geprueftAm: Date.now() }));
  });
  const anfragen = [];
  await page.route('**/api/ki', async (route) => {
    const body = route.request().postDataJSON();
    anfragen.push(body);
    await route.fulfill({
      json: {
        ergebnis: {
          diagnose: 'Neue Packung, läuft zu langsam.',
          aenderungen: [{ parameter: 'mg', alt: 4.2, neu: 4.3 }],
          handgriff: null,
          begruendung: 'Beim letzten Wechsel wanderte der Mahlgrad auch nach gröber.',
          sicherheit: 'mittel',
        },
        nutzung: { modell: body.modell ?? 'claude-opus-5-6', eingabe: 100, ausgabe: 50, cacheLesen: 0, cacheSchreiben: 0 },
      },
    });
  });
  await page.reload(); // liest den Zugang neu ein
  await warte(1200);
  await geh({ name: 'bar' });
  const grussText = async () => (await titel.innerText()).trim();
  const istPackungsgruss = (text) => ['Frisch aufgemacht. Magst du probieren?', 'Hab was Frisches da. Auch einen?'].includes(text);
  const kachel = page.locator('section.karte');
  const andere = await grussText();
  const gemerkt = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  pruefe(!(await kachel.innerText()).includes('Decaf') && !istPackungsgruss(andere) && !gemerkt.includes('pruefen-packung-3'), `[${thema}] neue Packung wird nicht begrüßt, solange die Kachel eine andere Bohne vorschlägt`, andere);
  await probeShots(20, 'Cappuccino', 'bsp-profil-decaf-espresso', 'pruefen-packung-2');
  await frisch();
  const grussPackung = await grussText();
  pruefe((await kachel.innerText()).includes('Decaf') && istPackungsgruss(grussPackung), `[${thema}] schlägt die Kachel die Bohne vor, wird ihre neue Packung einmal begrüßt`, grussPackung);
  await bild('start-neue-packung-gruss');
  await frisch();
  pruefe(!istPackungsgruss(await grussText()), `[${thema}] … und kein zweites Mal`);
  await probeShotsWeg();
  await frisch();
  await page.getByRole('button', { name: 'Anderes Getränk' }).click();
  await page.locator('#anderes-getraenk').getByRole('button', { name: 'Cappuccino', exact: true }).click();
  await page.getByRole('button', { name: 'Anderes Getränk' }).click();
  await page.getByRole('button', { name: /^Bohne wechseln/ }).click();
  await warte(500);
  const decaf = page.getByRole('dialog').locator('button.zeile', { hasText: 'Decaf' });
  await decaf.click();
  await warte(800);
  const stufe1 = page.getByText('Neue Packung. Letztes Mal musstest du gröber: 4,05 → 4,20.');
  pruefe(await stufe1.isVisible(), `[${thema}] Stufe 1 in der Startkachel`, await page.locator('section.karte').innerText());
  const passtBox = await page.getByRole('button', { name: 'Passt', exact: true }).boundingBox();
  pruefe(passtBox.y + passtBox.height <= HOEHE - 72, `[${thema}] „Passt“ bleibt auch mit dem Hinweis ohne Scrollen erreichbar`, `${passtBox.y + passtBox.height}`);
  await ueberlauf('start-neue-packung');
  await page.getByRole('button', { name: 'Werte anpassen' }).click();
  await warte(700);
  pruefe(await stufe1.isVisible(), `[${thema}] Stufe 1 in der Erfassung`);
  await ueberlauf('erfassung-neue-packung');
  await page.getByRole('button', { name: 'Daneben', exact: true }).click();
  await warte(700);
  await page.getByRole('button', { name: 'Fertig' }).click();
  await warte(1200);
  const vorschlag = page.getByRole('dialog');
  pruefe(await vorschlag.getByText('Neue Packung, läuft zu langsam.').isVisible().catch(() => false), `[${thema}] Stufe 2: Vorschlag kommt von selbst, obwohl „Knopfdruck“ eingestellt ist`);
  const kontext = JSON.stringify(anfragen.find((a) => a.funktion === 'dialin') ?? {});
  pruefe(/packungswechsel\W+ja/.test(kontext) && !kontext.includes('pruefen-packung'), `[${thema}] die KI kennt den Packungswechsel, aber keine Ids`, kontext.slice(0, 400));
  const mgVorher = await bestand((b) => b.profile.find((p) => p.id === 'bsp-profil-decaf-espresso').ziel.mg);
  pruefe(mgVorher === 4.2, `[${thema}] das Rezept ändert sich nicht von selbst`, `${mgVorher}`);
  await ueberlauf('neue-packung-vorschlag');
  await vorschlag.getByRole('button', { name: 'Nicht jetzt' }).click();
  await warte(900);

  // Derselbe Weg aus der Startkachel: „Daneben“ führt ins Shot-Blatt, auch
  // dort öffnet „Fertig“ den Vorschlag von selbst.
  await frisch();
  await page.getByRole('button', { name: 'Anderes Getränk' }).click();
  await page.locator('#anderes-getraenk').getByRole('button', { name: 'Cappuccino', exact: true }).click();
  await warte(300);
  pruefe((await page.locator('section.karte').innerText()).includes('Decaf'), `[${thema}] die zuletzt genutzte Bohne ist jetzt der Vorschlag`);
  await page.getByRole('button', { name: 'Daneben', exact: true }).click();
  await warte(900);
  const fertig = page.getByRole('button', { name: 'Fertig' });
  await fertig.scrollIntoViewIfNeeded();
  await bild('shotblatt-daneben-neue-packung');
  await fertig.click();
  await warte(1000);
  pruefe(await page.getByRole('dialog').getByText('Neue Packung, läuft zu langsam.').isVisible().catch(() => false), `[${thema}] Stufe 2 auch nach „Daneben“ in der Startkachel`);
  await page.getByRole('dialog').getByRole('button', { name: 'Nicht jetzt' }).click();
  await warte(900);

  // ---- KI auf Knopfdruck (28.12.2026) -------------------------------------------------
  await geh({ name: 'ki' });
  await ueberlauf('ki-einstellungen');
  await bild('ki-einstellungen');
  await page.locator('button.zeile', { hasText: 'Dial-in-Vorschlag' }).click();
  await warte(600);
  await ueberlauf('ki-dialin-wann');
  await page.getByRole('dialog').locator('button.zeile', { hasText: 'Auf Knopfdruck' }).last().click();
  await warte(400);
  await bild('ki-dialin-wann');
  const modus = await bestand((b) => b.einstellungen.ki.funktionen.dialin);
  pruefe(modus.an === true && modus.knopf === true, `[${thema}] Dial-in-Vorschlag lässt sich auf „Auf Knopfdruck“ stellen`, JSON.stringify(modus));
  await page.getByRole('dialog').getByRole('button', { name: 'Fertig' }).click();
  await warte(600);
  await frisch();
  await page.getByRole('button', { name: 'Anderes Getränk' }).click();
  await page.locator('#anderes-getraenk').getByRole('button', { name: 'Cappuccino', exact: true }).click();
  await warte(300);
  const vorKnopf = anfragen.length;
  await page.getByRole('button', { name: 'Daneben', exact: true }).click();
  await warte(900);
  const holen = page.getByRole('button', { name: 'Vorschlag holen' });
  pruefe((await holen.isVisible()) && anfragen.length === vorKnopf, `[${thema}] Auf Knopfdruck: auch auf neuer Packung fragt nichts von selbst`);
  await holen.click();
  await warte(1000);
  pruefe(anfragen.length === vorKnopf + 1 && (await page.getByRole('dialog').getByText('Neue Packung, läuft zu langsam.').isVisible()), `[${thema}] … und der Knopf am Shot holt die KI`);
  await page.getByRole('dialog').getByRole('button', { name: 'Nicht jetzt' }).click();
  await warte(900);
  // Ein Vorschlag vom Regelwerk am Shot: die KI lässt sich dazuholen.
  const regelShot = await page.evaluate(async () => {
    const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
    const s = JSON.parse(JSON.stringify([...b.shots].sort((x, y) => y.ts - x.ts)[0]));
    await schreiben('shot', { ...s, vorschlag: { regelId: 'x', diagnose: 'Regel', empfehlungstext: 'Regel', zustand: 'abgelehnt', ts: Date.now(), quelle: 'regel' } });
    return s.id;
  });
  await geh({ name: 'historieShot', shotId: regelShot });
  await page.getByRole('button', { name: 'KI fragen' }).click();
  await warte(1000);
  pruefe(anfragen.length === vorKnopf + 2 && (await page.getByRole('dialog').getByText('Neue Packung, läuft zu langsam.').isVisible()), `[${thema}] „KI fragen“ holt die KI zu einem Regelwerk-Vorschlag dazu`);
  await page.getByRole('dialog').getByRole('button', { name: 'Nicht jetzt' }).click();
  await warte(900);

  // ---- Gussplan für den Hario Switch (28.12.2026) ----------------------------------------
  await page.evaluate(async (id) => {
    const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
    await schreiben('profil', { ...JSON.parse(JSON.stringify(b.profile.find((p) => p.id === id))), gussplanId: undefined });
  }, po.profilId);
  await geh({ name: 'profil', kaffeeId: po.kaffeeId, profilId: po.profilId });
  const planTypen = () => bestand((b) => b.gusslpaene.at(-1).bausteine.map((x) => x.stellung ?? x.typ).join(' '));
  await ueberlauf('gussplan-leer');
  await page.getByRole('button', { name: /^Gussplan für den Switch anlegen/ }).click();
  await warte(700);
  pruefe((await planTypen()) === 'zu guss ziehen auf warten', `[${thema}] Switch-Plan: Ventil zu, Guss, Ziehen, Ventil auf`, await planTypen());
  for (const schritt of ['Ventil', 'Ziehen lassen']) {
    await page.getByRole('button', { name: '+ Schritt', exact: true }).click();
    await warte(600);
    if (schritt === 'Ventil') await ueberlauf('gussplan-hinzufuegen');
    if (schritt === 'Ventil') await bild('gussplan-hinzufuegen');
    await page.getByRole('dialog').locator('button.zeile', { hasText: schritt }).first().click();
    await warte(900);
    await ueberlauf(`gussplan-${schritt}`);
    await bild(`gussplan-${schritt.split(' ')[0]}`);
    const zu = page.getByRole('dialog').getByRole('button', { name: 'Fertig' });
    pruefe(await zu.isVisible(), `[${thema}] ${schritt}: der neue Schritt öffnet sich gleich zum Einstellen`);
    await zu.click();
    await warte(700);
  }
  pruefe((await planTypen()) === 'zu guss ziehen auf warten zu ziehen', `[${thema}] Ventil und Ziehen lassen sich einbauen, das Ventil schlägt das Gegenteil vor`, await planTypen());
  await page.getByText('Guss 1', { exact: true }).click();
  await warte(600);
  await page.getByRole('switch', { name: 'Andere Wassertemperatur' }).click();
  await warte(500);
  await ueberlauf('gussplan-guss-temperatur');
  await bild('gussplan-guss-temperatur');
  await page.getByRole('dialog').getByRole('button', { name: 'Fertig' }).click();
  await warte(700);
  const gussTemp = await bestand((b) => b.gusslpaene.at(-1).bausteine.find((x) => x.typ === 'guss').temperaturAbweichend);
  pruefe(gussTemp === po.temperatur, `[${thema}] Guss mit eigener Temperatur, Start beim Wert des Rezepts`, `${gussTemp}`);
  await ueberlauf('gussplan-switch');
  await page.getByText('Ziehen lassen').first().scrollIntoViewIfNeeded();
  await bild('gussplan-switch');

  // ---- Notiz bei „Vorbereiten“ (31.12.2026) ------------------------------------------------
  await page.getByRole('button', { name: '+ Schritt', exact: true }).click();
  await warte(600);
  await page.getByRole('dialog').locator('button.zeile', { hasText: 'Vorbereiten' }).click();
  await warte(900);
  const notizText = 'Kocher auf 94 °C, 70 g kaltes Wasser bereitstellen';
  await page.getByRole('dialog').getByLabel('Notiz').fill(notizText);
  await ueberlauf('gussplan-vorbereiten');
  await bild('gussplan-vorbereiten');
  await page.getByRole('dialog').getByRole('button', { name: 'Fertig' }).click();
  await warte(700);
  const notiz = await bestand((b) => b.gusslpaene.at(-1).bausteine.at(-1).notiz);
  pruefe(notiz === notizText && (await page.getByText(notizText).isVisible()), `[${thema}] Vorbereiten: Notiz gespeichert und im Plan zu sehen`, `${notiz}`);
  await page.getByText(notizText).scrollIntoViewIfNeeded();
  await ueberlauf('gussplan-mit-notiz');
  await page.getByText(notizText).scrollIntoViewIfNeeded();
  await bild('gussplan-mit-notiz');

  // ---- Klicks mit Stufen: 15,0 · 15,1 · 15,2 · 16,0 (31.12.2026) ----------------------------
  // Einmal die C5 Pro, wie sie vor den Stufen im Gerät lag, einmal eine selbst
  // angelegte Klickmühle, die Schritt 0,1 und Maximum 10 der Dezimalskala behielt.
  for (const [name, muehle] of [
    ['C5 Pro', { id: 'muehle-c5-pro', name: 'Timemore Chestnut C5 Pro', kurzname: 'C5 Pro', skala: { typ: 'klicks', min: 0, max: 200, schritt: 1 }, rpmEinstellbar: false }],
    ['eigene Mühle', { id: 'pruefen-klickmuehle', name: 'Handmühle', skala: { typ: 'klicks', min: 0, max: 10, schritt: 0.1 }, rpmEinstellbar: false }],
  ]) {
    await page.evaluate(
      async ([id, m]) => {
        const { bestand: b, schreiben } = await import('/src/bereiche/bestand.svelte.ts');
        const profil = JSON.parse(JSON.stringify(b.profile.find((p) => p.id === id)));
        await schreiben('muehle', m);
        await schreiben('profil', { ...profil, muehleId: m.id, ziel: { ...profil.ziel, mg: 15 } });
      },
      [po.profilId, muehle],
    );
    await page.reload();
    await warte(1200);
    await geh({ name: 'profil', kaffeeId: po.kaffeeId, profilId: po.profilId });
    await page.locator('.parameter-raster button', { hasText: 'Klicks' }).click();
    await warte(600);
    const wert = page.getByRole('spinbutton', { name: 'Klicks' });
    const gesehen = [(await wert.innerText()).trim()];
    for (const richtung of ['erhöhen', 'erhöhen', 'erhöhen', 'verringern', 'verringern']) {
      await page.getByRole('button', { name: `Klicks ${richtung}` }).click();
      gesehen.push((await wert.innerText()).trim());
    }
    pruefe(gesehen.join(' ') === '15,0 15,1 15,2 16,0 15,2 15,1', `[${thema}] ${name}: Plus und Minus zählen in Stufen`, gesehen.join(' '));
    await bild('klicks-stufen');
    await page.getByRole('dialog').getByRole('button', { name: 'Fertig' }).click();
    await warte(700);
    const mg = await bestand((b, id) => b.profile.find((p) => p.id === id).ziel.mg, po.profilId);
    pruefe(mg === 15.1, `[${thema}] ${name}: die Stufe ist gespeichert`, `${mg}`);
  }
  await geh({ name: 'shot', kaffeeId: po.kaffeeId, profilId: po.profilId });
  const klickfeld = page.getByLabel('Klicks', { exact: true });
  const vorher = await klickfeld.inputValue();
  await klickfeld.fill('15,7');
  await klickfeld.blur();
  await warte(200);
  pruefe(vorher === '15,1' && (await klickfeld.inputValue()) === '15,2', `[${thema}] Erfassung: Stufe steht da, eine unmögliche wird die nächste`, `${vorher} → ${await klickfeld.inputValue()}`);
  await geh({ name: 'muehleBearbeiten', id: 'pruefen-klickmuehle' });
  pruefe((await page.getByLabel('Stufen je Zahl').inputValue()) === '3' && (await page.getByText('15,0 · 15,1 · 15,2 · 16,0').isVisible()), `[${thema}] Mühle: „Stufen je Zahl“ mit Beispiel`);
  await ueberlauf('muehle-stufen');
  await bild('muehle-stufen');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
