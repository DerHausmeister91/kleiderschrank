import { ANLAESSE, AUF_WUNSCH, PLAETZE, artVon, LEERE_KOMBI, gleicheKombi, wuerfle, kannSpeichern, zufaelligesTeil, filtereTeile,
  kuerzeName, nachJahreszeit, jetzigeJahreszeit } from './logik.js';
import { speichereOutfit } from './speicher.js';
import { zeigeNeues } from './ansicht-outfits.js';
import { SPEICHERFEHLER, baueChip, baueOutfitBilder } from './bausteine.js';

// Reihenfolge auf dem Bildschirm, so stehen die Teile auch im Outfit
const REIHEN = ['Kleid', 'Oberteil', 'Unterteil', 'Schuhe', 'Jacke', 'Accessoire', 'Accessoire 2', 'Accessoire 3'];

const TEXTE = {
  Oberteil: { voriges: 'Voriges Oberteil', naechstes: 'Nächstes Oberteil', leer: 'Noch kein Oberteil im Schrank' },
  Unterteil: { voriges: 'Voriges Unterteil', naechstes: 'Nächstes Unterteil', leer: 'Noch kein Unterteil im Schrank' },
  Kleid: { voriges: 'Voriges Kleid', naechstes: 'Nächstes Kleid', leer: 'Noch kein Kleid im Schrank' },
  Jacke: { voriges: 'Vorige Jacke', naechstes: 'Nächste Jacke', leer: 'Noch keine Jacke im Schrank' },
  Accessoire: { voriges: 'Voriges Accessoire', naechstes: 'Nächstes Accessoire', leer: 'Noch kein Accessoire im Schrank' },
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
      <div class="umschalter" role="group" aria-label="Was ziehst du an?">
        <button type="button" data-kleid="">Zweiteilig</button>
        <button type="button" data-kleid="ja">Kleid</button>
      </div>
      <div class="reihen"></div>
      <div class="nebeneinander dazu"></div>
      <p class="fehler" role="alert"></p>
      <div class="nebeneinander">
        <button type="button" class="neben" id="weiter">Speichern</button>
        <button type="button" class="haupt" id="wuerfeln">Würfeln</button>
      </div>
      <p class="nur-vorlesen" role="status"></p>
    </div>
  `;
  const finde = (auswahlText) => element.querySelector(auswahlText);
  const auswahl = finde('#auswahl');
  const umschalter = finde('.umschalter');
  const dazuKnoepfe = finde('.dazu');
  const weiter = finde('#weiter');
  const ansage = finde('[role="status"]');
  const fehlerText = finde('.fehler');

  let kombi = { ...LEERE_KOMBI };
  const fest = new Set(); // Plätze, die beim Würfeln bleiben
  const dazu = new Set(); // eingeblendete Plätze für die Arten aus AUF_WUNSCH
  let ansageUhr;
  let geaendertBeimSpeichern = false;

  const teilMitId = (id) => app.teile.find((teil) => teil.id === id);
  const vonArt = (art) => filtereTeile(app.teile, art, null);
  // ohne die Teile, die schon auf einem anderen Platz liegen
  const frei = (platz) => vonArt(artVon(platz)).filter((teil) =>
    !PLAETZE.some((anderer) => anderer !== platz && kombi[anderer] === teil.id));
  const zufallsId = (platz) => {
    const liste = nachJahreszeit(frei(platz), jetzigeJahreszeit());
    return liste.length ? zufaelligesTeil(liste, Math.random).id : null;
  };
  // Ob „Kleid“ oder „Zweiteilig“, ergibt sich allein daraus, ob ein Kleid gewählt ist
  const sichtbarePlaetze = () => REIHEN.filter((platz) =>
    platz === 'Kleid' ? kombi.Kleid
      : AUF_WUNSCH.includes(artVon(platz)) ? dazu.has(platz)
        : platz === 'Schuhe' || !kombi.Kleid);
  // der nächste leere Platz; keiner, wenn alle belegt sind oder kein weiteres Teil da ist
  const naechsterPlatz = (art) => {
    const plaetze = PLAETZE.filter((platz) => artVon(platz) === art);
    const platz = plaetze.find((p) => !dazu.has(p));
    return platz && (frei(platz).length || !plaetze.some((p) => dazu.has(p))) ? platz : undefined;
  };
  const gewaehlteIds = () => REIHEN.map((platz) => kombi[platz]).filter(Boolean);

  const reihen = Object.fromEntries(REIHEN.map((platz) => [platz, baueReihe(app, platz, {
    blaettere(schritt) {
      const liste = frei(platz);
      if (liste.length < 2) return;
      const stelle = liste.findIndex((teil) => teil.id === kombi[platz]);
      kombi = { ...kombi, [platz]: liste[(stelle + schritt + liste.length) % liste.length].id };
      zeichne();
      sageAn([platz]);
    },
    halte() {
      if (!fest.delete(platz)) fest.add(platz);
      zeichne();
    },
    entferne() {
      dazu.delete(platz);
      leere(platz);
      zeichne();
      sageAn();
      // die Reihe ist weg: weiter beim Knopf, der sie zurückholt
      dazuKnoepfe.querySelector(`[data-art="${artVon(platz)}"]`).focus({ preventScroll: true });
    },
  })]));
  finde('.reihen').append(...REIHEN.map((platz) => reihen[platz].element));

  const speichern = baueSpeicherSchritt(app, gewaehlteIds, nachFehler);
  element.append(speichern.element);

  function zeichne() {
    const sichtbar = sichtbarePlaetze();
    for (const platz of REIHEN) {
      reihen[platz].element.hidden = !sichtbar.includes(platz);
      reihen[platz].zeichne(frei(platz), kombi[platz], fest.has(platz));
    }
    umschalter.hidden = !vonArt('Kleid').length;
    for (const knopf of umschalter.children) {
      knopf.setAttribute('aria-pressed', Boolean(knopf.dataset.kleid) === Boolean(kombi.Kleid));
    }
    for (const knopf of dazuKnoepfe.children) knopf.hidden = !naechsterPlatz(knopf.dataset.art);
    weiter.disabled = !kannSpeichern(kombi, app.teile);
  }

  // VoiceOver liest vor, was jetzt zu sehen ist
  function sageAn(plaetze = sichtbarePlaetze()) {
    const text = plaetze.filter((platz) => kombi[platz])
      .map((platz) => `${platz} ${teilMitId(kombi[platz]).farbe}`).join(', ');
    // erst leeren und kurz warten, sonst bleibt derselbe Text ein zweites Mal stumm
    ansage.textContent = '';
    clearTimeout(ansageUhr);
    ansageUhr = setTimeout(() => { ansage.textContent = text; }, 100);
  }

  function wuerfeln() {
    const neu = wuerfle(app.teile, kombi, fest, dazu);
    if (gleicheKombi(neu, kombi)) {
      app.melde('Mehr Kombinationen gibt es gerade nicht.');
      return;
    }
    kombi = neu;
    zeichne();
    sageAn();
  }

  function leere(platz) {
    kombi = { ...kombi, [platz]: null };
    fest.delete(platz);
  }

  function zurAuswahl() {
    speichern.element.hidden = true;
    auswahl.hidden = false;
    app.ueberschrift('Kombinieren', { text: 'Outfits', tue: () => app.zeige('outfits') });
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

  for (const art of AUF_WUNSCH) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.dataset.art = art;
    knopf.textContent = `+ ${art} dazu`;
    knopf.addEventListener('click', () => {
      const platz = naechsterPlatz(art);
      dazu.add(platz);
      kombi = { ...kombi, [platz]: zufallsId(platz) };
      zeichne();
      // der Knopf ist weg, wenn nichts mehr dazupasst: weiter in der neuen Reihe
      if (knopf.hidden) reihen[platz].element.querySelector('.entfernen').focus({ preventScroll: true });
      sageAn();
    });
    dazuKnoepfe.append(knopf);
  }

  finde('#wuerfeln').addEventListener('click', wuerfeln);

  weiter.addEventListener('click', () => {
    fehlerText.textContent = '';
    auswahl.hidden = true;
    speichern.oeffne();
    app.ueberschrift('Outfit speichern', { text: 'Kombinieren', tue: zurAuswahl });
  });

  // Ein Teil kann inzwischen gelöscht oder neu dazugekommen sein
  function aktualisiereAnsicht() {
    const warKleid = Boolean(kombi.Kleid);
    let geaendert = false;
    for (const platz of PLAETZE) {
      if (kombi[platz] && teilMitId(kombi[platz])?.art !== artVon(platz)) {
        leere(platz);
        geaendert = true;
      }
    }
    if (warKleid && !kombi.Kleid) kombi.Kleid = zufallsId('Kleid');
    for (const platz of sichtbarePlaetze()) {
      if (kombi[platz]) continue;
      kombi[platz] = zufallsId(platz);
      if (kombi[platz]) geaendert = true;
      // die übrigen Accessoires liegen schon auf anderen Plätzen
      else if (dazu.has(platz) && vonArt(artVon(platz)).length) dazu.delete(platz);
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
    if (AUF_WUNSCH.includes(start.art)) dazu.add(start.art);
  }
  kombi = wuerfle(app.teile, kombi, fest, dazu);
  zeichne();
  sageAn();

  return { element, aktualisiere: aktualisiereAnsicht };
}

// ---------- Eine Reihe: Teil in der Mitte, Nachbarn links und rechts ----------

function baueReihe(app, platz, { blaettere, halte, entferne }) {
  const art = artVon(platz);
  const element = document.createElement('div');
  element.className = 'reihe';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', platz);
  // fester Text ohne Daten
  element.innerHTML = `
    <button type="button" class="nachbar voriges"><img alt="" draggable="false"></button>
    <img class="mitte" draggable="false">
    <button type="button" class="nachbar naechstes"><img alt="" draggable="false"></button>
    <p class="leer"></p>
    <button type="button" class="fest">
      <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="11" width="14" height="9" rx="2"/>
        <path class="zu" d="M8 11V8a4 4 0 0 1 8 0v3"/>
        <path class="auf" d="M8 11V7a4 4 0 0 1 7.6-1.7"/>
      </svg>
    </button>
    <button type="button" class="entfernen">
      <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>
    </button>
  `;
  const [voriges, mitte, naechstes, leer, festKnopf, entfernenKnopf] = element.children;
  voriges.setAttribute('aria-label', TEXTE[art].voriges);
  naechstes.setAttribute('aria-label', TEXTE[art].naechstes);
  // der Name bleibt gleich, den Zustand sagt aria-pressed
  festKnopf.setAttribute('aria-label', `${platz} festhalten`);
  leer.textContent = TEXTE[art].leer;
  if (AUF_WUNSCH.includes(art)) entfernenKnopf.setAttribute('aria-label', `${platz} entfernen`);
  else entfernenKnopf.remove();

  voriges.addEventListener('click', () => blaettere(-1));
  naechstes.addEventListener('click', () => blaettere(1));
  festKnopf.addEventListener('click', halte);
  entfernenKnopf.addEventListener('click', entferne);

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

function baueSpeicherSchritt(app, teileIds, nachFehler) {
  const element = document.createElement('form');
  element.hidden = true;
  // fester Text ohne Daten
  element.innerHTML = `
    <div class="outfit-vorschau"></div>
    <fieldset><legend>Wofür? (mehrere möglich)</legend><div class="chips"></div></fieldset>
    <label class="feldname abstand" for="outfit-name">Name (freiwillig)</label>
    <input type="text" id="outfit-name" maxlength="40" autocomplete="off">
    <p class="fehler" role="alert"></p>
    <button type="submit" class="haupt">Speichern</button>
  `;
  const finde = (auswahlText) => element.querySelector(auswahlText);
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
    anlaesse.disabled = nameFeld.disabled = speichert;
    // wer schon woanders ist, hat dort ein eigenes „Zurück“
    if (element.isConnected) app.sperreZurueck(speichert);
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

    app.uebernimm(() => app.outfits.push(outfit));
    zeigeNeues(outfit);
    // wer inzwischen woanders ist, wird nicht zurückgeholt
    if (element.isConnected) app.zeige('outfits');
    app.melde('Outfit gespeichert.');
  });

  return { element, oeffne, zeigeVorschau, laeuft: () => speichert };
}
