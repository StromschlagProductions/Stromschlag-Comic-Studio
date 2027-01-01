"""Generate a self-contained offline copy, including font and icon licenses."""
from pathlib import Path
from base64 import b64encode
import sys
def embed(name, mime):
    return 'data:' + mime + ';base64,' + b64encode(Path(name).read_bytes()).decode()
html = Path('index.html').read_text().replace('?v=0923','').replace('assets/blitzstift-ring.svg',embed('assets/blitzstift-ring.svg','image/svg+xml'))
# The offline document has no server or app scope. Embed its icons directly.
html = html.replace('  <link rel="manifest" href="comic-studio.webmanifest" />', '')
for size in (32, 180, 192):
    icon = f'assets/blitzstift-{size}.png'
    html = html.replace(icon, embed(icon, 'image/png'))
css = Path('style.css').read_text()
for f in Path('assets').glob('*.ttf'):
    css = css.replace(str(f), embed(f, 'font/ttf'))
html = html.replace('<link rel="stylesheet" href="style.css" />', '<style>'+css+'</style>')
for f in ['icons.js','lettering.js','fontfaces.js','font-window.js','font-transfer.js','library.js','ink-tools.js','layers.js','gestures.js','cuts.js','frames.js','story-import.js','storyboard.js','scriptdesk.js','studio-tools.js','press.js','pages.js','workspace.js','history.js','assets/io.js','effects.js','panel-export.js','psd.js','geometry.js','vectorpdf.js','projects.js','reader.js','guides.js','mouseink.js','inkshapes.js','brushes.js','palette.js','image-tools.js','emphasis.js','panel-art.js','selection.js','prepress.js','objects.js','review.js','manual.js','direct.js','pro-lettering.js','commands.js','comfort.js','font-mixer.js','glyphs.js','letter-desk.js','studio.js']:
    script = Path(f).read_text().replace('assets/orion.png',embed('assets/orion.png','image/png'))
    if f=='prepress.js':
        script=script.replace('./assets/lcms.js',embed('assets/lcms.js','text/javascript')).replace('assets/lcms.wasm',embed('assets/lcms.wasm','application/wasm'))
    if f=='effects.js':
        script=script.replace('fetch("assets/" + name + ".ttf")', 'fetch(('+str({f.stem: embed(f,'font/ttf') for f in Path('assets').glob('*.ttf')})+')[name])')
    html = html.replace(f'<script src="{f}"></script>', '<script>'+script+'</script>')
licenses = '\n'.join(f.read_text() for f in Path('assets').glob('*.txt'))
Path(sys.argv[1]).write_text(html.replace('</html>', '<!--'+licenses+'-->\n</html>'))
