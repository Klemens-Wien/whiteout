# Grafik

Arbeitsgrundlage des Grafik-Ausbaus vom 28. Dezember 2026. Maßstab sind sechs Referenzbilder des Auftraggebers (nicht im Repository, sie zeigen fremde Marken).

## Wie geprüft wird

Regel 1 in `AGENTS.md` verbietet Bilder ohne sichtbares Fenster. Für diese Aufgabe hat der Auftraggeber am 28. Dezember 2026 eine Ausnahme erlaubt: Chromium mit SwiftShader, ohne Grafikkarte. Diese Bilder zeigen Formen, Farben, Licht und Material. Sie sagen nichts über Bildrate, Texturfilter der echten Grafikkarte und Verhalten auf dem iPhone. Die Regel gilt sonst weiter.

## Audit des Stands vor dem Ausbau

| Bereich | Befund im Bild | Schwere |
|---|---|---|
| Himmel | flächiges Rauschen, keine Wolkenkörper, blass, kaum Unterschied zwischen den Stimmungen | hoch |
| Farbe | Kontrast gering, Anzugrot läuft in eine Fläche ohne Schattierung | hoch |
| Schnee | im Schatten einheitlich blau, Walzrillen kaum sichtbar, Funkeln nur im Gelände | hoch |
| Loipe | Gelände stößt an einer Stelle durch die Loipe, Schneebrocken sind große kantige Körper, Schneestaub besteht aus Scheiben | hoch |
| Wald | zu licht, vier Fichtenformen wiederholen sich, Schnee flächig aufgehellt, kein Unterwuchs | hoch |
| Publikum | Figuren aus dem Athletenmodell mit ausgebreiteten Armen, lückenhaft, keine Mützen und Schals erkennbar | hoch |
| Tribüne | Rückseite als leere Wand, Videowand schwarz mit Schriftzug | mittel |
| Anzüge | glänzen wie Latex, keine Falten | hoch |
| Gesichter | glatte Haut, Haare als Kappe, alle ähnlich | hoch |
| Schanze | Hütten als braune Kästen, Stufen schweben, Holz ohne Struktur | mittel |

## Bibliotheken

Stand der Angaben: npm-Verzeichnis am 28. Dezember 2026.

| Paket | Aufgabe | Letzte Version | Lizenz | Entscheidung |
|---|---|---|---|---|
| `@react-three/fiber` | React-Anbindung | 9.8.2, Oktober 2026 | MIT | im Einsatz |
| `postprocessing` | Bloom, Farbe, Kantenglättung | 6.39.6, November 2026 | Zlib | im Einsatz |
| `@react-three/drei` | Hilfen für React Three Fiber | 10.7.9, September 2026 | MIT | nicht nötig. Wolken, Himmel und Bäume daraus sind einfacher als die eigenen |
| `@react-three/postprocessing` | React-Hülle um `postprocessing` | 3.2.3, Dezember 2026 | MIT | nicht nötig, das Spiel steuert den Bildaufbau direkt |
| `@react-three/rapier` | Physik | 2.2.0, November 2025 | im Verzeichnis nicht angegeben | kein grafischer Nutzen, die Simulation muss berechenbar gleich bleiben |
| `ErikBurdett/whiteout` | Vorlage dieses Forks | siehe AUDIT.md | keine Lizenzdatei | nur gelesen, nichts übernommen |
| `n8ao` | Umgebungsverdeckung | 2.1.2, Dezember 2026 | CC0 1.0 | für Hoch und Ultra |
| `three-good-godrays` | Lichtstrahlen über Schattenkarten | 0.12.2, November 2026 | im Verzeichnis nicht angegeben | nein. Lizenz offen, für das Telefon zu teuer |
| `@takram/three-clouds` | Volumenwolken je Bild | 0.7.6, Mai 2026 | MIT | nein. Rechnet jedes Bild neu und verlangt 3D-Texturen mit mehreren MB. Eigene Lösung rechnet einmal je Bewerb |
| `@dgreenheck/ez-tree` | Baumgenerator | 1.1.0, Januar 2026 | MIT | nein. Laubbäume und Kiefern, keine verschneiten Fichten |
| `@pmndrs/assets` | Himmelsbilder und Texturen | 1.7.0, September 2024 | CC0 1.0 | nein. Feste Himmelsbilder passen nicht zum Sonnenstand der Orte |

Blender 5.3 (Paket `bpy`) und MakeHuman 1.3.2 laufen nur beim Erzeugen der Modelle. Sie werden nicht ausgeliefert.
