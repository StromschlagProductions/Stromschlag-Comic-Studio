"""Artwork-only, permanent visibility, locks, cross-device archive and preflight."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    errors=[]
    def device(width):
        p=browser.new_page(viewport=dict(width=width,height=864),has_touch=True)
        p.on('pageerror',lambda e: errors.append(e))
        p.set_default_timeout(18000)
        p.goto("http://127.0.0.1:3000")
        p.wait_for_selector('aside [data-act="editText"]')
        return p
    p=device(1360)
    ev=p.evaluate
    key=p.keyboard.press
    def menu(title,action):
        p.get_by_text(title,exact=True).filter(visible=True).first.click()
        p.click('#menus [data-act="'+action+'"]')
    def at(x,y):
        r=p.locator('#paper').bounding_box()
        return r['x']+x*r['width']/1000,r['y']+y*r['width']/1000
    p.wait_for_function('fxFonts.size >= 3')
    # Comic Neue, like Permanent Marker, maps the heart to .notdef (glyph 0).
    assert ev('''() => {
        const b=balloon(300,300,"A ♥♥",{font:0});
        const expected="Comic Neue · möglicherweise fehlende Zeichen ♥";
        const pin={at:2,char:"♥",font:2,cut:0,kern:0,id:fxFonts.get(2).charToGlyphIndex("A")};
        return fontFindings(b).join()===expected &&
            fontFindings({...b,glyphs:[pin]}).join()===expected &&
            !fontFindings({...b,text:"A ♥",glyphs:[pin]}).length &&
            !fontFindings({...b,text:"A \\nB\\u200d\\ufe0f"}).length;
    }''')
    key('F1')
    p.fill('#bookHelp input','CMYK')
    assert p.locator('#bookHelp article').inner_text().find('CMYK')>=0
    p.click('dialog [data-act="close"]')
    p.tap('aside [data-act=objectLock]')
    assert ev('pg().items[0].locked && selected===-1')
    x=ev('pg().items[0].x')
    p.mouse.move(*at(x,175));p.mouse.down();p.mouse.move(*at(x+100,200));p.mouse.up()
    assert ev('pg().items[0].x')==x
    key('Control+a')
    assert ev('selectionIndices()')==[1,2]
    p.click('aside [data-act=objectManager]')
    p.tap('[data-id="0"][data-flag="hidden"]')
    key('Escape')
    assert ev('pg().items[0].hidden && !sheetVector(0).querySelector("[data-letter]").childElementCount')
    key('a')
    assert ev('artworkOnly && !$("#vector text") && !!sheetVector(0).querySelector("text")')
    key('a')
    assert ev('!artworkOnly && !!$("#vector text")')
    ev('''() => {
        profile(0).scale=113;
        doc.press={spine:8,numbers:"outside",dpi:600};
        doc.pages.push({...blank(),items:[
            balloon(200,350,"Test",{tx:600,ty:650}),
            balloon(500,350,"Test",{tx:160,ty:650}),
            balloon(200,360,"Test"),balloon(10,30,"Test ♥",{font:0})
        ]});
        draw();
    }''')
    menu('Datei','review')
    p.wait_for_selector('#reviewList button')
    review=p.inner_text('#reviewList')
    for word in ('kreuzen','Überlappung','leer','Textbeschnitt'):
        assert word in review,review
    assert 'Comic Neue · möglicherweise fehlende Zeichen ♥' in review,review
    p.locator('#reviewList button').filter(has_text='kreuzen').first.click()
    assert ev('page===1 && selected===1')
    assert ev("""() => {
        function rejected(fn, message) {
            try { fn(); } catch (e) { return e.message.includes(message); }
            return false;
        }
        return rejected(()=>exportPaths(1),"Zeichen benötigt Browserdruck") &&
            rejected(()=>typePath("A ♥",12),"Rückentitel") &&
            typePath("ABC",12).length > 0;
    }""")
    key('Control+Shift+s')
    with p.expect_download() as save:p.click('[data-act=archiveDownload]')
    file=Path(tmp)/'archive.comic'
    save.value.save_as(file)
    data=json.loads(file.read_text())
    assert len(data['images'])==3 and data['profiles']['0']['scale']==113
    other=device(1024)
    other.evaluate('profile(0).scale=85')
    other.set_input_files('#projectFile',file)
    other.wait_for_function('doc.pages.length===2 && !projectBusy && !modal.open')
    assert other.evaluate('profile(0).scale===113 && profiles[0].scale===85')
    assert other.evaluate('pg().items[0].locked && pg().items[0].hidden && doc.press.spine===8 && !!assets[active().img]')
    other.keyboard.press('F1')
    assert other.locator('#bookHelp article svg').count()
    other.set_viewport_size(dict(width=375,height=700))
    assert other.evaluate('$("#bookHelp").scrollWidth <= $("#bookHelp").clientWidth+1')
    assert not errors,errors
    print("Handbook, locks, visibility, review and portable archive in a clean browser passed")
