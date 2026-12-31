"""Integration with editing, simulated input, live brush preview and browser storage."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 1024, "height": 768}, has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_selector("[data-act=editText]")
    ev = p.evaluate
    p.click('nav [data-act="tool:Zeichnen"]')
    original = ev("JSON.stringify(doc)")
    p.select_option("#brushPicker", label="Comic-Tusche")
    p.click("[data-act=brushEdit]")
    p.check('[data-brush=quick]')
    p.click("[data-tab=pressure]")
    r = p.locator("#responseGraph").bounding_box()
    p.mouse.move(r["x"]+r["width"]/2, r["y"]+r["height"]/2)
    p.mouse.down()
    p.mouse.move(r["x"]+r["width"]/2, r["y"]+r["height"]*.32, steps=4)
    p.mouse.up()
    assert 60 < int(p.input_value("#brush_mid")) < 80
    p.click("#clearPad")
    r = p.locator("#brushPad").bounding_box()
    p.mouse.move(r["x"]+20, r["y"]+80)
    p.mouse.down()
    p.mouse.move(r["x"]+250, r["y"]+180, steps=8)
    p.mouse.up()
    p.click("[data-tab=tip]")
    p.wait_for_timeout(100)
    ev('window.example = $("#brushPad").toDataURL()')
    p.locator("#brush_size").press("End")
    p.wait_for_function('example !== $("#brushPad").toDataURL()')
    p.locator("#brush_size").press("Home")
    p.locator("#brush_size").press("PageUp")
    p.fill("#brushName","Meine Tusche")
    p.click("#copyBrush")
    assert ev('pen.quick && pen.mid>60 && pen.name==="Meine Tusche"')
    assert original == ev("JSON.stringify(doc)")
    p.select_option("#brushPicker", label="Comic-Tusche")
    assert ev('pen.mid===50 && !pen.quick')
    p.select_option("#brushPicker", label="Meine Tusche")
    p.click('[data-act=layerAdd]')
    r = p.locator("#paper").bounding_box()

    def hold():
        p.mouse.move(r["x"]+60, r["y"]+160)
        p.mouse.down()
        p.mouse.move(r["x"]+145, r["y"]+163, steps=6)
        p.mouse.move(r["x"]+230, r["y"]+160, steps=6)
        p.wait_for_function('drag?.stroke.shapeName==="Gerade"')

    hold()
    p.mouse.move(r["x"]+230, r["y"]+200)
    p.mouse.up()
    assert ev("!active().ink.at(-1).shapeName")
    hold()
    p.mouse.up()
    assert ev("""() => {
        const s=active().ink.at(-1),q=s.points;
        return s.layer===1 && s.shapeName==="Gerade" &&
          q[0][2]<q[20][2] && q.at(-1)[2]<q[20][2] &&
          q.every(pt=>pt[1]===q[0][1]);
    }""")
    # Simulate multiple shape types without any timer dependency.
    shapes = ev("""() => {
        function fit(fn) {
            return recognizeInk(Array.from({length:201},(_,i)=>[...fn(i/200),5]),1)?.name;
        }
        const curve=(a,b,end)=>fit(t=>[a*Math.cos(end*t),b*Math.sin(end*t)]);
        const polygon=nodes=>fit(t=>{
            const f=t*(nodes.length-1), i=Math.min(nodes.length-2,Math.floor(f));
            return nodes[i].map((v,j)=>v+(nodes[i+1][j]-v)*(f-i));
        });
        return [curve(60,60,Math.PI*2),curve(80,40,Math.PI*2),curve(80,80,Math.PI),
            polygon([[0,0],[90,30],[20,110],[0,0]]),
            polygon([[0,0],[90,0],[90,110],[0,110],[0,0]]),
            polygon([[0,0],[90,30],[20,110]])];
    }""")
    assert shapes == ["Kreis","Ellipse","Bogen","Dreieck","Viereck","Linienzug"], shapes
    # Draw on the original artwork, retaining editable text and separate layers.
    for name in ("Schraffierstift","Bleistift"):
        p.select_option("#brushPicker", label=name)
        cdp = p.context.new_cdp_session(p)
        for i in range(13):
            cdp.send("Input.dispatchMouseEvent", {
                "type": "mousePressed" if i==0 else "mouseReleased" if i==12 else "mouseMoved",
                "x":r["x"]+50+min(i,11)*15, "y":r["y"]+(75 if name=="Bleistift" else 115),
                "pointerType":"pen","button":"left","buttons":int(i<12),
                "force":.1+.07*i,"tiltX":5*i
            })
        cdp.detach()
    assert ev("""() => {
        const s=active().ink.at(-1),pts=s.points;
        return active().ink.at(-2).hatch===1 && s.grain && pts.at(-1)[3]>pts[0][3] &&
          pts.at(-1)[2]>pts[0][2] && active().img && pg().items[0].text;
    }""")
    p.select_option("#brushPicker", label="Meine Tusche")
    render = "liveSurfaces.get(1).toDataURL()"
    before = ev(render)
    ev("draw()")
    assert before == ev(render)
    p.wait_for_function('$("#status").textContent==="Lokal gesichert"')
    p.reload()
    p.wait_for_selector("#pages button")
    p.click('nav [data-act="tool:Zeichnen"]')
    assert ev('pen.quick && pen.mid>60 && pen.name==="Meine Tusche"')
    assert before == ev(render)
    p.click("[data-act=brushEdit]")
    p.set_viewport_size(dict(width=375,height=740))
    assert ev("modal.scrollWidth<=modal.clientWidth+1")
    p.on("dialog",lambda dialog:dialog.accept())
    p.click("#removeBrush")
    assert ev("brushes.length===9 && brushIndex===0")
    assert not errors,errors
    print("Pressure, scratchpad, presets, shapes, textures, layers and reload passed")
