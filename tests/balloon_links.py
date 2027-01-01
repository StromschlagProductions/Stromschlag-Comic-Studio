"""Consecutive balloons, draggable links, and actual join pixels in the output."""
from pathlib import Path
from tempfile import TemporaryDirectory
import fitz
from PIL import Image
from playwright.sync_api import sync_playwright
from psd_tools import PSDImage

with sync_playwright() as pw, TemporaryDirectory() as folder:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport=dict(width=1180, height=820), has_touch=True, is_mobile=True)
    p.set_default_timeout(12000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.on("filechooser", lambda _: errors.append("Unexpected image import"))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_function("ready")
    ev = p.evaluate
    cdp = p.context.new_cdp_session(p)
    p.select_option("#scale", "75")
    tool = p.locator('nav [data-act="tool:Sprechblase"]')

    def gesture(a, b, pointer):
        r = p.locator("#paper").bounding_box()
        for step in range(10):
            t = min(step / 8, 1)
            x, y = [u + (v-u)*t for u, v in zip(a, b)]
            cdp.send("Input.dispatchMouseEvent", {
                "type": "mousePressed" if not step else "mouseReleased" if step == 9 else "mouseMoved",
                "x": r["x"] + x*r["width"]/1000, "y": r["y"] + y*r["width"]/1000,
                "pointerType": pointer, "button": "left", "buttons": 0 if step == 9 else 1,
            })

    for pointer in ["pen", "mouse"]:
        ev("pg().items=[]; clearObjectSelection(); ui()")
        tool.tap()
        image = ev("JSON.stringify(active())")
        gesture([120, 120], [340, 244], pointer)
        p.fill("#content", "Eins")
        gesture([530, 120], [750, 244], pointer)
        p.fill("#content", "Zwei")
        p.keyboard.press("Escape")
        assert ev('pg().items.map(b=>b.text)') == ["Eins", "Zwei"]
        assert tool.get_attribute("aria-pressed") == "true"
        gesture(ev("tip(item())"), [230, 180], pointer)
        assert ev("linked(item())===pg().items[0]")
        gesture(ev("tip(item())"), [580, 422], pointer)
        assert ev("!linked(item())")
        gesture([360, 530], [360, 530], pointer)
        assert ev('mode==="Sprechblase" && !item()')
        gesture([320, 420], [580, 560], pointer)
        assert ev('pg().items.length===3 && mode==="Sprechblase"')
        assert ev("JSON.stringify(active())") == image
        p.keyboard.press("Escape")
        p.keyboard.press("Escape")
        assert ev('mode==="Auswahl"')

    ev("""() => {
      pg().items = [0,1,2].flatMap(n => {
        const y = 160 + n*210;
        const attrs = {minW:220, minH:124, outline:6, tail:26, autoTail:0,
          fill:'#ffffff', border:'#101010'};
        return [balloon(200,y,'A',{...attrs,link:n+1}),
          balloon(n===2 ? 360 : 600, y + (n===1 ? 80 : 0),'B',
            {...attrs, id:n+1, tailMode:2})];
      });
      const attrs = {minW:140, minH:88, outline:6, tail:26, autoTail:0,
          fill:'#ffffff', border:'#101010'};
      pg().items.push(balloon(570,600,'C',{...attrs,link:4,joinBend:60}),
        balloon(890,600,'D',{...attrs,id:4,tailMode:2}));
      draw();
    }""")

    def verify(im):
        scale = im.width / 1000
        def value(x, y):
            return im.getpixel((int(x*scale), int(y*scale)))[0]
        for x in range(265, 535):
            assert value(x, 160) > 240, (x, "horizontal")
            assert value(x, 370 + .2*(x-200)) > 240, (x, "diagonal")
        for x in range(235, 325):
            assert value(x, 610) > 240, (x, "overlap")
        for x in range(600, 860):
            u = (x - 570) / 320
            assert value(x, 600 + 240*u*(1-u)) > 240, (x, "curved")
        assert value(730, 674) < 120, "Missing curved outline"
        # A 6-unit centered stroke loses its inner half to the white fill.
        def thickness(x, y):
            return sum(value(x, y + k/scale) < 120 for k in range(round(10*scale)))
        rim, join = thickness(200, 219), thickness(400, 170)
        assert abs(rim-join) <= 1 and abs(join-3*scale) <= 1, (rim, join)

    def download(button, name):
        with p.expect_download(timeout=90000) as dl:
            p.click(button)
        path = Path(folder) / name
        dl.value.save_as(path)
        return path

    p.click("#export")
    verify(Image.open(download('[data-act=png]', 'test.png')))
    p.click("#export")
    psd = PSDImage.open(download('[data-act=psd]', 'test.psd'))
    assert any(layer.name == "Verbindungen" for layer in psd)
    verify(psd.topil())
    p.click("#export")
    p.click("[data-act=print]")
    with fitz.open(download("#pressVector", "test.pdf")) as pdf:
        pix = pdf[0].get_pixmap(matrix=fitz.Matrix(4,4))
        verify(Image.frombytes("RGB", (pix.width, pix.height), pix.samples))
    assert not errors, errors
    print("Repeated balloons, pen and mouse linking, stroke widths, open joins in PNG, PSD and PDF passed")
