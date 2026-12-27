// Was mehrere Bereiche gleich brauchen

export const SPEICHERFEHLER = 'Speichern hat nicht geklappt. Vielleicht ist der Speicher deines iPhones voll. Deine Eingaben sind noch da.';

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
