import { describe, it, expect } from 'vitest';
import {
  baueDialinKontext,
  pruefeDialinAntwort,
  regelVorschlag,
  dialinSitzt,
  naechsterShotSatz,
  sicherheitWort,
  kiVorschlagAnzeige,
  warumZeile,
  vorausgefuellteWerte,
  SHOTS_IM_KONTEXT,
  type DialinEingabe,
  type MuehleKern,
  type MaschineKern,
  type ShotKern,
  type Werte,
} from './dialin';
import type { DialinAntwort } from './antworten';
import { diagnostiziere } from '../diagnose';
import { SPIELRAUM_VORGABE } from '../spielraum';

const TAG = 86_400_000;
const JETZT = Date.UTC(2026, 11, 19, 8);
const SCULPTOR: MuehleKern = { name: 'Timemore Sculptor 076S', skala: { typ: 'numerisch', min: 0, max: 10, schritt: 0.05 }, rpmEinstellbar: true, rpmBereich: { min: 600, max: 1600, schritt: 100 } };
const C5: MuehleKern = { name: 'Chestnut C5 Pro', skala: { typ: 'klicks', min: 0, max: 200, schritt: 1 }, rpmEinstellbar: false };
const MOZZAFIATO: MaschineKern = { name: 'Rocket Mozzafiato', typ: 'espresso', ktEinstellbar: true, fuehrungswert: 'output' };
const V60: MaschineKern = { name: 'Hario V60', typ: 'pourover', ktEinstellbar: false, fuehrungswert: 'durchlaufzeit' };
const ZIEL: Werte = { input: 18, mg: 4, output: 36, zeit: 30, pre: 5, kt: 121 };

function shot(tageZurueck: number, extra: Partial<ShotKern> = {}): ShotKern {
  return { ts: JETZT - tageZurueck * TAG, ist: { ...ZIEL, zeit: 24 }, urteil: 'daneben', befunde: [{ label: 'zu sauer', staerke: 'deutlich' }], ...extra };
}

function eingabe(shots: ShotKern[]): DialinEingabe {
  return {
    jetzt: JETZT,
    kaffee: { name: 'Huila', roester: 'Bonanza', art: 'single', herkunft: ['Kolumbien'], aufbereitung: 'washed', roestgrad: 2, entkoffeiniert: false, erkenntnisse: [{ ts: 0, text: 'mag es kurz' }] },
    packung: { roestdatum: JETZT - 12 * TAG, eingefroren: false },
    rezept: { name: 'Espresso', ziel: ZIEL, spielraum: SPIELRAUM_VORGABE, modus: 'dialin' },
    zubereitung: 'Espresso',
    muehle: SCULPTOR,
    maschine: MOZZAFIATO,
    shots,
  };
}

describe('baueDialinKontext', () => {
  it('nimmt die letzten 15 Shots, aelteste zuerst', () => {
    const shots = Array.from({ length: 20 }, (_, i) => shot(20 - i));
    const k = baueDialinKontext(eingabe(shots)) as { shots: { vorTagen: number }[] };
    expect(k.shots).toHaveLength(SHOTS_IM_KONTEXT);
    expect(k.shots[0]!.vorTagen).toBe(15);
    expect(k.shots.at(-1)!.vorTagen).toBe(1);
  });

  it('nennt Muehlenrichtung, Skala, Packungsalter und den Waermetauscher-Hinweis', () => {
    const k = baueDialinKontext(eingabe([shot(1)])) as Record<string, Record<string, unknown>>;
    expect(k['muehle']).toMatchObject({ richtung: 'höher = gröber', min: 0, max: 10, schrittweite: 0.05 });
    expect(k['packung']).toEqual({ roestdatumVorTagen: 12, eingefroren: false });
    expect(String(k['maschine']!['kessel'])).toContain('Kessel − 27 K');
  });

  it('markiert vorausgefuellte Werte — sicher, wenn erfasst; vermutlich bei alten Shots', () => {
    const erfasst = shot(2, { vorausgefuellt: ['output'] });
    const alt = shot(1, { ist: { ...ZIEL } });
    const k = baueDialinKontext(eingabe([erfasst, alt])) as { shots: Record<string, unknown>[] };
    expect(k.shots[0]!['vorausgefuellt']).toEqual(['output']);
    expect(k.shots[1]!['vermutlichVorausgefuellt']).toEqual(['output', 'zeit', 'pre']);
  });

  it('Urteile in Worten, Stern auch fuer altes „sehr gut“, fruehere Vorschlaege mit Zustand', () => {
    const k = baueDialinKontext(
      eingabe([
        shot(3, { urteil: 'sehr gut' }),
        shot(2, { urteil: 'okay', stern: true }),
        shot(1, { vorschlag: { diagnose: 'Unterextraktion', zustand: 'abgelehnt', parameter: 'mg', alt: 4, neu: 3.95 } }),
      ]),
    ) as { shots: Record<string, unknown>[] };
    expect(k.shots.map((s) => s['urteil'])).toEqual(['Passt', 'Passt', 'Daneben']);
    expect(k.shots[0]!['stern']).toBe(true);
    expect(k.shots[2]!['vorschlag']).toMatchObject({ zustand: 'abgelehnt', von: 'Regelwerk', aenderungen: [{ parameter: 'mg', alt: 4, neu: 3.95 }] });
  });

  describe('Packungswechsel (E7), Fall „Espresso Entcoffeiniert“', () => {
    const packungen = [
      { id: 'p1', roestdatum: JETZT - 90 * TAG, eingefroren: false },
      { id: 'p2', roestdatum: JETZT - 50 * TAG, eingefroren: false },
      { id: 'p3', roestdatum: JETZT - 8 * TAG, eingefroren: false },
    ];
    const auf = (tage: number, packungId: string, mg: number, urteil: string, zeit = 27) =>
      shot(tage, { packungId, urteil, muehleId: 'sculptor', ist: { ...ZIEL, mg, zeit } });
    const verlauf = [
      auf(70, 'p1', 4.1, 'daneben'),
      auf(60, 'p1', 4.05, 'okay'),
      auf(40, 'p2', 4.05, 'daneben'),
      auf(20, 'p2', 4.2, 'okay'),
      auf(1, 'p3', 4.2, 'daneben', 31),
    ];
    const kontext = (shots: ShotKern[]) => baueDialinKontext({ ...eingabe(shots), packungen }) as Record<string, unknown>;

    it('nennt Wechsel, Röstalter der vorigen Packung und den letzten passenden Mahlgrad je Packung', () => {
      const k = kontext(verlauf);
      expect(k['packungswechsel']).toBe('ja');
      expect(k['vorigePackung']).toEqual({ nr: 2, roestalterBeimLetztenShotTage: 30 });
      expect(k['packungen']).toEqual([
        { nr: 1, letzterPassenderMahlgrad: 4.05 },
        { nr: 2, letzterPassenderMahlgrad: 4.2 },
        { nr: 3, aktuell: true, letzterPassenderMahlgrad: 'noch keiner' },
      ]);
      expect((k['shots'] as { packung: number }[]).map((s) => s.packung)).toEqual([1, 1, 2, 2, 3]);
    });

    it('ist nach dem ersten „Passt“ auf der Packung kein Wechsel mehr', () => {
      expect(kontext([...verlauf.slice(0, 4), auf(2, 'p3', 4.25, 'okay'), auf(1, 'p3', 4.25, 'daneben')])['packungswechsel']).toBe('nein');
    });

    it('vergleicht keinen Mahlgrad einer anderen Mühle', () => {
      const k = kontext([{ ...verlauf[1]!, muehleId: 'k6' }, ...verlauf.slice(2)]);
      expect((k['packungen'] as unknown[])[0]).toEqual({ nr: 1, letzterPassenderMahlgrad: 'noch keiner' });
    });

    it('schickt Nummern, nie die Ids', () => {
      expect(JSON.stringify(kontext(verlauf))).not.toMatch(/"p[123]"|sculptor"/);
    });
  });

  it('kennt keine Personennamen und keine Aromaschule', () => {
    const text = JSON.stringify(baueDialinKontext(eingabe([shot(1)])));
    expect(text).not.toMatch(/person|aromaschule|uebung/i);
  });
});

describe('vorausgefuellteWerte', () => {
  it('nimmt die erfasste Liste, wenn es eine gibt — auch eine leere', () => {
    expect(vorausgefuellteWerte(shot(1, { vorausgefuellt: [], ist: { ...ZIEL } }), ZIEL)).toEqual({ felder: [], sicher: true });
  });
});

function antwort(a: Partial<DialinAntwort>): DialinAntwort {
  return { diagnose: 'Läuft zu schnell.', aenderungen: [], handgriff: null, begruendung: 'Sauer und kurz.', sicherheit: 'hoch', ...a };
}

describe('pruefeDialinAntwort', () => {
  const rahmen = { ziel: ZIEL, muehle: SCULPTOR, maschine: MOZZAFIATO };

  it('rundet auf die Schrittweite der Muehle und nimmt alt aus dem Rezept', () => {
    const p = pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'mg', alt: 9, neu: 3.93 }] }), rahmen);
    expect(p).toEqual({ ok: true, vorschlag: expect.objectContaining({ quelle: 'llm', aenderungen: [{ parameter: 'mg', alt: 4, neu: 3.95 }] }) });
  });

  it('verwirft Werte ausserhalb der Skala', () => {
    expect(pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'mg', alt: 4, neu: 10.5 }] }), rahmen).ok).toBe(false);
    expect(pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'mg', alt: 4, neu: -1 }] }), rahmen).ok).toBe(false);
  });

  it('Klicks ganzzahlig', () => {
    const p = pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'mg', alt: 0, neu: 22.4 }] }), { ziel: { ...ZIEL, mg: 24 }, muehle: C5, maschine: V60 });
    expect(p.ok && p.vorschlag.aenderungen[0]!.neu).toBe(22);
  });

  it('hoechstens zwei Aenderungen, keine doppelt', () => {
    const drei = antwort({ aenderungen: [{ parameter: 'mg', alt: 4, neu: 3.9 }, { parameter: 'output', alt: 36, neu: 38 }, { parameter: 'kt', alt: 121, neu: 120 }] });
    expect(pruefeDialinAntwort(drei, rahmen).ok).toBe(false);
    const doppelt = antwort({ aenderungen: [{ parameter: 'mg', alt: 4, neu: 3.9 }, { parameter: 'mg', alt: 4, neu: 3.85 }] });
    expect(pruefeDialinAntwort(doppelt, rahmen).ok).toBe(false);
  });

  it('rpm nur mit Drehzahl-Muehle, kt nur mit Kessel, pre nur am Siebtraeger', () => {
    const ohne = { ziel: ZIEL, muehle: C5, maschine: V60 };
    expect(pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'rpm', alt: 0, neu: 900 }] }), ohne).ok).toBe(false);
    expect(pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'kt', alt: 0, neu: 120 }] }), ohne).ok).toBe(false);
    expect(pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'pre', alt: 0, neu: 8 }] }), ohne).ok).toBe(false);
    const rpm = pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'rpm', alt: 0, neu: 940 }] }), { ...rahmen, ziel: { ...ZIEL, rpm: 1200 } });
    expect(rpm.ok && rpm.vorschlag.aenderungen[0]).toEqual({ parameter: 'rpm', alt: 1200, neu: 900 });
  });

  it('nur Handgriff ist gueltig, ohne beides nicht', () => {
    const h = pruefeDialinAntwort(antwort({ handgriff: 'Puck sauber verteilen, WDT.' }), rahmen);
    expect(h.ok && h.vorschlag.handgriff).toBe('Puck sauber verteilen, WDT.');
    expect(pruefeDialinAntwort(antwort({}), rahmen).ok).toBe(false);
  });

  it('eine Aenderung, die gerundet keine mehr ist, faellt weg', () => {
    const p = pruefeDialinAntwort(antwort({ aenderungen: [{ parameter: 'mg', alt: 4, neu: 4.01 }], handgriff: 'Tampen gerade.' }), rahmen);
    expect(p.ok && p.vorschlag.aenderungen).toEqual([]);
  });
});

describe('regelVorschlag — das Regelwerk in derselben Form', () => {
  it('Wertaenderung mit alt und neu', () => {
    const d = diagnostiziere([{ symptomId: 'sauer', staerke: 'leicht' }, { symptomId: 'duenn', staerke: 'leicht' }, { symptomId: 'schnell', staerke: 'leicht' }])!;
    const v = regelVorschlag(d, 4, 3.95);
    expect(v).toMatchObject({ quelle: 'regel', aenderungen: [{ parameter: 'mg', alt: 4, neu: 3.95 }] });
  });

  it('Verteilung wird ein Handgriff', () => {
    const d = diagnostiziere([{ symptomId: 'ungleichmaessig', staerke: 'leicht' }])!;
    const v = regelVorschlag(d, undefined, undefined);
    expect(v.aenderungen).toEqual([]);
    expect(v.handgriff).toContain('Puck-Prep');
  });
});

describe('Saetze', () => {
  const v = { quelle: 'llm' as const, diagnose: 'x', aenderungen: [{ parameter: 'mg' as const, alt: 4, neu: 4.1 }] };
  it('Bestaetigung: „Nächster Shot startet mit Mahlgrad 4,10.“', () => {
    expect(naechsterShotSatz(v, SCULPTOR.skala)).toBe('Nächster Shot startet mit Mahlgrad 4,10.');
    expect(naechsterShotSatz({ ...v, aenderungen: [{ parameter: 'mg', alt: 24, neu: 22 }] }, C5.skala)).toBe('Nächster Shot startet mit Klicks 22.');
  });

  it('Warum-Zeile: „Letzter Shot: 38 s, bitter. Mahlgrad deshalb auf 4,10.“', () => {
    expect(warumZeile({ ist: { ...ZIEL, zeit: 38 }, befunde: [{ label: 'zu bitter' }] }, v, SCULPTOR.skala)).toBe(
      'Letzter Shot: 38\u00A0s, bitter. Mahlgrad deshalb auf 4,10.',
    );
  });

  it('Warum-Zeile: eine nur vorausgefüllte Zeit ist keine Messung und bleibt weg', () => {
    expect(
      warumZeile({ ist: { ...ZIEL, zeit: 38 }, befunde: [{ label: 'zu bitter' }], zeitVorausgefuellt: true }, v, SCULPTOR.skala),
    ).toBe('Letzter Shot: bitter. Mahlgrad deshalb auf 4,10.');
    expect(warumZeile({ ist: ZIEL, befunde: [], zeitVorausgefuellt: true }, v, SCULPTOR.skala)).toBe('Mahlgrad deshalb auf 4,10.');
  });
});

describe('dialinSitzt — zwei Shots „Passt“ im Spielraum', () => {
  const rezept = { ziel: ZIEL, spielraum: SPIELRAUM_VORGABE, modus: 'dialin' as const };
  const gut = (t: number, zeit = 30) => ({ ts: JETZT - t * TAG, urteil: 'okay', ist: { output: 36.2, zeit } });

  it('zwei in Folge → ja', () => {
    expect(dialinSitzt([gut(2), gut(1)], rezept, 'output')).toBe(true);
  });

  it('einer reicht nicht, einer ausserhalb des Spielraums auch nicht', () => {
    expect(dialinSitzt([gut(1)], rezept, 'output')).toBe(false);
    expect(dialinSitzt([gut(2), gut(1, 35)], rezept, 'output')).toBe(false);
  });

  it('nur im Dial-in', () => {
    expect(dialinSitzt([gut(2), gut(1)], { ...rezept, modus: 'eingefahren' }, 'output')).toBe(false);
  });

  it('nach „Weiter einstellen“ zaehlen erst Shots danach', () => {
    expect(dialinSitzt([gut(3), gut(2), gut(1)], rezept, 'output', JETZT - 2 * TAG)).toBe(false);
    expect(dialinSitzt([gut(3), gut(2), gut(1), gut(0)], rezept, 'output', JETZT - 2 * TAG)).toBe(true);
  });

  it('ein Daneben dazwischen bricht die Folge', () => {
    expect(dialinSitzt([gut(3), { ...gut(2), urteil: 'daneben' }, gut(1)], rezept, 'output')).toBe(false);
  });
});

describe('sicherheitWort (Nachzug E4, Julian 19.12.)', () => {
  it('drei Stufen: sicher, ziemlich sicher, unsicher', () => {
    expect(sicherheitWort('hoch')).toBe('sicher');
    expect(sicherheitWort('mittel')).toBe('ziemlich sicher');
    expect(sicherheitWort('niedrig')).toBe('unsicher');
  });
});

describe('kiVorschlagAnzeige (Nachzug E4b: KI-Vorschlag in der Historie)', () => {
  const gespeichert = {
    quelle: 'llm' as const,
    modell: 'claude-opus-5-5',
    diagnose: 'Sauer und zu schnell – unterextrahiert',
    aenderungen: [
      { parameter: 'mg' as const, alt: 7.2, neu: 7.1 },
      { parameter: 'output' as const, alt: 40, neu: 38 },
    ],
    handgriff: 'Puck vorher gut verteilen.',
    begruendung: 'Die letzten drei liefen alle unter 25 s.',
    sicherheit: 'mittel' as const,
    zustand: 'abgelehnt' as const,
    ts: Date.UTC(2026, 11, 19, 12),
  };

  it('zeigt genau, was die KI gesagt hat: Modell, Diagnose, alt → neu, Handgriff, Begründung, Sicherheit, Zustand, Datum', () => {
    const a = kiVorschlagAnzeige(gespeichert, SCULPTOR.skala);
    expect(a).toEqual({
      modell: 'Opus',
      diagnose: 'Sauer und zu schnell – unterextrahiert',
      aenderungen: [
        { parameter: 'mg', name: 'Mahlgrad', alt: '7,20', neu: '7,10' },
        { parameter: 'output', name: 'Output', alt: '40\u00A0g', neu: '38\u00A0g' },
      ],
      handgriff: 'Puck vorher gut verteilen.',
      begruendung: 'Die letzten drei liefen alle unter 25 s.',
      sicherheit: 'ziemlich sicher',
      zustand: 'abgelehnt',
      datum: '19.12.2026',
    });
  });

  it('Regelwerk-Vorschläge und Vorschläge vor E4 bekommen keine KI-Anzeige', () => {
    expect(kiVorschlagAnzeige({ ...gespeichert, quelle: 'regel' })).toBeUndefined();
    expect(kiVorschlagAnzeige({ diagnose: 'Unterextraktion', zustand: 'offen' })).toBeUndefined();
    expect(kiVorschlagAnzeige(undefined)).toBeUndefined();
  });

  it('Klickmühle: Klicks statt Mahlgrad; unbekanntes Modell heißt „KI“; nur parameter/alt/neu reicht', () => {
    const a = kiVorschlagAnzeige({ quelle: 'llm', diagnose: 'Channelt', parameter: 'mg', alt: 24, neu: 22, zustand: 'offen' }, C5.skala);
    expect(a?.modell).toBe('KI');
    expect(a?.aenderungen).toEqual([{ parameter: 'mg', name: 'Klicks', alt: '24', neu: '22' }]);
    expect(a?.datum).toBeUndefined();
  });
});
