import { ARTEN, FARBEN, JAHRESZEITEN } from './logik.js';
import { verkleinere } from './foto.js';
import { speichereTeil } from './speicher.js';
import { SPEICHERFEHLER, baueChip } from './bausteine.js';

const ERFOLGSMELDUNG = 'Schrank ein Stück voller.';

// Das Formular wird nur einmal gebaut. So bleiben die Eingaben beim Bereichswechsel
// erhalten, und ein laufendes Speichern lässt sich nicht ein zweites Mal starten.
let formular;

export function zeige(ziel, app) {
  formular ??= baueFormular(app);
  ziel.replaceChildren(formular);
}

function baueFormular(app) {
  const form = document.createElement('form');
  // fester Text ohne Daten, deshalb ist innerHTML hier unbedenklich
  form.innerHTML = `
    <div class="vorschau">
      <span>Noch kein Foto</span>
      <img alt="Vorschau deines Fotos" hidden>
    </div>
    <label class="feldname" for="foto">Foto</label>
    <input type="file" id="foto" accept="image/*">
    <p class="fehler" id="fotofehler" role="alert"></p>
    <fieldset id="arten"><legend>Was ist es?</legend><div class="chips"></div></fieldset>
    <fieldset id="farben"><legend>Farbe</legend><div class="chips"></div></fieldset>
    <fieldset id="jahreszeiten"><legend>Jahreszeit</legend><div class="chips"></div></fieldset>
    <p class="fehler" id="speicherfehler" role="alert"></p>
    <button type="submit" class="haupt" disabled>In den Schrank</button>
  `;

  const fotoFeld = form.querySelector('#foto');
  const platzhalter = form.querySelector('.vorschau span');
  const vorschau = form.querySelector('.vorschau img');
  const fotoFehler = form.querySelector('#fotofehler');
  const arten = form.querySelector('#arten');
  const farben = form.querySelector('#farben');
  const jahreszeiten = form.querySelector('#jahreszeiten');
  const speicherFehler = form.querySelector('#speicherfehler');
  const knopf = form.querySelector('button');

  for (const art of ARTEN) {
    arten.querySelector('.chips').append(baueChip('art', art));
  }
  for (const farbe of FARBEN) {
    farben.querySelector('.chips').append(baueChip('farbe', farbe.name, farbe.wert));
  }
  for (const jahreszeit of JAHRESZEITEN) {
    jahreszeiten.querySelector('.chips').append(baueChip('jahreszeit', jahreszeit));
  }
  // vorgewählt, auch wieder nach dem Leeren des Formulars
  jahreszeiten.querySelector('input').defaultChecked = true;

  let foto = null; // das verkleinerte Bild, genau so wird es gespeichert
  let auswahlNummer = 0;
  let verarbeitet = false;
  let speichert = false;

  function aktualisiere() {
    const vollstaendig = foto && form.elements.art.value && form.elements.farbe.value;
    knopf.disabled = !vollstaendig || verarbeitet || speichert;
    // während des Speicherns nichts ändern lassen, das Leeren danach würde es verwerfen
    fotoFeld.disabled = arten.disabled = farben.disabled = jahreszeiten.disabled = speichert;
  }

  function zeigeFoto(blob) {
    URL.revokeObjectURL(vorschau.src);
    if (blob) vorschau.src = URL.createObjectURL(blob);
    else vorschau.removeAttribute('src');
    vorschau.hidden = !blob;
    platzhalter.hidden = Boolean(blob);
  }

  fotoFeld.addEventListener('change', async () => {
    const datei = fotoFeld.files[0];
    if (!datei) return; // Auswahl abgebrochen: das bisherige Foto bleibt

    const nummer = ++auswahlNummer;
    verarbeitet = true;
    fotoFehler.textContent = '';
    aktualisiere();
    try {
      const klein = await verkleinere(datei);
      if (nummer !== auswahlNummer) return; // inzwischen wurde ein anderes Foto gewählt
      foto = klein;
      zeigeFoto(foto);
    } catch (fehler) {
      if (nummer !== auswahlNummer) return;
      fotoFehler.textContent = fehler.message;
    }
    verarbeitet = false;
    aktualisiere();
  });

  form.addEventListener('change', aktualisiere);

  form.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault(); // sonst lädt der Browser die Seite neu
    if (knopf.disabled) return;

    const teil = {
      id: crypto.randomUUID(),
      art: form.elements.art.value,
      farbe: form.elements.farbe.value,
      jahreszeit: form.elements.jahreszeit.value,
      foto,
    };
    speichert = true;
    speicherFehler.textContent = '';
    fotoFehler.textContent = '';
    aktualisiere();

    try {
      await speichereTeil(teil);
    } catch {
      speichert = false;
      aktualisiere();
      speicherFehler.textContent = SPEICHERFEHLER;
      // wer schon woanders ist, sieht den Text im Formular nicht
      if (!form.isConnected) app.melde(SPEICHERFEHLER);
      return;
    }

    app.uebernimm(() => app.teile.push(teil));
    speichert = false;
    foto = null;
    form.reset();
    zeigeFoto(null);
    aktualisiere();
    // nach oben, damit die Vorschau des nächsten Fotos zu sehen ist
    if (form.isConnected) app.zeige('hinzufuegen');
    app.melde(ERFOLGSMELDUNG);
  });

  return form;
}
