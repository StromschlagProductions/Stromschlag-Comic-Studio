"""Install two releases on localhost and exercise the real update lifecycle."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # The test publishes twice within one second. SimpleHTTPRequestHandler
        # otherwise returns a stale 304 for files with the same whole-second mtime.
        if self.path.endswith("/sw-manifest.js"):
            del self.headers["If-Modified-Since"]
        super().do_GET()

    def log_message(self, *args):
        pass


root = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, root / "update_manifest.py", "--check"], check=True)
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    app = Path(folder) / "Stromschlag-Comic-Studio"
    files = json.loads((root / "sw-manifest.js").read_text().split("releaseFiles = ")[1].strip(";\n"))
    for name in [*files, "sw.js", "sw-manifest.js", "update_manifest.py"]:
        (app / name).parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(root / name, app / name)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=folder))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/{app.name}/"
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    context = browser.new_context(viewport=dict(width=1180, height=820), has_touch=True)
    errors = []
    context.on("weberror", lambda e: errors.append(e.error))

    def open_tab():
        page = context.new_page()
        page.set_default_timeout(16000)
        page.goto(url + "?v=old")
        page.wait_for_function("ready && !!navigator.serviceWorker.controller")
        return page

    version = re.search(r'"([0-9.]+)"', (root / 'history.js').read_text())[1]

    def publish(new_version):
        history = app / "history.js"
        history.write_text((root / "history.js").read_text().replace(f'"{version}"', f'"{new_version}"', 1))
        subprocess.run([sys.executable, app / "update_manifest.py"], check=True)

    p = open_tab()
    notice = "#web-update-notice"
    assert not p.locator(notice).count()
    p.evaluate('caches.open("another-app")')
    p.evaluate('save(); doc.name="Küstenwache"; pg().items[0].text="Leinen los!"; persist()')
    p.wait_for_function('savedCount===changeCount && currentBook.name==="Küstenwache"')
    other = open_tab()
    assert not other.locator(notice).count()
    p.bring_to_front()

    # Simulate a partially published update. Never advertise or activate it.
    publish("8.8.8")
    (app / "style.css").write_text("/* wrong build */")
    state = p.evaluate("""async () => {
      const reg = await navigator.serviceWorker.ready;
      const result = new Promise(resolve => reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        worker.onstatechange = () => {
          if (worker.state !== "installing") resolve(worker.state);
        };
      }, {once: true}));
      await reg.update();
      return result;
    }""")
    assert state == "redundant" and not p.locator(notice).count(), state
    shutil.copyfile(root / "style.css", app / "style.css")
    publish("9.9.9")
    p.evaluate("""() => {
      const now = Date.now();
      Date.now = () => now + 16 * 60 * 1000;
      window.dispatchEvent(new Event("online"));
    }""")
    p.wait_for_selector(notice)
    other.wait_for_selector(notice)
    assert p.locator(notice).count() == 1
    assert "lokal gesicherten Projekte" in p.inner_text(notice)
    for width in [1180, 375]:
        p.set_viewport_size(dict(width=width, height=820))
        box = p.locator(notice).bounding_box()
        assert box["x"] >= 0 and round(box["x"] + box["width"]) == width - 12
        assert round(box["y"] + box["height"]) == 808
    assert not p.is_visible(notice + " .save-warning")
    p.evaluate('document.querySelector("#status").dataset.warning="true"')
    assert p.is_visible(notice + " .save-warning")
    p.evaluate('delete document.querySelector("#status").dataset.warning')
    p.tap(notice + " button")
    assert not p.locator(notice).count()
    assert p.inner_text("#studioVersion") == "v" + version
    assert p.evaluate("pg().items[0].text") == "Leinen los!"
    p.evaluate('pg().items[0].text="Weiter geht’s!"; persist()')
    p.wait_for_function('savedCount===changeCount && changeCount>0')
    p.close()
    assert other.inner_text("#studioVersion") == "v" + version
    assert other.evaluate("navigator.serviceWorker.ready.then(r => !!r.waiting)")
    other.close()
    # An unscoped page can observe activation without holding the old worker.
    check = context.new_page()
    check.goto(url + "../")
    check.wait_for_function("""async url => {
      const r = await navigator.serviceWorker.getRegistration(url);
      return r?.active?.state === 'activated' && !r.waiting;
    }""", arg=url)
    context.set_offline(True)
    fresh = open_tab()
    assert fresh.inner_text("#studioVersion") == "v9.9.9"
    assert fresh.evaluate("[doc.name,pg().items[0].text]") == ["Küstenwache", "Weiter geht’s!"]
    assert fresh.evaluate('caches.has("another-app")')
    assert not fresh.locator(notice).count()
    assert not errors, errors
    print("Initial load, failed update, notice, two tabs, offline restart and saved edits passed")
    server.shutdown()
