#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
# Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
"""Build the MGU Store catalog of Paget96 Garage and, with --publish, put it on GitHub.

    python tools/publish_catalog.py --mgu-store <checkout of mgu-store> [--out dist/catalog] [--publish]

The MGU Store reads a GitHub source on Releases from the release named `catalog`
(mgu-store docs/PUBLISHING.md, "2. Catalog"): one catalog.json (schema 2) beside the
packages and icons. A car then needs no build and no GitHub API, and checks every
download against the size and sha256 listed here.

- Apps: built with tools/build.py, then repacked without node_modules/oap-sdk. BMW's SDK
  is not redistributable; the head unit generates that module from its own donor app.
  When oap-sdk/ is empty a stand-in index.js and package.json are put there for the build
  only (build.py copies them into node_modules/oap-sdk, which is then dropped) and removed.
- The renderer: the tool kit of renderer/prebuilt, packed by mgu-store's `deploy/hu artifact`
  so it is byte for byte what the Store's own tools are.
- --publish: the release `catalog` (tag `catalog`) is created if missing, its old assets are
  deleted and the new ones uploaded. Needs `gh` signed in with write access.
"""
import argparse
import gzip
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
REPO = 'Paget96/Paget96-Garage'
TAG = 'catalog'
BASE_URL = 'https://github.com/%s/releases/download/%s/' % (REPO, TAG)
SDK = os.path.join(ROOT, 'oap-sdk')


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for block in iter(lambda: fh.read(1 << 16), b''):
            h.update(block)
    return h.hexdigest()


def apps():
    out = []
    for name in sorted(os.listdir(os.path.join(ROOT, 'apps'))):
        f = os.path.join(ROOT, 'apps', name, 'app.json')
        if os.path.isfile(f):
            spec = json.load(open(f, encoding='utf-8'))
            if not spec.get('draft'):   # an app still being built never reaches the Store
                out.append(spec)
    return out


def build_app(app, out):
    """dist/<id>@<version>.tgz from tools/build.py, rewritten into out/ without node_modules/oap-sdk."""
    stand_in = not os.path.isfile(os.path.join(SDK, 'index.js'))
    if stand_in:
        os.makedirs(SDK, exist_ok=True)
        open(os.path.join(SDK, 'index.js'), 'w').write("throw new Error('stand-in: the head unit provides oap-sdk');\n")
        json.dump({'name': 'oap-sdk', 'version': '0.0.0'}, open(os.path.join(SDK, 'package.json'), 'w'))
    try:
        subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build.py'), app['id']], check=True, cwd=ROOT)
    finally:
        if stand_in:
            for n in ('index.js', 'package.json'):
                os.remove(os.path.join(SDK, n))
    name = '%s@%s.tgz' % (app['id'], app['version'])
    src = os.path.join(ROOT, 'dist', name)
    dst = os.path.join(out, name)
    dropped = 0
    with tarfile.open(src, 'r:gz') as tin, gzip.GzipFile(dst, 'wb', mtime=0) as gz, tarfile.open(fileobj=gz, mode='w') as tout:
        for m in tin.getmembers():
            if m.name == 'package/node_modules' or m.name.startswith('package/node_modules/'):
                dropped += 1
                continue
            tout.addfile(m, tin.extractfile(m) if m.isfile() else None)
    if not dropped:
        sys.exit('%s: no node_modules/oap-sdk in the build; refusing to guess what the package holds' % name)
    with tarfile.open(dst, 'r:gz') as t:
        names = t.getnames()
        if any('oap-sdk' in n for n in names):
            sys.exit('%s: still holds oap-sdk' % name)
        js = [t.extractfile(n).read().decode('utf-8', 'replace') for n in names if n.endswith('.js')]
        if not any("require('oap-sdk')" in s or 'require("oap-sdk")' in s for s in js):
            sys.exit('%s: no javascript requires oap-sdk, so the head unit would not generate it' % name)
    return dst


def build_renderer(mgu_store, out):
    # the rendered car goes with the renderer, one copy for every app (component.json lists it; gitignored there)
    car = os.path.join(ROOT, 'assets', 'car', 'garage_car.bin')
    if not os.path.isfile(car):
        sys.exit('assets/car/garage_car.bin missing: the renderer carries the car for every app')
    shutil.copy(car, os.path.join(ROOT, 'renderer', 'prebuilt', 'garage_car.bin'))
    r = subprocess.run(['node', os.path.join(mgu_store, 'deploy', 'hu'), 'artifact', os.path.join(ROOT, 'renderer', 'prebuilt'),
                        '--out', out], check=True, capture_output=True, text=True, cwd=mgu_store)
    comp = json.load(open(os.path.join(ROOT, 'renderer', 'prebuilt', 'component.json'), encoding='utf-8'))
    path = os.path.join(out, '%s@%s.tgz' % (comp['id'], comp['version']))
    if not os.path.isfile(path):
        sys.exit('renderer artifact missing: %s\n%s' % (path, r.stderr))
    return comp, path


def entry(path, extra):
    name = os.path.basename(path)
    e = {'artifact': {'name': name, 'size': os.path.getsize(path), 'sha256': sha256(path), 'url': BASE_URL + name}}
    e.update(extra)
    return e


def build(mgu_store, out):
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    components = []
    comp, rpath = build_renderer(mgu_store, out)
    r = {'id': comp['id'], 'kind': 'tool', 'version': comp['version'], 'title': comp['title'],
         'description': comp['description'], 'author': 'Danijel Markov (Paget96)', 'mguHmi': comp['mguHmi'],
         'uninstallable': bool(comp.get('uninstallable')), 'requires': comp.get('requires', {})}
    if comp.get('mguProvides'):
        r['mguProvides'] = comp['mguProvides']
    components.append(dict(entry(rpath, {}), **r))
    for app in apps():
        path = build_app(app, out)
        icon_src = os.path.join(ROOT, 'apps', app['id'], 'icon.png')
        icon = '%s.png' % app['id']
        shutil.copy(icon_src, os.path.join(out, icon))
        if os.path.getsize(icon_src) > 128 * 1024:
            sys.exit('%s: icon over 128 KiB' % app['id'])
        e = {'id': app['id'], 'kind': 'app', 'version': app['version'], 'title': app['title'],
             'description': app.get('description', ''), 'author': app.get('author', 'Danijel Markov (Paget96)'),
             'icon': icon, 'iconSha256': sha256(os.path.join(out, icon)), 'uninstallable': True,
             'mguHmi': ['ID7'], 'requires': app.get('requires', {})}
        components.append(dict(entry(path, {}), **e))
    for c in components:  # artifact last, so the catalog reads id, kind, version first
        c['artifact'] = c.pop('artifact')
    catalog = {'schema': 2, 'components': components}
    with open(os.path.join(out, 'catalog.json'), 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(catalog, fh, indent=1, ensure_ascii=False)
        fh.write('\n')
    return catalog


def gh(*args, **kw):
    return subprocess.run(['gh', 'api'] + list(args), check=True, capture_output=True, text=True, **kw).stdout


def publish(out):
    try:
        rel = json.loads(gh('repos/%s/releases/tags/%s' % (REPO, TAG)))
    except subprocess.CalledProcessError:
        rel = json.loads(gh('repos/%s/releases' % REPO, '-X', 'POST', '-f', 'tag_name=' + TAG, '-f', 'target_commitish=main',
                            '-f', 'name=MGU Store catalog', '-f', 'make_latest=false',
                            '-f', 'body=The MGU Store reads Paget96 Garage from this release: catalog.json lists every app '
                                  'and the renderer with its size and sha256. Rebuilt by tools/publish_catalog.py.'))
    for a in rel.get('assets', []):
        gh('repos/%s/releases/assets/%d' % (REPO, a['id']), '-X', 'DELETE')
    upload = rel['upload_url'].split('{')[0]
    for name in sorted(os.listdir(out)):
        ctype = 'application/json' if name.endswith('.json') else 'image/png' if name.endswith('.png') else 'application/gzip'
        gh(upload + '?name=' + name, '-X', 'POST', '-H', 'Content-Type: ' + ctype, '--input', os.path.join(out, name))
        print('uploaded', name)
    print('release:', rel['html_url'])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--mgu-store', required=True, help='a checkout of robertnisipeanu/mgu-store (for deploy/hu artifact)')
    ap.add_argument('--out', default=os.path.join(ROOT, 'dist', 'catalog'))
    ap.add_argument('--publish', action='store_true')
    a = ap.parse_args()
    cat = build(os.path.abspath(a.mgu_store), os.path.abspath(a.out))
    for c in cat['components']:
        print('%-12s %-8s %8d %s' % (c['id'], c['version'], c['artifact']['size'], c['artifact']['sha256'][:16]))
    if a.publish:
        publish(os.path.abspath(a.out))


if __name__ == '__main__':
    main()
