"""Version labels, release history and help on desktop and narrow screens."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1024,'height':768},has_touch=True)
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    badge=p.locator('header .brand #studioVersion')
    version=badge.inner_text().upper()
    assert badge.inner_text().startswith('v0.') and p.title()=='Stromschlag Comic Studio'
    assert not p.locator('#menubar #studioVersion').count()
    assert badge.bounding_box()['x'] > p.locator('.brand div').bounding_box()['x']
    assert badge.evaluate('el=>parseFloat(getComputedStyle(el).fontSize)<=12')
    original=p.evaluate('JSON.stringify(doc)')
    p.get_by_text('Hilfe',exact=True).filter(visible=True).first.click()
    p.click('#menus [data-act=news]')
    entries=p.locator('#historyList article')
    assert entries.count()>=20
    assert entries.first.locator('span').inner_text()==version
    p.select_option('#historyOrder',index=1)
    assert entries.first.locator('span').inner_text()=='V0.1'
    p.fill('#historySearch','SPRECHBLASE')
    assert entries.count()>=3
    p.fill('#historySearch','V0.2.9')
    assert entries.count()==1
    p.keyboard.press('Escape')
    p.keyboard.press('Escape')
    p.click('nav [data-act="tool:Hilfe"]')
    assert version in p.inner_text('dialog h2')
    p.click('dialog [data-act=news]')
    assert entries.first.locator('span').inner_text()==version
    p.keyboard.press('Escape')
    p.set_viewport_size(dict(width=375,height=740))
    p.tap('#studioVersion')
    assert p.evaluate('$("#historyList").scrollWidth <= $("#historyList").clientWidth')
    assert original==p.evaluate('JSON.stringify(doc)')
    p.keyboard.press('Escape')
    p.evaluate('setScale(140)')
    for width in [320, 768, 1251, 1360]:
        p.set_viewport_size(dict(width=width,height=810))
        assert p.evaluate('document.querySelector("header").scrollWidth <= innerWidth'), width
        assert badge.is_visible()
    assert not errors,errors
    print('Release history, version, help, search, ordering and touch passed')
