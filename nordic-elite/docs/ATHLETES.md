# Athletes, outfits and bibs

## Three kinds of athletes

| Kind | Where | In the game |
|---|---|---|
| Active | `src/data/athletes/activeMen.ts`, `activeWomen.ts` | Part of the World Cup field, selectable |
| Former | `src/data/athletes/former.ts` | Never in the field on their own, selectable by the player |
| Invented | `src/data/roster.ts` | Fill the field and the junior and continental cups |

The athlete screen labels every person as "Aktiv", "Ehemalig" or "Erfunden". Lists can be filtered by class, status and
nation.

## What is a fact and what is not

- Name, nation, status, birth date, club, results and achievements of real athletes come from the sources stored in the
  `sources` field of each record. On 28 December 2026 every record was compared with the full pages of Wikipedia (English)
  and Olympedia. Pages of the FIS, olympics.com, teamusa.com, salzburg24.at and other news sites could not be opened from
  the build environment. Facts that rest on those alone were read as search excerpts: the state of the 2026/27 season, the
  Summer Grand Prix wins of Ema Volavšek and the end of Tim Hug's career.
- A missing value is shown as "nicht belegt". When no source states a birth date, `assumedBirthYear` lets the career
  mode age the athlete. It is never displayed.
- **Appearance is invented.** Face, hair, skin tone and build follow from a hash of the id. No photographs were used.
- **Game strength is our own estimate** (`game.jump`, `game.xc`), shown as such.
- Career mode simulates the future. Results of real people in a career or season of the game are fiction.

### Gaps

- No active athlete with a verifiable source was found for Sweden and Switzerland. Both nations have one or more former
  athletes and otherwise invented starters.
- Birth dates are missing for Minja Korhonen and Katharina Gruber. Neither has a page in the sources that could be opened.
- Laurent Muhlethaler is on Wikipedia's list of retirements for 2025/26. A statement of their own was not found.
- Johannes Lamparter has 23 World Cup wins by the season pages 2024/25 and 2025/26, 13 by the box on their own page. The
  game uses 23, because both season pages agree.

### Errors found by reading the full pages

| Record | Error | Now |
|---|---|---|
| Samuel Costa, Alessandro Pittin, Laurent Muhlethaler | listed as active | former, no longer in the World Cup field |
| Kacper Jarząbek | the source link led to Miłosz Krzempek | own Olympedia page |
| Franz-Josef Rehrl | figures of February 2024 dated December 2026 | correct date |
| Julian Schmid, Johannes Rydzek | team gold of the 2025 championships missing | added |
| Ida Marie Hagen, Vinzenz Geiger | win totals out of date (26, "at least 16") | 32 and 19 |
| Gašper Brecl | assumed birth year 2001 | 18 November 1999 |

Eight active athletes were added to close gaps: Marco Heinis, Maël Tyrode, Aaron Kostner, Sora Yachi, Wille Karhumaa,
Katharina Gruber, Marte Leinan Lund and Jenny Nowak. The game now has 56 real athletes: 25 active men, 12 active women, 18 former
men and one former woman.

- Names and results of real people are used for information. Whether a commercial release needs consent has to be settled
  with the athletes, their federations and the FIS before such a release.

## Measured: body mass outweighs skill

`tools/probe-season.ts` plays whole seasons without a player. With a random body mass of 61 to 68 kg, an athlete of 62 kg
won up to 11 of 14 events against equally rated rivals, because the flight model rewards low mass. No source gives a
body mass, so all real athletes use the same neutral value (64 kg and 54 kg). After that the overall wins of four
simulated seasons went to two different men, and nine different men won events.

## Outfits

`tools/assets/build_national_suits.py` draws one sheet per nation with three colour regions for jumping and three for
skiing. 15 nations have their own cut lines, sleeves, legs, helmet shell and headband. The designs are ours and carry no
trademarks of teams, federations or suppliers.

`src/render/athlete/suits.ts` keeps one byte per pixel of a decoded sheet. All 15 sheets take 23 MB that way, 94 MB as
RGBA.

## Movement and faces

Every athlete has an own manner of moving, derived from the id (`src/render/athlete/manner.ts`): arm height, crouch, lean, roll, head. The values are invented and small, they never touch the simulation. Fatigue is a continuous value from the race and lowers the body, slows the arms and opens the mouth. Behind the finish line an athlete stands bent, leans on the poles, kneels or lies down, depending on habit and fatigue.

Faces blink, look around and hold on to a point in the world such as the camera of the ceremony (`face.ts`). Joy, effort and breath are the three expressions.

## Bibs

The number is printed on all three levels of detail. The two simple models carry no texture coordinates, so the shader wraps the print around the chest (`BIB_WRAP` in `materials.ts`). The constants are fitted to the bib mesh and have to be fitted again if `build_athletes.py` changes the torso.

| Bib | Colour | Source |
|---|---|---|
| Overall leader | Yellow, outranks the others | [FIS marketing guide 2024/25](https://assets.fis-ski.com/f/252177/x/254c47dfbd/marketing-guide-nordic-combined-2024-25.pdf), [World Cup rules men](https://assets.fis-ski.com/f/252177/x/417180b3d1/wcnc-m_24-25_rules_e.pdf) |
| Best jumper | Blue | same |
| Best skier | Red | same |

- The [FIS advertising rules 2024/25](https://assets.fis-ski.com/f/252177/x/ed74f844cc/advertising-rules-alpine-nordic-2024-25.pdf)
  ask for start numbers of at least 10 cm in individual and 8 cm in team events, plus small side numbers. The bib texture
  follows this with large numbers on chest and back and small ones at the side.
- All four documents were read as search excerpts only. A detailed specification of the jumping bib was not found.
- When the overall leader also leads a special ranking, the blue or red bib passes to the next athlete in that table.
  This hand-down is a choice of the game.
- Points for the two special rankings follow the World Cup table, awarded for the best jump result and the best skiing
  time of every individual event. This is also a choice of the game.
