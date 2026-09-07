import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess


ROOT = Path(__file__).resolve().parent
GAME = ROOT.parent
ASSETS = ['rider', 'pine', 'rock', 'flag', 'lodge']
DESTINATION = GAME / 'src/features/snowboarding/entities/assets'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read_json(path):
    return json.loads(path.read_text())


def run_factory(factory, action, asset):
    subprocess.run(['python3', '-m', 'factory', action, '--root', str(ROOT),
                    '--profile', str(ROOT / 'profiles' / f'whiteout-{asset}.json'),
                    '--asset', asset], cwd=factory, check=True)


def check_archive(release, manifest, review):
    if review['decision'] != 'approve' or review['fingerprint'] != manifest['fingerprint']:
        raise ValueError('Release lacks matching visual approval')
    fingerprint = hashlib.sha256(json.dumps(manifest['files'], sort_keys=True).encode()).hexdigest()
    if fingerprint != manifest['fingerprint']:
        raise ValueError('Release fingerprint differs from file list')
    expected = {'manifest.json', 'review.json'} | {entry['path'] for entry in manifest['files']}
    actual = {str(path.relative_to(release)) for path in release.rglob('*') if path.is_file()}
    if actual != expected:
        raise ValueError('Release file set differs from reviewed manifest')
    for entry in manifest['files']:
        path = release / entry['path']
        if path.is_symlink() or not path.resolve().is_relative_to(release.resolve()):
            raise ValueError('Release contains an unsafe path')
        if digest(path) != entry['sha256'] or path.stat().st_size != entry['bytes']:
            raise ValueError('Release changed: ' + entry['path'])


def glb_nodes(path):
    data = path.read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + length])
    nodes = [{key: value for key, value in node.items() if key in ['name', 'translation', 'rotation', 'scale', 'children', 'mesh']}
             for node in gltf['nodes']]
    return {'nodes': nodes, 'materials': len(gltf.get('materials', [])),
            'primitives': sum(len(mesh['primitives']) for mesh in gltf.get('meshes', [])),
            'images': len(gltf.get('images', [])), 'animations': len(gltf.get('animations', []))}


def publish(factory, asset):
    run_factory(factory, 'publish', asset)
    folder = ROOT / 'published' / f'whiteout-{asset}' / asset
    current = read_json(folder / 'current.json')
    release = folder / current['release']
    manifest = read_json(release / 'manifest.json')
    review = read_json(release / 'review.json')
    check_archive(release, manifest, review)
    if current['fingerprint'] != manifest['fingerprint'] or current['review'] != review:
        raise ValueError('Current release pointer differs from approved snapshot')
    source = release / 'candidate' / (asset + '.glb')
    DESTINATION.mkdir(parents=True, exist_ok=True)
    target = DESTINATION / (asset + '.glb')
    shutil.copy2(source, target)
    if digest(source) != digest(target):
        raise ValueError('Runtime copy failed its hash comparison')
    retained = ROOT / 'sources'; retained.mkdir(exist_ok=True)
    shutil.copy2(release / 'source' / (asset + '.blend'), retained / (asset + '.blend'))
    receipts = ROOT / 'releases'; receipts.mkdir(exist_ok=True)
    receipt = {'asset': asset, 'runtime': str(target.relative_to(GAME)), 'sha256': digest(target),
               'sourceSha256': digest(retained / (asset + '.blend')), 'current': current,
               'manifest': manifest, 'exported': glb_nodes(target)}
    (receipts / (asset + '.json')).write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps({'asset': asset, 'sha256': receipt['sha256'], 'exported': receipt['exported']}, indent=2))


def verify(asset):
    receipt = read_json(ROOT / 'releases' / (asset + '.json'))
    if digest(GAME / receipt['runtime']) != receipt['sha256']:
        raise ValueError('Runtime asset differs from reviewed release: ' + asset)
    if digest(ROOT / 'sources' / (asset + '.blend')) != receipt['sourceSha256']:
        raise ValueError('Retained source differs from reviewed release: ' + asset)
    print(asset + ': reviewed runtime and source hashes match')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['build', 'validate', 'publish', 'verify'])
    parser.add_argument('--asset', choices=ASSETS)
    parser.add_argument('--factory', type=Path, default=Path('/home/telephoneheater/Projects/BlenderArtFactory'))
    args = parser.parse_args()
    for asset in [args.asset] if args.asset else ASSETS:
        if args.action == 'verify':
            verify(asset)
        elif args.action == 'publish':
            publish(args.factory, asset)
        else:
            run_factory(args.factory, args.action, asset)


if __name__ == '__main__':
    main()
