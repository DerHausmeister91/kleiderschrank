import test from 'node:test';
import assert from 'node:assert/strict';
import { FARBEN, filtereTeile, outfitsMitTeil, istGueltigesOutfit, passendeGroesse } from '../js/logik.js';

const teile = [
  { id: 'a', art: 'Oberteil', farbe: 'Rot' },
  { id: 'b', art: 'Unterteil', farbe: 'Blau' },
  { id: 'c', art: 'Oberteil', farbe: 'Blau' },
];
const ids = (liste) => liste.map((x) => x.id);

test('Teile filtern', () => {
  assert.deepEqual(ids(filtereTeile(teile, null, null)), ['a', 'b', 'c']);
  assert.deepEqual(ids(filtereTeile(teile, 'Oberteil', null)), ['a', 'c']);
  assert.deepEqual(ids(filtereTeile(teile, 'Oberteil', 'Blau')), ['c']);
});
test('Outfits mit Teil finden', () => {
  const outfits = [{ id: '1', teile: ['a', 'b'] }, { id: '2', teile: ['c', 'b'] }];
  assert.deepEqual(ids(outfitsMitTeil(outfits, 'a')), ['1']);
});
test('gültige Outfits', () => {
  assert.ok(istGueltigesOutfit(['Oberteil', 'Unterteil']));
  assert.ok(istGueltigesOutfit(['Kleid', 'Schuhe', 'Jacke']));
  assert.ok(!istGueltigesOutfit(['Oberteil', 'Schuhe']));
  assert.ok(!istGueltigesOutfit(['Kleid', 'Oberteil', 'Unterteil']));
  assert.ok(!istGueltigesOutfit(['Oberteil', 'Unterteil', 'Schuhe', 'Schuhe']));
});
test('Fotogröße', () => {
  assert.deepEqual(passendeGroesse(4000, 3000), { breite: 800, hoehe: 600 });
  assert.deepEqual(passendeGroesse(500, 300), { breite: 500, hoehe: 300 });
});
test('alle 13 Farben', () => {
  assert.deepEqual(FARBEN.map((f) => f.name), ['Schwarz', 'Weiß', 'Grau', 'Beige', 'Braun',
    'Blau', 'Grün', 'Gelb', 'Orange', 'Rot', 'Rosa', 'Lila', 'Bunt']);
});
