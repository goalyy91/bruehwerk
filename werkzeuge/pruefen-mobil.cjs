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
 *       10  Einstellungen → Getränke: neues Getränk anlegen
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
    for (const thema of ['hell', 'dunkel']) {
      console.log(`\n=== ${thema} · ${BREITE} × ${HOEHE} ===`);
      const ctx = await browser.newContext({
        viewport: { width: BREITE, height: HOEHE },
        deviceScaleFactor: 1,
        colorScheme: thema === 'hell' ? 'light' : 'dark',
        locale: 'de-DE',
        timezoneId: 'Europe/Berlin',
        hasTouch: true,
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(8000);
      page.on('pageerror', (e) => fehlschlag(`[${thema}] Fehler in der Seite: ${e.message}`));
      await durchlauf(page, thema, daten);
      await ctx.close();
    }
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

async function durchlauf(page, thema, daten) {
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

  // ---- 1 · Hauptbildschirme --------------------------------------------
  console.log('Hauptbildschirme');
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
  console.log('Klickweg 2 · Anderes Getränk');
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
  console.log('Klickweg 4 · Suche beim Riechen');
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
  console.log('Klickweg 6 · Bohne in der Bestellung');
  await geh({ name: 'bestellungAufnehmen' });
  // Ein Gast ohne Vorgeschichte: für ihn ist nichts vorbelegt, das Blatt
  // fragt Koffein und Bohne — genau der Weg aus Julians Fehlerbericht.
  await page.getByRole('button', { name: '+ Person' }).click();
  await warte(500);
  await page.getByRole('dialog').getByRole('textbox', { name: 'Vorname' }).fill(`Gast ${thema}`);
  await page.getByRole('dialog').getByRole('button', { name: 'Anlegen' }).click();
  await warte(700);
  await page.locator('.getraenke button', { hasText: /^Cappuccino$/ }).click();
  await warte(600);
  const dialog = page.getByRole('dialog');
  pruefe(await dialog.isVisible(), `[${thema}] Getränk antippen öffnet das Positionsblatt`);
  const mitKoffein = dialog.getByRole('button', { name: 'Mit Koffein' });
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
  console.log('Klickweg 7 · Werte je Bezug');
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
  console.log('Klickweg 8/9 · Historie');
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
  console.log('Klickweg 10 · Neues Getränk');
  await geh({ name: 'einstellungen' });
  await page.getByRole('button', { name: /^Getränke/ }).first().click();
  await warte(600);
  await page.getByRole('button', { name: '+ Getränk' }).click();
  await warte(600);
  pruefe(await page.getByRole('heading', { name: 'Neues Getränk' }).isVisible(), `[${thema}] „+ Getränk“ öffnet ein leeres Getränk`);
  await ueberlauf('getraenk-neu');
  await page.getByRole('textbox', { name: 'Name' }).fill('Flat White');
  await page.getByRole('textbox', { name: 'Kategorie' }).fill('Milchgetränk');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await warte(800);
  const angelegt = await bestand((b) => b.getraenke.find((g) => g.name === 'Flat White'));
  pruefe(!!angelegt && angelegt.aktiv, `[${thema}] neues Getränk ist angelegt und aktiv`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
