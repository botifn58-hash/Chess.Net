# Chess.Net

Eine Schach-Web-App, in der du gegen 30 lokale Bot-Spielstufen antreten kannst. Das Projekt verwendet keine externen JavaScript-Laufzeit-Abhängigkeiten.

## Starten

Im Projektverzeichnis einen lokalen Webserver starten, zum Beispiel:

```sh
python3 -m http.server 8000
```

Dann <http://localhost:8000> im Browser öffnen. Ein Webserver ist erforderlich, damit der Bot-Web-Worker geladen werden kann.

## Spielen

- Wähle einen von 30 Bots (600 bis 2920 Elo, in 80er-Schritten) und deine Farbe.
- Klicke eine Figur und dann ein markiertes Zielfeld, um einen legalen Zug auszuführen.
- „Letzten Zug zurücknehmen“ nimmt deinen und, falls vorhanden, den letzten Bot-Zug zurück.
- Das Brett lässt sich drehen; Rochade, en passant, Bauernumwandlung, Schachmatt, Patt sowie Remis durch 50-Züge-Regel, dreifache Wiederholung oder unzureichendes Material werden unterstützt.

Die Elo-Stufen sind geschätzte Schwierigkeitsprofile des eingebauten Such-Bots. Sie sind nicht durch Turnierpartien kalibriert und daher keine offiziellen Ratings.

## Tests

```sh
node --test
```
