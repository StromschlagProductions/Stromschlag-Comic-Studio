"""Storyboard, scene import, page placement, sketches and project roundtrip."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=1400, height=920), has_touch=True)
    p.set_default_timeout(12000)
    errors = []
    p.on('pageerror', lambda e: (errors.append(e), print('ERROR', e)))
    p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:3000')
    ev = p.evaluate
    p.click('.storyLaunch')
    p.click('#storyAdd')
    assert ev('page===1 && !pg().items.length')
    p.select_option('#boardLayout', '2')
    assert p.locator('.boardTarget').count() == 4

    def load(lines, source='doc'):
        data = dict(format='stromscript', version=2, documentId=source,
                    project=dict(secret='PRIVATE'),
                    blocks=[dict(id=str(i), kind=k, runs=[[t, False, False]])
                            for i, (k, t) in enumerate(lines)])
        p.set_input_files('#storyFile', dict(name='plan.stromscript', mimeType='application/json',
                                             buffer=json.dumps(data).encode()))
        p.wait_for_selector('#storyChanges')

    lines = [(0,'Start'), (2,'Mia'), (3,'Hallo Erde!'), (5,'Wind'), (9,'Geheim'),
             (0,'Mars'), (2,'Mia'), (3,'Na?'), (6,'SFX: KRACH')]
    load(lines)
    assert p.locator('#storyChanges input:checked').count() == 6
    p.click('#acceptScript')
    assert ev('doc.script.length===6 && !JSON.stringify(doc).includes("Geheim")')
    p.click('[data-down="0"]')
    assert ev('doc.script[0].scene==="Mars"')
    p.locator('.cardBody').filter(has_text='Hallo Erde!').drag_to(p.locator('[data-slot="0"] polygon'))
    assert ev('pg().items[0]?.text==="Hallo Erde!"')
    p.locator('.cardBody').filter(has_text='Wind').tap()
    p.tap('[data-slot="0"] polygon')
    assert ev('active().plan.refs[0]==="3" && pg().items.length===1')
    p.fill('[data-plan=summary]', 'Rakete')
    p.fill('[data-plan=camera]', 'Totale')
    ev("pg().items[0].color='#bb4444'")
    p.click('[data-role="0"]')
    p.fill('[data-line="0"]','Hallo Welt!')
    p.locator('[data-line="0"]').evaluate('e=>e.setSelectionRange(5,5)')
    p.click('[data-split="0"]')
    assert ev('pg().items.length===2 && pg().items[0].link===pg().items[1].id')
    p.locator('.storyCard').filter(has_text='Na?').locator('.assignCard').click()
    assert ev('pg().items[2].color==="#bb4444"')
    p.click('#sketchPanel')
    r = p.locator('#skCanvas').bounding_box()
    p.mouse.move(r['x'] + r['width']*.15, r['y'] + r['height']*.5)
    p.mouse.down()
    p.mouse.move(r['x'] + r['width']*.85, r['y'] + r['height']*.5, steps=14)
    p.mouse.up()
    assert ev('active().ink[0]?.panelSketch && active().plan.status===1')
    p.click('#skDone')
    p.wait_for_selector('#showSketch')
    p.set_input_files('#boardImage',dict(name='pic.svg', mimeType='image/svg+xml',
        buffer=b'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="300"><rect width="100" height="300" fill="red"/></svg>'))
    p.wait_for_function('!!active().img')
    # A sketch keeps its panel position when the photo behind it moves.
    ev("Object.assign(active(), {scale:150,dy:50,rotation:90,mirrorX:true})")
    def blue_pixels():
        return ev("""() => {
            const c = document.createElement('canvas'), a = document.createElement('canvas');
            c.width = a.width = 1000;
            c.height = a.height = Math.round(H);
            const ctx = paintStrip(page,c,a,c.width,c.height,0);
            const [x,y,w,h] = rects()[pi];
            const d = ctx.getImageData(x+w/2-5,y+h/2-5,10,10).data;
            return d.some((v,i)=>i%4===2 && v>150 && d[i-2]<135);
        }""")
    assert blue_pixels()
    p.click('#showSketch')
    assert not blue_pixels()
    assert ev('!sketchLayer(active()).visible')
    p.click('#storyUndo')
    assert ev('sketchLayer(active()).visible')
    p.click('#panelLater')
    assert ev('pi===1 && active().plan.camera==="Totale" && panelTexts(pg(),rects()[1]).length===3')
    p.select_option('#panelState', '3')
    p.click('#storyAdd')
    p.click('#storyPairs')
    assert p.locator('.storySheet').count() == 2
    p.click('#moveBack')
    p.click('#storyStrip [data-page="2"]')
    p.click('[data-sheet="2"][data-slot="1"] polygon')
    assert ev('active().plan.status===3')
    lines[2] = (3, 'Neuer Dialog')
    lines[7] = (3, 'Los!')
    lines[8] = (1, 'CAPTION: Abend')
    load(lines)
    assert p.locator('#storyChanges em').count() == 1
    p.click('#acceptScript')
    assert ev('pg().items.map(b=>b.text)') == ['Hallo','Welt!', 'Los!']
    assert ev('doc.script[0].scene==="Mars"')
    load(lines[:-1], 'different-project')
    assert p.locator('#storyChanges input:checked').count() == 0
    p.keyboard.press('Escape')
    p.wait_for_selector('#storyChanges', state='detached')
    load(lines[:7])
    removed = p.locator('#storyChanges label').filter(has_text='Entfallen')
    assert removed.count() == 2
    removed.filter(has_text='Los!').locator('input').check()
    p.click('#acceptScript')
    assert ev('!pg().items[2].cue && pg().items[2].text==="Los!"')
    p.click('#storyUndo')
    assert ev('pg().items[2].cue==="7"')
    p.set_viewport_size(dict(width=375,height=740))
    p.tap('#storyTabs [data-tab="0"]')
    p.tap('#newCard')
    p.fill('#storyText', 'Neue Idee')
    p.select_option('#storyKind','3')
    p.tap('#saveCard')
    p.locator('.cardBody').filter(has_text='Neue Idee').tap()
    p.tap('[data-sheet="2"][data-slot="1"] polygon')
    p.tap('#storyTabs [data-tab="2"]')
    assert 'Neue Idee' in p.inner_text('#planPane')
    p.tap('#storyEdit')
    assert ev('pi===1 && page===2 && !modal.open')
    with p.expect_download() as download:
        ev('exportProject()')
    path = Path(tmp)/'story.comic'
    download.value.save_as(path)
    assert 'PRIVATE' not in path.read_text()
    ev('doc.script=[]')
    p.set_input_files('#projectFile', path)
    p.wait_for_function('doc.script?.length===7')
    assert ev('doc.pages[2].panels[1].plan.summary==="Rakete" && doc.pages[2].panels[1].ink[0].panelSketch')
    assert not errors, errors
    print('Storyboard, script reconciliation, sketch, touch and project roundtrip passed')
