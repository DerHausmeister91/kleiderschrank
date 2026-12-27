import test from 'node:test';
import assert from 'node:assert/strict';
import { FARBEN, filtereTeile, outfitsMitTeil, istGueltigesOutfit, passendeGroesse,
  wuerfle, kannSpeichern, zufaelligesTeil, filtereOutfits, LEERE_KOMBI, kuerzeName } from '../js/logik.js';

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
  assert.deepEqual(ids(filtereTeile(teile, null, 'Blau')), ['b', 'c']);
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
  assert.ok(!istGueltigesOutfit(['Oberteil', 'Unterteil', 'Hut']));
});
test('Fotogröße', () => {
  assert.deepEqual(passendeGroesse(4000, 3000), { breite: 800, hoehe: 600 });
  assert.deepEqual(passendeGroesse(500, 300), { breite: 500, hoehe: 300 });
  assert.deepEqual(passendeGroesse(3000, 4000), { breite: 600, hoehe: 800 });
  assert.deepEqual(passendeGroesse(10000, 1), { breite: 800, hoehe: 1 });
});
test('alle 13 Farben', () => {
  assert.deepEqual(FARBEN.map((f) => f.name), ['Schwarz', 'Weiß', 'Grau', 'Beige', 'Braun',
    'Blau', 'Grün', 'Gelb', 'Orange', 'Rot', 'Rosa', 'Lila', 'Bunt']);
});

const o1 = { id: 'o1', art: 'Oberteil' }, o2 = { id: 'o2', art: 'Oberteil' };
const u1 = { id: 'u1', art: 'Unterteil' }, k1 = { id: 'k1', art: 'Kleid' };
const s1 = { id: 's1', art: 'Schuhe' }, j1 = { id: 'j1', art: 'Jacke' };
const nichts = new Set();
const oft = (fn) => Array.from({ length: 200 }, fn);

test('leerer Schrank stürzt nicht ab', () => {
  assert.deepEqual(wuerfle([], LEERE_KOMBI, nichts, true), LEERE_KOMBI);
});
test('Kleid ersetzt Ober- und Unterteil, beides kommt vor', () => {
  const k = oft(() => wuerfle([o1, u1, k1, s1], LEERE_KOMBI, nichts, false));
  assert.ok(k.every((x) => (x.Kleid ? !x.Oberteil && !x.Unterteil : x.Oberteil && x.Unterteil)));
  assert.ok(k.some((x) => x.Kleid) && k.some((x) => x.Oberteil));
});
test('ohne Unterteile nur Kleider', () => {
  assert.ok(oft(() => wuerfle([o1, k1], LEERE_KOMBI, nichts, false)).every((x) => x.Kleid === 'k1'));
});
test('ohne Unterteile und Kleider bleibt das Oberteil allein', () => {
  assert.deepEqual(wuerfle([o1], LEERE_KOMBI, nichts, false), { ...LEERE_KOMBI, Oberteil: 'o1' });
});
test('Festgehaltenes bleibt', () => {
  const mitHose = { ...LEERE_KOMBI, Unterteil: 'u1' };
  assert.ok(oft(() => wuerfle([o1, o2, u1, k1], mitHose, new Set(['Unterteil']), false))
    .every((x) => x.Unterteil === 'u1' && x.Oberteil && !x.Kleid));
  const mitKleid = { ...LEERE_KOMBI, Kleid: 'k1' };
  assert.ok(oft(() => wuerfle([o1, u1, k1, s1], mitKleid, new Set(['Kleid']), false))
    .every((x) => x.Kleid === 'k1' && !x.Oberteil && x.Schuhe === 's1'));
});
test('Jacke nur auf Wunsch', () => {
  assert.equal(wuerfle([o1, u1, j1], LEERE_KOMBI, nichts, false).Jacke, null);
  assert.equal(wuerfle([o1, u1, j1], LEERE_KOMBI, nichts, true).Jacke, 'j1');
});
test('nicht zweimal dieselbe Kombination', () => {
  let k = wuerfle([o1, o2, u1], LEERE_KOMBI, nichts, false);
  for (let i = 0; i < 200; i++) {
    const neu = wuerfle([o1, o2, u1], k, nichts, false);
    assert.notDeepEqual(neu, k);
    k = neu;
  }
});
test('wann ein Outfit speicherbar ist', () => {
  const beides = { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1' };
  assert.ok(kannSpeichern(beides, [o1, u1]));
  assert.ok(!kannSpeichern(beides, [o1, u1, s1]));
  assert.ok(kannSpeichern({ ...beides, Schuhe: 's1' }, [o1, u1, s1]));
  assert.ok(!kannSpeichern({ ...LEERE_KOMBI, Oberteil: 'o1' }, [o1]));
});
test('Kleid ist auch ohne Jacke speicherbar', () => {
  assert.ok(kannSpeichern({ ...LEERE_KOMBI, Kleid: 'k1' }, [k1, j1]));
});
test('festgehaltenes Oberteil bekommt ein Unterteil', () => {
  const bisher = { ...LEERE_KOMBI, Oberteil: 'o1' };
  assert.deepEqual(wuerfle([o1, u1, k1], bisher, new Set(['Oberteil']), false),
    { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1' });
});
test('gelöschtes oder leeres Festgehaltenes zählt nicht', () => {
  const bisher = { ...LEERE_KOMBI, Kleid: 'weg' };
  assert.deepEqual(wuerfle([o1, u1], bisher, new Set(['Kleid', 'Schuhe']), false),
    { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1' });
});
test('festgehaltene Jacke bleibt, aber nur wenn eingeblendet', () => {
  const teileMitJacken = [o1, u1, j1, { id: 'j2', art: 'Jacke' }];
  const bisher = { ...LEERE_KOMBI, Jacke: 'j1' };
  const fest = new Set(['Jacke']);
  assert.ok(oft(() => wuerfle(teileMitJacken, bisher, fest, true)).every((x) => x.Jacke === 'j1'));
  assert.equal(wuerfle(teileMitJacken, bisher, fest, false).Jacke, null);
});
test('gezogen wird mit dem übergebenen Zufall', () => {
  assert.equal(wuerfle([o1, o2, u1], LEERE_KOMBI, nichts, false, () => 0.99).Oberteil, 'o2');
});
test('gibt es nur eine Kombination, kommt sie wieder', () => {
  const bisher = { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1' };
  const neu = wuerfle([o1, u1], bisher, nichts, false);
  assert.deepEqual(neu, bisher);
  assert.notEqual(neu, bisher);
});
test('LEERE_KOMBI bleibt unverändert', () => {
  assert.ok(Object.isFrozen(LEERE_KOMBI));
  assert.notEqual(wuerfle([], LEERE_KOMBI, nichts, false), LEERE_KOMBI);
});
test('zufälliges Teil: jede Stelle der Liste kann drankommen', () => {
  const liste = ['a', 'b', 'c'];
  assert.equal(zufaelligesTeil(liste, () => 0), 'a');
  assert.equal(zufaelligesTeil(liste, () => 0.5), 'b');
  assert.equal(zufaelligesTeil(liste, () => 0.99), 'c');
});
test('ohne Oberteile und Kleider kommt trotzdem ein Unterteil', () => {
  assert.deepEqual(wuerfle([u1], LEERE_KOMBI, nichts, false), { ...LEERE_KOMBI, Unterteil: 'u1' });
  assert.deepEqual(wuerfle([u1, s1], LEERE_KOMBI, nichts, false),
    { ...LEERE_KOMBI, Unterteil: 'u1', Schuhe: 's1' });
});
test('Festgehaltenes zählt nur, wenn das Teil noch diese Art hat', () => {
  // o1 wurde nachträglich geändert und ist kein Unterteil
  const bisher = { ...LEERE_KOMBI, Unterteil: 'o1' };
  const neu = wuerfle([o1, u1], bisher, new Set(['Unterteil']), false);
  assert.equal(neu.Unterteil, 'u1');
});
test('festgehaltene Schuhe bleiben auch bei mehreren Paaren', () => {
  const paare = [o1, u1, s1, { id: 's2', art: 'Schuhe' }, { id: 's3', art: 'Schuhe' }];
  const bisher = { ...LEERE_KOMBI, Schuhe: 's2' };
  assert.ok(oft(() => wuerfle(paare, bisher, new Set(['Schuhe']), false))
    .every((x) => x.Schuhe === 's2'));
});
test('Outfits nach Anlass: neueste zuerst, die Liste bleibt unverändert', () => {
  const liste = [
    { id: 'alt', anlaesse: ['Alltag', 'Ausgehen'], erstellt: 1 },
    { id: 'neu', anlaesse: ['Alltag'], erstellt: 2 },
  ];
  assert.deepEqual(ids(filtereOutfits(liste, null)), ['neu', 'alt']);
  assert.deepEqual(ids(filtereOutfits(liste, 'Ausgehen')), ['alt']);
  assert.deepEqual(ids(liste), ['alt', 'neu']);
});

test('Name kürzen: höchstens 40 Zeichen, kein halbes Emoji', () => {
  assert.equal(kuerzeName('Büro'), 'Büro');
  assert.equal(kuerzeName('x'.repeat(50)), 'x'.repeat(40));
  assert.equal(kuerzeName('x'.repeat(38) + '👍'), 'x'.repeat(38) + '👍');
  assert.equal(kuerzeName('x'.repeat(39) + '👍'), 'x'.repeat(39));
  // Familie aus mehreren Zeichen bleibt ganz oder gar nicht
  assert.equal(kuerzeName('x'.repeat(35) + '👨‍👩‍👧'), 'x'.repeat(35));
});
