"""Real style-linked faces in preview, editor, session and portable project."""
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
from pathlib import Path

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1280, 'height': 850}, has_touch=True)
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev=p.evaluate
    def click(action):
        p.locator('[data-act="'+action+'"]:visible').last.click()
    files = [Path("/usr/share/fonts/truetype/liberation/LiberationSans-"+style+".ttf")
             for style in ["BoldItalic","Regular","Italic","Bold"]]
    p.set_input_files("#fontFile", [dict(name=f"random{i}.ttf",mimeType="font/ttf",buffer=f.read_bytes())
                                    for i,f in enumerate(files)])
    p.wait_for_selector(".picked")
    assert ev('fonts.length===7 && fonts[6]==="Liberation Sans"'),ev('fonts')
    assert ev('facesOf(customFonts[0]).map(f=>f.slot).sort()')==[0,1,2,3]
    assert ev('[...document.fonts].filter(f=>f.family==="custom6"&&f.status==="loaded").length')==4
    p.select_option('#previewCut',label='Fett kursiv')
    assert p.locator('.picked span').evaluate('el=>el.style.fontWeight==="700"&&el.style.fontStyle==="italic"')
    assert p.locator('#settings #category').is_visible()
    p.fill('#collection','Wild & zappelig')
    p.keyboard.press('Tab')
    p.select_option('#filter',value='group:Wild & zappelig')
    assert p.locator('.fontRow').count()==1
    p.select_option('[data-feature=salt]','3')
    click('useFont')
    assert ev('item().font===6 && item().bold && item().italic && profile(6).features.salt===3')
    with p.expect_download() as download:
        ev('exportProject()')
    path=Path(tmp)/'fonts.comic'
    download.value.save_as(path)
    p.wait_for_timeout(1200)
    p.reload()
    p.wait_for_selector('[data-act=editText]')
    assert ev('customFonts.length===1 && customFonts[0].extra.length===3')
    p=browser.new_page()
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    p.set_input_files('#projectFile',path)
    p.wait_for_function('pg().items[0].font===6')
    assert p.evaluate('customFonts[0].extra.length===3 && profile(6).collection==="Wild & zappelig"')
    with p.expect_download() as png:
        p.evaluate('exportPNG()')
    assert not png.value.failure()
    assert not errors,errors
    print("Four cuts, collection, session, project and PNG passed")
