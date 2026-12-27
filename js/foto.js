import { passendeGroesse } from './logik.js';

const NICHT_LESBAR = 'Dieses Bild kann ich nicht lesen. Wähle bitte ein anderes.';

// PNG, damit durchsichtige Stellen (freigestellte Kleidung) durchsichtig bleiben
export async function verkleinere(datei) {
  const url = URL.createObjectURL(datei);
  try {
    // ein <img> dreht Fotos von selbst so, wie die Kamera sie gehalten wurde
    const bild = new Image();
    await new Promise((fertig, fehlgeschlagen) => {
      bild.onload = fertig;
      bild.onerror = fehlgeschlagen;
      bild.src = url;
    });
    if (!bild.naturalWidth || !bild.naturalHeight) throw new Error();

    const { breite, hoehe } = passendeGroesse(bild.naturalWidth, bild.naturalHeight);
    const flaeche = document.createElement('canvas');
    flaeche.width = breite;
    flaeche.height = hoehe;
    flaeche.getContext('2d').drawImage(bild, 0, 0, breite, hoehe);

    const png = await new Promise((fertig) => flaeche.toBlob(fertig, 'image/png'));
    if (!png) throw new Error();
    return png;
  } catch {
    throw new Error(NICHT_LESBAR);
  } finally {
    URL.revokeObjectURL(url);
  }
}
