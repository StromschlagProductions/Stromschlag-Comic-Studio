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
    p.click('#pages [data-act=pageOptions]')
    initial=box('[data-thumb]')['width']
    drag('#stripGrip',0,70)
    assert box('#pageStrip')['height']==210 and box('[data-thumb]')['width']>initial
    drag('#sideGrip',-65,0,True)
    assert box('#properties')['width']==345
    p.click('#sideToggle')
    assert not box('#properties') and box('#stripGrip')
    p.click('#hideStrip')
    assert not box('#pageStrip')
    p.click('#sideToggle')
    assert box('#properties')['width']==345
    p.click('#pages [data-act=pageOptions]')
    p.reload()
    p.wait_for_selector('#stripGrip')
    assert box('#properties')['width']==345 and box('#pageStrip')['height']==210
    drag('#stripGrip',0,-55,True)
    assert box('#pageStrip')['height']==155
    p.dblclick('#sideGrip')
    assert box('#properties')['width']==280
    p.press('#stripGrip','ArrowUp')
    assert box('#pageStrip')['height']==147
    p.set_viewport_size(dict(width=420,height=900))
    p.wait_for_function('sideGrip.getAttribute("aria-orientation")==="horizontal"')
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
    assert not errors,errors
    print('Resize with mouse, touch and keyboard, toggle, reload, reset and stacked layout passed')
