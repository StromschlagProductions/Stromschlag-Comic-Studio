"""Read the actual downloads, including cropped PSD layers and ZIP members."""
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from PIL import Image
from playwright.sync_api import sync_playwright
from psd_tools import PSDImage

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 1024, "height": 768}, has_touch=True)
    p.set_default_timeout(30000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_selector("[data-act=editText]")
    ev = p.evaluate

    def open_panels():
        p.tap("#export")
        p.tap("[data-act=panelExport]")
        p.wait_for_function('document.querySelectorAll("#panelTiles canvas").length===3')

    def save(selector, suffix):
        with p.expect_download(timeout=90000) as dl:
            p.tap(selector)
        assert dl.value.suggested_filename.endswith(suffix)
        return Path(dl.value.path())

    p.click("#export")
    with Image.open(save("[data-act=png]", "-1.png")) as page:
        assert page.size == (2480,3508) and abs(page.info["dpi"][0]-300)<0.01
    ev("""() => {
      pi=1;
      const panel=active();
      panel.mask=[[0,0],[1,0],[1,1],[0.45,1]];
      panel.layers=[newLayer(0),{...newLayer(1),visible:false,name:'Skizze'}];
      panel.ink.push({layer:1,color:'#aa4400',opacity:100,points:[[0,0,20],[800,800,20]]});
      pg().panels[2].img=null;
      ui();
    }""")
    before = ev("JSON.stringify(doc)")
    open_panels()
    assert p.get_attribute('[data-panel="1"]', "aria-pressed") == "true"
    assert ev("""[...document.querySelectorAll('#panelTiles canvas')].every(c=>
      Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<0.025)""")
    p.uncheck("#panelFrame")
    p.check("#panelClear")
    image = Image.open(save("#panelPNG","-1-Panel-02.png")).convert("RGBA")
    w,h = image.size
    assert image.getpixel((4,h-5))[3] == 0
    assert image.getpixel((w//2,h//2))[3] == 255
    open_panels()
    p.check("#panelClear")
    p.uncheck("#panelFrame")
    psd = PSDImage.open(save("#panelPSD","-1-Panel-02.psd"))
    names = [l.name for l in psd]
    assert psd.size == (w,h) and psd.topil().getpixel((4,h-5))[3] == 0
    assert "Papier" not in names and "Panelrahmen" not in names
    assert "Panel 2 · Bild" in names and "Panel 1 · Bild" not in names
    assert any(l.name.endswith("Skizze") and not l.visible for l in psd)
    assert sum(n.startswith("Sprechblase") for n in names)==1
    for fmt in ["png","psd"]:
        open_panels()
        p.tap('[data-panel="2"]')
        p.check("#panelAll")
        p.uncheck("#panelLettering")
        p.check("#panelClear")
        p.uncheck("#panelFrame")
        with ZipFile(save("#panel"+fmt.upper(),"-Panels-"+fmt+".zip")) as z:
            assert z.testzip() is None
            assert z.namelist()==["Panel-0"+str(i)+"."+fmt for i in range(1,4)]
            for i, member in enumerate(z.namelist()):
                data = BytesIO(z.read(member))
                if fmt=="png":
                    crop=Image.open(data)
                    assert abs(crop.info["dpi"][1]-300)<0.01
                    if i==2:
                        assert crop.getbbox() is None
                else:
                    crop=PSDImage.open(data)
                    assert all(not l.name.startswith(("Sprechblase","Text","Papier","Panelrahmen")) for l in crop)
                    if i==2:
                        assert crop.topil().getbbox() is None
                if i==1:
                    assert crop.size == image.size
    assert ev("JSON.stringify(doc)") == before and ev("pi===1 && page===0")
    assert not errors, errors
    print("Page PNG metadata, angled panel clipping, transparent PSD, ZIPs and layers passed")
