// Index placed text, never the source script. Use page + object indices so
// opening, filtering and restoring snapshots cannot change the layer order.
function letterEntries() {
  const roles = new Map((doc.script || []).map((c) => [c.id, c.role]));
  return doc.pages.flatMap((p, i) => {
    const frames = rects(p);
    return p.items
      .map((b, j) => {
        const panel = frames.findIndex((r) => inPanel(r, b.x, b.y));
        return {
          i,
          j,
          key: i + "-" + j,
          b,
          panel,
          role: roles.get(b.cue) || "",
          kind: b.fx
            ? "Effekt"
            : b.shape === 5
              ? "Caption"
              : b.shape === 4
                ? "Text"
                : "Sprechblase",
        };
      })
      .sort((a, b) => a.panel - b.panel || a.b.y - b.b.y || a.b.x - b.b.x);
  });
}
function letterMatches(text, query, strict, whole) {
  if (!query) return [];
  // The search term is literal. Treat German letters and accents as word characters.
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = whole
    ? "(?<![\\p{L}\\p{M}\\p{N}_])" + escaped + "(?![\\p{L}\\p{M}\\p{N}_])"
    : escaped;
  return Array.from(
    text.matchAll(new RegExp(pattern, strict ? "gu" : "giu")),
    (m) => [m.index, m.index + m[0].length],
  );
}
function replaceLetterText(b, hits, value) {
  // Work backwards so later replacements never change the remaining offsets.
  for (let n = hits.length - 1; n >= 0; n--) {
    const [start, end] = hits[n];
    const next = b.text.slice(0, start) + value + b.text.slice(end);
    shiftMarks(b, next, [start, end]);
    b.text = next;
  }
}
function letterWarnings(b, r) {
  const notes = [];
  if (!b.text.trim()) notes.push("Ohne Text");
  const [dx, dy] = guideBounds(r, b.angle);
  if (b.x - dx < 0 || b.y - dy < 0 || b.x + dx > 1000 || b.y + dy > H)
    notes.push("Über Seitenrand");
  if (
    (b.fixedFrame || b.sideFrame) &&
    ((b.minW && r.w > b.minW + 0.1) || (b.minH && r.h > b.minH + 0.1))
  )
    notes.push("Rahmen wächst");
  notes.push(...letteringAdvice(b, r));
  if (b.glyphs || b.mix || b.font < 3 || b.font >= 6) {
    for (const finding of fontFindings(b)) {
      if (finding.includes("Schnitt ") || finding.includes("fehlende Zeichen"))
        notes.push(finding);
    }
  }
  return notes;
}
function openLetterDesk() {
  const initialPage = page,
    initialSelection = new Set(selectionIndices());
  const options = (ids) =>
    ids
      .map((i) => '<option value="' + i + '">' + esc(fonts[i]) + "</option>")
      .join("");
  const allFonts = options(fontIdsInOrder());
  const actions = (id, label, glyph) =>
    '<button type="button" id="' +
    id +
    '" title="' +
    label +
    '" aria-label="' +
    label +
    '">' +
    icon(glyph) +
    "</button>";
  const pageList = doc.pages
    .map((_, i) => '<option value="' + i + '">Seite ' + (i + 1) + "</option>")
    .join("");
  dialog(
    "Lettering-Editor",
    `
 <div id="leBody" data-pane="edit">
 <div id="leTabs"><button data-pane="list">Texte</button><button data-pane="page">Seite</button><button data-pane="edit">Bearbeiten</button></div>
 <div id="leLeft">
 <div class="leFilters">
 <input id="leFind" type="search" placeholder="Text suchen …" aria-label="Text suchen">
 <div class="lePair"><select id="leScope" aria-label="Umfang"><option value="all">Alle Seiten</option>${initialSelection.size ? '<option value="selection">Auswahl</option>' : ""}${pageList}</select>
 <select id="leKind" aria-label="Textart"><option value="">Alle Arten</option><option>Sprechblase</option><option>Caption</option><option>Text</option><option>Effekt</option></select></div>
 <select id="leRole" aria-label="Rolle" hidden></select>
 <div class="leLine"><span id="leCount"></span><button id="leReset">Zurücksetzen</button></div>
 </div>
 <div id="leList"></div>
 </div>
 <div id="leCenter">
 <div class="leLine"><strong id="lePage"></strong><button id="leZoom" class="border">Detail</button></div>
 <div id="leStage"><div id="lePaper"><canvas></canvas></div></div>
 <div class="leLine" id="leCaption"></div>
 </div>
 <div id="leRight">
 <div id="leModes"><button data-mode="edit">Text</button><button data-mode="replace">Ersetzen</button><button data-mode="font">Schriftwechsel</button></div>
 <div id="leFields">
 <div id="leEdit">
 <div class="leLine"><strong id="leObject"></strong><span id="leWords"></span></div>
 <textarea id="leText" spellcheck="true" placeholder="Text eingeben …" aria-label="Text des Objekts"></textarea>
 <div id="leMarks">
 <button data-mark="bold" title="Fett" aria-label="Fett">${icon("bold")}</button>
 <button data-mark="italic" title="Kursiv" aria-label="Kursiv">${icon("italic")}</button>
 <input id="leColor" type="color" aria-label="Textfarbe">
 <button data-mark="clear" title="Wortformatierung entfernen" aria-label="Wortformatierung entfernen">${icon("rotate-ccw")}</button>
 <span id="leRange"></span>
 </div>
 <div class="leLine"><button id="leGlyphs">Glyphen &amp; Kerning</button><button id="leMixer">Font-Mixer</button></div>
 <div class="leLine">${actions("lePreviousFont", "Vorherige Schrift", "chevron-left")}<select id="leFont" aria-label="Schriftfamilie">${allFonts}</select>${actions("leNextFont", "Nächste Schrift", "chevron-right")}</div>
 <div class="lePair">
 ${[
   ["size", "Größe · pt", 5, 120, 0.5],
   ["leading", "Zeilenabstand · %", 60, 200, 1],
   ["tracking", "Laufweite", -5, 15, 1],
   ["words", "Wortabstand", -10, 25, 1],
 ]
   .map(
     ([key, title, min, max, step]) =>
       "<label>" +
       title +
       '<input type="number" data-type="' +
       key +
       '" min="' +
       min +
       '" max="' +
       max +
       '" step="' +
       step +
       '"></label>',
   )
   .join("")}
 </div></div>
 <div id="leBatch" hidden>
 <div id="leReplaceFields">
 <label>Suchen<input id="leNeedle" type="search" placeholder="Wort oder Satz …"></label>
 <label>Ersetzen durch<input id="leReplacement" type="text" placeholder="Leer lassen zum Löschen"></label>
 <label class="leCheck"><input type="checkbox" id="leCase">Groß- und Kleinschreibung</label>
 <label class="leCheck"><input type="checkbox" id="leWhole">Nur ganze Wörter</label>
 </div>
 <div id="leFontFields">
 <label>Bisherige Schrift<select id="leFrom"></select></label>
 <label>Neue Schrift<select id="leTo"><option value="">Schrift wählen …</option>${allFonts}</select></label>
 <label class="leCheck"><input id="leHeight" type="checkbox">Buchstabenhöhe angleichen</label>
 <p>Schnitte und Hervorhebungen bleiben erhalten. Der Abgleich passt die Punktgröße an die Höhe der Großbuchstaben an und berücksichtigt das Schriftprofil.</p>
 </div>
 <div id="leSummary" role="status"></div>
 <div class="leLine"><button id="leAll">Alle wählen</button><button id="leNone">Keine</button></div>
 <button class="yellow" id="leApply" disabled>Übernehmen</button>
 </div>
 <div id="leProof"></div><div id="leNote"></div>
 </div></div></div>
 <div class="fontActions" id="leFoot">
 ${actions("leUndo", "Rückgängig", "undo-2")}${actions("leRedo", "Wiederholen", "redo-2")}
 <span id="leMessage" role="status"></span>
 ${actions("lePrev", "Vorheriger Text", "chevron-left")}<span id="lePosition"></span>${actions("leNext", "Nächster Text", "chevron-right")}
 <button id="leJump" class="yellow">Zur Seite</button><div id="fontResize" title="Fenstergröße ändern"></div>
 </div>`,
  );
  const title = modal.firstElementChild,
    root = $("#leBody"),
    area = $("#leText"),
    list = $("#leList"),
    paper = $("#lePaper"),
    stage = $("#leStage"),
    art = paper.querySelector("canvas");
  modal.classList.add("letterDesk");
  title.classList.add("fontTitle");
  title.querySelector("h2").id = "leTitle";
  modal.setAttribute("aria-labelledby", "leTitle");
  title.lastElementChild.insertAdjacentHTML(
    "beforebegin",
    '<span id="leBook">' +
      esc(doc.name) +
      '</span><button id="leMax"></button>',
  );
  floatingWindow("studio.letterDesk.v1", title, $("#leMax"), $("#fontResize"));
  let entries = letterEntries(),
    shown = [],
    current,
    view = "edit",
    zoomed = false,
    artPage = -1,
    frame = 0,
    dirty = false,
    typing = null,
    selectionBefore = null;
  const skip = new Set();
  let plan = new Map(),
    revision = 0,
    busy = false;
  const roles = [...new Set(entries.map((e) => e.role).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, "de"),
  );
  const role = $("#leRole");
  if (roles.length) {
    role.hidden = false;
    role.add(new Option("Alle Rollen", ""));
    for (const name of roles) role.add(new Option(name, name));
  }
  const undo = new WeakSet(),
    redo = new WeakSet();
  const alive = () => modal.open && root.isConnected;
  const protectedText = (b) => b.locked || b.hidden;
  const batch = () => view !== "edit";

  const label = (e) =>
    "S. " +
    (e.i + 1) +
    (e.panel < 0 ? "" : " · P. " + (e.panel + 1)) +
    " · " +
    e.kind;
  const chosen = (e) => !skip.has(e.key) && plan.has(e.key);
  const match = (b) =>
    letterMatches(
      b.text,
      $("#leFind").value,
      $("#leCase").checked && view === "replace",
      $("#leWhole").checked && view === "replace",
    );
  function pane(name) {
    root.dataset.pane = name;
    for (const el of root.querySelectorAll("button[data-pane]"))
      el.setAttribute("aria-pressed", el.dataset.pane === name);
  }
  for (const el of root.querySelectorAll("button[data-pane]"))
    el.onclick = () => pane(el.dataset.pane);
  function filtered() {
    const scope = $("#leScope").value,
      kind = $("#leKind").value;
    return entries.filter(
      (e) =>
        (scope === "all" ||
          (scope === "selection"
            ? e.i === initialPage && initialSelection.has(e.j)
            : e.i === +scope)) &&
        (!kind || kind === e.kind) &&
        (!role.value || e.role === role.value) &&
        (!$("#leFind").value || match(e.b).length) &&
        (view !== "font" || e.b.font === +$("#leFrom").value),
    );
  }
  function listText(e) {
    const b = e.b,
      c = plan.get(e.key);
    const badges = [
      e.role,
      b.locked ? "Gesperrt" : "",
      b.hidden ? "Ausgeblendet" : "",
      ...(c?.notes || []),
    ].filter(Boolean);
    const text = b.text.trim() || "Ohne Text";
    return (
      "<small>" +
      label(e) +
      "</small><strong>" +
      esc(text) +
      "</strong><span>" +
      esc(mixLabel(b)) +
      (c && view === "font" ? " → " + esc(mixLabel(c.next)) : "") +
      "</span>" +
      (badges.length ? "<em>" + esc(badges.join(" · ")) + "</em>" : "")
    );
  }
  function showList(scroll = true) {
    const old = list.scrollTop;
    list.innerHTML =
      shown
        .map(
          (e) =>
            '<div class="leRow" data-row="' +
            e.key +
            '">' +
            (plan.has(e.key)
              ? '<input type="checkbox" aria-label="Änderung für ' +
                label(e) +
                '" ' +
                (chosen(e) ? "checked" : "") +
                ">"
              : "") +
            "<button>" +
            listText(e) +
            "</button></div>",
        )
        .join("") ||
      "<p>" +
        (entries.length
          ? "Keine passenden Texte."
          : "Noch keine Texte platziert. Erstelle auf der Comicseite eine Sprechblase, Caption oder einen Schriftzug.") +
        "</p>";
    list.scrollTop = old;
    $("#leCount").textContent =
      shown.length + " von " + entries.length + " Texten";
    highlight(scroll);
  }
  function highlight(scroll) {
    const i = shown.indexOf(current);
    const old = list.querySelector('[aria-current="true"]');
    if (old) old.removeAttribute("aria-current");
    const row = list.children[i];
    if (row && current) {
      row.setAttribute("aria-current", "true");
      if (scroll) row.scrollIntoView({ block: "nearest" });
    }
    $("#lePosition").textContent = i + 1 + " / " + shown.length;
    $("#lePrev").disabled = i <= 0;
    $("#leNext").disabled = i < 0 || i === shown.length - 1;
    $("#leJump").disabled = !current;
  }
  function select(e, scroll = true) {
    typing = null;
    selectionBefore = null;
    current = e;
    highlight(scroll);
    $("#leEdit").hidden = batch() || !e;
    if (e && !batch()) {
      const b = e.b;
      $("#leObject").textContent = label(e);
      area.value = b.text;
      area.setSelectionRange(0, 0);
      $("#leFont").value = b.font;
      for (const el of $("#leEdit").querySelectorAll(
        "button,input,textarea,select",
      ))
        el.disabled = !!protectedText(b);
      for (const el of root.querySelectorAll("[data-type]")) {
        const k = el.dataset.type;
        el.value = k === "size" ? +(b.size * pt).toFixed(2) : (b[k] ?? base[k]);
      }
      styleState();
    }
    render();
  }
  function navigate(by, focus = false) {
    const e = shown[shown.indexOf(current) + by];
    if (!e) return;
    select(e);
    if (focus && !batch() && !area.disabled) {
      area.focus();
      area.select();
    }
  }
  $("#lePrev").onclick = () => navigate(-1);
  $("#leNext").onclick = () => navigate(1);
  list.onclick = (e) => {
    const row = e.target.closest("[data-row]");
    if (!row) return;
    const entry = shown.find((o) => o.key === row.dataset.row);
    if (e.target.type === "checkbox") {
      if (e.target.checked) skip.delete(entry.key);
      else skip.add(entry.key);
      summary();
      render();
      return;
    }
    select(entry, false);
    pane("edit");
  };
  // Reuse the artwork between keystrokes. SVG and print share the same lettering engine.
  function position() {
    if (!current || !stage.clientWidth || !stage.clientHeight) return;
    const b = chosen(current) ? plan.get(current.key).next : current.b,
      r = measure(b);
    const [dx, dy] = guideBounds(r, b.angle),
      w = stage.clientWidth,
      h = stage.clientHeight;
    const scale = Math.min(w / 1000, h / H);
    const k = zoomed
      ? Math.max(
          scale,
          Math.min(w / (dx * 2 + 72), h / (dy * 2 + 100), scale * 5),
        )
      : scale;
    const offset = (length, size, center) =>
      size * k < length
        ? (length - size * k) / 2
        : clamp(length / 2 - center * k, length - size * k, 0);
    Object.assign(paper.style, {
      width: k * 1000 + "px",
      height: k * H + "px",
      left: offset(w, 1000, b.x) + "px",
      top: offset(h, H, b.y) + "px",
    });
  }
  const observer = new ResizeObserver(position);
  observer.observe(stage);
  $("#leZoom").onclick = () => {
    zoomed = !zoomed;
    $("#leZoom").textContent = zoomed ? "Ganze Seite" : "Detail";
    position();
  };
  paper.onclick = (e) => {
    const g = e.target.closest("[data-letter]");
    if (!g || !current) return;
    const entry = shown.find(
      (o) => o.i === current.i && o.j === +g.dataset.letter,
    );
    if (entry) select(entry);
  };
  function preview(b) {
    const r = measure(b);
    // Show letters at full contrast, independent of the current editing zoom.
    const copy = {
      ...b,
      x: 0,
      y: 0,
      angle: 0,
      tailMode: 2,
      tx: 0,
      ty: 0,
      tx2: undefined,
      link: null,
      dock: 0,
      hidden: false,
    };
    const margin = Math.max(9, (b.outline || 0) * 2.5),
      w = r.w + 2 * margin,
      h = r.h + 2 * margin;
    return (
      '<svg class="leSample" viewBox="' +
      [-w / 2, -h / 2, w, h].join(" ") +
      '" aria-label="Schriftprobe">' +
      letterSVG(copy, null, true, { ...r, x: 0, y: 0 }) +
      "</svg>"
    );
  }
  function render() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!alive()) return;
      const e = current;
      paper.hidden = !e;
      $("#leZoom").disabled = !e;
      $("#lePage").textContent = e
        ? "Seite " + (e.i + 1) + " / " + doc.pages.length
        : "Vorschau";
      $("#leCaption").textContent = "";
      $("#leNote").textContent = "";
      $("#leProof").replaceChildren();
      if (!e) return;
      const candidate = plan.get(e.key),
        b = chosen(e) ? candidate.next : e.b;
      if (artPage !== e.i) {
        artPage = e.i;
        const scratch = document.createElement("canvas");
        art.width = scratch.width = 920;
        art.height = scratch.height = Math.round(H * 0.92);
        paintStrip(e.i, art, scratch, art.width, art.height, 0);
        scratch.width = 0;
      }
      const svg = sheetVector(
        e.i,
        doc.pages[e.i].items.map((item, j) => {
          const key = e.i + "-" + j;
          return plan.has(key) && !skip.has(key) ? plan.get(key).next : item;
        }),
      );
      const r = measure(b),
        [dx, dy] = guideBounds(r, b.angle);
      if (!b.hidden) {
        const box = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "rect",
        );
        for (const [k, v] of Object.entries({
          x: b.x - dx - 7,
          y: b.y - dy - 7,
          width: 2 * dx + 14,
          height: 2 * dy + 14,
          rx: 9,
          fill: "none",
          stroke: "#ffb54d",
          "stroke-width": 2,
          "vector-effect": "non-scaling-stroke",
          "pointer-events": "none",
        }))
          box.setAttribute(k, v);
        svg.append(box);
      }
      paper.querySelector("svg")?.remove();
      paper.append(svg);
      position();
      const notes = candidate?.notes || letterWarnings(b, r);
      $("#leCaption").textContent = [
        e.role || e.kind,
        mixLabel(b),
        +(b.size * pt).toFixed(2) + " pt",
        r.lines.length === 1 ? "1 Zeile" : r.lines.length + " Zeilen",
      ].join(" · ");
      $("#leWords").textContent = b.text.length + " Zeichen";
      $("#leProof").innerHTML = candidate
        ? "<label>Vorher</label>" +
          preview(e.b) +
          "<label>Vorschau" +
          (skip.has(e.key) ? " · abgewählt" : "") +
          "</label>" +
          preview(candidate.next)
        : preview(b);
      $("#leNote").textContent = [
        b.hidden ? "Ausgeblendet" : b.locked ? "Gesperrt" : "",
        ...notes,
        b.fx ? "Effekttext · Buchstabenpositionen bleiben erhalten." : "",
      ]
        .filter(Boolean)
        .join(" · ");
    });
  }
  // Only changes made in this window participate in its undo/redo buttons.
  function historyControls() {
    $("#leUndo").disabled = !undo.has(past.at(-1));
    $("#leRedo").disabled = !redo.has(future.at(-1));
  }
  function checkpoint() {
    save();
    undo.add(past.at(-1));
    dirty = true;
    historyControls();
  }
  function stepHistory(forward) {
    const [from, to, allowed, target] = forward
      ? [future, past, redo, undo]
      : [past, future, undo, redo];
    if (!allowed.has(from.at(-1))) return;
    allowed.delete(from.at(-1));
    restore(from, to);
    target.add(to.at(-1));
    entries = letterEntries();
    typing = null;
    $("#leMessage").textContent = forward ? "Wiederholt" : "Rückgängig gemacht";
    historyControls();
    queueThumb(true);
    setMode("edit");
  }
  $("#leUndo").onclick = () => stepHistory(false);
  $("#leRedo").onclick = () => stepHistory(true);
  function change(fn, group = false) {
    if (!current || batch() || protectedText(current.b)) return;
    if (!group || typing !== current.key) checkpoint();
    typing = group ? current.key : null;
    const b = current.b;
    fn(b);
    onSheet(current.i, () => {
      snapDock(b);
      if (b.tailMode === 5) offPanel(b);
    });
    const row = list.querySelector('[data-row="' + current.key + '"] button');
    if (row) row.innerHTML = listText(current);
    $("#leMessage").textContent = "Im Projekt geändert";
    styleState();
    render();
    persist();
  }
  const range = () => [area.selectionStart, area.selectionEnd];
  function styleState() {
    if (batch() || !current) return;
    const b = current.b,
      [start, end] = range(),
      part = start !== end && !b.fx;
    const runs = part ? textRuns(b, start, end) : [b];
    $("#leMixer").textContent = b.mix ? "Mix bearbeiten" : "Font-Mixer";
    $("#leRange").textContent = part ? "Auswahl" : "Ganzer Text";
    for (const k of ["bold", "italic"])
      root.querySelector('[data-mark="' + k + '"]').setAttribute(
        "aria-pressed",
        runs.every((r) => r[k] ?? b[k]),
      );
    $("#leColor").value = runs[0]?.color || b.color;
    root.querySelector('[data-mark="clear"]').disabled = !!(
      protectedText(b) ||
      !b.marks?.length ||
      b.fx
    );
  }
  area.onbeforeinput = () => {
    selectionBefore = range();
  };
  area.oninput = () => {
    change((b) => {
      shiftMarks(b, area.value, selectionBefore);
      b.text = area.value;
    }, true);
    selectionBefore = null;
  };
  area.onblur = () => {
    typing = null;
  };
  area.onselect = area.onkeyup = area.onpointerup = styleState;
  function mark(key, value) {
    const [start, end] = range();
    change((b) => {
      if (start !== end && !b.fx) formatText(b, start, end, key, value);
      else if (key === "clear") delete b.marks;
      else b[key] = key === "color" ? value : !b[key];
    });
  }
  for (const button of root.querySelectorAll("[data-mark]")) {
    button.onmousedown = (e) => e.preventDefault();
    button.onclick = () => mark(button.dataset.mark);
  }
  $("#leColor").onchange = (e) => mark("color", e.target.value);
  const familySelect = $("#leFont");
  $("#leGlyphs").onclick = () =>
    openGlyphs(current.b, area.selectionStart, (draft) => {
      change((b) => applyGlyphDraft(b, draft));
      area.value = current.b.text;
      styleState();
    });
  $("#leMixer").onclick = () =>
    openMixer(current.b, (recipe) => {
      change((b) => assignRecipe(b, recipe));
      familySelect.value = current.b.font;
    });
  const targetFont = () => {
    const value = $("#leTo").value;
    return value.startsWith("mix-")
      ? mixPresets[+value.slice(4)]
      : { font: +value };
  };
  familySelect.onchange = () =>
    change((b) => {
      b.font = +familySelect.value;
      rememberFont(b.font);
    });
  function cycle(delta) {
    familySelect.selectedIndex =
      (familySelect.selectedIndex + delta + familySelect.length) %
      familySelect.length;
    familySelect.onchange();
  }
  $("#lePreviousFont").onclick = () => cycle(-1);
  $("#leNextFont").onclick = () => cycle(1);
  for (const el of root.querySelectorAll("[data-type]")) {
    const k = el.dataset.type;
    el.onchange = () => {
      if (!current) return;
      const scale = k === "size" ? pt : 1;
      if (Number.isFinite(el.valueAsNumber))
        change(
          (b) => (b[k] = clamp(el.valueAsNumber, +el.min, +el.max) / scale),
        );
      el.value = +((current.b[k] ?? base[k]) * scale).toFixed(2);
    };
  }
  function letterKeys(e) {
    if (e.isComposing) return;
    const mod = e.ctrlKey || e.metaKey,
      k = e.key.toLowerCase();
    if (mod && e.target === area && (k === "b" || k === "i")) {
      e.preventDefault();
      mark(k === "b" ? "bold" : "italic");
    }
    if (mod && k === "enter" && e.target === area) {
      e.preventDefault();
      navigate(e.shiftKey ? -1 : 1, true);
    }
    if (mod && k === "f") {
      e.preventDefault();
      pane("list");
      $("#leFind").focus();
      $("#leFind").select();
    }
    if (mod && (k === "z" || k === "y") && !e.target.matches("input")) {
      e.preventDefault();
      stepHistory(e.shiftKey || k === "y");
      if (e.target === area)
        area.setSelectionRange(area.value.length, area.value.length);
    }
  }
  modal.addEventListener("keydown", letterKeys);
  function summary() {
    const selected = shown.filter(chosen),
      count = selected.length;
    const reflow = selected.filter((e) => plan.get(e.key).reflow).length;
    const risk = selected.filter((e) => plan.get(e.key).warning).length;
    const locked = shown.filter((e) => protectedText(e.b)).length;
    const empty = view === "font" ? !$("#leTo").value : !$("#leFind").value;
    $("#leSummary").textContent = busy
      ? "Vorschau wird berechnet …"
      : empty
        ? view === "font"
          ? "Neue Schrift auswählen."
          : "Suchtext eingeben."
        : count +
          " von " +
          plan.size +
          " Änderungen gewählt · " +
          reflow +
          " mit neuem Umbruch · " +
          risk +
          " mit Hinweis" +
          (locked ? " · " + locked + " geschützt" : "");
    $("#leApply").disabled = busy || !count;
    $("#leApply").textContent = count
      ? count +
        (count === 1 ? " Änderung übernehmen" : " Änderungen übernehmen")
      : "Übernehmen";
    $("#leAll").disabled = busy || count === plan.size;
    $("#leNone").disabled = busy || !count;
  }
  // Build a detached proposal. Yield on long projects and discard stale results.
  async function refresh() {
    const ticket = ++revision;
    typing = null;
    plan = new Map();
    shown = filtered();
    const previous = current?.key;
    current = shown.find((e) => e.key === previous) || shown[0];
    showList();
    select(current);
    const readyForPreview =
      view === "font"
        ? !!$("#leTo").value
        : view === "replace" && !!$("#leFind").value;
    busy = readyForPreview;
    summary();
    if (!readyForPreview) return;
    const changes = new Map();
    const heights = new Map();
    const balance = $("#leHeight").checked;
    await document.fonts.ready;
    if (ticket !== revision || !alive()) return;
    let start = performance.now();
    for (const e of shown) {
      if (protectedText(e.b)) continue;
      const b = e.b,
        next = structuredClone(b);
      if (view === "font") {
        assignRecipe(next, targetFont());
        if (balance) matchLetterSize(b, next, heights);
        if (
          next.font === b.font &&
          JSON.stringify(next.mix) === JSON.stringify(b.mix)
        )
          continue;
      } else {
        replaceLetterText(next, match(b), $("#leReplacement").value);
        if (next.text === b.text) continue;
      }
      onSheet(e.i, () => {
        snapDock(next);
        if (next.tailMode === 5) offPanel(next);
      });
      const old = measure(b),
        r = measure(next);
      const reflow =
        old.lines.length !== r.lines.length ||
        (view === "font" && old.lines.some((s, n) => s !== r.lines[n]));
      const notes = letterWarnings(next, r);
      if (e.panel >= 0 && next.shape < 4 && !next.dock) {
        const panel = rects(doc.pages[e.i])[e.panel];
        const [x, y, w, h] = panel;
        if (
          next.x - r.w / 2 < x ||
          next.x + r.w / 2 > x + w ||
          next.y - r.h / 2 < y ||
          next.y + r.h / 2 > y + h
        )
          notes.push("Panelrand prüfen");
      }
      const warning = notes.length > 0;
      if (reflow) notes.unshift("Neuer Umbruch");
      changes.set(e.key, { next, notes, reflow, warning });
      if (performance.now() - start > 14) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (ticket !== revision || !alive()) return;
        start = performance.now();
      }
    }
    plan = changes;
    busy = false;
    if (current && !plan.has(current.key))
      current = shown.find(chosen) || current;
    showList();
    select(current);
    summary();
  }
  function checkAll(on) {
    for (const key of plan.keys()) {
      if (on) skip.delete(key);
      else skip.add(key);
    }
    showList(false);
    summary();
    render();
  }
  $("#leAll").onclick = () => checkAll(true);
  $("#leNone").onclick = () => checkAll(false);
  $("#leApply").onclick = () => {
    if (!batch() || busy) return;
    const changes = shown.filter(chosen);
    if (!changes.length) return;
    if (
      view === "replace" &&
      !$("#leReplacement").value &&
      !confirm("Suchtext aus " + changes.length + " Textobjekten entfernen?")
    )
      return;
    checkpoint();
    for (const e of changes) {
      const b = plan.get(e.key).next;
      doc.pages[e.i].items[e.j] = b;
    }
    if (view === "font") rememberFont(targetFont().font);
    entries = letterEntries();
    $("#leMessage").textContent =
      changes.length +
      (changes.length === 1 ? " Text geändert" : " Texte geändert");
    $("#leFind").value = $("#leNeedle").value = $("#leReplacement").value = "";
    $("#leTo").value = "";
    persist();
    queueThumb(true);
    setMode("edit");
  };
  function setMode(name) {
    if (view !== name) skip.clear();
    view = name;
    $("#leBatch").hidden = !batch();
    $("#leReplaceFields").hidden = view !== "replace";
    $("#leFontFields").hidden = view !== "font";
    $("#leNeedle").value = $("#leFind").value;
    if (view === "font") {
      const group = document.createElement("optgroup");
      group.label = "Meine Mischungen";
      $("#leTo optgroup")?.remove();
      mixPresets.forEach((v, i) =>
        group.append(new Option(v.mix.name, "mix-" + i)),
      );
      if (group.children.length)
        $("#leTo").insertBefore(group, $("#leTo").children[1]);
      const ids = [...new Set(entries.map((e) => e.b.font))];
      $("#leFrom").innerHTML = options(ids);
      if (current) $("#leFrom").value = current.b.font;
      $("#leTo").value = "";
    }
    for (const button of root.querySelectorAll("[data-mode]"))
      button.setAttribute("aria-pressed", button.dataset.mode === view);
    refresh();
  }
  for (const button of root.querySelectorAll("[data-mode]"))
    button.onclick = () => setMode(button.dataset.mode);
  $("#leFind").oninput = () => {
    $("#leNeedle").value = $("#leFind").value;
    refresh();
  };
  $("#leNeedle").oninput = () => {
    $("#leFind").value = $("#leNeedle").value;
    refresh();
  };
  $("#leReset").onclick = () => {
    $("#leFind").value =
      $("#leNeedle").value =
      $("#leKind").value =
      $("#leReplacement").value =
        "";
    $("#leCase").checked = $("#leWhole").checked = false;
    role.value = "";
    $("#leScope").value = "all";
    setMode("edit");
  };
  for (const key of [
    "Scope",
    "Role",
    "Kind",
    "Case",
    "Whole",
    "From",
    "To",
    "Height",
    "Replacement",
  ])
    $("#le" + key).oninput = refresh;
  $("#leJump").onclick = () => {
    if (!current) return;
    modal.close();
    switchPage(current.i);
    if (current.panel >= 0) pi = current.panel;
    if (!protectedText(current.b)) setObjectSelection(withGroups([current.j]));
    ui();
  };
  modal.addEventListener(
    "close",
    () => {
      revision++;
      modal.removeEventListener("keydown", letterKeys);
      observer.disconnect();
      cancelAnimationFrame(frame);
      art.width = 0;
      modal.classList.remove("letterDesk");
      if (dirty) {
        queueThumb(true);
        ui();
      }
    },
    { once: true },
  );
  current =
    entries.find((e) => e.i === page && e.j === selected) ||
    entries.find((e) => e.i === page);
  pane(entries.length ? "edit" : "list");
  historyControls();
  setMode("edit");
}
