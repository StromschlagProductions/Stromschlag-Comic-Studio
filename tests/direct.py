"""Check transformed lettering and panel-drag previews in Chromium."""
from playwright.sync_api import sync_playwright
from math import dist

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=1340, height=900), has_touch=True)
    p.set_default_timeout(7000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    session = p.context.new_cdp_session(p)
    ev = p.evaluate

    def touch(kind, *points):
        session.send('Input.dispatchTouchEvent', {
            'type':'touch' + kind,
            'touchPoints':[dict(id=i+1, x=x, y=y, radiusX=8, radiusY=8, force=.7)
                           for i,(x,y) in enumerate(points)]
        })

    def pos(expr):
        return ev("""()=>{const {x,y}=""" + expr + """,r=canvas.getBoundingClientRect();
            return [r.left+x*r.width/1000,r.top+y*r.width/1000]}""")

    def grip(i):
        return pos(f'resizePoints(item(),boxes[selected])[{i}]')

    def reset():
        ev('selected=2; Object.assign(item(),{angle:0,x:460,y:740,stretchX:1,stretchY:1});ui()')

    def scale():
        return ev('[item().stretchX,item().stretchY]')

    reset()
    m = p.mouse
    a = grip(0)
    x,y = grip(3)
    m.move(x,y)
    m.down()
    m.move(x+55,y+5,steps=6)
    m.up()
    u,v = scale()
    assert u == v and u>1 and dist(a,grip(0))<.1,(u,v,errors)
    x,y = grip(3)
    p.keyboard.down('Shift')
    m.move(x,y)
    m.down()
    m.move(x+40,y,steps=3)
    m.up()
    p.keyboard.up('Shift')
    assert scale()[0]>u and scale()[1]==v,scale()
    reset()
    x,y = grip(6)
    m.move(x,y-32)
    m.down()
    m.move(x+66,y-10,steps=4)
    m.up()
    assert 20<ev('item().angle')<80,ev('item().angle')
    a = grip(4)
    x,y = grip(5)
    m.move(x,y)
    m.down()
    m.move(x+40,y+40,steps=4)
    m.up()
    assert dist(a,grip(4))<.1 and scale()[0]>1 and scale()[1]==1,scale()

    reset()
    p.click('[data-act="fxOn"]')
    assert ev('!!boxes[selected].units')
    for held in (False,True):
        reset()
        x,y = grip(3)
        zoom = ev('zoom')
        static = (x-140,y-130)
        touch('Start',static if held else (x,y))
        for dx in (0,15,32,55):
            pts = [(x+dx,y),static]
            touch('Move' if dx else 'Start',*(pts[::-1] if held else pts))
        touch('End')
        u,v = scale()
        assert u>1 and abs(v-1)<.01 and zoom==ev('zoom'),(held,u,v,errors)

    reset()
    x,y = grip(3)
    # The outer corner is a rotation target even without the top grip.
    m.move(x+18,y+14)
    m.down()
    m.move(x-20,y+65,steps=4)
    m.up()
    assert ev("item().angle>10")
    reset()
    p.click('[data-act="pro:cover"]')
    x,y = grip(0)
    m.move(x,y)
    m.down()
    m.move(x+70,y)
    m.move(x+70,y+80)
    m.move(x,y+80)
    m.up()
    assert ev('validCover(item().cover) && svgItem(item(),selected,true).includes("clip-path")'),errors
    ev('validateProject(JSON.parse(JSON.stringify(projectData())))')
    assert ev('JSON.stringify(exportPaths(0)).includes("W* n")')
    p.click('[data-act="pro:uncover"]')
    assert ev('item().cover.length===0')
    p.click('nav [data-act="tool:Panels"]')
    x,y = pos('rowGrips()[0]')
    m.move(x,y)
    m.down()
    ev("""window.calls={full:0,panels:0,text:0};
          for(const [name,key] of [['draw','full'],['drawPanel','panels'],['svgItem','text']]){
            const f=window[name]; window[name]=(...args)=>{calls[key]++;return f(...args)}
          };void 0""")
    m.move(x,y+45,steps=10)
    p.wait_for_selector('.panelMotion')
    p.wait_for_timeout(60)
    c = ev('calls')
    assert c['full']==c['text']==0 and c['panels']>0,(c,errors)
    m.up()
    assert ev('calls.full===1&&!document.querySelector(".panelMotion")'),ev('calls')
    # The text tool and selection must agree even at a turned title's ends.
    ev("""() => {
        selectTool("Text");
        pg().items=[balloon(480,380,"ABCDEFGHI",{shape:4,width:600,angle:90,size:50})];
        ui();
    }""")
    x,y=ev('[item()?.x ?? 480,380+boxes[0].w*.36]')
    rect=p.locator("#paper").bounding_box()
    p.mouse.click(rect["x"]+rect["width"]*x/1000,rect["y"]+rect["width"]*y/1000)
    assert ev('pg().items.length===1 && selected===0 && !inline.hidden')
    assert not errors,errors
    print('Mouse, both touch orders, clipping, export and panel preview OK',c)
