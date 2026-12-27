# Digitaler Kleiderschrank: Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Ziel:** Eine Web-App auf dem iPhone-Startbildschirm, mit der eine Person Kleidung erfasst, durchstöbert, zu Outfits kombiniert und sichert.

**Aufbau:** Eine einzige HTML-Seite, deren Inhalt JavaScript je nach Bereich austauscht. Regeln (Würfeln, Filtern, Sicherung prüfen) liegen getrennt von der Oberfläche und sind mit Node.js testbar. Die Daten liegen in IndexedDB auf dem Gerät.

**Technik:** HTML, CSS, JavaScript-Module, IndexedDB, Service Worker, `node --test`, GitHub Pages.

**Entwurf:** `docs/superpowers/specs/2026-12-27-kleiderschrank-design.md`

## Vorgaben für alle Aufgaben

- Kein Framework, keine Zusatzpakete, kein Build-Schritt. `package.json` enthält nur `"private": true`, `"type": "module"` und das Skript `"test": "node --test"`.
- Zielgerät: iPhone XS oder neuer, mindestens iOS 16. Entwicklung auf Windows.
- Oberfläche auf Deutsch, Du-Form. Alle Beschriftungen wie in den Skizzen `startbildschirm.html` (B und C) und `ablauf.html`.
- Arten: `Oberteil, Unterteil, Kleid, Jacke, Schuhe`
- Anlässe: `Alltag, Arbeit, Ausgehen, Sport, Festlich`
- Farben: `Schwarz, Weiß, Grau, Beige, Braun, Blau, Grün, Gelb, Orange, Rot, Rosa, Lila, Bunt`
- Eingaben von Nutzer oder Sicherungsdatei nur über `textContent` oder Eigenschaften einsetzen, nie über `innerHTML`.
- Alles Bedienbare ist ein echter Knopf oder ein Formularfeld mit Beschriftung, mindestens 44 × 44 px. Farben immer mit Namen. Eingabefelder mindestens 16 px Schrift, sonst zoomt das iPhone hinein.
- Persönliche Fotos und Sicherungen kommen nie ins Projekt. Commits verwenden die `noreply`-Adresse von GitHub, weil das Projekt öffentlich ist.
- **Lernteil am Ende jeder Aufgabe:** in einfachen Worten erklären, was entstanden ist und warum. Wo „Deine Aufgabe“ steht, die Lösung nicht vorwegnehmen: Stelle zeigen, auf die Lösung warten, gemeinsam ansehen.

## Worauf besonders zu achten ist

1. Langes Vorbereiten der Sicherung: Das iPhone erlaubt das Teilen-Menü nur direkt nach einem Tipp. Deshalb zwei Knöpfe, erst „Vorbereiten“, dann „Speichern“ (Aufgabe 9).
2. Doppeltes Tippen auf „In den Schrank“ oder „Speichern“ legt nur einen Eintrag an (Aufgaben 4 und 7).
3. Speicher voll: klare Meldung, Eingaben bleiben stehen (Aufgabe 4).
4. Fast leerer Schrank: Würfeln funktioniert ohne Unterteile, nur mit Kleidern oder ganz ohne Teile, ohne abzustürzen (Aufgabe 6).
5. Datei ist kein lesbares Bild: Meldung statt leerer Kachel (Aufgabe 4).

## Dateien

| Datei | Aufgabe der Datei |
|---|---|
| `index.html`, `style.css` | Grundgerüst und Aussehen |
| `js/app.js` | Start, Wechsel zwischen Bereichen, gemeinsamer Zustand |
| `js/logik.js` | Listen und Regeln, ohne Bezug zur Oberfläche |
| `js/speicher.js` | Einziger Zugriff auf IndexedDB |
| `js/foto.js` | Foto verkleinern |
| `js/sicherung.js` | Sicherung erstellen und prüfen |
| `js/ansicht-outfits.js`, `-kombinieren.js`, `-schrank.js`, `-hinzufuegen.js` | Je ein Bereich |
| `manifest.webmanifest`, `sw.js`, `icon.svg`, `icon-180.png`, `icon-512.png` | Startbildschirm und offline |
| `test/logik.test.js`, `test/sicherung.test.js` | Automatische Tests |

**Datenformen (überall gleich):**

- `Teil = {id: string, art: string, farbe: string, foto: Blob}`
- `Outfit = {id: string, teile: string[], anlaesse: string[], name: string, erstellt: number}`
- `Kombi = {Oberteil, Unterteil, Kleid, Jacke, Schuhe}`, jeweils Teil-`id` oder `null`

---

### Task 1: Projekt anlegen und Annahmen auf dem iPhone prüfen

**Dateien:** `.gitignore`, `testseite/index.html`, `testseite/manifest.webmanifest`

- [ ] **Schritt 1:** `git init -b main`. `.gitignore` enthält `.superpowers/` und `kleiderschrank-sicherung-*.json`.
- [ ] **Schritt 2 (du):** Kostenloses GitHub-Konto anlegen. Unter Settings → Emails „Keep my email addresses private“ einschalten und die angezeigte `noreply`-Adresse mitteilen. Danach ein leeres öffentliches Projekt `kleiderschrank` anlegen.
- [ ] **Schritt 3:** `user.name` (GitHub-Name) und `user.email` (`noreply`-Adresse) nur für dieses Projekt setzen.
- [ ] **Schritt 4:** Testseite bauen, als Startbildschirm-App (`display: standalone`), eigene Datenbank `testseite`:
  - Bild wählen (`<input type="file" accept="image/*">`), auf kariertem Grund anzeigen, Dateityp nennen und per Canvas ausgeben, ob mindestens ein Pixel durchsichtig ist (Alpha < 255).
  - Bild als `Blob` speichern und beim Öffnen wieder anzeigen.
  - „Vorbereiten“ erzeugt eine JSON-Datei mit dem Bild als Data-URL, „Speichern“ übergibt sie an `navigator.share({files})`. Ein zweites Dateifeld liest sie ein und zeigt das Bild.
- [ ] **Schritt 5:** Lokal mit `python -m http.server 8000` öffnen und alle drei Teile einmal durchspielen (Teilen ist am PC eventuell nicht verfügbar, dann Meldung). Prüfen, dass `.js`-Dateien als JavaScript ausgeliefert werden.
- [ ] **Schritt 6:** Commit `Testseite für das iPhone`. Vor dem ersten Hochladen nachfragen, dann `git push -u origin main`. Die Anmeldung im Browser machst du selbst.
- [ ] **Schritt 7 (du):** Auf GitHub unter Settings → Pages „Deploy from a branch“, `main`, `/ (root)` wählen.
- [ ] **Schritt 8 (du, auf dem iPhone):** `https://<name>.github.io/kleiderschrank/testseite/` in Safari öffnen, auf den Startbildschirm legen, von dort starten und prüfen:
  1. Freigestelltes Bild wählen: Der karierte Grund scheint durch.
  2. App ganz schließen, neu öffnen: Das Bild ist noch da.
  3. Sicherung in „Dateien“ ablegen und wieder einlesen: Das Bild erscheint.

**Haltepunkt:** Klappt einer der drei Punkte nicht, wird erst der Entwurf angepasst.

### Task 2: Grundgerüst

**Dateien:** `index.html`, `style.css`, `js/app.js`, die vier `js/ansicht-*.js`, `manifest.webmanifest`, Icons, `package.json`; `testseite/` löschen

**Stellt bereit:**
- Jede Ansicht exportiert `zeige(ziel: HTMLElement, app, daten?)` und füllt `ziel` komplett neu.
- `app = {teile: Teil[], outfits: Outfit[], zeige(bereich: 'outfits'|'kombinieren'|'schrank'|'hinzufuegen', daten?), neuLaden(): Promise<void>, fotoUrl(teil): string, melde(text: string)}`
- `fotoUrl` hält pro Teil-`id` eine Objekt-URL vor. `neuLaden` gibt alle alten URLs frei. `melde` schreibt in einen Bereich mit `role="status"`.

- [ ] **Schritt 1:** Seite mit Überschrift, Inhaltsbereich und den drei Knöpfen unten bauen. Der aktive trägt `aria-current="page"`, „Kombinieren“ zählt zu Outfits. Sichere Ränder über `env(safe-area-inset-*)`.
- [ ] **Schritt 2:** Manifest mit `display: standalone`, `start_url: "./"`, Name „Kleiderschrank“, dazu `apple-touch-icon`. Icon als einfacher Kleiderbügel in `icon.svg`, daraus die beiden PNGs.
- [ ] **Schritt 3:** Läuft die Seite nicht vom Startbildschirm und nicht auf `localhost`, statt der App den Hinweis zeigen: „Lege die App zuerst auf deinen Startbildschirm: Teilen antippen, dann ‚Zum Home-Bildschirm‘. Nur dort bleiben deine Daten zusammen.“
- [ ] **Schritt 4:** Bei 375 × 812 im Browser prüfen: Alle drei Bereiche lassen sich öffnen, keine Fehler in der Konsole. Commit `Grundgerüst der App`.

**Deine Aufgabe:** In `style.css` steht die Hauptfarbe an genau einer Stelle (`--akzent`). Such dir eine aus und ändere sie.

### Task 3: Listen und einfache Regeln

**Dateien:** `js/logik.js`, `test/logik.test.js`

**Stellt bereit:**
- `ARTEN: string[]`, `ANLAESSE: string[]`, `FARBEN: {name: string, wert: string}[]` (`wert` ist ein CSS-Hintergrund, bei „Bunt“ ein Verlauf)
- `filtereTeile(teile, art: string|null, farbe: string|null): Teil[]`, `null` heißt alle
- `outfitsMitTeil(outfits, teilId): Outfit[]`
- `istGueltigesOutfit(arten: string[]): boolean`
- `passendeGroesse(breite, hoehe, max = 800): {breite, hoehe}`

- [ ] **Schritt 1:** Tests schreiben:

```js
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
```

- [ ] **Schritt 2:** `npm test`, erwartet: schlägt fehl, weil `logik.js` fehlt.
- [ ] **Schritt 3:** Funktionen und Listen umsetzen, bei `FARBEN` nur die ersten drei. `npm test`: Nur „alle 13 Farben“ schlägt noch fehl.

**Deine Aufgabe:** Ergänze die übrigen zehn Farben nach dem Muster der ersten drei, bis der letzte Test grün ist.

- [ ] **Schritt 4:** `npm test` ganz grün. Commit `Listen und Regeln mit Tests`.

### Task 4: Speichern und Teil hinzufügen

**Dateien:** `js/speicher.js`, `js/foto.js`, `js/ansicht-hinzufuegen.js`, `js/app.js`

**Nutzt:** `ARTEN`, `FARBEN`, `passendeGroesse`, `app`

**Stellt bereit:**
- Datenbank `kleiderschrank`, Version 1, Bereiche `teile` und `outfits`, Schlüssel `id`
- `ladeAlles(): Promise<{teile, outfits}>`
- `speichereTeil(teil)`, `speichereOutfit(outfit)`, `loescheOutfit(id)`: `Promise<void>`
- `loescheTeil(teilId, outfitIds: string[]): Promise<void>` und `ersetzeAlles(teile, outfits): Promise<void>`, jeweils in einer einzigen Transaktion
- Alle Schreibzugriffe sind erst bei `transaction.oncomplete` fertig und schlagen bei `onerror` und `onabort` fehl.
- `verkleinere(datei: File): Promise<Blob>`, liefert PNG mit Transparenz

- [ ] **Schritt 1:** `speicher.js` umsetzen. `app.js` ruft beim Start `navigator.storage.persist()` auf, falls vorhanden, und dann `neuLaden()`.
- [ ] **Schritt 2:** `foto.js` umsetzen (`<img>` und Canvas). Nicht lesbar: Fehler mit dem Text „Dieses Bild kann ich nicht lesen. Wähle bitte ein anderes.“
- [ ] **Schritt 3:** Formular nach Skizze 1 bauen, Art und Farbe als Auswahlfelder (Radio) mit sichtbarem Namen. „In den Schrank“ ist erst aktiv, wenn alle drei Angaben da sind, und während des Speicherns gesperrt. `id` kommt aus `crypto.randomUUID()`. Danach Formular leeren und „Liegt im Schrank.“ melden.
- [ ] **Schritt 4:** Bei Speicherfehlern melden: „Speichern hat nicht geklappt. Vielleicht ist der Speicher deines iPhones voll. Deine Eingaben sind noch da.“
- [ ] **Schritt 5:** Im Browser prüfen: durchsichtiges PNG speichern, neu laden, Teil ist noch da. Doppelklick ergibt genau einen Eintrag. Eine in `.png` umbenannte Textdatei zeigt die Meldung. Mit `IDBObjectStore.prototype.put = () => { throw new DOMException('voll', 'QuotaExceededError'); }` in der Konsole erscheint die Speichermeldung und das Formular bleibt gefüllt.
- [ ] **Schritt 6:** Commit `Kleidungsstücke hinzufügen`.

**Deine Aufgabe:** Formuliere die Erfolgsmeldung so, wie sie dir gefällt.

### Task 5: Schrank

**Dateien:** `js/ansicht-schrank.js`

**Nutzt:** `filtereTeile`, `outfitsMitTeil`, `speichereTeil`, `loescheTeil`

- [ ] **Schritt 1:** Raster mit drei Spalten nach Skizze 2, Filter für Art und Farbe. Bilder mit `loading="lazy"` und Alternativtext „Oberteil, Rot“. Leerer Schrank: „Dein Schrank ist noch leer. Füge dein erstes Teil hinzu.“ mit Knopf. Kein Treffer: „Kein Teil passt zu diesem Filter.“
- [ ] **Schritt 2:** Ein Teil antippen öffnet es als `<dialog>`: Art, Farbe, „Ändern“, „Löschen“, „Schließen“.
- [ ] **Schritt 3:** Steckt das Teil in Outfits, ist die Art gesperrt: „Die Art kannst du nicht ändern, weil dieses Teil in 2 Outfits steckt.“ Die Farbe bleibt änderbar.
- [ ] **Schritt 4:** Löschen fragt nach: „Teil löschen?“, bei Outfits „Teil löschen? 2 Outfits verschwinden mit.“ Bei genau einem Outfit steht die Einzahl.
- [ ] **Schritt 5:** Im Browser mit fünf Teilen prüfen, dazu ein über `speichereOutfit` angelegtes Outfit: Filter, Farbe ändern, gesperrte Art, Löschen mit Warnung, Teil und Outfit sind nach dem Neuladen weg. Commit `Schrank durchstöbern`.

### Task 6: Regeln fürs Würfeln

**Dateien:** `js/logik.js`, `test/logik.test.js`

**Stellt bereit:**
- `wuerfle(teile, bisher: Kombi, fest: Set<string>, mitJacke: boolean, zufall = Math.random): Kombi`, `fest` enthält Arten
- `kannSpeichern(kombi, teile): boolean`
- `LEERE_KOMBI: Kombi`, alles `null`

- [ ] **Schritt 1:** Tests schreiben:

```js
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
```

- [ ] **Schritt 2:** `npm test`, erwartet: Die neuen Tests schlagen fehl.
- [ ] **Schritt 3:** Nach den vier Regeln im Entwurf umsetzen. Gegen Wiederholung bis zu 50-mal neu ziehen, solange das Ergebnis `bisher` gleicht.
- [ ] **Schritt 4:** `npm test` grün. Commit `Regeln fürs Würfeln`.

**Deine Aufgabe:** Die kleine Hilfsfunktion `zufaelligesTeil(liste, zufall)` fertigstellen. Claude erklärt vorher, was eine Funktion ist und wie man ein Element aus einer Liste holt.

### Task 7: Kombinieren und Outfit speichern

**Dateien:** `js/ansicht-kombinieren.js`, `js/ansicht-schrank.js`

**Nutzt:** `wuerfle`, `kannSpeichern`, `LEERE_KOMBI`, `speichereOutfit`

**Stellt bereit:** `app.zeige('kombinieren', {teilId?})`. Mit `teilId` ist dieses Teil gesetzt und festgehalten. Beim Öffnen wird immer sofort gewürfelt.

- [ ] **Schritt 1:** Reihen nach Skizze 3 bauen: Teil in der Mitte, Nachbarn links und rechts als Knöpfe („Nächstes Oberteil“, „Voriges Oberteil“), am Ende geht es vorn weiter. Waagerechtes Wischen über 40 px wirkt wie die Knöpfe. „Festhalten“ hat `aria-pressed`. Leere Reihe: „Noch keine Schuhe im Schrank“, sinngemäß je Art.
- [ ] **Schritt 2:** „+ Jacke dazu“ und „Jacke weg“. Mit Kleidern im Schrank die Umschaltung „Zweiteilig / Kleid“. Beim Umschalten verlieren die ausgeblendeten Reihen Teil und Festhalten.
- [ ] **Schritt 3:** Nach dem Öffnen mit einer festgehaltenen Jacke ist die Jacken-Reihe eingeblendet.
- [ ] **Schritt 4:** „Speichern“ ist nur bei `kannSpeichern` aktiv und führt zu Skizze 4: Anlässe mehrfach wählbar, mindestens einer, Name freiwillig (höchstens 40 Zeichen). „Zurück“ behält die Kombination. Während des Speicherns ist der Knopf gesperrt, Fehler wie in Aufgabe 4. Danach zum Startbildschirm.
- [ ] **Schritt 5:** Im Dialog im Schrank „Damit kombinieren“ ergänzen.
- [ ] **Schritt 6:** Im Browser prüfen: wischen und Knöpfe, festhalten und zehnmal würfeln, Kleid, Jacke, Start aus dem Schrank für jede Art, Doppelklick auf „Speichern“ ergibt ein Outfit. Commit `Outfits kombinieren und speichern`.

### Task 8: Startbildschirm mit Outfits

**Dateien:** `js/ansicht-outfits.js`, `js/logik.js`, `test/logik.test.js`

**Stellt bereit:** `filtereOutfits(outfits, anlass: string|null): Outfit[]`, neueste zuerst, ohne die übergebene Liste zu verändern

- [ ] **Schritt 1:** Test schreiben:

```js
test('Outfits nach Anlass, neueste zuerst', () => {
  const liste = [
    { id: 'alt', anlaesse: ['Alltag', 'Ausgehen'], erstellt: 1 },
    { id: 'neu', anlaesse: ['Alltag'], erstellt: 2 },
  ];
  assert.deepEqual(ids(filtereOutfits(liste, null)), ['neu', 'alt']);
  assert.deepEqual(ids(filtereOutfits(liste, 'Ausgehen')), ['alt']);
  assert.deepEqual(ids(liste), ['alt', 'neu']);
});
```

- [ ] **Schritt 2:** Sortierung vorbereiten, der Filter fehlt noch.

**Deine Aufgabe:** Ergänze den Filter nach Anlass. Die Zeile sieht fast so aus wie in `filtereTeile`.

- [ ] **Schritt 3:** Übersicht nach Skizze B, zwei pro Zeile, Filterleiste mit allen Anlässen seitlich verschiebbar. Unter dem Bild steht der Name, sonst die Anlässe. „Neu würfeln“ öffnet das Kombinieren.
- [ ] **Schritt 4:** Leere Zustände: ohne Teile „Füge zuerst ein paar Kleidungsstücke hinzu.“ mit Knopf zum Hinzufügen, ohne Outfits „Noch keine Outfits. Würfle dein erstes!“, ohne Treffer „Für diesen Anlass hast du noch kein Outfit.“
- [ ] **Schritt 5:** Antippen zeigt das Outfit groß als `<dialog>`: Name und Anlässe ändern (mindestens einer), „Löschen“ mit Rückfrage „Outfit löschen? Die Kleidungsstücke bleiben im Schrank.“
- [ ] **Schritt 6:** `npm test` grün, im Browser alle Zustände prüfen. Commit `Startbildschirm mit Outfits`. Nach Rückfrage hochladen und auf dem iPhone ausprobieren.

### Task 9: Sicherung

**Dateien:** `js/sicherung.js`, `test/sicherung.test.js`, `js/ansicht-schrank.js`

**Nutzt:** `ARTEN`, `FARBEN`, `ANLAESSE`, `istGueltigesOutfit`, `ersetzeAlles`

**Stellt bereit:**
- Format: `{format: 'kleiderschrank', version: 1, erstellt: number, teile, outfits}`, `foto` als Data-URL
- `erstelleSicherung(teile, outfits): Promise<File>`, Name `kleiderschrank-sicherung-JJJJ-MM-TT.json`
- `pruefeSicherung(text: string): {teile, outfits}`, `foto` noch als Text, sonst Fehler „Diese Datei ist keine gültige Sicherung.“
- `mitFotos(teile): Promise<Teil[]>`, wandelt Data-URLs in `Blob` um und prüft mit `createImageBitmap`, dass jedes Bild lesbar ist

- [ ] **Schritt 1:** Tests für `pruefeSicherung` schreiben:

```js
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
  'doppelte id': (s) => { s.teile[1].id = 'o'; },
  'Outfit mit fehlendem Teil': (s) => { s.outfits[0].teile = ['o', 'weg']; },
  'ungültiges Outfit': (s) => { s.outfits[0].teile = ['o']; },
  'Outfit ohne Anlass': (s) => { s.outfits[0].anlaesse = []; },
  'Teile fehlen': (s) => { delete s.teile; },
};
for (const [name, aendere] of Object.entries(kaputt)) {
  test(name, () => assert.throws(() => pruefe(aendere), /keine gültige Sicherung/));
}
test('abgeschnittene Datei', () => {
  assert.throws(() => pruefeSicherung('{"format":"kleider'), /keine gültige Sicherung/);
});
```

- [ ] **Schritt 2:** `npm test` schlägt fehl, `sicherung.js` umsetzen, `npm test` grün. Fotos nur als `data:image/png;base64,` annehmen, denn etwas anderes speichert die App nie.
- [ ] **Schritt 3:** Dialog „Sicherung“ im Schrank: „Letzte Sicherung: 27.12.2026“ oder „Noch keine Sicherung“ (Datum in `localStorage`), „Sicherung vorbereiten“, danach „Sicherung speichern“, dazu „Sicherung einlesen“.
- [ ] **Schritt 4:** Speichern über `navigator.share({files: [datei]})`, ohne Unterstützung als Download. Das Datum erst nach Erfolg setzen, bei Abbruch (`AbortError`) nichts melden und nichts setzen.
- [ ] **Schritt 5:** Einlesen in dieser Reihenfolge: `pruefeSicherung`, `mitFotos`, Rückfrage „Alles ersetzen? Deine jetzigen 12 Teile und 4 Outfits werden durch 10 Teile und 3 Outfits aus der Sicherung ersetzt.“, erst dann `ersetzeAlles`.
- [ ] **Schritt 6:** Im Browser prüfen: sichern, ein Teil löschen, einlesen, Teil ist mit durchsichtigem Foto zurück. Beschädigte Datei und Abbruch der Rückfrage verändern nichts. Schlägt `put` mitten in `ersetzeAlles` fehl, ist der alte Stand vollständig da. Commit `Sicherung speichern und einlesen`.

### Task 10: Offline und Veröffentlichung

**Dateien:** `sw.js`, `js/app.js`, `README.md`

- [ ] **Schritt 1:** Service Worker legt beim Installieren alle App-Dateien ab. Bei Anfragen zuerst das Netz, nach 3 Sekunden oder ohne Netz der abgelegte Stand. Nur eigene GET-Anfragen. Auf `localhost` nur mit `?offline` in der Adresse anmelden, damit Änderungen beim Entwickeln sofort sichtbar sind.
- [ ] **Schritt 2:** Mit `?offline` prüfen: laden, Server beenden, neu laden, App und Daten sind da.
- [ ] **Schritt 3:** `README.md`: was die App kann, wie man sie lokal startet und testet, Hinweis zur Sicherung.
- [ ] **Schritt 4:** Commit `App funktioniert offline`, nach Rückfrage hochladen.
- [ ] **Schritt 5 (du, auf dem iPhone):** Testseite vom Startbildschirm löschen, `https://<name>.github.io/kleiderschrank/` hinzufügen und prüfen:
  - Hinweis in Safari, App vom Startbildschirm
  - drei echte Teile erfassen, würfeln, Outfit speichern
  - Flugmodus: App öffnet sich mit allen Fotos
  - Sicherung in „Dateien“ ablegen und einlesen
  - große Schrift und VoiceOver auf dem Startbildschirm und beim Kombinieren
- [ ] **Schritt 6 (du):** Schrank füllen. Die erste Version ist fertig, wenn 15 Teile und 5 Outfits drin sind und eine Sicherung erfolgreich eingelesen wurde.
