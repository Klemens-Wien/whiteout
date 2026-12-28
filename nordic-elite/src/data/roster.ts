import type { Athlete, Gender, RaceStyle, Skills } from '../sim/athlete.ts'
import { SKILL_KEYS, jumpRating, overall, xcRating } from '../sim/athlete.ts'
import { clamp } from '../sim/math.ts'
import { hashSeed, makeRng, type Rng } from '../sim/rng.ts'
import { REAL_ATHLETES, activeField } from './athletes/index.ts'
import { NATIONS } from './nations.ts'

/** Invented people. First names are common, family names are composed or rare; combinations are checked against a block list. */
const NAMES: Record<string, { m: string; w: string; l: string }> = {
  AUT: { m: 'Lukas Matthias Florian Andreas Valentin Dominik Raphael Clemens Tobias Severin Korbinian Leopold', w: 'Anna Lena Theresa Magdalena Viktoria Johanna Katharina Miriam Valerie Rosa', l: 'Steinalmer Hochreutner Tauernthaler Brandlechner Moosbergner Zirmhofer Kaltenriedl Wiesflecker Gamskogler Larchegger Almwalder Felsberger Sonnleitgeb Rauchkofler' },
  NOR: { m: 'Sondre Eirik Henrik Magnus Sivert Jonas Vetle Håkon Aksel Torstein Brage Mikkel', w: 'Ingrid Solveig Tiril Marte Oda Thea Guro Synne Mathea Hedda', l: 'Fjellvang Skogstrand Tveitmoen Brattheim Storlia Granmo Vinterdal Hauglien Myrstuen Solbekken Nordhagset Kvernrud Lillebakk Skarvheim Dalsnes' },
  GER: { m: 'Jakob Simon Maximilian Benedikt Niklas Moritz Philipp Jannik Leon Hannes Constantin Emil', w: 'Laura Emilia Franziska Charlotte Pauline Helena Sophia Marie Amelie Clara', l: 'Waldhauer Tannreuth Brückmoser Eschenlohr Hirschgrund Feldwies Oberschachten Kienbacher Rothfels Schwarzgruber Wintermoor Lindauer-Voss Ahornberg Steinbrecht' },
  FIN: { m: 'Eetu Onni Lauri Veeti Aleksi Juho Otto Niilo Perttu Arttu', w: 'Aino Helmi Venla Siiri Emmi Iida Kerttu Lotta', l: 'Hallavaara Koivuranta-Laine Lumijoki Tuulikoski Rautasalo Hirvilahti Kaamosniemi Pakkaskorpi Suojärvi Talvimäki' },
  SLO: { m: 'Matic Gašper Žiga Luka Nejc Rok Urban Tilen Blaž', w: 'Nika Tjaša Ema Zala Lara Živa Maja Pia', l: 'Zgornjak Planinšek-Vrh Smrekovar Jelenko-Gaj Podlesnik-Mraz Skalarič Bistrčan Vetrnik Dolinar-Hrib' },
  JPN: { m: 'Haruto Ryota Kenji Shota Daiki Yuma Naoki Sora Takumi Ren', w: 'Yui Haruka Sakura Mio Aoi Rin Kaho Nanami', l: 'Shirokawa Yukimura Kitahashi Minekoshi Fuyutsuki Hayasora Tanikaze Okuyama-Rei Mizunoue Aramine' },
  FRA: { m: 'Mathis Hugo Antoine Baptiste Maxence Corentin Théo Rémi', w: 'Léna Camille Manon Juliette Élise Margot', l: 'Montclairval Rochebrune Valmoret Combeferrand Sapinière Hautecour Clairvalon Neigedor' },
  ITA: { m: 'Alessio Davide Matteo Samuel Elia Aaron Gabriele', w: 'Giulia Greta Alessia Noemi Sara Veronika', l: 'Montenevoso Valfredda Pinetari Costabianca Rocciamela Abetoni Cimalonga' },
  USA: { m: 'Tyler Mason Cooper Wyatt Hunter Logan', w: 'Hailey Paige Brooke Morgan Avery', l: 'Whitcomb-Rhodes Larkspur Pinehollow Frostner Bridgewell Coldwater' },
  CZE: { m: 'Vojtěch Ondřej Marek Štěpán Kryštof', w: 'Tereza Klára Barbora Eliška', l: 'Smrčina Horákovec Zimolka Jedlička-Bor Sněženek Lesanský' },
  EST: { m: 'Kristjan Rasmus Karl Markus Oskar', w: 'Liisa Kaisa Triinu Maarja', l: 'Lumemägi Kuuseoja Talveste Metsalaid Põhjala-Rand' },
  POL: { m: 'Kacper Szymon Wojciech Filip Antoni', w: 'Zuzanna Hanna Natalia Oliwia', l: 'Śnieżkowicz Halnowski Smreczański Zimodolski Turniak' },
  SUI: { m: 'Livio Gian Nico Fabrice Silvan', w: 'Seraina Ladina Flurina Mia', l: 'Arvenbühl Gletscherin Föhnenmatt Bergamin-Tal Tannegg' },
  SWE: { m: 'Elias Viktor Axel Hampus Gustav Isak', w: 'Ebba Linnea Tove Elsa Saga', l: 'Fjällbrant Snöström Granåsberg Tallmyra Vinterhed Isskog' },
  UKR: { m: 'Oleksii Dmytro Bohdan Taras', w: 'Oksana Daryna Yaryna Sofiia', l: 'Snihovenko Karpatiuk Zymohir Smerekenko' },
}
export const firstNames = (n: string, g: Gender) => NAMES[n]![g].split(' ')
/** National team share of the field, roughly the size of the winter sport in each country. */
const pickNation = (r: Rng) => { const t = NATIONS.reduce((n, q) => n + q.strength.depth, 0); let v = r.next() * t; for (const n of NATIONS) { v -= n.strength.depth; if (v <= 0) return n } return NATIONS[0]! }

export function makeSkills(r: Rng, base: number, jumpBias: number, xcBias: number, spread = 5): Skills {
  const s = {} as Skills
  for (const k of SKILL_KEYS) { const b = k === 'consistency' || k === 'mental' ? 0 : k.startsWith('xc') || k === 'endurance' || k === 'sprint' ? xcBias : jumpBias; s[k] = Math.round(clamp(r.gauss(base + b, spread), 20, 97)) }
  return s
}
export function makeAthlete(r: Rng, id: string, nation: string, gender: Gender, base: number, birthYear: number, taken: Set<string>): Athlete {
  const n = NATIONS.find((q) => q.code === nation)!, first = r.pick(firstNames(nation, gender)), pool = NAMES[nation]!.l.split(' ')
  let last = r.pick(pool), f = first; for (let i = 0; i < 30 && taken.has(f + last); i++) { f = r.pick(firstNames(nation, gender)); last = r.pick(pool) }
  taken.add(f + last)
  const type = r.gauss(0, 4.5), jb = type + n.strength.jump * 0.55, xb = -type + n.strength.xc * 0.55, skills = makeSkills(r, base, jb, xb)
  const style: RaceStyle = skills.sprint > skills.endurance + 5 ? 'closer' : r.pick(['front', 'pack', 'pack', 'climber', 'closer'] as RaceStyle[])
  return { id, first: f, last, nation, gender, birthYear, massKg: Math.round(gender === 'm' ? r.gauss(65, 3) : r.gauss(54, 3)), skills, potential: 0, style, look: { face: r.int(0, 4), skin: nation === 'JPN' ? 3 : r.int(0, 3), hair: r.int(0, 9), hairColor: nation === 'JPN' ? 4 : r.int(0, 6), build: r.next() * 0.8, height: gender === 'm' ? r.range(0.97, 1.05) : r.range(0.92, 1.0) } }
}
const WORLD_CLASS = 80
/** World-class athletes replace the strongest invented seniors, the others whoever is closest in strength. The field keeps its size. */
function seatRealAthletes(invented: Athlete[], year: number): Athlete[] {
  const field = [...invented]
  const real = activeField().sort(strongFirst)
  for (const athlete of real) {
    const rating = overall(athlete.skills), strength = rating >= WORLD_CLASS ? 99 : rating
    let seat = -1
    field.forEach((other, i) => {
      if (other.gender !== athlete.gender || year - other.birthYear <= 20) return
      if (seat < 0 || Math.abs(overall(other.skills) - strength) < Math.abs(overall(field[seat]!.skills) - strength)) seat = i
    })
    if (seat >= 0) field.splice(seat, 1)
  }
  return [...real, ...field]
}
/** World field for a season. Strength follows a smooth curve from the best to the last starter. */
export function makeRoster(seed: number, year: number, { real = true } = {}): Athlete[] {
  const out: Athlete[] = [], taken = new Set(REAL_ATHLETES.map((a) => a.first + a.last))
  const group = (g: Gender, count: number, top: number, drop: number, jun: boolean) => {
    for (let i = 0; i < count; i++) {
      const r = makeRng(hashSeed(seed, g, jun ? 'j' : 's', i)), q = i / (count - 1), base = top - drop * q ** 0.82, nation = i < 6 ? NATIONS[(i + r.int(0, 1)) % 6]!.code : pickNation(r).code
      const age = jun ? r.int(17, 20) : r.int(21, 31), a = makeAthlete(r, `${g}${jun ? 'j' : ''}${i}`, nation, g, base, year - age, taken)
      a.potential = Math.round(clamp(jun ? r.gauss(80 - 10 * q, 6) : overall(a.skills) + Math.max(0, 27 - age) * r.range(0.2, 1.4), overall(a.skills), 96)); out.push(a)
    }
  }
  group('m', 64, 87, 27, false); group('w', 48, 84, 28, false); group('m', 40, 66, 18, true); group('w', 34, 64, 18, true)
  return real ? seatRealAthletes(out, year) : out
}
/** Development between two seasons: growth towards the potential, decline after thirty. */
export function ageAthlete(a: Athlete, year: number, r: Rng): Athlete {
  const age = year - a.birthYear, ov = overall(a.skills), room = a.potential - ov, step = age < 22 ? 0.42 : age < 26 ? 0.26 : age < 30 ? 0.08 : -0.0, s = { ...a.skills }
  for (const k of SKILL_KEYS) { let d = room * step * r.range(0.5, 1.4) + r.gauss(0, 1); if (age >= 30) d -= (age - 29) * (k === 'jumpPower' || k === 'sprint' ? 0.8 : k === 'consistency' || k === 'mental' ? -0.4 : 0.45); s[k] = Math.round(clamp(s[k] + d, 20, 97)) }
  return { ...a, skills: s }
}
export const strongFirst = (a: Athlete, b: Athlete) => overall(b.skills) - overall(a.skills)
export { jumpRating, xcRating, overall }
