"""Balloon typography, live guides, font profiles and print scale."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from subprocess import check_output
import re

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=1340,height=900),has_touch=True)
    p.set_default_timeout(8000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev = p.evaluate

    def pro(action):
        p.click(f'[data-act="pro:{action}"]')

    ev(r'item().text="Wie viele Buchstaben passen denn hier eigentlich rein?\nWirklich?";ui()')
    size = ev('item().size')
    pro('wrap')
    assert 2<=p.locator('[data-wrap]').count()<=6
    p.check('.stackScale input')
    assert ev('new Set([...document.querySelectorAll("[data-wrap] svg")].map(s=>s.getAttribute("viewBox"))).size')==1
    p.click('[data-wrap="1"]')
    assert ev('item().size')==size and ev('boxes[selected].lines.at(-1)')=='Wirklich?'
    assert ev('tailWidth(item())<item().tail')
    pro('autoTail')
    assert ev('!item().autoTail && tailWidth(item())===item().tail')
    pro('autoTail')
    p.select_option('[data-key="tailMode"]','3')
    assert ev('svgItem(item(),selected,true).includes("polygon")')
    p.select_option('[data-key="tailMode"]','4')
    assert ev('tailGrips(item(),boxes[selected]).length===2')
    p.click('.balloonPro summary')
    p.select_option('[data-key="dock"]','1')
    pro('double')
    pro('erupt')
    pro('two')
    assert ev('item().doubleLine && item().erupt && Number.isFinite(item().tx2)')
    assert ev('JSON.stringify(exportPaths(0)).includes("W* n")')
    pro('off')
    assert ev('item().tailMode===5 && item().ty===rects()[0][1]')
    ev('validateProject(JSON.parse(JSON.stringify(projectData())))')
    ev('item().dock=0;item().x=pg().items[1].x;item().y=pg().items[1].y;drag={kind:"move",saved:true};drawVectors()')
    assert p.locator('[data-letter-warning]').count()==1
    ev('drag=null;drawVectors()')
    assert not p.locator('[data-letter-warning]').count()
    files = [Path("/usr/share/fonts/truetype/liberation/LiberationSans-"+style+".ttf")
             for style in ["Regular","BoldItalic"]]
    p.set_input_files("#fontFile",files)
    p.wait_for_selector(".picked")
    p.select_option('#previewCut',label='Fett kursiv')
    assert ev('previewTags(chosen).includes("kern")')
    assert 'kern' in p.locator('#featureProof').text_content()
    assert ev('document.querySelector("#featureProof>div:last-child div").style.fontWeight==="700"')
    ev('comparison.clear();for(const id of [6,0,1,2,3,4]) comparison.add(id);window.print=()=>{}')
    p.click('#typeProof')
    p.click('.proofTop .yellow')
    assert p.locator('#print .typeSheet').count()==2
    pdf = p.pdf(prefer_css_page_size=True)
    xml = check_output(['pdftotext','-bbox','-','-'],input=pdf).decode()
    pages = re.findall(r'<page width="([.\d]+)" height="([.\d]+)"',xml)
    assert len(pages)==2 and all(abs(float(w)-595)<1 and abs(float(h)-842)<1 for w,h in pages),pages
    x = re.search(r'<word xMin="([.\d]+)"[^>]*>Dialogprobe',xml)
    assert x and abs(float(x[1])-32)<2,xml[:750]
    assert '11 pt' in check_output(['pdftotext','-','-'],input=pdf).decode()
    ev('dispatchEvent(new Event("afterprint"))')
    assert not p.locator('#print').count()
    p.click('.proofTop .border')
    assert not errors,errors
    print('Balloon geometry, wrap, preflight, cut comparison and A4 printing OK')
