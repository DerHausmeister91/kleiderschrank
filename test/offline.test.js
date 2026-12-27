import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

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
