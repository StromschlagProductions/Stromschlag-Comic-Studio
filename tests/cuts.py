"""Exercise midpoint handles, nested panel cuts, undo and project import."""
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

    p.locator('#zoom [data-act="out"]').click()
    p.locator('#zoom [data-act="out"]').click()
    p.touchscreen.tap(*point(*ev('[item().x,item().y]')))
    assert ev('selected===0 && inline.hidden && mode==="Auswahl"')
    p.touchscreen.tap(*point(*ev('[item().x,item().y]')))
    assert ev('document.activeElement===inline')
    p.keyboard.press('Escape')
    p.locator('#zoom [data-act="fit"]').first.click()
    original=ev('item().text')
    assert ev('resizePoints(item(),boxes[0]).length')==8
    for sx,sy in [(1,0),(0,1),(-1,0),(0,-1)]:
        r=ev('boxes[0]')
        x,y=r['x']+sx*(r['w']/2+9),r['y']+sy*(r['h']/2+9)
        drag(x,y,x+sx*85+sy*25,y+sy*85+sx*25)
        s=ev('boxes[0]')
        if sx:
            assert s['h']==r['h'] and s['y']==r['y'] and s['w']>r['w']+78,(s,r)
        else:
            assert s['w']==r['w'] and s['x']==r['x'] and s['h']>r['h']+78,(s,r)
        assert s['size']==r['size'] and ' '.join(s['lines'])==original.replace('\n',' ')
    drag(s['x']+s['w']/2+9,s['y'],s['x']+12,s['y']+30)
    assert ev('boxes[0].h')==s['h'] and ev('boxes[0].w')<s['w']-50
    dialogs=[]
    p.on('filechooser',lambda chooser: dialogs.append(chooser))
    click('tool:Panels')
    click('layout:4')
    initial=ev('rects()')
    click('cutPanel')
    drag(350,550,350,830,True)
    frames=ev('rects()')
    assert len(frames)==4 and frames[0]==initial[0] and frames[-1]==initial[-1],(frames,errors)
    assert abs(frames[2][0]-frames[1][0]-frames[1][2]-16)<.01
    assert ev('pg().panels.slice(0,4).map(q=>q.img)')==['sample0','sample1',None,'sample2']
    assert ev('cutter && mode==="Panels"')
    p.mouse.click(*point(560,640))
    assert ev('cutter && rects().length===4')
    drag(675,570,675,830,True)
    assert ev('cutter && rects().length===5')
    click('cutPanel')
    p.mouse.click(*point(560,640))
    assert ev('!cutter && mode==="Panels"')
    click('cutPanel')
    p.keyboard.press('Escape')
    assert ev('!cutter && mode==="Panels"')
    assert not dialogs
    p.keyboard.down('Shift')
    drag(390,710,625,710,True)
    p.keyboard.up('Shift')
    assert ev('!cutter && rects().length===6')
    old=ev('rects()')
    drag(350,707,420,707)
    assert ev('rects()[1][2]')>old[1][2]+60
    assert ev('rects()[4]')==old[4]
    p.click('#undo')
    assert ev('rects()')==old
    click('flip:horizontal')
    assert ev('pg().panels[4].img')=='sample1'
    click('flip:horizontal')
    assert ev('pg().panels[1].img')=='sample1'
    saved=ev('rects()')
    with p.expect_download() as download:
        ev('exportProject()')
    path=Path(tmp)/'split.comic'
    download.value.save_as(path)
    click('add')
    p.set_input_files('#projectFile',path)
    p.wait_for_function('rects().length===6 && pg().panels.length===9')
    assert ev('rects()')==saved
    assert not errors,errors
    print('Resize axes, nested cuts, gutters, flip, undo, content and project import passed')
