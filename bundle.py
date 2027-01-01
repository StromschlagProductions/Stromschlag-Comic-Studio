"""Generate a self-contained offline copy, including font and icon licenses."""
from base64 import b64encode
from pathlib import Path
import re
import sys


def embed(name, mime):
    return 'data:' + mime + ';base64,' + b64encode(Path(name).read_bytes()).decode()


# Keep one source of truth for script order and cache versions in both builds.
html = re.sub(r'\?v=\d+(?=")', '', Path('index.html').read_text())
html = html.replace('assets/blitzstift-ring.svg', embed('assets/blitzstift-ring.svg', 'image/svg+xml'))
html = html.replace('  <link rel="manifest" href="comic-studio.webmanifest" />', '')
for size in (32, 180, 192):
    icon = 'assets/blitzstift-180.png' if size == 180 else f'assets/blitzstift-ring-{size}.png'
    html = html.replace(icon, embed(icon, 'image/png'))

css = Path('style.css').read_text()
fonts = {f.stem: embed(f, 'font/ttf') for f in sorted(Path('assets').glob('*.ttf'))}
for name, data in fonts.items():
    css = css.replace(f'assets/{name}.ttf', data)
html = html.replace('<link rel="stylesheet" href="style.css" />', '<style>' + css + '</style>')


def inline_script(match):
    filename = match[1]
    script = Path(filename).read_text()
    if filename == 'studio.js':
        script = script.replace('assets/orion.png', embed('assets/orion.png', 'image/png'))
    if filename == 'prepress.js':
        script = script.replace('./assets/lcms.js', embed('assets/lcms.js', 'text/javascript'))
        script = script.replace('assets/lcms.wasm', embed('assets/lcms.wasm', 'application/wasm'))
    if filename == 'effects.js':
        script = script.replace('fetch("assets/" + name + ".ttf")', 'fetch((' + str(fonts) + ')[name])')
    return '<script>' + script + '</script>'


html = re.sub(r'<script src="([\w./-]+\.js)"></script>', inline_script, html)
if '<script src=' in html or '<link rel="stylesheet"' in html:
    raise ValueError('Unbundled script or stylesheet')
licenses = '\n'.join(f.read_text() for f in sorted(Path('assets').glob('*.txt')))
Path(sys.argv[1]).write_text(html.replace('</html>', '<!--' + licenses + '-->\n</html>'))
