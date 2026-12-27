import { ANLAESSE, ARTEN, LEERE_KOMBI, wuerfle, kannSpeichern, zufaelligesTeil, filtereTeile, kuerzeName } from './logik.js';
import { speichereOutfit } from './speicher.js';
import { zeigeNeues } from './ansicht-outfits.js';
import { SPEICHERFEHLER, baueChip, baueOutfitBilder } from './bausteine.js';

// Reihenfolge auf dem Bildschirm, so stehen die Teile auch im Outfit
const REIHEN = ['Kleid', 'Oberteil', 'Unterteil', 'Schuhe', 'Jacke'];

const TEXTE = {
  Oberteil: { voriges: 'Voriges Oberteil', naechstes: 'Nächstes Oberteil', leer: 'Noch kein Oberteil im Schrank' },
  Unterteil: { voriges: 'Voriges Unterteil', naechstes: 'Nächstes Unterteil', leer: 'Noch kein Unterteil im Schrank' },
  Kleid: { voriges: 'Voriges Kleid', naechstes: 'Nächstes Kleid', leer: 'Noch kein Kleid im Schrank' },
  Jacke: { voriges: 'Vorige Jacke', naechstes: 'Nächste Jacke', leer: 'Noch keine Jacke im Schrank' },
  Schuhe: { voriges: 'Vorige Schuhe', naechstes: 'Nächste Schuhe', leer: 'Noch keine Schuhe im Schrank' },
};

let ansicht;

// Jedes Öffnen fängt von vorn an
export function zeige(ziel, app, daten) {
  ansicht = baueAnsicht(app, daten?.teilId);
  ziel.replaceChildren(ansicht.element);
}

// ruft app.js auf, wenn sich die Daten geändert haben
export function aktualisiere() {
  if (ansicht?.element.isConnected) ansicht.aktualisiere();
}

function baueAnsicht(app, teilId) {
  const element = document.createElement('div');
  // fester Text ohne Daten, deshalb ist innerHTML hier unbedenklich
  element.innerHTML = `
    <div id="auswahl">
      <div class="kopfzeile">
        <div class="umschalter" role="group" aria-label="Was ziehst du an?">
          <button type="button" data-kleid="">Zweiteilig</button>
          <button type="button" data-kleid="ja">Kleid</button>
        </div>
        <button type="button" class="zurueck">Zurück</button>
      </div>
      <div class="reihen"></div>
      <button type="button" class="jacke"></button>
      <p class="fehler" role="alert"></p>
      <div class="nebeneinander">
        <button type="button" class="haupt" id="wuerfeln">Würfeln</button>
        <button type="button" class="neben" id="weiter">Speichern</button>
      </div>
      <p class="nur-vorlesen" role="status"></p>
    </div>
  `;
  const finde = (auswahlText) => element.querySelector(auswahlText);
  const auswahl = finde('#auswahl');
  const umschalter = finde('.umschalter');
  const jackenKnopf = finde('.jacke');
  const weiter = finde('#weiter');
  const ansage = finde('[role="status"]');
  const fehlerText = finde('.fehler');

  let kombi = { ...LEERE_KOMBI };
  const fest = new Set(); // Arten, die beim Würfeln bleiben
  let mitJacke = false;
  let ansageUhr;
  let zurueckUm = -Infinity;
  let geaendertBeimSpeichern = false;

  const teilMitId = (id) => app.teile.find((teil) => teil.id === id);
  const vonArt = (art) => filtereTeile(app.teile, art, null);
  const zufallsId = (art) => {
    const liste = vonArt(art);
    return liste.length ? zufaelligesTeil(liste, Math.random).id : null;
  };
  // Ob „Kleid“ oder „Zweiteilig“, ergibt sich allein daraus, ob ein Kleid gewählt ist
  const sichtbareArten = () => REIHEN.filter((art) =>
    art === 'Kleid' ? kombi.Kleid
      : art === 'Jacke' ? mitJacke
        : art === 'Schuhe' || !kombi.Kleid);
  const gewaehlteIds = () => REIHEN.map((art) => kombi[art]).filter(Boolean);

  const reihen = Object.fromEntries(REIHEN.map((art) => [art, baueReihe(app, art, {
    blaettere(schritt) {
      const liste = vonArt(art);
      if (liste.length < 2) return;
      const stelle = liste.findIndex((teil) => teil.id === kombi[art]);
      kombi = { ...kombi, [art]: liste[(stelle + schritt + liste.length) % liste.length].id };
      zeichne();
      sageAn([art]);
    },
    halte() {
      if (!fest.delete(art)) fest.add(art);
      zeichne();
    },
  })]));
  finde('.reihen').append(...REIHEN.map((art) => reihen[art].element));

  const speichern = baueSpeicherSchritt(app, gewaehlteIds, zurAuswahl, nachFehler);
  element.append(speichern.element);

  function zeichne() {
    const sichtbar = sichtbareArten();
    for (const art of REIHEN) {
      reihen[art].element.hidden = !sichtbar.includes(art);
      reihen[art].zeichne(vonArt(art), kombi[art], fest.has(art));
    }
    // unsichtbar statt entfernt, damit „Zurück“ rechts bleibt
    umschalter.style.visibility = vonArt('Kleid').length ? '' : 'hidden';
    for (const knopf of umschalter.children) {
      knopf.setAttribute('aria-pressed', Boolean(knopf.dataset.kleid) === Boolean(kombi.Kleid));
    }
    jackenKnopf.textContent = mitJacke ? 'Jacke weg' : '+ Jacke dazu';
    weiter.disabled = !kannSpeichern(kombi, app.teile);
  }

  // VoiceOver liest vor, was jetzt zu sehen ist
  function sageAn(arten = sichtbareArten()) {
    const text = arten.filter((art) => kombi[art])
      .map((art) => `${art} ${teilMitId(kombi[art]).farbe}`).join(', ');
    // erst leeren und kurz warten, sonst bleibt derselbe Text ein zweites Mal stumm
    ansage.textContent = '';
    clearTimeout(ansageUhr);
    ansageUhr = setTimeout(() => { ansage.textContent = text; }, 100);
  }

  function wuerfeln() {
    const neu = wuerfle(app.teile, kombi, fest, mitJacke);
    const gleich = ARTEN.every((art) => neu[art] === kombi[art]);
    kombi = neu;
    zeichne();
    if (gleich) app.melde('Mehr Kombinationen gibt es gerade nicht.');
    else sageAn();
  }

  function leere(art) {
    kombi = { ...kombi, [art]: null };
    fest.delete(art);
  }

  function zurAuswahl() {
    zurueckUm = performance.now();
    speichern.element.hidden = true;
    auswahl.hidden = false;
    app.ueberschrift('Kombinieren');
  }

  function meldeGeaendert() {
    app.melde('Dein Schrank hat sich geändert. Schau dir das Outfit noch einmal an.');
  }

  // Speichern fehlgeschlagen und der Schrank inzwischen anders: erst neu ansehen.
  // Der Speicherfehler zieht mit um, damit er nicht verloren geht.
  function nachFehler() {
    if (!geaendertBeimSpeichern) return false;
    geaendertBeimSpeichern = false;
    zurAuswahl();
    fehlerText.textContent = SPEICHERFEHLER;
    meldeGeaendert();
    return true;
  }

  umschalter.addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('button');
    if (!knopf) return;
    const kleid = Boolean(knopf.dataset.kleid);
    if (kleid === Boolean(kombi.Kleid)) return;
    for (const art of kleid ? ['Oberteil', 'Unterteil'] : ['Kleid']) leere(art);
    for (const art of kleid ? ['Kleid'] : ['Oberteil', 'Unterteil']) kombi[art] = zufallsId(art);
    zeichne();
    sageAn();
  });

  jackenKnopf.addEventListener('click', () => {
    mitJacke = !mitJacke;
    if (mitJacke) kombi = { ...kombi, Jacke: zufallsId('Jacke') };
    else leere('Jacke');
    zeichne();
    sageAn();
  });

  finde('#wuerfeln').addEventListener('click', wuerfeln);
  finde('.zurueck').addEventListener('click', () => {
    // der zweite Tipp eines Doppeltipps auf „Zurück“ beim Speichern zählt nicht
    if (performance.now() - zurueckUm < 500) return;
    app.zeige('outfits');
  });

  weiter.addEventListener('click', () => {
    fehlerText.textContent = '';
    auswahl.hidden = true;
    speichern.oeffne();
    app.ueberschrift('Outfit speichern');
  });

  // Ein Teil kann inzwischen gelöscht oder neu dazugekommen sein
  function aktualisiereAnsicht() {
    const warKleid = Boolean(kombi.Kleid);
    let geaendert = false;
    for (const art of ARTEN) {
      if (kombi[art] && teilMitId(kombi[art])?.art !== art) {
        leere(art);
        geaendert = true;
      }
    }
    if (warKleid && !kombi.Kleid) kombi.Kleid = zufallsId('Kleid');
    for (const art of sichtbareArten()) {
      if (kombi[art]) continue;
      kombi[art] = zufallsId(art);
      if (kombi[art]) geaendert = true;
    }
    zeichne();
    if (speichern.element.hidden) return;
    // ein anderes Outfit als das gezeigte darf nicht gespeichert werden: erst neu ansehen
    if (geaendert && !speichern.laeuft()) {
      zurAuswahl();
      // erst danach: wer gerade gespeichert hat, meldet sich sonst darüber
      setTimeout(meldeGeaendert);
    } else {
      if (geaendert) geaendertBeimSpeichern = true;
      speichern.zeigeVorschau();
    }
  }

  const start = app.teile.find((teil) => teil.id === teilId);
  if (start) {
    kombi[start.art] = start.id;
    fest.add(start.art);
    mitJacke = start.art === 'Jacke';
  }
  kombi = wuerfle(app.teile, kombi, fest, mitJacke);
  zeichne();
  sageAn();

  return { element, aktualisiere: aktualisiereAnsicht };
}

// ---------- Eine Reihe: Teil in der Mitte, Nachbarn links und rechts ----------

function baueReihe(app, art, { blaettere, halte }) {
  const element = document.createElement('div');
  element.className = 'reihe';
  // fester Text ohne Daten
  element.innerHTML = `
    <button type="button" class="nachbar voriges"><img alt="" draggable="false"></button>
    <img class="mitte" draggable="false">
    <button type="button" class="nachbar naechstes"><img alt="" draggable="false"></button>
    <p class="leer"></p>
    <button type="button" class="fest"></button>
  `;
  const [voriges, mitte, naechstes, leer, festKnopf] = element.children;
  voriges.setAttribute('aria-label', TEXTE[art].voriges);
  naechstes.setAttribute('aria-label', TEXTE[art].naechstes);
  // der Name bleibt gleich, den Zustand sagt aria-pressed
  festKnopf.setAttribute('aria-label', `${art} festhalten`);
  leer.textContent = TEXTE[art].leer;

  voriges.addEventListener('click', () => blaettere(-1));
  naechstes.addEventListener('click', () => blaettere(1));
  festKnopf.addEventListener('click', halte);

  // Wischen: überwiegend waagerecht und weiter als 40 px
  let beginn = null;
  let gewischtUm = -Infinity;
  element.addEventListener('pointerdown', (ereignis) => {
    beginn = { x: ereignis.clientX, y: ereignis.clientY };
  });
  element.addEventListener('pointercancel', () => { beginn = null; }); // die Seite scrollt
  element.addEventListener('pointerup', (ereignis) => {
    if (!beginn) return;
    const x = ereignis.clientX - beginn.x;
    const y = ereignis.clientY - beginn.y;
    beginn = null;
    if (Math.abs(x) <= 40 || Math.abs(x) <= Math.abs(y)) return;
    gewischtUm = performance.now();
    blaettere(x < 0 ? 1 : -1); // nach links wischen holt das rechte Teil
  });
  // ein Wischen darf nicht auch noch als Tipp auf einen Knopf zählen
  element.addEventListener('click', (ereignis) => {
    if (performance.now() - gewischtUm < 300) ereignis.stopPropagation();
  }, true);

  function zeichne(liste, id, gehalten) {
    const stelle = liste.findIndex((teil) => teil.id === id);
    const da = stelle >= 0;
    leer.hidden = da;
    mitte.hidden = festKnopf.hidden = !da;
    // bei nur einem Teil gibt es keine Nachbarn
    voriges.hidden = naechstes.hidden = !da || liste.length < 2;
    festKnopf.setAttribute('aria-pressed', gehalten);
    festKnopf.textContent = gehalten ? 'Bleibt fest' : 'Festhalten';
    if (!da) return;
    mitte.src = app.fotoUrl(liste[stelle]);
    mitte.alt = `${art}, ${liste[stelle].farbe}`;
    if (liste.length < 2) return;
    voriges.firstChild.src = app.fotoUrl(liste.at(stelle - 1));
    naechstes.firstChild.src = app.fotoUrl(liste[(stelle + 1) % liste.length]);
  }

  return { element, zeichne };
}

// ---------- Zweiter Schritt: Outfit speichern ----------

function baueSpeicherSchritt(app, teileIds, zurueck, nachFehler) {
  const element = document.createElement('form');
  element.hidden = true;
  // fester Text ohne Daten
  element.innerHTML = `
    <div class="kopfzeile"><button type="button" class="zurueck">Zurück</button></div>
    <div class="outfit-vorschau"></div>
    <fieldset><legend>Wofür?</legend><div class="chips"></div></fieldset>
    <label class="feldname abstand" for="outfit-name">Name (freiwillig)</label>
    <input type="text" id="outfit-name" maxlength="40" autocomplete="off">
    <p class="fehler" role="alert"></p>
    <button type="submit" class="haupt">Speichern</button>
  `;
  const finde = (auswahlText) => element.querySelector(auswahlText);
  const zurueckKnopf = finde('.zurueck');
  const vorschau = finde('.outfit-vorschau');
  const anlaesse = finde('fieldset');
  const nameFeld = finde('#outfit-name');
  const fehlerText = finde('.fehler');
  const knopf = finde('[type="submit"]');

  for (const anlass of ANLAESSE) {
    finde('.chips').append(baueChip('anlass', anlass, null, 'checkbox'));
  }

  let speichert = false;
  let geoeffnetUm = 0;

  const gewaehlteAnlaesse = () =>
    [...anlaesse.querySelectorAll('input:checked')].map((feld) => feld.value);

  function pruefe() {
    zurueckKnopf.disabled = anlaesse.disabled = nameFeld.disabled = speichert;
    knopf.disabled = speichert || gewaehlteAnlaesse().length === 0;
  }

  function zeigeVorschau() {
    vorschau.replaceChildren(...baueOutfitBilder(app, teileIds()));
  }

  function oeffne() {
    geoeffnetUm = performance.now();
    fehlerText.textContent = '';
    zeigeVorschau();
    pruefe();
    element.hidden = false;
  }

  element.addEventListener('change', pruefe);
  zurueckKnopf.addEventListener('click', zurueck);

  element.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault(); // sonst lädt der Browser die Seite neu
    // der zweite Tipp eines Doppeltipps auf „Speichern“ davor zählt nicht
    if (knopf.disabled || performance.now() - geoeffnetUm < 500) return;

    const outfit = {
      id: crypto.randomUUID(),
      teile: teileIds(),
      anlaesse: gewaehlteAnlaesse(),
      name: kuerzeName(nameFeld.value.trim()),
      erstellt: Date.now(),
    };
    speichert = true;
    fehlerText.textContent = '';
    pruefe();

    try {
      await speichereOutfit(outfit);
    } catch {
      speichert = false;
      pruefe();
      if (element.isConnected && nachFehler()) return;
      fehlerText.textContent = SPEICHERFEHLER;
      // wer schon woanders ist, sieht den Text hier nicht
      if (element.isConnected) knopf.focus();
      else app.melde(SPEICHERFEHLER);
      return;
    }

    await app.neuLaden(() => app.outfits.push(outfit));
    zeigeNeues(outfit);
    // wer inzwischen woanders ist, wird nicht zurückgeholt
    if (element.isConnected) app.zeige('outfits');
    app.melde('Outfit gespeichert.');
  });

  return { element, oeffne, zeigeVorschau, laeuft: () => speichert };
}
