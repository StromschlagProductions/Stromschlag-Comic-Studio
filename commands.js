// Device-local keyboard layout. Ctrl means Command on Apple keyboards as well.
const commandGroups = {
  Werkzeuge: [
    ["tool:Auswahl", "Auswählen und verschieben", "V"],
    ["tool:Sprechblase", "Sprechblase", "S"],
    ["tool:Caption", "Caption", "C"],
    ["tool:Text", "Text", "T"],
    ["tool:Effekte", "Effekte und Titel", "F"],
    ["tool:Bilder", "Bilder", "U"],
    ["tool:Panels", "Panels", "P"],
    ["cutPanel", "Panel schneiden", "K"],
    ["tool:Skript", "Skript"],
    ["storyboard", "Storyboard"],
    ["tool:Hand", "Hand", "H"],
    ["magnify", "Lupe", "Z"],
    ["holdHand", "Hand vorübergehend halten", "Space"],
  ],
  Zeichnen: [
    ["tool:Zeichnen", "Stift / Pinsel", "B"],
    ["tool:Radierer", "Radierer", "E"],
    ["pick", "Pipette", "I"],
    ["rectangle", "Rechteckauswahl", "M"],
    ["colorsReset", "Schwarz und Weiß", "D"],
    ["colorsFlip", "Zeichenfarben tauschen", "X"],
    ["palette", "Farbpalette"],
    ["brushEdit", "Stift einstellen"],
  ],
  Lettering: [
    ["letterDesk", "Lettering-Editor", "Shift+L"],
    ["readingPath", "Lesereihenfolge"],
    ["compareLettering", "Lettering vergleichen"],
    ["splitDialogue", "Dialog teilen"],
    ["mixer", "Font-Mixer"],
    ["editText", "Text bearbeiten", "F2"],
    ["styles", "Blasenvorlagen", "Shift+S"],
    ["library", "Schriftbibliothek", "Shift+F"],
    ["format", "Formatpinsel"],
    ["pro:wrap", "Umbrüche vergleichen"],
    ["largerType", "Schrift größer", "Ctrl+Shift+."],
    ["smallerType", "Schrift kleiner", "Ctrl+Shift+,"],
    ["trackingLess", "Zeichen enger", "Alt+ArrowLeft"],
    ["trackingMore", "Zeichen weiter", "Alt+ArrowRight"],
    ["leadingLess", "Zeilen enger", "Alt+ArrowUp"],
    ["leadingMore", "Zeilen weiter", "Alt+ArrowDown"],
  ],
  Bearbeiten: [
    ["undo", "Rückgängig", "Ctrl+Z"],
    ["redo", "Wiederholen", "Ctrl+Shift+Z"],
    ["redoAlt", "Wiederholen (Alternative)", "Ctrl+Y"],
    ["selectObjects", "Alle Textobjekte", "Ctrl+A"],
    ["multiPick", "Mehrfachauswahl"],
    ["copyObjects", "Kopieren", "Ctrl+C"],
    ["cutObjects", "Ausschneiden", "Ctrl+X"],
    ["pasteObjects", "Einfügen", "Ctrl+V"],
    ["duplicate", "Duplizieren", "Ctrl+D"],
    ["groupObjects", "Gruppieren", "Ctrl+G"],
    ["ungroupObjects", "Gruppe lösen", "Ctrl+Shift+G"],
    ["delete", "Löschen", "Delete"],
    ["backDelete", "Löschen (Alternative)", "Backspace"],
    ["transform", "Transformieren", "Shift+T"],
    ["objectLock", "Auswahl sperren"],
    ["objectManager", "Textobjekte verwalten"],
  ],
  Ansicht: [
    ["focus", "Leisten aus- und einblenden", "Tab"],
    ["letterFocus", "Lettering-Modus", "L"],
    ["artwork", "Nur Artwork", "A"],
    ["reader", "Lesemodus", "R"],
    ["grid", "Raster", "G"],
    ["show", "Hilfslinien", "Shift+H"],
    ["snap", "Einrasten", "Shift+M"],
    ["toggle", "Eigenschaften"],
    ["pageOptions", "Seitenleiste"],
    ["reference", "Referenzfenster"],
    ["fit", "Ganze Seite"],
    ["in", "Vergrößern"],
    ["out", "Verkleinern"],
    ["desks", "Arbeitsbereiche"],
  ],
  Projekt: [
    ["save", "Projekt speichern", "Ctrl+S"],
    ["archive", "Projektarchiv", "Ctrl+Shift+S"],
    ["projects", "Meine Comics"],
    ["open", "Projekt öffnen"],
    ["review", "Comic prüfen"],
    ["export", "Exportieren"],
    ["bindings", "Tastaturbefehle"],
    ["manual", "Handbuch", "F1"],
  ],
};
const commandList = Object.values(commandGroups).flat();
const standardKeys = Object.fromEntries(
  commandList.map(([id, , key]) => [id, key || ""]),
);
const keyStorage = "comic.keys.v1";
const keyNames = {
  Ctrl: "Strg",
  Shift: "Umschalt",
  Space: "Leertaste",
  Delete: "Entf",
  Backspace: "Rücktaste",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Tab: "Tab",
};
function keyLabel(key) {
  return key
    ? key
        .split("+")
        .map((k) => keyNames[k] || k)
        .join("+")
    : "";
}
function keyCodeFor(e) {
  if (e.getModifierState?.("AltGraph")) return "";
  let k =
    e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (e.shiftKey && e.code === "Period") k = ".";
  if (e.shiftKey && e.code === "Comma") k = ",";
  return (
    (e.ctrlKey || e.metaKey ? "Ctrl+" : "") +
    (e.altKey ? "Alt+" : "") +
    (e.shiftKey ? "Shift+" : "") +
    k
  );
}
function keyProblem(key) {
  if (!key) return "";
  if (
    !/^(Ctrl\+)?(Alt\+)?(Shift\+)?([A-ZÄÖÜ0-9.,]|F[1-9]|F1[0-2]|Space|Tab|Delete|Backspace|Arrow(Left|Right|Up|Down))$/.test(
      key,
    )
  )
    return "Bitte eine andere Taste wählen.";
  if (
    /^(Ctrl\+(Shift\+)?(T|W|N|L|R|Tab|[0-9])|Alt\+F4|Shift\+Tab|F5|F11|F12|Alt\+Tab|(?:Shift\+)?Arrow\w+)$/.test(
      key,
    )
  )
    return "Für Browser, Navigation oder Verschieben reserviert.";
  return "";
}
function checkKeys(data) {
  if (
    data?.version !== 1 ||
    !data.keys ||
    Array.isArray(data.keys) ||
    typeof data.keys !== "object"
  )
    throw Error("Keine Studio-Tastaturdatei.");
  const validated = { ...standardKeys };
  for (const [id, key] of Object.entries(data.keys)) {
    if (
      !Object.hasOwn(standardKeys, id) ||
      typeof key !== "string" ||
      keyProblem(key)
    )
      throw Error("Unbekannter Befehl oder ungültiges Kürzel.");
    validated[id] = key;
  }
  // An older layout may already use the new editor shortcut.
  if (
    !Object.hasOwn(data.keys, "letterDesk") &&
    Object.values(data.keys).includes(standardKeys.letterDesk)
  )
    validated.letterDesk = "";
  const assigned = Object.values(validated).filter(Boolean);
  if (new Set(assigned).size !== assigned.length)
    throw Error("Ein Kürzel ist doppelt belegt.");
  return validated;
}
let bindings = { ...standardKeys };
try {
  bindings = checkKeys(JSON.parse(localStorage.getItem(keyStorage)));
} catch {}
const labelFor = (id) => keyLabel(bindings[id]);
function syncKeyHints() {
  for (const button of document.querySelectorAll(
    "#menus [data-act],nav [data-act],header [data-act],#properties .head [data-act],#properties .objectTools [data-act],#workspaceTools [data-act],#letterToggle,#undo,#redo,#refToggle",
  )) {
    const id =
      button.dataset.act ||
      { letterToggle: "letterFocus", refToggle: "reference" }[button.id] ||
      button.id;
    const key = labelFor(id);
    if (button.id === "stripToggle")
      button.dataset.caption = button.getAttribute("aria-label");
    const label = (button.dataset.caption ??= (
      button.title || button.textContent
    ).replace(/ \((Strg\+\w|[A-Z]|F1)\)$/, ""));
    button.title = label + (key ? " (" + key + ")" : "");
    if (button.closest("#menus")) button.dataset.hot = key;
  }
}
function keyDialog() {
  let draft = { ...bindings },
    recording = null;
  dialog(
    "Tastaturbefehle",
    `<div id="keyEditor"><div class="keyActions">
 <input type="search" placeholder="Befehl oder Kürzel suchen" aria-label="Befehl oder Kürzel suchen">
 <button class="border" id="keyReset">Standard</button>
 <button class="border" id="keyImport">Importieren</button><input type="file" accept=".json,application/json" hidden>
 <button class="border" id="keyExport">Exportieren</button></div>
 <p role="status"></p><div class="keyList"></div>
 <div class="row"><button data-act="close">Abbrechen</button><button class="yellow" id="keyApply">Übernehmen</button></div></div>`,
  );
  const box = $("#keyEditor"),
    list = box.querySelector(".keyList"),
    notice = box.querySelector("p"),
    query = box.querySelector("[type=search]"),
    file = box.querySelector("[type=file]");
  const hint =
    "Kürzel anklicken und Tasten drücken. Esc bricht ab. Auf dem Mac funktioniert auch ⌘ für Strg.";
  function render() {
    const q = query.value.toLowerCase(),
      scroll = list.scrollTop;
    list.innerHTML =
      Object.entries(commandGroups)
        .map(([group, rows]) => {
          const cells = rows
            .filter(([id, label]) =>
              (group + " " + label + " " + keyLabel(draft[id]))
                .toLowerCase()
                .includes(q),
            )
            .map(
              ([id, label]) =>
                `<div class="binding"><span>${label}</span><button class="border" data-bind="${id}" aria-label="Kürzel für ${label}">${keyLabel(draft[id]) || "Belegen"}</button><button data-unbind="${id}" title="Kürzel entfernen" aria-label="Kürzel für ${label} entfernen">${icon("x")}</button></div>`,
            )
            .join("");
          return cells ? "<h3>" + group + "</h3>" + cells : "";
        })
        .join("") || "<p>Kein passender Befehl</p>";
    list.scrollTop = scroll;
  }
  function stop(message = hint) {
    recording = null;
    notice.textContent = message;
    render();
  }
  query.oninput = () => stop();
  list.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.unbind) {
      draft[b.dataset.unbind] = "";
      return stop();
    }
    if (recording) stop();
    recording = b.dataset.bind;
    const target = list.querySelector('[data-bind="' + recording + '"]');
    target.classList.add("on");
    target.textContent = "Taste drücken …";
    target.focus({ preventScroll: true });
    notice.textContent = "Jetzt die neue Kombination drücken. Esc bricht ab.";
  };
  box.addEventListener(
    "keydown",
    (e) => {
      if (!recording || !e.target.matches("[data-bind]")) return;
      e.stopPropagation();
      e.preventDefault();
      if (e.key === "Escape") return stop();
      if (["Shift", "Alt", "Meta", "Control", "AltGraph"].includes(e.key))
        return;
      const k = keyCodeFor(e),
        other = commandList.find(([id]) => id !== recording && draft[id] === k);
      if (!k || keyProblem(k) || other) {
        notice.textContent =
          keyProblem(k) ||
          (other
            ? "Schon belegt für „" + other[1] + "“. Erst dort entfernen."
            : "Andere Taste wählen.");
        return;
      }
      draft[recording] = k;
      stop("Geändert. Mit „Übernehmen“ speichern.");
    },
    true,
  );
  $("#keyReset").onclick = () => {
    draft = { ...standardKeys };
    stop("Standardbelegung vorgemerkt.");
  };
  $("#keyExport").onclick = () =>
    downloadArtwork(
      new Blob([JSON.stringify({ version: 1, keys: draft }, null, 2)], {
        type: "application/json",
      }),
      "Comic-Studio-Tasten.json",
    );
  $("#keyImport").onclick = () => file.click();
  file.onchange = async () => {
    if (!file.files[0]) return;
    try {
      const data = file.files[0];
      if (data.size > 65536) throw Error("Datei zu groß.");
      draft = checkKeys(JSON.parse(await data.text()));
      stop("Eingelesen. Mit „Übernehmen“ speichern.");
    } catch (err) {
      stop("Import fehlgeschlagen. " + err.message);
    }
    file.value = "";
  };
  $("#keyApply").onclick = () => {
    try {
      localStorage.setItem(
        keyStorage,
        JSON.stringify({ version: 1, keys: draft }),
      );
    } catch {
      toast("Nur für diese Sitzung aktiv.");
    }
    bindings = draft;
    modal.close();
    syncKeyHints();
  };
  stop();
  query.focus();
}
let handKey = null,
  secondInk = "#ffffff",
  transformSession = null;
function releaseHand(e) {
  if (!e || !handKey || e.code === handKey || !e.code) {
    handKey = null;
    canvas.classList.remove("handKey");
  }
}
function zoomPoint(e) {
  const levels = zoomSteps.filter((n) => (e.altKey ? n < zoom : n > zoom));
  zoomAt((e.altKey ? levels.at(-1) : levels[0]) ?? zoom, e.clientX, e.clientY);
}
function endTransform(cancel = false) {
  if (!transformSession) return;
  const t = transformSession;
  transformSession = null;
  $("#transformBar").hidden = true;
  if (cancel && t.sheet === pg()) {
    drag = null;
    pg().items = t.items;
    past = t.past;
    future = t.future;
    setObjectSelection(t.indices);
    ui();
    persist();
  }
}
function beginTransform() {
  if (!item()) return toast("Zuerst ein Textobjekt auswählen.");
  transformSession = {
    sheet: pg(),
    items: structuredClone(pg().items),
    past: past.slice(),
    future: future.slice(),
    indices: selectionIndices(),
  };
  $("#transformBar").hidden = false;
}
function nudge(key, coarse) {
  const by = coarse ? 10 : 1,
    dx = by * ((key === "ArrowRight") - (key === "ArrowLeft")),
    dy = by * ((key === "ArrowDown") - (key === "ArrowUp"));
  closeObjectMenu();
  if (item()) {
    const items = selectionIndices().map((i) => pg().items[i]),
      [u, v] = boundedDelta(items, dx, dy);
    if (!u && !v) return;
    save();
    for (const b of items) {
      if (items.length > 1) translateObject(b, b, u, v);
      else {
        b.x += u;
        b.y += v;
        snapDock(b);
        if (b.tailMode === 5) offPanel(b);
      }
    }
    drawVectors();
    hintOverlap();
  } else if (mode === "Bilder" && active()?.img && !active().locked) {
    save();
    const p = active(),
      old = panStart(p, rects()[pi]);
    p.dx = old.dx + dx;
    p.dy = old.dy + dy;
    draw();
  } else return;
  persist();
}
const letteringKeys = {
  largerType: ["size", 0.5, 5, 120],
  smallerType: ["size", -0.5, 5, 120],
  trackingLess: ["tracking", -1, -5, 15],
  trackingMore: ["tracking", 1, -5, 15],
  leadingLess: ["leading", -1, 60, 200],
  leadingMore: ["leading", 1, 60, 200],
};
function tuneType(id) {
  if (!item()) return;
  closeObjectMenu();
  const [key, step, min, max] = letteringKeys[id];
  save();
  for (const i of selectionIndices()) {
    const b = pg().items[i];
    const unit = key === "size" ? pt : 1;
    b[key] = clamp((b[key] ?? base[key]) * unit + step, min, max) / unit;
    snapDock(b);
  }
  panelUI();
  drawVectors();
  persist();
}
function dispatchShortcut(id, e) {
  if (id === "holdHand") {
    handKey = e.code || e.key;
    canvas.classList.add("handKey");
    return;
  }
  if (id === "magnify") {
    selectTool("Zoom");
    return ui();
  }
  if (id === "rectangle") {
    if (mode !== "Zeichnen") selectTool("Zeichnen");
    areaTool = "";
    return editArea("areaTool", "rect", active());
  }
  if (id === "cutPanel" && mode !== "Panels") selectTool("Panels");
  if (id === "pick" && !drawingMode()) selectTool("Zeichnen");
  if (id === "tool:Auswahl" && item()) {
    mode = "Auswahl";
    pickMany = false;
    return ui();
  }
  if (id === "tool:Zeichnen" || id === "tool:Radierer") {
    areaTool = "";
    polygon = [];
    placingVP = false;
  }
  if (id === "colorsReset" || id === "colorsFlip") {
    [pen.color, secondInk] =
      id === "colorsReset" ? ["#000000", "#ffffff"] : [secondInk, pen.color];
    rememberInk(pen.color);
    panelUI();
    persist();
    toast("Zeichenfarbe " + pen.color);
    return;
  }
  if (["grid", "show", "snap"].includes(id)) return toggleGuidance(id);
  if (id === "transform") return beginTransform();
  if (id === "pro:wrap" && (!item() || item().shape >= 4))
    return toast("Zuerst eine Sprechblase auswählen.");
  if (id === "styles" && item()?.shape === 4)
    return toast("Wähle eine Blase oder eine Caption.");
  if (id === "editText" && (!item() || moreSelected.length))
    return toast("Wähle einen einzelnen Text.");
  if (id === "redoAlt") id = "redo";
  if (id === "backDelete") id = "delete";
  runAction(id);
}
function commandKey(e) {
  if (
    !ready ||
    projectBusy ||
    e.defaultPrevented ||
    e.isComposing ||
    document.querySelector("dialog[open]")
  )
    return;
  const key = keyCodeFor(e),
    id = Object.keys(bindings).find((id) => key && bindings[id] === key);
  const target = e.target,
    inlineEdit = inline.contains(target),
    control = target.closest(
      "input,textarea,select,[contenteditable],[role=separator]",
    );
  if (e.key === "Escape" && dismissFloating()) {
    e.preventDefault();
    return;
  }
  if (transformSession && ["Enter", "Escape"].includes(e.key)) {
    e.preventDefault();
    endTransform(e.key === "Escape");
    return;
  }
  if (drag && e.key !== "Escape") return;
  // Never use a printable tool shortcut to intercept typing or tab navigation.
  const withCommand =
    e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key);
  if (control && !(inlineEdit && withCommand && id in letteringKeys)) {
    if (
      inlineEdit &&
      id === "copyObjects" &&
      withCommand &&
      window.getSelection().isCollapsed
    ) {
      e.preventDefault();
      inline.blur();
      return objectAction("copyObjects");
    }
    if (!withCommand || !["save", "archive", "manual"].includes(id)) return;
  }
  if (e.key === "Escape") {
    if (!control) escapeCanvas();
    return;
  }
  if (
    (e.key === "Tab" || e.key === " ") &&
    target.closest("button,a,summary") &&
    target.matches(":focus-visible")
  )
    return;
  if (
    /^Arrow(Left|Right|Up|Down)$/.test(e.key) &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    (item() || mode === "Bilder")
  ) {
    e.preventDefault();
    return nudge(e.key, e.shiftKey);
  }
  if (!id) return;
  if (id === "pasteObjects" && !objectClipboard) return;
  if (
    ["copyObjects", "cutObjects", "delete", "backDelete"].includes(id) &&
    !item()
  )
    return;
  e.preventDefault();
  if (id in letteringKeys) return tuneType(id);
  if (e.repeat) return;
  if (!inline.hidden) inline.blur();
  if (transformSession) endTransform();
  closeObjectMenu();
  cancelFormat();
  dispatchShortcut(id, e);
}
function installKeys() {
  document.addEventListener("keydown", commandKey);
  window.addEventListener("keyup", releaseHand);
  window.addEventListener("blur", () => releaseHand());
  syncKeyHints();
}
