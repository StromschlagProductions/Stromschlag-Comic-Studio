"""A multi-page comic from photo and ink to lettering, storage and print."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json

import fitz
from PIL import Image
from playwright.sync_api import sync_playwright
from psd_tools import PSDImage

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport=dict(width=1180, height=820), has_touch=True, is_mobile=True)
    p.set_default_timeout(12000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_function("ready")
    ev = p.evaluate
    p.select_option("#scale", "75")

    def tool(name):
        p.tap('nav [data-act="tool:' + name + '"]')

    def at(x, y):
        r = p.locator("#paper").bounding_box()
        return r["x"] + r["width"]*x/1000, r["y"] + r["width"]*y/1000

    def drag(x, y, u, v):
        p.mouse.move(*at(x, y))
        p.mouse.down()
        p.mouse.move(*at(u, v), steps=8)
        p.mouse.up()

    def download(selector):
        with p.expect_download(timeout=90000) as result:
            p.click(selector)
        out = Path(tmp) / result.value.suggested_filename
        result.value.save_as(out)
        return out

    ev('runAction("new")')
    p.wait_for_function('!projectBusy && mode==="Panels"')
    p.click('aside [data-act="layout:1"]')
    tool("Bilder")
    p.set_input_files("#imageFile", "assets/orion.png")
    p.wait_for_function('active().img?.startsWith("image")')
    tool("Zeichnen")
    drag(160, 400, 420, 470)
    p.click('[data-act=layerAdd]')
    drag(500, 300, 610, 500)
    assert ev('active().ink.length===2 && active().layers.length===2')
    tool("Sprechblase")
    drag(220, 180, 640, 380)
    text = "Dr. Müller, da bist du ja! Wir haben den letzten Zug verpasst. Was machen wir jetzt?"
    p.fill("#content", text)
    p.keyboard.press("Escape")
    p.click("aside [data-act=splitDialogue]")
    p.select_option("#splitCount", "3")
    p.check("#splitFlow")
    p.click("#applySplit")
    assert ev("flowTargets(item()).length===3")
    ev('runAction("copyPage")')
    tool("Caption")
    drag(160, 650, 400, 740)
    p.fill("#content", "NACHTMARKT")
    p.keyboard.press("Escape")
    p.click('#pages [data-act=add]')
    p.click('aside [data-act="layout:1"]')
    ev("movePages(1,0)")
    assert ev("doc.pages.map(p=>p.items.length)") == [4, 3, 0]
    p.click('#undo')
    assert ev("doc.pages.map(p=>p.items.length)") == [3, 4, 0]
    p.click('#redo')
    with p.expect_download() as result:
        ev('runAction("save")')
    path = Path(tmp) / "comic.comic"
    result.value.save_as(path)
    saved = json.loads(path.read_text())
    assert len(saved["images"]) == 1
    old = ev("currentBook.id")
    p.set_input_files("#projectFile", path)
    p.wait_for_function("id=>!projectBusy && currentBook.id!==id", arg=old)
    p.reload()
    p.wait_for_function("ready")
    assert ev("doc.pages.map(p=>p.items.length)") == [4, 3, 0]
    assert ev("flowTargets(pg().items[0]).map(b=>b.text).join(' ')") == text
    assert ev('pg().items[3].text==="NACHTMARKT" && active().ink.length===2')
    ev('runAction("readingPath")')
    assert p.locator('#vector [data-reading-path] circle').count() == 4
    tool("Zeichnen")
    ev("window.savedSurfaces=[...liveSurfaces.values()]")
    assert ev("savedSurfaces.length===2")
    p.click("#export")
    with Image.open(download('[data-act=png]')) as image:
        assert image.size == (2480, 3508)
        assert abs(image.info["dpi"][0]-300)<0.1
        assert image.convert("L").getextrema()[0] < 60
    assert ev('savedSurfaces.every(c=>c.isConnected) && mode==="Zeichnen"')
    p.click("#export")
    psd = PSDImage.open(download('[data-act=psd]'))
    assert psd.size == (2480, 3508)
    assert sum(layer.name.startswith("Sprechblase") for layer in psd) == 3
    assert any("NACHTMARKT" in layer.name for layer in psd)
    p.click("#export")
    p.click('[data-act=print]')
    with fitz.open(download("#pressSave")) as pdf:
        assert len(pdf) == 3
        for page in pdf:
            assert abs(page.trimbox.width*25.4/72-210)<0.01
            assert abs(page.trimbox.height*25.4/72-297)<0.01
    assert not errors, errors
    browser.close()
    print("Three pages, drawings, flow, history, file round-trip, reload, PNG, PSD and A4 PDF passed")
