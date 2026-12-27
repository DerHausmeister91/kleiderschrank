# Neues Aussehen: Entwurf

Stand: 27.12.2026. Status: freigegeben am 27.12.2026.

Punkte mit **(Vorschlag)** hat Claude ergänzt. Farbe und Logo hast du anhand von Bildern gewählt.

## Worum es geht

Die App soll sich an Apples Gestaltungsregeln halten, ein neues Logo bekommen und überall dieselben Farben benutzen. Heute ist das Logo blau, die App weinrot, und Ausgewähltes sieht je nach Stelle anders aus.

## Ziele

- Logo und App gehören sichtbar zusammen.
- Jede Farbe hat genau eine Bedeutung.
- Hell und dunkel, je nach Einstellung des iPhones.

## Nicht dabei

- Neue Funktionen, andere Texte in Meldungen, andere Abläufe
- Änderungen an gespeicherten Teilen, Outfits oder Sicherungen
- Ein eigener Schalter für hell und dunkel

**Misslungen wäre es, wenn** die App bei großer Schrift oder mit VoiceOver schlechter bedienbar ist als vorher oder Daten verloren gehen.

## Geprüfte Wege

| Weg | Vorteil | Nachteil |
|---|---|---|
| **A: vorhandenes CSS umbauen, Farben als Variablen (gewählt)** | Wenige Dateien, bleibt verständlich, Farben an einer Stelle | Jede Ansicht muss einzeln geprüft werden |
| B: fertige Bibliothek im iOS-Stil | Viele fertige Bausteine | Zusatzpaket, fremder Code, widerspricht dem bisherigen Rahmen |
| C: nur Farben und Logo tauschen | Am schnellsten | Leiste, Auswahlknöpfe und Dunkelmodus blieben, wie sie sind |

Farbe: Tannengrün (gewählt) statt Weinrot oder Tintenblau. Logo: Outfit (gewählt) statt Schrank oder Bügel.

## Farben

| Rolle | Hell | Dunkel |
|---|---|---|
| Hauptfarbe | `#1F5B49` | `#8CCDB3` |
| Schrift auf der Hauptfarbe | `#FFFFFF` | `#0E2A20` |
| zarte Hauptfarbe (Nebenknöpfe) | `#E1EBE5` | `#26352F` |
| Hintergrund | `#F3F4F0` | `#0F1211` |
| Flächen (Felder, Auswahlknöpfe) | `#FFFFFF` | `#1D2220` |
| Kacheln hinter Kleidung | `#FFFFFF` | `#D5DAD5` |
| Schrift | `#1B1F1D` | `#F1F4F2` |
| leise Schrift | `#666D68` | `#9BA5A0` |

- Die Hauptfarbe steht nur für Hauptknöpfe, Links und Ausgewähltes.
- Rot steht nur für Fehler und Löschen, im Dunkeln etwas heller **(Vorschlag)**.
- Kacheln hinter Kleidung bleiben im Dunkeln hell, sonst verschwindet Schwarz. Schrift darauf ist immer dunkel.
- Jede Schrift erreicht mindestens 4,5:1 Kontrast.
- Die Farbpunkte der Kleidung behalten ihre Werte.

## Logo

Weißes Oberteil über hellgrüner Hose (`#BFE0D0`) auf grünem Verlauf (`#2C7A62` nach `#164638`). Es ersetzt `icon.svg`, `icon-180.png` und `icon-512.png`. Die Ecken rundet das iPhone selbst ab.

## Was sich in der App ändert

- **Titel:** groß und fett, wächst weiter mit der eingestellten Schriftgröße.
- **Untere Leiste:** Symbol über dem Wort, für Outfits (Shirt), Schrank (Türen) und Hinzufügen (Plus).
- **Auswahlknöpfe:** gefüllt statt mit Kreis und Rahmen. Ausgewähltes trägt zusätzlich ein Häkchen, damit es nicht nur an der Farbe hängt **(Vorschlag)**.
- **Zweiteilig/Kleid:** ein zusammenhängender Umschalter.
- **Kombinieren:** Schloss statt „Festhalten“, offen oder geschlossen, mindestens 44 mal 44 Punkte. VoiceOver liest weiter „Oberteil festhalten“. „Würfeln“ steht rechts, „Speichern“ links. „Zurück“ steht links über dem Titel und heißt „Outfits“. Beim Speichern führt es zum Kombinieren und heißt auch so **(Vorschlag)**.
- **Teil- und Outfit-Details:** öffnen sich als Blatt von unten. Ein sichtbarer Knopf zum Schließen bleibt, Wischen zum Schließen gibt es nicht **(Vorschlag)**.
- **Löschen:** rote Schrift, die Rückfrage bleibt. Auch „Ersetzen“ beim Einlesen einer Sicherung ist rot, weil es den ganzen Inhalt löscht **(Vorschlag)**.
- **Bewegung:** nur das Blatt von unten. Bei „Bewegung reduzieren“ erscheint es sofort **(Vorschlag)**.

## Fertig, wenn

- alle Bereiche in hell und dunkel geprüft sind, auch mit sehr großer Schrift und auf einem schmalen Bildschirm,
- die vorhandenen Tests weiter durchlaufen,
- die App auch ohne Internet mit neuem Aussehen startet,
- du sie auf deinem iPhone angesehen hast.

## Nach dem Veröffentlichen

Aussehen und Farben kommen von selbst auf dein iPhone. Das Logo zeigt es eventuell erst, wenn du die App neu auf den Startbildschirm legst. **Vorher unbedingt eine Sicherung speichern**, denn beim Entfernen der App können die Daten verloren gehen.

## Frei für die Umsetzung

Genaue Abstände, Rundungen, Strichstärken der Symbole und Aufteilung im Code. Nach jedem Schritt erklärt Claude kurz, was entstanden ist. Deine kleine Aufgabe dazu: eine Farbvariable selbst ändern und die Wirkung ansehen **(Vorschlag)**.
