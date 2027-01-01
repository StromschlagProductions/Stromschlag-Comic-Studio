// Per-occurrence choices keep the original Unicode text. The offsets match the
// DOM editor. A glyph ID belongs to one font file and one particular cut.
function validGlyphs(list, text, count) {
  if (!Array.isArray(list) || list.length > text.length) return false;
  const boundaries = new Map();
  let at = 0;
  for (const c of fxChars(text)) {
    boundaries.set(at, c);
    at += c.length;
  }
  return list.every(
    (g, i) =>
      g &&
      typeof g.char === "string" &&
      g.char.trim() &&
      boundaries.get(g.at) === g.char &&
      (!i || list[i - 1].at < g.at) &&
      Number.isInteger(g.kern) &&
      Math.abs(g.kern) <= 500 &&
      (g.font === undefined
        ? g.id === undefined && g.cut === undefined
        : Number.isInteger(g.font) &&
          g.font >= 0 &&
          g.font < count &&
          Number.isInteger(g.cut) &&
          g.cut >= 0 &&
          g.cut < 4 &&
          Number.isInteger(g.id) &&
          g.id > 0 &&
          g.id < 65536),
  );
}
function moveGlyphs(b, text, start, end, delta) {
  if (!b.glyphs) return;
  const moved = [];
  for (const g of b.glyphs) {
    if (g.at < end && g.at + g.char.length > start) continue;
    const at = g.at >= end ? g.at + delta : g.at;
    if (text.slice(at, at + g.char.length) !== g.char) continue;
    const kern = at > 0 && text[at - 1] === b.text[g.at - 1] ? g.kern : 0;
    if (kern || g.font !== undefined) moved.push({ ...g, at, kern });
  }
  // Combining marks and ZWJ sequences can change a grapheme across the edit.
  const starts = new Map();
  let at = 0;
  for (const c of fxChars(text)) {
    starts.set(at, c);
    at += c.length;
  }
  b.glyphs = moved.filter((g) => starts.get(g.at) === g.char);
  if (!b.glyphs.length) delete b.glyphs;
}
function glyphStyle(b, at, font) {
  const row = b.mix ? mixAssignments(b)[at] : null;
  const style = mixFace(
    b,
    font == null || font === row?.font
      ? row
      : b.mix?.rows.find((r) => r.font === font),
  );
  const mark = b.fx ? {} : textRuns(b, at, at + 1)[0] || {};
  return {
    ...style,
    bold: mark.bold ?? style.bold,
    italic: mark.italic ?? style.italic,
    color: mark.color ?? style.color,
    font: font ?? style.font,
  };
}
function pinnedGlyph(b, g) {
  if (g.font == null) return;
  const style = { ...glyphStyle(b, g.at, g.font), ...cutFlags(g.cut) };
  const font = outlineFont(style);
  if (!font || g.id >= font.glyphs.length) return;
  const glyph = font.glyphs.get(g.id);
  if (!Number.isFinite(glyph.advanceWidth)) return;
  const { size } = typeStyle(style);
  const advance = (glyph.advanceWidth * size) / font.unitsPerEm;
  return {
    glyph,
    font,
    size,
    color: style.color,
    advance,
    width: advance + (style.tracking || 0) + (profile(g.font).tracking || 0),
  };
}
// Measure each ordinary run with browser shaping. Only explicit boundaries
// split a run. Negative spacing is never carried onto a new line.
function glyphLine(b, text, start, measureRun, pins) {
  const pieces = [];
  let x = 0,
    from = start;
  const end = start + text.length,
    em = typeStyle(b).size;
  function flush(stop) {
    if (stop <= from) return;
    const s = text.slice(from - start, stop - start);
    // An isolated SVG text node can collapse leading spaces even with white-space:pre.
    const leading = s.match(/^ +/)?.[0] || "";
    const visible = s.slice(leading.length).replace(/ +$/, "");
    if (visible)
      pieces.push({
        x: x + (leading ? measureRun(leading, from) : 0),
        s: visible,
        from: from + leading.length,
      });
    x += measureRun(s, from);
    from = stop;
  }
  for (const g of b.glyphs) {
    if (g.at < start) continue;
    if (g.at >= end) break;
    const pin = pins ? pins.get(g.at) : pinnedGlyph(b, g);
    if (!pin && (!g.kern || g.at === start)) continue;
    // Preserve the font's native pair adjustment when adding manual kerning.
    const left = text.slice(from - start, g.at - start);
    if (left && !pin) {
      const prev = fxChars(left).at(-1),
        offset = g.at - prev.length;
      x +=
        measureRun(prev + g.char, offset) -
        measureRun(prev, offset) -
        measureRun(g.char, g.at);
    }
    flush(g.at);
    if (g.at !== start) x += (g.kern * em) / 1000;
    if (pin) {
      pieces.push({ x, pin, g });
      x += pin.width;
      from = g.at + g.char.length;
    }
  }
  flush(end);
  return { width: x, pieces };
}
function detailedLine(b, line, tx, y, burst, baseY, stroke) {
  const left = tx - (line.width * b.align) / 2;
  const transform = burst
    ? ' stroke="' +
      esc(b.fill) +
      '" stroke-width="' +
      stroke +
      '" transform="translate(' +
      tx +
      " " +
      baseY +
      ") scale(1.35) translate(" +
      -tx +
      " " +
      -y +
      ')"'
    : "";
  return (
    '<g text-anchor="start"' +
    transform +
    ">" +
    line.pieces
      .map(({ x, pin, g, s, from }) => {
        if (pin)
          return (
            '<path data-glyph="' +
            g.id +
            '" fill="' +
            esc(pin.color) +
            '" d="' +
            pin.glyph.getPath(left + x, y, pin.size).toPathData(4) +
            '"/>'
          );
        return (
          '<text x="' +
          (left + x) +
          '" y="' +
          y +
          '">' +
          markedText(b, s, from, true) +
          "</text>"
        );
      })
      .join("") +
    "</g>"
  );
}
// Keep the actual character in the editable DOM for selection, copy and undo.
function glyphEditorHTML(b, text, start) {
  const end = start + text.length,
    em = typeStyle(b).size;
  let from = start,
    html = "";
  const normal = (to) =>
    ordinaryText(b, text.slice(from - start, to - start), from);
  for (const g of b.glyphs) {
    if (g.at < start || g.at >= end) continue;
    html += normal(g.at);
    const pin = pinnedGlyph(b, g);
    let css =
      "margin-left:" + (g.at === start ? 0 : (g.kern * em) / 1000) + "px;";
    if (pin) {
      const d = pin.glyph.getPath(0, pin.size, pin.size).toPathData(4);
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        (pin.advance + pin.size) +
        '" height="' +
        pin.size * 1.5 +
        '" viewBox="' +
        [-pin.size * 0.5, 0, pin.advance + pin.size, pin.size * 1.5].join(" ") +
        '"><path fill="' +
        pin.color +
        '" d="' +
        d +
        '"/></svg>';
      css +=
        "display:inline-block;position:relative;vertical-align:baseline;line-height:inherit;width:" +
        pin.width +
        "px;color:transparent;caret-color:" +
        pin.color +
        ";--glyph-image:url(data:image/svg+xml," +
        encodeURIComponent(svg) +
        ");--glyph-size:" +
        pin.size +
        "px";
    }
    from = g.at;
    html +=
      "<span " +
      (pin ? 'class="fixedGlyph"' : "") +
      ' style="' +
      esc(css) +
      '">' +
      (pin ? esc(g.char) : normal(g.at + g.char.length)) +
      "</span>";
    from += g.char.length;
  }
  return html + normal(end);
}
function glyphFaceFor(style) {
  // A missing cut may be synthesized by the browser. Always identify the
  // actual file when displaying or saving an outline.
  const cuts = [...new Set([cutIndex(style), 0, 1, 2, 3])];
  for (let cut of cuts) {
    if (style.font < 3) cut = 0;
    const font = outlineFont({ ...style, ...cutFlags(cut) });
    if (font) return { font, cut };
  }
}
// Single substitutions include lookups referenced by contextual rules. Type
// 3 provides alternate sets. Some fonts only name their extra drawings.
function coverageAt(coverage, id) {
  if (!coverage) return -1;
  if (coverage.format === 1) return coverage.glyphs.indexOf(id);
  const range = coverage.ranges?.find((r) => id >= r.start && id <= r.end);
  return range ? range.index + id - range.start : -1;
}
const glyphNames = new WeakMap();
function glyphAlternates(font, char) {
  const first = font.charToGlyphIndex(char);
  if (!first || Array.from(char).length !== 1) return [];
  const found = new Set([first]);
  function add(id) {
    if (id > 0 && id < font.glyphs.length) found.add(id);
  }
  for (const lookup of font.tables.gsub?.lookups || []) {
    for (const raw of lookup.subtables || []) {
      const table = raw?.extension || raw;
      const index = coverageAt(table?.coverage, first);
      if (index < 0) continue;
      if (table.deltaGlyphId != null) add((first + table.deltaGlyphId) & 65535);
      if (table.substitute) add(table.substitute[index]);
      for (const alt of table.alternateSets?.[index] || []) add(alt);
    }
  }
  const name = font.glyphs.get(first).name;
  if (name) {
    if (!glyphNames.has(font)) {
      const map = new Map();
      for (let i = 1; i < font.glyphs.length; i++) {
        const n = font.glyphNames?.names?.[i] ?? font.glyphs.get(i).name;
        if (!n?.includes(".")) continue;
        const base = n.split(".")[0];
        if (!map.has(base)) map.set(base, []);
        map.get(base).push(i);
      }
      glyphNames.set(font, map);
    }
    for (const id of glyphNames.get(font).get(name) || []) add(id);
  }
  return [...found];
}
function capHeight(style) {
  const c = document.createElement("canvas").getContext("2d");
  c.font =
    (style.italic ? "italic " : "") +
    (style.bold ? "700 " : "") +
    "200px " +
    family(style.font);
  const samples = Array.from("HEIMNT", (ch) => {
    const t = c.measureText(ch);
    return t.actualBoundingBoxAscent + t.actualBoundingBoxDescent;
  })
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  return (
    ((samples[Math.floor(samples.length / 2)] || 140) *
      (profile(style.font).scale || 100)) /
    100
  );
}
function letteringAdvice(b, r) {
  if (b.shape >= 4 || !b.text.trim()) return [];
  const notes = [],
    lines = r.lines.filter((s) => s.trim());
  if (
    lines.length >= 3 &&
    !b.erupt &&
    /^\S{1,4}$/u.test(lines.at(-1)) &&
    !b.text
      .trimEnd()
      .split("\n")
      .at(-1)
      .match(/^\S{1,4}$/u)
  )
    notes.push("Kurze Schlusszeile · anderen Umbruch ausprobieren");
  if (lines.length >= 3 && b.align === 1 && [0, 2].includes(b.shape)) {
    const widths = r.lineWidths;
    if (widths[0] > 1.24 * widths[1] || widths.at(-1) > 1.24 * widths.at(-2))
      notes.push("Für eine runde Blase die mittleren Zeilen breiter setzen");
  }
  if (lines.length > 1 && r.lh < r.size * 0.91)
    notes.push("Enger Zeilenabstand · auf Berührungen prüfen");
  if (
    (b.lettering && b.marginPct < 55) ||
    (!b.lettering && b.padding < r.size * 0.36)
  )
    notes.push("Wenig Luft zum Blasenrand · Innenabstand prüfen");
  if (b.text.trim().split(/\s+/).length > 30)
    notes.push("Langer Dialog · auf zwei verbundene Blasen verteilen?");
  return notes;
}

function applyGlyphDraft(b, draft) {
  b.text = draft.text;
  for (const key of ["glyphs", "marks"]) {
    if (draft[key]) b[key] = draft[key];
    else delete b[key];
  }
}
function editGlyphs(at = 0) {
  const b = item();
  if (!editableObject(b)) return;
  if (!inline.hidden) inline.blur();
  openGlyphs(b, at, (draft) => {
    save();
    applyGlyphDraft(b, draft);
    snapDock(b);
    if (b.tailMode === 5) offPanel(b);
    ui();
    persist();
  });
}
function glyphTile(g) {
  const path = g.getPath(0, 0, 100);
  const { x1, x2, y1, y2 } = path.getBoundingBox();
  const side = Math.max(95, x2 - x1 + 14, y2 - y1 + 14);
  return (
    '<svg aria-hidden="true" viewBox="' +
    [(x1 + x2 - side) / 2, (y1 + y2 - side) / 2, side, side].join(" ") +
    '"><path fill="currentColor" d="' +
    path.toPathData(3) +
    '"/></svg>'
  );
}
function openGlyphs(source, position, apply) {
  const b = structuredClone(source);
  const box = document.createElement("dialog");
  box.className = "fontMixer glyphWindow";
  box.setAttribute("aria-label", "Glyphen und Kerning");
  box.innerHTML = `
 <div class="row fontTitle"><h2>Glyphen${apply ? " &amp; Kerning" : ""}</h2><button id="glMax"></button><button id="glClose" title="Schließen">${icon("x")}</button></div>
 <div id="glMain">
 <div id="glWork">
 <div id="glSample"></div>
 <div id="glChars" aria-label="Buchstabe auswählen"></div>
 <div id="glKernLine"><label for="glKern">Abstand vor dem Zeichen</label><output id="glAmount"></output>
 <input type="range" min="-500" max="500" step="5" id="glKern">
 <button class="border" id="glZero">Null</button></div>
 </div>
 <div id="glBrowse">
 <div id="glTools"><button id="glVariants">Varianten</button><button id="glAll">Alle Glyphen</button>
 <span id="glCompare">Schrift vergleichen</span><select id="glFont" aria-label="Schriftfamilie"></select>
 <input id="glFind" type="search" aria-label="Glyphen suchen" placeholder="Zeichen, Name, U+…"></div>
 <div id="glGrid"></div>
 </div></div>
 <div class="fontActions" id="glFoot"><span id="glInfo" role="status"></span>
 <button id="glAuto" class="border">Automatisch</button>
 <button id="glPin" class="border">Form zuweisen</button>
 <button id="glInsert" class="border">Dahinter einfügen</button>
 <button id="glApply" class="yellow">Übernehmen</button>
 <div class="mxResize" title="Fenstergröße ändern"></div></div>`;
  document.body.append(box);
  const el = (id) => box.querySelector("#gl" + id);
  box.onclose = () => box.remove();
  box.showModal();
  floatingWindow(
    "studio.glyphs.v1",
    box.querySelector(".fontTitle"),
    el("Max"),
    box.querySelector(".mxResize"),
    box,
  );
  const selector = el("Font"),
    search = el("Find"),
    grid = el("Grid"),
    strip = el("Chars"),
    info = el("Info"),
    slider = el("Kern");
  for (const id of fontIdsInOrder()) selector.add(new Option(fonts[id], id));
  selector.value = source.font;
  let at = 0,
    char = "",
    current,
    all = !apply,
    pageIndex = 0,
    selectedTile;
  const choice = () => b.glyphs?.find((g) => g.at === at);
  function update(g) {
    const list = (b.glyphs || []).filter((v) => v.at !== at);
    if (g.font != null || g.kern) list.push({ at, char, kern: 0, ...g });
    if (list.length) b.glyphs = list.sort((a, c) => a.at - c.at);
    else delete b.glyphs;
  }
  function preview() {
    if (!apply) return;
    const copy = {
      ...b,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      tailMode: 2,
      tx2: undefined,
      link: null,
      dock: 0,
      angle: 0,
    };
    const r = measure(copy),
      w = r.w + 36,
      h = r.h + 36;
    el("Sample").innerHTML =
      '<svg viewBox="' +
      [-w / 2, -h / 2, w, h].join(" ") +
      '">' +
      letterSVG(copy, null, true, r) +
      "</svg>";
    el("Amount").textContent =
      (+slider.value > 0 ? "+" : "") + +slider.value / 10 + " % Geviert";
    el("Auto").disabled = choice()?.font == null;
    el("Zero").disabled = !+slider.value;
    for (const btn of strip.querySelectorAll("button")) {
      btn.setAttribute("aria-pressed", +btn.dataset.at === at);
      btn.classList.toggle(
        "pinned",
        !!b.glyphs?.some((g) => g.at === +btn.dataset.at),
      );
    }
  }
  function select(pos) {
    let i = 0,
      buttons = [];
    for (const c of fxChars(b.text)) {
      if (c.trim()) {
        const button = document.createElement("button");
        button.dataset.at = i;
        button.textContent = c;
        buttons.push(button);
      } else buttons.push(document.createTextNode(" "));
      i += c.length;
    }
    strip.replaceChildren(...buttons);
    current =
      Array.from(strip.children).find(
        (button) => +button.dataset.at + button.textContent.length > pos,
      ) || strip.lastElementChild;
    at = +(current?.dataset.at || 0);
    char = current?.textContent || "";
    current?.scrollIntoView({ block: "nearest", inline: "center" });
    slider.value = choice()?.kern || 0;
    slider.disabled = !at || !b.text[at - 1]?.trim();
    el("KernLine").hidden = !current;
    if (!current) all = true;
    selector.value = choice()?.font ?? glyphStyle(b, at).font;
    search.value = "";
    pageIndex = 0;
    preview();
    render();
  }
  function render() {
    grid.replaceChildren();
    el("Work").hidden = !apply;
    el("Main").classList.toggle("catalog", !apply);
    el("Variants").hidden = !current;
    el("Variants").setAttribute("aria-pressed", !all);
    el("Variants").textContent = "Varianten · " + char;
    el("All").setAttribute("aria-pressed", all);
    search.hidden = !all;
    el("Compare").hidden = all;
    el("Pin").hidden = true;
    el("Apply").hidden = !apply;
    el("Insert").hidden = true;
    el("Auto").hidden = !current;
    selectedTile = null;
    info.textContent = apply
      ? all
        ? "Glyphe wählen, dann zuweisen oder einfügen."
        : "Wähle im Text ein Zeichen und dann seine Form."
      : "Zeichen mit Unicode per Klick kopieren.";
    const ids = all
      ? [+selector.value]
      : [
          ...new Set([
            glyphStyle(b, at).font,
            ...objectFonts(b),
            +selector.value,
          ]),
        ];
    for (const id of ids) {
      const face = glyphFaceFor(glyphStyle(b, at, id));
      const heading = document.createElement("h3");
      heading.textContent =
        fonts[id] + (face ? " · " + cutNames[face.cut] : "");
      grid.append(heading);
      if (!face) {
        heading.textContent +=
          " · Für Einzelglyphen bitte OTF oder TTF importieren.";
        continue;
      }
      const { font, cut } = face;
      let matches;
      if (all) {
        const q = search.value.trim();
        matches = [];
        for (let index = 1; index < font.glyphs.length; index++) {
          if (q) {
            const glyph = font.glyphs.get(index);
            if (
              !glyph.name?.toLowerCase().includes(q.toLowerCase()) &&
              !glyph.unicodes.some(
                (u) =>
                  (u <= 0x10ffff && String.fromCodePoint(u) === q) ||
                  code(u) === q.toUpperCase(),
              ) &&
              String(index) !== q
            )
              continue;
          }
          matches.push(index);
        }
      } else matches = glyphAlternates(font, char);
      if (!matches.length) {
        heading.textContent += " · Keine Treffer";
        continue;
      }
      if (!all && matches.length === 1)
        heading.textContent += " · Nur Grundform";
      const list = document.createElement("div");
      list.className = "glTiles";
      grid.append(list);
      const limit = 72;
      for (const index of matches.slice(
        pageIndex * limit,
        (pageIndex + 1) * limit,
      )) {
        const glyph = font.glyphs.get(index),
          u = glyph.unicode;
        const btn = document.createElement("button");
        btn.dataset.fontId = id;
        btn.dataset.gid = index;
        const name = glyph.name || "ID " + index;
        btn.title =
          fonts[id] +
          " · " +
          name +
          " · " +
          (u != null ? code(u) : "ohne Unicode");
        btn.setAttribute("aria-label", btn.title);
        btn.setAttribute(
          "aria-pressed",
          choice()?.font === id &&
            choice().id === index &&
            choice().cut === cut,
        );
        btn.innerHTML = glyphTile(glyph) + "<small>" + esc(name) + "</small>";
        btn.onclick = async () => {
          const symbol =
            u != null && u >= 32 && u <= 0x10ffff
              ? String.fromCodePoint(u)
              : "";
          if (!apply) {
            info.textContent = btn.title;
            if (symbol)
              try {
                await navigator.clipboard.writeText(symbol);
                info.textContent = symbol + " kopiert";
              } catch {
                info.textContent = "Zum Kopieren · " + symbol;
              }
            return;
          }
          selectedTile = { symbol, font: id, cut, id: index };
          el("Insert").hidden = !all || !symbol.trim();
          el("Pin").hidden = !all || !current;
          el("Insert").textContent = current ? "Dahinter einfügen" : "Einfügen";
          for (const tile of grid.querySelectorAll("[data-gid]"))
            tile.setAttribute("aria-pressed", tile === btn);
          if (current && !all) {
            update({ font: id, cut, id: index, kern: +slider.value });
            preview();
          }
          info.textContent =
            current && !all
              ? "Form für „" + char + "“ · " + btn.title
              : btn.title;
        };
        list.append(btn);
      }
      if (matches.length > limit) {
        const pages = document.createElement("div");
        pages.className = "glPages";
        for (const d of [-1, 1]) {
          const btn = document.createElement("button");
          btn.className = "border";
          btn.textContent = d < 0 ? "Zurück" : "Weiter";
          btn.disabled =
            d < 0 ? pageIndex === 0 : (pageIndex + 1) * limit >= matches.length;
          btn.onclick = () => {
            pageIndex += d;
            render();
          };
          pages.append(btn);
        }
        pages.firstElementChild.after(
          " " +
            (pageIndex + 1) +
            " / " +
            Math.ceil(matches.length / limit) +
            " ",
        );
        grid.append(pages);
      }
    }
    grid.scrollTop = 0;
  }
  function code(u) {
    return "U+" + u.toString(16).padStart(4, "0").toUpperCase();
  }
  strip.onclick = (e) => {
    if (e.target.dataset.at != null) select(+e.target.dataset.at);
  };
  el("Variants").onclick = () => {
    all = false;
    pageIndex = 0;
    render();
  };
  el("All").onclick = () => {
    all = true;
    pageIndex = 0;
    render();
  };
  search.oninput = selector.onchange = () => {
    pageIndex = 0;
    render();
  };
  slider.oninput = () => {
    update({ ...choice(), kern: +slider.value });
    preview();
  };
  el("Zero").onclick = () => {
    slider.value = 0;
    slider.oninput();
  };
  el("Auto").onclick = () => {
    update({ kern: +slider.value });
    preview();
    render();
  };
  el("Pin").onclick = () => {
    const { font, cut, id } = selectedTile;
    update({ font, cut, id, kern: +slider.value });
    preview();
    info.textContent = "Form zugewiesen · der Text bleibt „" + char + "“";
  };
  el("Insert").onclick = () => {
    const { symbol, font, cut, id } = selectedTile;
    const pos = at + char.length,
      text = b.text.slice(0, pos) + symbol + b.text.slice(pos);
    shiftMarks(b, text, [pos, pos]);
    b.text = text;
    at = pos;
    char = symbol;
    update({ font, cut, id });
    all = false;
    select(pos);
  };
  el("Close").onclick = () => box.close();
  el("Apply").onclick = () => {
    if (!validGlyphs(b.glyphs || [], b.text, fonts.length)) {
      info.textContent =
        "Diese Zeichenkombination lässt sich nicht einzeln setzen.";
      return;
    }
    box.close();
    if (
      b.text !== source.text ||
      JSON.stringify(b.glyphs) !== JSON.stringify(source.glyphs)
    )
      apply(b);
  };
  select(position);
}
