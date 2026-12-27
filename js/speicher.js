// Einzige Stelle, die auf IndexedDB (die Datenbank auf dem Gerät) zugreift
import { JAHRESZEITEN } from './logik.js';

const BEREICHE = ['teile', 'outfits'];

function oeffne() {
  return new Promise((fertig, fehlgeschlagen) => {
    const anfrage = indexedDB.open('kleiderschrank', 1);
    anfrage.onupgradeneeded = () => {
      for (const bereich of BEREICHE) anfrage.result.createObjectStore(bereich, { keyPath: 'id' });
    };
    anfrage.onsuccess = () => fertig(anfrage.result);
    anfrage.onerror = () => fehlgeschlagen(anfrage.error);
  });
}

// Alles in "arbeit" passiert ganz oder gar nicht
async function transaktion(bereiche, modus, arbeit) {
  // jedes Mal neu öffnen: das iPhone kappt alte Verbindungen manchmal im Hintergrund
  const db = await oeffne();
  try {
    return await new Promise((fertig, fehlgeschlagen) => {
      const vorgang = db.transaction(bereiche, modus);
      let ergebnis;
      // erst hier ist wirklich alles auf dem Gerät gespeichert
      vorgang.oncomplete = () => fertig(ergebnis);
      vorgang.onerror = vorgang.onabort = (ereignis) => fehlgeschlagen(ereignis.target.error ?? vorgang.error);
      try {
        ergebnis = arbeit(vorgang);
      } catch (fehler) {
        // ohne Abbruch würden die Schritte vor dem Fehler trotzdem gespeichert
        vorgang.abort();
        fehlgeschlagen(fehler);
      }
    });
  } finally {
    db.close();
  }
}

// In der Datenbank liegen Fotos als reine Bytes. Ein Bild (Blob), das von dort kommt und
// wieder gespeichert wird, zeigt das iPhone sonst nicht mehr an (WebKit-Fehler 235687).
async function mitBytes(teil) {
  return { ...teil, foto: await teil.foto.arrayBuffer() };
}

function mitBild(teil) {
  // die ersten Teile wurden noch als Bild gespeichert
  if (teil.foto instanceof Blob) return teil;
  return { ...teil, foto: new Blob([teil.foto], { type: 'image/png' }) };
}

// ältere Teile haben noch keine Jahreszeit
function mitJahreszeit(teil) {
  return { jahreszeit: JAHRESZEITEN[0], ...mitBild(teil) };
}

export async function ladeAlles() {
  const [teile, outfits] = await transaktion(BEREICHE, 'readonly', (vorgang) =>
    BEREICHE.map((bereich) => vorgang.objectStore(bereich).getAll()));
  return { teile: teile.result.map(mitJahreszeit), outfits: outfits.result };
}

// Gibt das Teil mit frischem Bild zurück: ein altes aus der Datenbank gilt nach dem Überschreiben
// auf dem iPhone nicht mehr
export async function speichereTeil(teil) {
  const eintrag = await mitBytes(teil); // vorher: eine Transaktion wartet nicht darauf
  const neu = mitBild(eintrag);
  await transaktion(['teile'], 'readwrite', (vorgang) => {
    vorgang.objectStore('teile').put(eintrag);
  });
  return neu;
}

export async function speichereOutfit(outfit) {
  await transaktion(['outfits'], 'readwrite', (vorgang) => {
    vorgang.objectStore('outfits').put(outfit);
  });
}

export async function loescheOutfit(id) {
  await transaktion(['outfits'], 'readwrite', (vorgang) => {
    vorgang.objectStore('outfits').delete(id);
  });
}

export async function loescheTeil(teilId, outfitIds) {
  await transaktion(BEREICHE, 'readwrite', (vorgang) => {
    vorgang.objectStore('teile').delete(teilId);
    for (const id of outfitIds) vorgang.objectStore('outfits').delete(id);
  });
}

export async function ersetzeAlles(teile, outfits) {
  const eintraege = await Promise.all(teile.map(mitBytes));
  await transaktion(BEREICHE, 'readwrite', (vorgang) => {
    const teileBereich = vorgang.objectStore('teile');
    const outfitBereich = vorgang.objectStore('outfits');
    teileBereich.clear();
    outfitBereich.clear();
    for (const eintrag of eintraege) teileBereich.put(eintrag);
    for (const outfit of outfits) outfitBereich.put(outfit);
  });
}
