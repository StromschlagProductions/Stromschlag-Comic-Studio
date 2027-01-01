"""Rejected imports, failed writes, delayed image decoding and deferred saves."""
from base64 import b64encode
from pathlib import Path
import json

from playwright.sync_api import sync_playwright


def source(file, mime):
    return 'data:' + mime + ';base64,' + b64encode(Path(file).read_bytes()).decode()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport=dict(width=1024, height=768), has_touch=True)
    p.set_default_timeout(15000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_function('ready')
    ev = p.evaluate
    ev('setScale(125);ui()')
    delete = p.locator('#properties [data-act=delete]').first.bounding_box()
    assert delete['x'] + delete['width'] <= 1025
    ev('save();doc.name="In Arbeit";drag={kind:"marquee"}')
    p.wait_for_timeout(900)
    assert ev('savedCount < changeCount')
    ev("drag=null")
    p.wait_for_function('currentBook.name==="In Arbeit" && savedCount===changeCount')
    # A previous panel may have been replaced by a split during image decoding.
    assert ev("""async()=>{
        const load=loadImage, original=pg().panels[0];
        let finish;
        loadImage=()=>new Promise(resolve=>finish=resolve);
        const pending=insert(new Blob(['test']),0);
        while(!finish)await new Promise(r=>setTimeout(r,5));
        pg().panels[0]=panel();
        finish(assets.sample0);
        await pending;
        const clean=!pg().panels[0].img;
        pg().panels[0]=original;
        loadImage=load;
        return clean;
    }""")
    assert ev("""()=>['ink','frame','mix','profile','name','version'].every(kind=>{
        const file=JSON.parse(JSON.stringify(projectData()));
        const pg=file.doc.pages[0];
        if(kind==='ink')pg.panels[0].ink=[{points:[[1,2,null]]}];
        if(kind==='frame')pg.panels.pop();
        if(kind==='mix')pg.items[0].mix={};
        if(kind==='profile')file.profiles[333]={};
        if(kind==='name')file.doc.name=null;
        if(kind==='version')file.version=999;
        try{validateProject(file);return false}catch{return true}
    })""")
    # Two drops on one panel can decode in reverse order. Only the last one
    # should enter the book and its history, even when it finishes first.
    assert ev("""async()=>{
        const load=loadImage, original=active().img, history=past.length;
        const photo=await load("assets/blitzstift-ring-192.png");
        let finish;
        loadImage=()=>new Promise(resolve=>finish=resolve);
        const first=insert(new Blob(['first']),0);
        while(!finish)await new Promise(r=>setTimeout(r,5));
        loadImage=async()=>photo;
        await insert(new Blob(['last']),0);
        const key=active().img;
        finish(assets.sample0);
        await first;
        loadImage=load;
        if(active().img!==key || assets[key]!==photo || past.length!==history+1) return false;
        await storeSession();
        restore(past,future);
        await storeSession();
        if (active().img!==original || !assets[key]) return false;
        restore(future,past);
        if (active().img!==key || !assets[key]) return false;
        restore(past,future);
        save(); // A new edit discards redo. The abandoned photo can now leave RAM.
        await storeSession();
        return active().img===original && !assets[key] && !!assets[original];
    }""")
    before = ev('[JSON.stringify(doc),currentBook.id,fonts.length,Object.keys(assets),document.fonts.size]')
    data = ev('JSON.parse(JSON.stringify(projectData()))')  # Match the .comic file format.
    data['doc']['name'] = 'Übernahme'
    data['images']['image.123'] = source('assets/blitzstift-ring-192.png', 'image/png')
    data['doc']['pages'][0]['panels'][0]['img'] = 'image.123'
    data['customFonts'] = [
        dict(name='Testfont', slot=0, src=source('assets/Comic.ttf','font/ttf')),
        dict(name='Abgebrochen', slot=0, src='data:font/ttf;base64,ZW5k'),
    ]
    data['doc']['pages'][0]['items'][0]['font'] = 6

    def import_file():
        p.set_input_files('#projectFile', dict(name='test.comic', mimeType='application/json',
                                              buffer=json.dumps(data).encode()))
        p.wait_for_function('!projectBusy')

    import_file()
    assert 'nicht geöffnet' in p.inner_text('#toast')
    assert ev('[JSON.stringify(doc),currentBook.id,fonts.length,Object.keys(assets),document.fonts.size]') == before
    data['customFonts'].pop()
    ev("""async()=>{
        await flushBook();
        window.realWrite=writeRecords;
        writeRecords=async()=>{throw new Error('simulated quota failure')};
    }""")
    import_file()
    assert ev('[JSON.stringify(doc),currentBook.id,fonts.length,Object.keys(assets),document.fonts.size]') == before
    # Hold the last transaction open. Rendering must still see the complete
    # old comic, not the incoming text referencing fonts not yet installed.
    ev("""()=>{
        modal.close();
        writeRecords=async (fn)=>{
            await new Promise(resolve=>window.finishWrite=resolve);
            return window.realWrite(fn);
        };
    }""")
    p.set_input_files('#projectFile', dict(name='test.comic', mimeType='application/json',
                                           buffer=json.dumps(data).encode()))
    p.wait_for_function('!!window.finishWrite')
    assert ev('[JSON.stringify(doc),currentBook.id,fonts.length,Object.keys(assets),document.fonts.size]') == before
    ev('writeRecords=window.realWrite;window.finishWrite()')
    p.wait_for_function('!projectBusy')
    assert ev('doc.name==="Übernahme" && fonts.length===7 && assets[active().img].image.width===192')
    p.reload()
    p.wait_for_function('ready')
    assert ev('item().font===6 && fonts[6]==="Testfont" && assets[active().img].image.width===192')
    assert not errors, errors
