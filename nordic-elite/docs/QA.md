# Qualitätssicherung

Stand: 28. Dezember 2026.

## Automatische Tests

| Bereich | Umfang | Ergebnis |
|---|---|---|
| Sprung und Wertung | 12 Tests: Wiederholbarkeit, Wind, Gate, Können, Absprungmoment, Telemark, K-Punkt, Noten, Ausgleich | bestanden |
| Rennen | 9 Tests: Reihenfolge, Startabstände, Energie, Positionswechsel, kein Spielerbonus | bestanden |
| Formate | 19 Tests: alle neun Formate bis zur Endwertung, Abstände, 30/20/10, kein fester Sieger | bestanden |
| Karriere, Saison, Speicher | 13 Tests | bestanden |
| Online-Dienst | 11 Tests: Anmeldung, gefälschte Werte, beschädigte Daten, Rangliste, Turnier, Live-Rennen, Anfragegrenze | bestanden |
| Browser | 11 Abläufe auf 390 x 844, 667 x 375 und 1280 x 720; 28 Läufe, 5 bewusst nur auf passenden Größen | bestanden |

Die Browsertests laufen gegen den fertigen Build und den echten Server: vollständiger Bewerb bis zur Siegerehrung, Karriere mit Neuladen, alle Menüs samt Größe der Bedienflächen, Pause, Touch und Tastatur, Weltrangliste, Live-Rennen mit zwei Spielern.

Zusätzlich geprüft: statische Auslieferung im Unterordner ohne Server, Start bei gesperrtem Browserspeicher.

## Messwerte

| Szene (844 x 390) | Zeichenaufrufe | Dreiecke | Rechenzeit der Spiellogik je Bild |
|---|---|---|---|
| Flug, niedrig / hoch | 44 / 71 | 289.000 / 467.000 | 0,04 ms |
| Rennen mit vollem Feld, niedrig / hoch | 316 / 293 | 458.000 / 647.000 | 0,3 ms |

Bis zum Hauptmenü werden 8,0 MB geladen (Modelle als JSON verpackt, auf dem Server komprimierbar), der Rest folgt bei Bedarf.

## Nicht geprüft

- **Kein echtes iPhone, kein Safari.** Getestet wurde Chromium mit iPhone-Bildschirmgrößen und Touch. Eine Bildrate auf echter Hardware ist nicht gemessen; die Testumgebung hat keine Grafikkarte.
- **Klang nur gemessen, nicht gehört.** Dateien, Pegel, Schleifen und Wiedergabe sind geprüft, der Höreindruck nicht.
- Online-Dienst nur lokal, ohne öffentliche Adresse und ohne Lasttest.
- Volle Distanzen und ganze Karrieren über viele Jahre liefen in der Simulation, nicht von Hand gespielt.
