# Assets und Lizenzen

Keine gekauften oder fremden Modelle, Texturen und Klänge außer den genannten.

| Teil | Herkunft | Lizenz |
|---|---|---|
| Körperform der Athleten | Grundnetz von [MakeHuman](http://www.makehumancommunity.org/), umgeformt und neu aufgebaut mit `tools/assets/build_athletes.py` | CC0 |
| Nationale Anzüge | eigene Entwürfe, `tools/assets/build_national_suits.py` | eigenes Werk |
| Kopfformen, Haut, Haare, Hände | Grunddaten von MakeHuman (Zusatz `LICENSE.ASSETS.md`), Texturen mit `tools/assets/build_head_textures.py`, Haare mit `hair.py` | Grunddaten CC0, Texturen eigenes Werk |
| Falten in Anzug und Leibchen | berechnet mit `tools/assets/build_cloth.py` und `build_bib.py` | eigenes Werk |
| Helme, Brillen, Ski, Nummern | mit `tools/assets/build_suit_textures.py` und im Spiel erzeugt | eigenes Werk |
| Publikum | Körper aus MakeHuman-Daten, Kleidung und Gesichter mit `tools/assets/build_spectators.py`; die Bilder für die Ferne entstehen beim Laden im Spiel | Grunddaten CC0, Kleidung eigenes Werk |
| Schnee, Fußspuren, Fels | berechnet mit `tools/assets/build_ground.py` | eigenes Werk |
| Bäume, Büsche, Felsblöcke | modelliert mit `tools/assets/build_forest.py` | eigenes Werk |
| Berge | berechnet mit `tools/assets/build_nature.py` | eigenes Werk |
| Himmel und Wolken | im Spiel berechnet (`src/render/world/sky`) | eigenes Werk |
| Schanzen, Stadien, Loipen | im Spiel aus Daten erzeugt | eigenes Werk |
| Bilder der Orte und Szenen in den Menüs | im Spiel aufgenommen mit `tools/scenes/take.mjs`, verkleinert mit `tools/assets/pack_scenes.py` | eigenes Werk; zeigt Gelände aus den Daten der nächsten Zeilen |
| Logo, Menüsymbole, Aufdrucke auf Helm, Stirnband und Ski | gezeichnet in `src/ui/Logo.tsx`, `navIcons.tsx` und `src/render/athlete/prints.ts` | eigenes Werk, alle Marken erfunden |
| Höhenraster der zehn Orte | Terrain Tiles auf AWS (Mapzen, Tilezen) | nach Ländern verschieden, Nennung vorgeschrieben |
| Waldflächen | ESA WorldCover 2021 v200 | CC BY 4.0 |
| Gebäude, Lage der Schanzen, Verlauf der Loipen | Overture Maps 2026-12-16.0, abgeleitet aus OpenStreetMap | ODbL 1.0 |
| Verlauf der Rennrunde am Kulm | nachgezeichnet nach Aufnahmen von Copernicus Sentinel-2, 8., 10. und 13. März 2026 | freie Nutzung, Nennung vorgeschrieben |
| Klänge und Musik | berechnet mit `tools/audio.py`, keine Aufnahmen | eigenes Werk |
| Stadionsprecher | Sprachausgabe des Geräts (Web Speech API), keine mitgelieferte Stimme | gehört zum Betriebssystem oder Browser |
| Schrift Archivo | über Fontsource | SIL Open Font License 1.1 |
| three.js, React, React Three Fiber, Zustand, Howler | npm | MIT |
| postprocessing | npm | Zlib |
| n8ao (Umgebungsverdeckung) | npm | CC0 1.0, Lizenzdatei geprüft |

## Modelle neu erzeugen

Die Werkzeuge sind Python-Programme und brauchen `numpy`, `scipy`, `Pillow`, einzelne auch `numba` und `bpy`. Für Athleten gilt diese Reihenfolge, weil jeder Schritt die Ausgabe des vorigen liest:

1. `build_athletes.py <MakeHuman-Datenordner> public/assets/models`
2. `build_suit_textures.py`, nur wenn sich Helme oder Anzüge ändern. Es schreibt auch die Kopftexturen, aber in der alten Anordnung. Schritt 4 muss danach laufen.
3. `build_cloth.py bake public/assets <Ordner mit der Stoffberechnung>`
4. `build_head_textures.py public/assets`
5. `build_bib.py public/assets`

Das Publikum ist unabhängig davon: `build_spectators.py public/assets` schreibt `people.glb` in etwa neun Sekunden. Der Vorgänger `build_people.py` und seine beiden Bilder (`tools/assets/archive/`) bleiben liegen, das Spiel lädt sie nicht mehr.

Im Repository liegen die Modelle ungepackt. Erst der Build verkleinert sie ([GRAPHICS.md](GRAPHICS.md)).

Der vorgeschriebene Wortlaut der Kartenquellen steht in `src/data/credits.ts` und erscheint im Spiel unter Orte und in der Hilfe. Einzelheiten: [VENUES.md](VENUES.md).

Manche Browser schicken den Text der Durchsagen an einen Dienst des Herstellers, wenn keine deutsche Stimme auf dem Gerät liegt. Übertragen würden Namen und Weiten aus dem Spiel. Abschalten lässt sich der Sprecher unter Einstellungen, Ton.

## Echte Namen, erfundene Bilder

- **Echt:** Namen, Nationen, Lebensdaten, Vereine und Erfolge der 56 gekennzeichneten Athleten, jeweils mit Quelle. Namen und Maße der zehn Weltcuporte.
- **Erfunden:** Aussehen aller Athleten, Spielstärken, alle Ergebnisse im Spiel, alle Werbepartner und ihre Logos, die Entwürfe der Anzüge, sechs weitere Orte.
- Es wurden keine Fotos von Personen verwendet, auch die drei Referenzbilder nicht.
- Offizielle Logos, Anzüge und Startnummern der FIS, der Verbände und der Sponsoren sind nicht nachgebildet. Übernommen ist nur die Bedeutung der Leibchen, zum Beispiel Gelb für die Führung.

**Vor einer kommerziellen Veröffentlichung zu klären:** Für die Verwendung echter Athletennamen in einem Spiel liegt keine Zustimmung der Personen oder Verbände vor. Dasselbe gilt für Schanzennamen, die Marken enthalten oder sein können. Diese Rechte hat bisher niemand geprüft.
