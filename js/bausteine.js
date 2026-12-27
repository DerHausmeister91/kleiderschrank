// Was mehrere Bereiche gleich brauchen

export const SPEICHERFEHLER = 'Speichern hat nicht geklappt. Vielleicht ist der Speicher deines iPhones voll. Deine Eingaben sind noch da.';
const AENDERN_FEHLER = 'Ändern hat nicht geklappt. Versuche es noch einmal.';
const LOESCHEN_FEHLER = 'Löschen hat nicht geklappt. Es ist noch alles da.';

// Die Bilder eines Outfits, in der Reihenfolge der ids
export function baueOutfitBilder(app, teileIds) {
  // flatMap: ein Teil, das es nicht mehr gibt, fällt einfach weg
  const bilder = teileIds.flatMap((id) => {
    const teil = app.teile.find((t) => t.id === id);
    if (!teil) return [];
    const foto = document.createElement('img');
    foto.loading = 'lazy'; // vor src setzen, sonst lädt das Bild schon
    foto.alt = `${teil.art}, ${teil.farbe}`;
    foto.dataset.art = teil.art; // danach ordnet style.css die Teile an
    foto.src = app.fotoUrl(teil);
    return [foto];
  });
  const amRand = (bild) => ['Jacke', 'Schuhe', 'Accessoire'].includes(bild.dataset.art);
  if (!bilder.some(amRand)) return bilder;
  const daneben = document.createElement('span'); // in der Kachel steckt es in einem Knopf
  daneben.className = 'daneben';
  daneben.append(...bilder.filter(amRand));
  return [...bilder.filter((bild) => !amRand(bild)), daneben];
}

// Ein Auswahlfeld mit sichtbarem Namen, bei Farben mit Farbpunkt davor
export function baueChip(gruppe, name, farbwert, typ = 'radio') {
  const chip = document.createElement('label');
  chip.className = 'chip';

  const feld = document.createElement('input');
  feld.type = typ; // 'radio': genau eins, 'checkbox': mehrere
  feld.name = gruppe;
  feld.value = name;
  chip.append(feld);

  if (farbwert) {
    const punkt = document.createElement('span');
    punkt.className = 'farbpunkt';
    punkt.style.background = farbwert;
    chip.append(punkt);
  }

  chip.append(name);
  return chip;
}

// Das Blatt, in dem man ein Teil oder Outfit ansieht, ändert und löscht.
// Die Ansicht gibt dazu: fuelle(eintrag) und sperre(eintrag) für ihre Felder, letzteres sagt, ob es
// etwas zu ändern gibt; frage(eintrag); aendere und loesche speichern und geben zurück, was danach
// in app einzutragen ist; ersatzFokus() für den Fall, dass keine Kachel mehr da ist.
export function baueBlatt(app, raster, { name, titel, inhalt, weitereKnoepfe = '', ...ansicht }) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', `${name}-titel`);
  // fester Text ohne Daten, deshalb ist innerHTML hier unbedenklich
  dialog.innerHTML = `
    <div id="${name}-ansehen">
      <!-- autofocus hier, sonst springt beim iPhone sofort die Tastatur oder ein Menü auf -->
      <h2 id="${name}-titel" tabindex="-1" autofocus>${titel}</h2>
      ${inhalt}
      <div class="knoepfe">
        <button type="button" class="haupt" id="${name}-aendern">Ändern</button>
        ${weitereKnoepfe}
        <div class="paar">
          <button type="button" class="neben gefahr" id="${name}-loeschen">Löschen</button>
          <button type="button" class="neben" id="${name}-schliessen">Schließen</button>
        </div>
      </div>
    </div>
    <div id="${name}-nachfragen" hidden>
      <p id="${name}-frage"></p>
      <div class="knoepfe">
        <button type="button" class="haupt" id="${name}-abbrechen" aria-describedby="${name}-frage">Abbrechen</button>
        <button type="button" class="neben gefahr" id="${name}-wirklich-loeschen" aria-describedby="${name}-frage">Löschen</button>
      </div>
    </div>
    <p class="fehler" role="alert"></p>
  `;
  const finde = (id) => dialog.querySelector(`#${name}-${id}`);
  const aendern = finde('aendern');
  const loeschen = finde('loeschen');
  const abbrechen = finde('abbrechen');
  const wirklichLoeschen = finde('wirklich-loeschen');
  const fehlerText = dialog.querySelector('.fehler');

  let platz = 0; // die Stelle im Raster, damit der Fokus danach in der Nähe landet
  let schreibt = false;
  let gefragtUm = 0;
  const blatt = { dialog, offen: null, oeffne, pruefe, kachelVon };

  function kachelVon(id) {
    return [...raster.children].find((kachel) => kachel.dataset.id === id);
  }

  function oeffne(eintrag) {
    if (schreibt) return;
    blatt.offen = eintrag;
    platz = [...raster.children].indexOf(kachelVon(eintrag.id));
    ansicht.fuelle(eintrag);
    fehlerText.textContent = '';
    zeigeFrage(false);
    pruefe();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  // Knöpfe und Felder passend zum Stand sperren
  function pruefe() {
    for (const feld of dialog.querySelectorAll('button, input, select')) feld.disabled = schreibt;
    const aenderbar = ansicht.sperre(blatt.offen);
    aendern.disabled = schreibt || !aenderbar;
  }

  function zeigeFrage(an) {
    finde('ansehen').hidden = an;
    finde('nachfragen').hidden = !an;
  }

  async function schreibe(arbeit, meldung, fehlermeldung, knopf) {
    schreibt = true;
    fehlerText.textContent = '';
    pruefe();
    let trageEin;
    try {
      trageEin = await arbeit(blatt.offen);
    } catch {
      schreibt = false;
      pruefe();
      fehlerText.textContent = fehlermeldung;
      knopf.focus(); // das Sperren hat ihm den Fokus genommen
      // ist der Dialog trotzdem zu, sieht man den Text darin nicht
      if (!dialog.open) app.melde(fehlermeldung);
      return;
    }
    app.uebernimm(trageEin);
    // erst jetzt schließen: das Raster steht schon richtig
    schreibt = false;
    dialog.close();
    app.melde(meldung);
  }

  dialog.addEventListener('input', pruefe);
  dialog.addEventListener('change', pruefe);
  aendern.addEventListener('click', () => schreibe(ansicht.aendere, 'Geändert.', AENDERN_FEHLER, aendern));

  loeschen.addEventListener('click', () => {
    finde('frage').textContent = ansicht.frage(blatt.offen);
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

  wirklichLoeschen.addEventListener('click', () => {
    // der zweite Tipp eines Doppeltipps auf „Löschen“ darf die Frage nicht beantworten
    if (performance.now() - gefragtUm < 500) return;
    schreibe(ansicht.loesche, 'Gelöscht.', LOESCHEN_FEHLER, wirklichLoeschen);
  });

  finde('schliessen').addEventListener('click', () => dialog.close());
  // Escape während des Schreibens würde das Ergebnis verstecken
  dialog.addEventListener('cancel', (ereignis) => {
    if (schreibt) ereignis.preventDefault();
  });

  // die Kacheln sind neu gebaut, deshalb setzen wir den Fokus selbst
  dialog.addEventListener('close', () => {
    const ziel = kachelVon(blatt.offen.id)
      ?? raster.children[Math.min(platz, raster.children.length - 1)]
      ?? ansicht.ersatzFokus();
    ziel.focus();
  });

  return blatt;
}
