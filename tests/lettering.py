"""Check dialogue layout, legacy controls and explicit breaks in Chromium."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page()
    p.set_default_timeout(5000)
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('aside [data-act=editText]')
    ev = p.evaluate
    p.locator("aside summary").first.click()
    toggle = p.locator('[data-key=lettering]')
    assert toggle.is_checked()
    assert ev('boxes[0].lines') == ['Bereit für den', 'Start?']
    ev('''() => {
        Object.assign(item(), {width:380,size:36,text:"Ich hätte nie gedacht, dass wir das noch schaffen!"});
        draw();
    }''')
    lines = ev('boxes[0].lines')
    assert " ".join(lines) == ev('item().text')
    widths = ev('Array.from(document.querySelectorAll("#vector text"),t=>t.getComputedTextLength())')[:len(lines)]
    assert max(widths[1:-1]) > max(widths[0], widths[-1])
    assert ev('measure({...item(),width:120,text:"Stromversorgung"}).lines') == ['Stromversorgung']
    assert ev('measure({...item(),text:"Ja!\\n\\nNein!"}).lines') == ['Ja!', '', 'Nein!']
    assert ev('''() => {
        const height = size => measure({...item(),shape:1,text:"Hi",size,outline:0}).h-size;
        return Math.abs(height(40)-2*height(20))<0.1;
    }''')
    ev('item().text="Hallo"; draw()')
    old = ev('boxes[0].w')
    p.locator('#marginPct').press('End')
    assert ev('item().marginPct===200 && boxes[0].w>0')
    toggle.uncheck()
    assert p.locator('#padding').is_visible()
    ev('delete item().lettering; delete item().marginPct; panelUI()')
    p.locator("aside summary").first.click()
    toggle.check()
    p.locator('#marginPct').press('Home')
    assert ev('item().marginPct===30')
    assert ev('boxes[0].w') < old
    for shape in range(4):
        for auto in (False,True):
            results=ev("""([shape,lettering]) => [60,130,200,300,550].map(minW=>{
              const text="Eins zwei drei vier fünf sechs sieben acht";
              const r=measure({...base,shape,lettering,text,fixedFrame:1,minW,minH:100,width:minW});
              return r.lines.join(" ");
            })""",[shape,auto])
            assert results[0]!=results[-1] and results[-1]=="Eins zwei drei vier fünf sechs sieben acht",results
            assert all((b+" ").startswith(a+" ") or not a for a,b in zip(results,results[1:])),results
    print('Dialogue stacking, margins, manual breaks and legacy controls passed')
