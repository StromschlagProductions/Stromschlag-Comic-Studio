"""Simulate pen events in Chromium. Does not measure physical Pencil latency."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 1024, "height": 768}, has_touch=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_selector("[data-act=editText]")
    ev = p.evaluate
    cdp = p.context.new_cdp_session(p)

    def gesture(x, y, dx, dy):
        r = p.locator("#paper").bounding_box()
        for step in range(12):
            t = min(step, 10)/10
            cdp.send("Input.dispatchMouseEvent", {
                "type": "mousePressed" if not step else "mouseReleased" if step==11 else "mouseMoved",
                "x": r["x"]+(x+dx*t)*r["width"]/1000,
                "y": r["y"]+(y+dy*t)*r["width"]/1000,
                "pointerType":"pen","button":"left","buttons":0 if step==11 else 1,
                "force":0.2+t*0.7,
            })

    def tool(name):
        p.locator('nav [data-act="tool:'+name+'"]').tap()

    tool("Sprechblase")
    gesture(490,175,90,90)
    assert ev("pg().items.length===3 && item().x>570 && item().tx===785")
    gesture(585,265,0,0)
    assert ev("document.activeElement===inline")
    gesture(585,265,-80,-80)
    assert ev("item().x<520 && !drag")
    tool("Zeichnen")
    ev("window.framesDrawn=0;const redraw=draw;draw=(...args)=>{framesDrawn++;redraw(...args)};void 0")
    ev("window.alpha=(id)=>{let c=liveSurfaces.get(id),[x,y,w,h]=rects()[0];return c.getContext('2d').getImageData((250-x)*c.width/w,(450-y)*c.height/h,1,1).data[3]};void 0")
    gesture(160,450,180,0)
    assert ev("framesDrawn===0")
    assert ev("active().ink[0].points.at(-1)[2]>active().ink[0].points[0][2]")
    assert ev("alpha(0)>0")
    ev("draw(true)")
    assert ev("ctx.getImageData(400,720,1,1).data[0]===18")
    ev("draw()")
    p.click('[data-act=layerAdd]')
    ev("pen.color='#ff0000'")
    gesture(160,450,180,0)
    assert ev('alpha(1)>0&&alpha(0)>0')
    p.select_option('#blend','multiply')
    ev("let slider=document.querySelector('#layerOpacity');slider.value=60;slider.dispatchEvent(new Event('input',{bubbles:true}))")
    assert ev("currentLayer().opacity===60&&currentLayer().blend==='multiply'")
    p.click('[data-act="layerEye:1"]')
    assert ev("!liveSurfaces.has(1)&&alpha(0)>0")
    p.click('[data-act="layerEye:1"]')
    p.click('[data-act=layerDown]')
    assert ev('active().layers[0].id===1')
    tool("Radierer")
    gesture(250,400,0,100)
    assert ev("alpha(1)===0&&alpha(0)>0")
    p.click("#undo")
    assert ev("alpha(1)>0&&alpha(0)>0")
    p.click('[data-act=layerRename]')
    p.fill('#layerName','Farbe')
    p.click('[data-act=layerNameSave]')
    p.check('#pencilOnly')
    r=p.locator('#paper').bounding_box()
    count=ev('active().ink.length')
    p.touchscreen.tap(r['x']+75,r['y']+100)
    assert count==ev('active().ink.length')
    with p.expect_download() as save:
        p.locator('#quick [data-act=save]').evaluate('el=>el.click()')
    p.click('[data-act=layerDelete]')
    p.click('[data-act=layerRemove]')
    assert ev('active().layers.length===1')
    p.set_input_files('#projectFile',save.value.path())
    p.wait_for_function('active().layers?.length===2')
    assert ev("currentLayer().name==='Farbe'&&currentLayer().opacity===60&&currentLayer().blend==='multiply'")
    assert not errors, errors
    print("Pen gestures, incremental drawing, pressure, export, erasing, undo passed")
