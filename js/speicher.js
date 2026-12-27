// Einzige Stelle, die auf IndexedDB (die Datenbank auf dem Gerät) zugreift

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

export async function ladeAlles() {
  const [teile, outfits] = await transaktion(BEREICHE, 'readonly', (vorgang) =>
    BEREICHE.map((bereich) => vorgang.objectStore(bereich).getAll()));
  return { teile: teile.result, outfits: outfits.result };
}

export async function speichereTeil(teil) {
  await transaktion(['teile'], 'readwrite', (vorgang) => {
    vorgang.objectStore('teile').put(teil);
  });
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
  await transaktion(BEREICHE, 'readwrite', (vorgang) => {
    const teileBereich = vorgang.objectStore('teile');
    const outfitBereich = vorgang.objectStore('outfits');
    teileBereich.clear();
    outfitBereich.clear();
    for (const teil of teile) teileBereich.put(teil);
    for (const outfit of outfits) outfitBereich.put(outfit);
  });
}
