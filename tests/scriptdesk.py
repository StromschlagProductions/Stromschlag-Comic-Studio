"""Script imports, touch and mouse placement, captions and project roundtrip."""
import json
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
    def point(x,y):
        r=p.locator('#paper').bounding_box()
        return r['x']+x*r['width']/1000,r['y']+y*r['width']/1000
    data = dict(format="stromscript",version=2,project={"secret":"PRIVATE"},
                blocks=[dict(id=str(i),kind=k,runs=[[t,False,False]])
                        for i,(k,t) in enumerate([(0,"Mars"),(2,"Mia"),(3,"Hallo!"),(6,"SFX: BOOM"),(1,"CAPTION: Morgen")])])
    click("tool:Skript")
    p.set_input_files("#scriptFile",dict(name="test.stromscript",mimeType="application/json",buffer=json.dumps(data).encode()))
    cards=p.locator(".cueCard")
    cards.first.wait_for()
    assert cards.count()==4 and "Mia" in cards.nth(1).text_content()
    assert "PRIVATE" not in ev("JSON.stringify(projectData())")
    assert "Szene" in cards.first.text_content() and "Caption" in cards.first.text_content()
    cards.nth(1).hover()
    p.mouse.down()
    p.mouse.move(*point(300,450),steps=8)
    p.mouse.up()
    assert ev('pg().items.at(-1).text')=="Hallo!"
    cards.nth(2).tap()
    p.touchscreen.tap(*point(600,680))
    p.wait_for_function('pg().items.at(-1).shape===4 && pg().items.at(-1).text==="BOOM"')
    cards.last.click()
    p.mouse.click(*point(300,200))
    assert ev("pg().items.at(-1).shape===5")
    p.locator(".cuePage").last.click()
    click("captionStyle:2")
    assert ev('item().fill==="#1e2631" && item().text==="Morgen"')
    click("tool:Panels")
    for key in ["paperColor","frameColor"]:
        p.locator('[data-key="'+key+'"]').evaluate("(e)=>{e.value='#222222';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert ev("pg()."+key)=="#222222"
    click("tool:Skript")
    click("writeCue")
    p.fill("#cueText","Hey")
    click("addCue")
    assert cards.count()==5
    with p.expect_download() as download:
        ev('exportProject()')
    path=Path(tmp)/'script.comic'
    download.value.save_as(path)
    p.on("dialog",lambda d:d.accept())
    click("clearScript")
    assert ev('!doc.script && pg().items.at(-1).text==="Morgen"')
    p.set_input_files('#projectFile',path)
    p.wait_for_function("doc.script?.length===5")
    assert ev('pg().items.at(-1).cue===doc.script[3].id && pg().paperColor==="#222222"')
    assert ev(r'readScript(".Mars\n\n@Mia\n\nHallo!\n\n!SFX: KLACK","fountain").length')==2
    assert ev(r'readScript("SZENE: Mars\nMia: Hallo!","txt")[0].role')=="Mia"
    assert not errors,errors
    print("Script placement and project roundtrip passed")
