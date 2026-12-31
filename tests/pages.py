"""Page strip, spread moves, touch, undo and project roundtrip."""
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
from pathlib import Path

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1024,'height':768},has_touch=True)
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev=p.evaluate
    ev('doc.pages.push(...Array.from({length:5},blank));doc.pages.forEach((s,i)=>s.gap=12+i);ui()')
    p.click('#pages [data-act=pageOptions]')
    p.wait_for_selector('[data-thumb="0"] canvas')
    def order():
        return ev('doc.pages.map(s=>s.gap-12)')
    def center(i):
        r=p.locator(f'[data-sheet="{i}"] .sheetCaption').bounding_box()
        return r["x"]+r["width"]/2,r["y"]+r["height"]/2
    def move(i,j):
        p.mouse.move(*center(i))
        p.mouse.down()
        p.mouse.move(*center(j),steps=8)
        p.mouse.up()
    p.locator('[data-sheet="1"]').tap()
    assert ev('page===1')
    move(1,3)
    assert order()==[0,2,3,1,4,5] and ev('page===3'),order()
    p.click('#undo')
    assert order()==list(range(6))
    p.click('#pairMode')
    assert ev('[...document.querySelectorAll(".pageUnit")].map(e=>+e.dataset.size)')==[1,2,2,1]
    move(1,3)
    assert order()==[0,3,4,1,2,5] and ev('page===3'),order()
    p.click('#shiftLeft')
    assert order()==list(range(6))
    p.click('#insertSheet')
    assert ev('doc.pages.length===8 && page===3')
    p.click('#undo')
    p.click('#pageStrip [data-act=copyPage]')
    assert order()==[0,1,2,1,2,3,4,5]
    p.click('#undo')
    p.click('#pairMode')
    p.click('#insertSheet')
    assert ev('doc.pages.length===7 && page===2')
    p.click('#pageStrip [data-act=copyPage]')
    assert ev('doc.pages.length===8 && page===3')
    p.on("dialog",lambda d:d.accept())
    p.click('#pageStrip [data-act=removePage]')
    assert ev('doc.pages.length===7 && page===3')
    p.click('#shiftRight')
    saved=order()
    with p.expect_download() as download:
        ev('exportProject()')
    path=Path(tmp)/'pages.comic'
    download.value.save_as(path)
    p.click('#undo')
    p.set_input_files('#projectFile',path)
    p.wait_for_function('page===0')
    assert order()==saved
    ev('doc.pages.push(...Array.from({length:14},blank));ui()')
    session=p.context.new_cdp_session(p)
    def swipe(x,y,end):
        for n in range(13):
            session.send('Input.dispatchTouchEvent',{'type':'touchStart' if n==0 else 'touchMove',
                         'touchPoints':[{'x':x+(end-x)*n/12,'y':y}]})
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    swipe(*center(1),center(3)[0])
    moved=order()
    assert moved[3]==saved[1] and moved!=saved+14*[4]
    x,y=center(4)
    swipe(x,y-45,center(1)[0])
    assert ev('$("#thumbRail").scrollLeft>0') and order()==moved
    p.click('#hideStrip')
    assert not p.locator('#pageStrip').is_visible()
    assert not errors,errors
    print('Page selection, drag, pairs, undo, insert, copy, delete and project roundtrip passed')
