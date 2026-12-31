"""Desktop Local Font Access, portable library, collision and rollback checks."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

origin = "http://127.0.0.1:3000"
system = Path("/usr/share/fonts/truetype/liberation")
with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    errors = []

    def device():
        p = browser.new_page(viewport={"width": 1360, "height": 865}, has_touch=True)
        p.set_default_timeout(25000)
        p.on("pageerror", lambda e: errors.append(e))
        p.goto(origin)
        p.click("#more [data-act=library]")
        return p

    def close_transfer():
        p.keyboard.press("Escape")
        p.wait_for_selector("#fontTransfer", state="detached")
        assert p.is_visible("#fontList")

    def load_archive(path):
        p.set_input_files("#fontArchiveFile", path)
        p.wait_for_selector("#restoreFonts")

    def finish_import():
        p.click("#restoreFonts")
        p.wait_for_selector("#fontTransfer", state="detached")

    p = device()
    session = p.context.new_cdp_session(p)
    session.send("Browser.grantPermissions", {
        "origin": origin, "permissions": ["localFonts"],
        "browserContextId": session.send("Target.getTargetInfo")["targetInfo"]["browserContextId"]})
    p.fill("#sample", "MAMMUT! ÄÖÜ?")
    p.click("#installedFonts")
    assert p.input_value("#systemSample") == "MAMMUT! ÄÖÜ?"
    p.fill("#systemSearch", "liberation sans")
    p.fill("#systemSample", "PENG!")
    assert p.inner_text("#systemList section:visible .systemPreview") == "PENG!"
    p.check("#systemAll")
    assert p.inner_text("#takeFonts") == "Übernehmen (4)"
    p.fill("#systemSearch", "Liberation Serif")
    p.locator("section:visible .systemCuts input").first.check()
    p.fill("#systemSearch", "")
    p.check("#onlySelected")
    assert p.locator("#systemList section:visible").count() == 2
    assert p.evaluate("customFonts.length") == 0
    p.click("#takeFonts")
    p.wait_for_selector("#fontTransfer", state="detached")
    assert p.input_value("#sample") == "PENG!"
    assert p.evaluate("fonts.slice(6)") == ["Liberation Sans", "Liberation Serif"]
    assert p.evaluate("customFonts.map(f=>facesOf(f).length)") == [4, 1]
    p.click('[data-act="fav:6"]')
    p.fill("#collection", "Meine Dialoge")
    p.keyboard.press("Tab")
    p.select_option("[data-feature=salt]", "3")
    p.evaluate("""() => {
      Object.assign(profile(6),{scale:91,tracking:-1,words:3,leading:121,category:1});
      Object.assign(defaults,{font:6,bold:true,italic:true});
      order=[7,6];recent=[6,0];sortMode="recent";
      doc.fontProfiles={6:{...profile(6),collection:"Nur Projekt"}};
    }""")
    p.click("#fontBackup")
    with p.expect_download() as download:
        p.click("#saveFonts")
    archive = Path(tmp)/download.value.suggested_filename
    download.value.save_as(archive)
    assert archive.suffix == ".stromfonts"
    data = json.loads(archive.read_text())
    assert data["profiles"][6]["collection"] == "Meine Dialoge"
    p.close()

    p = device()
    p.evaluate("window.queryLocalFonts=undefined")
    p.click("#installedFonts")
    assert "Dateien importieren" in p.inner_text("#fontTransfer")
    close_transfer()
    p.evaluate("() => {window.queryLocalFonts=async()=>{throw new DOMException('Denied','NotAllowedError')}}")
    p.click("#installedFonts")
    assert "Kein Zugriff" in p.inner_text("#fontTransfer")
    close_transfer()
    p.set_viewport_size({"width": 375, "height": 700})
    p.tap("#fontBackup")
    load_archive(archive)
    assert p.is_checked("#useFontSettings")
    assert p.evaluate('$("#fontTransfer").scrollWidth===$("#fontTransfer").clientWidth')
    finish_import()
    p.reload()
    p.wait_for_function("ready")
    assert p.evaluate("fontArchive()") == data
    p.close()

    p = device()
    # Existing family has a different ID and uses a different MIME type.
    p.set_input_files("#fontFile", [system/"LiberationMono-Regular.ttf", system/"LiberationSans-Regular.ttf"])
    p.wait_for_function("fonts.length===8")
    p.evaluate("""() => {
      profile(7).collection="Lokal";
      item().font=6;
      doc.fontProfiles={7:{...profile(7),collection:"Projekt"}};
      persist();
    }""")
    p.click("#fontBackup")
    bad = Path(tmp)/"bad.stromfonts"
    bad.write_text('{"format":"stromfonts"}')
    p.set_input_files("#fontArchiveFile",bad)
    p.wait_for_selector("#restorePreview:text('Keine gültige')")
    data["families"][-1]["faces"][0]["src"]="data:font/ttf;base64,YQ=="
    bad.write_text(json.dumps(data))
    load_archive(bad)
    p.click("#restoreFonts")
    p.wait_for_selector("#fontTransfer [role=status]:text('fehlgeschlagen')")
    assert p.evaluate("customFonts.map(f=>facesOf(f).length)") == [1,1]
    assert p.evaluate('[...document.fonts].filter(f=>f.family==="custom7").length') == 1
    close_transfer()
    p.click("#fontBackup")
    load_archive(archive)
    assert not p.is_checked("#useFontSettings")
    finish_import()
    assert p.evaluate("customFonts.map(f=>facesOf(f).length)") == [1,4,1]
    assert p.evaluate("profiles[7].collection") == "Lokal"
    p.click("#fontBackup")
    load_archive(archive)
    p.check("#useFontSettings")
    finish_import()
    p.reload()
    p.wait_for_function("ready")
    assert p.evaluate("customFonts.map(f=>facesOf(f).length)") == [1,4,1]
    assert p.evaluate('profiles[7].star && profiles[7].features.salt===3 && profiles[7].collection==="Meine Dialoge"')
    assert p.evaluate('item().font===6 && profile(7).collection==="Projekt"')
    assert p.evaluate("defaults.font===7 && cutIndex(defaults)===3 && sortMode==='recent'")
    assert p.evaluate("order.slice(0,2)") == [8,7]
    assert p.evaluate("recent") == [7,0]
    # A rejected storage transaction does not replace the live library either.
    p.click("#more [data-act=library]")
    p.click("#fontBackup")
    load_archive(archive)
    p.evaluate("() => { profiles[7].collection='Neu'; writeRecords=async()=>{throw Error('quota')}; }")
    p.check("#useFontSettings")
    p.click("#restoreFonts")
    p.wait_for_selector("#fontTransfer [role=status]:text('fehlgeschlagen')")
    assert p.evaluate("profiles[7].collection") == "Neu"
    assert not errors, errors
    print("System fonts, device transfer, profiles, ID mapping and rollback passed")
