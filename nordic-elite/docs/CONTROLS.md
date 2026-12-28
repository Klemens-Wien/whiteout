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

## Cross-country

### Verbs

| Verb | Touch | Keyboard | Gamepad |
|---|---|---|---|
| Choose the line | Left thumb, anywhere on the left half | Arrow left/right | Left stick |
| Push off | Tap on the right half | Space | A or right trigger |
| Tuck | Hold on the right half on descents | Hold Space | Hold A or right trigger |
| Brake | Brake button, or swipe down and hold | Arrow down | B or left trigger |
| Change camera | Camera button | C | Y |

### Rules

1. A tap starts a push-off at once: the athlete changes sides, the skis bite, sound and snow follow in the same step.
2. The time between two taps is the stroke length. The terrain has a natural stroke length `T0` (about 1.2 s on the flat,
   0.85 s on a steep climb). Taps at `T0` give race pace, shorter intervals give more power, longer ones less.
3. A tap much earlier than the ski can glide out (under 55 % of `T0`) is a hasty push: little power, high cost.
4. Without a tap the athlete glides on the standing ski, recovers, and slows down.
5. Regular intervals build up rhythm (up to +5.5 % thrust), irregular ones lose it.
6. Power above the critical power empties the reserve, power below refills it. An empty reserve forces easy pace.

Decision for the player on every slope: spend reserve by tapping faster, or lengthen the stroke and save it.

### States of one stroke

| State | Enter | Leave | Feedback |
|---|---|---|---|
| Push | Tap accepted | After about a third of the stroke | Push pose, snow, pole sound, ring flashes |
| Glide | Push finished | Next tap | Ring closes towards the moment of the current rhythm |
| Waiting | Interval passed without a tap | Next tap | Ring stays closed and dims, power fades out |
| Hasty | Tap under 55 % of `T0` | Next regular tap | Short red ring, "zu hastig" |
| Tuck | Hold on a descent | Release, or the descent ends | Tuck pose, button reads "Hocke" |
| Brake | Brake held | Release | Plough pose, spray |

### Prototypes to compare

- **A, beat**: the former scheme. The game sets the beat, four tempo buttons set the effort.
- **B, stroke**: the rules above. Tap interval sets the effort.
- **C, load**: like B, but the push is charged by holding and fired by releasing. The charge adds a second skill.

## Ski jumping

| Phase | Task | Input |
|---|---|---|
| In-run | Keep the point in the centre of the ring, stay low | Left thumb balances, right thumb held keeps the deep crouch |
| Take-off | Extend exactly at the edge | Release. Optional setting: tap instead |
| Flight | Hold the lean against gusts | Left thumb |
| Landing | Prepare early enough, then ride it out | Press and hold for the telemark, second button for a parallel landing, left thumb balances |

- Letting go long before the edge only raises the athlete. The jump fires when the edge is less than 1.2 s away, so a
  slip in the in-run does not ruin the jump. [Risk control]
- The cue bar runs for 1.4 s and ends at the ideal moment. A device with input delay can shift the cue forward by up to
  120 ms. [Risk control]

## Levels

| | Einfach | Standard | Profi |
|---|---|---|---|
| Balance help | 0.85 | 0.45 | 0 |
| Corner help | 0.9 | 0.55 | 0 |
| Rhythm window | wide | normal | narrow |
| Tuck and brake | automatic | by hand | by hand |
| Landing | set automatically if the player misses the moment | by hand | by hand, telemark must be held |
| Push | stroke (B) | stroke (B) | chosen after the comparison |

All values can be changed one by one in the settings. Boards and online races use one fixed set for everybody.

## Tutorial

Eight lessons, each with one new action, one goal and an immediate check: steer, push off, find the rhythm, sprint, climb
and descend, take-off, flight, landing. Every lesson can be repeated or skipped.

## Accessibility

Keys and gamepad buttons can be reassigned. Button size, position, opacity, handedness and stick sensitivity can be set.
Holding is never needed on "Einfach", apart from the take-off crouch, which can be switched to a tap. Colour is never the
only cue: ring, text and sound change together.

## Acceptance

1. A simulated player who hammers (6 taps per second) is slower than one who taps calmly at race pace.
2. A simulated player who never taps, or holds permanently, does not finish near the field.
3. Time gained by better rhythm between a clumsy and a precise player lies between 2 % and 8 %.
4. At equal precision, tap-driven effort reaches the finish no slower than the former beat scheme.
5. A recorded race gives the same time when re-run.
6. On a 667 x 375 screen no control overlaps another or leaves the safe area.
