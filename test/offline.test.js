import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Eine vergessene Datei fiele sonst erst ohne Internet auf.
test('sw.js führt genau die Dateien der App auf', () => {
  const ordner = (pfad) => readdirSync(new URL(`../${pfad}`, import.meta.url));
  const text = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const liste = text.match(/const DATEIEN = \[([^\]]*)\]/)[1].match(/[^'\s,]+/g);
  const vorhanden = [
    'index.html',
    'style.css',
    'manifest.webmanifest',
    ...ordner('').filter((name) => /^icon.*\.(svg|png)$/.test(name)),
    ...ordner('js').map((name) => `js/${name}`),
  ];
  assert.deepEqual(liste.sort(), vorhanden.sort());
});

// sw.js in einer nachgebauten Umgebung: Server und Speicher sind einfache Listen.
const BEREICH = 'https://beispiel.test/kleiderschrank/';
const SW = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const DATEIEN = SW.match(/const DATEIEN = \[([^\]]*)\]/)[1].match(/[^'\s,]+/g);

const TAG = 24 * 60 * 60 * 1000;

async function baueWelt(zeit = 1e12) {
  const speicher = new Map(); // Name → Map(Pfad → Text)
  const welt = { version: 1, sw: SW, voll: false, offline: false, standVerschwindet: false, zeit, updates: 0 };
  let hoerer;

  const caches = {
    async open(name) {
      if (!speicher.has(name)) speicher.set(name, new Map());
      return {
        async put(pfad, antwort) {
          if (welt.voll) throw new Error('Speicher voll');
          speicher.get(name)?.set(pfad, await antwort.text());
          // wie ein Aufräumen, das dazwischenkommt, während der Schreibende pausiert
          if (welt.standVerschwindet && name !== 'kleiderschrank-zeiger') speicher.delete(name);
        },
      };
    },
    async match(adresse, { cacheName }) {
      const text = speicher.get(cacheName)?.get(adresse.replace(BEREICH, ''));
      return text === undefined ? undefined : new Response(text);
    },
    keys: async () => [...speicher.keys()],
    has: async (name) => speicher.has(name),
    delete: async (name) => speicher.delete(name),
  };
  const umgebung = () => ({
    caches,
    Response,
    Date: { now: () => ++welt.zeit },
    setTimeout: () => {}, // die Geduld läuft hier nie ab
    fetch: async (ziel) => {
      if (welt.offline) throw new Error('kein Netz');
      const pfad = (ziel.url ?? ziel).replace(BEREICH, '') || 'index.html';
      return new Response(pfad === 'sw.js' ? welt.sw : `${welt.version} ${pfad}`);
    },
    self: {
      registration: { scope: BEREICH, update: async () => { welt.updates++; } },
      addEventListener: (art, f) => { hoerer[art] = f; },
      skipWaiting: () => {},
    },
  });

  const warten = [];
  const waitUntil = (p) => warten.push(p);
  // startet den sw.js, den der Server gerade hat, wie der Browser nach einem Update
  welt.installiere = async () => {
    hoerer = {};
    runInNewContext(welt.sw, umgebung());
    hoerer.install({ waitUntil });
    await Promise.all(warten);
  };
  await welt.installiere();

  async function hole(pfad, mode) {
    let antwort;
    const request = { method: 'GET', mode, url: BEREICH + pfad };
    hoerer.fetch({ request, waitUntil, respondWith: (p) => { antwort = p; } });
    return (await antwort).text();
  }
  // Ein Start: erst die Seite, dann ein Modul. Gibt die Versionen beider zurück.
  welt.start = async () => {
    const seite = await hole('', 'navigate');
    const modul = await hole('js/app.js', 'cors');
    await Promise.all(warten);
    return [seite, modul].map((text) => Number(text.split(' ')[0]));
  };
  welt.anzahl = () => speicher.size;
  welt.lege = (name) => caches.open(name);
  welt.hat = (name) => speicher.has(name);
  return welt;
}

test('bei vollem Speicher kommen Seite und Dateien aus demselben alten Stand', async () => {
  const welt = await baueWelt();
  await welt.start();
  welt.version = 2;
  welt.voll = true;
  for (let i = 0; i < 3; i++) assert.deepEqual(await welt.start(), [1, 1]);
  assert.equal(welt.anzahl(), 2); // ein Stand und die Zeiger, keine halben Reste
  welt.voll = false;
  assert.deepEqual(await welt.start(), [2, 2]);
});

test('eine andere oder veraltete sw.js lässt die App nicht stehenbleiben', async () => {
  const welt = await baueWelt();
  welt.version = 2;
  welt.sw = SW.replace(`'${DATEIEN.at(-1)}',`, '');
  assert.deepEqual(await welt.start(), [1, 1]);
  assert.equal(welt.updates, 1); // der neue sw.js wird angefordert
  welt.sw = `${SW}// anderer Text, gleiche Liste\n`;
  assert.deepEqual(await welt.start(), [2, 2]);
});

test('nach dem Zurückstellen einer vorgehenden Uhr kommt Neues weiter an', async () => {
  const jetzt = 1e12;
  const welt = await baueWelt(jetzt + 30 * TAG);
  await welt.start();
  welt.zeit = jetzt;
  welt.version = 2;
  assert.deepEqual(await welt.start(), [2, 2]);

  welt.version = 3;
  welt.sw = SW.replace(`'${DATEIEN.at(-1)}',`, ''); // geänderte Liste
  await welt.start();
  await welt.installiere();
  assert.deepEqual(await welt.start(), [3, 3]);
  await welt.start();
  assert.ok(welt.anzahl() <= 3); // Zeiger, neuester Stand, höchstens der davor

  // Rest aus der Zukunft, während nichts Neues gespeichert werden kann
  const rest = `kleiderschrank-${jetzt + 60 * TAG}`;
  await welt.lege(rest);
  welt.voll = true;
  await welt.start();
  assert.equal(welt.hat(rest), false);
});

test('verschwindet ein Stand beim Schreiben, bleibt der bisherige gültig', async () => {
  const welt = await baueWelt();
  await welt.start();
  welt.version = 2;
  welt.standVerschwindet = true;
  await welt.start();
  welt.offline = true;
  assert.deepEqual(await welt.start(), [1, 1]);
});
