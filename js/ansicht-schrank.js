import { ARTEN, FARBEN, JAHRESZEITEN, filtereTeile, outfitsMitTeil } from './logik.js';
import { speichereTeil, loescheTeil } from './speicher.js';
import { baueBlatt } from './bausteine.js';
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
  `;
  const finde = (auswahl) => element.querySelector(auswahl);
  const filter = finde('.filter');
  const filterArt = finde('#filter-art');
  const filterFarbe = finde('#filter-farbe');
  const raster = finde('.raster');
  const hinweis = finde('.hinweis');
  const erstesTeil = finde('#erstes-teil');

  const blatt = baueBlatt(app, raster, {
    name: 'teil',
    titel: 'Dein Teil',
    inhalt: `
      <img class="gross" alt="">
      <label class="feldname" for="teil-art">Art</label>
      <select id="teil-art"></select>
      <p id="art-gesperrt"></p>
      <div class="filter">
        <label>Farbe <select id="teil-farbe"></select></label>
        <label>Jahreszeit <select id="teil-jahreszeit"></select></label>
      </div>
    `,
    weitereKnoepfe: '<button type="button" class="neben" id="teil-kombinieren">Damit kombinieren</button>',

    fuelle(teil) {
      bild.src = app.fotoUrl(teil);
      bild.alt = `${teil.art}, ${teil.farbe}`;
      art.value = teil.art;
      farbe.value = teil.farbe;
      jahreszeit.value = teil.jahreszeit;
    },
    sperre(teil) {
      const anzahl = outfitsMitTeil(app.outfits, teil.id).length;
      artGesperrt.textContent = anzahl === 0 ? ''
        : `Die Art kannst du nicht ändern, weil dieses Teil in ${anzahl} ${anzahl === 1 ? 'Outfit' : 'Outfits'} steckt.`;
      if (anzahl > 0) art.disabled = true;
      return art.value !== teil.art || farbe.value !== teil.farbe || jahreszeit.value !== teil.jahreszeit;
    },
    frage(teil) {
      const anzahl = outfitsMitTeil(app.outfits, teil.id).length;
      return anzahl === 0 ? 'Teil löschen?'
        : anzahl === 1 ? 'Teil löschen? 1 Outfit verschwindet mit.'
          : `Teil löschen? ${anzahl} Outfits verschwinden mit.`;
    },
    async aendere(teil) {
      const neu = await speichereTeil({ ...teil, art: art.value, farbe: farbe.value, jahreszeit: jahreszeit.value });
      return () => { app.teile = [...app.teile.filter(({ id }) => id !== neu.id), neu]; };
    },
    async loesche(teil) {
      const outfitIds = outfitsMitTeil(app.outfits, teil.id).map((outfit) => outfit.id);
      await loescheTeil(teil.id, outfitIds);
      return () => {
        app.teile = app.teile.filter(({ id }) => id !== teil.id);
        app.outfits = app.outfits.filter(({ id }) => !outfitIds.includes(id));
      };
    },
    ersatzFokus: () => (app.teile.length ? document.querySelector('#titel') : erstesTeil),
  });
  element.append(blatt.dialog);
  const bild = finde('.gross');
  const art = finde('#teil-art');
  const farbe = finde('#teil-farbe');
  const jahreszeit = finde('#teil-jahreszeit');
  const artGesperrt = finde('#art-gesperrt');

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
      kachel.addEventListener('click', () => blatt.oeffne(teil));
      return kachel;
    }));

    const leer = app.teile.length === 0;
    filter.hidden = leer;
    erstesTeil.hidden = !leer;
    hinweis.textContent = leer ? 'Dein Schrank ist noch leer. Füge dein erstes Teil hinzu.'
      : teile.length === 0 ? 'Kein Teil passt zu diesem Filter.' : '';

    if (fokus) blatt.kachelVon(fokus)?.focus({ preventScroll: true });
    if (blatt.dialog.open) {
      // nach einer Änderung gelten das alte Foto und seine Adresse nicht mehr
      const offen = app.teile.find((teil) => teil.id === blatt.offen.id) ?? blatt.offen;
      blatt.offen = offen;
      bild.src = app.fotoUrl(offen);
      // inzwischen in einem Outfit: eine schon gewählte andere Art würde es ungültig machen
      if (outfitsMitTeil(app.outfits, offen.id).length) art.value = offen.art;
      blatt.pruefe(); // Hinweis und Sperren passend zu den neuen Daten
    }
  }

  finde('#teil-kombinieren').addEventListener('click', () => {
    blatt.dialog.close(); // nicht gespeicherte Änderungen verfallen
    app.zeige('kombinieren', { teilId: blatt.offen.id });
  });

  filter.addEventListener('change', zeichne);
  erstesTeil.addEventListener('click', () => app.zeige('hinzufuegen'));

  return { element, zeichne, sicherung };
}
