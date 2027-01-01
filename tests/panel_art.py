"""Panel-local art, alignment while dragging, group distribution and tip aiming."""
from math import isclose
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = b.new_page(viewport={'width': 1360, 'height': 870}, has_touch=True)
    p.set_default_timeout(25000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('aside [data-act=editText]')
    ev, key = p.evaluate, p.keyboard.press

    def pt(x, y):
        r = p.locator('#paper').bounding_box()
        return r['x'] + x*r['width']/1000, r['y'] + y*r['width']/1000

    def tap(action):
        p.tap('aside [data-act="'+action+'"]')

    def move(x, y, u, v):
        p.mouse.move(*pt(x, y))
        p.mouse.down()
        p.mouse.move(*pt(u, v), steps=4)

    move(785, 202, 800, 360)
    assert p.locator('[data-tail-aim]').count()
    p.mouse.up()
    assert not p.locator('[data-tail-aim]').count()
    key('Control+z')
    p.click('nav [data-act="tool:Effekte"]')
    tap('tool:Panel-Effekte')
    assert p.locator('.artTiles button').count() == 6
    ev("""window.artPixels=()=>{
        const c=document.createElement('canvas'),s=document.createElement('canvas');
        c.width=s.width=500; c.height=s.height=707;
        paintStrip(0,c,s,500,707,0);
        return c.toDataURL();
    };window.plain=artPixels()""")
    for kind in (1, 2, 0):
        tap('artPick:tone'+str(kind))
        assert ev('artPixels() !== plain')
        p.select_option('[data-key="art_fade"]', '2')
        assert ev('artPixels() !== plain')
    p.check('[data-key=art_behind]')
    assert ev('active().tone.behind')
    p.uncheck('[data-key=art_behind]')
    ev('window.tonePixels=artPixels()')
    for kind in (0, 2, 1):
        tap('artPick:lines'+str(kind))
        assert ev('artPixels() !== tonePixels && artPixels() === artPixels()')
    tap('artHide')
    assert ev('artPixels() === tonePixels')
    tap('artHide')
    tap('artMix')
    assert ev('active().lines.seed') == 2
    key('Control+z')
    assert ev('active().lines.seed') == 1
    move(400, 250, 650, 400)
    p.mouse.up()
    assert ev('active().lines.x > .63 && active().tone.x===.5')
    key('Control+z')
    assert ev('active().lines.x') == .5
    p.touchscreen.tap(*pt(300, 240))
    assert ev('active().lines.x < .32')
    p.touchscreen.tap(*pt(200, 1050))
    assert ev('pi===1 && !active().lines')
    p.select_option('#artPanel','0')
    assert ev('pi===0 && active().lines.x < .32')
    tap('artRemove')
    assert ev('!active().lines && !!active().tone')
    key('Control+z')
    assert ev('!!active().lines && validArt(active())')
    assert ev('!validArt({tone:{...active().tone,step:0}})')
    old = ev('currentBook.id')
    with p.expect_download() as save:
        ev('exportProject()')
    file = Path(tmp)/'panel.comic'
    save.value.save_as(file)
    p.set_input_files('#projectFile',file)
    p.wait_for_function('id=>currentBook.id!==id',arg=old)
    assert ev('active().tone.fade===2 && active().lines.x < .32')

    ev("""() => {
        selectTool("Auswahl");
        pg().items=[160,335,740].map(x=>balloon(x,405,"Ja",{tailMode:2}));
        guidePrefs.snap=true;
        ui();
    }""")
    move(335, 405, 452, 405)
    assert p.locator('[data-equal-gap]').count()==2
    assert ev('item().x')==450
    assert ev('!sheetVector(0).querySelector("[data-equal-gap]")')
    p.mouse.up()
    assert not p.locator('[data-equal-gap]').count()
    key('Control+z')
    key('Control+a')
    tap('distribute:horizontal')
    assert ev('pg().items.map(i=>i.x)') == [160,450,740]
    key('Control+z')
    assert ev('pg().items[1].x') == 335
    ev("""() => {
        pg().items = [175,475,500,1090].map((y,i)=>balloon(i===2 ? 660:340,y,"Ja"));
        pg().items[1].groupId=pg().items[2].groupId=.25;
        objectAction("selectObjects");
    }""")
    tap('distribute:vertical')
    # Fractional font metrics can shift the computed gap by a rounding bit.
    top, first, second, bottom = ev('pg().items.map(i=>i.y)')
    assert (top, bottom) == (175, 1090)
    assert isclose(first, 620, abs_tol=1e-8) and isclose(second, 645, abs_tol=1e-8)
    assert not errors,errors
    print('Panel art, stable export, touch, aim, snap, distribution, undo and project import passed')
