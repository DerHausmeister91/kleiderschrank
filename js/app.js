import { ladeAlles } from './speicher.js';
import * as outfits from './ansicht-outfits.js';
import * as kombinieren from './ansicht-kombinieren.js';
import * as schrank from './ansicht-schrank.js';
import * as hinzufuegen from './ansicht-hinzufuegen.js';

const BEREICHE = {
  outfits: { titel: 'Outfits', ansicht: outfits },
  kombinieren: { titel: 'Kombinieren', ansicht: kombinieren, zurueck: { text: 'Outfits', tue: () => zeige('outfits') } },
  schrank: { titel: 'Schrank', ansicht: schrank },
  hinzufuegen: { titel: 'Neues Teil', ansicht: hinzufuegen },
};

const titel = document.querySelector('#titel');
const zurueckKnopf = document.querySelector('#zurueck');
const inhalt = document.querySelector('#inhalt');
const meldung = document.querySelector('#meldung');
const knoepfe = document.querySelectorAll('#leiste button');

const fotoUrls = new Map(); // Foto → Objekt-URL
let meldungsUhr;
let aktuell; // der sichtbare Bereich
let zurueckZiel; // was „Zurück“ gerade tut
let zurueckUm = -Infinity;

const app = { teile: [], outfits: [], zeige, ueberschrift, sperreZurueck, uebernimm, fotoUrl, melde };

function zeige(bereich, daten) {
  // Kombinieren hat keinen eigenen Knopf und gehört zu Outfits
  const knopfBereich = bereich === 'kombinieren' ? 'outfits' : bereich;
  for (const knopf of knoepfe) {
    if (knopf.dataset.bereich === knopfBereich) knopf.setAttribute('aria-current', 'page');
    else knopf.removeAttribute('aria-current');
  }
  aktuell = bereich;
  BEREICHE[bereich].ansicht.zeige(inhalt, app, daten);
  ueberschrift(BEREICHE[bereich].titel, BEREICHE[bereich].zurueck);
}

// auch für Schritte innerhalb eines Bereichs: neue Überschrift, Fokus darauf, nach oben.
// zurueck: { text, tue } für den Knopf darüber; ohne gibt es keinen
function ueberschrift(text, zurueck) {
  zurueckZiel = zurueck;
  zurueckKnopf.hidden = !zurueck;
  zurueckKnopf.disabled = false; // eine Sperre gilt nur für den Schritt davor
  if (zurueck) {
    zurueckKnopf.querySelector('span').textContent = zurueck.text;
    zurueckKnopf.setAttribute('aria-label', `Zurück zu ${zurueck.text}`);
  }
  titel.textContent = text;
  titel.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// solange gespeichert wird
function sperreZurueck(an) {
  zurueckKnopf.disabled = an;
}

// Nach einem gelungenen Speichern: aenderung() trägt dasselbe in app.teile und app.outfits ein.
// So muss die App nicht jedes Mal alle Fotos neu aus der Datenbank laden.
function uebernimm(aenderung) {
  aenderung();
  // dieselbe Reihenfolge wie in der Datenbank, sonst springen die Teile beim nächsten Start um
  app.teile.sort((a, b) => (a.id < b.id ? -1 : 1));

  // Objekt-URLs belegen Speicher, bis man sie freigibt
  const fotos = new Set(app.teile.map((teil) => teil.foto));
  for (const [foto, url] of fotoUrls) {
    if (fotos.has(foto)) continue;
    URL.revokeObjectURL(url);
    fotoUrls.delete(foto);
  }
  // der sichtbare Bereich zeigt sonst alte Daten
  BEREICHE[aktuell].ansicht.aktualisiere?.();
}

function fotoUrl(teil) {
  if (!fotoUrls.has(teil.foto)) fotoUrls.set(teil.foto, URL.createObjectURL(teil.foto));
  return fotoUrls.get(teil.foto);
}

function melde(text) {
  meldung.textContent = text;
  clearTimeout(meldungsUhr);
  meldungsUhr = setTimeout(() => { meldung.textContent = ''; }, 6000);
}

// Text anstelle eines Bereichs, ohne Leiste: von hier geht es nirgendwohin
function zeigeHinweis(text) {
  const hinweis = document.createElement('p');
  hinweis.setAttribute('role', 'alert');
  hinweis.textContent = text;
  inhalt.replaceChildren(hinweis);
  document.querySelector('#leiste').hidden = true;
}

// damit nichts, was den Fokus bekommt, hinter der Leiste landet (ihre Höhe wächst mit der Schrift)
const unten = document.querySelector('.unten');
new ResizeObserver(() => {
  document.documentElement.style.scrollPaddingBottom = `${unten.offsetHeight}px`;
  // „Neu würfeln“ bleibt genau darüber stehen
  document.documentElement.style.setProperty('--unten-hoehe', `${unten.offsetHeight}px`);
}).observe(unten);

async function starte() {
  // bittet das Gerät, die Daten nicht von sich aus zu löschen; der Start wartet nicht darauf
  navigator.storage?.persist?.().catch(() => {});

  try {
    const daten = await ladeAlles();
    app.teile = daten.teile;
    app.outfits = daten.outfits;
  } catch {
    // lieber gar kein Schrank als ein leerer: sonst wirken die Daten verloren
    zeigeHinweis('Deine Sachen konnten gerade nicht geladen werden. Es wurde nichts gelöscht. Schließe die App ganz und öffne sie noch einmal.');
    return;
  }

  for (const knopf of knoepfe) {
    knopf.addEventListener('click', () => zeige(knopf.dataset.bereich));
  }
  zurueckKnopf.addEventListener('click', () => {
    // der zweite Tipp eines Doppeltipps darf nicht gleich noch einen Schritt zurückführen
    if (performance.now() - zurueckUm < 500) return;
    zurueckUm = performance.now();
    zurueckZiel.tue();
  });
  zeige('outfits');
  titel.blur(); // beim Start soll VoiceOver oben beginnen, ohne Sprung
}

const vomStartbildschirm = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const beimEntwickeln = ['localhost', '127.0.0.1'].includes(location.hostname);

// Für den Start ohne Internet. Beim Entwickeln nur mit ?offline, damit Änderungen sofort sichtbar sind.
const offlineAn = beimEntwickeln ? new URLSearchParams(location.search).has('offline') : vomStartbildschirm;
// klappt das nicht, läuft die App trotzdem, nur eben nicht ohne Netz
if (offlineAn) navigator.serviceWorker?.register('sw.js').catch(() => {});

if (vomStartbildschirm || beimEntwickeln) {
  starte();
} else {
  zeigeHinweis('Lege die App zuerst auf deinen Startbildschirm: Teilen antippen, dann ‚Zum Home-Bildschirm‘. Nur dort bleiben deine Daten zusammen.');
}
