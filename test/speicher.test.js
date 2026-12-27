// Die Datenbank, nachgebaut von fake-indexeddb: was gespeichert, gelöscht und bei Fehlern behalten wird
import 'fake-indexeddb/auto';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ladeAlles, speichereTeil, speichereOutfit, loescheTeil, loescheOutfit, ersetzeAlles } from '../js/speicher.js';

const teil = (id) => ({ id, art: 'Kleid', farbe: 'Rot', jahreszeit: 'Sommer', foto: new Blob([`Foto ${id}`]) });
const outfit = (id, ...teile) => ({ id, teile, anlaesse: ['Sport'], name: '', erstellt: 1 });
const ids = (liste) => liste.map((eintrag) => eintrag.id);
const stand = async () => { const { teile, outfits } = await ladeAlles(); return [ids(teile), ids(outfits)]; };

beforeEach(() => ersetzeAlles([teil('a'), teil('b')], [outfit('1', 'a'), outfit('2', 'b')]));

test('speichern und laden, das Foto bleibt gleich', async () => {
  const neu = await speichereTeil({ ...teil('c'), farbe: 'Blau' });
  assert.equal(await neu.foto.text(), 'Foto c');
  const geladen = (await ladeAlles()).teile.find((t) => t.id === 'c');
  assert.equal(await geladen.foto.text(), 'Foto c');
  assert.deepEqual([geladen.art, geladen.farbe, geladen.jahreszeit], ['Kleid', 'Blau', 'Sommer']);
});

test('in der Datenbank liegen Bytes, kein Bild', async () => {
  const db = await new Promise((fertig) => {
    const anfrage = indexedDB.open('kleiderschrank');
    anfrage.onsuccess = () => fertig(anfrage.result);
  });
  const eintrag = await new Promise((fertig) => {
    const anfrage = db.transaction('teile').objectStore('teile').get('a');
    anfrage.onsuccess = () => fertig(anfrage.result);
  });
  db.close();
  assert.ok(eintrag.foto instanceof ArrayBuffer);
});

test('ändern ersetzt, statt doppelt anzulegen', async () => {
  await speichereOutfit({ ...outfit('1', 'a'), name: 'Neu' });
  const { outfits } = await ladeAlles();
  assert.deepEqual(outfits.map(({ id, name }) => [id, name]), [['1', 'Neu'], ['2', '']]);
});

test('löschen trifft nur das Teil und seine Outfits', async () => {
  await loescheTeil('a', ['1']);
  assert.deepEqual(await stand(), [['b'], ['2']]);
  await loescheOutfit('2');
  assert.deepEqual(await stand(), [['b'], []]);
});

test('scheitert das Einlesen mittendrin, ist noch alles da', async () => {
  // ohne id nimmt die Datenbank ein Outfit nicht an; da ist der Schrank schon geleert
  await assert.rejects(ersetzeAlles([teil('c')], [outfit('3', 'c'), { name: 'ohne id' }]));
  assert.deepEqual(await stand(), [['a', 'b'], ['1', '2']]);
});
