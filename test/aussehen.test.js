// Prüft die Farben in style.css: gut lesbar, hell und dunkel, und überall dieselben
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lies = (datei) => readFileSync(new URL(`../${datei}`, import.meta.url), 'utf8');
const css = lies('style.css').replace(/\/\*[\s\S]*?\*\//g, '');

const BLOCK = /:root\s*\{([^}]*)\}/g;
const bloecke = [...css.matchAll(BLOCK)].map(([, inhalt]) =>
  Object.fromEntries([...inhalt.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, wert]) => [name, wert])));
const hell = bloecke[0];
const dunkel = { ...hell, ...bloecke[1] }; // überschreibt nur, was sich ändert

// Helligkeit und Kontrast nach der Formel der Web-Richtlinien (WCAG)
function helligkeit(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function kontrast(a, b) {
  const [dunkler, heller] = [helligkeit(a), helligkeit(b)].sort((x, y) => x - y);
  return (heller + 0.05) / (dunkler + 0.05);
}

// Schrift, Untergrund
const PAARE = [
  ['text', 'hintergrund'], ['text', 'flaeche'], ['text', 'blatt'], ['text', 'mulde'], ['text', 'umschalter-an'],
  ['text-leise', 'hintergrund'], ['text-leise', 'blatt'], ['text-leise', 'leiste'],
  ['akzent', 'hintergrund'], ['akzent', 'blatt'], ['akzent', 'leiste'], ['akzent', 'akzent-zart'],
  ['auf-akzent', 'akzent'],
  ['auf-kachel', 'kachel'], ['auf-kachel-leise', 'kachel'],
  ['kachel-akzent', 'kachel'], ['kachel-akzent', 'kachel-zart'], ['auf-kachel-akzent', 'kachel-akzent'],
  ['fehler', 'hintergrund'], ['fehler', 'blatt'], ['fehler', 'flaeche'],
  ['hintergrund', 'text'], // Meldung unten
];

for (const [modus, farben] of [['hell', hell], ['dunkel', dunkel]]) {
  test(`Schrift ist lesbar: ${modus}`, () => {
    for (const [schrift, grund] of PAARE) {
      assert.ok(farben[schrift] && farben[grund], `--${schrift} oder --${grund} fehlt`);
      const wert = kontrast(farben[schrift], farben[grund]);
      assert.ok(wert >= 4.5, `--${schrift} auf --${grund}: ${wert.toFixed(1)} zu 1, nötig sind 4,5 zu 1`);
    }
  });
}

test('Schwarze Kleidung ist auch im Dunkelmodus zu sehen', () => {
  assert.ok(kontrast('#000000', dunkel.kachel) >= 4.5);
});

test('Farben stehen nur in den Variablen', () => {
  assert.equal(bloecke.length, 2);
  assert.deepEqual(css.replace(BLOCK, '').match(/#[0-9a-f]{3,8}\b(?=\s*[;,)])/gi), null);
});

test('Browserrahmen und Startbild haben die Hintergrundfarbe', () => {
  const rahmen = [...lies('index.html').matchAll(/name="theme-color" content="([^"]+)"/g)].map(([, wert]) => wert);
  assert.deepEqual(rahmen, [hell.hintergrund, dunkel.hintergrund]);
  const manifest = JSON.parse(lies('manifest.webmanifest'));
  assert.equal(manifest.background_color, hell.hintergrund);
  assert.equal(manifest.theme_color, hell.hintergrund);
});
