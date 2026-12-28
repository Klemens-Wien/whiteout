# Controls

Design and evidence for the control scheme of both disciplines. Labels in brackets state how well a claim is supported.

## Promise

One thumb steers, the other thumb is the athlete's push. Every push-off on the screen comes from a tap of the player, and
whoever finds a calm, matching rhythm skis faster with less effort. [Preference, from the brief]

Rules that stay fixed [Project invariant]:

- The simulation is deterministic and runs in fixed steps. Player inputs are recorded and can be re-run on the server.
- Help never changes distances, marks, opponents or physics. It only damps the player's own errors or presses a button in
  time.
- No action needs a permanent hold to go fast, and fast hammering never pays off.
- Every action exists on touch, keyboard and gamepad.

## Devices

| Action | Touch | Keyboard | Gamepad |
|---|---|---|---|
| Steer, balance | Left thumb, anywhere on the left half | Arrow left/right or A/D | Left stick or D-pad |
| Lean in the air | Left thumb up/down | Arrow up/down or W/S | Left stick |
| Push off, tuck, crouch, take-off, telemark | Right half of the screen | Space | A or right trigger |
| Parallel landing | Button "Parallel" | Left Shift or P | B |
| Brake | Button, or swipe down on the right half and hold | Arrow down or S | B or left trigger |
| Look around | Drag on the upper 36 % of the right half | Q/E | Right stick |
| Change camera | Camera button | C | Y |
| Pause | Pause button | Escape | Menu |

Keys and gamepad buttons can be reassigned in the settings. An assignment is taken away from every other action of the
same discipline, so one key never does two things at once; an action left without a key is listed. Escape stays fixed.

Code: `src/input/actions.ts` (bindings), `src/input/input.ts` (one set of controls from all devices),
`src/input/raceIntent.ts` and `src/input/jumpIntent.ts` (what a press means in this moment), `src/input/levels.ts`.

## Cross-country

### Rules

1. A tap starts a push-off at once: the athlete changes sides, the skis bite, sound and snow follow in the same step.
2. The time between two taps is the stroke length. The terrain has a natural stroke length `T0` (1.25 s on descents,
   1.15 s on the flat, 0.86 s on a steep climb). Taps at `T0` give race pace, two thirds of `T0` is a sprint, longer
   strokes give less power.
3. A tap under 55 % of `T0` comes before the weight is back on the ski. It does not fire, costs rhythm and is reported.
4. Without a tap the athlete glides on the standing ski, recovers, and slows down.
5. Regular intervals build up rhythm (up to +5.5 % thrust), irregular ones lose it.
6. Power above the critical power empties the reserve, power below refills it. An empty reserve forces easy pace.

Decision for the player on every slope: spend reserve by tapping faster, or lengthen the stroke and save it.

### States of one stroke

| State | Enter | Leave | Feedback |
|---|---|---|---|
| Push | Tap accepted | After 40 % of the stroke | Push pose, snow, pole sound, ring flashes |
| Glide | Push finished | Next tap | Ring closes towards the moment of the current rhythm |
| Waiting | 1.5 stroke lengths without a tap | Next tap | Ring stays closed and dims, power fades out |
| Hasty | Tap under 55 % of `T0` | Next regular tap | Red ring, dull tick, "zu hastig" |
| Tuck | Hold on a descent | Release, or the descent ends | Tuck pose, button reads "Hocke" |
| Brake | Brake held | Release | Plough pose, spray |

### Prototypes and comparison

All three are playable and can be chosen in the settings.

- **A, beat**: the former scheme. The game sets the beat, four tempo buttons set the effort.
- **B, stroke**: the rules above. The tap interval sets the effort.
- **C, load**: like B, but the push is charged by holding and fired by releasing. The charge adds a second skill.

Measured with `node --experimental-strip-types tools/control-lab.ts`: 2.5 km on four real venues, four seeds, mean time in
seconds. Simulated players share one energy plan and differ only in motor noise (4, 8 and 16 % of the interval).
**These are simulated players. No human has played the comparison yet.** [Measured, simulated]

| Player | A beat | B stroke, Standard | C load | B, Einfach | B, Profi |
|---|---|---|---|---|---|
| precise (4 %) | 392.6 | 393.0 | 394.4 | 392.5 | 393.9 |
| average (8 %) | 394.5 | 397.2 | 403.9 | 396.3 | 400.0 |
| clumsy (16 %) | 398.5 | 412.5 | 426.0 | 401.7 | 424.7 |
| hammers, 5 to 6 taps per second | 404.6 | 459.4 | 444.1 | 458.8 | 459.9 |
| alternates short and long | not run | 430.9 | 427.6 | not run | not run |
| holds the button all the time | 403.6 | does not finish | does not finish | not run | not run |
| never taps | 403.6 | does not finish | does not finish | not run | not run |

An opponent of equal strength needs 393.5 s.

What the numbers say:

- **A explains why the old controls felt unsatisfying.** Doing nothing at all costs 2.3 % against an average player. The
  tap decorated a race that ran by itself.
- **B separates players by 5 %** between clumsy and precise on Standard and by 2.3 % on Einfach. The average player needs
  one push per second, 63 per minute, which is a real skating cadence rather than a tapping contest.
- **C is harder without being richer.** The clumsy player loses 8 % and there is no new decision, only a second way to
  miss.

Decision: B for all three levels. A and C stay available, because the settings already carry them and some players like a
given beat.

Evidence for the noise levels: in tapping studies the smallest relative variability lies around 3 to 4 % of the interval,
and trained musicians are steadier than others ([Repp and Su 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3677131)). Read
as a search excerpt only. The 8 and 16 % for average and clumsy players are assumptions.

### Dead ends

- Letting hasty taps fire with little power: hammering then cost 45 % and felt like a punishment for one slip. Now the
  tap is ignored and only the rhythm suffers.
- Judging regularity against the last single interval: one late tap spoiled two verdicts. The comparison now uses a
  smoothed stroke length.
- Clipping the thrust before applying the push pulse: the pulse lost its peak and every scheme B player was too slow.
- Automatic strokes on Einfach after exactly one stroke length: they overtook taps that came slightly late, and Einfach
  was slower than Standard. They now wait 1.35 stroke lengths.
- Reading "telemark released" from the landing choice: athletes without a player lost their telemark. Standing up is now
  its own input.

## Ski jumping

| Phase | Task | Input |
|---|---|---|
| In-run | Keep the point in the centre of the ring, stay low | Left thumb balances, right thumb held keeps the deep crouch |
| Take-off | Extend exactly at the edge | Release (Standard, Profi) or tap (Einfach) |
| Flight | Hold the lean against gusts | Left thumb |
| Landing | Prepare early enough, then ride it out | Press for the telemark, on Profi hold it, second button for a parallel landing, left thumb balances |

- Letting go long before the edge only raises the athlete and costs in-run speed. The jump fires when the edge is less
  than 1.2 s away, so a slip in the in-run does not ruin the jump. [Risk control]
- The cue bar runs for 1.4 s and ends at the ideal moment. A device with input delay can shift the cue forward by up to
  120 ms. [Risk control]

## Levels

| | Einfach | Standard | Profi |
|---|---|---|---|
| Push scheme | stroke (B) | stroke (B) | stroke (B) |
| Take-off | tap | hold and release | hold and release |
| Balance help | 0.85 | 0.45 | 0 |
| Corner help | 0.9 | 0.55 | 0 |
| Perfect window | ±12 % | ±8 % | ±5.5 % |
| Strokes that continue alone | 3 | 0 | 0 |
| Tuck and brake | automatic | by hand | by hand |
| Missed take-off and landing | triggered late by the game | by hand | by hand |
| Telemark | press | press | press and hold |

All values can be changed one by one in the settings. Boards and online races use one fixed set for everybody.

## Tutorial

Eight lessons, each with one new action, one goal and an immediate check: steer, push off, find the rhythm, sprint, climb
and descend, take-off, flight, landing. Every lesson can be started, repeated or left at any time. The instruction names the
keys and the push scheme the player has really set. Lessons run on the Ramsau venue.

The starting places are searched on the loop: a flat stretch, and a climb followed by a descent. The lesson for climb and
descent can take a minute; the others end within a few seconds.

Code: `src/game/lessons.ts` (goals and checks), `src/game/lessonFlow.ts` (start and end), `src/ui/Tutorial.tsx`.

## Accessibility

Keys and gamepad buttons can be reassigned. Button size, position, opacity, handedness and stick sensitivity can be set.
Holding is never needed on Einfach. Colour is never the only cue: ring, text and sound change together.

## Acceptance

| Criterion | Result |
|---|---|
| Hammering is slower than calm tapping at race pace | met: 459.4 s against 397.2 s |
| Never tapping or holding all the time does not finish near the field | met: does not finish |
| Clumsy to precise lies between 2 % and 8 % | met: 5.0 % on Standard, 2.3 % on Einfach, 7.8 % on Profi |
| A precise player is not slower than in the former scheme | met within 0.1 % |
| A recorded race gives the same time when re-run | met, `tests/controls.test.ts` |
| Controls do not overlap or leave a 667 x 375 screen | layout arithmetic tested at button sizes 0.9 to 1.35 |
| It feels good under two real thumbs | **open**, needs a person with a phone |
