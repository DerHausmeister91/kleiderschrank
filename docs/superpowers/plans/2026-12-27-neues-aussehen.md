# Neues Aussehen: Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Ziel:** Die App bekommt Tannengrün als einzige Hauptfarbe, einen Dunkelmodus, Bedienelemente nach Apples Regeln und das Outfit-Logo.

**Aufbau:** Alle Farben stehen als Variablen oben in `style.css`, der Dunkelmodus überschreibt nur diese. Die Ansichten behalten ihre Abläufe. „Zurück“ zieht aus dem Kombinieren in den gemeinsamen Kopf.

**Technik:** HTML, CSS, JavaScript-Module, `node --test`. Keine Zusatzpakete.

**Entwurf:** `docs/superpowers/specs/2026-12-27-neues-aussehen-design.md`

## Vorgaben für alle Aufgaben

- Farbwerte genau wie im Entwurf. Außerhalb der Variablen stehen in `style.css` keine Hex-Farben.
- Jedes Schriftpaar mindestens 4,5:1. Antippbares mindestens 44 × 44 px.
- Mindestens iOS 16, deshalb kein `light-dark()`.
- Gespeicherte Daten, Meldungen und Abläufe bleiben unverändert.

## Worauf besonders zu achten ist

1. Schwarze Kleidung im Dunkelmodus: Kacheln bleiben hell, auch in Kombinieren und Vorschau.
2. Sehr große Schrift: Titel und Leiste passen noch auf 320 px Breite.
3. Doppeltipp auf „Zurück“ beim Speichern: führt nur einen Schritt zurück.
4. Bereichswechsel während des Speicherns: „Zurück“ darf danach nicht gesperrt bleiben.
5. „Bewegung reduzieren“: das Blatt erscheint ohne Animation.

## Aufgabe 1: Farben und Dunkelmodus

**Dateien:** `style.css`, `index.html`, `manifest.webmanifest`, neu `test/aussehen.test.js`

- [x] Test: Schriftpaare ≥ 4,5:1 in beiden Modi, keine Hex-Farbe außerhalb der Variablen, `theme-color` und Manifest gleich `--hintergrund`
- [x] Test schlägt fehl, dann Variablen einführen, dann läuft er durch

## Aufgabe 2: Bedienelemente

**Dateien:** `style.css`, `index.html`, `js/app.js`, `js/ansicht-*.js`

**Schnittstelle:** `app.ueberschrift(text, zurueck)` mit `zurueck = { text, tue }` oder nichts; `app.sperreZurueck(an)`

- [x] Leiste mit Symbolen, gefüllte Auswahlknöpfe mit Häkchen, Umschalter, Schloss, „Zurück“ im Kopf, Blatt von unten, „Löschen“ in Rot
- [x] Im Browser prüfen: alle Bereiche hell und dunkel, 320 px, große Schrift, Punkte 1 bis 5 oben

## Aufgabe 3: Logo

**Dateien:** `icon.svg`, `icon-180.png`, `icon-512.png`

- [x] SVG zeichnen, beide PNG ohne Transparenz und ohne runde Ecken daraus erzeugen
