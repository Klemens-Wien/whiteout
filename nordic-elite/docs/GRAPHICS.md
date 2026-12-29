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

Gezählt mit `tools/count-load.mjs` am fertigen Build, Startphase eines Rennens mit vollem Feld.

| Stufe | Ort | Dreiecke | Zeichenaufrufe | Texturen | Bildspeicher |
|---|---|---|---|---|---|
| Niedrig | Ramsau | 0,66 Mio. | 76 | 120 MB | 2 MB (640 × 360) |
| Mittel | Ramsau | 1,53 Mio. | 111 | 136 MB | 6 MB (844 × 390) |
| Hoch | Seefeld | 2,74 Mio. | 215 | 321 MB | 44 MB (560 × 315) |
| Ultra | Ruka | 4,57 Mio. | 278 | 414 MB | 68 MB (320 × 180) |

Stand 29. Dezember 2026. Vor der zweiten Runde: 0,89, 1,75, 2,68 und 4,16 Mio. Dreiecke bei 141, 221, 319 und 422 Aufrufen. Der alte Bildspeicher ist nicht vergleichbar, weil das Werkzeug damals freigegebenen Speicher mitzählte. Der Moment liegt 13 statt 14 Sekunden nach dem Start der Szene.

Beim Verfolgungsstart in Granåsen sind es auf Mittel rund 1,9 Mio. Dreiecke und 230 Aufrufe. Der teuerste Augenblick hängt also vom Ort ab.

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

### Was daraus wurde

| Rang | Umfang | Ergebnis im Bild |
|---|---|---|
| 1, 2 | feine Haarsträhnen mit eigenem Glanz (`athlete/hairShader.ts`), Lider, Blick und Mund als Formen im Kopfmodell (`face.ts`) | Köpfe blinzeln, schauen, lächeln und keuchen. Ganz nah bleibt es eine Computerfigur |
| 3 | ein Windfeld für alles: `world/windField.ts` liest dieselbe Böenformel wie Flug und Rennen (`gustFront` in `sim/wind.ts`) | Bäume, Fahnen, Banner, Haare, Schneefall und Schneefahnen auf Graten bewegen sich mit der Böe, die der Athlet spürt |
| 4 | persönliche Bewegungsart je Athlet, Ermüdung als stufenloser Wert, vier Arten, sich im Ziel zu erholen (`manner.ts`) | Läufer im Feld unterscheiden sich, Müde sinken zusammen |
| 5 | Fahrtwind auf Anzug, Leibchen und Zopf (`airflow.ts`), Reif auf dem Stoff (`frost.ts`) | Stoff flattert bei hohem Tempo |
| 6 | zwölf neue Personen mit Gesichtern, Mützen, Schals und Fahnen in der Hand; 15 Bewegungen; Stimmung aus dem Bewerb (`crowdMoves.ts`, `crowdMood.ts`, `crowdPictures.ts`) | Klatschen beim Anlauf, Anspannung im Flug, Jubel nach Weite und Platz, Applaus bei der Ehrung |
| 7 | Spuren von Ski, Stöcken und Landung in einer mitwandernden Karte (`marks.ts`, `game/tracks.ts`) | Spuren bleiben, Schneefall und Verwehung füllen sie auf |
| 8 | Wetterlagen „windig“, „strahlend“ und „Schneesturm“, Neuschnee zu brechen kostet Kraft, Windschatten zählt mehr | siehe Messung unten |
| 9 | Wolkenschatten ziehen mit dem Wind, Lichtkegel an Flutlichtmasten (`beams.ts`), Schatten rasten auf eigenen Bildpunkten ein | Schatten stehen still, während die Kamera fährt |
| 10 | Tonraum mit Hall je Umgebung, Publikum aus seiner Richtung, Windstimmen aus dem Windfeld (`audio/room.ts`, `weatherSound.ts`, `scene.ts`) | gemessen, nicht gehört |

Dazu kamen Fernsehkameras an der Loipe (`game/trackCameras.ts`), Warteplätze beim Verfolgungsstart (`game/startQueue.ts`), Startnummern auf allen Entfernungsstufen, Waldbestände verschiedenen Alters und eine weiche Lampe für die Siegerehrung.

### Messungen

- **Sprungweite nach Wetter**, 48 Sprünge je Zelle, Können 80, Mittelwert und Streuung in Metern: Granåsen Sonne 130,2 ± 1,7, Wind 129,7 ± 2,6, Sturm 130,1 ± 2,5. Lillehammer 131,6 ± 2,0, 130,5 ± 2,6, 130,8 ± 2,0. Oberstdorf 128,5 ± 2,3, 128,0 ± 2,7, 127,6 ± 2,1. Wind vergrößert die Streuung meist, der Mittelwert bleibt nah beisammen, weil die Jury den Anlauf anpasst.
- **Langlauf im Schneesturm:** ein einzelner Läufer braucht über 2,5 km mindestens 3 % länger als bei strahlendem Wetter (`tests/weather.test.ts`).
- **Schatten bei Kamerafahrt:** wandert der Blickpunkt 0,35 m, ändern sich 0,02 % der Bildpunkte, bei 2,1 m 0,3 % (Mittel). Der Rest liegt am Rand der Schattenkarte.
- **Lautstärke** (Granåsen, Niedrig, je eine Aufnahme): in den ersten drei Sekunden ist es im Sturm rund 4 dB lauter als bei Wind, danach rund 2 dB. Kein Übersteuern. Beim Sprung steigt der Pegel von der Ruhe vor dem Anlauf bis zur Landung um mehr als 15 dB.

### Erkenntnisse für später

- Ein Bild mit vierfacher Kantenglättung (`samples: 4`) behält seinen Zwischenspeicher, solange das Ziel lebt. Die Bilder der Zuschauer hielten so 162 MB auf Niedrig und Mittel und 364 MB auf Hoch fest. Jetzt wird das fertige Bild in eine einfache Textur übertragen und das Ziel freigegeben.
- Der Detailgrad von Athleten richtet sich nach der Größe im Bild, nicht nach dem Abstand. Mit langer Brennweite standen sonst grobe Figuren ohne Nummer groß im Bild.
- Ein Schattenraster entlang der Weltachsen reicht nicht. Es muss entlang der Achsen der Lampe einrasten, sonst flimmern Kanten bei jeder Fahrt.
- Wer Wartende abwechselnd nach ihrer Stelle in der Schlange auf zwei Seiten verteilt, schickt bei jedem Start alle auf die andere Seite. Die Seite gehört zur Person.
- Ein Abstandsfeld aus einer Ja/Nein-Maske behält deren Treppen: Bei 1024 Punkten waren die Farbkanten der Anzüge um rund 1,5 mm wellig. Jetzt entsteht das Feld aus 2048 Punkten und wird leicht geglättet. WebP mit Qualität 90 verschiebt die Kante zusätzlich um bis zu 1,4 mm, mit 100 um höchstens 0,5 mm. Kosten: 15 Anzüge brauchen 788 statt 420 KB.
- Schwarze Pünktchen auf Gesichtern waren zum Teil die unbeleuchtete Innenseite der Haut an feinen Kanten. Sie wird nicht mehr gezeichnet. Die restlichen Punkte entstehen in der Kantenglättung des Software-Zeichners: Ohne sie sind sie weg, und das Netz ist dicht (nachgezählt: offene Kanten nur an Hals und Mund). Auf einer echten Grafikkarte ist das nicht geprüft.
- Wer beim Laden Punkte auf einen Ring legt, muss Innen- und Außenseite trennen. Der Kragen durchdrang sich sonst selbst und zeigte Zacken.
- Ein doppelt vergebener Name im Schattierer (`far_`) lässt das ganze Gelände verschwinden. Im Bild sieht das wie fehlender Schnee aus.
- **Erstes Bild im Hauptmenü, Versuch ohne Ergebnis (29. Dezember 2026):** Kommt man aus einem Bewerb zurück, dauert der erste Zeichenaufruf auf Mittel rund 1,3 s, danach rechnet der Software-Zeichner noch 10 bis 14 s, unabhängig von der Bildgröße. 29 Schattierer und die Texturen vorab einzeln fertigzustellen, mit Pausen dazwischen, senkte den ersten Aufruf nicht (1,41 s vorher, 1,29 bis 1,41 s danach): Die Zeit wanderte nur vom Übersetzen zum Hochladen, weil alles auf denselben Zeichner wartet. Der Umbau ist deshalb nicht drin. Auf einem iPhone lohnt es sich, genau diese Stelle zu messen (`director.prime`); dort gibt es `KHR_parallel_shader_compile`, im Prüfbrowser nicht.

## Bekannte Schwächen

- Haut, Haare und Finger bleiben in Nahaufnahme als Computerfigur erkennbar. Die Handschuhe haben eine feste Fingerhaltung.
- Wälder auf fernen Bergen wirken bei tiefer Sonne noch körnig.
- Häuser haben gleichmäßige Fenster und wenig Einzelheiten.
- Kurzes dunkles Haar zeigt aus der Nähe noch einzelne Büschel.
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
