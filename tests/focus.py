"""One-handed toolbar toggle with pen input, zoomed framing and restored docks."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport=dict(width=1180, height=820), has_touch=True, is_mobile=True)
    p.set_default_timeout(6000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_function("ready")
    p.tap('nav [data-act="tool:Zeichnen"]')
    p.select_option("#brushPicker", label="Pinsel")
    p.tap("#stripToggle")
    p.wait_for_selector("#inkDock")
    toggle = p.locator("#focusToggle")
    cdp = p.context.new_cdp_session(p)

    def center():
        return p.evaluate("""() => {
            const r = $("#view").getBoundingClientRect();
            const {fx,fy} = zoomAnchor(r.x+r.width/2, r.y+r.height/2);
            return [fx,fy];
        }""")

    for width, height, scale in [(1180,820,75), (1024,768,50), (768,1024,100),
                                 (1366,1024,140), (375,820,75)]:
        p.set_viewport_size(dict(width=width, height=height))
        p.select_option("#scale", str(scale))
        p.evaluate("""() => {
            zoomAt(350, innerWidth/2, innerHeight/2, {fx:0.4, fy:0.3});
            const view = $("#view");
            view.scrollTo(view.scrollWidth*.23,view.scrollHeight*.18);
        }""")
        before = center()
        bounds = toggle.bounding_box()
        assert bounds["x"] < 65 and bounds["y"] > height-90, bounds
        assert min(bounds["width"], bounds["height"]) >= 44
        x,y = bounds["x"]+22,bounds["y"]+22
        p.touchscreen.tap(x,y)
        p.wait_for_selector("body.focusCanvas")
        assert toggle.bounding_box() == bounds
        assert toggle.get_attribute("aria-label") == "Leisten einblenden"
        assert not p.locator("nav:visible,#properties:visible,#inkDock:visible,#pageStrip:visible").count()
        assert p.locator("#view").bounding_box() == dict(x=0,y=0,width=width,height=height)
        assert p.evaluate('mode==="Zeichnen" && zoom===350')
        if width == 1180:
            assert max(abs(a-b) for a,b in zip(center(),before)) < .002
            for n in range(10):
                cdp.send("Input.dispatchMouseEvent", {
                    "type":"mousePressed" if n==0 else "mouseReleased" if n==9 else "mouseMoved",
                    "pointerType":"pen","button":"left","buttons":0 if n==9 else 1,
                    "x":width/2+n*5,"y":height/2-40,"force":0.55})
            assert p.evaluate("pg().panels[0].ink.length===1")
        p.touchscreen.tap(x,y)
        p.wait_for_selector("#properties")
        assert p.is_visible("#pageStrip") and p.is_visible("nav")
        assert p.inner_text("#brushPicker option:checked") == "Pinsel"
        assert max(abs(a-b) for a,b in zip(center(),before)) < .003, (width,before,center())
        assert toggle.get_attribute("aria-label") == "Leisten ausblenden"
        if width == 1180:
            assert p.is_visible("#inkDock")
            # A deliberate pan while drawing takes precedence over the old framing.
            toggle.tap()
            p.evaluate('$("#view").scrollBy(75, 64)')
            moved = center()
            assert abs(moved[0]-before[0]) > .01
            toggle.tap()
            assert max(abs(a-b) for a,b in zip(center(),moved)) < .003
    assert not errors, errors
    print("Fixed toggle, hidden and restored docks, pen input and zoomed page passed")
