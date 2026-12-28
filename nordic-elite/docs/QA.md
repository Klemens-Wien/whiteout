# Qualitätssicherung

Stand: 28. Dezember 2026.

## Automatische Tests

`npm test`: 122 Tests, alle bestanden.

| Bereich | Umfang |
|---|---|
| Sprung und Wertung | 12 Tests: Wiederholbarkeit, Wind, Gate, Können, Absprungmoment, Telemark, K-Punkt, Noten, Ausgleich |
| Rennen | 9 Tests: Reihenfolge, Startabstände, Energie, Positionswechsel, kein Spielerbonus |
| Steuerung | 20 Tests: eigener Rhythmus, kein Vorteil durch Hämmern, Stufen, Absprung und Landung, Tastenbelegung ohne Doppelte, Gamepad-Stick, Touch-Anordnung auf kleinen Bildschirmen, Aufzeichnung, acht Lektionen |
| Formate | 19 Tests: alle neun Formate bis zur Endwertung, Abstände, 30/20/10, kein fester Sieger |
| Karriere, Saison, Speicher | 13 Tests |
| Athleten | 9 Tests: Quelle und Erfolg bei jeder echten Person, belegte oder als Annahme markierte Geburtsjahre, eindeutige Namen, aktive im Feld, ehemalige nicht |
| Orte | 8 Tests: alle neun Orte, zwei Gelände, Quellen, K-Punkt und Hillsize im gebauten Profil, Rundenform, Querungen, Kalender, Wetter |
| Seiten | 21 Tests: jede Menüseite öffnet sich, jeder Eintrag des Hauptmenüs führt hin und zurück, jeder Knopf wird einmal gedrückt, alle neun Formate laufen von der Einweisung über die Tabellen bis zur Siegerehrung, Kartenquellen stehen an jedem Ort |
| Online-Dienst | 11 Tests: Anmeldung, gefälschte Werte, beschädigte Daten, Rangliste, Turnier, Live-Rennen, Anfragegrenze |

Die Seitentests bauen nur den Aufbau der Oberfläche nach (happy-dom), ohne Browser, Bild und 3D-Szene. Sie finden Abstürze und tote Verweise, keine Darstellungsfehler. Knöpfe, die eine 3D-Szene starten, sind davon ausgenommen.

`npm run build` läuft ohne Fehler. `tools/check-shaders.ts` übersetzt die neuen Partikel-Shader ohne Fehler; das sagt nichts über ihr Aussehen.

## Offen: alles, was man sehen, hören oder fühlen muss

Die Entwicklungsumgebung hat weder Bildschirm noch Grafikkarte. Bilder ohne sichtbares Browserfenster gelten in diesem Repository nicht als Nachweis (Regel 1 in `AGENTS.md`). Deshalb ist Folgendes **gebaut, übersetzt und in der Logik getestet, aber von niemandem gesehen**:

- Hauptmenü, Spielen-Seite, Orte mit 3D-Vorschau, Karriere-Übersicht
- Touch-Flächen und Anzeigen der neuen Steuerung, alle acht Lektionen als Ganzes
- Kameras für die Ortsvorschau, Fahnen bei der Siegerehrung
- sichtbarer Atem und Gegenlicht im Schneestaub
- die korrigierten Rennrunden in Trondheim, Val di Fiemme, Ruka, Ramsau und Lake Placid

Ebenfalls offen:

- **Browsertests:** An Menüs und Steuerung angepasst und auf sichtbare Fenster umgestellt, seither nicht gelaufen. Der letzte vollständige Lauf (28 bestanden, 5 ausgelassen) gehört zur ersten Fassung und lief ohne Fenster.
- **Kein echtes iPhone, kein Safari, kein echtes Gamepad.**
- **Klang nur gemessen, nicht gehört.** Beim Stadionsprecher hängt die Stimme vom Gerät ab.
- **Spielgefühl:** Die Vergleichswerte der drei Steuerungen stammen von simulierten Spielern, nicht von Menschen.
- Online-Dienst nur lokal, ohne öffentliche Adresse und ohne Lasttest.

## So wird es nachgeholt

Auf einem Rechner mit Grafikkarte:

```bash
npm install
npm run dev                     # Fenster 1
npm run film                    # Fenster 2: Bilder und Video nach wip/film/
npm run build && npm run e2e    # Browsertests mit sichtbarem Fenster
```

`npm run film` bricht ab, wenn der Browser nur in Software zeichnet.

## Messwerte

Steuerung, neun Orte und Saisonverläufe: Zahlen in [CONTROLS.md](CONTROLS.md), [VENUES.md](VENUES.md) und in den Ausgaben von `tools/control-lab.ts`, `npm run balance real` und `tools/probe-season.ts`.

Umfang des Builds: 18 MB in 101 Dateien, davon 1,9 MB Programm (590 KB komprimiert) und 4,9 MB Gelände. Je Ort wird nur das eigene Gelände geladen, je Rennen nur die Anzüge der Teilnehmer.

Dreiecke und Zeichenaufrufe der neun Orte (530.000 bis 643.000 und 22 bis 59) wurden ohne sichtbares Fenster gezählt. Die Zahlen hängen nicht vom Grafiktreiber ab. Bildraten sind nicht gemessen.
