"""Scene headings stay optional, editable and linked by Stromscript block ID."""
import json
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=1400, height=920), has_touch=True)
    p.set_default_timeout(12000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.click('.storyLaunch')
    p.click('#storyAdd')
    ev = p.evaluate

    def load(title):
        blocks = [(0, title), (0, title), (2, 'Mia'), (3, 'Hallo!')]
        data = dict(format='stromscript', version=2, documentId='doc', blocks=[
            dict(id=str(i), kind=k, runs=[[text, False, False]])
            for i, (k, text) in enumerate(blocks)])
        p.set_input_files('#storyFile', dict(name='plan.stromscript', mimeType='application/json',
                                             buffer=json.dumps(data).encode()))
        p.wait_for_selector('#storyChanges')

    load('EXT. LAGERHALLE – NACHT')
    p.click('#acceptScript')
    assert ev('pg().items.length===0 && doc.script.length===3')
    assert p.locator('.sceneTitle').count() == 2
    cards = p.locator('.cardBody').filter(has_text='Caption')
    assert cards.count() == 2
    cards.first.tap()
    p.tap('[data-slot="0"] polygon')
    assert ev('pg().items[0].shape===5 && pg().items[0].cue==="0"')
    p.fill('[data-line="0"]', 'Kurz nach zwei')
    cards.last.drag_to(p.locator('[data-slot="1"] polygon'))
    assert ev('pg().items[1].shape===5 && pg().items[1].cue==="1"')
    assert ev('doc.script[0].text==="EXT. LAGERHALLE – NACHT"')
    load('EXT. LAGERHALLE – MORGEN')
    p.click('#acceptScript')
    assert ev('pg().items.map(t=>t.text)') == ['Kurz nach zwei', 'EXT. LAGERHALLE – MORGEN']
    assert ev('doc.script.length===3 && doc.script[0].text===doc.script[1].text')
    p.click('#storyUndo')
    assert ev('pg().items[1].text==="EXT. LAGERHALLE – NACHT"')
    # A previous release only retained the dialogue in a populated scene.
    ev('doc.script=doc.script.filter(c=>c.id!=="1")')
    load('EXT. LAGERHALLE – NACHT')
    assert p.locator('#storyChanges input').count() == 1
    p.click('#acceptScript')
    assert ev('doc.script.map(c=>c.id)') == ['0','1','3']
    assert ev('pg().items.length===2')
    p.click('#storyEdit')
    p.click('nav [data-act="tool:Skript"]')
    p.locator('.cueCard').first.tap()
    r = p.locator('#paper').bounding_box()
    p.touchscreen.tap(r['x'] + r['width']*.75, r['y'] + r['height']*.8)
    p.wait_for_function('pg().items.length===3')
    assert ev('pg().items.at(-1).shape===5 && pg().items.at(-1).text===doc.script[0].text')
    assert not errors, errors
    print('Scene captions, repeated titles, empty scenes, edits, reimport and touch passed')
