// Was mehrere Bereiche gleich brauchen

export const SPEICHERFEHLER = 'Speichern hat nicht geklappt. Vielleicht ist der Speicher deines iPhones voll. Deine Eingaben sind noch da.';
export const AENDERN_FEHLER = 'Ändern hat nicht geklappt. Versuche es noch einmal.';
export const LOESCHEN_FEHLER = 'Löschen hat nicht geklappt. Es ist noch alles da.';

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
