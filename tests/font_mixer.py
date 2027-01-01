"""Font assignments, inline marks, presets, exports and portable projects."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    errors = []

    def device():
        page = browser.new_page(viewport=dict(width=1340, height=920), has_touch=True)
        page.set_default_timeout(12000)
        page.on('pageerror', lambda e: errors.append(e))
        page.goto('http://127.0.0.1:3000')
        page.wait_for_function('ready && fxFonts.size >= 2')
        return page

    p = device()
    ev, key = p.evaluate, p.keyboard.press
    ev(r'item().text="ASAMM Mammas!\nAas";ui()')
    original = ev('JSON.stringify(doc)')
    p.click('.mixLaunch')
    p.fill('#mxText', 'MMMMMM')
    assert p.locator('#mxSample tspan[data-font="1"]').count() == 3
    p.click('#mxCompare')
    assert not p.locator('#mxSample tspan').count()
    p.select_option('#mxMode', 'fixed')
    p.tap('#mxLetters [data-char=A]')
    p.fill('[data-source="0"] [data-field="scale"]', '110')
    p.click('#mxAdd')
    p.select_option('[data-source="1"] [data-field="font"]', '2')
    p.click('#mxLetters [data-char=S]')
    p.click('#mxLetters [data-char=S]')
    assert p.input_value('[data-source="1"] [data-field="chars"]') == 'S'
    p.fill('#mxText', 'aSa')
    assert p.locator('#mxSample tspan[data-font="1"]').count() == 2
    p.fill('#mxName', 'Test A & S')
    p.click('#mxSave')
    assert ev('JSON.stringify(doc)') == original
    p.click('#mxApply')
    assert ev('item().text.startsWith("ASAMM")')
    assert ev('mixAssignments(item()).slice(0,5).map(r=>r?.font||0)') == [1,2,1,0,0]
    assert ev('mixAssignments(item()).slice(-3).map(r=>r?.font||0)') == [1,1,2]
    assert ev('sheetVector(0).querySelector("tspan[data-font]").dataset.size==typeStyle(item()).size*1.1')
    assert ev('exportPaths(0).content.length>100')
    key('Control+z')
    assert ev('JSON.stringify(doc)') == original
    key('Control+y')
    ev('formatText(item(),0,1,"bold");ui()')
    assert ev('sheetVector(0).querySelector("tspan[data-font]").getAttribute("font-weight")==="700"')
    key('F2')
    assert ev('!inline.hidden && inline.querySelector("span").style.fontFamily==="Bangers"')
    key('Escape')
    ev('setObjectSelection([0,1]);ui()')
    p.click('#properties [data-act="mixer"]')
    p.select_option('#mxMode', 'alternate')
    p.click('#mxApply')
    assert ev('pg().items.slice(0,2).every(b=>b.mix.mode==="alternate")')
    assert ev('mixAssignments({...pg().items[0],text:"M!? MMM"}).map(r=>r?.font||0)') == [0,0,0,0,1,2,0]
    key('Control+z')
    ev('setObjectSelection([0]);ui()')
    key('Shift+l')
    p.click('#leMixer')
    p.select_option('#mxMode', 'shuffle')
    p.click('#mxRoll')
    p.click('#mxApply')
    assert ev('pg().items[0].mix.seed===1 && mixPresets[0].mix.seed===0')
    assert ev("""() => {
        const b={...pg().items[0],text:"Möwe Möwe MMMMMM Möwe A\\u0308",width:65};
        const slots=x=>mixAssignments(x).map(r=>r?.font??0).join("");
        const a=slots(b), rows=measure(b).lines.length;
        b.width=800;
        return rows>measure(b).lines.length && a===slots(structuredClone(b)) && a.at(-2)===a.at(-1);
    }""")
    p.click('[data-mode=font]')
    p.select_option('#leTo','mix-0')
    p.wait_for_selector('#leApply:enabled')
    p.click('#leApply')
    assert ev('pg().items.slice(0,2).every(b=>b.mix.mode==="fixed")')
    p.click('#leUndo')
    assert ev('!pg().items[1].mix')
    key('Escape')
    ev('selected=0;ui()')
    p.click('.mixLaunch')
    p.click('#mxRemove')
    assert ev('!item().mix')
    directory = Path('/usr/share/fonts/truetype/liberation')
    p.set_input_files('#fontFile', [directory/f'Liberation{name}-Regular.ttf' for name in ['Serif','Sans']])
    p.wait_for_selector('.picked')
    p.click('#libraryMix')
    p.select_option('#mxBase','0')
    p.select_option('[data-field=font]', '7')
    p.fill('[data-field=chars]', 'M')
    p.fill('#mxName','Import')
    p.click('#mxSave')
    p.click('#mxApply')
    assert ev('item().mix.rows[0].font===7')
    assert ev("""async()=> {
        const svg=sheetVector(0);
        await embedFonts(svg,new Set(pg().items.flatMap(objectFonts)));
        return svg.querySelector('style').textContent.includes('custom7');
    }""")
    archive = ev('JSON.stringify(fontArchive())')
    project = ev('JSON.stringify(projectData())')
    assert ev('projectData().customFonts.length===1 && projectData().doc.pages[0].items[0].mix.rows[0].font===6')
    assert ev("""() => {
        const v=projectData();
        v.doc.pages[0].items[0].mix.rows[0].font=999;
        try{validateProject(v);return false}catch{return true}
    }""")
    ev('storeSession()')
    p.reload()
    p.wait_for_function('ready')
    assert ev('mixPresets.length===2 && pg().items[0].mix.rows[0].font===7')
    q = device()
    q.set_input_files('#projectFile',dict(name='test.comic',mimeType='application/json',buffer=project.encode()))
    q.wait_for_function('pg().items[0].mix?.rows[0].font===6')
    assert q.evaluate('fonts[6]') == ev('fonts[7]')
    with q.expect_download() as png:
        q.evaluate('exportPNG()')
    assert not png.value.failure()
    assert q.evaluate("""async json=>{
        const data=JSON.parse(json);
        checkFontArchive(data);
        const {batch,prefs}=await restoreLibrary(data,true,()=>{});
        return prefs.mixPresets[1].mix.rows[0].font;
    }""",archive) == 6
    q.evaluate('selected=-1;moreSelected=[];runAction("mixer")')
    q.set_viewport_size(dict(width=375,height=750))
    q.tap('#mxApply')
    assert q.evaluate('!!balloon(20,40,"Hi").mix && !balloon(20,40,"Hi",{shape:5}).mix')
    assert not errors, errors
