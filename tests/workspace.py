"""Resizable page and property docks in desktop and stacked layouts."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width':1024, 'height':768}, has_touch=True)
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    session = p.context.new_cdp_session(p)
    def box(selector):
        return p.locator(selector).first.bounding_box()
    def drag(selector,dx,dy,touch=False):
        r=box(selector)
        x,y=r['x']+r['width']/2,r['y']+r['height']/2
        if touch:
            for n in range(7):
                session.send('Input.dispatchTouchEvent',{'type':'touchStart' if not n else 'touchMove',
                     'touchPoints':[{'x':x+dx*n/6,'y':y+dy*n/6}]})
            session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:
            p.mouse.move(x,y)
            p.mouse.down()
            p.mouse.move(x+dx,y+dy,steps=6)
            p.mouse.up()
    def check_strip(opened):
        toggle=p.locator('#stripToggle')
        assert toggle.is_visible() and toggle.get_attribute('aria-controls')=='pageStrip'
        assert toggle.get_attribute('aria-expanded')==str(opened).lower()
        assert toggle.get_attribute('aria-label')=='Seitenleiste '+('ausblenden' if opened else 'einblenden')
        assert bool(box('#pageStrip'))==opened
        assert toggle.locator('svg:last-child').evaluate('(el)=>getComputedStyle(el).transform!=="none"')==opened
    check_strip(False)
    p.wait_for_function('ready')
    initial_doc = p.evaluate('JSON.stringify(doc)')
    p.evaluate('zoomView("in")')
    assert p.input_value('#scale') == '100'
    normal_width = box('#properties')['width']
    for scale in [80, 75, 70, 60, 50]:
        p.select_option('#scale',str(scale))
        assert p.evaluate('uiScale') == scale and p.evaluate('zoom') == 125
        assert box('#properties')['width'] == round(normal_width * scale / 100)
        assert box('#properties .head [data-act=delete]')['width'] >= 24
        assert box('#scale')['height'] >= 24 and box('#export')['height'] >= 24
    p.wait_for_function('savedCount===changeCount')
    p.reload()
    p.wait_for_function('ready')
    assert p.input_value('#scale') == '50' and box('#properties')['width'] == normal_width / 2
    assert p.evaluate('JSON.stringify(doc)') == initial_doc
    p.tap('#menus summary:first-of-type')
    assert p.is_visible('#menus [data-act=new]')
    p.tap('#menus summary:first-of-type')
    p.select_option('#scale','100')
    assert box('#properties')['width'] == normal_width
    p.tap('#stripToggle')
    check_strip(True)
    p.press('#stripToggle','Enter')
    check_strip(False)
    p.click('#pages [data-act=pageOptions]')
    check_strip(True)
    initial=box('[data-thumb]')['width']
    drag('#stripGrip',0,70)
    assert box('#pageStrip')['height']==210 and box('[data-thumb]')['width']>initial
    drag('#sideGrip',-65,0,True)
    assert box('#properties')['width']==345
    p.click('#sideToggle')
    assert not box('#properties') and box('#stripGrip')
    p.click('#hideStrip')
    check_strip(False)
    p.get_by_text('Ansicht',exact=True).click()
    p.get_by_text('Seitenleiste ein-/ausblenden',exact=True).click()
    check_strip(True)
    assert box('#pageStrip')['height']==210
    p.click('#stripToggle')
    check_strip(False)
    assert not box('#properties')
    p.click('#sideToggle')
    assert box('#properties')['width']==345
    p.click('#pages [data-act=pageOptions]')
    p.reload()
    p.wait_for_selector('#stripGrip')
    check_strip(True)
    assert box('#properties')['width']==345 and box('#pageStrip')['height']==210
    drag('#stripGrip',0,-55,True)
    assert box('#pageStrip')['height']==155
    p.dblclick('#sideGrip')
    assert box('#properties')['width']==280
    p.press('#stripGrip','ArrowUp')
    assert box('#pageStrip')['height']==147
    p.set_viewport_size(dict(width=420,height=900))
    p.wait_for_function('sideGrip.getAttribute("aria-orientation")==="horizontal"')
    p.tap('#stripToggle')
    check_strip(False)
    p.tap('#stripToggle')
    check_strip(True)
    height=box('#properties')['height']
    drag('#sideGrip',0,40,True)
    assert box('#properties')['height']==height-40
    p.click('#sideToggle')
    assert not box('#properties')
    p.click('#sideToggle')
    assert box('#properties')['height']==height-40
    p.set_viewport_size(dict(width=1024,height=768))
    p.wait_for_function('sideGrip.getAttribute("aria-orientation")==="vertical"')
    assert box('#properties')['width']==280
    p.select_option('#scale','140')
    for width in [1440,1024,981,768,375,320]:
        p.set_viewport_size(dict(width=width,height=820))
        check_strip(True)
        assert box('#export')['x']+box('#export')['width']<=width+1
        assert box('#title')['x']+box('#title')['width']<=box('.actions')['x']+1
    # On a narrow tablet with a large UI, every control must fit the inspector.
    p.set_viewport_size(dict(width=768,height=1024))
    p.wait_for_function('sideGrip.getAttribute("aria-orientation")==="vertical"')
    for tool in ["Sprechblase", "Zeichnen", "Effekte"]:
        p.evaluate("""tool=>{
            selectTool(tool);
            if(tool==="Sprechblase") selected=0;
            if(tool==="Effekte") selected=2;
            ui();
            for(const details of document.querySelectorAll("aside details")) details.open=true;
        }""", tool)
        assert p.evaluate('$("#properties").scrollWidth <= $("#properties").clientWidth+1'), tool
    assert not errors,errors
    print('Resize with mouse, touch and keyboard, toggle, reload, reset and stacked layout passed')
