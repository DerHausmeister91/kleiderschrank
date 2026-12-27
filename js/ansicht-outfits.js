import { ANLAESSE, filtereOutfits, kuerzeName } from './logik.js';
import { speichereOutfit, loescheOutfit } from './speicher.js';
import { baueBlatt, baueChip, baueOutfitBilder } from './bausteine.js';

// Nur einmal gebaut: so bleibt die Filterwahl beim Bereichswechsel erhalten
let uebersicht;

export function zeige(ziel, app) {
  uebersicht ??= baueUebersicht(app);
  ziel.replaceChildren(uebersicht.element);
  uebersicht.zeichne();
}

// ruft app.js auf, wenn sich die Daten geändert haben
export function aktualisiere() {
  if (uebersicht?.element.isConnected) uebersicht.zeichne();
}

// Ein neues Outfit darf der Filter nicht verstecken, auch wenn man gerade woanders ist
export function zeigeNeues(outfit) {
  uebersicht?.zeigeNeues(outfit);
}

function baueUebersicht(app) {
  const element = document.createElement('div');
  // fester Text ohne Daten, deshalb ist innerHTML hier unbedenklich
  element.innerHTML = `
    <fieldset class="anlassfilter">
      <legend class="nur-vorlesen">Nach Anlass filtern</legend>
      <div class="chips"></div>
    </fieldset>
    <div class="outfit-raster"></div>
    <p class="hinweis" role="status"></p>
    <button type="button" class="haupt" id="erstes-teil">Teil hinzufügen</button>
    <div class="wuerfel-leiste">
      <button type="button" class="haupt" id="neu-wuerfeln">Neu würfeln</button>
    </div>
  `;
  const finde = (auswahl) => element.querySelector(auswahl);
  const filter = finde('.anlassfilter');
  const raster = finde('.outfit-raster');
  const hinweis = finde('.hinweis');
  const erstesTeil = finde('#erstes-teil');
  const wuerfelLeiste = finde('.wuerfel-leiste');
  const wuerfelKnopf = finde('#neu-wuerfeln');

  const blatt = baueBlatt(app, raster, {
    name: 'outfit',
    titel: 'Dein Outfit',
    inhalt: `
      <div class="outfit-vorschau gross-outfit"></div>
      <label class="feldname abstand" for="gewaehlt-name">Name (freiwillig)</label>
      <input type="text" id="gewaehlt-name" maxlength="40" autocomplete="off">
      <fieldset id="gewaehlt-anlaesse"><legend>Wofür? (mehrere möglich)</legend><div class="chips"></div></fieldset>
    `,

    fuelle(outfit) {
      bilder.replaceChildren(...baueOutfitBilder(app, outfit.teile));
      nameFeld.value = outfit.name;
      for (const feld of anlassFelder.querySelectorAll('input')) {
        feld.checked = outfit.anlaesse.includes(feld.value);
      }
    },
    sperre(outfit) {
      const anlaesse = gewaehlteAnlaesse();
      const gleich = nameFeld.value.trim() === outfit.name
        // sortiert verglichen: die Reihenfolge der Anlässe ist egal
        && String(anlaesse.sort()) === String([...outfit.anlaesse].sort());
      return !gleich && anlaesse.length > 0;
    },
    frage: () => 'Outfit löschen? Die Kleidungsstücke bleiben im Schrank.',
    async aendere(outfit) {
      const neu = { ...outfit, name: kuerzeName(nameFeld.value.trim()), anlaesse: gewaehlteAnlaesse() };
      await speichereOutfit(neu);
      return () => { app.outfits = [...app.outfits.filter(({ id }) => id !== neu.id), neu]; };
    },
    async loesche(outfit) {
      await loescheOutfit(outfit.id);
      return () => { app.outfits = app.outfits.filter(({ id }) => id !== outfit.id); };
    },
    ersatzFokus: () => (app.outfits.length ? gewaehlterFilter() : wuerfelKnopf),
  });
  element.append(blatt.dialog);
  const bilder = finde('.gross-outfit');
  const nameFeld = finde('#gewaehlt-name');
  const anlassFelder = finde('#gewaehlt-anlaesse');

  for (const name of ['Alle', ...ANLAESSE]) {
    filter.querySelector('.chips').append(baueChip('filter-anlass', name));
  }
  filter.querySelector('input').checked = true; // „Alle“
  for (const anlass of ANLAESSE) {
    anlassFelder.querySelector('.chips').append(baueChip('gewaehlt-anlass', anlass, null, 'checkbox'));
  }

  const gewaehlterFilter = () => filter.querySelector(':checked');
  const gewaehlteAnlaesse = () =>
    [...anlassFelder.querySelectorAll('input:checked')].map((feld) => feld.value);

  function baueKachel(outfit) {
    const kachel = document.createElement('button');
    kachel.type = 'button';
    kachel.className = 'outfit-kachel';
    kachel.dataset.id = outfit.id;

    const stapel = document.createElement('span');
    stapel.className = 'outfit-vorschau';
    stapel.append(...baueOutfitBilder(app, outfit.teile));
    const fotos = [...stapel.querySelectorAll('img')];

    const titel = outfit.name || outfit.anlaesse.join(', ');
    const unterschrift = document.createElement('span');
    unterschrift.textContent = titel;

    kachel.append(stapel, unterschrift);
    // VoiceOver: „Titel. Oberteil, Rot. Unterteil, Blau“
    kachel.setAttribute('aria-label', [titel, ...fotos.map((foto) => foto.alt)].join('. '));
    kachel.addEventListener('click', () => blatt.oeffne(outfit));
    return kachel;
  }

  function zeichne() {
    const fokus = raster.contains(document.activeElement) && document.activeElement.dataset.id;
    const wahl = gewaehlterFilter().value;
    const outfits = filtereOutfits(app.outfits, wahl === 'Alle' ? null : wahl);
    raster.replaceChildren(...outfits.map(baueKachel));

    const ohneTeile = app.teile.length === 0;
    filter.hidden = ohneTeile || app.outfits.length === 0;
    wuerfelLeiste.hidden = ohneTeile;
    erstesTeil.hidden = !ohneTeile;
    hinweis.textContent = ohneTeile ? 'Füge zuerst ein paar Kleidungsstücke hinzu.'
      : app.outfits.length === 0 ? 'Noch keine Outfits. Würfle dein erstes!'
        : outfits.length === 0 ? 'Für diesen Anlass hast du noch kein Outfit.' : '';

    if (fokus) blatt.kachelVon(fokus)?.focus({ preventScroll: true });
    // nach einer Änderung können alte Bildadressen ungültig sein
    if (blatt.dialog.open) bilder.replaceChildren(...baueOutfitBilder(app, blatt.offen.teile));
  }

  // passt das neue Outfit nicht zur Wahl, gilt wieder „Alle“
  function zeigeNeues(outfit) {
    const wahl = gewaehlterFilter().value;
    if (wahl === 'Alle' || filtereOutfits([outfit], wahl).length) return;
    filter.querySelector('input').checked = true;
    zeichne();
  }

  filter.addEventListener('change', zeichne);
  erstesTeil.addEventListener('click', () => app.zeige('hinzufuegen'));
  wuerfelKnopf.addEventListener('click', () => app.zeige('kombinieren'));

  return { element, zeichne, zeigeNeues };
}
