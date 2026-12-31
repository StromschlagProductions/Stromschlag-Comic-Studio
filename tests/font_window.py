"""Font workspace geometry, scrolling, sorting, persistence and help navigation."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1360, 'height': 865}, has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    session = p.context.new_cdp_session(p)
    ev = p.evaluate

    def box(selector='dialog'):
        return p.locator(selector).first.bounding_box()

    def drag(selector, dx, dy, touch=False):
        r = box(selector)
        x, y = r['x']+r['width']/2, r['y']+r['height']/2
        if touch:
            for n in range(7):
                session.send('Input.dispatchTouchEvent', {
                    'type': 'touchMove' if n else 'touchStart',
                    'touchPoints': [{'x': x+dx*n/6, 'y': y+dy*n/6}]})
            session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        else:
            p.mouse.move(x, y)
            p.mouse.down()
            p.mouse.move(x+dx, y+dy, steps=6)
            p.mouse.up()

    def contained():
        p.wait_for_function("""() => {
            const r=modal.getBoundingClientRect();
            return r.x>=-1 && r.y>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1
              && modal.scrollWidth===modal.clientWidth && modal.scrollHeight===modal.clientHeight;
        }""")

    p.click('#more [data-act=library]')
    start = box()
    assert abs(start['x']*2+start['width']-1360) < 1 and start['width'] > 1100
    assert box('#settings')['x'] > box('#fontList')['x']+box('#fontList')['width']-1
    drag('#fontResize', -160, -115)
    assert abs(box()['width']-start['width']+160) < 1
    assert abs(box()['height']-start['height']+115) < 1
    drag('.fontTitle', 100, 65, touch=True)
    moved = box()
    assert abs(moved['x']-start['x']-100) < 1 and abs(moved['y']-start['y']-65) < 1
    p.dblclick('.fontTitle')
    assert abs(box()['width']-1360) < 1 and not box('#fontResize')
    p.tap('#fontMax')
    assert box() == moved
    drag('#fontResize', 82, 50, touch=True)
    saved = box()
    assert abs(saved['width']-moved['width']-82) < 1
    p.click('#fontRows')
    assert ev('!$("#fontList").classList.contains("overview")')
    p.keyboard.press('Escape')
    p.reload()
    p.click('#more [data-act=library]')
    assert box() == saved and p.get_by_role('button', name='Liste', exact=True).get_attribute('aria-pressed') == 'true'
    p.click('#fontOverview')
    # A large collection without bundling or downloading commercial font files.
    ev('for(let i=0;i<80;i++)fonts.push("Probe "+i);renderFonts()')
    p.set_viewport_size(dict(width=1920, height=1080))
    p.click('#fontMax')
    contained()
    count = ev("""() => {
      const area=$("#fontList").getBoundingClientRect();
      return [...document.querySelectorAll(".fontRow")].filter(el=>{
        const r=el.getBoundingClientRect();
        return r.top>=area.top && r.bottom<=area.bottom;
      }).length;
    }""")
    assert count >= 50, count
    a, b = box('[data-index="0"] .grip'), box('[data-index="1"] .grip')
    assert b['x'] > a['x']
    drag('[data-index="0"] .grip', b['x']-a['x'], 0)
    assert ev('fontIdsInOrder()[0]===1')
    ev('$("#fontList").scrollTop=320')
    assert ev('$("#settings").scrollTop===0 && $("#fontList").scrollTop>0')
    p.fill('#query','Probe 58')
    p.click('#fontList [data-pick]')
    assert p.inner_text('#profileName') == 'Probe 58'
    p.select_option('#category', label='Titel')
    assert ev('profile(chosen).category===1')
    p.click('#fontMax')
    p.set_viewport_size(dict(width=375,height=700))
    contained()
    p.tap('#fontProfileSwitch')
    assert box('#settings') and not box('#fontList')
    p.tap('#fontProfileSwitch')
    assert box('#fontList') and not box('#settings')
    p.set_viewport_size(dict(width=1360,height=865))
    p.wait_for_selector('#settings #category')
    p.keyboard.press('Escape')
    p.select_option('#scale','140')
    p.click('#more [data-act=library]')
    contained()
    p.click('#fontMax')
    contained()
    assert abs(box()['width']-1360) < 1
    p.click('.fontTitle [data-act=close]')
    p.select_option('#scale','100')
    p.click('#menus details:last-child summary')
    url = 'https://larseickstaedt.de/comic-studio.html'
    p.context.route(url, lambda route: route.fulfill(body='Info'))
    with p.expect_popup() as popup:
        p.click('#menus a.studioWebsite')
    popup.value.wait_for_url(url)
    assert popup.value.evaluate('window.opener === null')
    p.click('nav [data-act="tool:Hilfe"]')
    assert p.locator('dialog .studioWebsite').get_attribute('href') == url
    assert box()['width'] < 500 and not ev('modal.classList.contains("library")')
    assert not errors, errors
    print('Font window, touch, 140% scale, help link and', count, 'visible samples passed')
