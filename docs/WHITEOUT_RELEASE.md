# WHITEOUT release verification

The game is built on the upstream starter commit `d5f62cb`. Local development is on `feat/whiteout-1.0`; no external deployment is implied by this local release.

## Rendering findings

The headed inspection browser reports ANGLE on an NVIDIA GeForce RTX 4080 through OpenGL ES 3.2. The inspected viewport is 1440×900; the phone layout is checked at 390×844 in desktop Chromium. That verifies the responsive interface, not physical phone GPU performance.

The optimized rider preserves seven articulation pivots, all child transforms and board contact. The rendered figure is deliberately stylized, with rigid articulation rather than a deforming skin rig. Front, side and rear views were inspected at `/labs/snowboarder`; the mountain and grab pose were inspected at `/labs/snow-mountain` before the main route was connected. The original source, reviewed bytes and release hashes remain in `art/`.

The first scenery import exposed normalized integer positions in meshopt output. Transforming these attributes directly overflowed their encoded range and collapsed the pines and lodge. The import now expands position and normal attributes into floating point before baking transforms; it retains mesh compression and all submeshes. Tests cover that exact failure. Rails are sampled from the same terrain height used by the rider; they reach the same world endpoints. Terrain tiles use a shared gradient for border normals and extra rows around ramp lips. Generated stripe, rail and terrain geometries are disposed when streamed out.

The chase camera follows an interpolated 60 Hz rider. Terrain is held in 36 tiles, each 120×192 metres, and follows a floating origin in both horizontal axes. Scenery uses instanced meshes; finite courses and the endless mountain use the same terrain/collision contract. Powder emission uses elapsed presentation time. The player shadow follows the sampled snow normal. Focus loss or a scheduling stall pauses the run instead of advancing through an unseen crash.

## Interface findings

The full menu, HUD, settings, guide, pause, wipeout and results views were inspected at desktop and phone sizes in `/labs/whiteout-ui`. The inherited global CSS suppressed native checkboxes and focus outlines; WHITEOUT restores both. Small-screen wordmark wrapping was corrected after viewing the actual 390px frame. Settings controls, visible keyboard focus, Escape behavior, scrolling and invalid-seed rejection were exercised. Touch buttons use independent input sources and pointer cancellation discards a held jump without launching it.

Temporary evidence is kept under `wip/whiteout/`, with repeatable browser tooling in `scripts/whiteout-browser.mjs` and `scripts/verify-whiteout-gameplay.mjs`. Studio evidence and release provenance are durable under `art/`; runtime captures remain local.

## Validation status

The final integrated browser run and repository checks are recorded below after execution. Earlier focused results: 26 gameplay/input tests, nine geometry/import tests, and five publication-integrity tests passed. These counts are not a substitute for the final combined run.
