import { describe, it, expect } from 'vitest';
import { ausPfad, elternVon, tabVon, zuPfad, wurzelVon, START, type Route } from './route';

const ALLE_ROUTEN: Route[] = [
  { name: 'bar' },
  { name: 'bestellungAufnehmen' },
  { name: 'bestellungPlan' },
  { name: 'historie' },
  { name: 'historieShot', shotId: 's1' },
  { name: 'verkostung', shotId: 's1' },
  { name: 'verkostungBearbeiten', shotId: 's1' },
  { name: 'getraenke' },
  { name: 'getraenk', id: 'g1' },
  { name: 'getraenkNeu', vorlageId: 'g1' },
  { name: 'kaffees' },
  { name: 'kaffeeNeu' },
  { name: 'kaffee', kaffeeId: 'k1' },
  { name: 'kaffee', kaffeeId: 'k1', neueCharge: true },
  { name: 'kaffeeBearbeiten', kaffeeId: 'k1' },
  { name: 'profil', kaffeeId: 'k1', profilId: 'p1' },
  { name: 'profilBearbeiten', kaffeeId: 'k1', profilId: 'p1' },
  { name: 'shot', kaffeeId: 'k1', profilId: 'p1' },
  { name: 'shot', kaffeeId: 'k1', profilId: 'p1', getraenkId: 'g1' },
  { name: 'einstellungen' },
  { name: 'geraete' },
  { name: 'zubereitungen' },
  { name: 'verhalten' },
  { name: 'musterblatt' },
  { name: 'beobachtungen' },
  { name: 'muehle', id: 'm1' },
  { name: 'muehleNeu' },
  { name: 'muehleBearbeiten', id: 'm1' },
  { name: 'bruehgeraet', id: 'b1' },
  { name: 'bruehgeraetNeu' },
  { name: 'bruehgeraetBearbeiten', id: 'b1' },
  { name: 'setup', id: 's1' },
  { name: 'setupNeu' },
  { name: 'setupBearbeiten', id: 's1' },
  { name: 'tempReferenz' },
  { name: 'uebung' },
  { name: 'uebungStatistik' },
  { name: 'uebungLaufend' },
  { name: 'personen' },
  { name: 'sicherungen' },
  { name: 'cloudSicherung' },
  { name: 'ki' },
];

describe('route — Hin- und Rueckweg', () => {
  it.each(ALLE_ROUTEN.map((r) => [zuPfad(r), r] as const))('%s parst zurueck auf dieselbe Route', (_pfad, route) => {
    expect(ausPfad(zuPfad(route))).toEqual(route);
  });
});

describe('route — unbekannte Pfade', () => {
  it.each(['', '/', '/nirgendwo', '/kaffees/k1/profil', '/einstellungen/geraete/muehle', '/kaffees/k1/x/y'])(
    '%s landet auf START',
    (pfad) => {
      expect(ausPfad(pfad)).toEqual(START);
    },
  );
});

describe('route — elternVon', () => {
  it('shot -> profil -> kaffee -> kaffees -> Wurzel', () => {
    const shot: Route = { name: 'shot', kaffeeId: 'k1', profilId: 'p1' };
    const profil = elternVon(shot);
    expect(profil).toEqual({ name: 'profil', kaffeeId: 'k1', profilId: 'p1' } satisfies Route);
    const kaffee = elternVon(profil!);
    expect(kaffee).toEqual({ name: 'kaffee', kaffeeId: 'k1' } satisfies Route);
    const kaffees = elternVon(kaffee!);
    expect(kaffees).toEqual({ name: 'kaffees' } satisfies Route);
    expect(elternVon(kaffees!)).toBeUndefined();
  });

  it('kaffeeBearbeiten -> kaffee', () => {
    expect(elternVon({ name: 'kaffeeBearbeiten', kaffeeId: 'k1' })).toEqual({ name: 'kaffee', kaffeeId: 'k1' } satisfies Route);
  });

  it('profilBearbeiten -> profil', () => {
    expect(elternVon({ name: 'profilBearbeiten', kaffeeId: 'k1', profilId: 'p1' })).toEqual({
      name: 'profil',
      kaffeeId: 'k1',
      profilId: 'p1',
    } satisfies Route);
  });

  it('muehleBearbeiten -> muehle -> geraete', () => {
    const bearbeiten: Route = { name: 'muehleBearbeiten', id: 'm1' };
    const ansicht = elternVon(bearbeiten);
    expect(ansicht).toEqual({ name: 'muehle', id: 'm1' } satisfies Route);
    expect(elternVon(ansicht!)).toEqual({ name: 'geraete' } satisfies Route);
  });

  it('tempReferenz -> geraete (Fallback ohne eigene Verlaufstiefe)', () => {
    expect(elternVon({ name: 'tempReferenz' })).toEqual({ name: 'geraete' } satisfies Route);
  });

  it('verkostung -> historieShot -> historie -> Wurzel', () => {
    const verkostung: Route = { name: 'verkostung', shotId: 's1' };
    const shotblatt = elternVon(verkostung);
    expect(shotblatt).toEqual({ name: 'historieShot', shotId: 's1' } satisfies Route);
    const historie = elternVon(shotblatt!);
    expect(historie).toEqual({ name: 'historie' } satisfies Route);
    expect(elternVon(historie!)).toBeUndefined();
  });

  it('verkostungBearbeiten -> verkostung (Blatt/Bearbeiten wie bei Kaffee)', () => {
    expect(elternVon({ name: 'verkostungBearbeiten', shotId: 's1' })).toEqual({ name: 'verkostung', shotId: 's1' } satisfies Route);
  });

  it('getraenke -> einstellungen', () => {
    expect(elternVon({ name: 'getraenke' })).toEqual({ name: 'einstellungen' } satisfies Route);
  });

  it('uebungStatistik -> uebung', () => {
    expect(elternVon({ name: 'uebungStatistik' })).toEqual({ name: 'uebung' } satisfies Route);
  });

  it('uebungLaufend -> uebung', () => {
    expect(elternVon({ name: 'uebungLaufend' })).toEqual({ name: 'uebung' } satisfies Route);
  });

  it('personen -> einstellungen', () => {
    expect(elternVon({ name: 'personen' })).toEqual({ name: 'einstellungen' } satisfies Route);
  });

  it('ki -> einstellungen (E4)', () => {
    expect(elternVon({ name: 'ki' })).toEqual({ name: 'einstellungen' } satisfies Route);
    expect(tabVon({ name: 'ki' })).toBe('einstellungen');
  });

  it('sicherungen -> einstellungen', () => {
    expect(elternVon({ name: 'sicherungen' })).toEqual({ name: 'einstellungen' } satisfies Route);
  });

  it('bestellungPlan -> bestellungAufnehmen -> bar', () => {
    const plan: Route = { name: 'bestellungPlan' };
    const aufnehmen = elternVon(plan!);
    expect(aufnehmen).toEqual({ name: 'bestellungAufnehmen' } satisfies Route);
    const bar = elternVon(aufnehmen!);
    expect(bar).toEqual({ name: 'bar' } satisfies Route);
    expect(elternVon(bar!)).toBeUndefined();
  });

  it('E6: ein alter Abarbeiten-Pfad landet im Plan', () => {
    expect(ausPfad('/bar/bestellung/abarbeiten')).toEqual({ name: 'bestellungPlan' } satisfies Route);
  });

  it('getraenk und getraenkNeu -> getraenke', () => {
    expect(elternVon({ name: 'getraenk', id: 'g1' })).toEqual({ name: 'getraenke' } satisfies Route);
    expect(elternVon({ name: 'getraenkNeu', vorlageId: 'g1' })).toEqual({ name: 'getraenke' } satisfies Route);
  });

  it('muehle -> geraete -> einstellungen -> Wurzel', () => {
    const muehle: Route = { name: 'muehle', id: 'm1' };
    const geraete = elternVon(muehle);
    expect(geraete).toEqual({ name: 'geraete' } satisfies Route);
    const einstellungen = elternVon(geraete!);
    expect(einstellungen).toEqual({ name: 'einstellungen' } satisfies Route);
    expect(elternVon(einstellungen!)).toBeUndefined();
  });

  it('Tab-Wurzeln haben kein Eltern-Blatt', () => {
    for (const route of [{ name: 'bar' }, { name: 'historie' }, { name: 'uebung' }, { name: 'kaffees' }, { name: 'einstellungen' }] as Route[]) {
      expect(elternVon(route)).toBeUndefined();
    }
  });
});

describe('route — tabVon', () => {
  it.each(ALLE_ROUTEN)('%o gehoert zu einem der fuenf Bereiche', (route) => {
    expect(['bar', 'historie', 'aromaschule', 'kaffees', 'einstellungen']).toContain(tabVon(route));
  });

  it('Kaffees-Teilbaum gehoert komplett zu kaffees', () => {
    expect(tabVon({ name: 'kaffeeNeu' })).toBe('kaffees');
    expect(tabVon({ name: 'kaffee', kaffeeId: 'k1' })).toBe('kaffees');
    expect(tabVon({ name: 'kaffeeBearbeiten', kaffeeId: 'k1' })).toBe('kaffees');
    expect(tabVon({ name: 'profil', kaffeeId: 'k1', profilId: 'p1' })).toBe('kaffees');
    expect(tabVon({ name: 'profilBearbeiten', kaffeeId: 'k1', profilId: 'p1' })).toBe('kaffees');
    expect(tabVon({ name: 'shot', kaffeeId: 'k1', profilId: 'p1' })).toBe('kaffees');
  });

  it('Geraete-Teilbaum gehoert komplett zu einstellungen', () => {
    expect(tabVon({ name: 'geraete' })).toBe('einstellungen');
    expect(tabVon({ name: 'musterblatt' })).toBe('einstellungen');
    expect(tabVon({ name: 'muehle', id: 'm1' })).toBe('einstellungen');
    expect(tabVon({ name: 'muehleNeu' })).toBe('einstellungen');
    expect(tabVon({ name: 'muehleBearbeiten', id: 'm1' })).toBe('einstellungen');
    expect(tabVon({ name: 'bruehgeraet', id: 'b1' })).toBe('einstellungen');
    expect(tabVon({ name: 'setup', id: 's1' })).toBe('einstellungen');
    expect(tabVon({ name: 'tempReferenz' })).toBe('einstellungen');
    expect(tabVon({ name: 'sicherungen' })).toBe('einstellungen');
  });

  it('Getraenke-Teilbaum gehoert komplett zu einstellungen', () => {
    expect(tabVon({ name: 'getraenke' })).toBe('einstellungen');
    expect(tabVon({ name: 'getraenk', id: 'g1' })).toBe('einstellungen');
    expect(tabVon({ name: 'getraenkNeu', vorlageId: 'g1' })).toBe('einstellungen');
  });

  it('Uebung-Teilbaum gehoert komplett zu aromaschule', () => {
    expect(tabVon({ name: 'uebung' })).toBe('aromaschule');
    expect(tabVon({ name: 'uebungLaufend' })).toBe('aromaschule');
    expect(tabVon({ name: 'uebungStatistik' })).toBe('aromaschule');
  });
});

describe('route — wurzelVon', () => {
  it('jeder Bereich fuehrt auf eine Route, deren tabVon wieder derselbe Bereich ist', () => {
    for (const bereich of ['bar', 'historie', 'aromaschule', 'kaffees', 'einstellungen'] as const) {
      expect(tabVon(wurzelVon(bereich))).toBe(bereich);
    }
  });
});

describe('Weg „Charge anlegen“ aus der Shot-Erfassung (Audit F-11)', () => {
  it('ein Kaffeeblatt mit offenem Charge-Formular hat eine eigene Adresse', () => {
    const route: Route = { name: 'kaffee', kaffeeId: 'k1', neueCharge: true };
    expect(zuPfad(route)).toBe('/kaffees/k1/charge');
    expect(ausPfad('/kaffees/k1/charge')).toEqual(route);
  });

  it('gehört zum Tab Kaffees, zurück führt zur Kaffeeliste wie beim Kaffeeblatt', () => {
    const route: Route = { name: 'kaffee', kaffeeId: 'k1', neueCharge: true };
    expect(tabVon(route)).toBe('kaffees');
    expect(elternVon(route)).toEqual({ name: 'kaffees' });
  });
});
