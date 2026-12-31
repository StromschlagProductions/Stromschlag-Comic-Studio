"""Ctrl+wheel zoom inside the workspace. Run against the local studio server."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1280, 'height': 850})
    p.set_default_timeout(5000)
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('aside [data-act=editText]')
    session = p.context.new_cdp_session(p)
    ev = p.evaluate
    box = p.locator('#view').bounding_box()
    x = int(box['x'] + box['width']*.59)
    y = int(box['y'] + box['height']*.36)

    def wheel(delta, ctrl=True):
        session.send('Input.dispatchMouseEvent', dict(type='mouseWheel', x=x, y=y,
                     deltaX=0, deltaY=delta, modifiers=2 if ctrl else 0))
        p.wait_for_timeout(210)

    def point():
        return ev(f'point({{clientX:{x},clientY:{y}}})')[:2]

    initial = ev('JSON.stringify([doc,past.length])')
    ev('window.samples=[]; const originalZoom=zoomAt; zoomAt=(...args)=>{originalZoom(...args); samples.push(zoom)}; void 0')
    wheel(-120)
    assert ev('samples.some(z=>z>100 && z<125)'),ev('samples')
    assert ev('zoom===125'),ev('zoom')
    wheel(120)
    assert ev('zoom===100')
    target = point()
    for _ in range(2):
        wheel(-480)
    before = point()
    assert max(abs(a-b) for a,b in zip(target,before))<.5,(target,before)
    wheel(-120)
    after = point()
    assert max(abs(a-b) for a,b in zip(before,after))<.5,(before,after)
    top = ev('$("#view").scrollTop')
    current = ev('zoom')
    wheel(100,False)
    p.wait_for_function(f'$("#view").scrollTop>{top}')
    assert ev('zoom')==current
    for _ in range(4):
        wheel(-480)
    assert ev('zoom===6400')
    for _ in range(7):
        wheel(480)
    assert ev('zoom===50')
    assert ev('JSON.stringify([doc,past.length])')==initial
    assert ev('document.querySelector("aside").dispatchEvent(new WheelEvent("wheel",{ctrlKey:true,deltaY:-120,bubbles:true,cancelable:true}))')
    print('Wheel zoom, cursor position, normal scroll, limits and document passed')
