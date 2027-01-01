"""Cross-page lettering, protected objects, proofing and project history."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=1360, height=920), has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev, key = p.evaluate, p.keyboard.press
    ev("""() => {
        let q = blank();
        q.items = [
          balloon(500,500,"Bereit, BEREIT? Unbereit!",{shape:5,opacity:100,
            marks:[{start:0,end:6,bold:true},{start:16,end:24,italic:true}]}),
          balloon(140,90,"Bereit",{locked:true}),
          balloon(370,300,"Bereit",{hidden:true}),
          balloon(245,830,"A+B (gut) <img>",{shape:4}),
          balloon(500,1195,"KLIRR!",{shape:4,...fxStyle(0)})
        ];
        doc.script = [{id:"voice",kind:0,text:"Aus dem Skript",role:"Luna",scene:""}];
        q.items[0].cue = "voice";
        doc.pages.push(q); ui();
    }""")
    original = ev('JSON.stringify(doc)')
    assert ev('checkKeys({version:1,keys:{"tool:Sprechblase":"Shift+L"}}).letterDesk===""')
    key('Shift+l')
    p.wait_for_selector('#lePaper svg')
    assert p.locator('.leRow').count() == 8
    assert ev('letterMatches("a+b A+B", "A+B",false,false).length') == 2
    assert ev('letterMatches("Häuser Häuserchen", "Häuser",false,true).length') == 1
    assert p.input_value('#leText') == "Bereit für den\nStart?"
    p.click('#leZoom')
    p.click('#leZoom')
    p.click('#lePaper [data-letter="1"] text >> nth=0')
    assert "Mehr als" in p.input_value('#leText')
    p.select_option('#leRole','Luna')
    assert p.locator('.leRow').count() == 1
    assert p.input_value('#leText').startswith("Bereit,")
    p.select_option('#leRole','')
    p.click('[data-row="1-1"] button')
    assert p.is_disabled('#leText')
    p.click('[data-mode=replace]')
    p.fill('#leNeedle', 'bereit')
    p.check('#leWhole')
    p.fill('#leReplacement', 'Los')
    p.wait_for_selector('#leApply:enabled')
    assert p.locator('.leRow input').count() == 3
    assert ev('JSON.stringify(doc)') == original
    p.uncheck('[data-row="0-1"] input')
    p.fill('#leReplacement','Los!')
    p.fill('#leReplacement','Los')
    p.wait_for_selector('#leApply:enabled')
    assert not p.is_checked('[data-row="0-1"] input')
    p.click('#leApply')
    assert ev('pg().items[0].text.startsWith("Los") && pg().items[1].text.includes("bereit")')
    assert ev('doc.pages[1].items[0].text') == "Los, Los? Unbereit!"
    assert ev('doc.pages[1].items[0].marks.map(m=>[m.start,m.end])') == [[0,3],[10,18]]
    assert ev('doc.pages[1].items.slice(1,3).every(b=>b.text==="Bereit")')
    p.click('#leUndo')
    assert ev('JSON.stringify(doc)') == original
    p.click('#leRedo')
    assert ev('doc.pages[1].items[0].text') == "Los, Los? Unbereit!"
    p.click('#leUndo')
    p.click('[data-row="0-0"] button')
    p.click('[data-mode=font]')
    p.select_option('#leTo', '2')
    p.wait_for_selector('#leApply:enabled')
    assert ev('JSON.stringify(doc)') == original
    p.click('#leNone')
    assert p.is_disabled('#leApply')
    p.click('#leAll')
    p.uncheck('[data-row="1-3"] input')
    p.click('#leApply')
    assert ev('pg().items[0].font===2 && doc.pages[1].items[0].font===2')
    assert ev('doc.pages[1].items.slice(1,4).every(b=>b.font===0)')
    assert ev('doc.pages[1].items[0].marks[0].bold')
    p.click('#leUndo')
    assert ev('JSON.stringify(doc)') == original
    p.select_option('#leScope','1')
    p.select_option('#leKind','Caption')
    assert p.locator('.leRow').count() == 1
    p.fill('#leText','Heute, kurz nach zwei.')
    p.evaluate('$("#leText").setSelectionRange(0,5)')
    p.click('[data-mark=bold]')
    assert ev('doc.pages[1].items[0].marks[0].bold')
    p.fill('[data-type=size]', '10.5')
    key('Tab')
    assert ev('Math.abs(doc.pages[1].items[0].size*pt-10.5)<.001')
    p.click('#leNextFont')
    assert ev('doc.pages[1].items[0].font!==0')
    p.focus('#leText')
    key('Control+z')
    assert ev('doc.pages[1].items[0].font===0')
    key('Control+y')
    assert ev('doc.pages[1].items[0].font!==0')
    assert ev('doc.script[0].text==="Aus dem Skript"')
    p.click('#leJump')
    p.wait_for_selector('dialog', state='hidden')
    assert ev('selected===0 && page===1 && item().text.startsWith("Heute")')
    ev("validateProject(JSON.parse(JSON.stringify(projectData())))")
    p.set_viewport_size(dict(width=375,height=760))
    key('Shift+l')
    p.tap('#leTabs [data-pane=list]')
    p.fill('#leFind','A+B')
    p.tap('.leRow button')
    assert p.is_visible('#leText') and not p.locator('#leList img').count()
    p.tap('#leTabs [data-pane=page]')
    p.wait_for_selector('#lePaper svg')
    assert ev('modal.scrollWidth<=modal.clientWidth+1')
    key('Escape')
    p.wait_for_selector('dialog',state='hidden')
    ev('doc.pages=[blank()];switchPage(0);ui()')
    key('Shift+l')
    assert p.is_disabled('#leJump') and p.locator('.leRow').count()==0
    key('Escape')
    assert not errors, errors
    print('Lettering across pages, style ranges, preview, scoped replacements, undo and touch OK')
