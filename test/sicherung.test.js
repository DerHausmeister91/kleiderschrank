import test from 'node:test';
import assert from 'node:assert/strict';
import { erstelleSicherung, pruefeSicherung, mitFotos } from '../js/sicherung.js';

const gut = () => ({
  format: 'kleiderschrank', version: 1, erstellt: 1,
  teile: [
    { id: 'o', art: 'Oberteil', farbe: 'Rot', foto: 'data:image/png;base64,AAAA' },
    { id: 'u', art: 'Unterteil', farbe: 'Blau', foto: 'data:image/png;base64,AAAA' },
  ],
  outfits: [{ id: '1', teile: ['o', 'u'], anlaesse: ['Alltag'], name: '', erstellt: 1 }],
});
const pruefe = (aendere) => { const s = gut(); aendere(s); return pruefeSicherung(JSON.stringify(s)); };

test('gültige Sicherung', () => {
  const { teile, outfits } = pruefe(() => {});
  assert.equal(teile.length, 2);
  assert.equal(outfits.length, 1);
});
const kaputt = {
  'falsches Format': (s) => { s.format = 'x'; },
  'fremde Version': (s) => { s.version = 2; },
  'unbekannte Art': (s) => { s.teile[0].art = 'Hut'; },
  'unbekannte Farbe': (s) => { s.teile[0].farbe = 'Neon'; },
  'Foto ist kein Bild': (s) => { s.teile[0].foto = 'https://example.com/a.png'; },
  'Foto ist leer': (s) => { s.teile[0].foto = 'data:image/png;base64,'; },
  'doppelte id': (s) => { s.teile[1].id = 'o'; },
  'leere id': (s) => { s.teile[0].id = ''; },
  'Teil ist null': (s) => { s.teile[0] = null; },
  'Outfit mit fehlendem Teil': (s) => { s.outfits[0].teile = ['o', 'weg']; },
  'Outfit mit __proto__ als Teil': (s) => { s.outfits[0].teile = ['o', '__proto__']; },
  'ungültiges Outfit': (s) => { s.outfits[0].teile = ['o']; },
  'Outfit ohne Anlass': (s) => { s.outfits[0].anlaesse = []; },
  'unbekannter Anlass': (s) => { s.outfits[0].anlaesse = ['Gala']; },
  'doppelter Anlass': (s) => { s.outfits[0].anlaesse = ['Sport', 'Sport']; },
  'doppelte Outfit-id': (s) => { s.outfits.push(s.outfits[0]); },
  'Name zu lang': (s) => { s.outfits[0].name = 'x'.repeat(41); },
  'Zeit ist kein Zahlenwert': (s) => { s.outfits[0].erstellt = '1'; },
  'Teile fehlen': (s) => { delete s.teile; },
};
for (const [name, aendere] of Object.entries(kaputt)) {
  test(name, () => assert.throws(() => pruefe(aendere), /keine gültige Sicherung/));
}
test('abgeschnittene Datei', () => {
  assert.throws(() => pruefeSicherung('{"format":"kleider'), /keine gültige Sicherung/);
});
test('kein Objekt', () => {
  for (const text of ['null', '[]', '5', '"a"', '<!doctype html>', '']) {
    assert.throws(() => pruefeSicherung(text), /keine gültige Sicherung/);
  }
});
test('unbekannte Felder werden nicht übernommen', () => {
  const { teile, outfits } = pruefe((s) => { s.teile[0].extra = 1; s.outfits[0].extra = 1; });
  assert.ok(!('extra' in teile[0]) && !('extra' in outfits[0]));
});

test('erstellen und wieder einlesen, ungültige Outfits bleiben weg', async () => {
  const bytes = Uint8Array.from({ length: 100000 }, (_, i) => i % 256);
  const foto = new Blob([bytes], { type: 'image/png' });
  const teile = [{ id: '__proto__', art: 'Kleid', farbe: 'Rot', foto }];
  const outfit = { id: 'a', teile: ['__proto__'], anlaesse: ['Sport'], name: 'Lauf', erstellt: 5 };
  const datei = await erstelleSicherung(teile, [outfit, { ...outfit, id: 'b', teile: ['weg'] }]);
  assert.match(datei.name, /^kleiderschrank-sicherung-\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(datei.type, 'application/json');

  const inhalt = pruefeSicherung(await datei.text());
  assert.deepEqual(inhalt.outfits, [outfit]);
  globalThis.createImageBitmap = async () => ({ close() {} });
  const [teil] = await mitFotos(inhalt.teile);
  assert.deepEqual(new Uint8Array(await teil.foto.arrayBuffer()), bytes);
  globalThis.createImageBitmap = async () => { throw new Error(); };
  await assert.rejects(mitFotos(inhalt.teile), /keine gültige Sicherung/);
});
