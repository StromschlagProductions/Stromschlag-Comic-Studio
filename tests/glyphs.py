"""Per-occurrence variants, saved offsets, spacing, font profiles and exports."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    errors = []

    def device():
        page = browser.new_page(viewport=dict(width=1280, height=890), has_touch=True)
        page.set_default_timeout(15000)
        page.on('pageerror', lambda e: errors.append(e))
        page.goto('http://127.0.0.1:3000')
        page.wait_for_function('ready && fxFonts.size >= 3')
        return page

    p = device()
    ev, key = p.evaluate, p.keyboard.press
    ev('Object.assign(item(),{text:"alla gala",font:2,size:35});ui()')
    key('F2')
    ev("selectCharacters(3,4)")
    p.click('#wordBar [data-act="pickGlyph"]')
    assert p.locator('#glChars [aria-pressed=true]').get_attribute('data-at') == '3'
    variant = p.locator('#glGrid button[title*="a.ss02"]').first
    variant.click()
    glyph = int(variant.get_attribute('data-gid'))
    assert ev('!item().glyphs')
    before = p.locator('#glSample [data-glyph]').get_attribute('d')
    p.focus('#glKern')
    key('ArrowLeft')
    assert before != p.locator('#glSample [data-glyph]').get_attribute('d')
    p.click('#glApply')
    assert ev('item().glyphs[0]') == dict(at=3, char='a', kern=-5, id=glyph, font=2, cut=0)
    assert ev('sheetVector(0).querySelectorAll("[data-glyph]").length===1 && exportPaths(0).content.length>100')
    key('Control+z')
    assert ev('!item().glyphs')
    key('Control+y')
    key('F2')
    assert ev('inline.value===item().text && inline.querySelector(".fixedGlyph").textContent==="a"')
    ev("selectCharacters(0,0)")
    p.keyboard.insert_text('Da ')
    key('Escape')
    assert ev('[item().text,item().glyphs[0].at]') == ['Da alla gala',6]
    assert ev("""()=>{
        const b=structuredClone(item());
        replaceLetterText(b,[[6,7]],"q");
        return !b.glyphs;
    }""")
    assert ev("""()=>{
        const b=structuredClone(item());
        const normal=glyphLine(b,"a",6,()=>50);
        b.glyphs[0].kern=-300;
        return normal.width===glyphLine(b,"a",6,()=>50).width;
    }""")
    key('Shift+l')
    p.focus('#leText')
    ev('$("#leText").setSelectionRange(6,7)')
    p.click('#leGlyphs')
    p.click('#glAuto')
    p.click('#glZero')
    p.click('#glApply')
    assert ev('!pg().items[0].glyphs')
    p.click('#leUndo')
    assert ev('pg().items[0].glyphs[0].at===6')
    key('Escape')
    ev('setObjectSelection([0]);ui()')
    p.click('.mixLaunch')
    p.click('#mxLevel')
    assert int(p.input_value('[data-field=scale]')) != 100
    p.click('#mxClose')
    p.click('#more [data-act=library]')
    ev('choose(1)')
    p.click('#matchHeight')
    assert ev('Math.abs(capHeight(item())-capHeight({font:1}))<2')
    p.click('#libraryGlyphs')
    p.fill('#glFind', 'U+0041')
    assert p.locator('#glGrid button').count()==1
    p.click("#glClose")
    key('Escape')
    directory = Path('/usr/share/fonts/truetype/liberation')
    p.set_input_files('#fontFile',[directory/f'Liberation{name}-Regular.ttf' for name in ['Sans','Serif']])
    p.wait_for_selector('.picked')
    key('Escape')
    p.click('.glyphLaunch')
    p.set_viewport_size(dict(width=390,height=760))
    p.tap('#glChars [data-at="1"]')
    p.select_option('#glFont','7')
    p.tap('#glGrid [data-font-id="7"]')
    p.tap('#glAll')
    p.fill('#glFind','U+0042')
    p.tap('#glGrid [data-gid]')
    p.tap('#glInsert')
    p.tap('#glApply')
    assert ev('item().text.startsWith("DaB ") && item().glyphs[0].font===7 && item().glyphs[2].at===7')
    assert ev('projectData().customFonts.length===1 && projectData().doc.pages[0].items[0].glyphs[0].font===6')
    assert ev("""() => {
        const d=projectData();
        validateProject(d);
        d.doc.pages[0].items[0].glyphs[0].font=88;
        try{validateProject(d);return false}catch{return true}
    }""")
    q=device()
    q.set_input_files('#projectFile',dict(name='test.comic',mimeType='application/json',buffer=ev('JSON.stringify(projectData())').encode()))
    q.wait_for_function('pg().items[0].glyphs?.length===3')
    assert q.evaluate('fonts[6]')==ev('fonts[7]')
    assert q.evaluate('sheetVector(0).querySelectorAll("[data-glyph]").length')==3
    with q.expect_download() as downloaded:
        q.evaluate('exportPNG()')
    assert not downloaded.value.failure()
    assert ev('letteringAdvice({...item(),text:"Viele lange Worte und er"}, {lines:["Viele","lange Worte und","er"],lineWidths:[42,110,15],lh:35,size:35})[0].includes("Schlusszeile")')
    assert not errors,errors
