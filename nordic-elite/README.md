# NORDIC ELITE

Nordische Kombination als 3D-Browserspiel: Skispringen und Langlauf mit aktiver Steuerung, neun Wettkampfformaten, Weltcupsaison, Karriere und Online-Wertung. Spielbar mit Touch (Hoch- und Querformat) und Tastatur.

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

| | Touch | Tastatur |
|---|---|---|
| Losfahren, Absprung, Telemark | große Taste im richtigen Moment | Leertaste |
| Parallele Landung | Taste „Parallel“ | P oder Umschalt |
| Balance im Flug, Lenken in der Loipe | Daumenstick auf der anderen Seite | Pfeiltasten oder WASD |
| Schub im Takt, Abfahrtshocke | große Taste | Leertaste |
| Tempo | Tempoleiste oder Wischen nach oben und unten | 1 bis 4 |
| Bremsen | Taste „Bremse“ | B |
| Pause | Symbol oben rechts | Esc |

Unter Einstellungen, Steuerung lassen sich Tasten verschieben und vergrößern, die Seiten tauschen und Hilfen abschalten.

## Prüfen

```bash
npm run typecheck
npm test                                  # 64 Tests: Simulation, Formate, Karriere, Speicher, Server
npm run build && npm run e2e              # Browsertests gegen Build und echten Server
npm run e2e -- --project=phone-portrait   # nur eine Bildschirmgröße
```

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
- [Oberfläche](docs/UI.md)
- [Assets und Lizenzen](docs/ASSETS.md)
- [Qualitätssicherung](docs/QA.md)
- [Stand und nächste Schritte](docs/ROADMAP.md)
