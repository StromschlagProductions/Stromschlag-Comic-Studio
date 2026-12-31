"""Verify actual Photoshop layer records and PDF content with independent readers."""
import fitz
from tempfile import TemporaryDirectory
from pathlib import Path
from playwright.sync_api import sync_playwright
from psd_tools import PSDImage

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1280, 'height': 850})
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    p.evaluate('item().opacity=64; item().dash=1; draw()')
    p.click('nav [data-act="tool:Effekte"]')
    p.locator('#paper').click()
    p.fill('#content', 'KRACH!')
    p.keyboard.press('Escape')
    # Keep one screen and one action effect independently editable in Photoshop.
    p.evaluate('active().tone=newArt("tone",0);active().lines=newArt("lines",1);active().lines.hidden=true;draw()')
    p.click('#export')
    with p.expect_download(timeout=90000) as dl:
        p.click('[data-act=psd]')
    path = Path(tmp)/'orion.psd'
    dl.value.save_as(path)
    psd = PSDImage.open(path)
    assert psd.size == (2480,3508)
    dots = next(layer for layer in psd if layer.name.endswith(' · Punkte'))
    focus = next(layer for layer in psd if layer.name.endswith(' · Fokus'))
    assert dots.visible and 164 <= dots.opacity <= 167 and not focus.visible
    assert dots.topil().getbbox() and focus.topil().getbbox()
    assert any(layer.name=='Effekt · KRACH!' for layer in psd)
    assert sum(layer.name.endswith(' · Bild') for layer in psd)==3
    assert sum(layer.name.startswith('Sprechblase') for layer in psd)==2
    p.click('nav [data-act="tool:Panels"]')
    p.click('[data-act=cover]')
    p.evaluate('pg().panels[0].img="sample0";draw()')
    p.click('[data-act=coverTitle]')
    p.fill('#content','ORION')
    p.keyboard.press('Escape')
    p.click('#export')
    p.click('[data-act=print]')
    p.fill('#press-bleed','3')
    p.fill('#press-binding','4')
    with p.expect_download(timeout=90000) as dl:
        p.click('#pressVector')
    path = Path(tmp)/'book.pdf'
    dl.value.save_as(path)
    with fitz.open(path) as book:
        assert len(book)==2 and not book.is_repaired
        cover=book[0]
        assert abs(cover.trimbox.width*25.4/72-210)<0.02
        assert abs(cover.bleedbox.width*25.4/72-216)<0.02
        pix=cover.get_pixmap()
        for x in [2,pix.width-3]:
            for y in [2,pix.height-3]:
                assert min(pix.pixel(x,y))<245
        assert len(cover.get_drawings())>6
        inside=book[1]
        assert len(inside.get_drawings())>40
        assert any(obj[1]=='Bubble0' for obj in inside.get_xobjects())
        assert not errors,errors
    print('Independent PSD read, vector lettering, transparency and cover bleed passed')
