export const ARTEN = ['Oberteil', 'Unterteil', 'Kleid', 'Jacke', 'Schuhe'];
export const ANLAESSE = ['Alltag', 'Arbeit', 'Ausgehen', 'Sport', 'Festlich'];

// Ein Eintrag: { name: 'Anzeigename', wert: 'CSS-Farbe' },
// name muss genau so geschrieben sein wie im Test (test/logik.test.js).
// Für 'Bunt' ist wert ein Farbverlauf, zum Beispiel:
// 'linear-gradient(90deg, red, yellow, green, blue)'
export const FARBEN = [
  { name: 'Schwarz', wert: '#000000' },
  { name: 'Weiß', wert: '#ffffff' },
  { name: 'Grau', wert: '#808080' },
  { name: 'Beige', wert: '#E3AA6D' },
  { name: 'Braun', wert: '#451C03' },
  { name: 'Blau', wert: '#08308C' },
  { name: 'Grün', wert: '#064A0C' },
  { name: 'Gelb', wert: '#E6C717' },
  { name: 'Orange', wert: '#F54927' },
  { name: 'Rot', wert: '#D10808' },
  { name: 'Rosa', wert: '#F52738' },
  { name: 'Lila', wert: '#7211D1' },
  { name: 'Bunt', wert: 'linear-gradient(90deg, red, yellow, green, blue)' },
];

// null heißt: danach wird nicht gefiltert
export function filtereTeile(teile, art, farbe) {
  return teile.filter((teil) =>
    (art === null || teil.art === art) &&
    (farbe === null || teil.farbe === farbe));
}

export function outfitsMitTeil(outfits, teilId) {
  return outfits.filter((outfit) => outfit.teile.includes(teilId));
}

export function istGueltigesOutfit(arten) {
  // doppelte oder unbekannte Arten sind nie erlaubt
  if (new Set(arten).size !== arten.length) return false;
  if (!arten.every((art) => ARTEN.includes(art))) return false;

  const oben = arten.includes('Oberteil');
  const unten = arten.includes('Unterteil');
  if (arten.includes('Kleid')) return !oben && !unten;
  return oben && unten;
}

export function passendeGroesse(breite, hoehe, max = 800) {
  // höchstens 1, damit kleine Fotos nicht vergrößert werden
  const faktor = Math.min(1, max / Math.max(breite, hoehe));
  // mindestens 1 Pixel, sonst entsteht bei sehr schmalen Fotos ein leeres Bild
  const pixel = (laenge) => Math.max(1, Math.round(laenge * faktor));
  return { breite: pixel(breite), hoehe: pixel(hoehe) };
}
