// Damit die App auch ohne Internet startet.
// Alle Dateien werden immer zusammen geladen und als ein „Stand“ abgelegt. Eine Seite bekommt
// alles aus demselben Stand: so trifft nie eine neue Datei auf eine alte.

// Neue Datei in der App? Hier eintragen (npm test prüft das).
const DATEIEN = [
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'icon.svg',
  'icon-180.png',
  'icon-512.png',
  'js/ansicht-hinzufuegen.js',
  'js/ansicht-kombinieren.js',
  'js/ansicht-outfits.js',
  'js/ansicht-schrank.js',
  'js/ansicht-sicherung.js',
  'js/app.js',
  'js/bausteine.js',
  'js/foto.js',
  'js/logik.js',
  'js/sicherung.js',
  'js/speicher.js',
];

// andere Projekte unter derselben Adresse teilen sich den Speicher: nur mit diesem Anfang gehört er uns
const PRAEFIX = 'kleiderschrank-';
const ZEIGER = `${PRAEFIX}zeiger`; // merkt sich Namen: „neuester“ Stand und Stand der offenen „seite“
const GEDULD = 3000; // so lange wartet der Start höchstens auf das Netz

self.addEventListener('install', (ereignis) => {
  self.skipWaiting();
  ereignis.waitUntil(ladeStand());
});

self.addEventListener('activate', (ereignis) => ereignis.waitUntil(raeumeAuf()));

self.addEventListener('fetch', (ereignis) => {
  const anfrage = ereignis.request;
  const bereich = self.registration.scope;
  // alles andere (blob:, data:, fremde Adressen) läuft an uns vorbei
  if (anfrage.method !== 'GET' || !anfrage.url.startsWith(bereich)) return;

  const pfad = anfrage.url.slice(bereich.length).split('?')[0];
  if (anfrage.mode === 'navigate' && (pfad === '' || pfad === 'index.html')) {
    // scheitert das Aufräumen, wird trotzdem geladen
    const laden = raeumeAuf().catch(() => {}).then(() => ladeStand(true)).catch(() => undefined);
    // auch wenn die Seite nicht mehr wartet: zu Ende laden, für den nächsten Start
    ereignis.waitUntil(laden);
    ereignis.respondWith(seite(anfrage, laden));
  } else {
    ereignis.respondWith(datei(anfrage));
  }
});

// Die Seitenanfrage entscheidet, aus welchem Stand alles Weitere kommt.
// Kein Fehler beim Speicher darf die App aussperren: sonst ließe sich nichts löschen oder sichern.
async function seite(anfrage, laden) {
  try {
    const geduld = new Promise((fertig) => setTimeout(fertig, GEDULD));
    let stand = await Promise.race([laden, geduld]) ?? await lies('neuester');
    try {
      await merke('seite', stand ?? '');
    } catch {
      // Speicher voll: die übrigen Dateien folgen dem alten Zeiger, also muss die Seite das auch
      stand = await lies('seite') || await lies('neuester');
    }
    const antwort = await ausStand('index.html', stand);
    if (antwort) return antwort;
  } catch {
    // Speicher nicht lesbar: weiter zum Netz
  }
  return fetch(anfrage, { cache: 'no-cache' });
}

async function datei(anfrage) {
  try {
    const stand = await lies('seite') || await lies('neuester');
    const antwort = await ausStand(anfrage.url, stand);
    if (antwort) return antwort;
  } catch {
    // Speicher nicht lesbar: weiter zum Netz
  }
  return fetch(anfrage, { cache: 'no-cache' });
}

// Lädt alle Dateien und legt sie nur ab, wenn jede einzelne da ist. Gibt den Namen des Stands zurück.
// Bekannte Grenze: ein Start mitten im Hochladen kann beide Versionen mischen; der nächste mit Netz repariert das.
async function ladeStand(mitListenPruefung) {
  const [veraltet, ...inhalte] = await Promise.all([mitListenPruefung && pruefeListe(), ...DATEIEN.map(hole)]);
  if (veraltet) return undefined;

  const name = await neuerName();
  try {
    const ablage = await caches.open(name);
    await Promise.all(inhalte.map(([pfad, antwort]) => ablage.put(pfad, antwort)));
    // hat ein späterer Start uns überholt oder unseren Stand schon weggeräumt, bleibt der Zeiger
    if (name < await lies('neuester') || !await caches.has(name)) throw new Error('überholt');
    await merke('neuester', name);
  } catch (fehler) {
    await caches.delete(name); // halbe Stände würden nur Platz belegen
    throw fehler;
  }
  return name;
}

// Die Nummer im Namen ist die Uhrzeit, muss aber immer wachsen:
// ging die Uhr einmal vor, gälte sonst jeder neue Stand als veraltet.
async function neuerName() {
  const namen = [...await caches.keys(), await lies('neuester') ?? ''];
  const nummern = namen.filter((name) => name.startsWith(PRAEFIX) && name !== ZEIGER).map(nummer);
  const hoechste = Math.max(0, ...nummern);
  return `${PRAEFIX}${Math.max(Date.now(), hoechste + 1)}`;
}

function nummer(name) {
  return Number(name.slice(PRAEFIX.length));
}

// Hat der Server eine andere Liste als wir, lädt erst der neue sw.js die neuen Dateien.
async function pruefeListe() {
  const [, antwort] = await hole('sw.js');
  const liste = (await antwort.text()).match(/const DATEIEN = \[([^\]]*)\]/)[1].match(/[^'\s,]+/g);
  if (String(liste) === String(DATEIEN)) return false;
  self.registration.update().catch(() => {}); // holt den neuen sw.js; klappt es nicht, beim nächsten Start
  return true;
}

async function hole(pfad) {
  // no-cache: beim Server nachfragen, sonst liefert der Browser bis zu 10 Minuten lang Altes
  const antwort = await fetch(pfad, { cache: 'no-cache' });
  // Fehlerseiten und Umleitungen (etwa eine WLAN-Anmeldung) dürfen die App nie ersetzen
  if (!antwort.ok || antwort.redirected) throw new Error(pfad);
  // nur diese Kopfzeilen: die des Servers beschreiben noch die gepackte Übertragung.
  // no-store: sonst behält der Browser Module selbst und fragt uns nicht, dann träfe Alt auf Neu
  const kopf = { 'Content-Type': antwort.headers.get('Content-Type'), 'Cache-Control': 'no-store' };
  return [pfad, new Response(await antwort.blob(), { headers: kopf })];
}

async function ausStand(adresse, stand) {
  // ohne Namen würde caches.match auch in fremden Speichern suchen
  if (!stand) return undefined;
  return caches.match(adresse, { cacheName: stand, ignoreSearch: true });
}

async function merke(was, name) {
  const zeiger = await caches.open(ZEIGER);
  await zeiger.put(was, new Response(name));
}

async function lies(was) {
  const eintrag = await caches.match(was, { cacheName: ZEIGER });
  return eintrag?.text();
}

// Löscht eigene Stände, die keine Seite braucht: ältere als der neueste, und Reste, die nicht fertig
// wurden. Frische schreibt vielleicht gerade ein anderer Start: die bleiben eine Minute. Liegt die
// Nummer weiter in der Zukunft, stammt sie von einer verstellten Uhr und wird auch gelöscht.
async function raeumeAuf() {
  const neuester = await lies('neuester');
  const offen = await lies('seite');
  for (const name of await caches.keys()) {
    if (!name.startsWith(PRAEFIX) || [ZEIGER, neuester, offen].includes(name)) continue;
    const liegengeblieben = Math.abs(Date.now() - nummer(name)) > 60000;
    if (name < neuester || liegengeblieben) await caches.delete(name);
  }
}
