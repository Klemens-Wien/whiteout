# Oberfläche

Vorbild ist die TV-Grafik im Wintersport: ruhige Flächen, harte Kanten, große Zahlen.

| Element | Regel |
|---|---|
| Farben | Marineblau als Grund (`#0a1424`, Flächen `#101e33` und `#1a2c47`), Weiß für Schrift und die eine wichtigste Aktion, Eisblau `#7db8ec` für Verweise und Auswahl. Grün, Rot und Gelb nur mit Bedeutung: richtiger Moment, Gefahr, Führung. Medaillen in Gold, Silber und Bronze. |
| Schrift | Archivo, breit für Zahlen und Titel, gleich breite Ziffern für Zeiten |
| Wettkampf | links Rang und Nachbarn, Mitte Streckenprofil, rechts Zeit. Nur Werte, die gerade eine Entscheidung tragen. |
| Touch | Bedienflächen mindestens 44 px, Abstand zu Kamerakerbe und Home-Leiste, Links- und Rechtshänder |
| Hochformat | Bild rückt nach oben, die Tasten bekommen den unteren Teil |

## Aufbau

| Punkt im Hauptmenü | Inhalt |
|---|---|
| Spielen | Fortsetzen, alle Spielarten, Training, Lektionen, Ranglisten |
| Karriere | neue Karriere oder Übersicht mit Athlet, nächstem Bewerb, Form, Zielen |
| Weltcup | Saison mit Kalender und Wertungen |
| Schneller Bewerb | drei Schritte: Ort und Schanze, Format und Wetter, Athlet und Gegner. Die Fußleiste fasst die Wahl zusammen, starten geht aus jedem Schritt. |
| Athleten | aktiv, ehemalig, erfunden; Filter; drehbares Modell in beiden Outfits |
| Training (unter Spielen) | Sprungtraining, Langlauftraining, Trainingsbuch, Bestenjagd, Wochenaufgabe ([TRAINING.md](TRAINING.md)) |
| Orte | Bildkarten aller Orte, Filter nach Schanzengröße; je Ort Schanze, Langlauf, Daten und Quellen mit Kamerafahrt im echten Gelände |
| Statistiken | Bestwerte und Verlauf |
| Einstellungen | Grafik, Steuerung, Ton, Daten |

## Auswahl

Seit 29. Dezember 2026 wählt man nach Bildern statt nach Namenslisten. Dieselben Bausteine (`src/ui/select/`) stehen in Schnellem Bewerb, Training, Orten und eigenen Turnieren.

- **Ort:** Aufnahme der Anlage aus dem Spiel, Flagge, Hillsize. Filter für Skifliegen, Großschanze und Normalschanze. Am Telefon wischt man seitwärts, am Desktop stehen alle 16 Orte zugleich da.
- **Schanze:** Längsschnitt aus denselben Maßen, aus denen das Spiel die Schanze baut. Alle Schanzen haben einen Maßstab, der Kulm ist also auch im Bild größer. K-Punkt blau, Hillsize rot.
- **Format:** Skizze des Ablaufs, etwa zwei Springer, dann ein Läufer, dazu die Distanz, die an diesem Ort wirklich gelaufen wird.
- **Wetter:** ein Zeichen je Wetterlage.
- Der Kulm steht als eigenes Bild oben auf der Seite „Spielen“ und füllt den Schnellen Bewerb mit dem Format der Premiere.

Hinter dem Hauptmenü steht der eigene Athlet am nächsten Weltcuport. Seiten mit 3D-Vorschau belegen nur die linke Hälfte; während ein Ort lädt, bleibt die Seite bedienbar.

Springen und Langlauf haben eigene Tastenanordnungen, beide lassen sich in den Einstellungen verschieben. Einzelheiten: [CONTROLS.md](CONTROLS.md).
