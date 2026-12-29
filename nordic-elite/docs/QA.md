# Qualitätssicherung

Stand: 29. Dezember 2026.

## Automatische Tests

`npm test`: 181 Tests, alle bestanden.

| Bereich | Umfang |
|---|---|
| Sprung und Wertung | 12 Tests: Wiederholbarkeit, Wind, Gate, Können, Absprungmoment, Telemark, K-Punkt, Noten, Ausgleich |
| Rennen | 9 Tests: Reihenfolge, Startabstände, Energie, Positionswechsel, kein Spielerbonus |
| Steuerung | 20 Tests: eigener Rhythmus, kein Vorteil durch Hämmern, Stufen, Absprung und Landung, Tastenbelegung ohne Doppelte, Gamepad-Stick, Touch-Anordnung auf kleinen Bildschirmen, Aufzeichnung, neun Lektionen |
| Stockeinsatz | 14 Tests: Takt, Hämmern, Reserve, Kurventechnik, Einrasten von „Beschleunigen“ und „Sprint“, Aufzeichnung, Übernahme alter Einstellungen, Lektionen |
| Formate | 24 Tests: alle elf Formate bis zur Endwertung, Abstände, 30/20/10, kein fester Sieger, Skispringen ohne Rennen, Langlauf ohne Sprung |
| Tribünen | 3 Tests: enden vor einer querenden Loipe und behalten das längere Stück |
| Karriere, Saison, Speicher | 13 Tests |
| Athleten | 9 Tests: Quelle und Erfolg bei jeder echten Person, belegte oder als Annahme markierte Geburtsjahre, eindeutige Namen, aktive im Feld, ehemalige nicht |
| Orte | 8 Tests: alle zehn echten Orte, zwei Gelände, Quellen, K-Punkt und Hillsize im gebauten Profil, Rundenform, Querungen, Kalender, Wetter |
| Kulm und Skifliegen | 6 Tests: Aufsprung nach dem Zertifikat, 120 Punkte und 1,2 je Meter, Weiten eines ganzen Felds im Bereich der Premiere, sechs Runden über 7,5 km, Loipe und Aufsprung getrennt, Quellen und Abweichungen genannt |
| Training | 13 Tests: Trainer landet auf jeder Schanze mit Telemark, Auswertung ordnet eingebaute Fehler richtig zu, Übergabe je Schwerpunkt, gleicher und neuer Wind, Gate, jeder Abschnitt jeder Runde, müde Beine, Weltklasseläufer, Kulm im Kalender, alte Spielstände |
| Seiten | 23 Tests: jede Menüseite öffnet sich, jeder Eintrag des Hauptmenüs führt hin und zurück, jede Kachel der Spielauswahl lässt sich wählen und führt weiter, jeder Knopf wird einmal gedrückt, alle elf Formate laufen von der Einweisung über die Tabellen bis zur Siegerehrung, Kartenquellen stehen an jedem Ort |
| Online-Dienst | 11 Tests: Anmeldung, gefälschte Werte, beschädigte Daten, Rangliste, Turnier, Live-Rennen, Anfragegrenze |
| Bildausschnitt am Telefon | 3 Tests: Proportionen bleiben in Hoch- und Querformat erhalten |
| Boden | 1 Test: Höhe für Figuren und Pflanzen stimmt mit dem gezeichneten Netz überein |
| Wetter und lebendige Umgebung | 8 Tests: sichtbarer und gespürter Wind sind gleich, Schneesturm ist langsamer, Warteplätze beim Verfolgungsstart ohne Überschneidung und Seitenwechsel, Fernsehkameras ohne Ruck, Waldbestände verschiedenen Alters |
| Gepackte Modelle | 4 Tests: Athletin, Athlet, Publikum und Baum kommen nach dem Packen gleich zurück |

Die Seitentests bauen nur den Aufbau der Oberfläche nach (happy-dom), ohne Browser, Bild und 3D-Szene. Sie finden Abstürze und tote Verweise, keine Darstellungsfehler. Knöpfe, die eine 3D-Szene starten, sind davon ausgenommen.

`npm run build` läuft ohne Fehler. `tools/check-shaders.ts` übersetzt die neuen Partikel-Shader ohne Fehler; das sagt nichts über ihr Aussehen.

## Bilder ohne Grafikkarte

Für den Grafik-Ausbau hat der Auftraggeber am 28. Dezember 2026 Bilder ohne sichtbares Fenster erlaubt ([GRAPHICS.md](GRAPHICS.md)). Damit wurde am fertigen Build geprüft:

- ein ganzer Bewerb vom Hauptmenü über Sprung und Rennen bis zur Siegerehrung auf Niedrig und Mittel, Sprung und Rennen auf Hoch, ein Rennen auf Ultra, ohne Fehlermeldung
- Hauptmenü, Sprung, Rennen und Siegerehrung in den Maßen eines iPhone 14 Pro, hoch und quer
- die Entlastung für langsame Geräte: greift bei 50 ms je Bild, Schatten jedes zweite Bild
- nach dem Umbau von Schanzen und Steuerung noch einmal: ganze Bewerbe in Ruka, Val di Fiemme und Lillehammer, Sprung und Rennen in Seefeld auf Hoch, ohne Fehlermeldung
- alle neun echten Anlagen von Auslauf, Turm und Hang aus; die neue Bedienung auf sechs Bildschirmgrößen und für Linkshänder

- nach der zweiten Grafikrunde: Sprung, Rennen und Siegerehrung an allen 15 Orten, zusammen alle zehn Wetterlagen, 12 Bewerbe auf Niedrig und 4 auf Mittel, ohne Fehlermeldung und ohne ausgebrannte Flächen (höchstens 3 % der Bildpunkte rein weiß)
- nach Kulm, Auswahl und Training: neue Seiten hoch, quer und am Desktop; am Kulm Turm, Anlauf, Kante, Flug, Auslauf und Runde; Trainingseinheiten in Ramsau, Ruka und am Kulm, über die echten Knöpfe gespielt
- am fertigen Build: Sprung, Rennen und Siegerehrung am Kulm bei Sonne, Nacht, Sturm und Nebel, dazu Ramsau, Ruka und Oberstdorf, auf Niedrig und Mittel, ohne Fehlermeldung
- der Ton des laufenden Spiels, aufgezeichnet und gemessen: Pegel, Frequenzbereiche, kein Übersteuern
- nach der Neugestaltung der Oberfläche: alle Menüseiten in 390 × 844, 844 × 390 und 1440 × 900, die wichtigsten auch in 667 × 375; ganze Bewerbe in Trondheim, Oberstdorf und Ramsau mit Ladebild, Einweisung, Sprung, Ergebniskarte, Tabelle, Rennen, Pause und Siegerehrung, ohne Fehlermeldung. Was dabei auffiel und behoben ist, steht in [UI.md](UI.md).

Gefunden und behoben: gestauchtes Bild am Telefon, Podest hinter der Tabelle, Anzeige vor dem eigenen Läufer, überlappende Zeitfelder, Flutlichtmast im Aufsprunghang, unsichtbarer ferner Schneefall, Fernsehkamera am Absprung hinter der Wand des Schanzentischs (auf allen Schanzen).

Das ist kein Ersatz für eine Abnahme am Gerät.

## Offen

- **Bildrate:** auf keinem Gerät gemessen, auch nicht auf dem iPhone.
- Karriere-Übersicht und alle neun Lektionen hat seit dem Grafik-Ausbau niemand als Ganzes angesehen.
- Ruka, Trondheim, Val di Fiemme und Lake Placid: Rennrunden nur stichprobenweise im Bild.

- **Browsertests:** An die neuen Seiten angepasst und am 29. Dezember 2026 gelaufen, ohne Fenster und ohne Grafikkarte: 34 bestanden, 5 für einzelne Größen ausgelassen. Dabei hatte jeder Klick 25 statt 8 Sekunden Zeit und jeder Test 240 Sekunden, weil das erste Bild einer Szene ohne Grafikkarte bis zu 14 Sekunden braucht. Mit den kürzeren Zeiten aus `playwright.config.ts` und sichtbarem Fenster (`npm run e2e`) steht der Lauf noch aus.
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

Steuerung, Orte und Saisonverläufe: Zahlen in [CONTROLS.md](CONTROLS.md), [VENUES.md](VENUES.md) und in den Ausgaben von `tools/control-lab.ts`, `npm run balance real` und `tools/probe-season.ts`.

Umfang des Builds: 25 MB in 201 Dateien, davon 2,4 MB Programm, 5,1 MB Gelände und 3,8 MB Szenenbilder. Je Ort wird nur das eigene Gelände geladen, je Rennen nur die Anzüge der Teilnehmer, je Menüseite nur das eigene Bild mit den kleinen Kacheln.

Dreiecke, Zeichenaufrufe und Grafikspeicher je Stufe: [GRAPHICS.md](GRAPHICS.md). Bildraten sind nicht gemessen.
