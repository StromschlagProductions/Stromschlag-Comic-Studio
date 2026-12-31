"""Drawing selections, compositing, perspective and layer operations on a blank page."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 1440, "height": 960}, has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_selector("[data-act=editText]")
    ev = p.evaluate
    p.click('nav [data-act="tool:Zeichnen"]')
    ev("doc.pages=[blank()];page=pi=0;ui()")

    def action(name):
        p.click(f'[data-act="{name}"]')

    def at(x, y):
        r = p.locator("#paper").bounding_box()
        return r["x"]+r["width"]*x/1000, r["y"]+r["width"]*y/1000

    def stroke(x, y, u, v):
        p.mouse.move(*at(x, y))
        p.mouse.down()
        p.mouse.move(*at(u, v), steps=12)
        p.mouse.up()

    def pixel(x, y, layer=0):
        return ev("""([x,y,id])=>{
            const el=liveSurfaces.get(id),[u,v,w,h]=rects()[0];
            return [...el.getContext("2d").getImageData((x-u)*el.width/w,(y-v)*el.height/h,1,1).data]
        }""", [x, y, layer])

    assert p.is_visible("#inkDock .layerPreview")
    p.click("#areaControls summary")
    action("areaTool:rect")
    stroke(100, 100, 500, 400)
    ev("pen.color='#ff0000'")
    action("areaFill")
    assert pixel(190, 180) == [255, 0, 0, 255] and pixel(620, 220)[3] == 0
    p.click("#undo")
    assert ev("inkAreas.has(active())&&!active().ink.length")
    p.click("#redo")
    action("areaClear")
    action("layerAlpha")
    ev("pen.color='#00ff00'")
    action("areaFill")
    assert pixel(190, 180) == [0, 255, 0, 255] and pixel(620, 220)[3] == 0
    action("layerAlpha")
    action("areaTool:oval")
    stroke(150, 150, 350, 350)
    p.fill("#inkSoft", "10")
    action("areaMask")
    assert pixel(250, 250)[3] == 255 and pixel(420, 220)[3] == 0
    assert 0 < pixel(350, 250)[3] < 255
    action("layerMaskInvert")
    assert pixel(250, 250)[3] == 0 and pixel(420, 220)[3] == 255
    action("layerMaskToggle")
    assert pixel(250, 250)[3] == 255
    action("layerMaskToggle")
    action("layerAdd")
    action("layerClip")
    ev("pen.color='#0011ff';pen.size=35")
    stroke(70, 250, 600, 250)
    for redraw in (False, True):
        if redraw:
            ev("draw()")
        assert pixel(250, 250, 1)[3] == 0 and pixel(420, 250, 1)[2:] == [255, 255]
        assert pixel(580, 250, 1)[3] == 0
    # Same clip and mask when painting a partial strip for high-resolution output.
    assert ev("""()=>{
        const c=document.createElement("canvas"),t=document.createElement("canvas");
        c.width=t.width=1000;c.height=t.height=100;
        const out=paintStrip(0,c,t,1000,H,200);
        return [250,420,580].map(x=>[...out.getImageData(x,50,1,1).data])
    }""") == [[255, 255, 255, 255], [0, 17, 255, 255], [255, 255, 255, 255]]
    # With a fractional panel edge, masking must also clear partially covered pixels.
    assert ev("""()=>{
        const c=document.createElement("canvas");
        c.width=2480;c.height=100;
        const ctx=c.getContext("2d"),r=rects()[0],matrix=transform(active(),r);
        beginInk(ctx,r,matrix,new DOMMatrix([2.48,0,0,2.48,0,-500]));
        finishInkLayer(ctx,active(),active().layers[0],r,matrix);
        return ctx.getImageData(84,40,1,1).data[3]
    }""") == 0
    action("layerCopy")
    assert pixel(420, 250, 2)[2:] == [255, 255]
    action("layerLock")
    count = ev("active().ink.length")
    stroke(100, 260, 440, 260)
    assert ev("active().ink.length") == count
    action("layerAdd")
    p.select_option("#brushPicker", label="Konturpinsel")
    p.fill("#outer", "5")
    p.fill("#drop", "8")
    stroke(150, 520, 800, 520)
    assert ev("active().ink.at(-1).outlineInk.extra===5")
    assert pixel(400, 520, 3)[:3] == [255, 206, 59]
    assert pixel(400, 541, 3)[:3] == [18, 18, 18]
    p.click("#perspControls summary")
    action("vpCount:2")
    action("vpEdit")
    stroke(70, 500, 120, 420)
    assert ev("pg().perspective.points.every(q=>Math.abs(q[1]-420)<4)")
    action("vpEdit")
    stroke(300, 240, 560, 330)
    assert ev("""()=>{
        const pts=active().ink.at(-1).points.map(pt=>pagePoint(transform(active(),rects()[0]),pt)), [x,y]=pts[0], [a,b]=pg().perspective.points[1];
        return pts.length>2 && pts.every(([u,v])=>Math.abs((u-x)*(b-y)-(v-y)*(a-x))<1)
    }""")
    ev("validateProject(JSON.parse(JSON.stringify(projectData())))")
    action("vpCount:0")
    action("areaTool:poly")
    for x, y in ((180, 90), (680, 90), (400, 460)):
        p.mouse.click(*at(x, y))
    action("areaEnd")
    action("areaInvert")
    assert ev("inkAreas.get(active()).inverse")
    action("areaClear")
    action("layerAdd")
    action("areaTool:lasso")
    p.mouse.move(*at(150, 100))
    p.mouse.down()
    p.mouse.move(*at(150, 450), steps=3)
    p.mouse.move(*at(400, 280), steps=3)
    p.mouse.up()
    assert ev("inkAreas.get(active()).points.length>=5")
    stroke(100, 280, 600, 280)
    assert pixel(230, 280, 4)[3] == 255 and pixel(525, 280, 4)[3] == 0
    p.set_viewport_size({"width": 960, "height": 760})
    p.wait_for_selector("aside .layerPreview")
    assert p.is_hidden("#inkDock") and not errors, errors
    print("Drawing masks, compositing, contour, perspective and compact layers OK")
