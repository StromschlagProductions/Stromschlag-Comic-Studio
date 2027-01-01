"""Touch reading, editor state, grid, custom lines, snaps, clean export."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from tempfile import TemporaryDirectory
import json

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1024,'height':768},has_touch=True)
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev=p.evaluate
    def coords(x,y):
        r=p.locator('#paper').bounding_box()
        return r['x']+x*r['width']/1000,r['y']+y*r['width']/1000
    def drag(x,y,u,v,snapped=False):
        p.mouse.move(*coords(x,y))
        p.mouse.down()
        p.mouse.move(*coords(u,v),steps=5)
        if snapped: assert p.locator('[data-alignment] [stroke="#ff4db4"]').count()>=1
        p.mouse.up()
        assert p.locator('[data-alignment] [stroke="#ff4db4"]').count()==0
    p.tap('#workspaceTools [data-act=guides]')
    p.check('#align-grid')
    p.check('#align-snap')
    p.fill('#align-step','12')
    p.select_option('#guideAxis','1')
    p.fill('#guidePosition','84')
    p.click('#newGuide button')
    p.click('#alignment .wide')
    assert ev('guidePrefs.step===12 && pg().guides[0].pos===400')
    drag(496,175,502,403,True)
    assert ev('item().x===500 && item().y===400 && item().tx===785')
    drag(815,400,815,485)
    assert ev('pg().guides[0].pos>480')
    p.click('#undo')
    assert ev('pg().guides[0].pos===400')
    # Match the centre of another balloon or the exact panel inset with the upper edge.
    assert ev('alignPoint({},179,1257,1,false,[20,10])[1]===1255')
    assert ev('Math.abs(alignPoint({},310,68,1,false,[20,10])[1]-(34+5/mmUnit+10))<0.001')
    p.mouse.move(*coords(500,400))
    p.mouse.down()
    p.keyboard.down('Alt')
    p.mouse.move(*coords(506,394),steps=5)
    p.mouse.up()
    p.keyboard.up('Alt')
    assert ev('pg().items.length===3')
    assert ev('item().x>502 && item().y<399')
    p.keyboard.press('g')
    p.keyboard.press('Shift+h')
    p.keyboard.press('Shift+m')
    assert not p.locator('[data-alignment]').count()
    p.keyboard.press('Shift+h')
    with p.expect_download() as download:
        ev('exportProject()')
    file=Path(tmp)/'guides.comic'
    download.value.save_as(file)
    assert json.loads(file.read_text())['doc']['pages'][0]['guides'][0]['pos']==400
    assert ev('!!document.querySelector("[data-alignment]")&&!sheetVector(0).querySelector("[data-alignment]")')
    assert ev('draw(true);const clean=!$("#vector [data-alignment]");draw();clean')
    ev('doc.pages.push(blank(),blank(),blank());ui()')
    original=ev('[JSON.stringify(doc),page,selected,mode,zoom]')
    p.keyboard.press('r')
    p.wait_for_selector('#readStage canvas')
    assert p.locator('#reader [data-alignment]').count()==0
    p.tap('#readPairs')
    assert p.locator('.readSheet').count()==1
    p.keyboard.press('ArrowRight')
    assert p.locator('.readSheet').count()==2
    assert p.inner_text('#readLabel')=='2–3 / 4'
    session=p.context.new_cdp_session(p)
    for x in range(830,250,-40):
        session.send('Input.dispatchTouchEvent',dict(type='touchStart' if x==830 else 'touchMove',touchPoints=[dict(x=x,y=450)]))
    session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    assert p.inner_text('#readLabel')=='4 / 4'
    p.keyboard.press('Escape')
    assert ev('[JSON.stringify(doc),page,selected,mode,zoom]')==original
    p.tap('#workspaceTools [data-act=reader]')
    p.wait_for_selector('#readStage canvas')
    p.touchscreen.tap(930,350)
    assert p.inner_text('#readLabel')=='2–3 / 4'
    p.tap('#readEdit')
    assert ev('page===1 && !modal.open')
    assert not errors,errors
    print('Guides, snapping, undo, clean exports, navigation, pairs, touch swipes and edit jump passed')
