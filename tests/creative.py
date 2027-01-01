"""Exercise effects, single-letter placement, free panels, cover and file round-trip."""
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
from pathlib import Path

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1280, 'height': 850}, has_touch=True)
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev=p.evaluate
    def click(action):
        p.locator('[data-act="'+action+'"]:visible').last.click()
    def point(x,y):
        r=p.locator('#paper').bounding_box()
        return r['x']+x*r['width']/1000,r['y']+y*r['width']/1000
    def drag(x,y,u,v,preview=False):
        p.mouse.move(*point(x,y))
        p.mouse.down()
        p.mouse.move(*point(u,v),steps=5)
        if preview:
            assert p.locator('.cutPreview').count()==1,errors
        p.mouse.up()


    p.select_option('[data-key="dash"]','1')
    p.select_option('[data-key="tailMode"]','1')
    assert ev('exportPaths(0).content.includes("[15 9] 0 d")')
    click("tool:Effekte")
    p.locator("#paper").click()
    p.fill("#content","KRACH!")
    p.keyboard.press("Escape")
    assert ev('boxes[selected].units.includes("<path")')
    p.click('aside [data-fx-section="glyph"] summary')
    assert p.locator(".fxLetters button").count()==6
    click("glyph:1")
    p.locator("#glyph_turn").press("ArrowRight")
    x,y=ev('[item().x+boxes[selected].centers[1][0],item().y+boxes[selected].centers[1][1]]')
    position=ev('[item().x,item().y]')
    drag(x,y,x+12,y+36)
    assert ev('[item().x,item().y]')==position
    assert ev('item().fx.letters[1].y>30 && item().fx.letters[1].turn===1')
    click("look:2")
    assert ev("item().fx.wave && item().fx.letters[1].turn===1")
    click("fxSave")
    p.fill("#fxName","Wasser")
    click("fxStore")
    assert ev('fxSaved[0].name==="Wasser"')
    if ev("modal.open"):
        p.keyboard.press("Escape")
    click("tool:Zeichnen")
    click("type:3")
    p.locator('#nib').press("ArrowRight")
    drag(200,280,750,300)
    assert ev("pg().panels[0].ink.at(-1).nib===41")
    click("tool:Panels")
    click("cutPanel")
    p.select_option('[data-key=cutDirection]','3')
    drag(150,150,830,460,True)
    assert ev('rects().length===4&&rects()[0].poly.length>=3')
    click("cutPanel")
    click("reshape")
    x,y=ev("vertices(rects()[0])[0]")
    drag(x,y,x+45,y+45)
    assert ev("pg().panels[0].mask.length>=3")
    click("reshape")
    assert ev('exportPaths(0).content.includes(" sh ")')
    state=ev('JSON.stringify(pg())')
    with p.expect_download() as download:
        ev('exportProject()')
    path=Path(tmp)/'creative.comic'
    download.value.save_as(path)
    click("cover")
    assert ev('pg().layout===6 && rects().length===1 && doc.pages.length===2')
    click("coverTitle")
    p.fill("#content","ORION")
    p.keyboard.press("Escape")
    assert ev('item().fx && item().text==="ORION"')
    p.set_input_files('#projectFile',path)
    p.wait_for_function('doc.pages.length===1 && rects().length===4')
    assert ev('JSON.stringify(pg())')==state
    assert not errors,errors
    print("Lettering, effects, broad nib, diagonal cuts, free panels, cover and import passed")
