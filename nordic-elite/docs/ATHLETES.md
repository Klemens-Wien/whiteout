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
  `sources` field of each record. They were read as search excerpts in December 2026. The pages themselves could not be
  opened from the build environment, so a check against the full pages is still open.
- A missing value is shown as "nicht belegt". When no source states a birth date, `assumedBirthYear` lets the career
  mode age the athlete. It is never displayed.
- **Appearance is invented.** Face, hair, skin tone and build follow from a hash of the id. No photographs were used.
- **Game strength is our own estimate** (`game.jump`, `game.xc`), shown as such.
- Career mode simulates the future. Results of real people in a career or season of the game are fiction.

### Gaps

- No active athlete with a verifiable source was found for Sweden and Switzerland. Both nations have one or more former
  athletes and otherwise invented starters.
- Birth dates are missing for Einar Lurås Oftebro, Samuel Costa, Niklas Malacinski, Gašper Brecl, Minja Korhonen,
  Johannes Rydzek, Kenji Ogiwara, Akito Watabe, Tim Hug and Bill Demong.
- Sources disagree on the number of World Cup wins of Johannes Rydzek (17 or 18). The record says so.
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

## Bibs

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
