"""Old session migration, independent projects, media retention, checkpoints and conflicts."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from tempfile import TemporaryDirectory
import json

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':1024,'height':768},has_touch=True)
    p=context.new_page()
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('[data-act=editText]')
    ev=p.evaluate
    def shelf():
        p.tap('#workspaceTools [data-act=projects]')
        p.wait_for_selector('#shelf')
        p.wait_for_function('!projectBusy')
    def task(action):
        p.locator('[data-shelf="'+action+'"]').first.click()
        p.wait_for_function('!projectBusy')
    def idle():
        p.wait_for_function('!projectBusy && !modal.open')
    # Recreate an editor record saved by 0.8.1.
    ev('''async()=>{
        doc.name='Übernommen';
        let tx=db.transaction("session","readwrite");
        tx.objectStore("session").put({...sessionPrefs(undefined),doc,page,images:{}},"editor");
        await new Promise(resolve=>tx.oncomplete=resolve);
    }''')
    p.reload()
    p.wait_for_selector('[data-act=editText]')
    first=ev('currentBook.id')
    assert ev('doc.name==="Übernommen" && currentBook.versions.length===1')
    p.set_input_files('#imageFile','assets/orion.png')
    p.wait_for_function('active().img.startsWith("image")')
    p.click('#pages [data-act=add]')
    shelf()
    assert p.locator('.bookCover img').count()==1
    task('versions')
    p.fill('#checkpoint input','Vor Umbau')
    p.click('#checkpoint button')
    p.wait_for_selector('.version:nth-child(2)')
    rev=ev('currentBook.versions[0].rev')
    assert ev('currentBook.versions[0].label==="Vor Umbau"')
    p.keyboard.press('Escape')
    ev("save();doc.pages[0].panels[0].img=null;doc.name='Nach Umbau';ui()")
    shelf()
    task('versions')
    task('recover:'+rev)
    idle()
    recovered=ev('currentBook.id')
    assert first!=recovered
    assert ev('doc.pages.length===2 && assets[doc.pages[0].panels[0].img].image.width>0 && past.length===0')
    with p.expect_download() as save:
        p.evaluate('exportProject()')
    path=Path(tmp)/'recovered.comic'
    save.value.save_as(path)
    assert len(json.loads(path.read_text())['images'])==1
    shelf()
    task('load:'+first)
    idle()
    assert ev('doc.name==="Nach Umbau" && !doc.pages[0].panels[0].img')
    shelf()
    task('archive:'+recovered)
    assert p.locator('.book').count()==1
    task('trash')
    task('restore:'+recovered)
    assert p.locator('.book').count()==2
    task('copy:'+first)
    idle()
    assert ev('doc.name==="Nach Umbau · Kopie"')
    shelf()
    task('create')
    p.fill('#createComic input','Neues Heft')
    p.click('#createComic button')
    idle()
    assert ev('doc.name==="Neues Heft" && doc.pages.length===1')
    # Age checkpoints without waiting five minutes. Automatic retention must be bounded.
    assert ev('''async()=>{for(let i=0;i<10;i++){
        currentBook.lastBackup=0;
        doc.name="Heft "+i;persist();
        if(!await storeSession())return false;
    }return currentBook.versions.length===8}''')
    shelf()
    p.check('#shelfStart')
    p.keyboard.press('Escape')
    p.reload()
    p.wait_for_selector('#shelf')
    assert p.locator('.book').count()==4
    p.uncheck('#shelfStart')
    p.keyboard.press('Escape')
    other=p.context.new_page()
    other.goto('http://127.0.0.1:3000')
    other.wait_for_selector('#pages button')
    assert ev('async()=>{doc.name="Neuere Fassung";persist();return await storeSession()}')
    assert other.evaluate('async()=>{doc.name="Alter Tab";persist();return !(await storeSession())&&storageConflict}')
    other.close()
    p.reload()
    p.wait_for_selector('#pages button')
    assert ev('doc.name==="Neuere Fassung"')
    assert not errors,errors
    print('Migration, media, backup, recovery, trash, copy, startup and concurrent editing passed')
