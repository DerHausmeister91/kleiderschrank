// Der Dialog „Sicherung“, geöffnet vom Schrank

import { UNGUELTIG, erstelleSicherung, pruefeSicherung, mitFotos } from './sicherung.js';
import { ersetzeAlles } from './speicher.js';

const DATUM = 'letzteSicherung';
const VORBEREITEN_FEHLER = 'Vorbereiten hat nicht geklappt. Versuche es noch einmal.';
const TEILEN_FEHLER = 'Die Sicherung wurde nicht gespeichert. Tippe noch einmal auf „Sicherung speichern“.';
const EINLESEN_FEHLER = 'Einlesen hat nicht geklappt. Es ist noch alles da.';

const zahl = (anzahl, eins, viele) => `${anzahl} ${anzahl === 1 ? eins : viele}`;
const inhaltText = (teile, outfits) =>
  `${zahl(teile.length, 'Teil', 'Teile')} und ${zahl(outfits.length, 'Outfit', 'Outfits')}`;
// kurz warten: so ist der Hinweis zu sehen und zu hören, bevor die Arbeit alles aufhält
const atemPause = () => new Promise((fertig) => setTimeout(fertig, 100));

// Das Datum dient nur zur Anzeige. Ohne localStorage klappt die Sicherung trotzdem.
function leseDatum() {
  let zeit;
  try { zeit = Number(localStorage.getItem(DATUM)); } catch { /* dann eben ohne */ }
  return zeit ? `Letzte Sicherung: ${new Date(zeit).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}`
    : 'Noch keine Sicherung';
}

function merkeDatum() {
  try { localStorage.setItem(DATUM, Date.now()); } catch { /* dann eben ohne */ }
}

export function baueSicherung(app) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'sicherung-titel');
  // fester Text ohne Daten, deshalb ist innerHTML hier unbedenklich
  dialog.innerHTML = `
    <div id="sicherung-auswahl">
      <h2 id="sicherung-titel" tabindex="-1" autofocus>Sicherung</h2>
      <p id="sicherung-datum"></p>
      <p id="sicherung-stand" role="status"></p>
      <div class="knoepfe">
        <button type="button" class="haupt" id="sicherung-vorbereiten">Sicherung vorbereiten</button>
        <button type="button" class="haupt" id="sicherung-speichern">Sicherung speichern</button>
      </div>
      <label class="feldname" for="sicherung-datei">Sicherung einlesen</label>
      <input type="file" id="sicherung-datei" accept=".json,application/json">
      <div class="knoepfe">
        <button type="button" class="neben" id="sicherung-schliessen">Schließen</button>
      </div>
    </div>
    <div id="sicherung-nachfragen" hidden>
      <p id="sicherung-frage"></p>
      <div class="knoepfe">
        <button type="button" class="haupt" id="sicherung-abbrechen" aria-describedby="sicherung-frage">Abbrechen</button>
        <button type="button" class="neben" id="sicherung-ersetzen" aria-describedby="sicherung-frage"></button>
      </div>
    </div>
    <p class="fehler" role="alert"></p>
  `;
  const finde = (auswahl) => dialog.querySelector(auswahl);
  const auswahl = finde('#sicherung-auswahl');
  const nachfragen = finde('#sicherung-nachfragen');
  const datum = finde('#sicherung-datum');
  const stand = finde('#sicherung-stand');
  const vorbereiten = finde('#sicherung-vorbereiten');
  const speichern = finde('#sicherung-speichern');
  const feld = finde('#sicherung-datei');
  const frage = finde('#sicherung-frage');
  const abbrechen = finde('#sicherung-abbrechen');
  const ersetzen = finde('#sicherung-ersetzen');
  const fehlerText = finde('.fehler');

  let datei = null; // die vorbereitete Sicherung
  let neu = null; // der geprüfte Inhalt, der auf dein Ja wartet
  let aenderungen = 0; // zählt mit, ob sich während der Arbeit etwas geändert hat
  let arbeitet = false;
  let teilt = false;
  let gefragtUm = 0;
  let ausloeser; // der Knopf, der den Dialog geöffnet hat

  // Knöpfe passend zum Stand zeigen und sperren
  function pruefe() {
    for (const element of dialog.querySelectorAll('button, input')) element.disabled = arbeitet;
    // ein leerer Schrank hat nichts zu sichern
    vorbereiten.hidden = app.teile.length === 0 || datei !== null;
    speichern.hidden = datei === null;
    auswahl.hidden = neu !== null;
    nachfragen.hidden = neu === null;
    datum.textContent = leseDatum();
  }

  function frageText() {
    const inSicherung = inhaltText(neu.teile, neu.outfits);
    const leer = app.teile.length === 0 && app.outfits.length === 0;
    frage.textContent = leer
      ? `Sicherung einlesen? Sie enthält ${inSicherung}.`
      : `Alles ersetzen? Deine jetzigen ${inhaltText(app.teile, app.outfits)} werden durch ${inSicherung} aus der Sicherung ersetzt.`;
    ersetzen.textContent = leer ? 'Einlesen' : 'Ersetzen';
  }

  function zeigeFehler(text, ziel) {
    fehlerText.textContent = text;
    ziel.focus(); // das Sperren hat ihm den Fokus genommen
    // ist der Dialog trotzdem zu, sieht man den Text darin nicht
    if (!dialog.open) app.melde(text);
  }

  function beginne(text) {
    arbeitet = true;
    fehlerText.textContent = '';
    stand.textContent = text;
    pruefe();
  }

  function beende() {
    arbeitet = false;
    stand.textContent = '';
    pruefe();
  }

  // ruft der Schrank auf, wenn sich die Daten geändert haben: die Datei wäre veraltet
  function verwerfe() {
    aenderungen++;
    if (datei) stand.textContent = '';
    datei = null;
    if (neu) frageText();
    pruefe();
  }

  function oeffne(knopf) {
    ausloeser = knopf;
    if (!arbeitet) {
      datei = neu = null;
      fehlerText.textContent = stand.textContent = '';
    }
    pruefe();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  vorbereiten.addEventListener('click', async () => {
    const vorher = aenderungen;
    beginne('Sicherung wird vorbereitet …');
    let fertig;
    let fehlen;
    try {
      await atemPause();
      const anzahl = app.outfits.length;
      fertig = await erstelleSicherung(app.teile, app.outfits);
      // nichts herausgeben, was sich später nicht einlesen lässt
      const inhalt = pruefeSicherung(await fertig.text());
      await mitFotos(inhalt.teile);
      fehlen = anzahl - inhalt.outfits.length;
    } catch {
      beende();
      zeigeFehler(VORBEREITEN_FEHLER, vorbereiten);
      return;
    }
    beende();
    if (vorher !== aenderungen) return; // inzwischen anders: noch einmal vorbereiten
    datei = fertig;
    pruefe();
    stand.textContent = 'Sicherung ist vorbereitet.'
      + (fehlen === 0 ? ''
        : fehlen === 1 ? ' 1 Outfit ist nicht dabei, weil es nicht vollständig ist.'
          : ` ${fehlen} Outfits sind nicht dabei, weil sie nicht vollständig sind.`);
    speichern.focus();
  });

  function gespeichert(text) {
    merkeDatum();
    pruefe();
    stand.textContent = text;
  }

  // Kein await vor navigator.share: das iPhone erlaubt das Teilen nur direkt nach dem Tipp
  speichern.addEventListener('click', () => {
    if (teilt) return;
    fehlerText.textContent = '';
    if (navigator.canShare?.({ files: [datei] })) {
      teilt = true;
      navigator.share({ files: [datei] }).then(
        () => gespeichert('Sicherung gespeichert.'),
        // AbortError: du hast das Teilen-Menü selbst geschlossen
        (fehler) => { if (fehler.name !== 'AbortError') zeigeFehler(TEILEN_FEHLER, speichern); },
      ).finally(() => { teilt = false; });
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(datei);
    link.download = datei.name;
    link.click();
    // erst später freigeben, sonst bricht der Download ab
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    gespeichert('Sicherung wird heruntergeladen.');
  });

  feld.addEventListener('change', async () => {
    const gewaehlt = feld.files[0];
    if (!gewaehlt) return;
    feld.value = ''; // damit dieselbe Datei noch einmal gewählt werden kann
    beginne('Datei wird geprüft …');
    try {
      await atemPause();
      const inhalt = pruefeSicherung(await gewaehlt.text());
      neu = { teile: await mitFotos(inhalt.teile), outfits: inhalt.outfits };
    } catch {
      beende();
      zeigeFehler(UNGUELTIG, feld);
      return;
    }
    frageText();
    gefragtUm = performance.now();
    beende();
    abbrechen.focus();
  });

  abbrechen.addEventListener('click', () => {
    neu = null;
    fehlerText.textContent = '';
    pruefe();
    feld.focus();
  });

  ersetzen.addEventListener('click', async () => {
    // der zweite Tipp eines Doppeltipps darf die Frage nicht beantworten
    if (performance.now() - gefragtUm < 500) return;
    const { teile, outfits } = neu;
    beginne('');
    try {
      await ersetzeAlles(teile, outfits);
    } catch {
      beende();
      zeigeFehler(EINLESEN_FEHLER, ersetzen);
      return;
    }
    neu = null; // sonst würde die Frage beim Neuladen noch einmal umgeschrieben
    await app.neuLaden(() => {
      app.teile = teile;
      app.outfits = outfits;
    });
    beende();
    dialog.close();
    app.melde('Sicherung eingelesen.');
  });

  finde('#sicherung-schliessen').addEventListener('click', () => dialog.close());
  // Escape während der Arbeit würde das Ergebnis verstecken
  dialog.addEventListener('cancel', (ereignis) => {
    if (arbeitet) ereignis.preventDefault();
  });
  dialog.addEventListener('close', () => ausloeser.focus());

  return { element: dialog, oeffne, verwerfe };
}
