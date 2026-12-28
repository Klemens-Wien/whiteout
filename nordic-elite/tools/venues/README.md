# Venue data

Builds `public/assets/venues/*` and `src/data/sites.ts` from open geodata. The game only needs the results, not these scripts.

| Step | Script | Source | Licence |
| --- | --- | --- | --- |
| Elevation | `dem.py` | Terrain Tiles on AWS (Mapzen/Tilezen, terrarium PNG) | see docs/VENUES.md, attribution required |
| Forest mask | `wc.py` | ESA WorldCover 10 m 2021 v200 | CC BY 4.0 |
| Trails, hills, buildings | `ov.py <theme> <type>` | Overture Maps 2026-12-16.0 (OpenStreetMap) | ODbL 1.0 |
| Loop search on mapped trails | `route.py`, `way.py` | results of the steps above | |
| Export | `build.py` | results of the steps above | |

Python 3.11+ with numpy, pillow, requests, pyarrow, shapely, matplotlib and tifffile. Run the scripts inside a work folder: raw data and
`cand-*.pkl` (candidate loops) are stored next to them. `NE_ROOT` sets the project folder for the export.
