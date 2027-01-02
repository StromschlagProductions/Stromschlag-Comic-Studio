"""Contextual hints, local opt-out, repeat limits and per-brush shape detection."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    errors = []

    def start(touch=False):
        tab = browser.new_page(viewport=dict(width=1180, height=820), has_touch=touch, is_mobile=touch)
        tab.on("pageerror", lambda e: errors.append(e))
        tab.set_default_timeout(12000)
        tab.goto("http://127.0.0.1:3000")
        tab.wait_for_function("ready")
        return tab

    def setup():
        ev("""() => {
            selectTool('Auswahl');
            const attrs = {minW:220, minH:124};
            pg().items = [balloon(230,180,'A',attrs),balloon(640,180,'B',attrs)];
            setObjectSelection([1]);
            ui();
        }""")

    def drag(a, b):
        r = p.locator("#paper").bounding_box()
        def point(x, y):
            return r["x"]+x*r["width"]/1000, r["y"]+y*r["width"]/1000
        p.mouse.move(*point(*a))
        p.mouse.down()
        p.mouse.move(*point(*b), steps=7)
        p.mouse.up()

    def settings():
        p.locator("#menus summary", has_text="Hilfe").click()
        p.click("#menus [data-act=hintSettings]")

    def hint():
        return p.locator("#toast.usageHint:visible").all_text_contents()

    def reload():
        p.wait_for_function("savedCount===changeCount")
        p.reload()
        p.wait_for_function("ready")

    p = start()
    ev = p.evaluate
    setup()
    # Corner intersections of the bounding boxes do not count as overlap.
    drag([640, 180], [425, 290])
    assert not hint()
    drag([425, 290], [405, 180])
    assert "gelbe Spitze" in hint()[0]
    drag([405, 180], [640, 180])
    drag(ev("tip(item())"), [230, 180])
    assert ev("linked(item())===pg().items[0]")
    assert "übereinander" in hint()[0]
    drag([640, 180], [405, 180])
    assert not hint()
    for repeat in range(2):
        reload()
        setup()
        drag([640, 180], [405, 180])
        assert bool(hint()) == (repeat == 0)
        drag([405, 180], [640, 180])
        drag(ev("tip(item())"), [230, 180])
        assert bool(hint()) == (repeat == 0)
    original = ev("JSON.stringify(doc)")
    settings()
    p.uncheck("#hintsOn")
    p.click("#resetHints")
    assert not p.is_checked("#hintsOn")
    p.keyboard.press("Escape")
    assert ev("JSON.stringify(doc)") == original
    reload()
    setup()
    drag([640, 180], [405, 180])
    assert not hint()
    ev('runAction("duplicate")')
    assert not hint()
    settings()
    assert not p.is_checked("#hintsOn")
    p.check("#hintsOn")
    p.keyboard.press("Escape")
    setup()
    p.click("aside [data-act=duplicate]")
    assert "Alt + Ziehen" in hint()[0]
    reload()
    setup()
    ev('runAction("duplicate")')
    assert not hint()
    settings()
    p.click("#resetHints")
    p.keyboard.press("Escape")
    ev('runAction("duplicate")')
    assert hint()
    p.locator("#toast").wait_for(state="hidden", timeout=9000)

    # Pre-existing overlaps, hidden objects and keyboard adjustments.
    settings()
    p.click("#resetHints")
    p.keyboard.press("Escape")
    setup()
    ev("pg().items[1].x=405; pg().items[0].hidden=true; clearObjectSelection(); ui()")
    drag([405, 180], [405, 180])
    assert not hint()
    ev("pg().items[0].hidden=false; clearObjectSelection(); ui()")
    drag([250, 180], [250, 180])
    assert "gelbe Spitze" in hint()[0]
    settings()
    p.click("#resetHints")
    p.keyboard.press("Escape")
    setup()
    ev("item().x=454; drawVectors()")
    p.keyboard.press("Shift+ArrowLeft")
    assert "gelbe Spitze" in hint()[0]
    p = start(True)
    ev = p.evaluate
    setup()
    ev('runAction("duplicate")')
    assert not hint()
    p.tap('nav [data-act="tool:Zeichnen"]')
    quick = "aside [data-key=quick]"
    p.select_option("#brushPicker", label="Comic-Tusche")
    p.tap(quick)
    assert ev("pen.quick")
    p.tap("[data-act=brushEdit]")
    assert p.is_checked("[data-brush=quick]")
    p.tap("[data-brush=quick]")
    p.tap("#applyBrush")
    assert not p.is_checked(quick)
    p.tap(quick)
    p.select_option("#brushPicker", index=0)
    assert not p.is_checked(quick)
    p.select_option("#brushPicker", label="Comic-Tusche")
    reload()
    p.tap('nav [data-act="tool:Zeichnen"]')
    assert p.is_checked(quick)
    p.set_viewport_size(dict(width=768, height=1024))
    p.select_option("#scale", "140")
    assert p.locator(".quickShape").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert not errors, errors
    print("Overlap, joining, repeat limits, reset, mouse-only Alt tip and brush sync passed")
