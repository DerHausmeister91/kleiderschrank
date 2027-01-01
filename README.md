# Kleiderschrank

Dein digitaler Kleiderschrank als Web-App für das iPhone (ab iOS 16). Sie funktioniert auch ohne Internet.

## Was die App kann

- Kleidung mit Foto, Art, Farbe und Jahreszeit erfassen
- den Schrank durchstöbern und filtern, Teile ändern oder löschen
- Outfits zusammenstellen oder würfeln, benennen und Anlässen zuordnen; gewürfelt wird passend zur Jahreszeit (April bis September ist Sommer)
- alles in einer Datei sichern und wieder einlesen

## Aufs iPhone holen

1. Öffne die Adresse der veröffentlichten App in Safari (`https://<name>.github.io/kleiderschrank/`).
2. Tippe auf „Teilen“, dann auf „Zum Home-Bildschirm“.
3. Starte die App einmal mit Internet vom Startbildschirm. Danach geht sie auch ohne.

## Deine Daten

Fotos und Outfits liegen nur auf deinem iPhone, nirgendwo sonst. **Löschst du das Symbol vom Startbildschirm, sind die Daten weg.** Mach deshalb regelmäßig eine Sicherung (im Bereich „Schrank“) und lege sie in „Dateien“ ab.

Fotos und Sicherungen gehören nie in dieses Projekt: Es ist öffentlich.

## Lokal starten und testen

Du brauchst Python und Node.js.

```
python -m http.server 8000 --bind 127.0.0.1
npm install
npm test
```

`npm install` brauchst du nur einmal: Es holt das Paket für die Tests. GitHub startet die Tests bei jedem Hochladen auch selbst.

Die App läuft dann unter <http://localhost:8000>. Mit `?offline` am Ende der Adresse probierst du den Start ohne Internet aus. Danach wirst du den Service Worker so wieder los: F12 → „Anwendung“ → „Service Worker“ → „Registrierung aufheben“ (Unregister).

## Die Dateien

| Datei | Aufgabe |
|---|---|
| `index.html` | Grundgerüst der einen Seite |
| `style.css` | Aussehen |
| `js/app.js` | Start, Wechsel zwischen den Bereichen, gemeinsamer Zustand |
| `js/logik.js` | Listen und Regeln, ohne Bezug zur Oberfläche |
| `js/speicher.js` | einziger Zugriff auf die Datenbank im Gerät |
| `js/foto.js` | Fotos verkleinern |
| `js/bausteine.js` | Bedienteile, die mehrere Bereiche nutzen |
| `js/sicherung.js` | Sicherung erstellen und prüfen |
| `js/ansicht-outfits.js` | Bereich „Outfits“ |
| `js/ansicht-kombinieren.js` | Bereich „Kombinieren“ |
| `js/ansicht-schrank.js` | Bereich „Schrank“ |
| `js/ansicht-hinzufuegen.js` | Bereich „Neues Teil“ |
| `js/ansicht-sicherung.js` | Knöpfe zum Sichern und Einlesen |
| `sw.js` | legt die App-Dateien ab, damit sie ohne Internet startet |
| `manifest.webmanifest` | Name und Symbole für den Startbildschirm |
| `icon.svg`, `icon-180.png`, `icon-512.png` | Symbole |
| `test/` | automatische Tests |
| `werkzeuge/fotos/` | Fotos am PC freistellen und vereinheitlichen, siehe `ANLEITUNG.md` dort (nicht Teil der App) |
| `docs/` | Entwurf und Bauplan |
| `package.json`, `package-lock.json` | das Kommando `npm test` und das Paket dafür |
| `.github/workflows/test.yml` | startet die Tests auf GitHub |
