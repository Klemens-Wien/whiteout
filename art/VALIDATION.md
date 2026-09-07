# WHITEOUT art acceptance

Studio review completed with Blender 5.2.1 LTS and the portable factory's Cycles CPU renderer. The actual 768 × 768 PNG for each final candidate was opened and inspected before its review decision. The factory validated every candidate, archived each approved snapshot and published immutable releases. `factory_bridge.py` then verified the exact release file set, file sizes, SHA-256 values and matching approval fingerprint before copying each runtime GLB and editable source.

| Asset | Triangles | Raw primitives | Raw bytes | Dimensions X / Y / Z in metres |
| --- | ---: | ---: | ---: | --- |
| Rider | 13,276 | 8 | 488,380 | 0.6415 / 1.786 / 1.85 |
| Snow pine | 644 | 1 | 55,572 | 2.6763 / 5.3866 / 2.3847 |
| Snow slate | 92 | 1 | 13,040 | 2.5092 / 1.61 / 1.7069 |
| Resort flag | 928 | 1 | 38,604 | 1.2402 / 3.485 / 0.38 |
| Summit lodge | 3,960 | 1 | 217,032 | 5.86 / 4.92 / 4.928 |

These are exported artifact measurements, not runtime draw-call measurements. Every GLB contains one original 128px color atlas. Rider uses two PBR materials because its visor is glossy; every prop uses one material. Roughness and metallic values are constants. No normal map, collision mesh, skin weights, embedded animation clips, AO bake or LODs are delivered. The generic factory's `geometry.json` lists a normal channel for polygon profiles even when a custom recipe supplies only base color; actual GLB material texture slots and this document establish the delivered channels.

The rider has a covered face, cyan visor, orange jacket, navy trousers, bent side stance, boots, bindings and a cambered board. Initial rotation-bearing construction meshes made the factory's transformed bounds conservative: the first rider reported 1.8623m high and placed its board about 0.076m above the ground origin. Baking mesh rotations before factory merging corrected the bound to 1.786m and board contact to Y zero. The earlier approved rider snapshot remains in the local factory review archive; the corrected GLB is the only runtime version.

The snow pine's caps were enlarged and its tiers spaced deliberately to remove intersecting patches. The slate cap was raised to eliminate an inset top ring. Pennant stripes were placed on both sides so the insignia survives the chase view. The final renders show continuous snow caps, readable tier silhouettes and clear resort markings. The lodge is an exterior landmark with warm windows, timber walls and a thick snow roof.

Every named rider part is a direct child of `rider_root`. Rest translations in GLB metres are:

| Node | X | Y | Z |
| --- | ---: | ---: | ---: |
| rider_root | -0.05825 | -0.031 | 0.015 |
| torso | 0 | 0.97 | 0 |
| head | 0.055 | 1.44 | 0 |
| arm_l | 0.055 | 1.365 | -0.257 |
| arm_r | 0.055 | 1.365 | 0.257 |
| leg_l | -0.015 | 0.895 | -0.1683 |
| leg_r | -0.015 | 0.895 | 0.1683 |
| board | 0 | 0 | 0 |

All semantic part rest rotations are identity. Preserve the root and child mesh rest transforms; animate semantic pivots relative to rest. The model faces negative Z, so the game's positive Z downhill convention uses a separate wrapper rotated by π around Y. Exact values and node child indices are retained in `releases/rider.json`.

Studio acceptance does not establish target-engine material parity, articulation, terrain collision or runtime performance. The parent integration task owns headed DEV-lab front/side/back inspection and actual game acceptance with the `?meshopt` optimizer enabled. The optimizer must preserve the named pivot hierarchy, including its extras, through pruning and compression.

The bridge's focused tests cover an exact approved archive, changed GLB bytes, an extra unreviewed file, a rejected review and a stale review fingerprint. All five passed. `python3 art/factory_bridge.py verify` also confirmed that all five runtime assets and retained `.blend` files match their release receipts.

## Runtime integration findings

The parent integration task captured a headed RTX 4080 rider lab frame at `wip/whiteout/rider-front.png`. That actual image was inspected: orange/navy separation, cyan visor, rescue pack, boot bindings and board ground contact survive `?meshopt`. It presents the side stance with a readable body silhouette. This still does not certify every animation state.

Portable lesson: meshopt may deliver positions as normalized integer buffer attributes. Baking a world matrix directly into that geometry writes metre coordinates back into integer storage and truncates or wraps them. WHITEOUT's initial instanced props collapsed into short dark fragments for this reason. `propGeometry.ts` expands position accessors into Float32 storage before applying the full mesh world matrix, retains every submesh/material, and recomputes bounds. The isolated headed frame `wip/whiteout/mountain-final-isolated.png` was inspected after the fix and shows complete snow-pine silhouettes, rocks and a full lodge. The focused normalized-attribute test verifies transformed points `[-13, 4, 9]` and `[-7, 9, 5]`; another checks multi-mesh preservation.

Product lesson: streamed instancing must store local instance positions. Prop instance matrices are now relative to a nearby tile anchor, preventing large absolute mountain coordinates from entering Float32 instance transforms. Stripe vertices also use their feature's local origin and explicitly dispose their owned geometry when streamed out.

Product lesson: a rail rotated by the course's nominal slope both shortens its world-Z extent and ignores terrain ripples. `railGeometry.ts` samples the same `terrainHeight` used by grinding at intervals no longer than two metres, with exact authored start and end Z. Support legs begin at the local sampled snow surface. Four course tests verify the rendered top against the simulation contact height and full rail extent.

Product lesson: tile-local averaged normals disagree at shared edges even when terrain heights match. Terrain geometry now derives normals from the shared height function at identical world positions. Three focused geometry tests verify lateral and downhill border parity and a sample row five millimetres after a kicker lip; that row prevents the former three-metre rendered slope after an abrupt physical drop. Nine renderer geometry tests passed in total. The parent task owns the final combined gameplay and performance checks.
