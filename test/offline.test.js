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

async function baueWelt() {
  const speicher = new Map(); // Name → Map(Pfad → Text)
  const welt = { version: 1, sw: SW, voll: false, updates: 0 };
  const hoerer = {};
  let uhr = 1e12;

  const caches = {
    async open(name) {
      if (!speicher.has(name)) speicher.set(name, new Map());
      return {
        async put(pfad, antwort) {
          if (welt.voll) throw new Error('Speicher voll');
          speicher.get(name).set(pfad, await antwort.text());
        },
      };
    },
    async match(adresse, { cacheName }) {
      const text = speicher.get(cacheName)?.get(adresse.replace(BEREICH, ''));
      return text === undefined ? undefined : new Response(text);
    },
    keys: async () => [...speicher.keys()],
    delete: async (name) => speicher.delete(name),
  };
  runInNewContext(SW, {
    caches,
    Response,
    Date: { now: () => ++uhr },
    setTimeout: () => {}, // die Geduld läuft hier nie ab
    fetch: async (ziel) => {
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
  hoerer.install({ waitUntil });
  await Promise.all(warten);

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
