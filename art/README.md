# WHITEOUT art factory

These are original, project-owned Blender recipes and reviewed game exports. The portable factory is a separate checkout at `/home/telephoneheater/Projects/BlenderArtFactory` on this workstation. Build commands accept any equivalent checkout through `--factory` in the project bridge script.

The direction is readable winter sports equipment at a chase camera distance of roughly 6–10 metres: safety orange outerwear, midnight navy fabric, cyan glass and pale snow. The rider uses a deliberate crouched side stance, helmet and covered face, rounded board tips, bent limbs, cuffs, a rescue pack and visible bindings. A single original palette atlas batches each articulated section; the visor alone uses a gloss material. The environment family uses sharply faceted layered boughs, wind-packed rock caps, bent resort pennants and timber lodge construction.

The source authoring convention is Blender Z up and positive Y forward. GLB exports use positive Y up and negative Z forward, metres, and ground-center normalization. Runtime places the rider root at scale one and rotates its root by π around Y to face the game's positive Z downhill direction. The seven named rigid parts are `torso`, `head`, `arm_l`, `arm_r`, `leg_l`, `leg_r`, and `board`, all children of `rider_root`. There are no skin weights or embedded animation clips: the game animates these deliberate pivots.

Factory `work/` keeps retained source, candidates and local visual evidence. `published/` holds immutable, hash-checked factory releases. Only reviewed GLBs are copied into the owning feature's runtime asset directory by the publication bridge. The bridge verifies release archive hashes before every copy and records exact runtime SHA-256 values. Build outputs remain local; authored profiles, recipes, source `.blend` files, release manifests and runtime GLBs are retained for reproducibility. The factory's studio review is separate from the game's headed DEV-lab acceptance.

Run from the game checkout:

```bash
python3 art/factory_bridge.py build --asset rider
python3 art/factory_bridge.py validate --asset rider
```

Open the actual render at `art/work/whiteout-rider/rider/previews/studio.png` before recording a new decision. From the chosen factory checkout, run `python3 -m factory review` with the absolute project profile and output root, the asset ID, a reviewer name, an honest engine-check scope, and notes describing the inspected result. Changed candidate bytes need a fresh review. Then publish the reviewed release into the owning runtime folder:

```bash
python3 art/factory_bridge.py publish --asset rider
python3 art/factory_bridge.py verify
python3 -m unittest discover -s art -p 'test_*.py'
```

Add `--factory /path/to/BlenderArtFactory` when using another machine. The bridge never generates an approval. Its `publish` action calls the factory's existing gate and refuses an unreviewed or altered release. Import runtime GLBs with `?meshopt`; the game's optimizer must preserve semantic articulation pivots. See `VALIDATION.md` for measured artifact costs, studio findings, pivot transforms and remaining engine checks.
