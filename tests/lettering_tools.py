"""Selection intent, persistent tools and professional lettering on a touch-sized screen."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport=dict(width=1180, height=820), has_touch=True, is_mobile=True)
    p.set_default_timeout(7000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.on("filechooser", lambda _: errors.append("Unexpected image import"))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_function("ready")
    ev = p.evaluate
    p.select_option("#scale", "75")

    def tool(name):
        p.tap('nav [data-act="tool:' + name + '"]')

    def at(x, y):
        r = p.locator("#paper").bounding_box()
        return r["x"] + r["width"]*x/1000, r["y"] + r["width"]*y/1000

    def draw(x, y, u, v):
        p.mouse.move(*at(x,y))
        p.mouse.down()
        p.mouse.move(*at(u,v), steps=7)
        p.mouse.up()

    tool("Auswahl")
    original = ev("JSON.stringify(active())")
    p.mouse.click(*at(496,175))
    assert ev('selected===0 && inline.hidden && mode==="Auswahl"')
    p.keyboard.press("Delete")
    assert ev("pg().items.length===2")
    p.keyboard.press("Control+z")
    draw(80,480,330,590)
    assert ev('mode==="Auswahl" && selected===-1 && JSON.stringify(active())') == original
    p.mouse.click(*at(90,510), button="right")
    p.keyboard.press("Escape")
    assert ev('mode==="Auswahl"')
    p.mouse.dblclick(*at(496,175))
    assert ev("!inline.hidden")
    p.keyboard.press("Escape")
    p.touchscreen.tap(*at(260,450))
    p.touchscreen.tap(*at(496,175))
    assert ev("inline.hidden && selected===0")
    p.touchscreen.tap(*at(496,175))
    assert ev("!inline.hidden")
    p.keyboard.press("Escape")
    p.keyboard.press("F2")
    assert ev("!inline.hidden")
    p.keyboard.press("Escape")
    # In image mode a pen tap over the balloon must target the image.
    tool("Bilder")
    cdp = p.context.new_cdp_session(p)
    x,y = at(496,175)
    for pressed in [True,False]:
        cdp.send("Input.dispatchMouseEvent", dict(
            type="mousePressed" if pressed else "mouseReleased",
            x=x, y=y, pointerType="pen", button="left", buttons=int(pressed)))
    assert ev('mode==="Bilder" && !item() && inline.hidden')
    tool("Auswahl")
    ev('pg().panels[0].img=null; draw()')
    p.mouse.click(*at(90,510))
    assert ev('mode==="Auswahl" && !item()')
    for name in ["Caption", "Text", "Effekte"]:
        ev("pg().items=[];clearObjectSelection();ui()")
        tool(name)
        for x in [80,550]:
            draw(x,400,x+190,505)
            assert ev("mode") == name, name
            assert ev("!inline.hidden")
            p.fill("#content", "Test")
            p.keyboard.press("Escape")
    tool("Auswahl")
    ev("""() => {
        const a = balloon(200, 320, "Dr. Müller geht nach Hause!", {width:98, size:24, link:2, tail:18, autoTail:0});
        const b = balloon(740, 320, "OK!",{id:2,tailMode:2});
        pg().items=[a,b]; selected=0; ui();
    }""")
    p.keyboard.press("F2")
    ev("selectCharacters(1,7)")
    p.tap("#wordBar [data-act=wholeWord]")
    assert ev("getSelection().toString()") == "Dr. Müller"
    p.tap("#wordBar [data-act=keep]")
    assert ev('JSON.stringify(exportPaths(0)).includes("W* n")')
    p.keyboard.press("Control+b")
    assert ev('item().marks[0].keep && item().marks[0].bold')
    p.keyboard.press("Escape")
    assert ev('boxes[0].lines.includes("Dr. Müller") && item().text==="Dr. Müller geht nach Hause!"')
    p.tap('aside [data-act=curved]')
    assert ev('item().joinBend===55 && tip(item())[1]===375')
    p.locator("#joinBend").press("Home")
    assert ev('tip(item())[1]<320 && item().joinBend===-180')
    ev("validateProject(JSON.parse(JSON.stringify(projectData())))")
    p.tap('aside [data-act=straight]')
    assert ev('tip(item())[1]===320 && item().link===2')
    p.keyboard.press("F2")
    ev("selectCharacters(0,10)")
    p.tap("#wordBar [data-act=keep]")
    assert ev('!item().marks[0].keep && item().marks[0].bold')
    p.keyboard.press("Escape")
    assert ev('!boxes[0].lines.includes("Dr. Müller")')
    ev('Object.assign(item(),{text:"ÄGY",width:220,marks:[]});ui()')
    p.locator("aside summary").first.click()
    assert p.is_checked('[data-key=optical]')
    baseline = ev("boxes[0].baseline")
    p.uncheck('[data-key=optical]')
    assert ev("boxes[0].baseline!=="+str(baseline)+" && item().size===24")
    assert not errors, errors
    print("Selection clicks, deletion, double tap, sticky tools, word grouping, optical centering and curved links passed")
