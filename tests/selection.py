"""Page object selection, group identity, touch controls and the Studio clipboard."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 1360, 'height': 865}, has_touch=True)
    p.set_default_timeout(12000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e))
    p.goto('http://127.0.0.1:3000')
    p.wait_for_selector('aside [data-act=editText]')
    ev = p.evaluate
    key = p.keyboard.press

    def pt(x, y):
        r = p.locator('#paper').bounding_box()
        return r['x']+x*r['width']/1000, r['y']+y*r['width']/1000

    def drag(x, y, u, v):
        p.mouse.move(*pt(x, y))
        p.mouse.down()
        p.mouse.move(*pt(u, v), steps=7)
        p.mouse.up()

    def tap(action):
        p.tap('aside [data-act="'+action+'"]')

    def menu(action):
        p.locator('#menus summary', has_text='Bearbeiten').click()
        p.click('#menus [data-act="'+action+'"]')

    # Add a caption, connect the two existing balloons and keep a styled run.
    ev("""() => {
        pg().items.push(caption(400,630,"Später"));
        formatText(item(),0,6,"bold");
        draw();
    }""")
    drag(785,202,179,1255)
    assert ev('linked(item())===pg().items[1]')
    p.keyboard.down('Shift')
    p.mouse.click(*pt(179,1255))
    p.keyboard.up('Shift')
    assert ev('selectionIndices()') == [0,1]
    assert ev('inline.hidden && !sheetVector(0).querySelector("[data-selection]")')
    key('Control+g')
    assert ev('selectionIsGroup(selectionIndices())')
    original = ev('structuredClone(pg().items)')
    key('Escape')
    drag(179,1255,230,1300)
    assert ev('selectionIndices()') == [0,1]
    moved = ev('pg().items')
    for i in [0,1]:
        for prop, delta in [('x',51),('y',45),('tx',51),('ty',45)]:
            assert abs(moved[i][prop]-original[i][prop]-delta)<.05
    assert moved[2:] == original[2:]
    key('Control+z')
    assert ev('pg().items') == original
    key('Control+y')
    assert ev('pg().items') == moved
    key('Control+c')
    key('Control+v')
    assert ev('selectionIndices()') == [4,5]
    assert ev("""() => {
        const [a,b,,,c,d]=pg().items;
        return linked(c)===d && linked(a)===b && b.id!==d.id && c.groupId===d.groupId &&
            c.groupId!==a.groupId && c.marks[0].bold && c.marks!==a.marks && c.x>a.x;
    }""")
    key('Delete')
    assert ev('pg().items') == moved
    p.click('#pages [data-act=add]')
    menu('pasteObjects')
    assert ev('selectionIndices()') == [0,1]
    assert ev('linked(item())===pg().items[1] && item().marks[0].bold')
    assert ev('[item().x,item().y]') == [moved[0]['x'],moved[0]['y']]
    # Editing one member preserves its group. Native text selection has priority.
    tap('member:0')
    key('Control+a')
    assert ev('!inline.hidden && !getSelection().isCollapsed && !moreSelected.length')
    p.keyboard.insert_text('Jetzt!')
    key('Escape')
    assert ev('item().groupId && item().text==="Jetzt!" && doc.pages[0].items[0].text!=="Jetzt!"')
    key('Escape')
    p.mouse.click(*pt(547,220))
    assert ev('selectionIndices()') == [0,1]
    key('Control+Shift+g')
    assert ev('pg().items.every(b=>!b.groupId)')
    key('Control+z')
    assert ev('selectionIsGroup(selectionIndices())')
    key('Control+x')
    assert ev('!pg().items.length')
    key('Control+v')
    assert ev('selectionIsGroup(selectionIndices()) && linked(item())===pg().items[1]')
    p.click('#pages [data-act=prev]')
    tap('multiPick')
    p.touchscreen.tap(*pt(400,630))
    p.touchscreen.tap(*pt(753,1240))
    assert ev('selectionIndices()') == [2,3]
    tap('groupObjects')
    key('Escape')
    tap('multiPick')
    drag(300,520,490,750)
    assert ev('selectionIndices()') == [2,3]
    tap('copyObjects')
    tap('pasteObjects')
    assert ev('selectionIndices()') == [4,5]
    assert ev('item().shape===4 && pg().items[5].shape===5')
    key('Control+a')
    assert ev('selectionIndices()') == list(range(6))
    key('Control+d')
    assert ev('pg().items.length===12 && selectionIndices().length===6')
    key('Control+z')
    assert ev('pg().items.length===6 && selectionIndices().length===6')
    old = ev('currentBook.id')
    with p.expect_download() as save:
        ev('exportProject()')
    file = Path(tmp)/'groups.comic'
    save.value.save_as(file)
    p.set_input_files('#projectFile',file)
    p.wait_for_function('id=>currentBook.id!==id',arg=old)
    assert ev('pg().items[0].groupId===pg().items[1].groupId && linked(pg().items[0])===pg().items[1]')
    p.mouse.click(*pt(400,630))
    assert ev('selectionIndices()') == [2,3]
    assert not errors,errors
    print('Selection, drag, groups, touch, copy, cut, paste, undo, links and project roundtrip passed')
