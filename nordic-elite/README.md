# NORDIC ELITE

Nordische Kombination als 3D-Browserspiel: Skispringen und Langlauf mit aktiver Steuerung an zehn echten Weltcuporten samt Skifliegen am Kulm, neun Formate der Kombination, dazu reines Skispringen und Langlauf, Training mit Auswertung, Weltcupsaison, Karriere und Online-Wertung. Spielbar mit Touch (Hoch- und Querformat), Tastatur und Gamepad.

Das Spiel nennt echte Athleten und Orte mit Quellen. Aussehen, Spielstärken und Ergebnisse sind erfunden, eine Zustimmung der Athleten oder Verbände liegt nicht vor ([Assets und Lizenzen](docs/ASSETS.md)).

## Starten

Voraussetzung: Node 22 oder neuer.

```bash
npm install
npm run dev        # Entwicklung: http://localhost:5190
npm run build      # prüft die Typen und baut nach dist/
npm run server     # Spiel aus dist/ und Online-Dienst: http://localhost:8787
```

Ohne Server funktioniert alles außer Weltrangliste, fremden Geistern, Freundesturnieren und Live-Rennen. `dist/` lässt sich auf jedem statischen Webspace ablegen, auch in einem Unterordner.

## Steuerung

| | Touch | Tastatur | Gamepad |
|---|---|---|---|
| Lenken, Gleichgewicht | Stick links | Pfeiltasten oder WASD | linker Stick |
| Stockeinsatz im Takt | große Taste rechts | Leertaste | A oder rechter Trigger |
| Beschleunigen, bergab Hocke | Taste „Beschleunigen“ (rastet ein) | Pfeil hoch oder W | RB |
| Sprint | Taste „Sprint“ (rastet ein) | linke Umschalttaste oder K | X |
| Enge Kurve umtreten | Taste „Kurve“ halten | F oder J | LB |
| Anlauf halten, an der Kante loslassen, Telemark | große Taste rechts | Leertaste | A oder rechter Trigger |
| Parallele Landung | Taste „Parallel“ | linke Umschalttaste oder P | B |
| Bremsen | linker Daumen nach unten | Pfeil runter oder S | B oder linker Trigger |
| Kamera | Kamerasymbol | C | Y |
| Pause | Symbol oben rechts | Esc | Menü |

Unter Einstellungen, Steuerung: Stufe (Einfach, Standard, Profi), Tasten- und Gamepad-Belegung, Seitentausch, Größe und Lage der Touch-Flächen. Neun Lektionen gibt es unter Spielen, „Steuerung üben“. Hintergründe: [Steuerung](docs/CONTROLS.md).

## Prüfen

```bash
npm run typecheck
npm test                                  # 181 Tests: Simulation, Steuerung, Orte, Athleten, Formate, Karriere, Seiten, Modelle, Server
npm run build && npm run e2e              # Browsertests gegen Build und echten Server
npm run e2e -- --project=phone-portrait   # nur eine Bildschirmgröße
npm run film                              # Bilder und Video aus dem laufenden Spiel (npm run dev muss laufen)
```

Browsertests und `film` öffnen ein sichtbares Fenster und brauchen eine Grafikkarte. Was davon noch aussteht, steht in der [Qualitätssicherung](docs/QA.md).

## Online-Dienst betreiben

`npm run server` liefert `dist/` und die Schnittstelle unter `/api` aus. Daten liegen in einer SQLite-Datei.

| Variable | Bedeutung | Standard |
|---|---|---|
| `PORT` | Port | 8787 |
| `DB_FILE` | Datenbankdatei | `data/nordic.db` |
| `TRUST_PROXY` | `1`, wenn ein eigener Proxy davor die Absenderadresse setzt | aus |

Für den öffentlichen Betrieb gehört ein Proxy mit HTTPS davor. Er darf die Antworten unter `/api/rooms/` nicht puffern, sonst stocken Live-Rennen. Live-Räume liegen im Arbeitsspeicher eines Prozesses; mehrere Instanzen bräuchten einen gemeinsamen Speicher dafür.

## Dokumentation

- [Game Design](docs/GDD.md)
- [Architektur](docs/ARCHITECTURE.md)
- [Regeln und Quellen](docs/RULES.md)
- [Weltcuporte und Kartendaten](docs/VENUES.md)
- [Athleten, Anzüge, Startnummern](docs/ATHLETES.md)
- [Steuerung](docs/CONTROLS.md)
- [Oberfläche](docs/UI.md)
- [Grafik](docs/GRAPHICS.md)
- [Prüfung des Bestands und Ausbauplan](docs/AUDIT.md)
- [Assets und Lizenzen](docs/ASSETS.md)
- [Qualitätssicherung](docs/QA.md)
- [Stand und nächste Schritte](docs/ROADMAP.md)
