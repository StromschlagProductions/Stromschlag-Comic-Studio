"""Measure PDF page boxes, real raster resolution and mirrored offsets with PyMuPDF."""
from pathlib import Path
from tempfile import TemporaryDirectory
import fitz
from playwright.sync_api import sync_playwright

def check_box(box,w,h):
    assert abs(box.width*25.4/72-w)<0.01 and abs(box.height*25.4/72-h)<0.01,box

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1024,'height':768})
    errors=[]
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev=p.evaluate
    ev("""doc.pages.push({...blank(),paperColor:'#ef0022',items:[caption(200,300,'Auf zum Mars!')]})""")
    assert ev('pressCheck(pressOptions(),[0]).min')==124
    assert ev('''()=>{const p=pg().panels[0];p.scale=200;const m=pressCheck(pressOptions(),[0]).min;p.scale=100;return m}''')==62
    def settings():
        p.click('#export')
        p.click('[data-act=print]')
    def pdf():
        with p.expect_download(timeout=120000) as download:
            p.click('#pressSave')
        path=Path(tmp)/download.value.suggested_filename
        download.value.save_as(path)
        return fitz.open(path)
    settings()
    p.fill('#press-bleed','3')
    p.fill('#press-binding','3')
    p.check('#press-marks')
    p.check('#press-guides')
    assert ev('!!document.querySelector("[data-print-guide]")')
    assert ev('!sheetVector(0).querySelector("[data-print-guide]")')
    p.click('#pressPreview')
    assert p.locator('#spreadArt canvas').count()==1
    p.click('#spreadNext')
    assert 'S. 2 links' in p.inner_text('#spreadLabel') and ev("page===0")
    p.click('#spreadBack')
    with pdf() as f:
        assert len(f)==2
        for i,s in enumerate(f):
            check_box(s.rect,228,315)
            check_box(s.trimbox,210,297)
            check_box(s.bleedbox,216,303)
            assert s.get_images()[0][2:4]==(2480,3508)
            assert len(s.get_drawings())>=9
            assert abs(s.get_image_info()[0]["bbox"][0]*25.4/72-(6 if i else 12))<0.01
    assert ev('page===0 && canvas.width===1600 && doc.press.bleed===3')
    ev("switchPage(1);ui()")
    settings()
    p.select_option('#pressDpi',label='600 ppi')
    p.select_option('#pressRange',index=1)
    p.uncheck('#press-marks')
    p.fill('#press-bleed','0')
    with pdf() as f:
        assert len(f)==1
        check_box(f[0].rect,210,297)
        assert f[0].get_images()[0][2:4]==(4961,7016)
    assert not errors,errors
    print('Print checks, A4, bleed, crop marks, mirrored offsets and 300/600 ppi passed')
