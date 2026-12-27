// Der Dialog „Sicherung“, geöffnet vom Schrank

import { UNGUELTIG, erstelleSicherung, pruefeSicherung, mitFotos } from './sicherung.js';
import { ersetzeAlles } from './speicher.js';

const DATUM = 'letzteSicherung';
const VORBEREITEN_FEHLER = 'Vorbereiten hat nicht geklappt. Versuche es noch einmal.';
const TEILEN_FEHLER = 'Die Sicherung wurde nicht gespeichert. Tippe noch einmal auf „Sicherung speichern“.';
const EINLESEN_FEHLER = 'Einlesen hat nicht geklappt. Es ist noch alles da.';
const DATEI_FEHLER = 'Die Datei konnte nicht gelesen werden. Versuche es noch einmal.';
const GEAENDERT = 'Dein Schrank hat sich geändert. Bereite die Sicherung noch einmal vor.';
const KEIN_FOTO = 'Keine Sicherung: Kein Foto in deinem Schrank ist lesbar.';

const zahl = (anzahl, eins, viele) => `${anzahl} ${anzahl === 1 ? eins : viele}`;
const inhaltText = (teile, outfits) =>
  `${zahl(teile.length, 'Teil', 'Teile')} und ${zahl(outfits.length, 'Outfit', 'Outfits')}`;
// erst ein zweiter Versuch: ist nur gerade der Speicher knapp, wäre Löschen falsch
const abhilfe = (anzahl) => 'Schließe die App ganz und versuche es noch einmal. '
  + (anzahl === 1 ? 'Fehlt es dann wieder, lösche es im Schrank und füge es neu hinzu.'
    : 'Fehlen sie dann wieder, lösche sie im Schrank und füge sie neu hinzu.');

// Was in der Sicherung fehlt; leer, wenn alles dabei ist
function fehltText(teile, outfitAnzahl) {
  const saetze = [];
  if (teile.length) {
    const namen = teile.slice(0, 5).map((teil) => `${teil.art}, ${teil.farbe}`).join('; ')
      + (teile.length > 5 ? ` und ${teile.length - 5} weitere` : '');
    saetze.push(teile.length === 1
      ? `1 Teil ist nicht dabei, weil sein Foto nicht lesbar ist: ${namen}.`
      : `${teile.length} Teile sind nicht dabei, weil ihre Fotos nicht lesbar sind: ${namen}.`, abhilfe(teile.length));
  }
  if (outfitAnzahl) {
    saetze.push(outfitAnzahl === 1
      ? '1 Outfit ist nicht dabei, weil es nicht vollständig gesichert werden kann.'
      : `${outfitAnzahl} Outfits sind nicht dabei, weil sie nicht vollständig gesichert werden können.`);
  }
  return saetze.join(' ');
}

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
    <h2 id="sicherung-titel" tabindex="-1" autofocus>Sicherung</h2>
    <p id="sicherung-datum"></p>
    <p id="sicherung-stand" role="status"></p>
    <p id="sicherung-fehlt" role="status"></p>
    <div id="sicherung-auswahl">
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
  const fehlt = finde('#sicherung-fehlt');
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
  let teilt = null; // der laufende Versuch zu teilen
  let gefragtUm = 0;
  let ausloeser; // der Knopf, der den Dialog geöffnet hat

  // Knöpfe passend zum Stand zeigen und sperren
  function pruefe() {
    for (const element of dialog.querySelectorAll('button, input')) element.disabled = arbeitet;
    // ein leerer Schrank hat nichts zu sichern
    vorbereiten.hidden = app.teile.length === 0 || datei !== null;
    speichern.hidden = datei === null;
    auswahl.hidden = datum.hidden = fehlt.hidden = neu !== null;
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
    ersetzen.classList.toggle('gefahr', !leer); // rot nur, wenn etwas verloren geht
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
    fehlt.textContent = '';
    if (neu) frageText();
    pruefe();
  }

  function oeffne(knopf) {
    ausloeser = knopf;
    teilt = null; // bleibt das Teilen-Menü eine Antwort schuldig, geht Speichern trotzdem wieder
    if (!arbeitet) {
      datei = neu = null;
      fehlerText.textContent = stand.textContent = fehlt.textContent = '';
    }
    pruefe();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  vorbereiten.addEventListener('click', async () => {
    const vorher = aenderungen;
    fehlt.textContent = '';
    beginne('Sicherung wird vorbereitet …');
    let fertig;
    let fehlendeTeile;
    let fehlendeOutfits;
    let keinFoto;
    try {
      await atemPause();
      // Kopien: ein Speichern im Hintergrund ändert sonst die Listen mitten in der Arbeit
      const teile = [...app.teile];
      const outfits = [...app.outfits];
      const anzahl = outfits.length;
      fertig = await erstelleSicherung(teile, outfits);
      // nichts herausgeben, was sich später nicht einlesen lässt; die Bilder sind schon geprüft
      const inhalt = pruefeSicherung(await fertig.text());
      const dabei = new Set(inhalt.teile.map((teil) => teil.id));
      fehlendeTeile = teile.filter((teil) => !dabei.has(teil.id));
      fehlendeOutfits = anzahl - inhalt.outfits.length;
      keinFoto = inhalt.teile.length === 0;
    } catch {
      beende();
      zeigeFehler(VORBEREITEN_FEHLER, vorbereiten);
      return;
    }
    beende();
    if (vorher !== aenderungen) {
      stand.textContent = GEAENDERT;
      vorbereiten.focus();
      return;
    }
    if (keinFoto) {
      zeigeFehler(`${KEIN_FOTO} ${abhilfe(fehlendeTeile.length)}`, vorbereiten);
      return;
    }
    datei = fertig;
    pruefe();
    stand.textContent = 'Sicherung ist vorbereitet.';
    fehlt.textContent = fehltText(fehlendeTeile, fehlendeOutfits);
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
      const versuch = teilt = {};
      // ein alter Versuch, der erst später antwortet, redet nicht mehr dazwischen
      const aktuell = () => teilt === versuch;
      navigator.share({ files: [datei] }).then(
        () => {
          // gespeichert ist gespeichert, auch wenn die Antwort spät kommt
          if (aktuell()) gespeichert('Sicherung gespeichert.');
          else { merkeDatum(); pruefe(); }
        },
        // AbortError: du hast das Teilen-Menü selbst geschlossen
        (fehler) => { if (aktuell() && fehler.name !== 'AbortError') zeigeFehler(TEILEN_FEHLER, speichern); },
      ).finally(() => { if (aktuell()) teilt = null; });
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
    let text;
    try {
      await atemPause();
      text = await gewaehlt.text();
    } catch {
      beende();
      zeigeFehler(DATEI_FEHLER, feld);
      return;
    }
    try {
      const inhalt = pruefeSicherung(text);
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
    beginne('Sicherung wird eingelesen …');
    try {
      await atemPause();
      await ersetzeAlles(teile, outfits);
    } catch {
      beende();
      zeigeFehler(EINLESEN_FEHLER, ersetzen);
      return;
    }
    neu = null; // sonst würde die Frage gleich noch einmal umgeschrieben
    app.uebernimm(() => {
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
  dialog.addEventListener('close', () => {
    // die Fotos im Speicher freigeben; ein laufendes Teilen hat die Datei noch selbst
    if (!arbeitet && !dialog.open) {
      datei = neu = null;
      fehlt.textContent = '';
    }
    ausloeser.focus();
  });

  return { element: dialog, oeffne, verwerfe };
}
