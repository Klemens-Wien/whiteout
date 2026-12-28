import { FIS_NEWS, OLYMPEDIA, WIKI, type RealAthlete } from './types.ts'

const f = (a: Omit<RealAthlete, 'status'>): RealAthlete => ({ ...a, status: 'former' })

export const FORMER: RealAthlete[] = [
  f({
    id: 'r-riiber', first: 'Jarl Magnus', last: 'Riiber', nation: 'NOR', gender: 'm', born: '1997-10-15', place: 'Oslo', club: 'IL Heming',
    stats: { wins: 78, overallTitles: 5, asOf: '7. Februar 2025, Guinness World Records' }, season: 'Karriereende 2025',
    achievements: ['78 Siege in Weltcupbewerben, Rekord laut Guinness World Records', 'Fünfmal Gesamtweltcup'],
    sources: [`${WIKI}Jarl_Magnus_Riiber`, 'https://www.guinnessworldrecords.com/world-records/732627-most-fis-nordic-combined-world-cup-event-wins'],
    game: { jump: 95, xc: 88, style: 'front' },
  }),
  f({
    id: 'r-graabak', first: 'Jørgen', last: 'Graabak', nation: 'NOR', gender: 'm', born: '1991-04-26', club: 'Byåsen IL',
    stats: { wins: 7, asOf: 'Einzelsiege, Karriereende Mai 2025' }, season: 'Karriereende im Mai 2025',
    achievements: ['Vier olympische Goldmedaillen', 'Zweiter im Gesamtweltcup 2020'],
    sources: [`${WIKI}J%C3%B8rgen_Graabak`],
    game: { jump: 79, xc: 92, style: 'closer' },
  }),
  f({
    id: 'r-hansen', first: 'Gyda Westvold', last: 'Hansen', nation: 'NOR', gender: 'w', born: '2002-04-20', club: 'IL Nansen',
    season: 'Wechselte im September 2025 zum Skispringen',
    achievements: ['Erste Weltmeisterin der Nordischen Kombination, 2021', 'Fünf WM-Goldmedaillen'],
    sources: [`${WIKI}Gyda_Westvold_Hansen`],
    game: { jump: 91, xc: 86, style: 'front' },
  }),
  f({
    id: 'r-frenzel', first: 'Eric', last: 'Frenzel', nation: 'GER', gender: 'm', born: '1988-11-21', place: 'Annaberg-Buchholz',
    stats: { podiums: 83, wins: 43, overallTitles: 5, asOf: 'Karriere' },
    achievements: ['Fünfmal in Folge Gesamtweltcup, 2013 bis 2017', 'Drei olympische Goldmedaillen', 'Sieben WM-Titel'],
    sources: ['https://100.fis-ski.com/moments/a-great-nordic-combined-athlete-eric-frenzel'],
    game: { jump: 90, xc: 88, style: 'closer' },
  }),
  f({
    id: 'r-rydzek', first: 'Johannes', last: 'Rydzek', nation: 'GER', gender: 'm', assumedBirthYear: 1991,
    season: 'Karriereende nach der Saison 2025/26',
    achievements: ['Sechsfacher Weltmeister, viermal Gold in Lahti 2017', 'Olympia 2018: zwei Goldmedaillen', '17 bis 18 Weltcupsiege, die Quellen zählen unterschiedlich'],
    sources: [`${WIKI}Johannes_Rydzek`],
    game: { jump: 85, xc: 89, style: 'closer' },
  }),
  f({
    id: 'r-lamy-chappuis', first: 'Jason', last: 'Lamy-Chappuis', nation: 'FRA', gender: 'm', born: '1986-09-09', place: 'Missoula',
    stats: { starts: 188, podiums: 59, wins: 26, overallTitles: 3, asOf: 'Karriere' },
    achievements: ['Olympiasieger 2010', 'Gesamtweltcup 2010, 2011 und 2012'],
    sources: [`${WIKI}Jason_Lamy-Chappuis`],
    game: { jump: 88, xc: 86, style: 'closer' },
  }),
  f({
    id: 'r-manninen', first: 'Hannu', last: 'Manninen', nation: 'FIN', gender: 'm', born: '1978-04-17', place: 'Rovaniemi',
    stats: { wins: 48, overallTitles: 4, asOf: 'Karriere' },
    achievements: ['48 Weltcupsiege', 'Olympia 2002: Gold im Team'],
    sources: [`${WIKI}Hannu_Manninen`],
    game: { jump: 80, xc: 95, style: 'front' },
  }),
  f({
    id: 'r-gottwald', first: 'Felix', last: 'Gottwald', nation: 'AUT', gender: 'm', born: '1976-01-13', place: 'Zell am See',
    stats: { wins: 23, overallTitles: 1, olympicMedals: 7, asOf: 'Karriere' },
    achievements: ['Sieben olympische Medaillen, drei davon in Gold', 'Elf WM-Medaillen', 'Gesamtweltcup 2001'],
    sources: [`${WIKI}Felix_Gottwald`],
    game: { jump: 80, xc: 94, style: 'closer' },
  }),
  f({
    id: 'r-ogiwara', first: 'Kenji', last: 'Ogiwara', nation: 'JPN', gender: 'm', assumedBirthYear: 1969,
    stats: { wins: 19, overallTitles: 3, asOf: 'Karriere' },
    achievements: ['Olympia 1992 und 1994: Gold im Team', 'Weltmeister im Einzel 1993 und 1997', 'Gesamtweltcup 1993, 1994 und 1995'],
    sources: [`${WIKI}Kenji_Ogiwara`],
    game: { jump: 93, xc: 84, style: 'front' },
  }),
  f({
    id: 'r-watabe', first: 'Akito', last: 'Watabe', nation: 'JPN', gender: 'm', assumedBirthYear: 1988,
    stats: { starts: 303, wins: 19, overallTitles: 1, olympicMedals: 4, asOf: 'nach der Saison 2025/26' }, season: 'Kündigte das Karriereende nach der Saison 2025/26 an',
    achievements: ['Gesamtweltcup 2018', 'Vier olympische Medaillen', '303 Weltcupstarts, Rekord'],
    sources: [`${WIKI}Akito_Watabe`],
    game: { jump: 88, xc: 86, style: 'pack' },
  }),
  f({
    id: 'r-yamamoto', first: 'Ryōta', last: 'Yamamoto', nation: 'JPN', gender: 'm', born: '1997-05-13', place: 'Kijimadaira', club: 'Nagano Hino Motors Ski Team',
    stats: { starts: 89, podiums: 4, asOf: 'Wikipedia-Auszug, Dezember 2026' }, season: 'Wechselte im Juli 2026 zum Skispringen',
    achievements: ['Olympia 2022: Bronze im Team', 'Bester Springer des Weltcups 2023'],
    sources: [`${WIKI}Ry%C5%8Dta_Yamamoto`],
    game: { jump: 94, xc: 74, style: 'front' },
  }),
  f({
    id: 'r-kempf', first: 'Hippolyt', last: 'Kempf', nation: 'SUI', gender: 'm', born: '1965-12-10', place: 'Luzern',
    achievements: ['Olympiasieger 1988', 'Olympia 1988: Silber im Team', 'Olympia 1994: Bronze im Team'],
    sources: [`${OLYMPEDIA}87873`],
    game: { jump: 78, xc: 90, style: 'closer' },
  }),
  f({
    id: 'r-hug', first: 'Tim', last: 'Hug', nation: 'SUI', gender: 'm', assumedBirthYear: 1987, season: 'Karriereende 2019 mit 31 Jahren',
    achievements: ['Weltcupsieg in Tschaikowski, Januar 2014, der erste der Schweiz seit 20 Jahren'],
    sources: [`${FIS_NEWS}2019-20/tim-hug-ends-his-career`],
    game: { jump: 82, xc: 80, style: 'pack' },
  }),
  f({
    id: 'r-demong', first: 'Bill', last: 'Demong', nation: 'USA', gender: 'm', assumedBirthYear: 1980,
    stats: { podiums: 22, wins: 9, asOf: 'Karriere' },
    achievements: ['Olympia 2010: Gold Großschanze, Silber im Team', 'Weltmeister 2009'],
    sources: ['https://teamusa.com/profiles/bill-demong'],
    game: { jump: 80, xc: 91, style: 'closer' },
  }),
  f({
    id: 'r-levandi', first: 'Allar', last: 'Levandi', nation: 'EST', gender: 'm', born: '1965', place: 'Tallinn',
    achievements: ['Olympia 1988: Bronze', 'WM 1987: Bronze im Team'],
    sources: ['https://www.wikiwand.com/en/Allar_Levandi'],
    game: { jump: 80, xc: 86, style: 'closer' },
  }),
  f({
    id: 'r-selanger', first: 'Sven', last: 'Selånger', nation: 'SWE', gender: 'm', born: '1907', season: 'Geboren als Sven Eriksson, gestorben 1992',
    achievements: ['Weltmeister der Nordischen Kombination 1933', 'Olympia 1936: Silber im Skispringen'],
    sources: ['https://olympics.com/en/athletes/sven-eriksson'],
    game: { jump: 92, xc: 78, style: 'front' },
  }),
]
