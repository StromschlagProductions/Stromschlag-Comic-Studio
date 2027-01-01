"""Opening captions, unobtrusive reading guides and clean output."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport=dict(width=1180, height=820), has_touch=True)
    p.set_default_timeout(7000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.goto("http://127.0.0.1:3000")
    p.wait_for_function("ready")
    ev = p.evaluate
    ev("""() => {
      clearObjectSelection();
      const speech = balloon(770, 160, "Ist das wirklich schon der letzte Zug?", {width:206});
      const box = caption(160, 100, "LUXOR");
      // Start below the usual row tolerance but above the balloon midpoint.
      box.y = speech.y - 0.15 * measure(speech).h + measure(box).h / 2;
      pg().items = [speech, box, balloon(400, 440, "Ja.")];
      ui();
    }""")
    before = ev("JSON.stringify(doc)")
    ev('runAction("readingPath")')

    def order():
        return ev("""Array.from(document.querySelectorAll('#vector [data-reading-path] circle'),
            c => c.parentNode.transform.baseVal.getItem(0).matrix.e)""")

    assert order() == [160, 770, 400], order()
    assert ev('JSON.stringify(doc)') == before
    assert ev("""() => {
      const line = document.querySelector('#vector [data-reading-line]');
      const numbers = document.querySelector('#vector [data-reading-path]');
      const text = document.querySelector('#vector text');
      return getComputedStyle(line).opacity === '0.5' &&
        getComputedStyle(numbers).opacity === '1' &&
        (line.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        (text.compareDocumentPosition(numbers) & Node.DOCUMENT_POSITION_FOLLOWING);
    }""")
    # Color is arbitrary. A caption lower down or to the right must wait.
    ev('pg().items[1].fill="#ffffff"; drawVectors()')
    assert order() == [160, 770, 400]
    ev('pg().items[1].y=305; drawVectors()')
    assert order() == [770, 160, 400]
    ev('pg().items[0].x=240; pg().items[1].x=780; pg().items[1].y=150; drawVectors()')
    assert order() == [240, 780, 400]
    # The default spot for number 5 would cover the word NACHTMARKT.
    ev("""() => {
      const box = caption(500, 530, "NACHTMARKT");
      const speech = balloon(500, 600, "Hier entlang!");
      speech.y = box.y + measure(box).h / 2 + 6 + measure(speech).h / 2;
      pg().items.push(box, speech);
      drawVectors();
    }""")

    def badges():
        positions = ev("""Array.from(document.querySelectorAll('#vector [data-reading-path] circle'),
            c => {const m=c.parentNode.transform.baseVal.getItem(0).matrix; return [m.e,m.f]})""")
        assert len(positions) == 5
        assert ev("""() => {
          const points = document.querySelector('#vector [data-reading-line] polyline').points;
          return Array.from(document.querySelectorAll('#vector [data-reading-path] circle'))
            .every((c,i) => {
              const {e:x, f:y} = c.parentNode.transform.baseVal.getItem(0).matrix;
              const p = points.getItem(i);
              if (p.x !== x || p.y !== y || x<22 || y<22 || x>978 || y>H-22) return false;
              return boxes.every((r,j) => {
                if (pg().items[j].hidden) return true;
                const [dx,dy]=guideBounds(r,pg().items[j].angle);
                return Math.hypot(Math.max(0, Math.abs(x-r.x)-dx),
                                  Math.max(0, Math.abs(y-r.y)-dy)) >= 21;
              });
            });
        }""")
        for i, (x, y) in enumerate(positions):
            for u, v in positions[:i]:
                assert (u-x)**2 + (v-y)**2 >= 43**2
        return positions

    original = ev("JSON.stringify(doc)")
    first = badges()
    assert first[4][0] != 500
    ev("drawVectors()")
    assert badges() == first and ev("JSON.stringify(doc)") == original
    # Free text can block the chosen side without acquiring a number itself.
    ev("""([x,y]) => {
        pg().items.push(balloon(x,y,"!",{shape:4,angle:30}));
        drawVectors();
    }""", first[4])
    assert badges()[4] != first[4]
    ev("pg().items[5].hidden=true; drawVectors()")
    assert badges() == first
    ev("pg().items[4].x=measure(pg().items[4]).w/2+5;pg().items[3].x=pg().items[4].x; drawVectors()")
    assert badges()[4][0] > ev("pg().items[4].x")
    assert ev('!sheetVector(0).querySelector("[data-reading-line],[data-reading-path]")')
    ev("drawVectors(true)")
    assert not p.locator('#vector [data-reading-line], #vector [data-reading-path]').count()
    assert not errors, errors
    browser.close()
    print("Opening and lower captions, guide layering and clean export passed")
