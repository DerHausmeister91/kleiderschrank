import test from 'node:test';
import assert from 'node:assert/strict';
import { erstelleSicherung, pruefeSicherung, mitFotos } from '../js/sicherung.js';

// Node kann keine Bilder öffnen: hier gilt alles als lesbar, was nicht „kaputt“ ist
const lesbar = async (blob) => {
  if (await blob.text() === 'kaputt') throw new Error();
  return { close() {} };
};
globalThis.createImageBitmap = lesbar;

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
  'unbekannte Jahreszeit': (s) => { s.teile[0].jahreszeit = 'Regenzeit'; },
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
test('Sicherung von früher ohne Jahreszeit: gilt als ganzjährig', () => {
  const { teile } = pruefe((s) => { s.teile[0].jahreszeit = 'Winter'; });
  assert.deepEqual(teile.map((teil) => teil.jahreszeit), ['Winter', 'Ganzjährig']);
});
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
  const teile = [{ id: '__proto__', art: 'Kleid', farbe: 'Rot', jahreszeit: 'Sommer', foto }];
  const outfit = { id: 'a', teile: ['__proto__'], anlaesse: ['Sport'], name: 'Lauf', erstellt: 5 };
  const { datei } = await erstelleSicherung(teile, [outfit, { ...outfit, id: 'b', teile: ['weg'] }]);
  assert.match(datei.name, /^kleiderschrank-sicherung-\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(datei.type, 'application/json');

  const inhalt = pruefeSicherung(await datei.text());
  assert.deepEqual(inhalt.outfits, [outfit]);
  const [teil] = await mitFotos(inhalt.teile);
  assert.equal(teil.jahreszeit, 'Sommer');
  assert.deepEqual(new Uint8Array(await teil.foto.arrayBuffer()), bytes);
  globalThis.createImageBitmap = async () => { throw new Error(); };
  await assert.rejects(mitFotos(inhalt.teile), /keine gültige Sicherung/);
});

const bild = (text) => new Blob([text], { type: 'image/png' });
const teilVon = (id, art, foto = bild(id)) => ({ id, art, farbe: 'Rot', foto });
const outfitVon = (id, teile, name = '') => ({ id, teile, anlaesse: ['Sport'], name, erstellt: 1 });
const ids = (liste) => liste.map((eintrag) => eintrag.id);

test('Outfit mit drei Accessoires und zwei Anlässen übersteht die Sicherung, dasselbe Teil zweimal nicht', async () => {
  globalThis.createImageBitmap = lesbar;
  const teile = [teilVon('k', 'Kleid'), ...['x', 'y', 'z'].map((id) => teilVon(id, 'Accessoire'))];
  const gut = { ...outfitVon('a', ['k', 'x', 'y', 'z']), anlaesse: ['Alltag', 'Arbeit'] };
  const { datei } = await erstelleSicherung(teile, [gut, outfitVon('b', ['k', 'x', 'x'])]);
  assert.deepEqual(pruefeSicherung(await datei.text()).outfits, [gut]);
});

test('Teile mit unlesbarem Foto bleiben weg, samt ihren Outfits', async () => {
  globalThis.createImageBitmap = lesbar;
  const nichtZuLesen = { arrayBuffer: () => Promise.reject(new Error()) };
  const teile = [
    teilVon('o', 'Oberteil'), teilVon('u', 'Unterteil'),
    teilVon('k1', 'Kleid', nichtZuLesen), teilVon('k2', 'Kleid', bild('kaputt')),
  ];
  const { datei } = await erstelleSicherung(teile,
    [outfitVon('gut', ['o', 'u']), outfitVon('a', ['k1']), outfitVon('b', ['k2'])]);
  const inhalt = pruefeSicherung(await datei.text());
  assert.deepEqual(ids(inhalt.teile), ['o', 'u']);
  assert.deepEqual(ids(inhalt.outfits), ['gut']);
});

test('ist kein Foto lesbar, bleibt kein Teil übrig', async () => {
  const { datei } = await erstelleSicherung([teilVon('k', 'Kleid', bild('kaputt'))], [outfitVon('a', ['k'])]);
  const { teile, outfits } = pruefeSicherung(await datei.text());
  assert.equal(teile.length + outfits.length, 0);
});

test('ein zu langer Name wird gekürzt statt das Outfit zu verlieren', async () => {
  const { datei } = await erstelleSicherung([teilVon('k', 'Kleid')], [outfitVon('a', ['k'], 'x'.repeat(39) + '👍')]);
  assert.equal(pruefeSicherung(await datei.text()).outfits[0].name, 'x'.repeat(39));
});

test('reicht der Speicher für ein Teil nicht, gilt es als fehlend und die Datei bleibt lesbar', async (t) => {
  const teile = [teilVon('k', 'Kleid'), teilVon('voll', 'Kleid')];
  const EchterBlob = Blob;
  t.after(() => { globalThis.Blob = EchterBlob; });
  globalThis.Blob = class extends EchterBlob {
    constructor(stuecke, art) {
      if (String(stuecke[0]).includes('"id":"voll"')) throw new Error('Out of memory');
      super(stuecke, art);
    }
  };
  const ergebnis = await erstelleSicherung(teile, [outfitVon('a', ['k']), outfitVon('b', ['voll'])]);
  const inhalt = pruefeSicherung(await ergebnis.datei.text());
  assert.deepEqual([ids(inhalt.teile), ids(inhalt.outfits)], [['k'], ['a']]);
  assert.deepEqual([[...ergebnis.teilIds], ergebnis.outfitAnzahl], [['k'], 1]);
});

test('ein Outfit mit schon benutzter id macht die Datei nicht unlesbar', async () => {
  const { datei, outfitAnzahl } = await erstelleSicherung([teilVon('k', 'Kleid')], [outfitVon('a', ['k']), outfitVon('a', ['k'])]);
  assert.equal(pruefeSicherung(await datei.text()).outfits.length, 1);
  assert.equal(outfitAnzahl, 1);
});

test('ein Teil mit unbekannter Farbe oder Art fehlt, der Rest wird gesichert', async () => {
  const teile = [teilVon('x', 'Hut'), { ...teilVon('y', 'Kleid'), farbe: 'Türkis' }, teilVon('k', 'Kleid')];
  const ergebnis = await erstelleSicherung(teile, [outfitVon('a', ['k']), outfitVon('b', ['y'])]);
  const inhalt = pruefeSicherung(await ergebnis.datei.text());
  assert.deepEqual(ids(inhalt.teile), ['k']);
  assert.deepEqual(ids(inhalt.outfits), ['a']);
  assert.deepEqual([...ergebnis.teilIds], ['k']);
  assert.equal(ergebnis.outfitAnzahl, 1);
});
