# Kleidungsfotos bearbeiten

Aus Fotos vor der Wand werden einheitliche PNGs mit durchsichtigem Hintergrund für die App.
**Fotos gehören nie in dieses Projekt, es ist öffentlich.** Der Fotoordner liegt außerhalb.

## Einmal einrichten

Nötig sind Python ab 3.11 und möglichst 16 GB Arbeitsspeicher (das Freistellen braucht kurz rund 7 GB).
Nie zwei Läufe gleichzeitig starten. Im Ordner `werkzeuge/fotos`:

Windows (PowerShell):

    python -m venv .venv
    .venv\Scripts\python -m pip install -r requirements.txt

Mac:

    python3 -m venv .venv
    .venv/bin/python -m pip install -r requirements.txt

Beim ersten Lauf lädt das Programm zwei Modelle (zusammen rund 320 MB). Danach rechnet es nur auf diesem PC.

## Fotoordner

    Kleiderschrank-Fotos/
      1-original/      deine Fotos (JPG, HEIC, PNG), werden nie verändert
      2-fertig/        fertige PNGs für die App
      3-pruefen/       Vergleichsbilder und Raster
      einstellungen/   je Foto eine JSON-Datei

Nur `1-original` musst du anlegen.

## Bedienen

Öffne das Projekt in Claude Code auf dem PC und schreib zum Beispiel:

> Lies werkzeuge/fotos/ANLEITUNG.md und bearbeite die Fotos in C:\Users\…\Kleiderschrank-Fotos

Von Hand geht es so (auf dem Mac `.venv/bin/python`):

    .venv\Scripts\python fotos.py bearbeiten "C:\...\Kleiderschrank-Fotos"

Fertige Teile überspringt das Programm, außer Foto oder Einstellungen sind neuer oder `--neu` steht dahinter.

---

## Für Claude: so gehst du vor

Der Stil ist abgestimmt: Bügel, Haken und Etikett weg, Innenfutter sichtbar und ruhig, Licht gleichmäßig,
dezent gebügelt, gerade gesetzt, kein Schatten, Quadrat 1600 × 1600, Teil füllt 90 %.
**Es bleibt das echte Teil:** Schnitt, Farbe, Muster, Knöpfe und gewollte Falten (Plissee, Raffung, Bügelfalte)
nicht verändern, absichtlich asymmetrische Schnitte nicht angleichen.

1. `bearbeiten` einmal für alle Fotos laufen lassen. Ohne Einstellungen wird freigestellt, Licht ausgeglichen und gebügelt,
   aber kein Bügel entfernt und nichts gerade gerückt.
2. Jedes Bild `3-pruefen/<name>-vergleich.jpg` ansehen (Original, auf Weiß, auf der dunklen Kachel) und die
   Hinweise hinter `PRÜFEN` beachten.
3. Wo Bügel, Etikett oder Schieflage stören: `raster <Ordner> --nur <Foto>` erzeugt das Foto mit Koordinatennetz,
   `--ausschnitt X,Y,Breite,Höhe` vergrößert eine Stelle. Punkte ablesen und `einstellungen/<Foto>.json` schreiben.
4. Mit `bearbeiten --nur <Foto>` neu rechnen und wieder ansehen, bis es passt.
5. Am Ende nennen, welche Teile fertig sind, was nachgebildet wurde und welche besser neu fotografiert werden.

Bei vielen Fotos zuerst 4 bis 5 verschiedene Teile fertig machen und zeigen, dann den Rest.

### Einstellungen

Alle Angaben sind freiwillig. Koordinaten sind `[x, y]` aus dem Raster (Foto auf 2016 Pixel längste Kante verkleinert).

| Name | Bedeutung |
|---|---|
| `name` | Name der fertigen Datei aus Art und Farbe, z. B. `"blazer-schwarz"` |
| `weg` | Liste von Flächen, die durchsichtig werden (Haken) |
| `ersetzen` | Liste von Flächen, die mit Stoff gefüllt werden (Bügel, Steg, Etikett). Knapp darüber hinaus zeichnen, aber nicht in Revers oder Kragen |
| `kante` | Punkte entlang der verdeckten hinteren Kragenkante, von links nach rechts. `ersetzen` wird darüber durchsichtig |
| `futter` | eine Fläche: sichtbares Innenfutter. Nimmt Glanz und Bügelschatten zurück |
| `schutz` | Liste von Flächen, die nicht gebügelt werden (Revers, Knöpfe, Taschen, Plissee) |
| `paare` | Liste von `[links, rechts]`: Punkte, die spiegelgleich sitzen sollen (Schulter, Ärmelende, Saum). Mindestens zwei, besser acht und mehr über das ganze Teil |
| `mitte` | x der Mittelachse, sonst aus den Paaren berechnet |
| `punkte` | Liste von `[von, nach]`: einzelne Punkte verschieben, `nach` gilt im geraden Bild |
| `drehen` | Grad im Uhrzeigersinn, wenn nur Drehen reicht |
| `muster` | `true` oder `false`, falls die Erkennung irrt |
| `buegeln`, `licht` | 0 bis 1. Ohne Angabe 0.7 und 0.5, bei Muster 0 und 0.2. Mit `knicke` wird auch bei Muster gebügelt |
| `knicke` | 0 bis 1, ohne Angabe 0. Glättet auch scharfe Falten, wirkt nicht bei `buegeln` 0. Nur für einfarbige Teile: Nähte und Stoffstruktur werden schwächer, Kragen und Aufdruck deshalb mit `schutz` umranden |
| `neutral` | `true` nur bei Schwarz, Grau und Weiß: entfernt jeden Farbstich |
| `helligkeit` | mittlere Helligkeit 0 bis 100. Schwarz: 15. Sonst weglassen, damit die Farbe echt bleibt |
| `wand_neutral` | `false`, wenn der Hintergrund absichtlich farbig ist |
| `fussel` | `false`, wenn Glitzer oder Pünktchen zum Stoff gehören |

Beispiel:

    {
      "name": "blazer-schwarz",
      "weg": [[[680, 170], [760, 170], [760, 372], [680, 372]]],
      "ersetzen": [[[576, 655], [841, 652], [839, 680], [580, 683]]],
      "paare": [[[282, 600], [1150, 575]], [[125, 1887], [1396, 1800]]],
      "neutral": true,
      "helligkeit": 15
    }

### Bekannte Grenzen

- Scharfe Knicke werden ohne `knicke` nur milder. Zuerst ein neues Foto empfehlen, `knicke` nur auf Wunsch einsetzen.
- `paare` kann Karos und Streifen verziehen. Dort sparsam einsetzen, oft reicht `drehen`.
- Weiße Teile vor weißer Wand: Umriss besonders genau ansehen, sonst neu vor farbigem Hintergrund fotografieren.
- Erprobt an Blazer, geripptem Top, Karojacke, gemustertem Rock, grauer Hose und weißem T-Shirt. `knicke` bisher nur an Top und T-Shirt.
