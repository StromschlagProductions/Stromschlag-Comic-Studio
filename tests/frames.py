"""Fixed cuts, frame styles and non-destructive project roundtrip."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as folder:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':1024, 'height':768}, has_touch=True)
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('aside [data-act=editText]')
    ev=p.evaluate
    def click(action):
        p.locator('[data-act="'+action+'"]:visible').last.click()
    click('tool:Panels')
    click('cutPanel')
    axis=p.locator('[data-key=cutDirection]')
    assert axis.input_value()=='0'
    axis.select_option('1')
    r=p.locator('#paper').bounding_box()
    x,y=r['x']+r['width']*.45,r['y']+r['height']*.25
    p.mouse.move(x,y)
    assert ev('$(".cutPreview").getBBox().width>900')
    p.mouse.click(x,y)
    assert ev('rects().length===4 && rects()[0][2]===rects()[1][2]')
    axis.select_option('2')
    p.touchscreen.tap(x,y-45)
    assert ev('rects().length===5 && rects()[0][3]===rects()[1][3]')
    click('cutPanel')
    frames=ev('rects()')
    p.locator('#frameWidth').press('Home')
    assert ev('pg().frameWidth===0 && panelFrames(true)===""')
    for _ in range(3):
        p.locator('#frameWidth').press('ArrowRight')
    assert ev('pg().frameWidth===3 && pg().gap===16')
    for style in range(4):
        click('frameStyle:'+str(style))
        assert ev('pg().frameStyle')==style
        markup=ev('panelFrames(true)')
        assert markup==ev('panelFrames(false)')
        assert markup.count('<rect')==[5,10,60,0][style]
        assert ev('rects()')==frames
    assert markup.count('<path')==5
    p.click('#undo')
    assert ev('pg().frameStyle===2')
    p.click('#redo')
    assert ev('panelFrames(true)')==markup
    with p.expect_download() as download:
        ev('exportProject()')
    path=Path(folder)/'framed.comic'
    download.value.save_as(path)
    click('add')
    assert ev('pg().frameWidth===6 && pg().frameStyle===0')
    p.set_input_files('#projectFile',path)
    p.wait_for_function('pg().frameStyle===3')
    assert ev('panelFrames(true)')==markup
    with p.expect_download() as png:
        ev('exportPNG()')
    assert png.value.suggested_filename.endswith('.png')
    ev('''async () => {
        window.print=()=>window.printedFrames=document.querySelectorAll('#print svg path[fill-rule="evenodd"]').length;
        await printPages();
    }''')
    assert ev('printedFrames')==5
    assert not errors,errors
    print('Fixed cut preview, click, touch, styles, width, undo, project and PNG passed')
