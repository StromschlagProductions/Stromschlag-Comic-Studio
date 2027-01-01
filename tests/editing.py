from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1280, 'height': 850}, has_touch=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.set_default_timeout(5000)
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev = p.evaluate
    def click(action):
        p.locator('[data-act="'+action+'"]:visible').last.tap()
    def point(x, y):
        r = p.locator('#paper > canvas:first-child').bounding_box()
        return (r['x']+x*r['width']/1000, r['y']+y*r['width']/1000)
    def drag(x,y,u,v):
        p.mouse.move(*point(x,y))
        p.mouse.down()
        p.mouse.move(*point(u,v), steps=6)
        p.mouse.up()
    assert ev('Math.abs(balloon(0,0,"").size*pt-9)<.001')
    original=ev('item().text')
    initial_size=ev('item().size')
    r=ev('boxes[0]')
    x,y=r['x']+r['w']/2+9,r['y']+r['h']/2+9
    drag(x,y,x+80,y+105)
    assert ev('boxes[0].h')>r['h']+95
    assert ev('boxes[0].w')>r['w']+70
    assert abs(ev('boxes[0].x-boxes[0].w/2')-(r['x']-r['w']/2))<1
    p.mouse.move(*point(x+80,y+105))
    p.mouse.down()
    p.mouse.move(*point(x-55,y-20),steps=7)
    small=ev('boxes[0]')
    assert len(small['lines'])>2,small
    assert ' '.join(small['lines'])==original.replace('\n',' ')
    assert small['w']<r['w'] and ev('item().size')==initial_size
    assert abs(small['x']-small['w']/2-(r['x']-r['w']/2))<1
    assert abs(small['y']-small['h']/2-(r['y']-r['h']/2))<1
    assert not p.locator('.overflowMark').count()
    p.mouse.up()
    assert ev('boxes[0].lines')==small['lines']
    assert ev('item().text')==original
    assert ev('!svgItem(item(),0,true).includes("overflowMark")')
    assert ev('validateProject(projectData()).doc.pages[0].items[0].text')==original
    p.wait_for_selector('#status:text("Lokal gesichert")')
    p.reload()
    p.wait_for_selector('aside [data-act=autoFrame]')
    assert ev('item().text')==original and ev('item().size')==initial_size
    r2=ev('boxes[0]')
    u,v=r2['x']+r2['w']/2+9,r2['y']+r2['h']/2+9
    drag(u,v,u+150,v+90)
    assert ev('boxes[0].lines')==original.split('\n')
    assert not ev('boxes[0].overflow') and ev('item().size')==initial_size
    p.click('#undo')
    assert ev('boxes[0].lines')==small['lines']
    p.touchscreen.tap(*point(*ev('[item().x,item().y]')))
    assert ev('inline.hidden && selected===0')
    p.touchscreen.tap(*point(*ev('[item().x,item().y]')))
    assert ev('!inline.hidden && inline.value')==original
    p.keyboard.press('Escape')
    click('autoFrame')
    assert ev('!item().fixedFrame && !boxes[0].overflow')
    assert ev('item().size')==initial_size and ev('item().text')==original
    click('editText')
    assert ev('document.activeElement===inline'),errors
    p.keyboard.insert_text('Hallo')
    assert ev('item().text.includes("Hallo")')
    p.keyboard.press('Escape')
    click('tool:Text')
    p.mouse.click(*point(430,550))
    assert ev('document.activeElement===inline'),errors
    p.keyboard.insert_text('Freier Text')
    assert ev('item().text==="Freier Text"')
    p.keyboard.press('Escape')
    click('library')
    a,b=[p.locator('.grip').nth(i).bounding_box() for i in [0,1]]
    p.mouse.move(a['x']+10,a['y']+20)
    p.mouse.down()
    p.mouse.move(b['x']+10,b['y']+40,steps=6)
    p.mouse.up()
    assert ev('fontIdsInOrder()[0]===1'),ev('fontIdsInOrder()')
    click('close')
    click('add')
    click('layout:5')
    drag(500,700,660,700)
    assert ev('rects()[2][2]>570&&rects()[0][2]===rects()[4][2]'),ev('rects()')
    click('flip:horizontal')
    assert ev('rects()[2][2]<350')
    widths=ev('rects().map(r=>r[2])')
    y=ev('rowGrips()[0].y')
    lower=ev('rowGrips()[1].y')
    drag(500,y,500,y+125)
    heights=ev('rowHeights(pg())')
    assert heights[0]>41 and heights[1]<31 and heights[2]==100/3
    assert abs(ev('rowGrips()[1].y')-lower)<1e-6
    assert ev('rects().map(r=>r[2])')==widths
    y=ev('rowGrips()[1].y')
    upper=ev('rowGrips()[0].y')
    drag(500,y,500,y-95)
    assert ev('rowGrips()[0].y')==upper
    assert ev('rowHeights(pg())[2]')>heights[2]+6
    p.click('#undo')
    assert ev('rowHeights(pg())')==heights
    click('layout:4')
    assert ev('rects()[0][3]>rects()[2][3]')
    click('flip:vertical')
    assert ev('rowHeights(pg())')==heights[::-1]
    click('layout:0')
    y=ev('rowGrips()[0].y')
    drag(500,y,500,y+75)
    assert ev('pg().split>55')
    click('flip:vertical')
    assert ev('pg().layout===3')
    p.wait_for_timeout(1400)
    p.reload()
    p.wait_for_selector('#status:text("Lokale Sicherung aktiv")')
    assert ev('fontIdsInOrder()[0]===1')
    assert not errors,errors
    print('Editing, resize, font order and panel tests passed')
