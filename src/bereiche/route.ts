/**
 * Die Adressen der App — reines TypeScript, ohne Svelte, damit ohne
 * Bildschirm testbar (tests/schichten.test.ts wuerde ein Svelte-Import hier
 * ohnehin verbieten).
 *
 * Jede Route ist ein Hash-Pfad (`#/kaffees/<id>/profil/<id>`). zuPfad und
 * ausPfad sind zueinander invers fuer jede gueltige Route — das haelt
 * route.test.ts nach. elternVon bildet die Baumstruktur ab, tabVon ordnet
 * jede Route ihrem Bereich in der unteren Leiste zu.
 */

export type Bereich = 'bar' | 'kaffees' | 'historie' | 'aromaschule' | 'einstellungen';

export type Route =
  | { name: 'bar' }
  | { name: 'bestellungAufnehmen' }
  | { name: 'bestellungPlan' }
  | { name: 'historie' }
  | { name: 'historieShot'; shotId: string }
  | { name: 'verkostung'; shotId: string }
  | { name: 'verkostungBearbeiten'; shotId: string }
  | { name: 'getraenke' }
  | { name: 'getraenk'; id: string }
  | { name: 'getraenkNeu'; vorlageId: string }
  | { name: 'kaffees' }
  | { name: 'kaffeeNeu' }
  /**
   * `neueCharge`: Kaffeeblatt mit offenem Charge-Formular — der direkte Weg
   * aus der Shot-Erfassung, wenn der Kaffee noch keine Charge hat (Audit F-11).
   */
  | { name: 'kaffee'; kaffeeId: string; neueCharge?: true }
  | { name: 'kaffeeBearbeiten'; kaffeeId: string }
  | { name: 'profil'; kaffeeId: string; profilId: string }
  | { name: 'profilBearbeiten'; kaffeeId: string; profilId: string }
  /** `getraenkId` (E7): aus dem Start oder Schnellweg weiss die Erfassung, welches Getraenk es wird. */
  | { name: 'shot'; kaffeeId: string; profilId: string; getraenkId?: string }
  | { name: 'einstellungen' }
  | { name: 'geraete' }
  /** E2 — Zubereitungen zentral (intern: Setups). */
  | { name: 'zubereitungen' }
  | { name: 'verhalten' }
  | { name: 'musterblatt' }
  | { name: 'beobachtungen' }
  | { name: 'muehle'; id: string }
  | { name: 'muehleNeu' }
  | { name: 'muehleBearbeiten'; id: string }
  | { name: 'bruehgeraet'; id: string }
  | { name: 'bruehgeraetNeu' }
  | { name: 'bruehgeraetBearbeiten'; id: string }
  | { name: 'tempReferenz' }
  | { name: 'setup'; id: string }
  | { name: 'setupNeu' }
  | { name: 'setupBearbeiten'; id: string }
  | { name: 'uebung' }
  | { name: 'uebungStatistik' }
  | { name: 'uebungLaufend' }
  | { name: 'personen' }
  | { name: 'sicherungen' }
  | { name: 'cloudSicherung' }
  /** E4 — Einstellungen → KI. */
  | { name: 'ki' };

export const START: Route = { name: 'bar' };

export function zuPfad(route: Route): string {
  switch (route.name) {
    case 'bar':
      return '/bar';
    case 'bestellungAufnehmen':
      return '/bar/bestellung/aufnehmen';
    case 'bestellungPlan':
      return '/bar/bestellung/plan';
    case 'historie':
      return '/historie';
    case 'historieShot':
      return `/historie/${route.shotId}`;
    case 'verkostung':
      return `/historie/${route.shotId}/verkostung`;
    case 'verkostungBearbeiten':
      return `/historie/${route.shotId}/verkostung/bearbeiten`;
    case 'getraenke':
      return '/getraenke';
    case 'getraenk':
      return `/getraenke/${route.id}`;
    case 'getraenkNeu':
      return `/getraenke/neu/${route.vorlageId}`;
    case 'kaffees':
      return '/kaffees';
    case 'kaffeeNeu':
      return '/kaffees/neu';
    case 'kaffee':
      return route.neueCharge ? `/kaffees/${route.kaffeeId}/charge` : `/kaffees/${route.kaffeeId}`;
    case 'kaffeeBearbeiten':
      return `/kaffees/${route.kaffeeId}/bearbeiten`;
    case 'profil':
      return `/kaffees/${route.kaffeeId}/profil/${route.profilId}`;
    case 'profilBearbeiten':
      return `/kaffees/${route.kaffeeId}/profil/${route.profilId}/bearbeiten`;
    case 'shot':
      return `/kaffees/${route.kaffeeId}/profil/${route.profilId}/shot${route.getraenkId ? `/${route.getraenkId}` : ''}`;
    case 'einstellungen':
      return '/einstellungen';
    case 'geraete':
      return '/einstellungen/geraete';
    case 'zubereitungen':
      return '/einstellungen/zubereitungen';
    case 'verhalten':
      return '/einstellungen/verhalten';
    case 'musterblatt':
      return '/einstellungen/musterblatt';
    case 'beobachtungen':
      return '/einstellungen/beobachtungen';
    case 'muehle':
      return `/einstellungen/geraete/muehle/${route.id}`;
    case 'muehleNeu':
      return '/einstellungen/geraete/muehle/neu';
    case 'muehleBearbeiten':
      return `/einstellungen/geraete/muehle/${route.id}/bearbeiten`;
    case 'bruehgeraet':
      return `/einstellungen/geraete/bruehgeraet/${route.id}`;
    case 'bruehgeraetNeu':
      return '/einstellungen/geraete/bruehgeraet/neu';
    case 'bruehgeraetBearbeiten':
      return `/einstellungen/geraete/bruehgeraet/${route.id}/bearbeiten`;
    case 'setup':
      return `/einstellungen/geraete/setup/${route.id}`;
    case 'setupNeu':
      return '/einstellungen/geraete/setup/neu';
    case 'setupBearbeiten':
      return `/einstellungen/geraete/setup/${route.id}/bearbeiten`;
    case 'tempReferenz':
      return '/einstellungen/geraete/bruehgeraet/temperatur';
    case 'uebung':
      return '/einstellungen/uebung';
    case 'uebungStatistik':
      return '/einstellungen/uebung/statistik';
    case 'uebungLaufend':
      return '/einstellungen/uebung/laufend';
    case 'personen':
      return '/einstellungen/personen';
    case 'sicherungen':
      return '/einstellungen/sicherungen';
    case 'cloudSicherung':
      return '/einstellungen/cloud';
    case 'ki':
      return '/einstellungen/ki';
  }
}

/** Unbekannte oder verstuemmelte Pfade landen auf START — kein Absturz, kein Raten. */
export function ausPfad(pfad: string): Route {
  const t = pfad.split('/').filter(Boolean);

  if (t.length === 1 && t[0] === 'bar') return { name: 'bar' };
  if (t[0] === 'bar' && t[1] === 'bestellung') {
    if (t[2] === 'aufnehmen') return { name: 'bestellungAufnehmen' };
    if (t[2] === 'plan') return { name: 'bestellungPlan' };
    // E6: die Abarbeitung ist im Plan aufgegangen — ein alter Verlaufseintrag landet dort.
    if (t[2] === 'abarbeiten') return { name: 'bestellungPlan' };
  }

  if (t[0] === 'getraenke') {
    if (t.length === 1) return { name: 'getraenke' };
    if (t.length === 2) return { name: 'getraenk', id: t[1]! };
    if (t.length === 3 && t[1] === 'neu') return { name: 'getraenkNeu', vorlageId: t[2]! };
  }

  if (t[0] === 'historie') {
    if (t.length === 1) return { name: 'historie' };
    if (t.length === 2) return { name: 'historieShot', shotId: t[1]! };
    if (t.length === 3 && t[2] === 'verkostung') return { name: 'verkostung', shotId: t[1]! };
    if (t.length === 4 && t[2] === 'verkostung' && t[3] === 'bearbeiten') return { name: 'verkostungBearbeiten', shotId: t[1]! };
  }

  if (t[0] === 'kaffees') {
    if (t.length === 1) return { name: 'kaffees' };
    if (t.length === 2 && t[1] === 'neu') return { name: 'kaffeeNeu' };
    // Ab hier ist die jeweilige Laenge geprueft — die Indizes sind also
    // belegt, auch wenn TypeScript das bei Array-Zugriff nicht selbst sieht.
    if (t.length === 2) return { name: 'kaffee', kaffeeId: t[1]! };
    if (t.length === 3 && t[2] === 'bearbeiten') return { name: 'kaffeeBearbeiten', kaffeeId: t[1]! };
    if (t.length === 3 && t[2] === 'charge') return { name: 'kaffee', kaffeeId: t[1]!, neueCharge: true };
    if (t.length === 4 && t[2] === 'profil') return { name: 'profil', kaffeeId: t[1]!, profilId: t[3]! };
    if (t.length === 5 && t[2] === 'profil' && t[4] === 'bearbeiten') {
      return { name: 'profilBearbeiten', kaffeeId: t[1]!, profilId: t[3]! };
    }
    if (t.length === 5 && t[2] === 'profil' && t[4] === 'shot') {
      return { name: 'shot', kaffeeId: t[1]!, profilId: t[3]! };
    }
    if (t.length === 6 && t[2] === 'profil' && t[4] === 'shot') {
      return { name: 'shot', kaffeeId: t[1]!, profilId: t[3]!, getraenkId: t[5]! };
    }
  }

  if (t[0] === 'einstellungen') {
    if (t.length === 1) return { name: 'einstellungen' };
    if (t.length === 2 && t[1] === 'musterblatt') return { name: 'musterblatt' };
    if (t.length === 2 && t[1] === 'beobachtungen') return { name: 'beobachtungen' };
    if (t.length === 2 && t[1] === 'uebung') return { name: 'uebung' };
    if (t.length === 3 && t[1] === 'uebung' && t[2] === 'statistik') return { name: 'uebungStatistik' };
    if (t.length === 3 && t[1] === 'uebung' && t[2] === 'laufend') return { name: 'uebungLaufend' };
    if (t.length === 2 && t[1] === 'personen') return { name: 'personen' };
    if (t.length === 2 && t[1] === 'sicherungen') return { name: 'sicherungen' };
    if (t.length === 2 && t[1] === 'cloud') return { name: 'cloudSicherung' };
    if (t.length === 2 && t[1] === 'ki') return { name: 'ki' };
    if (t.length === 2 && t[1] === 'geraete') return { name: 'geraete' };
    if (t.length === 2 && t[1] === 'zubereitungen') return { name: 'zubereitungen' };
    if (t.length === 2 && t[1] === 'verhalten') return { name: 'verhalten' };
    if (t.length === 4 && t[1] === 'geraete' && t[2] === 'bruehgeraet' && t[3] === 'temperatur') {
      return { name: 'tempReferenz' };
    }
    if (t.length === 4 && t[1] === 'geraete') {
      const typ = t[2];
      if (t[3] === 'neu') {
        if (typ === 'muehle') return { name: 'muehleNeu' };
        if (typ === 'bruehgeraet') return { name: 'bruehgeraetNeu' };
        if (typ === 'setup') return { name: 'setupNeu' };
      } else {
        const id = t[3]!;
        if (typ === 'muehle') return { name: 'muehle', id };
        if (typ === 'bruehgeraet') return { name: 'bruehgeraet', id };
        if (typ === 'setup') return { name: 'setup', id };
      }
    }
    if (t.length === 5 && t[1] === 'geraete' && t[4] === 'bearbeiten') {
      const typ = t[2];
      const id = t[3]!;
      if (typ === 'muehle') return { name: 'muehleBearbeiten', id };
      if (typ === 'bruehgeraet') return { name: 'bruehgeraetBearbeiten', id };
      if (typ === 'setup') return { name: 'setupBearbeiten', id };
    }
  }

  return START;
}

/** undefined = Tab-Wurzel, es gibt kein Eltern-Blatt mehr. */
export function elternVon(route: Route): Route | undefined {
  switch (route.name) {
    case 'bar':
    case 'historie':
    case 'kaffees':
    case 'einstellungen':
    case 'uebung':
      return undefined;
    case 'bestellungAufnehmen':
      return { name: 'bar' };
    case 'bestellungPlan':
      return { name: 'bestellungAufnehmen' };
    case 'historieShot':
      return { name: 'historie' };
    case 'getraenke':
      return { name: 'einstellungen' };
    case 'getraenk':
    case 'getraenkNeu':
      return { name: 'getraenke' };
    case 'verkostung':
      return { name: 'historieShot', shotId: route.shotId };
    case 'verkostungBearbeiten':
      return { name: 'verkostung', shotId: route.shotId };
    case 'kaffeeNeu':
      return { name: 'kaffees' };
    case 'kaffee':
      return { name: 'kaffees' };
    case 'kaffeeBearbeiten':
      return { name: 'kaffee', kaffeeId: route.kaffeeId };
    case 'profil':
      return { name: 'kaffee', kaffeeId: route.kaffeeId };
    case 'profilBearbeiten':
      return { name: 'profil', kaffeeId: route.kaffeeId, profilId: route.profilId };
    case 'shot':
      return { name: 'profil', kaffeeId: route.kaffeeId, profilId: route.profilId };
    case 'geraete':
    case 'zubereitungen':
    case 'verhalten':
    case 'musterblatt':
    case 'beobachtungen':
    case 'personen':
    case 'sicherungen':
    case 'cloudSicherung':
    case 'ki':
      return { name: 'einstellungen' };
    case 'uebungStatistik':
    case 'uebungLaufend':
      return { name: 'uebung' };
    case 'muehle':
    case 'muehleNeu':
    case 'bruehgeraet':
    case 'bruehgeraetNeu':
      return { name: 'geraete' };
    case 'setup':
    case 'setupNeu':
      return { name: 'zubereitungen' };
    case 'muehleBearbeiten':
      return { name: 'muehle', id: route.id };
    case 'bruehgeraetBearbeiten':
      return { name: 'bruehgeraet', id: route.id };
    case 'setupBearbeiten':
      return { name: 'setup', id: route.id };
    case 'tempReferenz':
      // Traegt keine id (siehe route.ts-Kopfkommentar zur Route) — dieser
      // Fall greift nur, wenn navigation.zurueck() ohne eigene
      // Verlaufstiefe auskommen muss (z. B. Direktlink auf diese Route).
      // Der normale Weg (ueber die Zeile im Formular) laeuft ueber
      // history.back() und landet unabhaengig davon richtig.
      return { name: 'geraete' };
  }
}

export function tabVon(route: Route): Bereich {
  switch (route.name) {
    case 'bar':
    case 'bestellungAufnehmen':
    case 'bestellungPlan':
      return 'bar';
    case 'historie':
    case 'historieShot':
    case 'verkostung':
    case 'verkostungBearbeiten':
      return 'historie';
    case 'uebung':
    case 'uebungStatistik':
    case 'uebungLaufend':
      return 'aromaschule';
    case 'kaffees':
    case 'kaffeeNeu':
    case 'kaffee':
    case 'kaffeeBearbeiten':
    case 'profil':
    case 'profilBearbeiten':
    case 'shot':
      return 'kaffees';
    case 'einstellungen':
    case 'geraete':
    case 'zubereitungen':
    case 'verhalten':
    case 'musterblatt':
    case 'beobachtungen':
    case 'muehle':
    case 'muehleNeu':
    case 'muehleBearbeiten':
    case 'bruehgeraet':
    case 'bruehgeraetNeu':
    case 'bruehgeraetBearbeiten':
    case 'setup':
    case 'setupNeu':
    case 'setupBearbeiten':
    case 'tempReferenz':
    case 'personen':
    case 'sicherungen':
    case 'cloudSicherung':
    case 'ki':
    case 'getraenke':
    case 'getraenk':
    case 'getraenkNeu':
      return 'einstellungen';
  }
}

export function wurzelVon(bereich: Bereich): Route {
  switch (bereich) {
    case 'bar':
      return { name: 'bar' };
    case 'historie':
      return { name: 'historie' };
    case 'aromaschule':
      return { name: 'uebung' };
    case 'kaffees':
      return { name: 'kaffees' };
    case 'einstellungen':
      return { name: 'einstellungen' };
  }
}
