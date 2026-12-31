// The stroke log stays in image coordinates. Untagged strokes from 0.2 belong to layer 0.
const blends = {
  normal: "Normal",
  multiply: "Multiplizieren",
  screen: "Negativ multiplizieren",
  overlay: "Ineinanderkopieren",
  darken: "Abdunkeln",
  lighten: "Aufhellen",
  "soft-light": "Weiches Licht",
  "hard-light": "Hartes Licht",
  difference: "Differenz",
};
function newLayer(id) {
  return {
    id,
    name: "Ebene " + (id + 1),
    visible: true,
    opacity: 100,
    blend: "normal",
  };
}
function layers(p) {
  return (p.layers ??= [newLayer(0)]);
}
function currentLayer(p = active()) {
  return layers(p).find((l) => l.id === p.layer) || layers(p)[0];
}
function validLayers(p) {
  if (p.layers === undefined) return true;
  return (
    Array.isArray(p.layers) &&
    p.layers.length > 0 &&
    p.layers.every(
      (l) =>
        Number.isSafeInteger(l.id) &&
        typeof l.name === "string" &&
        typeof l.visible === "boolean" &&
        Number.isFinite(l.opacity) &&
        l.opacity >= 0 &&
        l.opacity <= 100 &&
        Object.hasOwn(blends, l.blend),
    )
  );
}
function layerUI(p) {
  const l = currentLayer(p);
  return group(
    row(
      '<label for="layerPanel">Zeichenebenen</label><select id="layerPanel">' +
        rects()
          .map(
            (_, i) =>
              '<option value="' +
              i +
              '" ' +
              (i === pi ? "selected" : "") +
              ">Panel " +
              (i + 1) +
              "</option>",
          )
          .join("") +
        "</select>",
    ) +
      '<div class="stack">' +
      layers(p)
        .map(
          (q) =>
            '<div class="row layerRow ' +
            (q === l ? "chosen" : "") +
            '">' +
            btn(
              "layerEye:" + q.id,
              "eye",
              "",
              q.visible ? "" : "muted",
              q.visible ? "Ausblenden" : "Einblenden",
            ) +
            btn(
              "layerPick:" + q.id,
              null,
              "<span>" +
                esc(q.name) +
                "</span><small>" +
                q.opacity +
                " %</small>",
              "layerName",
            ) +
            "</div>",
        )
        .reverse()
        .join("") +
      '</div><div class="row layerButtons">' +
      btn("layerAdd", "plus", "", "", "Ebene hinzufügen") +
      btn("layerRename", "pen-line", "", "", "Umbenennen") +
      btn("layerUp", null, "↑", "", "Nach oben") +
      btn("layerDown", null, "↓", "", "Nach unten") +
      btn("layerDelete", "trash-2", "", "", "Ebene löschen") +
      "</div>" +
      '<label>Mischmodus<select id="blend">' +
      Object.entries(blends)
        .map(
          ([v, t]) =>
            '<option value="' +
            v +
            '" ' +
            (v === l.blend ? "selected" : "") +
            ">" +
            t +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      range("Ebenendeckkraft", "layerOpacity", l.opacity, 0, 100, " %"),
  );
}
function layerAction(a, v, p) {
  const stack = layers(p),
    l = currentLayer(p),
    i = stack.indexOf(l);
  if (a === "layerDock") {
    layerDockOpen = !layerDockOpen;
    ui();
    return;
  }
  if (a === "layerMaskPick") {
    inkAreas.set(p, structuredClone(l.stencil));
    areaOpen = true;
    ui();
    return;
  }
  if (a === "layerClip" && !i && !l.clip)
    return toast("Eine Schnittmaske braucht eine Ebene darunter.");
  if (
    l.locked &&
    [
      "layerDelete",
      "layerRemove",
      "layerMaskInvert",
      "layerMaskRemove",
      "layerMaskToggle",
    ].includes(a)
  )
    return toast("Ebene zuerst entsperren.");
  if (a === "layerPick") {
    p.layer = +v;
    panelUI();
    persist();
    return;
  }
  if (a === "layerRename")
    return dialog(
      "Ebene umbenennen",
      '<input id="layerName" maxlength="64" value="' +
        esc(l.name) +
        '">' +
        wide("layerNameSave", "check", "Übernehmen", "yellow"),
    );
  if (a === "layerDelete")
    return dialog(
      "Ebene löschen?",
      "<p>" +
        esc(l.name) +
        "</p>" +
        wide("layerRemove", "trash-2", "Ebene löschen", "yellow") +
        wide("close", null, "Abbrechen"),
    );
  const dest = i + (a === "layerUp" ? 1 : -1);
  if (["layerUp", "layerDown"].includes(a) && !stack[dest]) return;
  save();
  if (a === "layerCopy") {
    const copy = structuredClone(l);
    copy.id = Math.max(...stack.map((t) => t.id)) + 1;
    copy.name += " · Kopie";
    delete copy.storySketch;
    copy.locked = false;
    const strokes = p.ink.filter((s) => (s.layer ?? 0) === l.id);
    for (const s of strokes) p.ink.push({ ...s, layer: copy.id });
    stack.splice(i + 1, 0, copy);
    p.layer = copy.id;
  }
  if (a === "layerLock") l.locked = !l.locked;
  if (a === "layerAlpha") l.alphaLock = !l.alphaLock;
  if (a === "layerClip") l.clip = !l.clip;
  if (a === "layerMaskToggle") l.maskOff = !l.maskOff;
  if (a === "layerMaskRemove") {
    delete l.stencil;
    delete l.maskOff;
  }
  if (a === "layerMaskInvert") l.stencil.inverse = !l.stencil.inverse;
  if (a === "layerEye") {
    let target = stack.find((q) => q.id === +v);
    target.visible = !target.visible;
  }
  if (a === "layerNameSave") l.name = $("#layerName").value.trim() || l.name;
  if (a === "layerAdd") {
    p.layer = Math.max(...stack.map((q) => q.id)) + 1;
    stack.splice(i + 1, 0, newLayer(p.layer));
  }
  if (a === "layerRemove") {
    p.ink = p.ink.filter((s) => (s.layer ?? 0) !== l.id);
    stack.splice(i, 1);
    if (!stack.length) stack.push(newLayer(0));
    p.layer = stack[Math.max(i - 1, 0)].id;
  }
  if (a === "layerUp" || a === "layerDown")
    [stack[i], stack[dest]] = [stack[dest], stack[i]];
  fixClipBase(stack);
  ui();
}
// Only the panel being drawn on needs live, separately composited surfaces.
// Reuse a single scratch canvas for all other panels, printing and export.
const liveSurfaces = new Map();
function releaseSurfaces() {
  for (let surface of liveSurfaces.values()) {
    surface.remove();
    surface.width = surface.height = 0;
  }
  liveSurfaces.clear();
}
function liveSurface(layer, rect) {
  const [x, y, w, h] = rect;
  let surface = liveSurfaces.get(layer.id);
  if (!surface) {
    surface = document.createElement("canvas");
    surface.className = "inkLayer";
    surface.setAttribute("aria-hidden", "true");
    surface.width = Math.ceil((w * canvas.width) / 1000);
    surface.height = Math.ceil((h * canvas.height) / H);
    liveSurfaces.set(layer.id, surface);
    $("#vector").before(surface);
  }
  Object.assign(surface.style, {
    left: x / 10 + "%",
    top: (y / H) * 100 + "%",
    width: w / 10 + "%",
    height: (h / H) * 100 + "%",
    clipPath: rect.poly
      ? "polygon(" +
        rect.poly
          .map(
            ([a, b]) => ((a - x) / w) * 100 + "% " + ((b - y) / h) * 100 + "%",
          )
          .join(",") +
        ")"
      : "none",
    mixBlendMode: layer.blend,
    opacity: layer.opacity / 100,
    zIndex: 1 + layers(active()).indexOf(layer),
  });
  return surface;
}
function paintLayers(p, r, transform, live, ctx, ink) {
  if (!p.ink.length) return;
  for (let layer of layers(p)) {
    if (!layer.visible) continue;
    let strokes = p.ink.filter((s) => (s.layer ?? 0) === layer.id);
    if (!strokes.length) continue;
    let surface = live ? liveSurface(layer, r) : ink;
    let c = surface.getContext("2d");
    if (!live) c.clearRect(0, 0, ink.width, ink.height);
    beginInk(c, r, transform, live ? null : ctx.getTransform());
    finishInkLayer(c, p, layer, r, transform);
    if (!live) {
      ctx.save();
      ctx.globalAlpha = layer.opacity / 100;
      ctx.globalCompositeOperation =
        layer.blend === "normal" ? "source-over" : layer.blend;
      ctx.resetTransform();
      ctx.drawImage(ink, 0, 0);
      ctx.restore();
    }
  }
}

// A single control tree moves between a full-height dock and the compact inspector.
let layerDockOpen = true;
const layerDock = document.createElement("div");
layerDock.id = "inkDock";
layerDock.hidden = true;
layerDock.setAttribute("aria-label", "Zeichenebenen");
layerDock.setAttribute("role", "region");
document.querySelector("#sideDivider").before(layerDock);
function layerControls(p) {
  const l = currentLayer(p);
  const flag = (key, text, on) =>
    btn("layer" + key, null, text, on ? "on" : "border");
  return (
    layerUI(p) +
    '<div class="inkChoices layerFlags">' +
    flag("Lock", l.locked ? "Gesperrt" : "Sperren", l.locked) +
    flag("Alpha", "Alpha-Sperre", l.alphaLock) +
    flag("Clip", "Schnittmaske", l.clip) +
    btn("layerCopy", "copy", "Kopie", "border") +
    "</div>" +
    (l.stencil
      ? '<div class="layerMask"><strong>Ebenenmaske</strong><div class="inkChoices">' +
        flag(
          "MaskToggle",
          l.maskOff ? "Einblenden" : "Ausblenden",
          !l.maskOff,
        ) +
        flag("MaskInvert", "Umkehren", l.stencil.inverse) +
        flag("MaskPick", "Als Auswahl", false) +
        flag("MaskRemove", "Entfernen", false) +
        "</div></div>"
      : "<p>Mit „Auswahl & Füllung“ kannst du hier eine Ebenenmaske anlegen.</p>")
  );
}
function dockSwitch() {
  return wide(
    "layerDock",
    "layers",
    layerDockOpen ? "Ebenenspalte schließen" : "Ebenenspalte öffnen",
    "border dockSwitch",
  );
}
function layerHost(p) {
  return '<div id="smallLayers">' + layerControls(p) + "</div>";
}
function updateInkDock() {
  const slot = $("aside #smallLayers");
  const wide =
    !!slot &&
    layerDockOpen &&
    window.innerWidth >= Math.max(1080, Math.round((1030 * uiScale) / 100));
  const resize = layerDock.hidden === wide;
  layerDock.hidden = !wide;
  document.body.classList.toggle("inkDocked", wide);
  layerDock.replaceChildren();
  if (wide) layerDock.append(slot);
  if (resize) sizePaper();
  if (!slot) return;
  const btn = $(".dockSwitch");
  if (btn)
    btn.hidden =
      window.innerWidth < Math.max(1080, Math.round((1030 * uiScale) / 100));
  const p = active(),
    stack = layers(p);
  const entries = slot.querySelectorAll(".layerRow");
  for (const [index, entry] of entries.entries()) {
    const l = stack[stack.length - 1 - index];
    const handle = entry.querySelector(".layerName");
    handle.insertAdjacentHTML(
      "afterbegin",
      '<canvas class="layerPreview" width="72" height="72" data-preview="' +
        l.id +
        '"></canvas>',
    );
    const label = handle.querySelector("span");
    label.prepend(
      [
        l.clip ? "↳" : "",
        l.locked ? "🔒" : "",
        l.alphaLock ? "α " : "",
        l.stencil && !l.maskOff ? "◩ " : "",
      ].join(""),
    );
    label.title = l.name;
    entry.draggable = true;
    entry.ondragstart = (e) =>
      e.dataTransfer.setData("application/x-comic-layer", String(l.id));
    entry.ondragover = (e) => {
      if (e.dataTransfer.types.includes("application/x-comic-layer")) {
        e.preventDefault();
        entry.classList.add("target");
      }
    };
    entry.ondragleave = () => entry.classList.remove("target");
    entry.ondrop = (e) => {
      e.preventDefault();
      entry.classList.remove("target");
      const id = e.dataTransfer.getData("application/x-comic-layer");
      const from = stack.findIndex((q) => q.id === +id),
        to = stack.indexOf(l);
      if (!id || from < 0 || from === to) return;
      save();
      p.layer = +id;
      stack.splice(to, 0, ...stack.splice(from, 1));
      fixClipBase(stack);
      ui();
    };
  }
  const chosen = slot.querySelector(".chosen");
  if (chosen)
    chosen.parentNode.scrollTop =
      chosen.offsetTop - chosen.parentNode.offsetTop - 20;
  refreshLayers();
}
function refreshLayers() {
  if (!drawingMode() || !$("#smallLayers")) return;
  const p = active(),
    r = rects()[pi],
    matrix = transform(p, r),
    f = 72 / Math.max(r[2], r[3]);
  for (const el of document.querySelectorAll(".layerPreview")) {
    const l = layers(p).find((q) => q.id === +el.dataset.preview);
    if (!l) continue;
    const c = el.getContext("2d");
    c.resetTransform();
    c.clearRect(0, 0, 72, 72);
    c.save();
    c.translate(36, 36);
    c.scale(f, f);
    c.translate(-r[0] - r[2] / 2, -r[1] - r[3] / 2);
    clipPanel(c, r);
    applyImageMatrix(c, matrix);
    c.lineCap = "round";
    finishInkLayer(c, p, l, r, matrix);
  }
}
function fixClipBase(stack) {
  if (stack[0]?.clip) delete stack[0].clip;
}
function onInkResize() {
  if (!drawingMode() || !$("#smallLayers") || drag) return;
  const canDock =
    window.innerWidth >= Math.max(1080, Math.round((1030 * uiScale) / 100));
  if (
    layerDock.hidden === (canDock && layerDockOpen) ||
    $(".dockSwitch")?.hidden === canDock
  )
    panelUI();
}
window.addEventListener("resize", onInkResize);
