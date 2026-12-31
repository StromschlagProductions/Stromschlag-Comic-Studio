"""Inspect output plates, booklet order, wrap trim, folios and ICC bytes."""
from pathlib import Path
from tempfile import TemporaryDirectory
import fitz
from playwright.sync_api import sync_playwright

icc=Path('/usr/share/color/icc/ghostscript/default_cmyk.icc')
with sync_playwright() as pw, TemporaryDirectory() as tmp:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1024,'height':768},has_touch=True)
    p.set_default_timeout(20000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('aside [data-act=editText]')
    ev=p.evaluate
    ev('''() => {
        doc.pages=["#ff0000","#00ff00","#0000ff","#ffff00"].map(paperColor=>({...blank(),paperColor,frameWidth:0}));
        switchPage(0);ui();
    }''')
    assert ev('printSheets({format:"booklet"},[0,1,2,3,4]).map(s=>s.slots.map(t=>t.i))')==[[None,0],[1,None],[None,2],[3,4]]
    def settings():
        p.click('#export')
        p.click('[data-act=print]')
        p.click('#production summary')
    def export(selector):
        with p.expect_download(timeout=120000) as dl:p.click('#'+selector)
        path=Path(tmp)/dl.value.suggested_filename
        dl.value.save_as(path)
        doc=fitz.open(path)
        assert not doc.is_repaired
        return doc
    settings()
    p.select_option('#folio','outside')
    p.fill('#folioFrom','2')
    p.fill('#spineText','MISSION ORION')
    p.fill('#spine','7.5')
    p.fill('#press-bleed','3')
    assert ev('folio(doc.press,0)===null && folio(doc.press,1).text==="1" && folio(doc.press,1).x===15')
    with export('booklet') as doc:
        assert len(doc)==2
        pix=doc[0].get_pixmap()
        assert pix.pixel(120,250)==(255,255,0) and pix.pixel(640,250)==(255,0,0)
        assert doc[0].get_drawings()
    settings()
    p.click('#pressColor summary')
    p.set_input_files('#iccInput','assets/orion.png')
    p.wait_for_function('!$("#iccInput").disabled')
    assert p.is_disabled('#useICC')
    if icc.exists():
        p.set_input_files('#iccInput',icc)
        p.wait_for_function('$("#useICC").checked')
        p.click('#softProof')
        p.wait_for_selector('#proofView canvas')
        assert ev('$("#proofView canvas").toDataURL()!==$("#proofView canvas:last-of-type").toDataURL()')
    with export('jacket') as book:
        assert len(book)==1
        assert abs(book[0].trimbox.width*25.4/72-427.5)<.02
        assert len(book[0].get_images())==2
        assert book[0].get_drawings()
        if icc.exists():
            assert book[0].get_images()[0][5]=='DeviceCMYK'
            assert book.xref_stream(4)==icc.read_bytes()
            assert 'PDF/X-4' in book.get_xml_metadata()
            assert 'OutputIntents' in book.xref_object(book.pdf_catalog())
    settings()
    p.select_option('#pressRange',index=2)
    with export('pressSave') as book:
        assert len(book)==2
        if icc.exists():assert book[0].get_images()[0][5]=='DeviceCMYK'
    assert not errors,errors
    print('Booklet, spine, folios, inside range and CMYK profile tests passed',icc.exists())
