# Oberfläche

Stand: 29. Dezember 2026, Neugestaltung „Flutlicht“. Vorbild sind Sportfotografie und die TV-Grafik internationaler Bewerbe: ein großes Bild, wenig Text, eine klare nächste Aktion.

## Gestaltungsregeln

| Element | Regel |
|---|---|
| Farben | Nachtblau und Anthrazit als Grund, Weiß für Schrift, Eisblau für Auswahl und Verweise. Grün, Rot und Gelb nur mit Bedeutung: richtiger Moment, Gefahr, Führung. |
| Gold | nur für Kulm und Skifliegen, Titelkämpfe, Führende und Platz eins. Wer es öfter einsetzt, nimmt ihm die Wirkung. |
| Weiße Fläche | die eine wichtigste Aktion der Seite. Alles andere bleibt dunkel. |
| Form | Schräge von 8 Grad (`--slant`) für Knöpfe, Bilder und Anzeigen. Sie sitzt auf `::before`, die Schrift bleibt gerade. |
| Schrift | Archivo, breit und kursiv für Titel und große Zahlen, gleich breite Ziffern für Zeiten |
| Bild | jede Seite hat ein eigenes Bild aus dem Spiel oder eine lebende 3D-Szene dahinter, keine einfarbigen Karten |
| Touch | Flächen mindestens 44 px, Abstand zu Kamerakerbe und Home-Leiste, Links- und Rechtshänder |
| Bewegung | Einblenden und Verschieben zwischen 0,16 und 0,46 s. Nichts blinkt, nichts muss abgewartet werden. |

Die Werte stehen als Variablen in `src/ui/ui.css`, Menüs und Galerien in `src/ui/shell.css`.

## Aufbau

| Punkt im Hauptmenü | Inhalt |
|---|---|
| Spielen | Galerie aller Spielarten: Karriere, Weltcup, Einzel, Team, Skispringen, Skifliegen, Langlauf, Titelkämpfe, eigene Wettbewerbe, Training, Ranglisten |
| Karriere | neue Karriere oder Übersicht mit Athlet, nächstem Bewerb, Form, Zielen, Kalender |
| Weltcup | Saison mit allen Stationen im Bild, danach Kalender und Wertungen |
| Schneller Wettbewerb | drei Schritte: Ort, Format und Wetter, Athlet und Gegner. Starten geht aus jedem Schritt. |
| Teamwettbewerb | Team, Teamsprint, Mixed |
| Athleten | Liste mit lebendem 3D-Modell; Profil, Werte und Ausrüstung |
| Austragungsorte | Bildergalerie, je Ort Anlage, Loipe, Daten und Quellen mit Kamerafahrt im echten Gelände |
| Statistiken | Bilanz und Bestmarken |
| Einstellungen | Grafik, Steuerung, Ton, Daten |

Training: [TRAINING.md](TRAINING.md). Bedienung im Bewerb: [CONTROLS.md](CONTROLS.md).

## Bausteine

| Baustein | Datei | Verwendung |
|---|---|---|
| Lebende Szene | `ui/home/scene.ts`, `game/Showcase.ts` | Hauptmenü: der eigene Athlet vor der Schanze des nächsten Bewerbs, mit dem Wetter dieses Bewerbs |
| Hintergrundbild | `ui/backdrop/Backdrop.tsx`, `pages.ts` | liegt über der 3D-Szene. Solange es deckt, zeichnet das Spiel die Szene nicht (`director.covered`). |
| Galerie | `ui/gallery/Gallery.tsx` | ein großes Bild mit Text, Eckdaten und Aktionen, darunter schräge Kacheln. Zweiter Druck auf die gewählte Kachel öffnet sie, Pfeiltasten blättern. |
| Ausrüstung | `ui/athletes/Gear.tsx`, `game/gearShots.ts` | acht Nahaufnahmen am lebenden Modell: Gesicht, Helm, Brille, Anzug, Handschuhe, Stöcke, Schuhe, Ski |
| Vor dem Bewerb | `ui/event/Brief.tsx`, `StartList.tsx` | Überblick, Startliste, Strecke und Wachs, Einstellungen. Der eigene Athlet steht vor der Anlage. |
| Saison | `ui/series/` | Stationen, Einstellungen und Bildkalender für Weltcup, Titelkämpfe, eigenes Turnier und Karriere |

Am Telefon im Hochformat zeigt ein Bild im Format 16:9 nur rund 39 Prozent seiner Breite. `SUBJECT` in `Backdrop.tsx` hält deshalb für jede Szene fest, wo die Hauptperson steht, und rückt sie in die Mitte.

## Szenenbilder

18 Szenen und 16 Orte sind Aufnahmen aus dem Spiel, keine gezeichneten oder fremden Bilder. `tools/scenes/shots.json` und `places.json` legen Ort, Wetter, Tageszeit, Personen, Haltung und Kamera fest.

```bash
npm run dev                                 # Fenster 1
node tools/scenes/take.mjs shots            # Fenster 2, oder: places; einzelne Namen anhängen
python3 tools/assets/pack_scenes.py         # 1600 x 900 für den Hintergrund, 480 x 270 für Kacheln
```

Zusammen 3,8 MB. Geladen wird nur das Bild der offenen Seite, dazu die kleinen Kacheln.

## Anzeigen im Bewerb

- Links Rang, Startnummer und die nächsten Gegner, in der Mitte Ausdauer oder Flugbahn, rechts Tempo, Restweg und Zeit. Wind mit Pfeil, grün bei Aufwind und rot bei Rückenwind.
- Die Ergebniskarte misst ihre eigene Größe und meldet sie der Kamera (`Stage.under`). Der Athlet rückt dadurch neben die Karte statt dahinter.
- Ab 1100 × 620 Punkten sind die Anzeigen um 28 Prozent größer. Vorher waren sie am Desktop so klein wie am Telefon.

## Beim Umbau gefunden

- **Tribüne auf der Loipe:** In Ruka stand die Zuschauertribüne des Schanzenauslaufs quer über der Rennrunde, in Trondheim teilweise. Läufer und Kamera fuhren hindurch. Tribünen enden jetzt 9 m vor der Loipe (`longestFree` in `render/world/hill/arena.ts`), beim Springen stehen sie weiter in voller Länge. Über alle Orte gezählt waren nur diese zwei betroffen.
- **Knöpfe ohne Namen:** Auf 667 × 375 Punkten zeigte die untere Menüleiste nur Symbole. Damit fehlte auch Vorleseprogrammen die Bezeichnung.
- **Gekürzte Titel:** „Gundersen: Ort wählen“ schrumpfte dort auf „Gun…“, „Weltmeisterschaft“ brach im Hochformat mitten im Wort um. Lange Wörter gehören bei jeder neuen Seite in 390 × 844 und 667 × 375 geprüft.
- **Löcher im Bild nach dem Wechsel der Grafikstufe:** Die Nachbearbeitung auf Hoch und Ultra schaltet `renderer.autoClear` ab und beim Verwerfen nicht wieder ein. Nach dem Wechsel auf Mittel blieben alte Tiefenwerte stehen, sobald zwei Bilder ohne Pause dazwischen gezeichnet wurden: Schnee und Teile des Athleten fehlten. `Stage.setupPost` stellt den Wert jetzt zurück.
- **Drehen bei offener Ergebniskarte:** Die Karte meldete ihre Lage nur beim Öffnen. Nach dem Drehen des Telefons stand der Athlet am Bildrand. Jetzt misst sie bei jeder neuen Fenstergröße nach.
- **Tastenfeld im schmalen Fenster:** Unter 1000 Punkten Breite überdeckten die Tasten den Hinweistext und das Streckenprofil. Sie sind dort kleiner, unter 830 Punkten entfällt das Profil.
- **Kurzmeldung über der Karte:** „Schanzenrekord“ verdeckte zwei Zeilen der Wertung. Sie steht jetzt neben der Karte, im Hochformat oben.
