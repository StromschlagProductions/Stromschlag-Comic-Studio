// Device-only workspace preferences. No artwork or text belongs in this store.
const comfortKey = "comic.comfort.v1";
let prefsUI = { tools: true, tips: true, desks: [], sections: {}, hidden: [] };
try {
  const p = JSON.parse(localStorage.getItem(comfortKey));
  if (p && Array.isArray(p.desks) && Array.isArray(p.hidden) && p.sections)
    Object.assign(prefsUI, p);
} catch {}
function saveComfort() {
  try {
    localStorage.setItem(comfortKey, JSON.stringify(prefsUI));
    return true;
  } catch {
    return false;
  }
}
// Usage hints are independent of hover tooltips and of the comic itself.
// Read the counters again before showing a hint shared by multiple tabs.
const hintKey = "comic.hints.v1";
const shownHints = new Set();
let hintPrefs = {};
let localHintsOnly = false;
function readHints() {
  if (localHintsOnly) return hintPrefs;
  try {
    const stored = JSON.parse(localStorage.getItem(hintKey));
    hintPrefs = stored && typeof stored === "object" ? stored : {};
  } catch {}
  return hintPrefs;
}
function saveHints() {
  try {
    localStorage.setItem(hintKey, JSON.stringify(hintPrefs));
    localHintsOnly = false;
    return true;
  } catch {
    localHintsOnly = true;
    return false;
  }
}
function canHint(key) {
  if (
    shownHints.has(key) ||
    modal.open ||
    document.hidden ||
    document.body.classList.contains("focusCanvas")
  )
    return false;
  const state = readHints();
  return !state.disabled && (state[key] || 0) < (key === "duplicate" ? 1 : 2);
}
function showHint(key, text) {
  shownHints.add(key);
  hintPrefs[key] = (hintPrefs[key] || 0) + 1;
  saveHints();
  toast(text, 6200);
  $("#toast").classList.add("usageHint");
}
function hideHint() {
  const el = $("#toast");
  if (el.classList.contains("usageHint")) el.hidden = true;
}
function hintDialog() {
  hideHint();
  const enabled = !readHints().disabled;
  dialog(
    "Bedienhinweise",
    `<div id="hintSettings">
      <label><input id="hintsOn" type="checkbox" ${enabled ? "checked" : ""}>Kurze Tipps beim Arbeiten anzeigen</label>
      <p>Jeder Tipp erscheint höchstens zweimal in diesem Browser und verschwindet nach wenigen Sekunden.</p>
      <button class="border" id="resetHints">Hinweise zurücksetzen</button>
      <span role="status" id="hintFeedback"></span>
    </div>`,
  );
  function update(reset) {
    hintPrefs = reset ? {} : readHints();
    hintPrefs.disabled = !$("#hintsOn").checked;
    if (reset) shownHints.clear();
    $("#hintFeedback").textContent = !saveHints()
      ? "Die Einstellung gilt nur für diesen Tab."
      : reset
        ? "Hinweise zurückgesetzt."
        : "";
  }
  $("#hintsOn").onchange = () => update(false);
  $("#resetHints").onclick = () => update(true);
}
function hintDuplicate() {
  if (
    matchMedia("(pointer: fine) and (hover: hover)").matches &&
    canHint("duplicate")
  )
    showHint(
      "duplicate",
      "Mit Alt + Ziehen kannst du ein Objekt direkt kopieren.",
    );
}
function hintConnection(b, i) {
  hideHint();
  if (
    canHint("join") &&
    balloonGap({ b, r: boxes[selected] }, { b: pg().items[i], r: boxes[i] }) > 0
  ) {
    showHint(
      "join",
      "Verbunden. Schiebe die Blasen übereinander, um sie zu verschmelzen.",
    );
  } else toast("Sprechblasen verbunden");
}
function hintOverlap() {
  const b = item(),
    r = boxes[selected];
  if (
    !editableObject(b) ||
    b.shape >= 4 ||
    !r ||
    moreSelected.length ||
    !canHint("overlap")
  )
    return;
  const hasTip = (obj) => !obj.link && obj.tailMode !== 2 && obj.tailMode !== 5;
  const other = pg().items.some((t, i) => {
    const box = boxes[i];
    if (
      b === t ||
      !editableObject(t) ||
      t.shape >= 4 ||
      !box ||
      (t.id && b.link === t.id) ||
      (b.id && t.link === b.id) ||
      !(hasTip(b) || hasTip(t)) ||
      Math.abs(b.x - t.x) >= (r.w + box.w) / 2 ||
      Math.abs(b.y - t.y) >= (r.h + box.h) / 2
    )
      return false;
    // Ignore near misses and strokes that just touch.
    return (
      balloonGap({ b, r }, { b: t, r: box }) < -(b.outline + t.outline) / 2 - 1
    );
  });
  if (other)
    showHint(
      "overlap",
      "Ziehe die gelbe Spitze einer Blase in die andere, damit sie verschmelzen.",
    );
}

let inspectorTimer;
function rememberInspector() {
  const a = $("#properties"),
    key = a.dataset.memory;
  if (!key) return;
  const opened = { ...prefsUI.sections[key]?.opened };
  for (const d of a.querySelectorAll("details"))
    opened[d.id || d.querySelector("summary")?.textContent] = d.open;
  prefsUI.sections[key] = { opened, top: a.scrollTop };
  clearTimeout(inspectorTimer);
  inspectorTimer = setTimeout(saveComfort, 260);
}
function restoreInspector(title) {
  const a = $("#properties");
  a.dataset.memory = title;
  const state = prefsUI.sections[title];
  if (state)
    for (const d of a.querySelectorAll("details")) {
      if (["areaControls", "perspControls"].includes(d.id)) continue;
      const id = d.id || d.querySelector("summary")?.textContent;
      if (Object.hasOwn(state.opened, id)) d.open = state.opened[id];
    }
  a.scrollTop = state?.top || 0;
  syncKeyHints();
}
// Hide only shortcuts. All commands remain available from the menus.
const deskButtons = {
  story: ["#more .storyLaunch", "Storyboard"],
  fonts: ["#more [data-act=library]", "Schriften"],
  fade: ["#letterToggle", "Aufhellen"],
  lettering: ["#deskLaunch", "Lettering-Editor"],
  reference: ["#refToggle", "Referenz"],
  guides: ["#workspaceTools [data-act=guides]", "Raster"],
  reader: ["#workspaceTools [data-act=reader]", "Lesen"],
};
function syncDeskButtons() {
  for (const [id, [selector]] of Object.entries(deskButtons))
    $(selector).classList.toggle(
      "deskHidden",
      prefsUI.hiddenButtons?.includes(id) ?? false,
    );
  $("#menus [data-act=inspiration]").classList.toggle(
    "deskHidden",
    !prefsUI.inspiration,
  );
}
function snapshotDesk(name) {
  rememberInspector();
  return {
    name,
    pages: !pageStrip.hidden,
    pairs,
    dimensions: { ...dimensions },
    side: !document.body.classList.contains("collapsed"),
    layers: layerDockOpen,
    scale: uiScale,
    tool: Object.hasOwn(tools, mode) && mode !== "Hilfe" ? mode : "Auswahl",
    letter: letterFocus,
    fade: letterFade,
    sections: structuredClone(prefsUI.sections),
    guides: { ...guidePrefs },
    tools: prefsUI.tools,
    hidden: [...prefsUI.hidden],
    hiddenButtons: [...(prefsUI.hiddenButtons || [])],
  };
}
function applyDesk(d) {
  modal.close();
  toggleFocus(false);
  closeObjectMenu();
  if (d.sections) {
    $("#properties").removeAttribute("data-memory");
    prefsUI.sections = structuredClone(d.sections);
  }
  if (d.dimensions) {
    for (const key of ["side", "strip", "lower"]) delete dimensions[key];
    Object.assign(dimensions, d.dimensions);
  }
  if (d.scale) setScale(d.scale);
  if (d.guides) Object.assign(guidePrefs, d.guides);
  if (d.tools != null) {
    prefsUI.tools = d.tools;
    prefsUI.hidden = d.hidden || [];
  }
  if (d.hiddenButtons) {
    prefsUI.hiddenButtons = [...d.hiddenButtons];
    syncDeskButtons();
  }
  if (d.fade != null) {
    letterFade = d.fade;
    $("#letterFade").value = letterFade;
    $("#fadeBar output").textContent = letterFade + " %";
  }
  if (d.pairs != null) pairs = d.pairs;
  layerDockOpen = d.layers ?? layerDockOpen;
  if (d.tool !== "Auswahl" || !item()) selectTool(d.tool);
  toggleProperties(d.side);
  if (pageStrip.hidden === d.pages) toggleStrip();
  setLetterFocus(d.letter);
  updateGuidance();
  layoutDocks();
  saveDocks();
  saveComfort();
  toast("Arbeitsbereich · " + d.name);
}
const studioDesks = [
  {
    name: "Lettering",
    tool: "Auswahl",
    letter: true,
    pages: false,
    side: true,
    icon: "message-circle",
    info: "Zeichnung aufhellen, Platz für Dialoge",
  },
  {
    name: "Zeichnen",
    tool: "Zeichnen",
    letter: false,
    pages: false,
    side: true,
    layers: true,
    icon: "pencil",
    info: "Stift und Ebenen im Blick",
  },
  {
    name: "Layout",
    tool: "Panels",
    letter: false,
    pages: true,
    side: true,
    icon: "panels-top-left",
    info: "Seitenleiste und Panelwerkzeuge",
  },
];
function deskDialog(showExtensions = false) {
  dialog(
    "Arbeitsbereiche",
    `<div id="deskEditor">
 <div class="deskPresets">${studioDesks.map((d, i) => `<button class="border" data-preset="${i}">${icon(d.icon)}<strong>${d.name}</strong><span>${d.info}</span></button>`).join("")}</div>
 <h3>Eigene Arbeitsbereiche</h3><div id="savedDesks"></div>
 <form><input aria-label="Name des Arbeitsbereichs" required maxlength="45" placeholder="Aktuelle Anordnung speichern …"><button class="yellow">Speichern</button></form>
 <p>Leisten, Größen, Werkzeug, Hilfslinien und offene Bereiche bleiben in diesem Browser.</p>
 <details id="deskButtons"><summary>Knöpfe in Kopf- und Fußleiste</summary>
 <p>Blende selten genutzte Knöpfe aus. Die Befehle bleiben im Menü erreichbar.</p>
 <div class="quickOptions">${Object.entries(deskButtons)
   .map(
     ([id, [, label]]) =>
       `<label><input type="checkbox" data-bar="${id}" ${prefsUI.hiddenButtons?.includes(id) ? "" : "checked"}>${label}</label>`,
   )
   .join("")}</div></details>
 <label><input id="quickOn" type="checkbox" ${prefsUI.tools ? "checked" : ""}> Schnellwerkzeuge am Objekt</label>
 <details><summary>Schaltflächen auswählen</summary><div class="quickOptions">${Object.entries(
   localActions,
 )
   .filter(([id]) => id !== "more")
   .map(
     ([id, [label]]) =>
       `<label><input type="checkbox" data-choice="${id}" ${prefsUI.hidden.includes(id) ? "" : "checked"}>${label}</label>`,
   )
   .join("")}</div></details>
 <label><input id="tipsOn" type="checkbox" ${prefsUI.tips ? "checked" : ""}> Erweiterte Werkzeugtipps</label>
 <details id="extensionPrefs"><summary>Erweiterungen</summary>
 <label><input id="inspirationOn" type="checkbox" ${prefsUI.inspiration ? "checked" : ""}> Stil &amp; Inspiration</label>
 <p>Vergleiche fünf Zeichenstile und probiere Werkzeuge aus. Nach dem Einschalten findest du die Beispiele unter Hilfe → Stil &amp; Inspiration.</p>
 <button class="border" data-act="inspiration" ${prefsUI.inspiration ? "" : "hidden"}>Beispiele öffnen</button></details>
 <button class="wide border" data-act="bindings">Tastaturbefehle …</button></div>`,
  );
  const box = $("#deskEditor"),
    input = box.querySelector("form input");
  function render() {
    $("#savedDesks").innerHTML = prefsUI.desks
      .map(
        (d, i) =>
          `<div class="row"><button data-desk="${i}">${icon("files")}${esc(d.name)}</button><button data-remove-desk="${i}" title="Arbeitsbereich entfernen">${icon("trash-2")}</button></div>`,
      )
      .join("");
  }
  box.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const { preset, desk, removeDesk } = b.dataset;
    if (preset != null) applyDesk(studioDesks[+preset]);
    if (desk != null) applyDesk(prefsUI.desks[+desk]);
    if (removeDesk != null && confirm("Diesen Arbeitsbereich entfernen?")) {
      prefsUI.desks.splice(+removeDesk, 1);
      saveComfort();
      render();
    }
  };
  box.onchange = () => {
    prefsUI.inspiration = $("#inspirationOn").checked;
    box.querySelector("[data-act=inspiration]").hidden = !prefsUI.inspiration;
    if (!prefsUI.inspiration) reference?.setStudy(null);
    prefsUI.hiddenButtons = [
      ...box.querySelectorAll("[data-bar]:not(:checked)"),
    ].map((c) => c.dataset.bar);
    syncDeskButtons();
    prefsUI.tools = $("#quickOn").checked;
    prefsUI.tips = $("#tipsOn").checked;
    prefsUI.hidden = [
      ...box.querySelectorAll("[data-choice]:not(:checked)"),
    ].map((c) => c.dataset.choice);
    if (!saveComfort()) toast("Nur für diese Sitzung aktiv.");
    closeObjectMenu();
  };
  box.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    const i = prefsUI.desks.findIndex((d) => d.name === name);
    if (i >= 0 && !confirm("Arbeitsbereich überschreiben?")) return;
    prefsUI.desks[i < 0 ? prefsUI.desks.length : i] = snapshotDesk(name);
    input.value = "";
    render();
    if (!saveComfort()) toast("Nur für diese Sitzung aktiv.");
  };
  render();
  if (showExtensions) {
    $("#extensionPrefs").open = true;
    $("#inspirationOn").focus({ preventScroll: true });
    $("#extensionPrefs").scrollIntoView({ block: "nearest" });
  }
}
let focusView = null;
function toggleFocus(on = !document.body.classList.contains("focusCanvas")) {
  closeObjectMenu();
  if (on === document.body.classList.contains("focusCanvas") || drag) return;
  const view = $("#view");
  const center = () => {
    const { left, top } = view.getBoundingClientRect();
    return [left + view.clientWidth / 2, top + view.clientHeight / 2];
  };
  // The enlarged viewport can fit an entire axis, clamping its scroll offset.
  // Keep the original framing unless the artist has panned or zoomed meanwhile.
  const unchanged =
    focusView && focusView.zoom === zoom && focusView.page === pg();
  const here = zoomAnchor(...center());
  const anchor = {
    fx: unchanged && view.scrollLeft === focusView.x ? focusView.fx : here.fx,
    fy: unchanged && view.scrollTop === focusView.y ? focusView.fy : here.fy,
  };
  document.body.classList.toggle("focusCanvas", on);
  const button = $("#focusToggle");
  button.title = on ? "Leisten einblenden" : "Leisten ausblenden";
  button.setAttribute("aria-label", button.title);
  zoomAt(zoom, ...center(), anchor, true);
  focusView = on
    ? { ...anchor, zoom, page: pg(), x: view.scrollLeft, y: view.scrollTop }
    : null;
}
let formatSource = null;
const formatFields = {
  text: [
    "Schrift",
    [
      "font",
      "mix",
      "size",
      "leading",
      "tracking",
      "words",
      "align",
      "color",
      "bold",
      "italic",
    ],
  ],
  body: [
    "Blase und Kontur",
    [
      "shape",
      "fill",
      "border",
      "outline",
      "radius",
      "dash",
      "opacity",
      "edgeStyle",
      "doubleLine",
      "erupt",
      "lettering",
      "marginPct",
      "optical",
      "padding",
    ],
  ],
  tail: ["Schweif", ["tailMode", "bend", "bend2", "tail", "autoTail"]],
};
function formatDialog() {
  const b = item();
  if (!b || moreSelected.length)
    return toast("Zuerst eine einzelne Sprechblase oder einen Text auswählen.");
  const keys =
    b.shape < 4
      ? ["text", "body", "tail"]
      : b.shape === 5
        ? ["text", "body"]
        : ["text"];
  dialog(
    "Formatpinsel",
    `<div id="formatEditor"><p>Welche Eigenschaften möchtest du übertragen?</p>
 ${keys.map((k) => `<label><input type="checkbox" checked value="${k}">${formatFields[k][0]}</label>`).join("")}
 <p>Dialog, Position, Rahmenmaße und Spitzen bleiben am Ziel. Die Blase kann sich an die neue Schrift anpassen.</p>
 <button class="yellow wide">Format aufnehmen</button></div>`,
  );
  $("#formatEditor button").onclick = () => {
    const parts = [...modal.querySelectorAll("input:checked")].map(
      (c) => c.value,
    );
    if (!parts.length) return toast("Wähle mindestens eine Eigenschaft.");
    formatSource = { source: structuredClone(b), parts };
    modal.close();
    $("#paintBar").hidden = false;
    canvas.classList.add("paintingStyle");
  };
}
function cancelFormat() {
  if (!formatSource) return;
  formatSource = null;
  canvas.classList.remove("paintingStyle");
  $("#paintBar").hidden = true;
}
function paintFormat(hit) {
  if (hit < 0) return toast("Tippe auf einen ungesperrten Text.");
  const b = pg().items[hit],
    { source, parts } = formatSource;
  const ok = parts.filter(
    (k) =>
      k === "text" ||
      (source.shape < 4 &&
        b.shape < 4 &&
        (k !== "tail" || (source.shape !== 2 && b.shape !== 2))) ||
      (k === "body" && source.shape === 5 && b.shape === 5),
  );
  if (!ok.length)
    return toast("Für dieses Objekt passt das gewählte Format nicht.");
  save();
  for (const part of ok)
    for (const key of formatFields[part][1]) {
      if (source[key] === undefined) delete b[key];
      else b[key] = source[key];
    }
  if (ok.some((k) => k !== "text") && (b.shape === 2 || b.tailMode === 2)) {
    delete b.tx2;
    delete b.ty2;
    if (b.shape === 2) delete b.tailMode;
    else disconnectBalloon(b);
  }
  if (ok.includes("tail") && b.tailMode === 5) {
    disconnectBalloon(b);
    offPanel(b);
  }
  snapDock(b);
  setObjectSelection([hit]);
  ui();
  persist();
}
icons.moreDots = [
  ["path", { d: "M4 12h.2M12 12h.2M20 12h.2", "stroke-width": 4 }],
];
icons.roller = [
  ["rect", { x: 3, y: 3, width: 15, height: 6, rx: 2 }],
  ["path", { d: "M18 6h3v7h-10v3M9 16h4v6H9z" }],
];
icons.mirror = [["path", { d: "M12 3v18M8 5v14l-6-4zM16 5v14l6-4z" }]];
const localActions = {
  editText: ["Text bearbeiten", "pen-line"],
  library: ["Schrift vergleichen", "book-open"],
  styles: ["Blasenstil", "message-circle"],
  format: ["Formatpinsel", "roller"],
  "pro:wrap": ["Umbrüche vergleichen", "align-center"],
  duplicate: ["Duplizieren", "copy"],
  objectLock: ["Sperren", "closedLock"],
  delete: ["Löschen", "trash-2"],
  transform: ["Transformieren", "maximize"],
  "pro:cover": ["Vordergrund nachzeichnen", "pencil"],
  "mirror:X": ["Horizontal spiegeln", "mirror"],
  "turn:90": ["90° drehen", "redo-2"],
  image: ["Bild laden", "folder-open"],
  imageSwap: ["Bild tauschen", "copy"],
  imageLock: ["Bild sperren", "closedLock"],
  fillPhoto: ["Panel ausfüllen", "maximize"],
  fitPhoto: ["Bild einpassen", "image"],
  more: ["Weitere Aktionen", "moreDots"],
};
const menuLabels = {
  objectManager: "Textobjekte verwalten",
  objectHide: "Ausblenden",
  front: "Ganz nach vorn",
  back: "Ganz nach hinten",
  copyObjects: "Kopieren",
  cutObjects: "Ausschneiden",
  pasteObjects: "Einfügen",
  groupObjects: "Gruppieren",
  ungroupObjects: "Gruppe lösen",
  desks: "Schnellwerkzeuge anpassen …",
  drawPanel: "Hier zeichnen",
  cutHere: "Panel schneiden",
  saveLook: "Als Blasenstil speichern …",
  fxOn: "Effekte hinzufügen",
};
let actionPopup, hotTarget;
function closeObjectMenu() {
  if (actionPopup) actionPopup.hidden = true;
  hotTarget = null;
}
function popupActions(full) {
  const b = item(),
    p = active();
  let items;
  if (!b)
    items = p.locked
      ? ["imageLock"]
      : p.img
        ? [
            "fillPhoto",
            "fitPhoto",
            "mirror:X",
            "turn:90",
            ...(rects().length > 1 ? ["imageSwap"] : []),
            "imageLock",
            "image",
          ]
        : ["image"];
  else if (moreSelected.length) items = ["duplicate", "objectLock", "delete"];
  else
    items = [
      "editText",
      "library",
      ...(b.shape < 4
        ? ["styles", "pro:wrap"]
        : b.shape === 5
          ? ["styles"]
          : ["transform", "pro:cover"]),
      "format",
      "duplicate",
      "objectLock",
      "delete",
    ];
  if (!full)
    return [...items.filter((id) => !prefsUI.hidden.includes(id)), "more"];
  if (!b) items.push("drawPanel", "cutHere");
  else {
    if (!moreSelected.length && b.shape < 4) items.push("saveLook");
    if (b.shape === 4 && !b.fx && !moreSelected.length) items.push("fxOn");
    if (moreSelected.length)
      items.push(
        selectionIsGroup(selectionIndices())
          ? "ungroupObjects"
          : "groupObjects",
      );
    items.push("copyObjects", "cutObjects", "front", "back", "objectHide");
  }
  if (objectClipboard) items.push("pasteObjects");
  return [...items, "objectManager", "desks"];
}
function showLocalActions(x, y, full) {
  if (
    !actionPopup ||
    drag ||
    formatSource ||
    masking ||
    !inline.hidden ||
    projectBusy ||
    document.querySelector("dialog[open]")
  )
    return;
  if (
    !full &&
    (!prefsUI.tools ||
      transformSession ||
      document.body.classList.contains("focusCanvas") ||
      !((item() && mode === "Auswahl") || (mode === "Bilder" && active()?.img)))
  )
    return;
  hotTarget = { subject: item() || active(), page, mode, x, y };
  const pop = actionPopup;
  pop.className = full ? "localMenu" : "quickBar";
  pop.innerHTML = popupActions(full)
    .map((id) => {
      const [label, glyph] = localActions[id] || [menuLabels[id]];
      const text =
        id === "imageLock" && active().locked ? "Bild entsperren" : label;
      return `<button data-local="${id}" title="${text}" aria-label="${text}">${!full ? icon(glyph) : text + "<kbd>" + keyLabel(bindings[id]) + "</kbd>"}</button>`;
    })
    .join("");
  pop.hidden = false;
  const v = $("#view").getBoundingClientRect(),
    r = canvas.getBoundingClientRect(),
    box = boxes[selected];
  let left = x,
    top = y;
  if (!full) {
    if (box && item()) {
      const [, dy] = guideBounds(box, item().angle),
        unit = r.width / 1000;
      left = r.left + box.x * unit - pop.offsetWidth / 2;
      const above =
        r.top +
        (box.y - dy) * unit -
        (item().shape === 4 ? 66 : 34) -
        pop.offsetHeight;
      top = above > v.top + 6 ? above : r.top + (box.y + dy) * unit + 32;
    } else {
      left = x - pop.offsetWidth / 2;
      top = y + 40;
    }
    top = clamp(top, v.top + 6, v.bottom - pop.offsetHeight - 6);
    left = clamp(left, v.left + 4, v.right - pop.offsetWidth - 4);
    // Keep the yellow handle accessible, especially just below a top-row balloon.
    const b = item();
    if (box && b?.shape < 4 && b.tailMode !== 2) {
      const [tx, ty] = tip(b);
      const px = r.left + (tx * r.width) / 1000;
      const py = r.top + (ty * r.width) / 1000;
      const w = pop.offsetWidth,
        h = pop.offsetHeight;
      if (
        px > left - 22 &&
        px < left + w + 22 &&
        py > top - 22 &&
        py < top + h + 22
      ) {
        const above = top + h < r.top + (box.y * r.width) / 1000;
        if (above && py - h - 24 >= v.top + 6) top = py - h - 24;
        else if (!above && py + h + 24 <= v.bottom - 6) top = py + 24;
        else if (px - w - 24 >= v.left + 4) left = px - w - 24;
        else if (px + w + 24 <= v.right - 4) left = px + 24;
        else return closeObjectMenu();
      }
    }
  }
  pop.style.left = clamp(left, 6, innerWidth - pop.offsetWidth - 6) + "px";
  pop.style.top = clamp(top, 6, innerHeight - pop.offsetHeight - 6) + "px";
}
function openObjectMenu(e) {
  if (
    !ready ||
    drag ||
    projectBusy ||
    !inline.hidden ||
    formatSource ||
    masking
  )
    return;
  endTransform();
  const [x, y, k] = point(e),
    hit = mode === "Bilder" ? -1 : hitLetter(x, y, k, true),
    panel = hitPanel(x, y);
  if (hit >= 0 && pg().items[hit].locked) return objectManager();
  if (hit >= 0) {
    if (!selectionIndices().includes(hit)) {
      if (
        !["Auswahl", "Sprechblase", "Text", "Caption", "Effekte"].includes(mode)
      )
        selectTool("Auswahl");
      setObjectSelection(withGroups([hit]));
    }
  } else if (panel >= 0) {
    clearObjectSelection();
    pi = panel;
  } else return;
  ui();
  showLocalActions(e.clientX, e.clientY, true);
}
function localCommand(id) {
  const t = hotTarget;
  closeObjectMenu();
  if (
    !t ||
    page !== t.page ||
    mode !== t.mode ||
    t.subject !== (item() || active())
  )
    return;
  if (id === "more") return showLocalActions(t.x, t.y, true);
  if (id === "front" || id === "back") {
    const chosen = selectionIndices(),
      rest = pg().items.filter((_, i) => !chosen.includes(i)),
      moving = chosen.map((i) => pg().items[i]);
    save();
    pg().items = id === "front" ? rest.concat(moving) : moving.concat(rest);
    setObjectSelection(moving.map((b) => pg().items.indexOf(b)));
    ui();
    persist();
    return;
  }
  if (id === "saveLook") {
    dialog(
      "Blasenstil speichern",
      '<input id="styleName" maxlength="60" placeholder="Name der Vorlage">' +
        wide("remember", "star", "Speichern", "yellow"),
    );
    $("#styleName").focus();
    return;
  }
  if (id === "fillPhoto" || id === "fitPhoto") {
    if (active().locked) return;
    save();
    Object.assign(active(), {
      fit: id === "fillPhoto" ? 0 : 1,
      scale: 100,
      dx: 0,
      dy: 0,
    });
    ui();
    persist();
    return;
  }
  if (id === "drawPanel") return runAction("tool:Zeichnen");
  if (id === "cutHere") return dispatchShortcut("cutPanel");
  if (id === "transform") return beginTransform();
  runAction(id);
}
function dismissFloating() {
  if (actionPopup && !actionPopup.hidden) {
    const full = actionPopup.classList.contains("localMenu");
    closeObjectMenu();
    if (full) return true;
  }
  if (formatSource) {
    cancelFormat();
    return true;
  }
  if (
    document.body.classList.contains("focusCanvas") &&
    !drag &&
    inline.hidden
  ) {
    toggleFocus(false);
    return true;
  }
  return false;
}
const tipText = {
  "tool:Auswahl":
    "Objekt anpacken und ziehen. Alt beim Anpacken erstellt eine Kopie.",
  "tool:Panels": "Trennstege ziehen, Panels teilen oder Rahmen gestalten.",
  "tool:Bilder":
    "Bilder ins Panel ziehen und den sichtbaren Ausschnitt verschieben.",
  "tool:Skript": "Dialoge und Szenen aus dem Skript ins Panel ziehen.",
  "tool:Sprechblase":
    "Blase aufziehen und direkt schreiben. Die gelbe Spitze zeigt zum Sprecher.",
  "tool:Caption": "Einen Erzählkasten für Zeit, Ort oder Gedanken aufziehen.",
  "tool:Text": "Anklicken und frei auf der Seite schreiben.",
  "tool:Effekte": "Titel und Geräusche gestalten. Am goldenen Griff drehen.",
  "tool:Zeichnen": "Auf einer eigenen Ebene über dem Bild zeichnen.",
  "tool:Radierer": "Entfernt Striche auf der aktuellen Zeichenebene.",
  "tool:Hand": "Die vergrößerte Seite verschieben.",
  library: "Eigene Schriften, Varianten und Größen am Dialog vergleichen.",
  storyboard:
    "Seiten planen, Skizzen anlegen und Dialoge auf Panels verteilen.",
  format: "Schrift, Blase und Schweif gezielt auf andere Dialoge übertragen.",
  pageOptions: "Seiten ordnen und als Doppelseiten anzeigen.",
  letterFocus: "Zeichnung aufhellen, um die Dialoge besser zu lesen.",
  editText: "Den Inhalt auf der Seite ändern. Esc beendet die Eingabe.",
};
function installTips() {
  const tip = $("#studioTip");
  let timer;
  const hide = () => {
    clearTimeout(timer);
    tip.hidden = true;
  };
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || !prefsUI.tips || drag) return;
    const b = e.target.closest("button");
    if (!b || b.closest("dialog")) return;
    const id =
      b.dataset.local ||
      b.dataset.act ||
      (b.id === "letterToggle" ? "letterFocus" : "");
    if (!tipText[id] && !b.dataset.local) return;
    hide();
    timer = setTimeout(() => {
      if (!b.isConnected || !b.matches(":hover") || drag) return;
      const r = b.getBoundingClientRect(),
        k = labelFor(id);
      tip.innerHTML =
        "<strong>" +
        esc(b.dataset.caption || b.title || b.textContent) +
        "</strong>" +
        (k ? "<kbd>" + k + "</kbd>" : "") +
        (tipText[id] ? "<div>" + tipText[id] + "</div>" : "");
      tip.hidden = false;
      tip.style.left =
        clamp(r.left, 6, innerWidth - tip.offsetWidth - 6) + "px";
      tip.style.top =
        (r.bottom + tip.offsetHeight + 12 < innerHeight
          ? r.bottom + 6
          : r.top - tip.offsetHeight - 6) + "px";
    }, 560);
  });
  for (const type of ["pointerout", "pointerdown", "keydown", "scroll"])
    document.addEventListener(type, hide, true);
}
function setupComfort() {
  syncDeskButtons();
  document.body.insertAdjacentHTML(
    "beforeend",
    `
 <div id="objectPopup" hidden></div><div id="studioTip" role="tooltip" hidden></div>
 <div id="paintBar" class="modeBar" hidden>Formatpinsel · Ziel antippen<button>Fertig</button></div>
 <div id="transformBar" class="modeBar" hidden>Transformieren<button>Abbrechen</button><button>Übernehmen</button></div>`,
  );
  actionPopup = $("#objectPopup");
  actionPopup.onclick = (e) => {
    const b = e.target.closest("button");
    if (b) localCommand(b.dataset.local);
  };
  $("#focusToggle").onclick = () => toggleFocus();
  $("#paintBar button").onclick = cancelFormat;
  $("#transformBar button").onclick = () => endTransform(true);
  $("#transformBar button:last-child").onclick = () => endTransform();
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    if (e.pointerType !== "touch") openObjectMenu(e);
  };
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!actionPopup.contains(e.target)) closeObjectMenu();
      if (
        transformSession &&
        e.target !== canvas &&
        !e.target.closest("#transformBar")
      )
        endTransform();
    },
    true,
  );
  for (const type of ["resize", "blur"])
    window.addEventListener(type, closeObjectMenu);
  $("#view").addEventListener("scroll", closeObjectMenu);
  installTips();
  $("#properties").addEventListener("toggle", rememberInspector, true);
  $("#properties").addEventListener("scroll", rememberInspector);
  window.addEventListener("pagehide", () => {
    rememberInspector();
    saveComfort();
  });
}
