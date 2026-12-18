<script lang="ts">
  // Musterblatt · Abschnitt „Bedienung und Listen“ (Strang C, E1).
  // Knopf, Kopfzeile, Zeile/Blattliste, Schalter, Segment, Chips,
  // Auswahlchips, Urteil, Kaffeekarte, Icon-Knöpfe, Leerzustand — jeder in
  // seinen Zuständen (normal, gedrückt, gewählt, deaktiviert, Fehler, leer).
  // Theme kommt vom Rahmen (Musterblatt.svelte, Umschalter hell/dunkel);
  // .muster, .thema, .zustand stehen dort global.
  import Knopf from '../../muster/Knopf.svelte';
  import Kopfzeile from '../../muster/Kopfzeile.svelte';
  import Blattliste from '../../muster/Blattliste.svelte';
  import Blattzeile from '../../muster/Blattzeile.svelte';
  import Zeile from '../../muster/Zeile.svelte';
  import Schalter from '../../muster/Schalter.svelte';
  import Segment from '../../muster/Segment.svelte';
  import Chips from '../../muster/Chips.svelte';
  import Auswahlchips from '../../muster/Auswahlchips.svelte';
  import Urteil from '../../muster/Urteil.svelte';
  import Kaffeekarte from '../../muster/Kaffeekarte.svelte';
  import BearbeitenKnopf from '../../muster/BearbeitenKnopf.svelte';
  import AktivKnopf from '../../muster/AktivKnopf.svelte';
  import ChatKnopf from '../../muster/ChatKnopf.svelte';
  import Leerzustand from '../../muster/Leerzustand.svelte';

  const nichts = () => {};

  let schalterA = $state(true);
  let schalterB = $state(false);
  let zeileSchalter = $state(true);
  let segment = $state('espresso');
  let einzel = $state<string[]>(['hell']);
  let mehrfach = $state<string[]>(['schoko', 'nuss']);
  let karteAktiv = $state(false);
  let befunde = $state('');

  const CHIP_GRUPPEN = [
    {
      titel: 'Geschmack',
      chips: [
        { id: 'sauer', label: 'zu sauer' },
        { id: 'bitter', label: 'zu bitter' },
        { id: 'duenn', label: 'dünn' },
        { id: 'flach', label: 'flach' },
        { id: 'adstringent', label: 'adstringent' },
        { id: 'brandig', label: 'brandig' },
      ],
    },
    {
      titel: 'Lauf',
      chips: [
        { id: 'schnell', label: 'zu schnell' },
        { id: 'langsam', label: 'zu langsam' },
        { id: 'ungleich', label: 'ungleichmäßig' },
      ],
    },
  ];
</script>

{#snippet iconMuehle()}
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M6 3h8l-1 5H7L6 3zM5 8h10v9H5z" stroke-linejoin="round" />
    <path d="M10 11v3" stroke-linecap="round" />
  </svg>
{/snippet}
{#snippet iconWolke()}
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M6 15h8.5a3 3 0 0 0 .3-6 4.5 4.5 0 0 0-8.6-1A3.5 3.5 0 0 0 6 15z" stroke-linejoin="round" />
  </svg>
{/snippet}
{#snippet iconHand()}
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
    <rect x="6" y="2.5" width="8" height="15" rx="2" />
    <path d="M9 14.5h2" stroke-linecap="round" />
  </svg>
{/snippet}
{#snippet iconPerson()}
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
    <circle cx="10" cy="7" r="3" />
    <path d="M4 17c1-3.2 3.3-4.8 6-4.8s5 1.6 6 4.8" stroke-linecap="round" />
  </svg>
{/snippet}
{#snippet iconMuell()}
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11" stroke-linejoin="round" stroke-linecap="round" />
  </svg>
{/snippet}

<section class="muster">
  <h2>Knopf</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">normal · primär, sekundär, text, kritisch</span>
      <div class="reihe">
        <Knopf stufe="primaer" onKlick={nichts}>speichern</Knopf>
        <Knopf stufe="sekundaer" onKlick={nichts}>abbrechen</Knopf>
        <Knopf stufe="still" onKlick={nichts}>verwerfen</Knopf>
        <Knopf stufe="kritisch" onKlick={nichts}>löschen</Knopf>
      </div>
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <div class="reihe">
        <Knopf stufe="primaer" onKlick={nichts}>speichern</Knopf>
        <Knopf stufe="sekundaer" onKlick={nichts}>abbrechen</Knopf>
        <Knopf stufe="still" onKlick={nichts}>verwerfen</Knopf>
        <Knopf stufe="kritisch" onKlick={nichts}>löschen</Knopf>
      </div>
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert — bleibt lesbar</span>
      <div class="reihe">
        <Knopf stufe="primaer" deaktiviert>speichern</Knopf>
        <Knopf stufe="sekundaer" deaktiviert>abbrechen</Knopf>
      </div>
    </div>
    <div class="zustand">
      <span class="zustand-name">besser: aktiv, mit dem, was fehlt</span>
      <Knopf stufe="primaer" breit hinweis="Es fehlt noch der Output." onKlick={nichts}>Shot speichern</Knopf>
    </div>
  </div>
</section>

<section class="muster">
  <h2>Kopfzeile</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">mit Rückweg, Untertitel und Pill-Aktion</span>
      <Kopfzeile
        titel="Gussplan"
        untertitel="V60 · 15 g auf 250 g"
        onZurueck={nichts}
        pille={{ label: '+ Schritt', onKlick: nichts }}
      />
    </div>
    <div class="zustand">
      <span class="zustand-name">Objektseite mit Icon-Knöpfen</span>
      <Kopfzeile titel="Espresso Entcoffeiniert" onZurueck={nichts}>
        {#snippet aktion()}
          <ChatKnopf href="#musterblatt" />
          <AktivKnopf aktiv={karteAktiv} onKlick={() => (karteAktiv = !karteAktiv)} />
          <BearbeitenKnopf onKlick={nichts} />
        {/snippet}
      </Kopfzeile>
    </div>
    <div class="zustand">
      <span class="zustand-name">schließen statt zurück</span>
      <Kopfzeile titel="Kaffee anlegen" schliessen onZurueck={nichts} />
    </div>
    <div class="zustand">
      <span class="zustand-name">Tab-Wurzel, ohne Rückweg</span>
      <Kopfzeile titel="Kaffees" />
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Kopfzeile titel="Gussplan" onZurueck={nichts} pille={{ label: '+ Schritt', onKlick: nichts }}>
        {#snippet aktion()}<BearbeitenKnopf onKlick={nichts} />{/snippet}
      </Kopfzeile>
    </div>
  </div>
</section>

<section class="muster">
  <h2>Zeile · Gruppe</h2>
  <div class="thema stapel">
    <Blattliste titel="Geräte">
      <Zeile titel="Mühle" wert="Timemore Sculptor 078S" icon={iconMuehle} onKlick={nichts} />
      <Zeile titel="Personen" zaehler={3} icon={iconPerson} onKlick={nichts} />
      <Zeile
        titel="Sicherung"
        wert="vor 4 Tagen"
        status={{ art: 'achtung', text: 'wartet' }}
        icon={iconWolke}
        onKlick={nichts}
      />
      <Zeile
        titel="Vibration beim Tippen"
        icon={iconHand}
        an={zeileSchalter}
        onSchalter={(a) => (zeileSchalter = a)}
      />
    </Blattliste>

    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Blattliste>
        <Zeile titel="Mühle" wert="Sculptor" icon={iconMuehle} onKlick={nichts} />
      </Blattliste>
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert · Fehler</span>
      <Blattliste>
        <Zeile titel="Aus der Cloud holen" meta="erst nach der Anmeldung" icon={iconWolke} onKlick={nichts} deaktiviert />
        <Zeile
          titel="Letzte Sicherung"
          wert="fehlgeschlagen"
          status={{ art: 'kritisch', text: 'Fehler' }}
          icon={iconWolke}
          onKlick={nichts}
        />
        <Zeile titel="Alle Daten löschen" kritisch icon={iconMuell} onKlick={nichts} />
      </Blattliste>
    </div>
    <div class="zustand">
      <span class="zustand-name">Blattzeile (bisherige Aufrufer, ohne Icon)</span>
      <Blattliste>
        <Blattzeile label="Timemore Sculptor" betont onKlick={nichts} />
        <Blattzeile label="Kaffeeklatsch, entkoffeiniert" meta="Espresso · ausgeblendet" gedaempft onKlick={nichts} />
        <Blattzeile label="Geräte verwalten" akzent onKlick={nichts} />
        <Blattzeile label="+ Setup" akzent chevron={false} onKlick={nichts} />
      </Blattliste>
    </div>
  </div>
</section>

<section class="muster">
  <h2>Schalter</h2>
  <div class="thema stapel">
    <Schalter label="entkoffeiniert" an={schalterA} onWahl={(a) => (schalterA = a)} />
    <Schalter
      label="Cooling Flush"
      meta="vor jedem Bezug spülen"
      an={schalterB}
      onWahl={(a) => (schalterB = a)}
    />
    <div class="zustand">
      <span class="zustand-name">deaktiviert</span>
      <Schalter label="PID" an={true} onWahl={nichts} deaktiviert />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Segment</h2>
  <div class="thema stapel">
    <Segment
      name="Zubereitung"
      optionen={[
        { wert: 'espresso', label: 'Espresso' },
        { wert: 'filter', label: 'Filter' },
        { wert: 'cold', label: 'Cold Brew' },
      ]}
      wert={segment}
      onWahl={(w) => (segment = w)}
    />
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt (nicht gewählte Option)</span>
      <Segment
        name="Art"
        optionen={[
          { wert: 'single', label: 'Single Origin' },
          { wert: 'blend', label: 'Blend' },
        ]}
        wert="single"
        onWahl={nichts}
      />
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert</span>
      <Segment
        name="Art"
        optionen={[
          { wert: 'single', label: 'Single Origin' },
          { wert: 'blend', label: 'Blend' },
        ]}
        wert="blend"
        onWahl={nichts}
        deaktiviert
      />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Chips · Auffälligkeit mit Stärke</h2>
  <div class="thema stapel">
    <p class="hinweis">
      Feste Position: gewählte Chips bleiben, wo sie sind, und behalten ihre Breite (Audit F-35).
    </p>
    <Chips
      gruppen={CHIP_GRUPPEN}
      start={[
        { symptomId: 'bitter', staerke: 'deutlich' },
        { symptomId: 'flach', staerke: 'leicht' },
      ]}
      onAenderung={(b) => (befunde = b.map((x) => `${x.staerke} ${x.symptomId}`).join(', '))}
    />
    <p class="hinweis">gemeldet: {befunde || '—'}</p>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Chips freitext={false} gruppen={[{ titel: 'Lauf', chips: [{ id: 'schnell', label: 'zu schnell' }] }]} />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Auswahlchips</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">Einzelauswahl</span>
      <Auswahlchips
        name="Röstgrad"
        optionen={[
          { wert: 'hell', label: 'hell' },
          { wert: 'mittel', label: 'mittel' },
          { wert: 'dunkel', label: 'dunkel' },
        ]}
        gewaehlt={einzel}
        onWahl={(g) => (einzel = g)}
      />
    </div>
    <div class="zustand">
      <span class="zustand-name">Mehrfachauswahl, stark</span>
      <Auswahlchips
        name="Aromen"
        mehrfach
        stark
        optionen={[
          { wert: 'schoko', label: 'Schokolade' },
          { wert: 'nuss', label: 'Nuss' },
          { wert: 'beere', label: 'Beere' },
          { wert: 'zitrus', label: 'Zitrus' },
          { wert: 'karamell', label: 'Karamell' },
        ]}
        gewaehlt={mehrfach}
        onWahl={(g) => (mehrfach = g)}
      />
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Auswahlchips name="Röstgrad" optionen={[{ wert: 'hell', label: 'hell' }]} gewaehlt={[]} onWahl={nichts} />
    </div>
    <div class="zustand">
      <span class="zustand-name">deaktiviert</span>
      <Auswahlchips
        name="Röstgrad"
        optionen={[
          { wert: 'hell', label: 'hell' },
          { wert: 'mittel', label: 'mittel' },
        ]}
        gewaehlt={['hell']}
        onWahl={nichts}
        deaktiviert
      />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Urteil</h2>
  <div class="thema stapel">
    <div class="zustand">
      <span class="zustand-name">leer</span>
      <Urteil />
    </div>
    <div class="zustand">
      <span class="zustand-name">gewählt · daneben</span>
      <Urteil start="daneben" />
    </div>
    <div class="zustand">
      <span class="zustand-name">gewählt · okay</span>
      <Urteil start="okay" />
    </div>
    <div class="zustand">
      <span class="zustand-name">gewählt · sehr gut</span>
      <Urteil start="sehr gut" />
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Urteil />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Kaffeekarte</h2>
  <div class="thema stapel">
    <Kaffeekarte name="Kenia Gichathaini" roester="Coffee Circle" roestgrad={2} bewertung={4.5} onOeffnen={nichts} />
    <div class="zustand">
      <span class="zustand-name">mit Auge (ausgeblendet)</span>
      <Kaffeekarte
        name="Espresso Entcoffeiniert"
        roester="Café Langen"
        roestgrad={4}
        bewertung={3.5}
        aktiv={karteAktiv}
        onOeffnen={nichts}
        onAktivWechseln={() => (karteAktiv = !karteAktiv)}
      />
    </div>
    <div class="zustand" data-vorschau="gedrueckt">
      <span class="zustand-name">gedrückt</span>
      <Kaffeekarte name="Brasil Fazenda" roester="Machhörndl" roestgrad={3} onOeffnen={nichts} />
    </div>
  </div>
</section>

<section class="muster">
  <h2>Leerzustand</h2>
  <div class="thema stapel">
    <Leerzustand text="Noch kein Kaffee" aktion={{ label: 'Kaffee anlegen', onKlick: nichts }} />
    <Leerzustand
      text="Noch keine Shots"
      erklaerung="Jeder geloggte Shot erscheint hier, der neueste oben."
    />
  </div>
</section>

<style>
  .reihe {
    display: flex;
    flex-wrap: wrap;
    gap: var(--r3);
    align-items: center;
  }
</style>
