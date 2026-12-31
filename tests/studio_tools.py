"""Visual balloon presets, clean lettering view and floating reference."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 1440, "height": 960}, has_touch=True)
    p.set_default_timeout(12000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_selector("[data-act=editText]")
    ev = p.evaluate
    p.click("[data-act=styles]")
    assert p.locator("[data-look] svg").count() == 10
    p.click('[data-look="7"]')
    assert ev("item().edgeStyle===1")
    p.click("[data-act=styles]")
    p.fill("#styleName", "Nervös")
    p.click("[data-act=remember]")
    p.click("[data-act=styles]")
    p.click('[data-look="9"]')
    assert ev("item().shape===5")
    p.click("[data-act=styles]")
    p.click('[data-look="10"]')
    assert ev("item().shape===0 && item().edgeStyle===1")
    ev("validateProject(JSON.parse(JSON.stringify(projectData())))")

    original = ev("JSON.stringify(doc)")
    output = ev("sheetVector(0).outerHTML")
    p.click("#letterToggle")
    p.fill("#letterFade", "80")
    assert ev("""getComputedStyle($("#paper"),"::after").opacity==="0.8" """)
    p.click("#refToggle")
    p.wait_for_selector("#refSheet canvas")
    assert ev('document.querySelector("#refSheet svg").outerHTML') == output
    p.click('#refPanel [title="Vergrößern"]')
    assert p.inner_text('.refFoot [title="Einpassen"]') == "125 %"
    p.set_input_files('#refPanel input[type=file]', "assets/orion.png")
    p.wait_for_selector("#refSheet img")
    p.select_option("#refPanel select", "0")
    p.wait_for_selector("#refSheet svg")
    p.click('#refPanel [title="Schließen"]')
    assert ev("JSON.stringify(doc)") == original and ev("sheetVector(0).outerHTML") == output
    p.keyboard.press("a")
    assert ev("artworkOnly && !letterFocus")
    p.keyboard.press("l")
    assert ev("!artworkOnly && letterFocus")
    p.keyboard.press("l")
    p.click('nav [data-act="tool:Sprechblase"]')
    p.click("[data-act=styles]")
    p.click('[data-look="6"]')
    r = p.locator("#paper").bounding_box()
    p.mouse.move(r["x"]+100, r["y"]+240)
    p.mouse.down()
    p.mouse.move(r["x"]+260, r["y"]+310, steps=6)
    p.mouse.up()
    assert ev("item().edgeStyle===2 && item().shape===1")
    assert not errors, errors
    print("Balloon gallery, saved styles, reference and lettering OK")
