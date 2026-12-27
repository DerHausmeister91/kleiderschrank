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
    const laden = raeumeAuf().then(() => ladeStand(true)).catch(() => undefined);
    // auch wenn die Seite nicht mehr wartet: zu Ende laden, für den nächsten Start
    ereignis.waitUntil(laden);
    ereignis.respondWith(seite(anfrage, laden));
  } else {
    ereignis.respondWith(datei(anfrage));
  }
});

// Die Seitenanfrage entscheidet, aus welchem Stand alles Weitere kommt.
async function seite(anfrage, laden) {
  const geduld = new Promise((fertig) => setTimeout(fertig, GEDULD));
  const stand = await Promise.race([laden, geduld]) ?? await lies('neuester');
  await merke('seite', stand ?? '');
  return await ausStand('index.html', stand) ?? fetch(anfrage, { cache: 'no-cache' });
}

async function datei(anfrage) {
  const stand = await lies('seite') || await lies('neuester');
  return await ausStand(anfrage.url, stand) ?? fetch(anfrage, { cache: 'no-cache' });
}

// Lädt alle Dateien und legt sie nur ab, wenn jede einzelne da ist. Gibt den Namen des Stands zurück.
async function ladeStand(nurGleicheListe) {
  const inhalte = await Promise.all([...DATEIEN, 'sw.js'].map(hole));

  // Hat sich sw.js geändert, stimmt DATEIEN vielleicht nicht mehr. Dann lädt erst der neue sw.js.
  if (nurGleicheListe) {
    const bisher = await ausStand('sw.js', await lies('neuester'));
    const neu = inhalte.at(-1)[1].clone();
    if (bisher && await bisher.text() !== await neu.text()) return undefined;
  }

  const name = `${PRAEFIX}${Date.now()}`;
  const ablage = await caches.open(name);
  await Promise.all(inhalte.map(([pfad, antwort]) => ablage.put(pfad, antwort)));
  await merke('neuester', name);
  return name;
}

async function hole(pfad) {
  // no-cache: beim Server nachfragen, sonst liefert der Browser bis zu 10 Minuten lang Altes
  const antwort = await fetch(pfad, { cache: 'no-cache' });
  // Fehlerseiten und Umleitungen (etwa eine WLAN-Anmeldung) dürfen die App nie ersetzen
  if (!antwort.ok || antwort.redirected) throw new Error(pfad);
  const kopf = new Headers(antwort.headers);
  // sonst behält der Browser Module selbst und fragt uns nicht: dann träfe Alt auf Neu
  kopf.set('Cache-Control', 'no-store');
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

// Löscht nur eigene Stände, die älter als der neueste sind und von keiner Seite gebraucht werden.
async function raeumeAuf() {
  const neuester = await lies('neuester');
  const offen = await lies('seite');
  if (!neuester) return;
  for (const name of await caches.keys()) {
    const alt = name.startsWith(PRAEFIX) && name !== ZEIGER && name < neuester && name !== offen;
    if (alt) await caches.delete(name);
  }
}
