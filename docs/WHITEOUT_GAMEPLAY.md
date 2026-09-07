# WHITEOUT gameplay contracts

Product decisions for WHITEOUT 1.0. `systems/simulation.ts` owns movement and collision at a fixed 60 Hz. Its state contains plain numbers and an event ID; it imports the same terrain height and features used by the scene. +Z is downhill, +X is right, and speed is metres per second. Display kilometres per hour as speed × 3.6.

The normal speed target is 30 m/s. Tuck raises it to 37 m/s, boost to 47 m/s, and braking brings it toward 9 m/s. Carving eases lateral velocity toward the requested direction and turns the rider heading into the velocity. Air steering is deliberately slower. Hold jump to charge for 0.625 seconds and release to pop; even a tap has useful airtime. Ramp lips and halfpipe banks launch automatically. The launch uses the actual rendered lip height, so the board leaves the physical ramp rather than crossing through it.

Rotation and grab controls apply only while airborne. A spin awards 220 points per 180 degrees, a flip awards 600 per completed rotation, each distinct grab awards 260, and a cork awards 900 after 0.6 seconds. Grabs cannot be farmed by repeatedly pressing the same button during a jump. Rotation release assists toward a valid landing angle. Assistance can be disabled for a tighter landing window. Touch controls use the same held input and one-shot release commands as keyboard and controller input.

Airborne points are pending until landing. A clean landing adds 100 points and applies the current multiplier; successfully chaining landings increases the multiplier to a maximum of eight. Seven grounded seconds without another landing reset it. Landing points restore boost. Rails catch a descending rider within a small lateral window and add 180 pending points per second. Jumping or carving off a rail banks its slide before launching.

A collision or an unaligned landing clears the entire live score, pending points and multiplier. The tumble lasts 1.8 seconds, followed by a safe downhill respawn with three seconds of collision protection. Best results from earlier saves remain records. Finite courses finish at their authored distance. The Infinite has length zero and never emits a finish event.

`components/gameStore.ts` owns the accumulator and mutable simulation. The scene calls `tick(seconds)` once per frame, then reads `getPreviousRider()`, `getRider()` and `getAlpha()` for presentation. Position may interpolate; an event ID, wipeout, finish, respawn or other discrete transition must not. HUD subscribers receive immutable snapshots at 20 Hz. Menus and settings publish immediately. Neither the terrain nor the scene tree should subscribe to the entire HUD snapshot.

Keyboard, touch and gamepad inputs are separate sources. Releasing one source cannot release jump while another source still holds it. A quick press and release between simulation steps is latched, and catch-up stepping consumes that release only once. Losing focus, hiding the document, or stalling longer than 300 ms pauses the run and clears input. Resume starts a fresh clock, with no catch-up movement. The controller Start button also resumes from pause.

Saved data uses the `whiteout-v1` local storage key. Malformed records and settings are sanitized, and unavailable storage cannot interrupt gameplay. Records save every ten simulation seconds and on finish, restart or exit. The best score, greatest distance, best combo, fastest completed time and best completed medal are independent records.

Audio uses an original 132 BPM synthesizer pattern, filtered noise for wind and board contact, and short sounds observing simulation event IDs. An AudioContext starts only from a run/resume gesture. Sound and music gains are independent. Pause suspends the context, finish lets the last chord decay, and input-component teardown disposes the audio graph.

## Deterministic verification

The pure fixtures cover terrain contact on every map, jump charging, ground trick exclusion, clean landing banking, ramp lip launches, halfpipe transitions, rail entry and exit, collision score loss and recovery, finite finish, distant endless travel, all grabs, spin/flip/cork scoring, assistance and saved-record validation. Store fixtures cover input edges, immutable 20 Hz snapshots, hidden tabs and scheduling stalls.

The same 900-tick command stream produces identical full rider states with 30, 45, 60, 144 Hz and jittered presentation intervals. This test found a portable starter-clock defect: the prior `1e-9` scaled rounding tolerance could produce 899 ticks at a nominal 15,000 ms boundary after floating-point accumulation. The `1e-6` scaled tolerance resolves that discrepancy without allowing any meaningful early step. This regression remains in `simulation.test.ts`.

DEV builds expose `window.__WHITEOUT` for the isolated snowboard lab and repeatable browser integration: `snapshot()`, `start(map, seed)`, `input(partial)`, `patch(partialRider)`, `pause()`, `resume()`, and `step(tickCount, input)`. It is removed from production through `import.meta.env.DEV`. These are verification controls, not player-facing mechanics. Use an isolated fixed fixture for system measurements and the playable route for visual integration.
