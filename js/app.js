import * as outfits from './ansicht-outfits.js';
import * as kombinieren from './ansicht-kombinieren.js';
import * as schrank from './ansicht-schrank.js';
import * as hinzufuegen from './ansicht-hinzufuegen.js';

const BEREICHE = {
  outfits: { titel: 'Outfits', ansicht: outfits },
  kombinieren: { titel: 'Kombinieren', ansicht: kombinieren },
  schrank: { titel: 'Schrank', ansicht: schrank },
  hinzufuegen: { titel: 'Neues Teil', ansicht: hinzufuegen },
};

const titel = document.querySelector('#titel');
const inhalt = document.querySelector('#inhalt');
const meldung = document.querySelector('#meldung');
const knoepfe = document.querySelectorAll('#leiste button');

const fotoUrls = new Map(); // Teil-id → Objekt-URL
let meldungsUhr;

const app = { teile: [], outfits: [], zeige, neuLaden, fotoUrl, melde };

function zeige(bereich, daten) {
  // Kombinieren hat keinen eigenen Knopf und gehört zu Outfits
  const knopfBereich = bereich === 'kombinieren' ? 'outfits' : bereich;
  for (const knopf of knoepfe) {
    if (knopf.dataset.bereich === knopfBereich) knopf.setAttribute('aria-current', 'page');
    else knopf.removeAttribute('aria-current');
  }
  titel.textContent = BEREICHE[bereich].titel;
  BEREICHE[bereich].ansicht.zeige(inhalt, app, daten);
  titel.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

async function neuLaden() {
  // Objekt-URLs belegen Speicher, bis man sie freigibt
  for (const url of fotoUrls.values()) URL.revokeObjectURL(url);
  fotoUrls.clear();
}

function fotoUrl(teil) {
  if (!fotoUrls.has(teil.id)) fotoUrls.set(teil.id, URL.createObjectURL(teil.foto));
  return fotoUrls.get(teil.id);
}

function melde(text) {
  meldung.textContent = text;
  clearTimeout(meldungsUhr);
  meldungsUhr = setTimeout(() => { meldung.textContent = ''; }, 6000);
}

function zeigeStartHinweis() {
  const hinweis = document.createElement('p');
  hinweis.textContent = 'Lege die App zuerst auf deinen Startbildschirm: Teilen antippen, dann ‚Zum Home-Bildschirm‘. Nur dort bleiben deine Daten zusammen.';
  inhalt.replaceChildren(hinweis);
  document.querySelector('#leiste').hidden = true;
}

const vomStartbildschirm = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const beimEntwickeln = ['localhost', '127.0.0.1'].includes(location.hostname);

if (vomStartbildschirm || beimEntwickeln) {
  for (const knopf of knoepfe) {
    knopf.addEventListener('click', () => zeige(knopf.dataset.bereich));
  }
  zeige('outfits');
  titel.blur(); // beim Start soll VoiceOver oben beginnen, ohne Sprung
} else {
  zeigeStartHinweis();
}
