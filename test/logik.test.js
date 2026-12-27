import test from 'node:test';
import assert from 'node:assert/strict';
import { FARBEN, filtereTeile, outfitsMitTeil, istGueltigesOutfit, passendeGroesse,
  wuerfle, kannSpeichern, zufaelligesTeil, filtereOutfits, LEERE_KOMBI, kuerzeName,
  jetzigeJahreszeit, nachJahreszeit, mitJahreszeit, gleicheKombi, freieTeile, naechsterPlatz } from '../js/logik.js';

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
  assert.deepEqual(wuerfle([], LEERE_KOMBI, nichts, ['Jacke']), LEERE_KOMBI);
});
test('Kleid ersetzt Ober- und Unterteil, beides kommt vor', () => {
  const k = oft(() => wuerfle([o1, u1, k1, s1], LEERE_KOMBI, nichts, []));
  assert.ok(k.every((x) => (x.Kleid ? !x.Oberteil && !x.Unterteil : x.Oberteil && x.Unterteil)));
  assert.ok(k.some((x) => x.Kleid) && k.some((x) => x.Oberteil));
});
test('ohne Unterteile nur Kleider', () => {
  assert.ok(oft(() => wuerfle([o1, k1], LEERE_KOMBI, nichts, [])).every((x) => x.Kleid === 'k1'));
});
test('ohne Unterteile und Kleider bleibt das Oberteil allein', () => {
  assert.deepEqual(wuerfle([o1], LEERE_KOMBI, nichts, []), { ...LEERE_KOMBI, Oberteil: 'o1' });
});
test('Festgehaltenes bleibt', () => {
  const mitHose = { ...LEERE_KOMBI, Unterteil: 'u1' };
  assert.ok(oft(() => wuerfle([o1, o2, u1, k1], mitHose, new Set(['Unterteil']), []))
    .every((x) => x.Unterteil === 'u1' && x.Oberteil && !x.Kleid));
  const mitKleid = { ...LEERE_KOMBI, Kleid: 'k1' };
  assert.ok(oft(() => wuerfle([o1, u1, k1, s1], mitKleid, new Set(['Kleid']), []))
    .every((x) => x.Kleid === 'k1' && !x.Oberteil && x.Schuhe === 's1'));
});
test('Jacke nur auf Wunsch', () => {
  assert.equal(wuerfle([o1, u1, j1], LEERE_KOMBI, nichts, []).Jacke, null);
  assert.equal(wuerfle([o1, u1, j1], LEERE_KOMBI, nichts, ['Jacke']).Jacke, 'j1');
});
test('nicht zweimal dieselbe Kombination', () => {
  let k = wuerfle([o1, o2, u1], LEERE_KOMBI, nichts, []);
  for (let i = 0; i < 200; i++) {
    const neu = wuerfle([o1, o2, u1], k, nichts, []);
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
  assert.deepEqual(wuerfle([o1, u1, k1], bisher, new Set(['Oberteil']), []),
    { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1' });
});
test('gelöschtes oder leeres Festgehaltenes zählt nicht', () => {
  const bisher = { ...LEERE_KOMBI, Kleid: 'weg' };
  assert.deepEqual(wuerfle([o1, u1], bisher, new Set(['Kleid', 'Schuhe']), []),
    { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1' });
});
test('festgehaltene Jacke bleibt, aber nur wenn eingeblendet', () => {
  const teileMitJacken = [o1, u1, j1, { id: 'j2', art: 'Jacke' }];
  const bisher = { ...LEERE_KOMBI, Jacke: 'j1' };
  const fest = new Set(['Jacke']);
  assert.ok(oft(() => wuerfle(teileMitJacken, bisher, fest, ['Jacke'])).every((x) => x.Jacke === 'j1'));
  assert.equal(wuerfle(teileMitJacken, bisher, fest, []).Jacke, null);
});
test('Accessoire nur auf Wunsch, auch zusammen mit einer Jacke', () => {
  const schrank = [o1, u1, j1, { id: 'a1', art: 'Accessoire' }];
  const mit = (dazu) => wuerfle(schrank, LEERE_KOMBI, nichts, dazu);
  assert.equal(mit([]).Accessoire, null);
  assert.deepEqual(mit(new Set(['Jacke', 'Accessoire'])),
    { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1', Jacke: 'j1', Accessoire: 'a1' });
  assert.ok(istGueltigesOutfit(['Oberteil', 'Unterteil', 'Accessoire']));
  assert.ok(!istGueltigesOutfit(['Accessoire']));
});
const a1 = { id: 'a1', art: 'Accessoire' }, a2 = { id: 'a2', art: 'Accessoire' }, a3 = { id: 'a3', art: 'Accessoire' };
const accessoires = (x) => [x.Accessoire, x['Accessoire 2'], x['Accessoire 3']];
test('bis zu drei Accessoires je Outfit, von allem anderen eines', () => {
  const mit = (n) => istGueltigesOutfit(['Kleid', ...Array(n).fill('Accessoire')]);
  assert.deepEqual([0, 1, 3, 4].map(mit), [true, true, true, false]);
  assert.ok(!istGueltigesOutfit(['Kleid', 'Jacke', 'Jacke']));
  assert.ok(!istGueltigesOutfit(['Kleid', 'Accessoire 2'])); // ein Platz ist keine Art
});
test('kein Accessoire kommt zweimal ins Outfit, Festgehaltenes bleibt auf seinem Platz', () => {
  const dazu = ['Accessoire', 'Accessoire 2', 'Accessoire 3'];
  for (const x of oft(() => wuerfle([k1, a1, a2, a3], LEERE_KOMBI, nichts, dazu))) {
    assert.deepEqual(accessoires(x).sort(), ['a1', 'a2', 'a3']);
  }
  const bisher = { ...LEERE_KOMBI, 'Accessoire 2': 'a1' };
  const fest = new Set(['Accessoire 2']);
  for (const x of oft(() => wuerfle([k1, a1, a2, a3], bisher, fest, dazu.slice(0, 2)))) {
    assert.equal(x['Accessoire 2'], 'a1');
    assert.ok(['a2', 'a3'].includes(x.Accessoire));
  }
  assert.deepEqual(accessoires(wuerfle([k1, a1], LEERE_KOMBI, nichts, dazu)), ['a1', null, null]);
});
test('beim Wischen fehlen nur die Teile, die auf einem anderen Platz liegen', () => {
  const kombi = { ...LEERE_KOMBI, Kleid: 'k1', Accessoire: 'a1', 'Accessoire 2': 'a2' };
  assert.deepEqual(ids(freieTeile([k1, a1, a2, a3], kombi, 'Accessoire')), ['a1', 'a3']);
  assert.deepEqual(ids(freieTeile([k1, a1, a2, a3], kombi, 'Accessoire 3')), ['a3']);
});
test('wohin das nächste Accessoire kommt', () => {
  const kombi = { ...LEERE_KOMBI, Accessoire: 'a1', 'Accessoire 3': 'a3' };
  const platz = (teile, dazu, k = kombi) => naechsterPlatz(teile, k, new Set(dazu), 'Accessoire');
  assert.equal(platz([a1, a2, a3], ['Accessoire', 'Accessoire 3']), 'Accessoire 2'); // die Lücke
  assert.equal(platz([a1, a3], ['Accessoire', 'Accessoire 3']), undefined); // kein weiteres Teil
  assert.equal(platz([a1, a2, a3], ['Accessoire', 'Accessoire 2', 'Accessoire 3']), undefined); // alles belegt
  assert.equal(platz([], [], LEERE_KOMBI), 'Accessoire'); // die erste Reihe sagt, dass keins da ist
});
test('zweites Accessoire lieber aus der falschen Jahreszeit als keines', () => {
  const schrank = [k1, a1, { ...a2, jahreszeit: 'Winter' }];
  const neu = wuerfle(schrank, LEERE_KOMBI, nichts, ['Accessoire', 'Accessoire 2'], Math.random, 'Sommer');
  assert.deepEqual(accessoires(neu), ['a1', 'a2', null]);
});
test('vertauschte Accessoires sind dieselbe Kombination', () => {
  const kombi = { ...LEERE_KOMBI, Kleid: 'k1', Accessoire: 'a1', 'Accessoire 2': 'a2' };
  assert.ok(gleicheKombi(kombi, { ...kombi, Accessoire: 'a2', 'Accessoire 2': 'a1' }));
  assert.ok(!gleicheKombi(kombi, { ...kombi, 'Accessoire 2': null }));
  assert.ok(!gleicheKombi(kombi, { ...kombi, 'Accessoire 2': 'a3' }));
  assert.ok(oft(() => wuerfle([k1, a1, a2, a3], kombi, nichts, ['Accessoire', 'Accessoire 2']))
    .every((neu) => !gleicheKombi(neu, kombi)));
});
test('gezogen wird mit dem übergebenen Zufall', () => {
  assert.equal(wuerfle([o1, o2, u1], LEERE_KOMBI, nichts, [], () => 0.99).Oberteil, 'o2');
});
test('gibt es nur eine Kombination, kommt sie wieder', () => {
  const bisher = { ...LEERE_KOMBI, Oberteil: 'o1', Unterteil: 'u1' };
  const neu = wuerfle([o1, u1], bisher, nichts, []);
  assert.deepEqual(neu, bisher);
  assert.notEqual(neu, bisher);
});
test('LEERE_KOMBI bleibt unverändert', () => {
  assert.ok(Object.isFrozen(LEERE_KOMBI));
  assert.notEqual(wuerfle([], LEERE_KOMBI, nichts, []), LEERE_KOMBI);
});
test('zufälliges Teil: jede Stelle der Liste kann drankommen', () => {
  const liste = ['a', 'b', 'c'];
  assert.equal(zufaelligesTeil(liste, () => 0), 'a');
  assert.equal(zufaelligesTeil(liste, () => 0.5), 'b');
  assert.equal(zufaelligesTeil(liste, () => 0.99), 'c');
});
test('ohne Oberteile und Kleider kommt trotzdem ein Unterteil', () => {
  assert.deepEqual(wuerfle([u1], LEERE_KOMBI, nichts, []), { ...LEERE_KOMBI, Unterteil: 'u1' });
  assert.deepEqual(wuerfle([u1, s1], LEERE_KOMBI, nichts, []),
    { ...LEERE_KOMBI, Unterteil: 'u1', Schuhe: 's1' });
});
test('Festgehaltenes zählt nur, wenn das Teil noch diese Art hat', () => {
  // o1 wurde nachträglich geändert und ist kein Unterteil
  const bisher = { ...LEERE_KOMBI, Unterteil: 'o1' };
  const neu = wuerfle([o1, u1], bisher, new Set(['Unterteil']), []);
  assert.equal(neu.Unterteil, 'u1');
});
test('festgehaltene Schuhe bleiben auch bei mehreren Paaren', () => {
  const paare = [o1, u1, s1, { id: 's2', art: 'Schuhe' }, { id: 's3', art: 'Schuhe' }];
  const bisher = { ...LEERE_KOMBI, Schuhe: 's2' };
  assert.ok(oft(() => wuerfle(paare, bisher, new Set(['Schuhe']), []))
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

test('Teile ohne gültige Jahreszeit gelten als ganzjährig', () => {
  const werte = [undefined, null, '', 'Regenzeit', 'Winter'];
  assert.deepEqual(werte.map((jahreszeit) => mitJahreszeit({ id: 'a', jahreszeit }).jahreszeit),
    ['Ganzjährig', 'Ganzjährig', 'Ganzjährig', 'Ganzjährig', 'Winter']);
  assert.deepEqual(mitJahreszeit(o1), { ...o1, jahreszeit: 'Ganzjährig' });
});
test('Jahreszeit nach Monat', () => {
  const am = (monat, tag) => jetzigeJahreszeit(new Date(2027, monat - 1, tag));
  assert.deepEqual([am(3, 31), am(4, 1), am(9, 30), am(10, 1)], ['Winter', 'Sommer', 'Sommer', 'Winter']);
});
const sommer = (teil) => ({ ...teil, jahreszeit: 'Sommer' });
const winter = (teil) => ({ ...teil, jahreszeit: 'Winter' });
const wurf = (teile, jahreszeit, fest = nichts, bisher = LEERE_KOMBI) =>
  oft(() => wuerfle(teile, bisher, fest, ['Jacke'], Math.random, jahreszeit));

test('nach Jahreszeit: ohne die andere, aber nie leer', () => {
  const liste = [winter(o1), sommer(o2), u1];
  assert.deepEqual(ids(nachJahreszeit(liste, 'Sommer')), ['o2', 'u1']);
  assert.deepEqual(ids(nachJahreszeit(liste, 'Winter')), ['o1', 'u1']);
  assert.deepEqual(ids(nachJahreszeit([winter(o1)], 'Sommer')), ['o1']);
});
test('Würfeln nimmt nur Teile, die zur Jahreszeit passen', () => {
  const schrank = [winter(o1), sommer(o2), u1, winter(k1), s1];
  assert.ok(wurf(schrank, 'Sommer').every((x) => x.Oberteil === 'o2'));
  const zwei = [o1, winter(u1), sommer({ id: 'u2', art: 'Unterteil' }), winter(s1), sommer({ id: 's2', art: 'Schuhe' })];
  assert.ok(wurf(zwei, 'Sommer').every((x) => x.Unterteil === 'u2' && x.Schuhe === 's2'));
  assert.ok(wurf(schrank, 'Winter').every((x) => x.Oberteil === 'o1' || x.Kleid === 'k1'));
  // nur das Sommerkleid passt: dann kein Winterpullover
  assert.ok(wurf([winter(o1), u1, sommer(k1)], 'Sommer').every((x) => x.Kleid === 'k1'));
});
test('gibt es nichts Passendes, wird trotzdem gewürfelt', () => {
  assert.ok(wurf([o1, u1, winter(j1)], 'Sommer').every((x) => x.Jacke === 'j1'));
});
test('Festgehaltenes bleibt auch in der falschen Jahreszeit', () => {
  const bisher = { ...LEERE_KOMBI, Oberteil: 'o1' };
  assert.ok(wurf([winter(o1), sommer(o2), u1], 'Sommer', new Set(['Oberteil']), bisher)
    .every((x) => x.Oberteil === 'o1'));
});
