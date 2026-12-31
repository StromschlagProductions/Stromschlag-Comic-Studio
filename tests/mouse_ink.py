"""Mouse line quality, coalescing, opacity, stroke replay and portable projects."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width":1440,"height":1080})
    p.set_default_timeout(12000)
    errors = []
    p.on("pageerror",lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_selector("[data-act=editText]")
    ev=p.evaluate
    p.click('nav [data-act="tool:Zeichnen"]')
    assert ev('pen.mouseSmooth===45 && pen.size===4 && pen.smooth===0')
    # Feed the exact same mouse track in different browser event batches.
    ev("""() => {
        doc={name:'Ink',pages:[blank()]};switchPage(0);mode='Zeichnen';ui();
        window.traceMouse=(points,batch=1)=>{
            const r=canvas.getBoundingClientRect();
            const event=(type,[x,y])=>new PointerEvent(type,{pointerType:"mouse",pointerId:1,button:0,buttons:type==="pointerup"?0:1,clientX:r.left+x,clientY:r.top+y});
            canvas.dispatchEvent(event("pointerdown",points[0]));
            for(let i=1;i<points.length;i+=batch){
                const samples=points.slice(i,i+batch).map(pt=>event("pointermove",pt));
                const e=samples.at(-1);
                if(batch>1)e.getCoalescedEvents=()=>samples;
                canvas.dispatchEvent(e);
            }
            canvas.dispatchEvent(event("pointerup",points.at(-1)));
            return active().ink.at(-1);
        };
        window.track=Array.from({length:101},(_,i)=>[80+i*3,200-5*Math.round(i/5)]);
        window.screenPoints=s=>{
            const [x,y,z]=transform(active(),rects()[0]),k=canvas.getBoundingClientRect().width/1000;
            return s.points.map(([u,v])=>[(u*z+x)*k,(v*z+y)*k]);
        };
        window.rms=points=>Math.sqrt(points.reduce((sum,[x,y])=>sum+(y-200+(x-80)/3)**2,0)/points.length);
        window.layerImage=()=>liveSurfaces.get(0).toDataURL();
    }""")
    raw=ev('rms(track)')
    smooth=ev('pen.size=11;window.firstLine=traceMouse(track);rms(screenPoints(firstLine))')
    assert smooth<raw*.35,(raw,smooth)
    assert ev('JSON.stringify(firstLine.points)===JSON.stringify(traceMouse(track,7).points)')
    assert ev('screenPoints(firstLine).every(([x,y],i,a)=>i&&i<a.length-1||Math.hypot(x-track[i?100:0][0],y-track[i?100:0][1])<.001)')
    assert ev('screenPoints(traceMouse([[100,240],[230,240],[230,320]])).some(([x,y])=>Math.hypot(x-230,y-240)<3)')
    # Partial opacity must be uniform and not compound along a single line.
    ev('pen.opacity=40;traceMouse(Array.from({length:251},(_,i)=>[80+i,365]))')
    alpha=ev("""() => {
        const c=liveSurfaces.get(0),[x,y,w,h]=rects()[0],k=canvas.getBoundingClientRect().width/1000;
        const alpha=px=>c.getContext("2d").getImageData((px/k-x)*c.width/w,(365/k-y)*c.height/h,1,1).data[3];
        return [alpha(90),alpha(180),alpha(310)]
    }""")
    assert all(abs(n-102)<=1 for n in alpha),alpha
    ev('pen.opacity=100;traceMouse([[400,200]]);traceMouse([[440,220],[500,260],[440,260],[500,220]])')
    assert ev('window.lastInk=layerImage();draw();lastInk===layerImage()')
    p.click('nav [data-act="tool:Radierer"]')
    ev('traceMouse([[170,345],[170,380]])')
    assert ev('lastInk!==layerImage()')
    p.click('#undo')
    assert ev('lastInk===layerImage()')
    p.click('nav [data-act="tool:Zeichnen"]')
    p.locator('#mouseSmooth').press('End')
    assert ev('pen.mouseSmooth===100 && pen.smooth===0')
    with p.expect_download() as save:
        ev('exportProject()')
    path=Path(tmp)/'ink.comic'
    save.value.save_as(path)
    ev('window.prevBook=currentBook.id')
    p.set_input_files('#projectFile',path)
    p.wait_for_function('!projectBusy && currentBook.id!==prevBook')
    p.click('nav [data-act="tool:Zeichnen"]')
    assert ev('active().ink[0].mouseCurve && lastInk===layerImage()')
    p.reload()
    p.wait_for_selector('#pages button')
    assert ev('pen.mouseSmooth===100 && pen.smooth===0')
    assert not errors,errors
    print('Mouse input, corners, endpoints, opacity, erasure, reload, project replay and slider passed',raw,smooth)
