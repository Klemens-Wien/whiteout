import { FIS_NEWS, SEASON_2526, WIKI, type RealAthlete } from './types.ts'

const w = (a: Omit<RealAthlete, 'gender' | 'status'>): RealAthlete => ({ ...a, gender: 'w', status: 'active' })

export const ACTIVE_WOMEN: RealAthlete[] = [
  w({
    id: 'r-hagen', first: 'Ida Marie', last: 'Hagen', nation: 'NOR', born: '2000-08-18', club: 'Haslum IL',
    worldCup: { season: '2025/26', rank: 1 }, stats: { wins: 26, overallTitles: 2, asOf: 'Siege Januar 2026, Titel März 2026' },
    achievements: ['Gesamtweltcup 2023/24 und 2025/26', 'Rekord für Weltcupsiege bei den Frauen', 'Elf Siege in der Saison 2025/26'],
    sources: [`${WIKI}Ida_Marie_Hagen`, `${FIS_NEWS}2025-26/hagen-breaks-wins-record-to-crown-dominant-overall-title`, SEASON_2526],
    game: { jump: 83, xc: 92, style: 'front' },
  }),
  w({
    id: 'r-armbruster', first: 'Nathalie', last: 'Armbruster', nation: 'GER', born: '2006-01-02', club: 'SV-SZ Kniebis',
    stats: { podiums: 18, wins: 3, overallTitles: 1, asOf: 'März 2025' }, season: 'Zwei Siege in Ramsau am Dachstein, 19. und 20. Dezember 2026',
    achievements: ['Gesamtweltcup 2024/25', 'Erster Weltcupsieg in Seefeld, 2025', 'WM-Silber'],
    sources: [`${WIKI}Nathalie_Armbruster`],
    game: { jump: 87, xc: 86, style: 'pack' },
  }),
  w({
    id: 'r-kasai-y', first: 'Yuna', last: 'Kasai', nation: 'JPN', born: '2004-02-04', place: 'Sapporo', club: 'Waseda University',
    achievements: ['Weltmeisterin im Massenstart 2025', 'Erster Weltcupsieg in Otepää, Februar 2025'],
    sources: [`${WIKI}Yuna_Kasai`],
    game: { jump: 86, xc: 82, style: 'closer' },
  }),
  w({
    id: 'r-brabec', first: 'Alexa', last: 'Brabec', nation: 'USA', born: '2004-10-08', place: 'Steamboat Springs',
    achievements: ['Erster Weltcupsieg im Massenstart von Seefeld, Januar 2026', 'Schanzenrekord der Frauen in Oberhof, 17. Januar 2026'],
    sources: [`${WIKI}Alexa_Brabec`],
    game: { jump: 87, xc: 80, style: 'front' },
  }),
  w({
    id: 'r-korhonen', first: 'Minja', last: 'Korhonen', nation: 'FIN', club: 'Siilinjärven Ponnistus', assumedBirthYear: 2007,
    achievements: ['Erster Weltcupsieg in Lahti, 6. März 2026', 'Erste Finnin mit einem Sieg im Weltcup der Kombination'],
    sources: [`${FIS_NEWS}2025-26/korhonen-pips-hagen-to-claim-maiden-world-cup-win`],
    game: { jump: 82, xc: 83, style: 'pack' },
  }),
  w({
    id: 'r-kasai-h', first: 'Haruka', last: 'Kasai', nation: 'JPN', born: '2004-02-04', place: 'Sapporo',
    achievements: ['WM-Bronze 2023', 'WM-Bronze im Massenstart 2025'],
    sources: [`${WIKI}Haruka_Kasai`],
    game: { jump: 84, xc: 79, style: 'pack' },
  }),
  w({
    id: 'r-volavsek', first: 'Ema', last: 'Volavšek', nation: 'SLO', born: '2002-12-15',
    achievements: ['Gesamtsieg im Sommer Grand Prix 2022, 2023 und 2026', 'Weltcuppodien in Ramsau (Dezember 2021) und Seefeld (Januar 2026)'],
    sources: ['https://100.fis-ski.com/nordic-combined/news/2026-27/volavsek-wins-chaux-neuve-finale-and-secures-summer-grand-prix-overall'],
    game: { jump: 83, xc: 79, style: 'pack' },
  }),
  w({
    id: 'r-geraghty-moats', first: 'Tara', last: 'Geraghty-Moats', nation: 'USA', born: '1993-04-12', place: 'Lebanon, New Hampshire',
    worldCup: { season: '2025/26', rank: 9 }, stats: { overallTitles: 1, asOf: 'Saison 2020/21' }, season: 'Zweite in Ramsau am Dachstein, Dezember 2026',
    achievements: ['Erste Siegerin eines Weltcups der Frauen, Dezember 2020', 'Gesamtweltcup 2020/21', 'Comeback in der Saison 2025/26'],
    sources: [`${WIKI}Tara_Geraghty-Moats`],
    game: { jump: 78, xc: 84, style: 'closer' },
  }),
  w({
    id: 'r-hirner', first: 'Lisa', last: 'Hirner', nation: 'AUT', born: '2003-10-03', club: 'SC Erzbergland',
    achievements: ['WM 2025: Bronze im Einzel und im Mixed', 'Insgesamt drei WM-Bronzemedaillen', 'Gold bei den Olympischen Jugendspielen 2020'],
    sources: [`${WIKI}Lisa_Hirner`, 'https://news.steiermark.at/cms/beitrag/12977561/154271055'],
    game: { jump: 80, xc: 80, style: 'pack' },
  }),
]
