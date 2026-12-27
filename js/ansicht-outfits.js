import { ANLAESSE, filtereOutfits, kuerzeName } from './logik.js';
import { speichereOutfit, loescheOutfit } from './speicher.js';
import { AENDERN_FEHLER, LOESCHEN_FEHLER, baueChip, baueOutfitBilder } from './bausteine.js';

// Nur einmal gebaut: so bleibt die Filterwahl beim Bereichswechsel erhalten
let uebersicht;

export function zeige(ziel, app) {
  uebersicht ??= baueUebersicht(app);
  ziel.replaceChildren(uebersicht.element);
  uebersicht.zeichne();
  uebersicht.zeigeWahl();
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

    <dialog aria-labelledby="outfit-titel">
      <div id="outfit-ansehen">
        <!-- autofocus hier, sonst springt beim iPhone sofort die Tastatur auf -->
        <h2 id="outfit-titel" tabindex="-1" autofocus>Dein Outfit</h2>
        <div class="outfit-vorschau gross-outfit"></div>
        <label class="feldname abstand" for="gewaehlt-name">Name (freiwillig)</label>
        <input type="text" id="gewaehlt-name" maxlength="40" autocomplete="off">
        <fieldset id="gewaehlt-anlaesse"><legend>Wofür?</legend><div class="chips"></div></fieldset>
        <div class="knoepfe">
          <button type="button" class="haupt" id="outfit-aendern">Ändern</button>
          <button type="button" class="neben" id="outfit-loeschen">Löschen</button>
          <button type="button" class="neben" id="outfit-schliessen">Schließen</button>
        </div>
      </div>
      <div id="outfit-nachfragen" hidden>
        <p id="outfit-frage">Outfit löschen? Die Kleidungsstücke bleiben im Schrank.</p>
        <div class="knoepfe">
          <button type="button" class="haupt" id="outfit-abbrechen" aria-describedby="outfit-frage">Abbrechen</button>
          <button type="button" class="neben" id="outfit-wirklich-loeschen" aria-describedby="outfit-frage">Löschen</button>
        </div>
      </div>
      <p class="fehler" role="alert"></p>
    </dialog>
  `;
  const finde = (auswahl) => element.querySelector(auswahl);
  const filter = finde('.anlassfilter');
  const raster = finde('.outfit-raster');
  const hinweis = finde('.hinweis');
  const erstesTeil = finde('#erstes-teil');
  const wuerfelLeiste = finde('.wuerfel-leiste');
  const wuerfelKnopf = finde('#neu-wuerfeln');
  const dialog = finde('dialog');
  const ansehen = finde('#outfit-ansehen');
  const nachfragen = finde('#outfit-nachfragen');
  const bilder = finde('.gross-outfit');
  const nameFeld = finde('#gewaehlt-name');
  const anlassFelder = finde('#gewaehlt-anlaesse');
  const fehlerText = finde('.fehler');
  const aendern = finde('#outfit-aendern');
  const abbrechen = finde('#outfit-abbrechen');
  const loeschen = finde('#outfit-loeschen');

  for (const name of ['Alle', ...ANLAESSE]) {
    filter.querySelector('.chips').append(baueChip('filter-anlass', name));
  }
  filter.querySelector('input').checked = true; // „Alle“
  for (const anlass of ANLAESSE) {
    anlassFelder.querySelector('.chips').append(baueChip('gewaehlt-anlass', anlass, null, 'checkbox'));
  }

  let offen = null; // das Outfit im Dialog
  let platz = 0; // seine Stelle im Raster, damit der Fokus danach in der Nähe landet
  let schreibt = false;
  let gefragtUm = 0;

  const gewaehlterFilter = () => filter.querySelector(':checked');
  const gewaehlteAnlaesse = () =>
    [...anlassFelder.querySelectorAll('input:checked')].map((feld) => feld.value);

  // die Leiste wischt seitlich: die Wahl soll zu sehen sein
  function zeigeWahl() {
    gewaehlterFilter().parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function baueKachel(outfit) {
    const kachel = document.createElement('button');
    kachel.type = 'button';
    kachel.className = 'outfit-kachel';
    kachel.dataset.id = outfit.id;

    const stapel = document.createElement('span');
    stapel.className = 'outfit-vorschau';
    const fotos = baueOutfitBilder(app, outfit.teile);
    stapel.append(...fotos);

    const titel = outfit.name || outfit.anlaesse.join(', ');
    const unterschrift = document.createElement('span');
    unterschrift.textContent = titel;

    kachel.append(stapel, unterschrift);
    // VoiceOver: „Titel. Oberteil, Rot. Unterteil, Blau“
    kachel.setAttribute('aria-label', [titel, ...fotos.map((foto) => foto.alt)].join('. '));
    kachel.addEventListener('click', () => oeffne(outfit));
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

    if (fokus) kachelVon(fokus)?.focus({ preventScroll: true });
    // nach dem Neuladen sind die alten Bildadressen ungültig
    if (dialog.open) bilder.replaceChildren(...baueOutfitBilder(app, offen.teile));
  }

  // passt das neue Outfit nicht zur Wahl, gilt wieder „Alle“
  function zeigeNeues(outfit) {
    const wahl = gewaehlterFilter().value;
    if (wahl === 'Alle' || filtereOutfits([outfit], wahl).length) return;
    filter.querySelector('input').checked = true;
    zeichne();
    zeigeWahl();
  }

  function kachelVon(id) {
    return [...raster.children].find((kachel) => kachel.dataset.id === id);
  }

  function oeffne(outfit) {
    if (schreibt) return;
    offen = outfit;
    platz = [...raster.children].indexOf(kachelVon(outfit.id));
    bilder.replaceChildren(...baueOutfitBilder(app, outfit.teile));
    nameFeld.value = outfit.name;
    for (const feld of anlassFelder.querySelectorAll('input')) {
      feld.checked = outfit.anlaesse.includes(feld.value);
    }
    fehlerText.textContent = '';
    zeigeFrage(false);
    pruefe();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  // Knöpfe und Felder passend zum Stand sperren
  function pruefe() {
    for (const feld of dialog.querySelectorAll('button, input')) feld.disabled = schreibt;
    const anlaesse = gewaehlteAnlaesse();
    const gleich = nameFeld.value.trim() === offen.name
      // sortiert verglichen: die Reihenfolge der Anlässe ist egal
      && String([...anlaesse].sort()) === String([...offen.anlaesse].sort());
    aendern.disabled = schreibt || gleich || anlaesse.length === 0;
  }

  function zeigeFrage(an) {
    ansehen.hidden = an;
    nachfragen.hidden = !an;
  }

  async function schreibe(arbeit, fehlermeldung, knopf) {
    schreibt = true;
    fehlerText.textContent = '';
    pruefe();
    try {
      await arbeit();
    } catch {
      schreibt = false;
      pruefe();
      fehlerText.textContent = fehlermeldung;
      knopf.focus(); // das Sperren hat ihm den Fokus genommen
      // ist der Dialog trotzdem zu, sieht man den Text darin nicht
      if (!dialog.open) app.melde(fehlermeldung);
      return false;
    }
    return true;
  }

  // erst nach dem Neuladen: dann steht das Raster schon richtig
  function fertig(meldung) {
    schreibt = false;
    dialog.close();
    app.melde(meldung);
  }

  nameFeld.addEventListener('input', pruefe);
  anlassFelder.addEventListener('change', pruefe);

  aendern.addEventListener('click', async () => {
    const neu = { ...offen, name: kuerzeName(nameFeld.value.trim()), anlaesse: gewaehlteAnlaesse() };
    if (!await schreibe(() => speichereOutfit(neu), AENDERN_FEHLER, aendern)) return;
    // klappt nur das Neuladen nicht, ist trotzdem gespeichert
    await app.neuLaden(() => {
      app.outfits = app.outfits.map((outfit) => (outfit.id === neu.id ? neu : outfit));
    });
    fertig('Geändert.');
  });

  loeschen.addEventListener('click', () => {
    fehlerText.textContent = '';
    gefragtUm = performance.now();
    zeigeFrage(true);
    abbrechen.focus();
  });

  abbrechen.addEventListener('click', () => {
    fehlerText.textContent = '';
    zeigeFrage(false);
    loeschen.focus();
  });

  finde('#outfit-wirklich-loeschen').addEventListener('click', async (ereignis) => {
    const knopf = ereignis.currentTarget;
    // der zweite Tipp eines Doppeltipps auf „Löschen“ darf die Frage nicht beantworten
    if (performance.now() - gefragtUm < 500) return;
    const id = offen.id;
    if (!await schreibe(() => loescheOutfit(id), LOESCHEN_FEHLER, knopf)) return;
    await app.neuLaden(() => {
      app.outfits = app.outfits.filter((outfit) => outfit.id !== id);
    });
    fertig('Gelöscht.');
  });

  finde('#outfit-schliessen').addEventListener('click', () => dialog.close());
  // Escape während des Schreibens würde das Ergebnis verstecken
  dialog.addEventListener('cancel', (ereignis) => {
    if (schreibt) ereignis.preventDefault();
  });

  // die Kacheln sind neu gebaut, deshalb setzen wir den Fokus selbst
  dialog.addEventListener('close', () => {
    const ziel = kachelVon(offen.id)
      ?? raster.children[Math.min(platz, raster.children.length - 1)]
      ?? (app.outfits.length ? gewaehlterFilter() : wuerfelKnopf);
    ziel.focus();
  });

  filter.addEventListener('change', () => {
    zeichne();
    zeigeWahl();
  });
  erstesTeil.addEventListener('click', () => app.zeige('hinzufuegen'));
  wuerfelKnopf.addEventListener('click', () => app.zeige('kombinieren'));

  return { element, zeichne, zeigeWahl, zeigeNeues };
}
