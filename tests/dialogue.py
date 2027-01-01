"""Linked text flow, reading route and reversible lettering previews."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport=dict(width=1180, height=820), has_touch=True, is_mobile=True)
    p.set_default_timeout(6500)
    errors = []
    p.on("pageerror", lambda e: (errors.append(e), print(e)))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_function("ready")
    ev = p.evaluate
    p.select_option("#scale", "75")
    p.tap('nav [data-act="tool:Auswahl"]')

    def at(x, y):
        r = p.locator("#paper").bounding_box()
        return r["x"] + r["width"]*x/1000, r["y"] + r["width"]*y/1000

    def resize(dx, dy):
        x, y = ev('[boxes[0].x+boxes[0].w/2, boxes[0].y+boxes[0].h/2]')
        p.mouse.move(*at(x, y))
        p.mouse.down()
        p.mouse.move(*at(x+dx, y+dy), steps=7)
        p.mouse.up()

    def menu(action):
        command = p.locator('#menus [data-act="'+action+'"]')
        command.locator('xpath=ancestor::details').locator('summary').click()
        command.click()

    ev("""() => {
      const text='Dr. Müller hat es gesehen! Siehst du den hellen Stern dort oben? Wir müssen sofort nach Hause.';
      pg().items=[balloon(460,360,text,{width:300,tx:760,ty:580,
        marks:[{start:0,end:10,keep:true},{start:12,end:60,bold:true}],
        glyphs:[{at:text.indexOf("Stern"),char:"S",kern:20}]})];
      selected=0;ui();
    }""")
    original = ev("JSON.stringify(doc)")
    text = ev("item().text")

    def check_text():
        assert ev('pg().items.map(b=>b.text).join(" ")') == text
        assert ev('pg().items[0].text.startsWith("Dr. Müller")')
        assert ev('pg().items.every(b=>b.size===9/pt && b.text.length)')
        assert ev('dialogueStream(pg().items).glyphs.map(g=>g.at)') == [text.index("Stern")]
        assert ev('dialogueStream(pg().items).marks.filter(m=>m.bold).flatMap(m=>Array.from({length:m.end-m.start},(_,i)=>i+m.start)).filter(i=>dialogueStream(pg().items).text[i]!==" ")') == [i for i in range(12,60) if text[i]!=' ']
        ev("validateProject(JSON.parse(JSON.stringify(projectData())))")

    p.click("aside [data-act=splitDialogue]")
    p.select_option('#splitCount','3')
    p.select_option('#splitAxis','0')
    assert p.locator('#splitWords li').count() == 3
    assert ev("JSON.stringify(doc)") == original
    p.keyboard.press("Escape")
    assert ev("JSON.stringify(doc)") == original
    p.click("aside [data-act=splitDialogue]")
    p.select_option('#splitCount','3')
    p.select_option('#splitAxis','1')
    assert not p.is_checked('#splitFlow')
    p.check('#splitFlow')
    p.click('#applySplit')
    assert ev('flowTargets(item()).length===3 && pg().items[2].tx===760')
    check_text()
    assert ev("""() => {
      const [a,b,c]=copyForPaste({items:pg().items},20,20);
      return a.link===b.id && b.link===c.id && a.link!==item().link &&
        flowEnabled(a) && flowEnabled(b) && !flowEnabled(c);
    }""")
    before = ev('item().text.length')
    resize(-140,-45)
    assert ev('item().text.length') < before
    check_text()
    resize(235,90)
    assert ev('item().text.length') > before
    check_text()
    p.click('aside [data-act=toggleFlow]')
    fixed = ev('item().text')
    resize(-110,-30)
    assert ev('item().text') == fixed
    p.click('aside [data-act=toggleFlow]')
    assert ev('flowTargets(item()).length===3')
    ev('pg().items[1].locked=true; ui()')
    assert ev('flowTargets(item()).length===1')
    menu('readingPath')
    assert p.locator('#vector [data-reading-path] circle').count() == 3
    assert ev('!sheetVector(0).querySelector("[data-reading-path]")')
    menu('readingPath')
    assert not p.locator('#vector [data-reading-path]').count()
    old = ev("JSON.stringify(doc)")
    menu('compareLettering')
    p.select_option('#compareFont','1')
    p.select_option('#compareStyle','1')
    p.select_option('#compareZoom','3')
    assert p.locator('.compareSheet svg').count() == 2
    ev('document.querySelector(".comparePort").scrollTop=150')
    p.wait_for_function('document.querySelectorAll(".comparePort")[1].scrollTop>140')
    assert ev('JSON.stringify(doc)') == old
    p.select_option('#compareScope','selection')
    p.click('#compareApply')
    assert ev('item().font===1 && item().shape===2 && item().size!==9/pt')
    assert ev('pg().items.slice(1).every(b=>b.font===0 && b.shape===0)')
    assert ev('Math.abs(item().size*capHeight(item())-base.size*capHeight(base))<2')
    p.click('#undo')
    assert ev("JSON.stringify(doc)") == old
    ev('runAction("letterDesk")')
    p.click('[data-mode=font]')
    p.check('#leHeight')
    p.select_option('#leTo','1')
    p.click('#leApply')
    assert ev('pg().items.every(b=>b.locked?b.font===0:b.font===1 && b.size!==9/pt)')
    assert not errors, errors
    browser.close()
    print("Dialogues, reading order, comparison, optical sizing and undo OK")
