import { ARTEN, FARBEN, JAHRESZEITEN, filtereTeile, outfitsMitTeil } from './logik.js';
import { speichereTeil, loescheTeil } from './speicher.js';
import { AENDERN_FEHLER, LOESCHEN_FEHLER } from './bausteine.js';
import { baueSicherung } from './ansicht-sicherung.js';

// Nur einmal gebaut: so bleibt die Filterwahl beim Bereichswechsel erhalten
let schrank;

export function zeige(ziel, app) {
  schrank ??= baueSchrank(app);
  ziel.replaceChildren(schrank.element);
  schrank.zeichne();
}

// ruft app.js auf, wenn sich die Daten geändert haben
export function aktualisiere() {
  if (!schrank?.element.isConnected) return;
  schrank.sicherung.verwerfe();
  schrank.zeichne();
}

function baueSchrank(app) {
  const element = document.createElement('div');
  // fester Text ohne Daten, deshalb ist innerHTML hier unbedenklich
  element.innerHTML = `
    <button type="button" class="sicherung-knopf">Sicherung</button>
    <div class="filter">
      <label>Art <select id="filter-art"><option value="">Alle</option></select></label>
      <label>Farbe <select id="filter-farbe"><option value="">Alle</option></select></label>
    </div>
    <div class="raster"></div>
    <p class="hinweis" role="status"></p>
    <button type="button" class="haupt" id="erstes-teil">Teil hinzufügen</button>

    <dialog aria-labelledby="dialog-titel">
      <div id="ansehen">
        <!-- autofocus hier, sonst klappt beim iPhone sofort das Menü „Art“ auf -->
        <h2 id="dialog-titel" tabindex="-1" autofocus>Dein Teil</h2>
        <img class="gross" alt="">
        <label class="feldname" for="teil-art">Art</label>
        <select id="teil-art"></select>
        <p id="art-gesperrt"></p>
        <div class="filter">
          <label>Farbe <select id="teil-farbe"></select></label>
          <label>Jahreszeit <select id="teil-jahreszeit"></select></label>
        </div>
        <div class="knoepfe">
          <button type="button" class="haupt" id="aendern">Ändern</button>
          <button type="button" class="neben" id="kombinieren">Damit kombinieren</button>
          <div class="paar">
            <button type="button" class="neben gefahr" id="loeschen">Löschen</button>
            <button type="button" class="neben" id="schliessen">Schließen</button>
          </div>
        </div>
      </div>
      <div id="nachfragen" hidden>
        <p id="frage"></p>
        <div class="knoepfe">
          <button type="button" class="haupt" id="abbrechen" aria-describedby="frage">Abbrechen</button>
          <button type="button" class="neben gefahr" id="wirklich-loeschen" aria-describedby="frage">Löschen</button>
        </div>
      </div>
      <p class="fehler" role="alert"></p>
    </dialog>
  `;
  const finde = (auswahl) => element.querySelector(auswahl);
  const filter = finde('.filter');
  const filterArt = finde('#filter-art');
  const filterFarbe = finde('#filter-farbe');
  const raster = finde('.raster');
  const hinweis = finde('.hinweis');
  const erstesTeil = finde('#erstes-teil');
  const dialog = finde('dialog');
  const ansehen = finde('#ansehen');
  const nachfragen = finde('#nachfragen');
  const bild = finde('.gross');
  const art = finde('#teil-art');
  const farbe = finde('#teil-farbe');
  const jahreszeit = finde('#teil-jahreszeit');
  const artGesperrt = finde('#art-gesperrt');
  const frage = finde('#frage');
  const fehlerText = finde('.fehler');
  const aendern = finde('#aendern');
  const abbrechen = finde('#abbrechen');

  const sicherung = baueSicherung(app);
  element.append(sicherung.element);
  const sicherungKnopf = finde('.sicherung-knopf');
  sicherungKnopf.addEventListener('click', () => sicherung.oeffne(sicherungKnopf));

  for (const name of ARTEN) {
    filterArt.add(new Option(name));
    art.add(new Option(name));
  }
  for (const { name } of FARBEN) {
    filterFarbe.add(new Option(name));
    farbe.add(new Option(name));
  }
  for (const name of JAHRESZEITEN) jahreszeit.add(new Option(name));

  let offen = null; // das Teil im Dialog
  let platz = 0; // seine Stelle im Raster, damit der Fokus danach in der Nähe landet
  let schreibt = false;
  let gefragtUm = 0;

  function zeichne() {
    const fokus = raster.contains(document.activeElement) && document.activeElement.dataset.id;
    const teile = filtereTeile(app.teile, filterArt.value || null, filterFarbe.value || null);

    raster.replaceChildren(...teile.map((teil) => {
      const kachel = document.createElement('button');
      kachel.type = 'button';
      kachel.dataset.id = teil.id;
      const foto = document.createElement('img');
      foto.loading = 'lazy'; // vor src setzen, sonst lädt das Bild schon
      foto.alt = `${teil.art}, ${teil.farbe}`;
      foto.src = app.fotoUrl(teil);
      kachel.append(foto);
      kachel.addEventListener('click', () => oeffne(teil));
      return kachel;
    }));

    const leer = app.teile.length === 0;
    filter.hidden = leer;
    erstesTeil.hidden = !leer;
    hinweis.textContent = leer ? 'Dein Schrank ist noch leer. Füge dein erstes Teil hinzu.'
      : teile.length === 0 ? 'Kein Teil passt zu diesem Filter.' : '';

    if (fokus) kachelVon(fokus)?.focus({ preventScroll: true });
    if (dialog.open) {
      // nach einer Änderung gelten das alte Foto und seine Adresse nicht mehr
      offen = app.teile.find((teil) => teil.id === offen.id) ?? offen;
      bild.src = app.fotoUrl(offen);
      // inzwischen in einem Outfit: eine schon gewählte andere Art würde es ungültig machen
      if (outfitsMitTeil(app.outfits, offen.id).length) art.value = offen.art;
      pruefe(); // Hinweis und Sperren passend zu den neuen Daten
    }
  }

  function kachelVon(id) {
    return [...raster.children].find((kachel) => kachel.dataset.id === id);
  }

  function oeffne(teil) {
    if (schreibt) return;
    offen = teil;
    platz = [...raster.children].indexOf(kachelVon(teil.id));
    bild.src = app.fotoUrl(teil);
    bild.alt = `${teil.art}, ${teil.farbe}`;
    art.value = teil.art;
    farbe.value = teil.farbe;
    jahreszeit.value = teil.jahreszeit;
    fehlerText.textContent = '';
    zeigeFrage(false);
    pruefe();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  // Knöpfe und Felder passend zum Stand sperren
  function pruefe() {
    const anzahl = outfitsMitTeil(app.outfits, offen.id).length;
    artGesperrt.textContent = anzahl === 0 ? ''
      : `Die Art kannst du nicht ändern, weil dieses Teil in ${anzahl} ${anzahl === 1 ? 'Outfit' : 'Outfits'} steckt.`;
    for (const feld of dialog.querySelectorAll('button, select')) feld.disabled = schreibt;
    art.disabled = schreibt || anzahl > 0;
    aendern.disabled = schreibt || (art.value === offen.art && farbe.value === offen.farbe
      && jahreszeit.value === offen.jahreszeit);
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

  // erst nach dem Übernehmen: dann steht das Raster schon richtig
  function fertig(meldung) {
    schreibt = false;
    dialog.close();
    app.melde(meldung);
  }

  art.addEventListener('change', pruefe);
  farbe.addEventListener('change', pruefe);
  jahreszeit.addEventListener('change', pruefe);

  aendern.addEventListener('click', async () => {
    let neu = { ...offen, art: art.value, farbe: farbe.value, jahreszeit: jahreszeit.value };
    if (!await schreibe(async () => { neu = await speichereTeil(neu); }, AENDERN_FEHLER, aendern)) return;
    app.uebernimm(() => {
      app.teile = [...app.teile.filter((teil) => teil.id !== neu.id), neu];
    });
    fertig('Geändert.');
  });

  finde('#kombinieren').addEventListener('click', () => {
    dialog.close(); // nicht gespeicherte Änderungen verfallen
    app.zeige('kombinieren', { teilId: offen.id });
  });

  finde('#loeschen').addEventListener('click', () => {
    const anzahl = outfitsMitTeil(app.outfits, offen.id).length;
    frage.textContent = anzahl === 0 ? 'Teil löschen?'
      : anzahl === 1 ? 'Teil löschen? 1 Outfit verschwindet mit.'
        : `Teil löschen? ${anzahl} Outfits verschwinden mit.`;
    fehlerText.textContent = '';
    gefragtUm = performance.now();
    zeigeFrage(true);
    abbrechen.focus();
  });

  abbrechen.addEventListener('click', () => {
    fehlerText.textContent = '';
    zeigeFrage(false);
    finde('#loeschen').focus();
  });

  finde('#wirklich-loeschen').addEventListener('click', async (ereignis) => {
    const knopf = ereignis.currentTarget;
    // der zweite Tipp eines Doppeltipps auf „Löschen“ darf die Frage nicht beantworten
    if (performance.now() - gefragtUm < 500) return;
    const id = offen.id;
    const outfitIds = outfitsMitTeil(app.outfits, id).map((outfit) => outfit.id);
    if (!await schreibe(() => loescheTeil(id, outfitIds), LOESCHEN_FEHLER, knopf)) return;
    app.uebernimm(() => {
      app.teile = app.teile.filter((teil) => teil.id !== id);
      app.outfits = app.outfits.filter((outfit) => !outfitIds.includes(outfit.id));
    });
    fertig('Gelöscht.');
  });

  finde('#schliessen').addEventListener('click', () => dialog.close());
  // Escape während des Schreibens würde das Ergebnis verstecken
  dialog.addEventListener('cancel', (ereignis) => {
    if (schreibt) ereignis.preventDefault();
  });

  // die Kacheln sind neu gebaut, deshalb setzen wir den Fokus selbst
  dialog.addEventListener('close', () => {
    const ziel = kachelVon(offen.id)
      ?? raster.children[Math.min(platz, raster.children.length - 1)]
      ?? (app.teile.length ? document.querySelector('#titel') : erstesTeil);
    ziel.focus();
  });

  filter.addEventListener('change', zeichne);
  erstesTeil.addEventListener('click', () => app.zeige('hinzufuegen'));

  return { element, zeichne, sicherung };
}
