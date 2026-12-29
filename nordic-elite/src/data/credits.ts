export interface Credit { what: string; credit: string; url: string }
/** Credits that the open map data requires. Origins and licences: docs/ASSETS.md */
export const MAP_CREDITS: Credit[] = [
  { what: 'Loipen, Schanzen, Gebäude', credit: '© OpenStreetMap contributors, Overture Maps Foundation. Verfügbar unter der Open Database License (ODbL).', url: 'https://www.openstreetmap.org/copyright' },
  { what: 'Wald', credit: '© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. CC BY 4.0, bearbeitet.', url: 'https://worldcover2021.esa.int/download' },
  { what: 'Verlauf der Rennrunde am Kulm', credit: 'Contains modified Copernicus Sentinel data 2026, nachgezeichnet.', url: 'https://sentinel.esa.int/documents/247904/690755/Sentinel_Data_Legal_Notice' },
  { what: 'Gelände', credit: 'Mapzen Terrain Tiles: © offene Daten Österreichs, Digitales Geländemodell (DGM) Österreich; © Kartverket; EU-DEM, produced using Copernicus data and information funded by the European Union; ArcticDEM, created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691 and 1542736; 3DEP, GMTED2010 and SRTM courtesy of the U.S. Geological Survey.', url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md' },
]
