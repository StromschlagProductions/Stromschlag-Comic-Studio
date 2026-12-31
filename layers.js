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
      '<div class="row layerButtons">' +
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
    for (const s of strokes) paintStoredStroke(c, s, r, transform);
    c.restore();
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
