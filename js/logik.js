// Benutzte Namen nie ändern, sonst passen gespeicherte Sachen und Sicherungen nicht mehr.
// Neue Anlässe und Farben gehen (Farbe auch im Test ergänzen), „wert“ ist frei.
// Eine neue Art braucht mehr: auch das Würfeln und das Kombinieren müssen sie kennen.
export const ARTEN = ['Oberteil', 'Unterteil', 'Kleid', 'Jacke', 'Schuhe', 'Accessoire'];
// Ein Outfit hat je Art einen Platz, für Accessoires drei. Der erste Platz heißt wie die Art.
export const PLAETZE = [...ARTEN, 'Accessoire 2', 'Accessoire 3'];
export const artVon = (platz) => platz.split(' ')[0];
// gehören nur zum Outfit, wenn man sie beim Kombinieren dazunimmt
export const AUF_WUNSCH = ['Jacke', 'Accessoire'];
export const ANLAESSE = ['Alltag', 'Arbeit', 'Ausgehen', 'Sport', 'Festlich'];
// das erste gilt für Teile, bei denen noch nichts gewählt wurde
export const JAHRESZEITEN = ['Ganzjährig', 'Sommer', 'Winter'];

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
  // unbekannte Arten sind nie erlaubt, bekannte höchstens so oft, wie es Plätze gibt
  const wieOft = (liste, art) => liste.filter((a) => a === art).length;
  if (!arten.every((art) => wieOft(arten, art) <= wieOft(PLAETZE.map(artVon), art))) return false;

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

// eingefroren, weil alle dieselbe Vorlage benutzen
export const LEERE_KOMBI = Object.freeze(Object.fromEntries(PLAETZE.map((platz) => [platz, null])));

// dieselben Teile, egal auf welchem Platz: zwei vertauschte Accessoires sind kein neues Outfit
export function gleicheKombi(a, b) {
  const ids = (kombi) => Object.values(kombi).filter(Boolean).sort().join();
  return ids(a) === ids(b);
}

// zufall() liegt ab 0 und unter 1: mal Länge und abgerundet ergibt eine Stelle in der Liste
export function zufaelligesTeil(liste, zufall) {
  return liste[Math.floor(zufall() * liste.length)];
}

// Ältere Teile haben noch keine Jahreszeit. Eine unbekannte würde jede Sicherung verhindern.
export function mitJahreszeit(teil) {
  return JAHRESZEITEN.includes(teil.jahreszeit) ? teil : { ...teil, jahreszeit: JAHRESZEITEN[0] };
}

// April bis September zählt als Sommer; Monate zählen in JavaScript ab 0
export function jetzigeJahreszeit(datum = new Date()) {
  const monat = datum.getMonth();
  return monat >= 3 && monat <= 8 ? 'Sommer' : 'Winter';
}

// Ohne die Teile der anderen Jahreszeit. Bliebe nichts übrig, gelten alle: lieber warm als nichts.
export function nachJahreszeit(liste, jahreszeit) {
  const andere = jahreszeit === 'Sommer' ? 'Winter' : 'Sommer';
  const passend = liste.filter((teil) => teil.jahreszeit !== andere);
  return passend.length ? passend : liste;
}

// Was auf diesen Platz passt, ohne die Teile, die schon auf einem anderen liegen
export function freieTeile(teile, kombi, platz) {
  return teile.filter((teil) => teil.art === artVon(platz)
    && !PLAETZE.some((anderer) => anderer !== platz && kombi[anderer] === teil.id));
}

// Der nächste leere Platz einer Art; keiner, wenn alle belegt sind oder kein weiteres Teil da ist
export function naechsterPlatz(teile, kombi, dazu, art) {
  const plaetze = PLAETZE.filter((platz) => artVon(platz) === art);
  const leer = plaetze.find((platz) => !dazu.has(platz));
  const erster = !plaetze.some((platz) => dazu.has(platz)); // darf auch ohne Teil aufgehen und das sagen
  return leer && (erster || freieTeile(teile, kombi, leer).length) ? leer : undefined;
}

function ziehe(liste, zufall) {
  return liste.length ? zufaelligesTeil(liste, zufall).id : null;
}

function einWurf(teile, bisher, fest, dazu, zufall, jahreszeit) {
  const vonArt = (...arten) => nachJahreszeit(teile.filter((teil) => arten.includes(teil.art)), jahreszeit);
  // ein inzwischen gelöschtes oder umgeändertes Teil gilt nicht als festgehalten
  const gehalten = (platz) =>
    fest.has(platz) && teile.some((teil) => teil.id === bisher[platz] && teil.art === artVon(platz)) ? bisher[platz] : null;
  const waehle = (art) => gehalten(art) ?? ziehe(vonArt(art), zufall);

  const kombi = { ...LEERE_KOMBI, Schuhe: waehle('Schuhe') };
  // erst alles Festgehaltene, damit kein Teil zweimal ins Outfit kommt
  for (const platz of dazu) kombi[platz] = gehalten(platz);
  for (const platz of dazu) kombi[platz] ??= ziehe(nachJahreszeit(freieTeile(teile, kombi, platz), jahreszeit), zufall);

  if (gehalten('Kleid')) {
    kombi.Kleid = gehalten('Kleid');
  } else if (gehalten('Oberteil') || gehalten('Unterteil')) {
    kombi.Oberteil = waehle('Oberteil');
    kombi.Unterteil = waehle('Unterteil');
  } else {
    let auswahl = vonArt('Oberteil', 'Kleid');
    // ohne Unterteile lieber ein Kleid als ein Oberteil allein
    if (vonArt('Unterteil').length === 0 && vonArt('Kleid').length) auswahl = vonArt('Kleid');
    const id = ziehe(auswahl, zufall);
    if (teile.some((teil) => teil.id === id && teil.art === 'Kleid')) {
      kombi.Kleid = id;
    } else {
      kombi.Oberteil = id;
      kombi.Unterteil = waehle('Unterteil');
    }
  }
  return kombi;
}

// fest enthält die Plätze, die so bleiben sollen wie in bisher, dazu die gewünschten zusätzlichen
export function wuerfle(teile, bisher, fest, dazu, zufall = Math.random, jahreszeit = jetzigeJahreszeit()) {
  const wurf = () => einWurf(teile, bisher, fest, dazu, zufall, jahreszeit);
  let kombi = wurf();
  // höchstens 50 neue Versuche: vielleicht gibt es nur diese eine Kombination
  for (let i = 0; i < 50 && gleicheKombi(kombi, bisher); i++) {
    kombi = wurf();
  }
  return kombi;
}

export function kannSpeichern(kombi, teile) {
  const angezogen = kombi.Kleid || (kombi.Oberteil && kombi.Unterteil);
  // Schuhe sind nur Pflicht, wenn welche im Schrank sind
  const schuheOk = kombi.Schuhe || !teile.some((teil) => teil.art === 'Schuhe');
  return Boolean(angezogen && schuheOk);
}

// Höchstens 40 Zeichen, so wie .length zählt: ein Emoji zählt mehrfach und bleibt ganz oder gar nicht.
// Nötig, weil ältere iPhones das maxlength des Feldes anders zählen.
export function kuerzeName(name) {
  let kurz = '';
  for (const { segment } of new Intl.Segmenter().segment(name)) {
    if (kurz.length + segment.length > 40) break;
    kurz += segment;
  }
  return kurz;
}

// Neueste zuerst; null heißt: alle Anlässe
export function filtereOutfits(outfits, anlass) {
  // ein Outfit passt, wenn „Alle“ gewählt ist oder der Anlass in seiner Liste steht
  const passt = (outfit) => (anlass === null || outfit.anlaesse.includes(anlass));

  // filter gibt eine neue Liste zurück, so lässt sort die übergebene in Ruhe
  return outfits.filter(passt).sort((a, b) => b.erstellt - a.erstellt);
}
