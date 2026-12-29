# Venue data

Builds `public/assets/venues/*` and `src/data/sites.ts` from open geodata. The game only needs the results, not these scripts.

| Step | Script | Source | Licence |
| --- | --- | --- | --- |
| 1 Elevation | `dem.py` | Terrain Tiles on AWS (Mapzen/Tilezen, terrarium PNG) | see docs/VENUES.md, attribution required |
| 2 Forest mask | `wc.py` | ESA WorldCover 10 m 2021 v200 | CC BY 4.0 |
| 3 Trails, hills, buildings | `ov.py <theme> <type>` | Overture Maps 2026-12-16.0 (OpenStreetMap) | ODbL 1.0 |
| 4 Loop search on mapped trails | `route.py`, `way.py` | results of the steps above | |
| 4b Loop drawn by hand | `drawn.py` | Copernicus Sentinel-2 L2A scenes, only for the Kulm | free, attribution required |
| 5 Export | `build.py [place ...]` | results of the steps above | |
| 6 Loop finishing | `refine.py [place ...]` | `src/data/sites.ts` and the exported height maps | |

Python 3.11+ with numpy, pillow, requests, pyarrow, shapely, matplotlib and tifffile. Run steps 1 to 5 inside a work folder: raw data and
`cand-*.pkl` (candidate loops) are stored next to them. `NE_ROOT` sets the project folder for the export.

## Adding a place

1. Enter the site centre in `SITES` of `dem.py` and `ov.py`, then run steps 1 to 3 for it.
2. If the race course is on the map, search it with step 4. If it is not, draw it in `drawn.py`: points in metres east and north of the site
   centre, taken from a satellite picture that shows the snow of the race. This was the case at the Kulm, whose loop exists for a few weeks only.
3. `build.py <place>` and `refine.py <place>` write only this place and leave the others as they are.
4. `tests/venues.test.ts` checks length, bends, gradients and crossings of the new loop.

## Loop finishing

`refine.py` needs only this repository. It replaces the passages listed in `PASSAGES` with hand-drawn points, widens hairpins to a radius of at
least 7 m, limits pitches to 18.5 %, brings both tracks of a crossing to one height and renames the sections. `--dry` only prints the figures.
Run it once after every `build.py`, with the same places as arguments. A second run on its own output changes points by a few centimetres, so start from a fresh export.

`clearance.py` lists every place where a loop comes closer than 9 m to a building.

Dead end: widening hairpins by relaxation alone shortens a loop whose two legs run close together. With a radius of 8.5 m Seefeld lost 215 m of
2,500 m, and the game would have stretched the whole plan off the terrain to make up for it. A radius of 7.3 m costs Seefeld 30 m.
