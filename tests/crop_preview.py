"""Check the outside-only drag overlay, viewport bounds, exports and gesture cleanup."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 1280, "height": 850}, has_touch=True, device_scale_factor=2)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_selector("[data-act=editText]")
    ev = p.evaluate
    p.click('nav [data-act="tool:Bilder"]')
    ev("""() => {
        pg().items = [];
        draw();
        window.scrollSize = () => [$("#view").scrollWidth, $("#view").scrollHeight];
        window.previewAlpha = (x,y) => {
            const c=$("#cropPreview"), r=c.getBoundingClientRect(), sheet=canvas.getBoundingClientRect();
            const u=(sheet.left-r.left+sheet.width*x/1000)*c.width/r.width;
            const v=(sheet.top-r.top+sheet.width*y/1000)*c.height/r.height;
            return c.getContext("2d").getImageData(u,v,1,1).data[3];
        };
    }""")
    box = p.locator("#paper").bounding_box()
    x = box["x"] + box["width"] * .5
    y = box["y"] + box["width"] * .3
    # Drag and drop a wide image as a file, with an easily sampled solid fill.
    ev("""([x,y])=>{
        const tile=document.createElement("canvas");
        tile.width=900; tile.height=300;
        const c=tile.getContext("2d");
        c.fillStyle="#d05035"; c.fillRect(0,0,tile.width,tile.height);
        return new Promise(resolve=>tile.toBlob(blob=>{
          const dataTransfer=new DataTransfer();
          dataTransfer.items.add(new File([blob],"wide.png",{type:"image/png"}));
          canvas.dispatchEvent(new DragEvent("drop",{dataTransfer,clientX:x,clientY:y}));
          resolve();
        }));
    }""", [x,y])
    p.wait_for_function('active().img.startsWith("image")')
    before = ev("scrollSize()")
    p.mouse.move(x, y)
    p.mouse.down()
    assert not ev('!!$("#cropPreview")')
    p.mouse.move(x+18, y+5, steps=3)
    assert ev('getComputedStyle($("#cropPreview")).opacity === "0.35"')
    assert ev("previewAlpha(500,300)===0 && previewAlpha(-60,300)===255 && previewAlpha(1060,300)===255")
    assert ev("previewAlpha(500,780)===0")
    assert ev("scrollSize()") == before
    # Export during and after a drag. The dimmed area is never part of the artwork.
    def export_png():
        with p.expect_download(timeout=30000) as download:
            ev("exportPNG()")
        return Path(download.value.path()).read_bytes()

    during = export_png()
    assert ev('!!$("#cropPreview")')
    p.mouse.up()
    assert not ev('!!$("#cropPreview")')
    assert during == export_png()
    assert ev("active().dx>0")
    p.click("#undo")
    assert ev("active().dx===0")
    ev("active().mask=[[0,0],[1,0],[1,1],[0.4,1]];draw()")
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x-15, y)
    assert ev("previewAlpha(100,610)===255 && previewAlpha(500,610)===0")
    ev('window.dispatchEvent(new Event("blur"))')
    assert ev('!drag && !$("#cropPreview")')
    p.mouse.up()
    ev('delete active().mask;active().scale=135;draw()')
    session = p.context.new_cdp_session(p)

    def touch(kind, *points):
        session.send('Input.dispatchTouchEvent', {
            'type':'touch' + kind,
            'touchPoints':[dict(id=i+1,x=u,y=v,force=.7) for i,(u,v) in enumerate(points)]
        })

    original = ev("JSON.stringify(doc)")
    touch("Start",(x,y))
    touch("Move",(x+35,y+20))
    assert ev("previewAlpha(500,10)===255 && previewAlpha(500,300)===0")
    touch("Start",(x+35,y+20),(x-35,y-20))
    assert ev('!$("#cropPreview") && !drag')
    touch("End")
    assert original == ev("JSON.stringify(doc)")
    assert not errors, errors
    print("Photo drag, outside-only clipping, undo, diagonal edges and pinch cancellation passed")
