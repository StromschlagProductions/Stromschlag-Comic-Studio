"""Project colors, transformed ink and word emphasis across save/export boundaries."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1360, 'height': 865}, has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev = p.evaluate

    def click(action):
        p.click('[data-act="'+action+'"]:visible')

    click('tool:Zeichnen')
    assert p.locator('#inkColors button').count() == 12
    p.tap('[data-act="inkColor:1"]')
    assert ev('pen.color') == '#ffffff'
    click('inkColor:2')
    assert ev('pen.color') == '#e32b36'
    click('palette')
    p.locator('#paletteSlots input').last.fill('#123456')
    palette = Path(tmp)/'colors.json'
    with p.expect_download() as save:
        p.click('#saveColors')
    save.value.save_as(palette)
    p.click('#resetColors')
    assert p.locator('#paletteSlots input').last.input_value() != '#123456'
    p.set_input_files('#colorFile', palette)
    p.wait_for_function('document.querySelector("#paletteSlots input:last-child").value==="#123456"')
    p.click('#applyColors')
    click('inkColor:11')
    assert ev('pen.color===doc.palette[11] && pen.color==="#123456"')

    click('tool:Bilder')
    click('turn:90')
    click('mirror:X')
    assert ev('active().rotation===90 && active().mirrorX')
    p.fill('[data-key=rotation]', '37')
    assert ev('active().rotation===37')
    # Even extreme panning cannot uncover a corner in fill mode.
    assert ev("""() => {
        const r=rects()[0],[,,w,h]=assets[active().img].crop;
        for(const rotation of [-180,-74,0,45,90,135,180]) {
            const [x,y,z,a,b,c,d]=transform({...active(),rotation,dx:1e4,dy:-1e4},r);
            for(const [px,py] of vertices(r)){
                const u=((px-x)*a+(py-y)*b)/z,v=((px-x)*c+(py-y)*d)/z;
                if(u<-.001||u>w+.001||v<-.001||v>h+.001)return false;
            }
        }
        return true;
    }""")
    click('imageLock')
    assert ev('active().locked') and not p.locator('[data-act=image]').count()
    click('tool:Zeichnen')
    ev('pen.size=25;pen.opacity=100')
    r = p.locator('#paper').bounding_box()
    x, y = r['x']+r['width']*.38, r['y']+r['width']*.39
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x+50, y+12, steps=8)
    p.mouse.up()
    assert ev("""() => {
        const [x,y,z,a,b,c,d]=transform(active(),rects()[0]);
        const [u,v]=active().ink.at(-1).points[0];
        return Math.hypot(x+z*(a*u+c*v)-380,y+z*(b*u+d*v)-390)<5;
    }""")
    assert ev("""() => {
        const pixel=()=>{const c=liveSurfaces.get(0),[x,y,w,h]=rects()[0];
          return c.getContext("2d").getImageData((380-x)*c.width/w,(390-y)*c.height/h,1,1).data.join()};
        const before=pixel(); draw();return before==="18,52,86,255" && pixel()===before;
    }""")
    click('tool:Bilder')
    click('imageLock')
    click('imageSwap')
    click('imageTarget:1')
    assert ev('pi===1 && active().rotation===37 && active().ink.length===1')
    p.click('#undo')
    assert ev('pi===0 && active().mirrorX && active().ink.length===1')

    ev('mode="Auswahl";selected=0;ui()')
    click('editText')
    p.fill('#content', 'Jetzt geht es los!')
    ev('inline.setSelectionRange(6,10)')
    p.keyboard.press('Control+b')
    p.click('aside [data-act="italic"]')
    assert ev('item().marks[0].bold && item().marks[0].italic && !item().italic')
    p.tap('#wordBar [data-act=wordColors]')
    p.tap('#wordBar [data-act="color:11"]')
    assert ev('item().marks[0].color') == '#123456'
    p.keyboard.press('Control+z')
    assert ev('!item().marks[0].color && item().marks[0].italic')
    p.keyboard.press('Control+y')
    assert ev('item().marks[0].color') == '#123456'
    ev('inline.setSelectionRange(0,0)')
    p.keyboard.insert_text('Hey!')
    p.keyboard.press('Enter')
    p.keyboard.press('Escape')
    assert ev('item().marks[0].start===11 && item().marks[0].end===15')
    assert p.locator('#vector tspan[fill="#123456"]').text_content() == 'geht'
    # Test the vector PDF path with a real matching font cut.
    fonts = [Path('/usr/share/fonts/truetype/liberation/LiberationSans-'+style+'.ttf')
             for style in ['Regular','BoldItalic']]
    p.set_input_files('#fontFile', fonts)
    p.wait_for_selector('.picked')
    click('useFont')
    assert ev('item().font===6 && exportPaths(0).content.includes("0.07059 0.20392 0.33725 rg")')
    old = ev('currentBook.id')
    comic = Path(tmp)/'test.comic'
    with p.expect_download() as save:
        ev('exportProject()')
    save.value.save_as(comic)
    p.set_input_files('#projectFile', comic)
    p.wait_for_function('id=>currentBook.id!==id', arg=old)
    assert ev('doc.palette[11]==="#123456" && pg().panels[0].rotation===37 && pg().panels[0].mirrorX')
    assert ev('pg().items[0].marks[0].italic && pg().items[0].marks[0].bold')
    assert p.locator('#vector tspan[fill="#123456"]').text_content() == 'geht'
    assert not errors, errors
    print('Palette, transformed drawing, word formatting, vector paths and project roundtrip passed')
