// Sicherung erstellen und prüfen, ohne Bezug zur Oberfläche

import { ARTEN, FARBEN, ANLAESSE, JAHRESZEITEN, istGueltigesOutfit, kuerzeName } from './logik.js';

export const UNGUELTIG = 'Diese Datei ist keine gültige Sicherung.';
// etwas anderes als PNG speichert die App nie
const FOTO_ANFANG = 'data:image/png;base64,';
const FARBNAMEN = FARBEN.map((farbe) => farbe.name);

const istText = (wert) => typeof wert === 'string' && wert !== '';

function verlange(bedingung) {
  if (!bedingung) throw new Error(UNGUELTIG);
}

// dieselbe Regel beim Erstellen und beim Einlesen, damit beides zusammenpasst
function istOutfit({ id, teile, anlaesse, name, erstellt }, artVonId) {
  return istText(id)
    && typeof name === 'string' && name.length <= 40
    && Number.isFinite(erstellt)
    && Array.isArray(anlaesse) && anlaesse.length > 0
    && new Set(anlaesse).size === anlaesse.length
    && anlaesse.every((anlass) => ANLAESSE.includes(anlass))
    // ein fehlendes Teil hat die Art undefined und fällt damit durch
    && Array.isArray(teile) && new Set(teile).size === teile.length
    && istGueltigesOutfit(teile.map((teilId) => artVonId.get(teilId)));
}

// immer neu gebaut: unbekannte Felder kommen weder in die Datei noch in die App
const nurBekannt = ({ id, teile, anlaesse, name, erstellt }) =>
  ({ id, teile: [...teile], anlaesse: [...anlaesse], name, erstellt });

const alsPng = (bytes) => new Blob([bytes], { type: 'image/png' });
// wirft, wenn sich das Bild nicht öffnen lässt
const pruefeBild = async (foto) => (await createImageBitmap(foto)).close();

function alsDataUrl(bytes) {
  let zeichen = '';
  // in Stücken: alle Bytes auf einmal sind für einen Funktionsaufruf zu viele
  for (let i = 0; i < bytes.length; i += 0x8000) {
    zeichen += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return FOTO_ANFANG + btoa(zeichen);
}

// Dieselbe Regel beim Erstellen und beim Einlesen; artVonId kennt die Teile davor.
// Sicherungen von früher kennen noch keine Jahreszeit
function pruefeTeil({ id, art, farbe, jahreszeit = JAHRESZEITEN[0], foto }, artVonId) {
  verlange(istText(id) && !artVonId.has(id) && ARTEN.includes(art) && FARBNAMEN.includes(farbe)
    && JAHRESZEITEN.includes(jahreszeit)
    && typeof foto === 'string' && foto.startsWith(FOTO_ANFANG) && foto.length > FOTO_ANFANG.length);
  return { id, art, farbe, jahreszeit, foto };
}

// Gibt auch zurück, was in der Datei steckt: der Dialog nennt, was fehlt
export async function erstelleSicherung(teile, outfits) {
  const stuecke = [];
  const artVonId = new Map();
  // nacheinander und jedes Teil gleich als fertiges Stück der Datei, das schont den Speicher des iPhones
  for (const teil of teile) {
    try {
      const bytes = new Uint8Array(await teil.foto.arrayBuffer());
      await pruefeBild(alsPng(bytes));
      const text = JSON.stringify(pruefeTeil({ ...teil, foto: alsDataUrl(bytes) }, artVonId));
      stuecke.push(stuecke.length ? ',' : '', new Blob([text]));
      // erst jetzt: reicht vorher der Speicher nicht, muss das Teil als fehlend gelten
      artVonId.set(teil.id, teil.art);
    } catch {
      // ein kaputtes Teil darf nicht die ganze Sicherung verhindern
    }
  }
  // ungültige Outfits bleiben weg, sonst ließe sich die ganze Datei nicht einlesen
  const gueltige = outfits
    .map((outfit) => (typeof outfit.name === 'string' ? { ...outfit, name: kuerzeName(outfit.name) } : outfit))
    .filter((outfit, stelle, alle) => istOutfit(outfit, artVonId)
      && alle.findIndex(({ id }) => id === outfit.id) === stelle)
    .map(nurBekannt);

  const jetzt = new Date();
  const zwei = (zahl) => String(zahl).padStart(2, '0');
  // das Datum in deiner Zeitzone, nicht in Weltzeit
  const tag = `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}`;
  const datei = new File([
    `{"format":"kleiderschrank","version":1,"erstellt":${jetzt.getTime()},"teile":[`,
    ...stuecke,
    `],"outfits":${JSON.stringify(gueltige)}}`,
  ], `kleiderschrank-sicherung-${tag}.json`, { type: 'application/json' });
  return { datei, teilIds: new Set(artVonId.keys()), outfitAnzahl: gueltige.length };
}

export function pruefeSicherung(text) {
  try {
    const sicherung = JSON.parse(text);
    verlange(sicherung.format === 'kleiderschrank' && sicherung.version === 1
      && Number.isFinite(sicherung.erstellt)
      && Array.isArray(sicherung.teile) && Array.isArray(sicherung.outfits));

    // Map statt Objekt: eine id wie „__proto__“ ist hier eine id wie jede andere
    const artVonId = new Map();
    const teile = sicherung.teile.map((eintrag) => {
      const teil = pruefeTeil(eintrag, artVonId);
      artVonId.set(teil.id, teil.art);
      return teil;
    });

    const outfitIds = new Set();
    const outfits = sicherung.outfits.map((outfit) => {
      verlange(istOutfit(outfit, artVonId) && !outfitIds.has(outfit.id));
      outfitIds.add(outfit.id);
      return nurBekannt(outfit);
    });

    return { teile, outfits };
  } catch {
    // egal woran es liegt, es gibt nur diese eine Meldung
    throw new Error(UNGUELTIG);
  }
}

// Macht aus den Texten wieder Bilder und prüft, dass sich jedes öffnen lässt
export async function mitFotos(teile) {
  const fertig = [];
  try {
    // eines nach dem anderen: viele offene Bilder auf einmal sprengen den Speicher
    for (const teil of teile) {
      const zeichen = atob(teil.foto.slice(FOTO_ANFANG.length));
      const bytes = new Uint8Array(zeichen.length);
      for (let i = 0; i < zeichen.length; i++) bytes[i] = zeichen.charCodeAt(i);
      const foto = alsPng(bytes);
      await pruefeBild(foto);
      fertig.push({ ...teil, foto });
    }
  } catch {
    throw new Error(UNGUELTIG);
  }
  return fertig;
}
