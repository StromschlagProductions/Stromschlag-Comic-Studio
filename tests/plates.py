"""Check actual PDF plate samples, bleed, folios and printer marks."""
from pathlib import Path
from tempfile import TemporaryDirectory
import fitz
from playwright.sync_api import sync_playwright

icc = Path('/usr/share/color/icc/ghostscript/default_cmyk.icc')
with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=1024, height=768), has_touch=True)
    p.set_default_timeout(12000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_function('ready')
    ev = p.evaluate
    ev("""async () => {
        const c = document.createElement('canvas');
        c.width = c.height = 100;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#000000';
        ctx.fillRect(0,0,100,100);
        const im = await loadImage(c.toDataURL());
        const a = blank();
        a.items = [
          balloon(500,220,"HALLO!",{outline:0,size:38,tailMode:2}),
          balloon(500,460,"BUNT!",{outline:0,color:'#ff0000',size:38,tailMode:2}),
        ];
        a.panels.slice(0,3).forEach(q => setPanelImage(q,im));
        doc.pages = [a,blank()];
        switchPage(0);
        ui();
    }""")
    original = ev("JSON.stringify([rects(),pg().items,pg().panels])")

    def settings():
        p.click('#export')
        p.click('[data-act=print]')
        p.select_option('#pressRange',index=1)

    def export(selector):
        with p.expect_download(timeout=40000) as dl:
            p.click('#'+selector)
        path = Path(tmp)/dl.value.suggested_filename
        dl.value.save_as(path)
        doc = fitz.open(path)
        assert not doc.is_repaired
        return doc

    settings()
    p.fill('#press-bleed','3')
    p.fill('#press-binding','2')
    p.check('#edgeBleed')
    p.click('#production summary')
    p.select_option('#folio','outside')
    p.select_option('#folioFont','0')
    p.select_option('#folioInk','auto')
    p.fill('#folioGap','11')
    p.fill('#folioSize','13')
    p.check('#folioTop')
    p.check('#hideFolio')
    assert ev('!folio(doc.press,0) && folio(doc.press,1).text==="2"')
    p.uncheck('#hideFolio')
    assert ev('folio(doc.press,0).white && folio(doc.press,0).y===11')
    assert ev('!printToEdge(doc.pages[1],doc.press)')
    p.locator('details:has(#controlStrip) summary').click()
    p.check('#controlStrip')
    p.click('#pressPreview')
    assert ev('document.querySelector("#spreadArt svg").lastElementChild.querySelector("path").getAttribute("fill")==="#ffffff"')
    p.click('#spreadBack')
    if icc.exists():
        p.click('#pressColor summary')
        p.set_input_files('#iccInput',icc)
        p.wait_for_function('$("#useICC").checked')
        assert p.is_checked('#pureK')
        p.click('#softProof')
        p.locator('#proofView .plates button').first.tap()
        assert p.is_visible('#proofView .plateView [aria-label="Cyan"]')
        assert 'CMYK' in p.inner_text('#pressVector')
    with export('pressSave') as pdf:
        page = pdf[0]
        for box,expected in [(page.rect,236),(page.bleedbox,216),(page.trimbox,210)]:
            assert abs(box.width*25.4/72-expected)<.01
        # The entire bleed, including the side opposite the binding shift, is inked.
        pix = page.get_pixmap()
        for x,y in [(11,11),(225,11),(11,312),(225,312)]:
            assert max(pix.pixel(round(x*72/25.4),round(y*72/25.4)))<80,(x,y)
        if icc.exists():
            stream = page.read_contents()
            assert b'1 1 1 1 K' in stream and b'0 1 0 0 k' in stream
            ref,_,width,height = page.get_images()[0][:4]
            data = pdf.xref_stream(ref)
            assert len(data)==width*height*4
            photo = 4*(height//9*width + width//6)
            assert min(data[photo:photo+4])>50, data[photo:photo+4]  # black photograph is still four-color
            def word(y):
                center = round(height/2 + (y-1000*297/420)*2480/1000)
                return {data[j:j+4] for r in range(center-32,center+32)
                        for x in range(width//2-125,width//2+125)
                        for j in [4*(r*width+x)]}
            ink = word(220)
            assert bytes([0,0,0,255]) in ink
            assert max(max(d[:3]) for d in ink)<=2
            assert any(d[1]>150 and d[2]>150 for d in word(460))
    settings()
    assert p.is_checked('#edgeBleed') and p.is_checked('#folioTop')
    assert p.input_value('#folioFont')=='0' and p.input_value('#folioSize')=='13'
    with export('pressVector') as pdf:
        page = pdf[0]
        if icc.exists():
            assert page.get_images()[0][5]=='DeviceCMYK'
            stream = page.read_contents()
            artwork = stream.split(b'1 1 1 1 K')[0]
            assert b'0 0 0 1 k' in artwork and b' rg' not in stream
            assert b'1 1 1 1 K' in stream
            assert pdf.xref_stream(4)==icc.read_bytes()
            assert any(d['type']=='f' and 100<d['rect'].y0<220 and 180<d['rect'].x0<410
                       for d in page.get_drawings())
        assert len(page.get_drawings())>18
    assert ev("JSON.stringify([rects(),pg().items,pg().panels])")==original
    assert not errors,errors
    print("Page bleed, custom folios, plates, registration and vector export passed. ICC:",icc.exists())
