"""Check workspace gestures with real multi-touch dispatch in headless Chromium."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':1024, 'height':768}, has_touch=True, is_mobile=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('aside [data-act=editText]')
    session = p.context.new_cdp_session(p)
    ev = p.evaluate

    def touch(kind, *points):
        session.send('Input.dispatchTouchEvent', {
            'type':'touch' + kind,
            'touchPoints':[dict(id=i+1, x=x, y=y, radiusX=8, radiusY=8, force=.7)
                           for i,(x,y) in enumerate(points)]
        })

    def pinch(cx,cy,first,last):
        touch('Start',(cx-first,cy))
        touch('Start',(cx-first,cy),(cx+first,cy))
        layout = '[$("#paper").clientWidth, $("#paper").clientHeight, $("#view").scrollLeft, $("#view").scrollTop]'
        initial = ev(layout)
        start_zoom = ev('zoom')
        for n in range(1,6):
            dx = first+(last-first)*n/5
            touch('Move',(cx-dx,cy),(cx+dx,cy))
        p.wait_for_function('!!$("#paper").style.transform')
        assert ev(layout)==initial
        scale=ev('canvas.getBoundingClientRect().width / canvas.clientWidth')
        assert abs(scale-min(6400/start_zoom,last/first))<.03,scale
        touch('End')
        assert not ev('$("#paper").style.transform')

    def content():
        return ev("JSON.stringify([doc,past.length,future.length])")

    p.locator('nav [data-act="tool:Zeichnen"]').tap()
    assert p.is_checked('#pencilOnly')
    r=p.locator('#paper').bounding_box()
    x,y=r['x']+r['width']/2,r['y']+r['height']/2
    before=content()
    pinch(x,y,45,110)
    assert 235<=ev('zoom')<=250,ev('zoom')
    assert ev('Math.abs(canvas.getBoundingClientRect().left+canvas.getBoundingClientRect().width/2-'+str(x)+')<3')
    left,top=ev('[$("#view").scrollLeft,$("#view").scrollTop]')
    touch('Start',(x,y))
    touch('Move',(x-42,y-60))
    touch('End')
    assert ev('$("#view").scrollLeft')>left+35 and ev('$("#view").scrollTop')>top+55
    assert content()==before
    p.locator('nav [data-act="tool:Radierer"]').tap()
    assert ev("mode==='Radierer'")
    pinch(x,y,110,45)
    assert abs(ev('zoom')-100)<4 and content()==before
    p.uncheck('#pencilOnly')
    touch('Start',(x-60,y-100))
    touch('Move',(x-80,y-100))
    touch('Start',(x-80,y-100),(x+50,y-100))
    touch('Move',(x-120,y-100),(x+90,y-100))
    touch('End')
    assert content()==before, errors
    assert ev('zoom>140')
    touch('Start',(x,y-100))
    touch('Move',(x+50,y-100))
    touch('End')
    assert ev('active().ink.length===1 && active().ink[0].erase')
    p.locator('nav [data-act="tool:Auswahl"]').tap()
    before=content()
    pinch(x,y,50,80)
    assert content()==before
    assert ev('!drag')
    # Verify a pen stroke still lands on the chosen page point after touch navigation.
    p.locator('nav [data-act="tool:Zeichnen"]').tap()
    p.check('#pencilOnly')
    r=p.locator('#paper').bounding_box()
    for i,kind in enumerate(['mousePressed','mouseMoved','mouseReleased']):
        session.send('Input.dispatchMouseEvent', dict(type=kind, pointerType='pen',
            button='left', buttons=0 if i==2 else 1, force=.3 if not i else .8,
            x=r['x']+r['width']*(.45+.05*i), y=r['y']+r['width']*.50))
    assert ev('Math.abs(active().ink.at(-1).points[0][0]*transform(active(),rects()[pi])[2]+transform(active(),rects()[pi])[0]-450)<3')
    assert ev('active().ink.at(-1).points[0][2]<active().ink.at(-1).points[1][2]')
    p.locator('#zoom [data-act="fit"]').first.tap()
    p.locator('[data-act="add"]').first.tap()
    p.locator('[data-act="layout:5"]').first.tap()
    r=p.locator('#paper').bounding_box()
    x=r['x']+r['width']/2
    y=r['y']+r['width']*ev('rowGrips()[0].y')/1000
    touch('Start',(x,y))
    lower=ev('rowGrips()[1].y')
    touch('Move',(x,y-45))
    touch('End')
    assert ev('rowHeights(pg())[0]<27 && rowHeights(pg())[1]>39')
    assert abs(ev('rowGrips()[1].y')-lower)<1e-6
    p.locator('nav [data-act="tool:Zeichnen"]').tap()
    before=content()
    x,y=ev('[canvas.getBoundingClientRect().left+canvas.clientWidth/2, canvas.getBoundingClientRect().top+canvas.clientHeight/2]')
    for _ in range(4):
        pinch(x,y,30,100)
    assert ev('zoom===6400 && getComputedStyle(canvas).imageRendering==="pixelated"')
    assert ev('canvas.width===1600 && canvas.height===2263')
    touch('Start',(x,y))
    touch('Move',(x-95,y-75))
    touch('End')
    center = """() => {
        const v=$("#view"), a=v.getBoundingClientRect(), r=canvas.getBoundingClientRect();
        return [(a.left+v.clientWidth/2-r.left)/r.width,(a.top+v.clientHeight/2-r.top)/r.height];
    }"""
    anchor=ev(center)
    p.locator('#zoom [data-act="out"]').tap()
    assert ev('zoom===5000')
    p.locator('#zoom [data-act="in"]').tap()
    assert ev('zoom===6400')
    assert max(abs(a-b) for a,b in zip(anchor,ev(center)))<.0001
    p.locator('#zoom [data-act="fit"]').first.tap()
    assert ev('zoom===100 && getComputedStyle(canvas).imageRendering==="auto"')
    assert content()==before
    p.locator('nav [data-act="tool:Panels"]').tap()
    p.locator('[data-act=cutPanel]').tap()
    r=p.locator('#paper').bounding_box()
    x,y=r['x']+r['width']*.25,r['y']+r['height']*.43
    touch('Start',(x,y))
    touch('Move',(x,y+40))
    assert ev('!!document.querySelector(".cutPreview")')
    touch('End')
    assert ev('cutter && rects().length===7')
    x+=r['width']*.5
    touch('Start',(x,y))
    touch('Move',(x,y+40))
    touch('End')
    assert ev('cutter && rects().length===8')
    p.locator('[data-act=cutPanel]').tap()
    p.touchscreen.tap(x+25,y)
    assert ev('!cutter && mode==="Panels"')
    assert not errors,errors
    print('Touch pan, pinch, cancellation, optional finger drawing and selection passed')
