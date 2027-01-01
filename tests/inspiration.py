"""Optional drawing studies, reference handling and workspace shortcuts."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport=dict(width=1180, height=820), has_touch=True, is_mobile=True)
    p.set_default_timeout(6000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_function("ready")

    def menu(name, command):
        p.get_by_text(name, exact=True).first.tap()
        p.tap("#menus [data-act=" + command + "]")

    def disabled():
        p.get_by_text("Hilfe", exact=True).first.tap()
        assert p.is_visible("#menus [data-act=manual]")
        assert not p.is_visible("#menus [data-act=inspiration]")
        p.get_by_text("Hilfe", exact=True).first.tap()

    disabled()
    p.select_option("#scale", "75")
    menu("Ansicht", "desks")
    p.tap("#deskButtons summary")
    p.tap("[data-bar=story]")
    assert not p.is_visible("#more .storyLaunch")
    p.fill("#deskEditor form input", "Reduziert")
    p.tap("#deskEditor form button")
    p.tap("[data-bar=story]")
    assert p.is_visible("#more .storyLaunch")
    p.tap("#extensionPrefs summary")
    assert not p.is_checked("#inspirationOn") and not p.is_visible("#extensionPrefs button")
    p.tap("#inspirationOn")
    p.tap('[data-desk="0"]')
    assert not p.is_visible("#more .storyLaunch")
    p.reload()
    p.wait_for_function("ready")
    assert not p.is_visible("#more .storyLaunch")
    p.get_by_text("Werkzeuge", exact=True).first.tap()
    assert p.is_visible("#menus [data-act=storyboard]")
    original = p.evaluate("[doc,pen]")
    menu("Hilfe", "inspiration")
    for s in ["clear", "motion", "horror", "noir", "adventure"]:
        p.tap("[data-study=" + s + "]")
        assert p.locator("#studyScene svg").count() == 1
        assert p.locator("[data-pigment]").count() == 6
        assert p.locator("[data-study][aria-pressed=true]").get_attribute("data-study") == s
    for width in [375, 768, 1180]:
        p.set_viewport_size(dict(width=width, height=820))
        assert p.locator("dialog").first.evaluate("d => d.scrollWidth <= d.clientWidth + 1"), width
    p.tap("#studyPin")
    assert p.is_visible("#refSheet svg")
    p.select_option("#refPanel select", "current")
    assert p.is_visible("#refSheet canvas")
    p.select_option("#refPanel select", "study")
    assert p.is_visible("#refSheet svg")
    menu("Hilfe", "inspiration")
    assert p.is_visible("[data-study=adventure][aria-pressed=true]")
    p.tap('[data-pigment="#844833"]')
    assert original == p.evaluate("[doc,pen]")
    p.tap("#studyDraw")
    assert p.evaluate("[mode, pen.color, pen.name]") == ["Zeichnen", "#844833", "Schraffierstift"]
    # As with any switch to drawing, a fresh panel gains its empty first layer.
    after = p.evaluate("doc")
    layers = after["pages"][0]["panels"][0].pop("layers")
    assert len(layers) == 1 and layers[0]["id"] == 0
    assert after == original[0]
    p.set_input_files("#refPanel input[type=file]", "assets/orion.png")
    p.wait_for_selector("#refSheet img")
    menu("Hilfe", "inspiration")
    p.tap("#studyPin")
    assert p.is_visible("#refSheet svg")
    menu("Hilfe", "inspiration")
    p.tap("#studySettings")
    p.tap("#inspirationOn")
    assert not p.locator('#refPanel option[value=study]').count()
    assert p.is_visible("#refSheet img")
    p.keyboard.press("Escape")
    disabled()
    p.reload()
    p.wait_for_function("ready")
    disabled()
    menu("Ansicht", "desks")
    p.tap("#extensionPrefs summary")
    p.tap("#inspirationOn")
    p.tap("#extensionPrefs button")
    p.tap("#studyPin")
    menu("Hilfe", "inspiration")
    p.tap("#studySettings")
    p.tap("#inspirationOn")
    assert not p.locator("#refPanel").count()
    assert not errors, errors
    print("Opt-in, toolbar settings, touch studies, brush and personal reference passed")
