# Grafik

Arbeitsgrundlage des Grafik-Ausbaus vom 28. Dezember 2026. Maßstab sind sechs Referenzbilder des Auftraggebers (nicht im Repository, sie zeigen fremde Marken).

## Wie geprüft wird

Regel 1 in `AGENTS.md` verbietet Bilder ohne sichtbares Fenster. Für diese Aufgabe hat der Auftraggeber am 28. Dezember 2026 eine Ausnahme erlaubt: Chromium mit SwiftShader, ohne Grafikkarte. Diese Bilder zeigen Formen, Farben, Licht und Material. Sie sagen nichts über Bildrate, Texturfilter der echten Grafikkarte und Verhalten auf dem iPhone. Die Regel gilt sonst weiter.

## Audit des Stands vor dem Ausbau und was daraus wurde

| Bereich | Befund im Bild | Jetzt | Datei |
|---|---|---|---|
| Himmel | flächiges Rauschen, keine Wolkenkörper, kaum Unterschied zwischen den Stimmungen | Volumenwolken, einmal je Bewerb berechnet; sieben Stimmungen: Sonne, Wolken, Schneefall, leichter Schneefall, Nebel, Dämmerung mit Flutlicht, Nacht | `world/sky/`, `world/atmosphere.ts` |
| Luft | wenig Tiefe | Dunst nach Entfernung und Höhe, Talnebel | `world/air.ts` |
| Farbe | Kontrast gering, Anzugrot ohne Schattierung | eigene Tonkurve für alle Stufen | `grade.ts` |
| Schnee | im Schatten einheitlich blau, Rillen kaum sichtbar | weiche Schattenkanten, Glanz und Glitzern, Walzrillen, ausgefahrene Spuren, Skatingabdrücke, Fußspuren am Publikum | `world/snow.ts`, `groomed*.ts`, `ground.ts` |
| Loipe | Gelände stößt durch, kantige Brocken | Gelände liegt überall darunter, runde Schollen | `world/terrain.ts` |
| Wald | licht, vier Formen, kein Unterwuchs | 16 Pflanzen mit Schnee auf den Ästen, Auswahl je Region, Jungwuchs, Büsche, Felsen; ferne Bergwälder als Reihen von Fichten | `world/forest.ts`, `planting.ts`, `plants.ts`, `rocks.ts`, `ground.ts` |
| Publikum | Athletenmodell mit ausgebreiteten Armen | eigene Figuren mit Winterjacken, Mützen, Schals; nah als Modell, fern als Bild; Fahnen, Jubel in Gruppen | `world/people.ts` |
| Tribüne, Turm | leere Rückwand, schwarze Videowand | Fassade mit Fenstern und Treppen, Holzturm, Gittermasten; Videowand mit Ergebnissen, auf Hoch und Ultra mit Livebild | `world/facades.ts`, `videoWall.ts`, `game/boards.ts` |
| Anzüge | glänzen wie Latex, keine Falten | Falten aus einer Stoffberechnung, eigene Oberfläche für Sprung und Langlauf, Leibchen als Stoff | `athlete/materials.ts` |
| Gesichter | glatt, Haare als Kappe, alle ähnlich | acht gemischte Kopfformen, Poren, Brauen, Bart, Haarsträhnen, Hände mit Fingern | `athlete/AthleteModel.ts` |
| Schanze | braune Kästen, Stufen schweben, alle Orte gleich gebaut | je Ort eigene Anlage nach Fotos: Anlaufturm, Richterturm, Stützen, Lift, Banden, Masten ([VENUES.md](VENUES.md)); Eisspur, Tisch mit Tragwerk, Fangnetze, Treppen, Trainertribüne, Ampel, Weitentafeln | `world/hill/`, `HillModel.ts`, `structure.ts` |
| Schneestaub, Schneefall | Scheiben, kaum sichtbar | Staub mit Körnung, Flocken in drei Entfernungen | `world/particles.ts`, `weather.ts` |
| Kamera | Schwenks ohne Tiefe | Schärfentiefe, Zieleinlauf in Zeitlupe, Siegerehrung mit Schnitten auf die drei Gesichter | `post.ts`, `game/showShots.ts` |

`post.ts` läuft nur auf Hoch und Ultra: Umgebungsverdeckung, Lichtstrahlen, Schärfentiefe, Bloom, Vignette, Kantenglättung.

## Grafikstufen

Telefone starten auf Mittel. Die Auflösung folgt in jeder Stufe der Bildzeit (bis 55 %). Bleibt ein Gerät auch dann über 24 ms, zeigt es weniger Athleten in voller Genauigkeit und rechnet Schatten nur jedes zweite Bild (`Stage.relief`).

Gezählt mit `tools/count-load.mjs` am fertigen Build, Startphase eines Rennens mit vollem Feld. Das ist der teuerste Augenblick.

| Stufe | Ort | Dreiecke | Zeichenaufrufe | Texturen | Bildspeicher |
|---|---|---|---|---|---|
| Niedrig | Ramsau | 0,89 Mio. | 141 | 125 MB | 9 MB (640 × 360) |
| Mittel | Ramsau | 1,75 Mio. | 221 | 157 MB | 23 MB (844 × 390) |
| Hoch | Seefeld | 2,68 Mio. | 319 | 287 MB | 133 MB (560 × 315) |
| Ultra | Ruka | 4,16 Mio. | 422 | 449 MB | 191 MB (320 × 180) |

Diese Zählung lief ohne sichtbares Fenster; Dreiecke und Aufrufe hängen nicht vom Treiber ab. Der Bildspeicher wächst mit der Auflösung. **Bildraten sind auf keinem Gerät gemessen.**

### Was die Athleten kosteten

Vor der letzten Runde brauchte das Startfeld auf Mittel 2,33 Mio. Dreiecke, 559 Aufrufe und 238 MB. Ursachen und Lösungen:

- Jeder Athlet zeichnete sein volles Modell ein zweites Mal in den Schatten, dazu Ski und Stöcke einzeln. Jetzt wirft ein leichter Körper samt Ski und Stöcken den Schatten (`athlete/far.ts`): 134 Aufrufe wurden 30.
- Der Schattenkörper ist 7 mm nach innen versetzt, sonst entstehen Flecken auf dem genaueren Modell.
- Entfernte Athleten sind ein einziges Netz samt Ski und Stöcken.
- 22 Leibchen mit 2048 × 512 Punkten belegten 117 MB. Auf Niedrig und Mittel halbe Kantenlänge.
- Höchstens 4, 8, 16 oder 30 Athleten zeigen gleichzeitig alle Einzelheiten.

### Kleinere Modelle

Der Build speichert Positionen in 16 Bit und packt die Modelle (`tools/packModel.ts`, zurück mit `src/render/unpackModel.ts`). Abweichung bei Athleten höchstens 0,03 mm, `tests/models.test.ts` prüft das. Beide Athletenmodelle zusammen: 6,7 MB vorher, 2,5 MB jetzt.

## Fallen, die Zeit gekostet haben

- `PerspectiveCamera.setViewOffset(breite, höhe, …)` setzt auch das Seitenverhältnis der Kamera. Mit den Werten 1000 × 1000 war das Bild am Telefon gestaucht, sobald es für die Daumen nach oben rückte. Immer die echte Bildgröße übergeben (`tests/camera.test.ts`).
- `abs(position.y)` im Vertex-Shader ist auf einem Zylinder ohne Zwischenringe überall gleich 1. Der Betrag gehört in den Fragment-Shader. Der ferne Schneefall war deshalb unsichtbar.
- Eigene Shader brauchen `tonemapping_fragment` und `colorspace_fragment`, sonst passen Farbe und Helligkeit nicht zur Szene.
- Nachleuchten der Haut an der Schattengrenze muss sich nach der Stärke der Lampe richten. Mit festen Grenzwerten wurden Gesichter im Flutlicht rot.
- Fels zeigt sich ab einer Neigung mit Zufallsanteil. Ein 35° steiler Schanzenhang liegt knapp darunter und bekam dunkle Schlieren im Schnee. Nahe der Anlage ist die Schwelle jetzt höher (`vSurf.z` in `ground.ts`).
- Muster für ferne Wälder dürfen keine festen Höhenreihen haben, sonst erscheinen Höhenlinien. Die Spalten zu versetzen half nur vom Boden aus; vom Anlaufturm waren die Linien wieder da. Das Muster liegt jetzt in Winkeln um einen festen Punkt 140 m über der Anlage.
- Die berechnete Geländehöhe weicht zwischen den Netzpunkten bis zu 0,3 m vom gezeichneten Schnee ab. Zuschauer, Pflanzen und Steine schwebten deshalb. Was im Schnee steht, fragt `ground` aus `world/terrain.ts` (`tests/ground.test.ts`).
- Beim Vereinfachen von Figuren jedes Körperteil einzeln und in der Grundhaltung behandeln. In einer Pose, in der sich Hände und Jacke berühren, übernimmt der nächste Punkt die Bewegung des falschen Teils, und die Figur reißt beim Jubeln auf (`build_people.py`).
- Ein Hang ohne eigene Prüfung auf Nachbarn bekam einen Flutlichtmast der Nachbarschanze in den Aufsprung. Neben dem Tisch ist mehr Platz freizuhalten (15 m), sonst steht der Mast in der Trainertribüne (`onNeighbour` in `hill/lanes.ts`).

## Vergleich mit den Referenzbildern

Die Vorlagen sind gerechnete Einzelbilder mit fotografischer Schärfe. Das Spiel erreicht Aufbau, Licht und Stimmung, nicht deren Detailgrad.

| Referenz | Erreicht | Abstand |
|---|---|---|
| Startseite mit Athlet und Abendhimmel | Aufbau, Licht, Himmel, Tribüne, Tiefenunschärfe | Gesicht und Stoff sind in der Vorlage deutlich feiner, die Schanze im Hintergrund fehlt |
| Sprung in der Dämmerung | dunkles Tal, kühles Flutlicht auf der Schanze, Publikum, Anzeige | Vorlage zeigt den Springer groß von der Seite, dazu Lichter der Stadt und Nebel im Tal |
| Langlauf aus der Nähe | Feld, Loipe mit Rillen, Banden, Tribüne, Schneestaub | Gesichter in Bewegung, Falten im Gegenlicht |
| Umgebungstafel | Schneearten, Wald, Holz, Dunst | Schnee auf Ästen ist gröber, Felsen einfacher |
| Athletentafel | Anzug, Leibchen, Ausrüstung, Haut, Haare | Nahaufnahmen von Haut und Haaren bleiben als Computerfigur erkennbar |
| Karriereseite | Ort mit 3D-Ansicht, Daten, Athlet | Anordnung bewusst nach eigener Oberfläche ([UI.md](UI.md)) |

## Zweite Bestandsaufnahme, 29. Dezember 2026

Bilder aus dem laufenden Spiel: Köpfe, Ganzkörper, alle Bewegungen, Publikum, Loipe, Wald und Schanze, dazu der Code jeder Ebene. Rangfolge nach Wirkung auf den Gesamteindruck.

| Rang | Schwäche | Ursache im Code |
|---|---|---|
| 1 | Köpfe wirken künstlich: Haare wie Dachschindeln, schwarze Ringe um die Augen, fleckiger Schatten auf Wange und Hals | breite Strähnen mit dunkler Wurzel, Wimpern als volle schwarze Fläche, eigener Schatten der Figur auf der Haut |
| 2 | Gesichter leben nicht: kein Lidschlag, kein Blick, immer derselbe Ausdruck | Kopfmodell ohne Lid- und Mundformen, Augen starr |
| 3 | Wind ist kaum zu sehen und hat keinen Bezug zur Simulation | ein fester Wert je Bewerb, Bäume schwingen wenige Zentimeter, Böen der Flugphysik erreichen das Bild nicht |
| 4 | Alle Athleten bewegen sich gleich, Ermüdung zeigt sich erst bei völliger Erschöpfung | Bewegung hängt nur von Technik und Phase ab |
| 5 | Stoff ist starr: Sprunganzug, Leibchen und Zopf bewegen sich in 90 km/h Fahrtwind nicht | nur Knochen, keine Bewegung im Stoff |
| 6 | Zuschauer aus der Nähe ohne Gesicht, mit nur zwei Haltungen; keine Spannung beim Absprung, kein Klatschen | zwei Formen je Figur, ein gemeinsamer Wert für Begeisterung |
| 7 | Schnee merkt sich nichts: Ski, Stöcke und Landungen hinterlassen keine Spur | Spuren sind ein festes Muster in der Oberfläche |
| 8 | Wetter ändert das Bild, aber kaum das Rennen; es fehlen windiges Wetter und starker Schneefall | Rennen kennt nur Reibung, Luftdichte und einen festen Wind |
| 9 | Licht steht still: keine Wolkenschatten, keine Lichtkegel im Flutlicht | Sonne und Wolken werden einmal je Bewerb berechnet |
| 10 | Ton ohne Ort: Publikum gleich laut von überall, kein Hall, Wind ohne Böen | Lautstärken ohne Position der Kamera |

Umfang und Ergebnis je Punkt stehen in den Abschnitten darunter.

## Bekannte Schwächen

- Häuser haben gleichmäßige Fenster und wenig Einzelheiten.
- Strähnen am Stirnband sind bei Männern leicht fransig, Farbgrenzen auf Anzügen leicht wellig.
- Bei Rennen mit Einzelstart zeigt die Videowand Abstände auf der Strecke, keine Nettozeiten.
- `bakeCrowd` und `buildCrowd` in `world/crowd.ts` sowie die Bilder `suit_0` bis `suit_2` und `suit_normal` werden nicht mehr gebraucht. Sie stehen noch da, weil Löschen eine Freigabe braucht (Regel 2).

## Bibliotheken

Stand der Angaben: npm-Verzeichnis am 28. Dezember 2026.

| Paket | Aufgabe | Letzte Version | Lizenz | Entscheidung |
|---|---|---|---|---|
| `@react-three/fiber` | React-Anbindung | 9.8.2, Oktober 2026 | MIT | im Einsatz |
| `postprocessing` | Bloom, Farbe, Kantenglättung | 6.39.6, November 2026 | Zlib | im Einsatz |
| `n8ao` | Umgebungsverdeckung | 2.1.2, Dezember 2026 | CC0 1.0 | im Einsatz auf Hoch und Ultra, wird nur dort geladen (106 KB gepackt) |
| `@react-three/drei` | Hilfen für React Three Fiber | 10.7.9, September 2026 | MIT | nicht nötig. Wolken, Himmel und Bäume daraus sind einfacher als die eigenen |
| `@react-three/postprocessing` | React-Hülle um `postprocessing` | 3.2.3, Dezember 2026 | MIT | nicht nötig, das Spiel steuert den Bildaufbau direkt |
| `@react-three/rapier` | Physik | 2.2.0, November 2025 | im Verzeichnis nicht angegeben | kein grafischer Nutzen, die Simulation muss berechenbar gleich bleiben |
| `ErikBurdett/whiteout` | Vorlage dieses Forks | siehe AUDIT.md | keine Lizenzdatei | nur gelesen, nichts übernommen |
| `three-good-godrays` | Lichtstrahlen über Schattenkarten | 0.12.2, November 2026 | im Verzeichnis nicht angegeben | nein. Lizenz offen, für das Telefon zu teuer |
| `@takram/three-clouds` | Volumenwolken je Bild | 0.7.6, Mai 2026 | MIT | nein. Rechnet jedes Bild neu und verlangt 3D-Texturen mit mehreren MB. Eigene Lösung rechnet einmal je Bewerb |
| `@dgreenheck/ez-tree` | Baumgenerator | 1.1.0, Januar 2026 | MIT | nein. Laubbäume und Kiefern, keine verschneiten Fichten |
| `@pmndrs/assets` | Himmelsbilder und Texturen | 1.7.0, September 2024 | CC0 1.0 | nein. Feste Himmelsbilder passen nicht zum Sonnenstand der Orte |

Blender 5.3 (Paket `bpy`) und MakeHuman 1.3.2 laufen nur beim Erzeugen der Modelle. Sie werden nicht ausgeliefert.
