# Prüfung des Bestands und Ausbauplan

Ausgangspunkt war die erste fertige Fassung (Commit `e644597`). Verglichen wurde mit drei Fotos: Läuferin im Gegenlicht im verschneiten Wald, Zielstadion der WM 2025 in Trondheim, präparierte Loipe vor Alpengipfeln.

**Zur Methode:** Der Bildvergleich am Anfang lief mit einem Browser ohne Fenster und ohne Grafikkarte. Nach Regel 1 des Repositorys taugt das nicht als Nachweis für Aussehen. Die Befunde unten sind deshalb als Anlass für Änderungen zu lesen. Seit Commit `7698548` wurde nichts mehr so gestartet. Alles, was danach entstand, hat noch niemand im Bild gesehen; es ist in [QA.md](QA.md) einzeln aufgeführt.

## Befunde und was daraus wurde

| Rang | Bereich | Befund | Stand |
|---|---|---|---|
| 1 | Steuerung | Takt der Maschine musste getroffen werden, Tempostufen über Leiste, keine Belegung, kein Gamepad | neu gebaut: eigener Rhythmus, vier Sprungphasen, drei Stufen, Tasten- und Gamepad-Belegung, acht Lektionen ([CONTROLS.md](CONTROLS.md)) |
| 2 | Athleten | ein Anzugschnitt für beide Disziplinen, nur erfundene Namen | 15 nationale Garnituren je Disziplin, 56 echte Athleten mit Quellen, drehbare Ansicht ([ATHLETES.md](ATHLETES.md)) |
| 3 | Orte | sechs erfundene Orte aus Zufallsgelände | neun echte Orte auf gemessenem Gelände, je zwei Szenen ([VENUES.md](VENUES.md)) |
| 4 | Startnummern | eine Nummer, keine Sonderleibchen | Nummern je Teilnehmer, Leibchen für Führende, beste Springer, beste Läufer und Teams |
| 5 | Menüs | Grau, Karriere als einzige große Fläche, keine Vorschau | Marineblau und Weiß, neues Hauptmenü, Orte mit 3D-Vorschau, Karriere-Übersicht |
| 6 | Schnee und Loipe | glatte Flächen, keine Spuren | Skatingspuren, zwei klassische Spuren, Walzenmuster, Schollen am Rand |
| 7 | Wald | kahle Bäume, ein Bild in der Ferne | verschneite Fichten in vier Formen, Dichte aus Karten |
| 8 | Stadion | leere Fläche | Tribüne, Zielturm mit Holzlamellen, Werbebanden, Fahnen, Stangen, Kabinen |
| 9 | Licht und Luft | wenig Tiefe | Sonnenstand nach Ort und Tag, Höhennebel, Gegenlicht im Schneestaub, sichtbarer Atem |
| 10 | Ton | keine Durchsagen | Stadionsprecher über die Sprachausgabe des Geräts, eigener Klang bei hektischen Abstößen |
| 11 | Rennrunden | erst spät geprüft: vier von neun Runden berührten sich selbst, eine führte durch ein Gebäude | behoben, mit Tests abgesichert |

## Bekannte Schwächen im Bild

Mit dem Grafik-Ausbau behoben: eckige Schollen, schmucklose Seitenwände, Haltung im Stand, gezackter Kragen. Der heutige Stand steht in [GRAPHICS.md](GRAPHICS.md).

Weiter offen und nicht neu beurteilt:

- In Ruka steht eine Tribüne des Langlaufstadions vor dem Auslauf der Schanze. (Behoben ist seit dem 29. Dezember 2026 der umgekehrte Fall: Die Tribüne der Schanze stand quer über der Loipe, siehe [UI.md](UI.md).)
- Das Geländemodell von Ramsau ist kleinräumig unruhig.
- Andere Läufer können die Kamera füllen.
- Entfernte Athleten zeigen nur die Grundfarben ihres Anzugs.

## Werkzeuge und Bibliotheken

Bewertet wurden die sechs Repositories des Projekts und die üblichen Bibliotheken. Ergebnis und Gründe stehen in [ARCHITECTURE.md](ARCHITECTURE.md), Abschnitt Entscheidungen. Neu dazugekommen ist keine Laufzeitbibliothek.

## Nächste Prüfungen in dieser Reihenfolge

1. `npm run film` auf einem Rechner mit Grafikkarte: neun Orte, beide Disziplinen, Menüs. Danach die Liste oben abarbeiten.
2. Zehn Minuten auf einem iPhone: Bildrate, Daumenlage, Rhythmusgefühl.
3. Lautstärke des Stadionsprechers gegen Publikum und Wind.
