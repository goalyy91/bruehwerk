import { describe, it, expect } from 'vitest';
import { Kaffee, Bruehgeraet, Muehle, Shot, Profil, Gussplan, GussBaustein, Groessen, Tasting, Aromaset, Uebung, Uebungsantwort, Uebungsdurchgang } from './index';
import { MUEHLE_K6, BRUEHGERAET_MOZZAFIATO, BRUEHGERAET_BIALETTI_1 } from '../stammdaten';
import { AROMASET_SCA, AROMASET_LENEZ } from '../aromen';

const KAFFEE_BASIS = {
  id: 'k1',
  name: 'Testkaffee',
  roester: 'Testroester',
  aktiv: true,
  art: 'single' as const,
  entkoffeiniert: false,
};

describe('Kaffee — Grenzfaelle', () => {
  it('Roestgrad 0 faellt durch', () => {
    expect(Kaffee.safeParse({ ...KAFFEE_BASIS, roestgrad: 0 }).success).toBe(false);
  });

  it('Roestgrad 6 faellt durch', () => {
    expect(Kaffee.safeParse({ ...KAFFEE_BASIS, roestgrad: 6 }).success).toBe(false);
  });

  it('Roestgrad 1 und 5 sind gueltig', () => {
    expect(Kaffee.safeParse({ ...KAFFEE_BASIS, roestgrad: 1 }).success).toBe(true);
    expect(Kaffee.safeParse({ ...KAFFEE_BASIS, roestgrad: 5 }).success).toBe(true);
  });

  it('Ohne roestgrad/aufbereitung/botanik ist ein Kaffee trotzdem gueltig — die Notion-Migration liefert sie nicht', () => {
    expect(Kaffee.safeParse(KAFFEE_BASIS).success).toBe(true);
  });

  it('botanik muss auf 100 summieren', () => {
    expect(Kaffee.safeParse({ ...KAFFEE_BASIS, botanik: { arabicaProzent: 70, robustaProzent: 40 } }).success).toBe(false);
    expect(Kaffee.safeParse({ ...KAFFEE_BASIS, botanik: { arabicaProzent: 70, robustaProzent: 30 } }).success).toBe(true);
  });

  it('ein altes status-Feld (offen/angebrochen/leer) laesst sich weiterhin lesen — es faellt dabei weg (UX-2)', () => {
    const ergebnis = Kaffee.safeParse({ ...KAFFEE_BASIS, status: 'angebrochen' });
    expect(ergebnis.success).toBe(true);
    if (ergebnis.success) expect(ergebnis.data).not.toHaveProperty('status');
  });
});

describe('Bruehgeraet — K7 (Moka fuehrt nichts)', () => {
  it('Moka mit fuehrungswert schlaegt fehl', () => {
    const kaputt = { ...BRUEHGERAET_BIALETTI_1, fuehrungswert: 'output' as const };
    expect(Bruehgeraet.safeParse(kaputt).success).toBe(false);
  });

  it('Moka mit fuehrungswert null ist gueltig (Stammdaten)', () => {
    expect(Bruehgeraet.safeParse(BRUEHGERAET_BIALETTI_1).success).toBe(true);
  });

  it('Espresso mit fuehrungswert ist gueltig (Stammdaten)', () => {
    expect(Bruehgeraet.safeParse(BRUEHGERAET_MOZZAFIATO).success).toBe(true);
  });
});

describe('Muehle — rpmBereich nur mit rpmEinstellbar', () => {
  it('rpmBereich ohne rpmEinstellbar schlaegt fehl', () => {
    const kaputt = { ...MUEHLE_K6, rpmBereich: { min: 0, max: 100, schritt: 1 } };
    expect(Muehle.safeParse(kaputt).success).toBe(false);
  });

  it('K6 aus den Stammdaten ist gueltig', () => {
    expect(Muehle.safeParse(MUEHLE_K6).success).toBe(true);
  });
});

describe('Shot und Profil — Grundform', () => {
  const ZIEL = { input: 18, mg: 65, output: 36, zeit: 25 };

  it('ein minimaler, gueltiger Shot laesst sich parsen', () => {
    const shot = {
      id: 's1',
      ts: Date.now(),
      kaffeeId: 'k1',
      chargeId: 'c1',
      profilId: 'p1',
      setupId: 'su1',
      ist: ZIEL,
      istHerkunft: {},
      portionen: 1,
      urteil: 'okay',
    };
    expect(Shot.safeParse(shot).success).toBe(true);
  });

  it('portionen 3 ist gueltig (K18 — die 3er-Bialetti bedient drei Tassen)', () => {
    const shot = {
      id: 's1',
      ts: Date.now(),
      kaffeeId: 'k1',
      chargeId: 'c1',
      profilId: 'p1',
      setupId: 'su1',
      ist: ZIEL,
      istHerkunft: {},
      portionen: 3,
      urteil: 'okay',
    };
    expect(Shot.safeParse(shot).success).toBe(true);
  });

  it('portionen ausserhalb {1,2,3} schlaegt fehl', () => {
    const shot = {
      id: 's1',
      ts: Date.now(),
      kaffeeId: 'k1',
      chargeId: 'c1',
      profilId: 'p1',
      setupId: 'su1',
      ist: ZIEL,
      istHerkunft: {},
      portionen: 4,
      urteil: 'okay',
    };
    expect(Shot.safeParse(shot).success).toBe(false);
  });

  it('ein minimales, gueltiges Profil laesst sich parsen', () => {
    const profil = {
      id: 'p1',
      kaffeeId: 'k1',
      setupId: 'su1',
      name: 'Espresso',
      standard: true,
      ziel: ZIEL,
      spielraum: { zeit: 2, output: 0.4, durchlaufzeit: 5 },
      modus: 'dialin',
    };
    expect(Profil.safeParse(profil).success).toBe(true);
  });
});

describe('GussBaustein — sechs typisierte Bausteine plus Altbestand', () => {
  it('jeder Konzept-Baustein ist gueltig', () => {
    const bausteine: unknown[] = [
      { typ: 'vorbereiten', filterSpuelen: true, gefaessVorwaermen: false },
      { typ: 'bloom', menge: 50, dauer: 30 },
      { typ: 'guss', zielmenge: 150, dauer: 30, muster: 'spirale' },
      { typ: 'agitation', art: 'rao-spin' },
      { typ: 'warten', modus: 'bis-durchgelaufen' },
      { typ: 'bypass', menge: 20, temperatur: 90 },
    ];
    for (const b of bausteine) expect(GussBaustein.safeParse(b).success).toBe(true);
  });

  it('die alte generische Form (Notion-Migration) bleibt gueltig', () => {
    const alt = { typ: 'frei', menge: 50, dauer: 30, rolle: 'Bloom', text: 'gleichmaessig durchfeuchten' };
    expect(GussBaustein.safeParse(alt).success).toBe(true);
  });

  it('ein unbekannter typ faellt durch', () => {
    expect(GussBaustein.safeParse({ typ: 'unbekannt', menge: 1 }).success).toBe(false);
  });

  it('guss ohne Muster ist gueltig — Muster ist optional', () => {
    expect(GussBaustein.safeParse({ typ: 'guss', zielmenge: 300 }).success).toBe(true);
  });

  it('ein Gussplan mit gemischten Bausteintypen ist gueltig', () => {
    const plan = {
      id: 'g1',
      name: 'V60 Standard',
      gesamtwasser: 300,
      lesart: 'kumulativ',
      bausteine: [
        { typ: 'bloom', menge: 50, dauer: 30 },
        { typ: 'guss', zielmenge: 300, muster: 'zentrum' },
        { typ: 'frei', menge: 0, rolle: 'Warten', text: 'bis durchgelaufen' },
      ],
    };
    expect(Gussplan.safeParse(plan).success).toBe(true);
  });
});

describe('Groessen — fuenf Stufen, keine zehn (K52, konzept.md:764)', () => {
  const GUELTIG = { saeure: 2, koerper: 2, bitterkeit: 2, aroma: 0, suesse: 4, nachklang: 2 };

  it('Index 0..4 ist gueltig', () => {
    expect(Groessen.safeParse(GUELTIG).success).toBe(true);
  });

  it('Index 5 (altes 0-10-Kontinuum) faellt durch', () => {
    expect(Groessen.safeParse({ ...GUELTIG, saeure: 5 }).success).toBe(false);
  });

  it('negativer Index faellt durch', () => {
    expect(Groessen.safeParse({ ...GUELTIG, saeure: -1 }).success).toBe(false);
  });

  it('ein Kommawert faellt durch — die Treppe kennt nur ganze Staebe', () => {
    expect(Groessen.safeParse({ ...GUELTIG, saeure: 2.5 }).success).toBe(false);
  });
});

describe('Tasting — Bindung an den Shot', () => {
  it('ein minimales Tasting ohne Aromen/Auffaelligkeiten ist gueltig', () => {
    const tasting = {
      id: 't1',
      shotId: 's1',
      groessen: { saeure: 2, koerper: 2, bitterkeit: 2, aroma: 2, suesse: 2, nachklang: 2 },
    };
    expect(Tasting.safeParse(tasting).success).toBe(true);
  });
});

describe('Aromaset — drei feste Ebenen (K55)', () => {
  it('AROMASET_SCA aus daten/aromen.ts ist gueltig und nicht platzhalter', () => {
    const ergebnis = Aromaset.safeParse(AROMASET_SCA);
    expect(ergebnis.success).toBe(true);
    if (ergebnis.success) expect(ergebnis.data.platzhalter).toBe(false);
  });

  it('AROMASET_LENEZ ist gueltig, traegt 60 Flaeschchen mit echten Namen', () => {
    const ergebnis = Aromaset.safeParse(AROMASET_LENEZ);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.platzhalter).toBe(false);
    const anzahl = ergebnis.data.kategorien.flatMap((k) => k.gruppen).flatMap((g) => g.aromen).length;
    expect(anzahl).toBe(60);
  });

  it('eine Kategorie ohne Gruppen faellt durch', () => {
    const kaputt = { ...AROMASET_SCA, kategorien: [{ id: 'x', label: 'X', gruppen: [] }] };
    expect(Aromaset.safeParse(kaputt).success).toBe(false);
  });
});

describe('Uebung — zwei Aufgabenarten statt einer (Aromapaket, Etappe 3)', () => {
  const NEU = { id: 'u1', setId: 's1', aromaId: 'flaeschchen-21' };

  it('ein neuer Datensatz ohne Angaben bekommt zwei leere Zaehlerpaare und keine Verwechslungen', () => {
    const ergebnis = Uebung.safeParse(NEU);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.benennen).toEqual({ versuche: 0, treffer: 0 });
    expect(ergebnis.data.unterscheiden).toEqual({ versuche: 0, treffer: 0 });
    expect(ergebnis.data.verwechslungen).toEqual({});
  });

  it('liest einen Datensatz von vor der Erweiterung weiter — versuche/treffer werden zu benennen', () => {
    const alt = { ...NEU, versuche: 7, treffer: 3, letzterVersuch: 1000 };
    const ergebnis = Uebung.safeParse(alt);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.benennen).toEqual({ versuche: 7, treffer: 3 });
    expect(ergebnis.data.unterscheiden).toEqual({ versuche: 0, treffer: 0 });
    expect(ergebnis.data.letzterVersuch).toBe(1000);
  });

  it('ein vollstaendiger neuer Datensatz mit beiden Arten und Verwechslungen ist gueltig', () => {
    const voll = {
      ...NEU,
      benennen: { versuche: 5, treffer: 4 },
      unterscheiden: { versuche: 3, treffer: 3 },
      verwechslungen: { 'flaeschchen-40': 2, 'flaeschchen-41': 1 },
    };
    const ergebnis = Uebung.safeParse(voll);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data).toMatchObject(voll);
  });

  it('ein "aussenseiter"-Feld aus der zurueckgebauten dritten Aufgabenart wird stillschweigend fallengelassen', () => {
    const mitAltlast = { ...NEU, aussenseiter: { versuche: 4, treffer: 2 } };
    const ergebnis = Uebung.safeParse(mitAltlast);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data).not.toHaveProperty('aussenseiter');
  });
});

describe('Uebung — Leitner-Felder, Aromapaket Etappe 6 (Neubau nach Lastenheft)', () => {
  const NEU = { id: 'u1', setId: 's1', aromaId: 'flaeschchen-21' };

  it('ein Altdatensatz ohne box/stufe/familienSerie bleibt lesbar — box/stufe fehlen, familienSerie startet bei 0', () => {
    const alt = { ...NEU, versuche: 7, treffer: 3, letzterVersuch: 1000 };
    const ergebnis = Uebung.safeParse(alt);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.box).toBeUndefined();
    expect(ergebnis.data.stufe).toBeUndefined();
    expect(ergebnis.data.familienSerie).toBe(0);
  });

  it('ein vollstaendiger neuer Datensatz mit Box, Faelligkeit, Stufe und Familienserie ist gueltig', () => {
    const voll = { ...NEU, box: 3, faellig: 2000, stufe: 'b', familienSerie: 2 };
    const ergebnis = Uebung.safeParse(voll);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data).toMatchObject({ box: 3, faellig: 2000, stufe: 'b', familienSerie: 2 });
  });

  it('eine Box ausserhalb von 1..5 faellt durch', () => {
    expect(Uebung.safeParse({ ...NEU, box: 6 }).success).toBe(false);
    expect(Uebung.safeParse({ ...NEU, box: 0 }).success).toBe(false);
  });

  it('eine unbekannte Stufe faellt durch', () => {
    expect(Uebung.safeParse({ ...NEU, stufe: 'd' }).success).toBe(false);
  });
});

describe('Uebungsantwort — ein Datensatz je Antwort, Aromapaket Etappe 6', () => {
  const BASIS = {
    id: 'a1',
    durchgangId: 'd1',
    setId: 's1',
    aromaId: 'flaeschchen-21',
    form: 'freierAbruf',
    stufe: 'c',
    zeitstempel: 1000,
  };

  it('eine gescorte Antwort mit Ergebnis ist gueltig, unerwarteteNummer defaultet auf false', () => {
    const ergebnis = Uebungsantwort.safeParse({ ...BASIS, getipptId: 'flaeschchen-21', ergebnis: 'richtig' });
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.unerwarteteNummer).toBe(false);
  });

  it('eine "reverse"-Antwort traegt die Selbsteinschaetzung als Ergebnis, ohne stufe', () => {
    const { stufe: _stufe, ...ohneStufe } = BASIS;
    const ergebnis = Uebungsantwort.safeParse({ ...ohneStufe, form: 'reverse', ergebnis: 'richtig' });
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.stufe).toBeUndefined();
  });

  it('eine "kontrast"-Antwort ohne stufe ist gueltig — Kontrastpaare sind an keine Lernstufe gebunden', () => {
    const { stufe: _stufe, ...ohneStufe } = BASIS;
    expect(Uebungsantwort.safeParse({ ...ohneStufe, form: 'kontrast', ergebnis: 'falsch' }).success).toBe(true);
  });

  it('eine unbekannte Uebungsform faellt durch', () => {
    expect(Uebungsantwort.safeParse({ ...BASIS, form: 'kontrastpaar' }).success).toBe(false);
  });
});

describe('Uebungsdurchgang — der laufende oder abgeschlossene Durchgang, Aromapaket Etappe 6', () => {
  const NORMAL = {
    id: 'd1',
    setId: 's1',
    verdeckt: Array.from({ length: 12 }, (_, i) => `flaeschchen-${i + 1}`),
    abgefragt: Array.from({ length: 8 }, (_, i) => `flaeschchen-${i + 1}`),
    zusatz: Array.from({ length: 4 }, (_, i) => `flaeschchen-${i + 9}`),
    begonnenAm: 1000,
  };

  it('ein neuer normaler Durchgang bekommt Art "normal" und Status "bereitlegen" als Standard, beantwortet startet leer', () => {
    const ergebnis = Uebungsdurchgang.safeParse(NORMAL);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.art).toBe('normal');
    expect(ergebnis.data.status).toBe('bereitlegen');
    expect(ergebnis.data.beantwortet).toEqual([]);
  });

  it('ein Kontrastdurchgang mit nur zwei verdeckten Fläschchen und leerem Zusatz ist gueltig', () => {
    const kontrast = {
      id: 'd2',
      setId: 's1',
      art: 'kontrast',
      verdeckt: ['flaeschchen-51', 'flaeschchen-53'],
      abgefragt: ['flaeschchen-51', 'flaeschchen-53'],
      begonnenAm: 1000,
    };
    const ergebnis = Uebungsdurchgang.safeParse(kontrast);
    expect(ergebnis.success).toBe(true);
    if (!ergebnis.success) return;
    expect(ergebnis.data.zusatz).toEqual([]);
  });

  it('ein Reverse-Durchgang mit genau einem Aroma ist gueltig', () => {
    const reverse = {
      id: 'd3',
      setId: 's1',
      art: 'reverse',
      verdeckt: ['flaeschchen-21'],
      abgefragt: ['flaeschchen-21'],
      begonnenAm: 1000,
    };
    expect(Uebungsdurchgang.safeParse(reverse).success).toBe(true);
  });
});

describe('GETRAENK_ZU_ZUBEREITUNG deckt die Start-Getränke ab (Audit F-05)', () => {
  it('jeder Startgetränk-Name führt zu seiner Zubereitung', async () => {
    const { GETRAENK_ZU_ZUBEREITUNG } = await import('./kaffee');
    const { GETRAENKE } = await import('../stammdaten-getraenke');
    for (const g of GETRAENKE) expect(GETRAENK_ZU_ZUBEREITUNG[g.name.toLowerCase()]).toBe(g.zubereitung);
  });
});
