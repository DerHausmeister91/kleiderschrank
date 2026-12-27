# Digitaler Kleiderschrank: Entwurf

> Entwurf der ersten Version. Später dazugekommen: Jahreszeit je Teil und die Art „Accessoire“ (höchstens eines je Outfit, auf Wunsch wie die Jacke).

Stand: 27.12.2026. Status: freigegeben am 27.12.2026.

Punkte mit **(Vorschlag)** hat Claude ergänzt. Alles andere wurde im Gespräch so entschieden oder dort gezeigt und bestätigt.

## Worum es geht

Eine App fürs iPhone, mit der du deine Kleidung durchstöberst, Outfits zusammenstellst und speicherst. Du öffnest sie morgens, um schnell zu schauen und dich inspirieren zu lassen, oder vor dem Ausgehen, um ein passendes Outfit zu finden.

Es ist dein erstes eigenes Software-Projekt. Mindestens so wichtig wie die App ist, dass du den ganzen Weg kennenlernst, von der Idee bis zur Veröffentlichung.

## Ziele

- In wenigen Sekunden ein passendes Outfit finden.
- Neue Kombinationen aus vorhandenen Teilen entdecken.
- Ein Teil mit wenig Aufwand erfassen: Foto, Art, Farbe.
- Verstehen, wie die App funktioniert, und Teile davon selbst schreiben.

**Fertig ist die erste Version, wenn (Vorschlag)** sie auf deinem Startbildschirm liegt, mindestens 15 Teile und 5 Outfits enthält und du eine Sicherung erfolgreich wieder eingelesen hast.

## Nicht dabei

- Unterwäsche und Socken
- Accessoires
- Wetter, Tragekalender, Marken und Größen
- Vorschläge durch KI
- Konten, Server, mehrere Nutzer, Abgleich zwischen Geräten
- Veröffentlichung im App Store

**Das Projekt wäre misslungen, wenn (Vorschlag)** das Erfassen so mühsam ist, dass der Schrank leer bleibt, wenn Daten unbemerkt verloren gehen oder wenn am Ende Code dasteht, den du nicht verstehst.

## Rahmen

- Eine Person, ein iPhone (XS oder neuer, mindestens iOS 16). Entwickelt wird auf einem Windows-PC.
- Keine Programmiererfahrung: Begriffe und Werkzeuge werden erklärt, wenn sie zum ersten Mal vorkommen.
- Keine laufenden Kosten.
- Fotos und Outfits verlassen das iPhone nur, wenn du selbst eine Sicherung speicherst.
- Die Oberfläche ist auf Deutsch.

## Geprüfte Wege

| Weg | Vorteil | Nachteil |
|---|---|---|
| **A: Web-App mit reinem HTML, CSS und JavaScript (gewählt)** | Du lernst die Grundlagen, wenige Dateien, kaum Einrichtung | Wird bei einer großen App unübersichtlich |
| B: Web-App mit React | Verbreitetes Profi-Werkzeug | Mehr Einrichtung, vieles bleibt anfangs unklar |
| App-Store-App | Volle Möglichkeiten des iPhones | Braucht in der Regel einen Mac und ein kostenpflichtiges Entwicklerkonto |

Weg A passt, weil die App klein ist und das Verstehen im Vordergrund steht.

## Was gespeichert wird

**Kleidungsstück:** Foto, Art, Hauptfarbe.

- Arten: Oberteil, Unterteil, Kleid, Jacke, Schuhe
- Farben (Vorschlag): Schwarz, Weiß, Grau, Beige, Braun, Blau, Grün, Gelb, Orange, Rot, Rosa, Lila, Bunt. Genau eine pro Teil.

**Outfit:** die enthaltenen Teile, mindestens ein Anlass, freiwilliger Name.

- Anlässe: Alltag, Arbeit, Ausgehen, Sport, Festlich
- Ein Outfit besteht aus Oberteil und Unterteil oder aus einem Kleid. Dazu kommen Schuhe und auf Wunsch eine Jacke.
- Gibt es noch keine Schuhe im Schrank, lässt sich ein Outfit auch ohne speichern (Vorschlag).

## Bildschirme

Unten liegen immer drei Bereiche: **Outfits**, **Schrank**, **Hinzufügen**.

### Outfits (Startbildschirm)

- Übersicht mit zwei Outfits pro Zeile, das neueste zuerst (Vorschlag).
- Filter nach Anlass, immer einer oder „Alle“.
- „Neu würfeln“ öffnet das Kombinieren und würfelt sofort.
- Ein Outfit antippen zeigt es groß. Dort lassen sich Name und Anlässe ändern oder das Outfit nach Rückfrage löschen (Vorschlag).
- Ist noch nichts da, erklärt ein kurzer Hinweis den nächsten Schritt (Vorschlag).

### Kombinieren

- Je eine Reihe für Oberteil, Unterteil und Schuhe. Jede lässt sich wischen und festhalten.
- „+ Jacke dazu“ ergänzt eine vierte Reihe, die sich wieder entfernen lässt.
- „Würfeln“ ersetzt alles, was nicht festgehalten ist.
- „Speichern“ führt zu Anlass und Name.
- Gibt es Kleider im Schrank, erscheint eine Umschaltung zwischen „Zweiteilig“ und „Kleid“. Bei „Kleid“ ersetzt eine Kleid-Reihe die Reihen für Ober- und Unterteil (Vorschlag).
- Fehlt eine Art ganz, steht in ihrer Reihe ein Hinweis statt eines Bildes (Vorschlag).

**Regeln beim Würfeln (Vorschlag):**

1. Ist weder Oberteil noch Unterteil noch Kleid festgehalten, wird aus allen Oberteilen und Kleidern gemeinsam gezogen. Bei einem Oberteil kommt ein zufälliges Unterteil dazu. Gibt es keine Unterteile, wird nur aus den Kleidern gezogen, sofern welche da sind.
2. Ist ein Oberteil oder Unterteil festgehalten, kommt kein Kleid. Ist ein Kleid festgehalten, bleibt es dabei.
3. Schuhe und eine eingeblendete Jacke werden zufällig gezogen, wenn sie nicht festgehalten sind.
4. Direkt hintereinander kommt nicht zweimal dieselbe Kombination, solange es eine andere gibt.

### Schrank

- Alle Teile in drei Spalten, filterbar nach Art und Farbe.
- Ein Teil antippen: Art und Farbe ändern, löschen oder „Damit kombinieren“. Letzteres öffnet das Kombinieren und hält das Teil fest.
- Steckt ein Teil in gespeicherten Outfits, nennt die Warnung vor dem Löschen deren Anzahl. Nach der Bestätigung verschwinden Teil und Outfits gemeinsam.
- Solange ein Teil in gespeicherten Outfits steckt, lässt sich seine Art nicht ändern, die Farbe schon. Die App nennt den Grund und die Anzahl der Outfits (Vorschlag).
- „Sicherung“ öffnet das Speichern und Einlesen und zeigt das Datum der letzten Sicherung (Datum: Vorschlag).

### Hinzufügen

- Foto aus der Mediathek wählen, Art und Farbe antippen, „In den Schrank“.
- Alle drei Angaben sind Pflicht. Danach ist das Formular leer und bereit für das nächste Teil (Vorschlag).

## Fotos freistellen

Das übernimmt das iPhone (ab iOS 16, iPhone XS oder neuer): In der Fotos-App den Finger auf das Kleidungsstück halten, dann das freigestellte Motiv sichern. Die App selbst entfernt keinen Hintergrund.

Bilder ohne Transparenz nimmt die App trotzdem an, sie zeigt sie dann mit Hintergrund. Vor dem Speichern verkleinert sie jedes Foto auf höchstens 800 Pixel Kantenlänge und behält die Transparenz (Vorschlag).

## Daten und Sicherung

- Die Daten liegen in der Datenbank des Browsers (IndexedDB) auf dem iPhone. Die App bittet das System, sie dauerhaft zu behalten.
- Safari und die App auf dem Startbildschirm haben getrennte Speicher. Läuft die App nur in Safari, fordert ein Hinweis dazu auf, sie zuerst auf den Startbildschirm zu legen (Vorschlag).
- Eine Sicherung ist eine einzige Datei mit allen Fotos, Teilen und Outfits. Du legst sie über das Teilen-Menü ab, zum Beispiel in „Dateien“.
- Einlesen ersetzt nach einer Rückfrage den gesamten Inhalt. Die Datei wird vorher vollständig geprüft. Ist sie fehlerhaft oder bricht der Vorgang ab, bleibt alles, wie es war (Vorschlag).
- Schlägt das Speichern fehl, etwa bei vollem Speicher, sagt die App das deutlich und behält die Eingaben (Vorschlag).

## Technik

- Reines HTML, CSS und JavaScript, ohne Framework, ohne Zusatzpakete und ohne Build-Schritt.
- Startet vom Startbildschirm ohne Browserleiste und funktioniert auch ohne Internet (offline: Vorschlag).
- Veröffentlicht über GitHub Pages in einem öffentlichen Projekt. Der Code ist öffentlich, deine Fotos und Sicherungen gehören nie hinein. Das GitHub-Konto legst du selbst an.
- Würfeln, Filtern und das Prüfen der Sicherung sind eigene Funktionen ohne Bezug zur Oberfläche und werden mit dem in Node.js eingebauten Testwerkzeug geprüft.
- Bedienbar mit großer Schrift und VoiceOver: beschriftete Knöpfe, ausreichender Kontrast, Farben immer auch mit Namen. Alles Wischbare geht auch per Knopf (Vorschlag).

## Zuerst testen

Drei Annahmen prüfen wir mit einer kleinen Testseite auf deinem iPhone, bevor die eigentliche App entsteht:

1. Bleibt die Transparenz erhalten, wenn du ein freigestelltes Bild auswählst?
2. Sind gespeicherte Bilder nach dem Schließen und erneuten Öffnen vom Startbildschirm noch da?
3. Lässt sich eine Sicherungsdatei ablegen und wieder einlesen?

Klappt etwas davon nicht, passen wir den Entwurf an, bevor wir weiterbauen. Die Testseite geht bereits über GitHub Pages online, so lernst du das Veröffentlichen gleich am Anfang kennen.

## Gemeinsam bauen

- Claude schreibt den Großteil und erklärt nach jedem Schritt in einfachen Worten, was entstanden ist und warum.
- Jeder Schritt ergibt etwas, das du ausprobieren kannst.
- Pro Schritt bekommst du höchstens eine kleine, abgegrenzte Aufgabe, die von Schritt zu Schritt etwas schwerer wird: zuerst Texte und Farben ändern, dann eine Liste wie die Anlässe ergänzen, später kleine Funktionen wie den Filter nach Anlass. Wo es sinnvoll ist, zeigt dir ein vorbereiteter Test, ob sie gelöst ist (Vorschlag).

## Frei für die Umsetzung

Aufteilung der Dateien, Aufbau der Datenbank und der Sicherungsdatei, genaue Farben, Schrift, Abstände und Animationen. Maßgeblich für den Aufbau sind die gezeigten Skizzen in `.superpowers/brainstorm/1483-1798362153/content/`: `startbildschirm.html` (Entwurf B als Start, Entwurf C fürs Kombinieren) und `ablauf.html`.
