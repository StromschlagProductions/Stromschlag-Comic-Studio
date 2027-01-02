const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d");
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
  icons[k]
    .map(
      ([tag, attr]) =>
        "<" +
        tag +
        " " +
        Object.entries(attr)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("") +
  "</svg>";
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (a, k, t = "", cl = "", title = "") =>
  '<button data-act="' +
  a +
  '" class="' +
  cl +
  '" title="' +
  esc(title || t) +
  '">' +
  (k ? icon(k) : "") +
  t +
  "</button>";
const wide = (a, k, t, cl = "border") => btn(a, k, t, "wide " + cl);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
let notice;
function toast(t, duration = 2600) {
  $("#toast").classList.remove("usageHint");
  clearTimeout(notice);
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  notice = setTimeout(() => ($("#toast").hidden = true), duration);
}
const tools = {
  Auswahl: "mouse-pointer-2",
  Panels: "panels-top-left",
  Bilder: "image",
  Skript: "script",
  Sprechblase: "message-circle",
  Caption: "caption",
  Text: "type",
  Effekte: "burst",
  Zeichnen: "pencil",
  Radierer: "eraser",
  Hand: "hand",
  Hilfe: "circle-help",
};
const assets = {},
  fonts = [
    "Comic Neue",
    "Bangers",
    "DM Sans",
    "Georgia",
    "Arial",
    "Courier New",
  ];
const pt = ((210 / 1000) * 72) / 25.4;
const base = {
  shape: 0,
  font: 0,
  size: 9 / pt,
  width: 310,
  fill: "#ffffff",
  color: "#101012",
  border: "#101012",
  outline: 5,
  tail: 26,
  bend: 0,
  leading: 110,
  tracking: 0,
  words: 0,
  padding: 28,
  lettering: true,
  optical: 1,
  marginPct: 110,
  radius: 34,
  align: 1,
  bold: false,
  italic: false,
};
let defaults = { ...base, autoTail: 1 },
  pen = { ...brushes[0], color: "#121212" },
  rubber = { size: 45 };
const panel = () => ({ img: null, scale: 100, dx: 0, dy: 0, ink: [] });
const blank = () => ({
  layout: 0,
  gap: 16,
  paperColor: "#ffffff",
  frameColor: "#101014",
  frameWidth: 6,
  frameStyle: 0,
  split: 52,
  column: 50,
  panels: Array.from({ length: 6 }, panel),
  items: [],
});
const balloon = (x, y, text, style = {}) => ({
  ...(style.shape >= 4 ? plainDefaults() : defaults),
  x,
  y,
  text,
  tx: x + 110,
  ty: y + 150,
  ...style,
});
let demo = blank();
for (let i = 0; i < 3; i++) demo.panels[i].img = "sample" + i;
demo.items = [
  balloon(496, 175, "Bereit für den\nStart?", {
    tx: 785,
    bend: 52,
    ty: 202,
    width: 335,
  }),
  balloon(179, 1255, "Mehr als\nbereit!", {
    tx: 302,
    ty: 1105,
    width: 250,
  }),
  balloon(753, 1240, "WOOOSH!", {
    shape: 4,
    font: 1,
    color: "#ffdb26",
    size: 96,
    width: 450,
    angle: -14,
    outline: 10,
  }),
];
let doc = { name: "Mission Orion", pages: [demo] },
  page = 0,
  pi = 0,
  selected = 0,
  mode = "Auswahl",
  zoom = 100,
  drag = null,
  boxes = [],
  past = [],
  future = [];
const pg = () => doc.pages[page],
  item = () => pg().items[selected],
  active = () => pg().panels[pi];
// Completed strokes are immutable. Share their point arrays between undo states.
function snap() {
  return {
    page,
    pi,
    selected,
    moreSelected: moreSelected.slice(),
    pickMany,
    mode,
    doc: {
      ...doc,
      pages: doc.pages.map((p) => ({
        ...p,
        guides: structuredClone(p.guides),
        heights: p.heights?.slice(),
        cuts: structuredClone(p.cuts),
        perspective: structuredClone(p.perspective),
        items: structuredClone(p.items),
        panels: p.panels.map((q) =>
          snapshotPanel(q, {
            ...q,
            plan: structuredClone(q.plan),
            mask: structuredClone(q.mask),
            tone: structuredClone(q.tone),
            lines: structuredClone(q.lines),
            layers: structuredClone(q.layers),
            ink: q.ink.slice(),
          }),
        ),
      })),
    },
  };
}
function save() {
  past.push(snap());
  if (past.length > 45) past.shift();
  future = [];
  persist();
  historyUI();
}
function historyUI() {
  $("#undo").disabled = !past.length;
  $("#redo").disabled = !future.length;
}
function restore(from, to) {
  if (!from.length) return;
  to.push(snap());
  persist();
  artworkOnly = false;
  ({ doc, page, pi, selected, moreSelected, pickMany, mode } = from.pop());
  ui();
}
const layouts = [
  [[1], [2]],
  [[1]],
  [[2], [2]],
  [[2], [1]],
  [[1], [1], [1]],
  [[2], [2], [2]],
  [[1]],
];
function templateRects(p = pg()) {
  if (p.layout === 6) return [[0, 0, 1000, H]];
  const rows = layouts[p.layout],
    g = p.gap,
    w = 932,
    h = H - 68 - g * (rows.length - 1);
  let y = 34,
    rs = [];
  rows.forEach(([n], i) => {
    const height = (h * rowHeights(p)[i]) / 100;
    let a = ((w - g) * (p["col" + i] ?? p.column)) / 100;
    rs.push([34, y, n === 1 ? w : a, height]);
    if (n === 2) rs.push([34 + a + g, y, w - g - a, height]);
    y += height + g;
  });
  return rs;
}
// A viewport-sized overlay also shows parts outside the page, without adding
// scrollable space or changing any of the canvases used for saving and printing.
function showCropPreview(d) {
  const panel = active(),
    im = assets[panel.img];
  if (!im || mode !== "Bilder") return;
  const r = rects()[pi],
    matrix = transform(panel, r),
    [X, Y, z] = matrix;
  const w = im.crop[2] * z,
    h = im.crop[3] * z;
  if (
    !panel.rotation &&
    !panel.mirrorX &&
    !panel.mirrorY &&
    !r.poly &&
    X >= r[0] &&
    Y >= r[1] &&
    X + w <= r[0] + r[2] &&
    Y + h <= r[1] + r[3]
  ) {
    d.cropPreview?.remove();
    return;
  }

  const view = $("#view"),
    frame = view.getBoundingClientRect();
  const paper = canvas.getBoundingClientRect();
  const width = view.clientWidth,
    height = view.clientHeight;
  if (!width || !height) return;
  const preview = (d.cropPreview ??= document.createElement("canvas"));
  if (!preview.isConnected) {
    preview.id = "cropPreview";
    preview.setAttribute("aria-hidden", "true");
    $("#vector").before(preview);
  }
  const left = frame.left - paper.left,
    top = frame.top - paper.top;
  preview.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
  const density = Math.min(2, window.devicePixelRatio || 1);
  const pw = Math.round(width * density),
    ph = Math.round(height * density);
  if (preview.width !== pw) preview.width = pw;
  if (preview.height !== ph) preview.height = ph;
  const c = preview.getContext("2d");
  c.clearRect(0, 0, pw, ph);
  c.save();
  c.beginPath();
  c.rect(0, 0, pw, ph);
  c.scale(pw / width, ph / height);
  c.translate(-left, -top);
  c.scale(paper.width / 1000, paper.height / H);
  vertices(r).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.clip("evenodd");
  paintPhoto(c, im, matrix);
  c.restore();
}
const ink = document.createElement("canvas");
ink.width = canvas.width;
ink.height = canvas.height;
function beginInk(ic, rect, placement, matrix) {
  ic.save();
  if (matrix || ic.canvas === ink) {
    if (matrix) ic.setTransform(matrix);
    else ic.setTransform(ink.width / 1000, 0, 0, ink.height / H, 0, 0);
    clipPanel(ic, rect);
  } else {
    ic.setTransform(
      ic.canvas.width / rect[2],
      0,
      0,
      ic.canvas.height / rect[3],
      0,
      0,
    );
    ic.translate(-rect[0], -rect[1]);
  }
  applyImageMatrix(ic, placement);
  ic.lineCap = "round";
}
function paintSegments(ic, s, start, region) {
  ic.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
  ic.globalAlpha = s.opacity / 100;
  if (s.outlineInk) return paintOutline(ic, s, region);
  ic.strokeStyle = s.color;
  if (s.brushPath) return paintBrushPath(ic, s, region);
  if (s.mouseCurve && s.brush !== 3) return paintMouseCurve(ic, s.points);
  let prev = s.points[Math.max(0, start - 1)];
  for (let i = start; i < s.points.length; i++) {
    let point = s.points[i];
    if (s.brush === 3) {
      const theta = ((s.nib ?? 40) * Math.PI) / 180;
      const dx = Math.cos(theta) / 2,
        dy = Math.sin(theta) / 2;
      ic.beginPath();
      for (const [p, factor] of [
        [prev, -1],
        [prev, 1],
        [point, 1],
        [point, -1],
      ])
        ic.lineTo(p[0] + p[2] * dx * factor, p[1] + p[2] * dy * factor);
      ic.closePath();
      ic.fillStyle = s.color;
      ic.fill();
      ic.lineWidth = point[2] * 0.14;
      ic.stroke();
      prev = point;
      continue;
    }
    ic.lineWidth = point[2];
    ic.beginPath();
    ic.moveTo(prev[0], prev[1]);
    ic.lineTo(point[0] + 0.001, point[1]);
    ic.stroke();
    prev = point;
  }
}
function drawPanel(r, i, clean, ctx = canvas.getContext("2d"), scratch = ink) {
  let [x, y, w, h] = r,
    p = pg().panels[i],
    im = assets[p.img],
    matrix = transform(p, r);
  ctx.save();
  clipPanel(ctx, r);
  for (const key of Object.keys(artTracks))
    if (p[key]?.behind) paintArt(ctx, r, key, p[key]);
  if (im) paintPhoto(ctx, im, matrix);
  else if (
    !clean &&
    !p.ink.length &&
    !p.tone &&
    !p.lines &&
    mode === "Bilder" &&
    !p.locked
  ) {
    ctx.fillStyle = "#f7f7f8";
    ctx.fillRect(...r);
    ctx.fillStyle = "#85858b";
    ctx.font = "600 25px DM";
    ctx.textAlign = "center";
    ctx.fillText("+ Bild einfügen", x + w / 2, y + h / 2);
  }
  for (const key of Object.keys(artTracks))
    if (!p[key]?.behind) paintArt(ctx, r, key, p[key]);
  paintLayers(
    p,
    r,
    matrix,
    !clean && pi === i && ["Zeichnen", "Radierer"].includes(mode),
    ctx,
    scratch,
  );
  ctx.restore();
}
const shapes = [
  "M13 57C-2 34 10 10 48 10S98 38 84 57Q68 77 41 70L15 86L23 65Z",
  "M12 12H84Q91 12 91 19V60Q91 69 84 69H42L20 86V69H12Q5 69 5 60V19Q5 12 12 12Z",
  "M14 48Q-3 31 16 24Q17 9 34 13Q46 0 59 12Q81 6 81 24Q102 32 86 48Q86 65 67 62Q55 77 37 63Q12 69 14 48ZM31 75a4 4 0 1 1-1 0M18 86a2 2 0 1 1-1 0",
  "M4 35L23 33L17 11L39 21L52 4L60 23L84 13L78 34L95 45L75 53L85 75L60 66L48 88L37 67L14 76L22 54Z",
];
const row = (s) => '<div class="row">' + s + "</div>",
  group = (s) => '<div class="group">' + s + "</div>";
const range = (t, k, v, min, max, unit = "") =>
  row(
    '<label for="' +
      k +
      '">' +
      t +
      "</label><output>" +
      esc(v) +
      unit +
      "</output>",
  ) +
  '<input id="' +
  k +
  '" type="range" min="' +
  min +
  '" max="' +
  max +
  '" value="' +
  esc(v) +
  '" data-unit="' +
  unit +
  '" data-key="' +
  k +
  '">';
const color = (t, k, v) =>
  '<label class="row"><input type="color" value="' +
  esc(v) +
  '" data-key="' +
  k +
  '">' +
  t +
  "</label>";
const seg = (key, v, list) =>
  '<div class="seg">' +
  list
    .map((k, i) => btn(key + ":" + i, k, "", v === i ? "on" : "", k))
    .join("") +
  "</div>";
function letterSpacingControls(b) {
  return b.lettering
    ? range(
        "Rand relativ zur Versalhöhe",
        "marginPct",
        b.marginPct ?? 110,
        30,
        200,
        " %",
      ) +
        (b.shape < 4
          ? `<label class="pencilOnly"><input type="checkbox" data-key="optical" ${b.optical ? "checked" : ""}> Text optisch zentrieren</label>`
          : "")
    : range("Innenabstand", "padding", b.padding, 5, 90);
}
function panelUI() {
  rememberInspector();
  if (masking !== item()) masking = null;
  let b = item(),
    p = active(),
    a = $("aside"),
    title = b
      ? b.shape === 4
        ? b.fx
          ? "Effekt & Titel"
          : "Text"
        : b.shape === 5
          ? "Caption"
          : "Sprechblase"
      : mode,
    body = "";
  if (moreSelected.length || pickMany) {
    const indices = selectionIndices();
    title =
      (selectionIsGroup(indices) ? "Gruppe" : "Auswahl") +
      " · " +
      indices.length;
    body = selectionPanel();
  } else if (mode === "Skript") body = scriptList();
  else if (b) {
    if (b.shape === 4)
      body += b.fx ? fxToolbar(b) : wide("fxOn", "burst", "Effekte hinzufügen");
    if (b.shape !== 4) body += wide("styles", "message-circle", "Stilvorlagen");
    if (b.shape === 5) body += captionControls();
    if (b.shape < 4)
      body += group(
        '<label>Form</label><div class="row shapes">' +
          shapes
            .map((d, i) =>
              btn(
                "shape:" + i,
                null,
                '<svg viewBox="0 0 100 95"><path d="' +
                  d +
                  '" stroke="currentColor" stroke-width="5" stroke-linejoin="round" fill="none"/></svg>',
                i === b.shape ? "on" : "",
                ["Oval", "Abgerundet", "Gedanke", "Gezackt"][i],
              ),
            )
            .join("") +
          "</div>",
      );
    if (b.fixedFrame && b.shape !== 4)
      body += wide("autoFrame", "maximize", "An Text anpassen");
    body += group(
      row(
        "<label>Schrift</label>" +
          btn("editText", "pen-line", "Text bearbeiten"),
      ) +
        '<div class="row"><select aria-label="Schriftart" data-key="font">' +
        fontIdsInOrder()
          .map(
            (i) =>
              '<option value="' +
              i +
              '" ' +
              (b.font === i ? "selected" : "") +
              ">" +
              esc(fonts[i]) +
              "</option>",
          )
          .join("") +
        "</select>" +
        btn("font", "plus", "", "border", "Eigene Schrift laden") +
        "</div>" +
        btn("library", "book-open", "Schriften vergleichen", "border") +
        '<div class="typeTools">' +
        btn(
          "pickGlyph",
          null,
          "Glyphen &amp; Kerning",
          "border glyphLaunch",
          "Glyphen & Kerning",
        ) +
        btn(
          "mixer",
          "mixIcon",
          b.mix ? esc(mixLabel(b)) + " · Bearbeiten" : "Font-Mixer",
          "border mixLaunch",
        ) +
        "</div>" +
        row(
          '<div class="step border">' +
            btn("smaller", "minus", "", "", "Kleiner") +
            '<input aria-label="Schriftgröße in Punkt" type="number" step="0.5" min="5" max="120" id="points" value="' +
            (b.size * pt).toFixed(1) +
            '"> pt' +
            btn("bigger", "plus", "", "", "Größer") +
            "</div>" +
            seg("align", b.align, [
              "align-left",
              "align-center",
              "align-right",
            ]),
        ) +
        row(
          '<div class="seg" style="width:91px">' +
            btn("bold", "bold", "", b.bold ? "on" : "", "Fett") +
            btn("italic", "italic", "", b.italic ? "on" : "", "Kursiv") +
            "</div>" +
            color("Textfarbe", "color", b.color),
        ),
    );
    body +=
      "<details><summary>Typografie & Abstände</summary>" +
      group(
        range("Zeilenabstand", "leading", b.leading, 60, 200, " %") +
          range("Zeichenabstand", "tracking", b.tracking, -5, 15) +
          range("Wortabstand", "words", b.words, -10, 25) +
          (b.shape === 4
            ? ""
            : '<label class="pencilOnly"><input type="checkbox" data-key="lettering" ' +
              (b.lettering ? "checked" : "") +
              "> Comic-Lettering</label>" +
              '<div id="letterSpacingControls">' +
              letterSpacingControls(b) +
              "</div>"),
      ) +
      "</details>";
    if (b.shape === 4) body += maskControls(b);
    if (b.shape < 4)
      body +=
        wide("pro:wrap", "align-left", "Umbrüche vergleichen") +
        flowControls(b) +
        balloonTools(b);
    if (b.fx) body += fxControls(b);
    else
      body +=
        '<p class="wordTip">Markiere Text für Fett, Kursiv oder Farbe. Mit „Wort“ erweiterst du die Auswahl, mit A⁺ gestaltest du ein Zeichen. „Zusammenhalten“ verhindert einen Umbruch zwischen markierten Wörtern.</p>';
    const connection = b.shape < 4 && linked(b);
    if (connection || [0, 1, 3].includes(b.shape)) {
      const bend = connection ? b.joinBend || 0 : b.bend;
      body += group(
        row(
          (connection ? "<label>Steg</label>" : "<label>Schweif</label>") +
            btn("straight", null, "Gerade", !bend ? "on" : "") +
            btn("curved", null, "Gebogen", bend ? "on" : ""),
        ) +
          wide(
            "pro:autoTail",
            null,
            b.autoTail ? "Breite nach Schrift · O" : "Breite nach Schrift",
            b.autoTail ? "on" : "border",
          ) +
          (b.autoTail ? "" : range("Breite", "tail", b.tail, 4, 90)) +
          range("Krümmung", connection ? "joinBend" : "bend", bend, -180, 180) +
          (!connection && b.tailMode === 4
            ? range("Zweite Krümmung", "bend2", b.bend2 ?? -45, -180, 180)
            : ""),
      );
    }
    body += group(
      row(
        (b.shape === 4 ? "" : color("Füllung", "fill", b.fill)) +
          color("Kontur", "border", b.border),
      ) +
        range("Konturstärke", "outline", b.outline, 0, 16, " px") +
        (b.shape === 5
          ? range("Deckkraft der Füllung", "opacity", b.opacity, 0, 100, " %")
          : "") +
        ([1, 5].includes(b.shape)
          ? range("Rundung", "radius", b.radius, 0, 110)
          : ""),
    );
    if (b.shape < 4)
      body += group(
        (b.shape === 2 || connection
          ? ""
          : choice("Schweif", "tailMode", b.tailMode || 0, [
              "Klassisch",
              "Blitz",
              "Ohne Spitze",
              "Sternspitze · Squink",
              "S-Kurve",
              "Stimme im Off",
            ])) +
          choice("Linie", "dash", b.dash || 0, [
            "Durchgezogen",
            "Gestrichelt",
            "Gepunktet",
          ]) +
          range(
            "Deckkraft der Blase",
            "opacity",
            b.opacity ?? 100,
            0,
            100,
            " %",
          ),
      );
    if (b.shape < 4) body += wide("defaults", "star", "Als Standard festlegen");
    body += group(
      range("Textbreite", "width", b.width, 70, 900, " px") +
        (b.shape === 4
          ? range("Drehung", "angle", b.angle || 0, -180, 180, "°")
          : ""),
    );
  } else if (mode === "Panels") {
    body =
      group(
        '<label>Seitenlayout</label><div class="layouts">' +
          layouts
            .slice(0, 6)
            .map((_, i) =>
              btn(
                "layout:" + i,
                null,
                '<svg viewBox="0 0 1000 1414">' +
                  rects({ ...blank(), layout: i, gap: 70 })
                    .map(
                      ([x, y, w, h]) =>
                        '<rect x="' +
                        x +
                        '" y="' +
                        y +
                        '" width="' +
                        w +
                        '" height="' +
                        h +
                        '" fill="#505058"/>',
                    )
                    .join("") +
                  "</svg>",
                "border " + (i === pg().layout ? "on" : ""),
                "Layout " + (i + 1),
              ),
            )
            .join("") +
          "</div>",
      ) +
      group(
        wide(
          "cover",
          "file-image",
          "Cover · Bild bis zum Rand",
          pg().layout === 6 ? "on" : "border",
        ) +
          (pg().layout === 6
            ? wide("coverTitle", "burst", "Covertitel einfügen")
            : "") +
          wide(
            "reshape",
            "pen-tool",
            reshape ? "Form abschließen" : "Panel frei formen",
            reshape ? "yellow" : "border",
          ) +
          (reshape
            ? "<p>Goldene Ecken verschieben, blaue Punkte zu neuen Ecken ziehen.</p>" +
              wide("unmask", "rotate-ccw", "Form zurücksetzen")
            : "") +
          wide(
            "cutPanel",
            null,
            cutter ? "Schneiden beenden" : "Panel teilen",
            cutter ? "yellow" : "border",
          ) +
          (cutter
            ? choice("Schnittrichtung", "cutDirection", cutDirection, [
                "Automatisch",
                "Horizontal ↔",
                "Vertikal ↕",
                "Diagonal",
              ]) +
              (cutDirection === 0 || cutDirection === 3
                ? "<p>Ziehe in die gewünschte Richtung. Esc beendet das Schneiden.</p>"
                : "<p>Zum Teilen klicken oder tippen. Beim Ziehen kannst du die Position korrigieren.</p>")
            : "<p>Aktiviere das Werkzeug für mehrere Schnitte. Für einen einzelnen Schnitt halte beim Ziehen Umschalt gedrückt.</p>"),
      ) +
      group(
        range("Panelabstand", "gap", pg().gap, 6, 75, " px") +
          row(
            color("Seite", "paperColor", pg().paperColor ?? "#ffffff") +
              color("Rahmen", "frameColor", pg().frameColor ?? "#101014"),
          ) +
          frameControls(pg()) +
          heightControls() +
          dividers()
            .map((d) =>
              range(
                "Reihe " + (d.row + 1) + " · links",
                "col" + d.row,
                d.value,
                15,
                85,
                " %",
              ),
            )
            .join("") +
          (layouts[pg().layout].length > 1
            ? "<p>Ziehe die gelben Griffe direkt auf der Seite.</p>"
            : ""),
      ) +
      row(
        btn("flip:vertical", null, "↕ Oben / unten", "border") +
          btn("flip:horizontal", null, "↔ Links / rechts", "border"),
      ) +
      wide("add", "file-plus", "Neue leere Seite", "yellow");
  } else if (mode === "Bilder") {
    body =
      group(
        "<label>Panel " +
          (pi + 1) +
          "</label><p>Panel antippen oder ein Bild direkt hineinziehen.</p>",
      ) +
      wide(
        "image",
        "upload",
        p.img ? "Bild ersetzen" : "Bild einfügen",
        "yellow",
      );
    if (p.img && p.locked)
      body = group("<label>Panel " + (pi + 1) + "</label>") + imageTools(p);
    else if (p.img)
      body +=
        group(
          choice("Anpassung", "fit", p.fit || 0, [
            "Ausfüllen",
            "Einpassen",
            "Originalgröße",
          ]) +
            range("Bildgröße", "scale", p.scale, p.fit ? 25 : 100, 400, " %") +
            "<p>Zieh das Bild, um den Ausschnitt zu wählen. Außerhalb des Panels siehst du dabei das restliche Motiv leicht durchscheinend.</p>",
        ) +
        imageTools(p) +
        wide("reset", "maximize", "Bild zurücksetzen") +
        wide("remove", "trash-2", "Bild entfernen");
    body += artButton();
  } else if (mode === artMode) body = panelArtUI(p);
  else if (mode === "Zeichnen" || mode === "Radierer") {
    let er = mode === "Radierer";
    body =
      group(
        (er
          ? ""
          : seg("type", brushIndex, [
              "pen-tool",
              "pencil",
              "brush",
              "pen-line",
            ]) +
            brushPicker() +
            paletteUI()) +
          range(
            "Strichstärke",
            "size",
            er ? rubber.size : pen.size,
            1,
            120,
            " px",
          ) +
          (er
            ? ""
            : range("Deckkraft", "opacity", pen.opacity, 1, 100, " %") +
              (pen.type === 3
                ? range("Federwinkel", "nib", pen.nib, -90, 90, "°")
                : "") +
              range(
                "Mausglättung",
                "mouseSmooth",
                pen.mouseSmooth,
                0,
                100,
                " %",
              ) +
              range("Stiftglättung", "smooth", pen.smooth, 0, 100, " %") +
              range(
                "Druckkurve",
                "sensitivity",
                pen.sensitivity,
                40,
                180,
                " %",
              ) +
              '<label><input data-key="pressure" type="checkbox" ' +
              (pen.pressure ? "checked" : "") +
              "> Stiftdruck nutzen</label>"),
      ) +
      '<label class="pencilOnly"><input type="checkbox" id="pencilOnly" ' +
      (pencilOnly ? "checked" : "") +
      "> Nur Stift und Maus zum Zeichnen</label>" +
      layerHost(p) +
      "<p>Ein Finger verschiebt bei aktiver Stiftoption die Seite. Zwei Finger zoomen. Der Radierer wirkt nur auf die gewählte Ebene.</p>";
  } else if (mode === "Effekte") body = artButton() + fxToolbar(null);
  else if (mode === "Caption")
    body = group(
      "<p>Ziehe eine Caption auf und schreibe direkt hinein. Wähle anschließend Ort &amp; Zeit, Gedanke oder Off als Vorlage.</p>",
    );
  else
    body =
      group(
        "<p>" +
          (["Text", "Sprechblase"].includes(mode)
            ? mode === "Text"
              ? "Für einen Text auf die Seite tippen."
              : "Zieh mit dem Stift oder der Maus eine Blase auf und schreib direkt los."
            : mode === "Zoom"
              ? "Klick zum Vergrößern, Alt-Klick zum Verkleinern."
              : mode === "Hand"
                ? "Zieh die vergrößerte Seite mit der Hand."
                : "Einmal tippen zum Markieren, doppelt zum Schreiben. Bilder bearbeitest du mit dem Bilder-Werkzeug.") +
          "</p>",
      ) +
      wide("add", "file-plus", "Neue leere Seite") +
      wide("open", "folder-open", "Projekt öffnen");
  a.innerHTML =
    '<div class="row head"><h2>' +
    title +
    "</h2>" +
    (b
      ? '<div class="actions">' +
        (!moreSelected.length
          ? btn("format", "roller", "", "", "Formatpinsel")
          : "") +
        btn("duplicate", "copy", "", "", "Duplizieren") +
        btn("delete", "trash-2", "", "", "Löschen") +
        "</div>"
      : "") +
    "</div>" +
    (mode === "Auswahl" || (b && mode !== "Skript")
      ? protectionToolbar() + (artworkOnly ? "" : objectToolbar())
      : "") +
    body;
  if (!b && ["Sprechblase", "Caption"].includes(mode))
    $("aside .head").insertAdjacentHTML(
      "afterend",
      wide(
        "styles",
        "message-circle",
        pendingBalloon
          ? esc(pendingBalloon.name) + " · Stil ändern"
          : "Stilvorlagen",
        "border",
      ),
    );
  if (drawingMode()) {
    $("aside .head").insertAdjacentHTML(
      "afterend",
      dockSwitch() + inkOptions(p),
    );
    $("#areaControls").ontoggle = (e) => {
      if (e.target.isConnected) areaOpen = e.target.open;
    };
    $("#perspControls").ontoggle = (e) => {
      if (e.target.isConnected) perspectiveOpen = e.target.open;
    };
  } else {
    areaTool = "";
    polygon = [];
    placingVP = false;
  }
  updateInkDock();
  if (mode === artMode) paintArtTiles();
  const chars = a.querySelector('[data-fx-section="glyph"]');
  if (chars) chars.ontoggle = () => drawVectors();
  restoreInspector(title);
}
const zoomSteps = [
  50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 500, 650, 800, 1000,
  1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400,
];
function zoomView(action) {
  let next = zoom;
  if (action === "fit") next = 100;
  else if (action === "in")
    next = zoomSteps.find((step) => step > zoom) ?? zoom;
  else
    next =
      zoomSteps
        .slice()
        .reverse()
        .find((step) => step < zoom) ?? zoom;
  const view = $("#view"),
    viewport = view.getBoundingClientRect();
  zoomAt(
    next,
    viewport.left + view.clientWidth / 2,
    viewport.top + view.clientHeight / 2,
  );
}
function zoomAnchor(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  return {
    fx: (cx - rect.left) / rect.width,
    fy: (cy - rect.top) / rect.height,
  };
}
function zoomAt(
  next,
  cx,
  cy,
  { fx, fy } = zoomAnchor(cx, cy),
  preview = false,
) {
  const view = $("#view");
  zoom = next;
  sizePaper();
  const r = canvas.getBoundingClientRect();
  view.scrollBy(r.left + fx * r.width - cx, r.top + fy * r.height - cy);
  if (preview) placeEditor();
  else drawVectors();
}
function sizePaper() {
  let v = $("#view"),
    w =
      (Math.min(v.clientWidth - 48, ((v.clientHeight - 48) * 1000) / H) *
        zoom) /
      100;
  $("#paper").style.cssText =
    "width:" + w + "px;height:" + (w * H) / 1000 + "px";
  $("#paper").classList.toggle("pixelView", w >= 2 * canvas.width);
  const display = $('#zoom [data-act="fit"]');
  if (display) {
    display.textContent = Math.round(zoom) + " %";
    return;
  }
  $("#zoom").innerHTML =
    btn("out", "minus", "", "", "Verkleinern") +
    btn("fit", null, zoom + " %", "", "Einpassen") +
    btn("in", "plus", "", "", "Vergrößern") +
    "<i></i>" +
    btn("fit", "maximize", "", "", "Seite einpassen");
}
function fit() {
  sizePaper();
  draw();
}
function ui() {
  closeObjectMenu();
  syncStrip();
  // Keep the tool buttons and their focus, scroll position and shortcuts
  // intact while changing pages or editing an object.
  const rail = $("nav");
  if (!rail.childElementCount)
    rail.innerHTML = Object.entries(tools)
      .map(
        ([name, k]) =>
          (name === "Zeichnen" ? "<hr>" : "") + btn("tool:" + name, k, name),
      )
      .join("");
  for (const tool of rail.querySelectorAll("button")) {
    const label = tool.dataset.act.slice(5);
    const on = mode === label || (mode === artMode && label === "Effekte");
    tool.classList.toggle("on", on);
    if (label !== "Hilfe") tool.setAttribute("aria-pressed", on);
  }
  $("#title").innerHTML =
    "<span>" + esc(doc.name) + "</span>" + icon("pen-line");
  $("#pages").innerHTML =
    btn("prev", "chevron-left", "", "", "Vorherige Seite") +
    btn(
      "pageOptions",
      "files",
      "Seite " + (page + 1) + " / " + doc.pages.length,
      "",
      "Seitenleiste ein- oder ausblenden",
    ) +
    btn("next", "chevron-right", "", "", "Nächste Seite") +
    "<i></i>" +
    btn("add", "plus", "", "", "Neue Seite");
  $("[data-act=prev]").disabled = !page;
  $("[data-act=next]").disabled = page === doc.pages.length - 1;
  canvas.style.cursor =
    mode === "Zoom"
      ? "zoom-in"
      : mode === artMode || (mode === "Panels" && cutter)
        ? "crosshair"
        : mode === "Hand"
          ? "grab"
          : [
                "Zeichnen",
                "Radierer",
                "Sprechblase",
                "Text",
                "Caption",
                "Skript",
              ].includes(mode)
            ? "crosshair"
            : "default";
  panelUI();
  historyUI();
  if (drag?.kind === "move" && !liveSurfaces.size) drawVectors();
  else draw();
}
const modal = $("dialog");
function dialog(title, content) {
  modal.innerHTML =
    row("<h2>" + title + "</h2>" + btn("close", "x", "", "", "Schließen")) +
    content;
  modal.showModal();
}
$("#undo").innerHTML = icon("undo-2");
$("#redo").innerHTML = icon("redo-2");
$("#undo").onclick = () => restore(past, future);
$("#redo").onclick = () => restore(future, past);
$("#export").innerHTML = icon("download") + "<span>Exportieren</span>";
$("#export").onclick = () =>
  dialog(
    "Exportieren",
    wide("print", "printer", "Druckausgabe & PDF", "yellow") +
      wide("review", "check", "Comic prüfen") +
      wide("psd", "layers", "Aktuelle Seite als PSD mit Ebenen") +
      wide("png", "file-image", "Aktuelle Seite als PNG") +
      wide("panelExport", "panels-top-left", "Panels als PNG oder PSD …") +
      wide("save", "save", "Projekt speichern (.comic)") +
      wide("open", "folder-open", "Projekt öffnen"),
  );
$("#title").onclick = () =>
  dialog(
    "Projektname",
    '<input id="name" maxlength="60" value="' +
      esc(doc.name) +
      '">' +
      wide("rename", "check", "Übernehmen", "yellow") +
      wide("projects", "files", "Meine Comics") +
      wide("new", "file-plus", "Neues Projekt") +
      wide("open", "folder-open", "Projekt öffnen"),
  );
function switchPage(n, tool = "Auswahl") {
  reshape = false;
  cutter = false;
  artworkOnly = false;
  page = n;
  pi = 0;
  clearObjectSelection();
  mode = tool;
  zoom = 100;
  fit();
}
function selectTool(t) {
  lastLetterTap = null;
  pendingBalloon = null;
  if (t === "Hilfe")
    return dialog(
      studioTitle,
      wide("manual", "book-open", "Bebildertes Handbuch · F1", "yellow") +
        wide("bindings", "settings-2", "Tastaturbefehle") +
        wide("news", "book-open", "Was ist neu?") +
        '<div class="quickHelp"><h3>Deine erste Comicseite</h3>' +
        "<p><b>1. Seite aufteilen</b><br>Unter Panels ein Layout wählen. Ziehe an den gelben Griffen oder teile ein Panel mit dem Schneidewerkzeug.</p>" +
        "<p><b>2. Bilder einsetzen</b><br>Ziehe ein Bild in ein Panel und verschiebe den Ausschnitt. Auf dem iPad kannst du das Panel mit dem Bildwerkzeug antippen.</p>" +
        "<p><b>3. Dialog schreiben</b><br>Ziehe eine Sprechblase auf und tippe direkt hinein. Ziehe die gelbe Spitze zur Figur. Markiere einen Buchstaben für A⁺.</p>" +
        "<p><b>4. Comic sichern</b><br>Speichere über Datei eine .comic-Kopie auf deinem Gerät. Die automatische Sicherung bleibt in diesem Browser.</p></div>" +
        studioWebsite,
    );
  reshape = false;
  cutter = false;
  pendingCue = null;
  if (t === "Skript" || t === artMode) toggleProperties(true);
  if (t === artMode && !active()[artTrack])
    artTrack = active().lines ? "lines" : "tone";
  if (!["Bilder", "Zeichnen", "Radierer", "Hand", "Panels"].includes(t))
    artworkOnly = false;
  mode = t;
  clearObjectSelection();
}
document.addEventListener("click", (e) => {
  let button = e.target.closest("[data-act]");
  if (!button) return;
  runAction(button.dataset.act);
});
function runAction(action) {
  if (transformSession) endTransform();
  if (formatSource) cancelFormat();
  let [a, v] = action.split(":"),
    b = item(),
    p = active();
  if (a === "uploadFonts") return $("#fontFile").click();
  if (a === "fav" || a === "compare") {
    if (a === "fav") profile(+v).star = !profile(+v).star;
    else if (comparison.has(+v)) comparison.delete(+v);
    else comparison.add(+v);
    renderFonts();
    persist();
    return;
  }
  if (modal.open) modal.close();
  if (a === "pickGlyph") return editGlyphs();
  if (a === "mixer") return mixSelection();
  if (a === "letterDesk") return openLetterDesk();
  if (a === "readingPath") return toggleReadingPath();
  if (a === "compareLettering") return compareLettering();
  if (a === "splitDialogue") return openDialogueSplit();
  if (a === "toggleFlow") return toggleDialogueFlow(b);
  if (a === "hintSettings") return hintDialog();
  if (a === "bindings") return keyDialog();
  if (a === "desks") return deskDialog(v === "extensions");
  if (a === "inspiration") return openInspiration();
  if (a === "focus") return toggleFocus();
  if (a === "magnify") return dispatchShortcut("magnify");
  if (a === "format") return formatDialog();
  if (a === "pro") return proAction(v, b);
  if (a === "letterFocus") return setLetterFocus(!letterFocus);
  if (a === "reference") return toggleReference();
  if (a === "palette") return paletteDialog();
  if (a === "inkColor") {
    pen.color = (doc.palette || studioColors)[+v];
    rememberInk(pen.color);
    refreshPalette();
    return persist();
  }
  if (a === "storyboard") return openStoryboard();
  if (a === "manual") return manualDialog();
  if (a === "review") return comicReview();
  if (a === "archive") return projectArchive();
  if (a === "archiveDownload") return exportProject(true);
  if (objectViewAction(a)) return;
  if (artAction(a, v, p) || objectAction(a, v)) return;
  if (imageAction(a, v, p)) return;
  if (a === "brushEdit") return openBrushEditor();
  if (a === "projects") return openProjects();
  if (a === "versions")
    return projectTask(async () => {
      if (await flushBook()) showVersions();
      else localError();
    });
  if (a === "reader") return openReader();
  if (a === "guides") return guideDialog();
  if (a === "news") return showReleases();
  if ((a.startsWith("area") || a.startsWith("vp")) && drawingMode())
    return editArea(a, v, p);
  if (a.startsWith("layer")) return layerAction(a, v, p);
  if (effectAction(a, v, b)) return;
  if (scriptAction(a, v)) return;
  if (a === "captionStyle") {
    save();
    Object.assign(b, captionStyles[v]);
    return ui();
  }
  if (extraAction(a, v)) return;
  if (a === "autoFrame") {
    save();
    delete b.fixedFrame;
    delete b.sideFrame;
    delete b.minW;
    delete b.minH;
    return ui();
  }
  if (a === "editText") return editHere();
  if (a === "tool") selectTool(v);
  if (a === "new")
    return projectTask(() =>
      changeBook({ name: "Mein Comic", pages: [blank()] }, 0, null, {}, true),
    );
  if (a === "rename") {
    save();
    doc.name = $("#name").value.trim() || "Mein Comic";
  }
  if (a === "pageOptions") return toggleStrip();
  if (a === "copyPage") {
    const [start, count] = pageGroup(page);
    save();
    doc.pages.splice(
      start + count,
      0,
      ...structuredClone(doc.pages.slice(start, start + count)),
    );
    switchPage(page + count);
  }
  if (a === "removePage") {
    const [start, count] = pageGroup(page);
    const label =
      count === 2
        ? `Doppelseite ${start + 1} und ${start + 2}`
        : `Seite ${page + 1}`;
    if (doc.pages.length <= count || !confirm(label + " löschen?")) return;
    save();
    doc.pages.splice(start, count);
    switchPage(Math.min(start, doc.pages.length - 1));
  }
  if (a === "add") {
    save();
    doc.pages.push(blank());
    switchPage(doc.pages.length - 1);
    mode = "Panels";
  }
  if (a === "next" || a === "prev") {
    switchPage(page + (a === "next" ? 1 : -1), mode);
  }
  if (["in", "out", "fit"].includes(a)) return zoomView(a);
  if (a === "frameStyle" && (pg().frameStyle ?? 0) !== +v) {
    save();
    pg().frameStyle = +v;
  }
  if (a === "cover") {
    save();
    if (
      pg().cuts?.[0] ||
      pg().panels[0].mask ||
      pg()
        .panels.slice(1, rects().length)
        .some((q) => q.img || q.ink.length || q.tone || q.lines || q.plan)
    ) {
      doc.pages.splice(page, 0, blank());
      switchPage(page);
      mode = "Panels";
      toast("Neue Coverseite vor der aktuellen Seite angelegt.");
    }
    pg().layout = 6;
    pg().frameWidth = 0;
    pi = 0;
    reshape = cutter = false;
  }
  if (a === "reshape") {
    reshape = !reshape;
    cutter = false;
  }
  if (a === "coverTitle") {
    save();
    selected =
      pg().items.push(
        balloon(500, 200, doc.name, {
          ...base,
          shape: 4,
          ...fxStyle(3),
          size: 122,
          width: 890,
        }),
      ) - 1;
    mode = "Auswahl";
    ui();
    editHere();
    inline.select();
    return;
  }
  if (a === "unmask") {
    save();
    delete active().mask;
  }
  if (a === "cutPanel") {
    reshape = false;
    cutter = !cutter;
  }
  if (a === "flip") flipLayout(v === "vertical");
  if (a === "layout") {
    save();
    if (pg().layout === 6 && +v !== 6 && pg().frameWidth === 0)
      pg().frameWidth = 6;
    pg().layout = +v;
    pi = 0;
  }
  if (a === "type") return selectBrush(+v);
  if (a === "pick") {
    mode = "Pipette";
    draw();
    toast("Farbe auf der Seite antippen");
    return;
  }
  if (a === "bold" || a === "italic") {
    if (hasWordSelection()) return applyEmphasis(a);
    save();
    b[a] = !b[a];
  }
  if (a === "shape" || a === "align") {
    save();
    b[a] = +v;
    if (a === "shape") delete b.edgeStyle;
    if (a === "shape" && b.shape === 2) {
      delete b.tailMode;
      delete b.tx2;
      delete b.ty2;
    }
  }
  if (a === "smaller" || a === "bigger") {
    save();
    b.size =
      clamp(Math.round(b.size * pt) + (a === "bigger" ? 1 : -1), 5, 120) / pt;
  }
  if (a === "reset" || a === "remove") {
    save();
    Object.assign(p, {
      fit: 0,
      dx: 0,
      dy: 0,
      scale: 100,
      rotation: 0,
      mirrorX: false,
      mirrorY: false,
    });
    if (a === "remove") p.img = null;
  }
  if (a === "image") $("#imageFile").click();
  if (a === "font") $("#fontFile").click();
  if (a === "open") return $("#projectFile").click();
  if (a === "defaults") {
    defaults = balloonStyle(b);
    persist();
    toast("Als Standard festgelegt");
  }
  if (a === "panelExport") return panelExportDialog();
  if (a === "psd") return exportPSD();
  if (a === "png") return exportPNG();
  if (a === "save") return exportProject();
  if (a === "print") return pressDialog();
  ui();
}
let editing = null;
document.addEventListener("input", (e) => {
  let el = e.target,
    k = el.dataset.key;
  if (inkOptionInput(el)) return;
  if (el.id === "artPanel") return selectArtPanel(+el.value);
  if (k?.startsWith("art_")) return artInput(el, k.slice(4));
  if (k === "dock") {
    const b = item(),
      i = hitPanel(b.x, b.y);
    if (+el.value && (i < 0 || rects()[i].poly)) {
      el.value = b.dock || 0;
      return toast("Zum Andocken die Blase in ein rechteckiges Panel ziehen.");
    }
    save();
    b.dock = +el.value;
    b.anchorPanel = i;
    snapDock(b);
    drawVectors();
    persist();
    return;
  }
  if (k === "tailMode" || k === "dash") {
    save();
    item()[k] = +el.value;
    if (k === "tailMode") {
      const b = item();
      disconnectBalloon(b);
      if (b.tailMode === 5) offPanel(b);
      if (b.tailMode === 4 && !b.bend) b.bend = 45;
      if (b.tailMode === 2) {
        delete b.tx2;
        delete b.ty2;
      }
      panelUI();
    }
    drawVectors();
    persist();
    return;
  }
  if (k === "cutDirection") {
    cutDirection = +el.value;
    return ui();
  }
  if (el.id === "brushPicker") return selectBrush(+el.value);
  if (el.id === "pencilOnly") {
    pencilOnly = el.checked;
    persist();
    return;
  }
  if (el.id === "layerPanel") {
    polygon = [];
    pi = +el.value;
    ui();
    return;
  }
  if (el.id === "blend") {
    save();
    currentLayer().blend = el.value;
    draw();
    return;
  }
  if (k === "layerOpacity") {
    if (editing !== el) {
      save();
      editing = el;
    }
    const l = currentLayer();
    l.opacity = +el.value;
    const surface = liveSurfaces.get(l.id);
    if (surface) surface.style.opacity = l.opacity / 100;
    if (layers(active()).some((t) => t.clip)) {
      draw();
      refreshLayers();
    }
    $(".layerRow.chosen small").textContent = el.value + " %";
    el.previousElementSibling.querySelector("output").textContent =
      el.value + " %";
    persist();
    return;
  }
  if (!k) return;
  let target =
    item() ||
    { Panels: pg(), Bilder: active(), Zeichnen: pen, Radierer: rubber }[mode];
  if (k.startsWith("fx_") || k.startsWith("glyph_")) {
    if (editing !== el) {
      save();
      editing = el;
    }
    const data = k.startsWith("fx_")
      ? target.fx
      : (target.fx.letters[fxIndex] ??= freshLetter());
    data[k.split("_")[1]] = el.type === "color" ? el.value : +el.value;
    if (el.type === "range")
      el.previousElementSibling.querySelector("output").textContent = el.value;
    drawVectors();
    persist();
    return;
  }
  if (k === "fit") {
    save();
    Object.assign(target, { fit: +el.value, dx: 0, dy: 0, scale: 100 });
    ui();
    return;
  }
  if (target !== pen && target !== rubber && editing !== el) {
    if (el === inline) saveTextChange(beforeEdit);
    else save();
    editing = el;
  }
  if (k.startsWith("height")) {
    changeHeight(+k.slice(6), +el.value, rowHeights(pg()));
    realignDocks();
    draw();
    persist();
    return;
  }
  if (el === inline) {
    const rich =
      !!target.glyphs ||
      !!target.mix ||
      !!target.marks ||
      inline.querySelector("span");
    updateEditorText(target);
    if (rich && !e.isComposing) normalizeEditor();
  } else
    target[k] =
      el.type === "checkbox"
        ? k === "optical"
          ? Number(el.checked)
          : el.checked
        : typeof target[k] === "number" ||
            k === "frameWidth" ||
            k === "opacity" ||
            k === "rotation" ||
            k === "angle" ||
            k === "marginPct" ||
            k === "bend2" ||
            k === "joinBend" ||
            (k.startsWith("col") && k !== "color")
          ? +el.value
          : el.value;
  if (k === "text" && target.fx) {
    const glyphSection = $('aside [data-fx-section="glyph"]');
    if (glyphSection) {
      const temp = document.createElement("div");
      temp.innerHTML = fxControls(target);
      glyphSection.innerHTML = temp.querySelector(
        '[data-fx-section="glyph"]',
      ).innerHTML;
    }
  }
  if (k === "joinBend") {
    $('aside [data-act="straight"]').classList.toggle("on", !target.joinBend);
    $('aside [data-act="curved"]').classList.toggle("on", !!target.joinBend);
  }
  if (k === "font") rememberFont(target.font);
  if (k === "width" && target.minW) target.minW = target.width;
  persist();
  if (k === "lettering")
    $("#letterSpacingControls").innerHTML = letterSpacingControls(target);
  if (el.type === "range")
    el.previousElementSibling.querySelector("output").textContent =
      el.value + el.dataset.unit;
  if (target === pen && k === "color") refreshPalette();
  if (target === pen || target === rubber) return;
  if (
    target === pg() &&
    (k === "gap" || k === "frameWidth" || k.startsWith("col"))
  )
    realignDocks();
  if (target === item() || k === "frameWidth") drawVectors();
  else draw();
});
document.addEventListener("change", (e) => {
  editing = null;
  if (e.target.id === "points" && item()) {
    const value = e.target.valueAsNumber;
    if (Number.isFinite(value)) {
      save();
      item().size = clamp(value, 5, 120) / pt;
      draw();
    }
    e.target.value = (item().size * pt).toFixed(1);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.target.id === "points" && e.key === "Enter") e.target.blur();
});
function escapeCanvas() {
  if (masking) {
    masking = null;
    if (drag?.kind === "cover") drag = null;
    return ui();
  }
  if (stripDrag) return stopStripDrag();
  if (drag?.kind === "area") {
    drag = null;
    areaTool = "";
    polygon = [];
    return ui();
  }
  if (
    drawingMode() &&
    !drag &&
    (areaTool || placingVP || inkAreas.has(active()))
  ) {
    if (!areaTool && !placingVP) inkAreas.delete(active());
    areaTool = "";
    placingVP = false;
    polygon = [];
    return ui();
  }
  if (drag?.kind === "marquee") {
    setObjectSelection(drag.previous);
    drag = null;
    return ui();
  }
  if (drag && drag.kind !== "cut") return;
  if (reshape || cutter || drag?.kind === "cut") {
    if (drag?.kind === "cut") drag = null;
    reshape = false;
    cutter = false;
    return ui();
  }
  selectTool("Auswahl");
  ui();
}
function point(e) {
  let r = canvas.getBoundingClientRect(),
    k = 1000 / r.width;
  return [(e.clientX - r.left) * k, (e.clientY - r.top) * k, k];
}
const hitPanel = (x, y) => rects().findIndex((r) => inPanel(r, x, y));
function hitLetter(x, y, k, includeLocked = false) {
  if (artworkOnly) return -1;
  // A nearby copy's enlarged touch target must not cover the original.
  let nearby = -1;
  for (let i = boxes.length - 1; i >= 0; i--) {
    const target = pg().items[i];
    if (target.hidden || (target.locked && !includeLocked)) continue;
    const r = boxes[i],
      a = ((pg().items[i].angle || 0) * Math.PI) / 180;
    const dx = x - r.x,
      dy = y - r.y;
    const u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a));
    const v = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
    if (u <= r.w / 2 && v <= r.h / 2) return i;
    if (
      nearby < 0 &&
      u <= Math.max(18 * k, r.w / 2) &&
      v <= Math.max(18 * k, r.h / 2)
    )
      nearby = i;
  }
  return nearby;
}
// Single taps in selection mode always leave the object available to delete.
// Track completed taps ourselves because pen and captured touch lack dblclick.
let lastLetterTap;
function tapLetter(d, e) {
  const prior = lastLetterTap;
  lastLetterTap = null;
  if (mode === "Auswahl") {
    const { clientX: x, clientY: y, timeStamp: time, pointerType } = e;
    if (
      !prior ||
      prior.object !== item() ||
      prior.pointerType !== pointerType ||
      time - prior.time > 500 ||
      Math.hypot(x - prior.x, y - prior.y) > 16
    ) {
      lastLetterTap = { object: item(), pointerType, x, y, time };
      return;
    }
  }
  editHere(d.x, d.y);
}
function selectLetter(hit, start) {
  setObjectSelection(withGroups([hit]));
  startObjectMove(hit, start);
  ui();
}
inline.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "pen" && !drag) {
    e.preventDefault();
    canvas.onpointerdown(e);
  }
});
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (drag || e.button !== 0) return;
  hideHint();
  if (
    pencilOnly &&
    e.pointerType === "touch" &&
    ["Zeichnen", "Radierer"].includes(mode)
  ) {
    e.preventDefault();
    return;
  }
  if (e.pointerType === "pen") e.preventDefault();
  if (!inline.hidden) inline.blur();
  let [x, y, k] = point(e),
    i = hitPanel(x, y),
    b = item(),
    box = boxes[selected];
  if (e.pointerType !== "touch") canvas.setPointerCapture(e.pointerId);
  let start = (kind, data = {}) => {
    if (kind !== "move") lastLetterTap = null;
    drag = {
      id: e.pointerId,
      x,
      y,
      kind,
      ...data,
      cloneMove: kind === "move" && e.altKey,
    };
  };
  if (handKey)
    return start("hand", {
      x: e.clientX,
      y: e.clientY,
      left: $("#view").scrollLeft,
      top: $("#view").scrollTop,
    });
  if (formatSource) return paintFormat(hitLetter(x, y, k));
  if (mode === "Zoom") return zoomPoint(e);
  if (
    transformSession &&
    !textGrip(b, box, x, y, k) &&
    !selectionIndices().includes(hitLetter(x, y, k))
  )
    endTransform();
  if (b && masking === b && b.shape === 4)
    return start("cover", { points: [[x, y]] });
  if (mode === artMode) return artPointer(i, x, y, start);
  if (mode === "Panels") {
    if (reshape) {
      const dist = (g) => Math.hypot(g.x - x, g.y - y);
      const grip = polygonGrips().sort((a, b) => dist(a) - dist(b))[0];
      if (grip && dist(grip) < 18 * k) {
        pi = grip.j;
        start("polygon", { grip });
      } else if (i >= 0) pi = i;
      return;
    }
    if (cutter || e.shiftKey) {
      if (i >= 0 && pg().panels[i].mask)
        return toast("Vor dem Teilen die freie Panel-Form zurücksetzen.");
      if (i >= 0)
        start("cut", {
          index: i,
          frame: rects()[i],
          threshold: 5 * k,
          direction: cutter ? cutDirection : 0,
        });
      return;
    }
    const { grips } = panelGeometry();
    const grip = grips.find(
      (g) =>
        Math.abs(g.x - x) < Math.max(g.vertical ? 39 : 24, 14 * k) &&
        Math.abs(g.y - y) < Math.max(g.vertical ? 24 : 39, 14 * k),
    );
    if (grip) return start("seam", { moveSeam: seamDrag(grip, grips) });
    const vertical = rowGrips().find(
      (g) =>
        Math.abs(g.y - y) < Math.max(28, 16 * k) &&
        Math.abs(g.x - x) < Math.max(42, 22 * k),
    );
    if (vertical) {
      start("height", { vertical, heights: rowHeights(pg()) });
      return;
    }
    const split = dividers().find(
      (d) =>
        Math.abs(x - d.x) < Math.max(24, 16 * k) && y >= d.y && y <= d.y + d.h,
    );
    if (split) start("divider", { split });
    return;
  }
  if (mode === "Hand") {
    start("hand", {
      x: e.clientX,
      y: e.clientY,
      left: $("#view").scrollLeft,
      top: $("#view").scrollTop,
    });
    return;
  }
  if (mode === "Pipette") {
    pen.color =
      "#" +
      Array.from(
        ctx
          .getImageData(
            (x * canvas.width) / 1000,
            (y * canvas.height) / H,
            1,
            1,
          )
          .data.slice(0, 3),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
    mode = "Zeichnen";
    return ui();
  }
  if (["Zeichnen", "Radierer"].includes(mode)) {
    if (inkToolStart(i, x, y, k, start)) return;
    if (i < 0) return;
    if (pi !== i) {
      pi = i;
      panelUI();
      draw();
    }
    const layer = currentLayer();
    if (layer.locked) return toast("Ebene ist gesperrt.");
    if (layer.alphaLock && mode === "Radierer")
      return toast("Zum Radieren die Alpha-Sperre lösen.");
    if (!layer.visible || !layer.opacity) {
      toast("Ebene ist unsichtbar");
      return;
    }
    save();
    if (mode === "Zeichnen") rememberInk(pen.color);
    let stroke = {
      brush: mode === "Radierer" ? 0 : pen.type,
      nib: pen.nib,
      layer: layer.id,
      color: pen.color,
      opacity: mode === "Radierer" ? 100 : pen.opacity,
      erase: mode === "Radierer",
      points: [],
    };
    if (inkAreas.has(active()))
      stroke.area = structuredClone(inkAreas.get(active()));
    if (layer.alphaLock) stroke.alphaLock = true;
    const hasInk = liveSurfaces.has(layer.id);
    const rect = rects()[i];
    start("stroke", {
      stroke,
      surface: liveSurface(layer, rect),
      transform: transform(active(), rect),
      rect,
      bounds: canvas.getBoundingClientRect(),
    });
    startInkPath(drag, pen, e.pointerType, hasInk);
    prepareMaskedStroke(drag, active(), layer);
    initializeRays(drag);
    active().ink.push(stroke);
    return updateInkPath(drag, e);
  }
  if (
    ["Auswahl", "Sprechblase", "Text", "Effekte", "Caption", "Skript"].includes(
      mode,
    ) &&
    pg().items[hitLetter(x, y, k, true)]?.locked
  ) {
    toast("Objekt gesperrt · Ansicht → Textobjekte verwalten");
    return;
  }
  if (mode === "Skript") {
    if (pendingCue !== null) placeCue(pendingCue, x, y);
    else {
      const hit = hitLetter(x, y, k);
      if (hit >= 0) return selectLetter(hit, start);
      toast("Wähle zuerst einen Text im Skript.");
    }
    return;
  }
  if (transformStart(b, box, x, y, k, start)) return;
  // The open glyph inspector owns drags on letters, even with Effekte active.
  if (
    b && box && !moreSelected.length && !pickMany && !e.shiftKey && glyphMode()
  ) {
    const index = glyphAt(b, box, x, y);
    if (index >= 0) {
      fxIndex = index;
      const { x: left, y: top } = b.fx.letters[index] || freshLetter();
      start("glyph", { left, top });
      return refreshFX();
    }
  }
  if (mode === "Effekte") {
    e.preventDefault();
    const hit = hitLetter(x, y, k);
    if (hit >= 0 && pg().items[hit].shape === 4) {
      if (pg().items[hit].fx) return selectLetter(hit, start);
      selected = hit;
      if (!item().fx) {
        save();
        item().fx = { ...fxBase, letters: {} };
      }
    } else {
      save();
      selected =
        pg().items.push(
          balloon(x, y, "ZACK!", {
            ...base,
            shape: 4,
            size: 96,
            width: 580,
            ...fxStyle(fxLook),
          }),
        ) - 1;
    }
    fxIndex = 0;
    ui();
    if (hit < 0 || pg().items[hit].shape !== 4) {
      editHere();
      inline.select();
    }
    return;
  }
  if (mode === "Text") {
    e.preventDefault();
    // Use the rotated hit area, just like the selection tool.
    const existing = hitLetter(x, y, k);
    if (existing >= 0) {
      selected = existing;
      ui();
      editHere(x, y);
      return;
    }
    save();
    selected =
      pg().items.push(
        balloon(x, y, "", { shape: 4, outline: 0, font: 1, size: 60 }),
      ) - 1;
    ui();
    editHere();
    return;
  }
  if (
    e.shiftKey &&
    !pickMany &&
    selectionIndices().includes(hitLetter(x, y, k))
  ) {
    startObjectMove(hitLetter(x, y, k), start);
    drag.toggleOnTap = true;
    return;
  }
  if (selectionPointer(e, x, y, k, start)) return;
  if (b && box && b.shape !== 4) {
    const choices = resizePoints(b, box).map((g) => ({
      ...g,
      kind: "resize",
      radius: Math.min(15 * k, Math.hypot(g.x - b.x, g.y - b.y) * 0.6),
    }));
    if (b.shape < 4 && b.tailMode !== 2) {
      if (Number.isFinite(b.tx2))
        choices.push({ x: b.tx2, y: b.ty2, kind: "tail2", radius: 20 * k });
      const [tx, ty] = tip(b);
      choices.push({ x: tx, y: ty, kind: "tail", radius: 20 * k });
      if (b.shape !== 2 && !linked(b)) {
        tailGrips(b, box).forEach(([mx, my], i) =>
          choices.push({
            x: mx,
            y: my,
            kind: i ? "bend2" : "bend",
            radius: 16 * k,
          }),
        );
      }
    }
    const distance = (g) => Math.hypot(g.x - x, g.y - y);
    const grip = choices
      .filter((g) => distance(g) < g.radius)
      .sort((a, b) => distance(a) - distance(b))[0];
    if (grip) {
      if (grip.kind !== "resize") return start(grip.kind);
      return start("resize", {
        rect: box,
        sx: grip.sx,
        sy: grip.sy,
        size: b.size,
        original: { ...b },
      });
    }
  }
  const guide = guideHit(x, y, k);
  if (guide >= 0) return start("guide", { guide });
  const hit = hitLetter(x, y, k);
  if (hit >= 0 && mode !== "Bilder") return selectLetter(hit, start);
  clearObjectSelection();
  // Existing balloon handles take priority. Empty space starts the next
  // balloon even when a photo fills the panel underneath.
  if (mode === "Sprechblase" || mode === "Caption") {
    start("create");
    [drag.x, drag.y] = alignPoint(drag, x, y, k, e.altKey);
    return;
  }
  lastLetterTap = null;
  if (mode === "Bilder" && i >= 0) {
    pi = i;
    if (active().locked) toast("Bild gesperrt");
    else if (active().img) start("pan", panStart(active(), rects()[i]));
    else $("#imageFile").click();
  }
  ui();
};
function resizeSide(b, { rect, sx, sy, original }, w, h) {
  // Clamp at the last size that fits without moving either perpendicular edge.
  function candidate(t) {
    const minW = sx ? rect.w + (w - rect.w) * t : rect.w,
      minH = sy ? rect.h + (h - rect.h) * t : rect.h;
    const trial = {
      ...original,
      sideFrame: 1,
      fixedFrame: 1,
      minW,
      minH,
      width: sx ? minW : original.width,
      x: rect.x + (sx * (minW - rect.w)) / 2,
      y: rect.y + (sy * (minH - rect.h)) / 2,
    };
    const r = measure(trial);
    return r.w <= minW + 0.01 && r.h <= minH + 0.01 ? trial : null;
  }
  let result = candidate(1);
  if (!result) {
    let low = 0,
      high = 1;
    for (let i = 0; i < 9; i++) {
      const mid = (low + high) / 2,
        trial = candidate(mid);
      if (trial) {
        low = mid;
        result = trial;
      } else high = mid;
    }
  }
  delete b.sideFrame;
  delete b.fixedFrame;
  delete b.minW;
  delete b.minH;
  Object.assign(b, result || original);
}
window.addEventListener("blur", () => {
  if (drag?.kind === "pan") canvas.onpointercancel({ pointerId: drag.id });
});
canvas.onpointerleave = clearCutHover;
canvas.onpointermove = (e) => {
  if (!drag && mode === "Auswahl") {
    const g = textGrip(item(), boxes[selected], ...point(e));
    const cursor =
      g?.kind === "rotate"
        ? "grab"
        : g?.kind === "resize"
          ? !g.sx
            ? "ns-resize"
            : !g.sy
              ? "ew-resize"
              : g.sx === g.sy
                ? "nwse-resize"
                : "nesw-resize"
          : "default";
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
  }
  if (!drag && mode === "Panels" && cutter && cutDirection) {
    const [x, y] = point(e);
    const i = hitPanel(x, y);
    clearCutHover();
    if (i >= 0)
      $("#vector").insertAdjacentHTML(
        "beforeend",
        cutPreview(
          planCut({ frame: rects()[i], direction: cutDirection }, x, y),
        ),
      );
    return;
  }
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.kind === "stroke") return updateInkPath(drag, e);
  let d = drag,
    [x, y] = point(e),
    dx = x - d.x,
    dy = y - d.y,
    b = item();
  if (d.kind === "cover") {
    const [u, v] = d.points.at(-1);
    if (Math.hypot(u - x, v - y) > 1) {
      d.points.push([x, y]);
      $("#coverDraft").innerHTML = coverOverlay();
    }
    return;
  }
  if (["vp", "area"].includes(d.kind)) return moveInkTool(d, x, y);
  if (d.kind === "marquee") return updateMarquee(d, x, y);
  if (d.kind === "cut") {
    d.cut = planCut(d, x, y);
    return drawVectors();
  }
  if (d.kind === "hand")
    return $("#view").scrollTo(
      d.left + d.x - e.clientX,
      d.top + d.y - e.clientY,
    );
  if (d.kind === "create") {
    [x, y] = alignPoint(d, x, y, point(e)[2], e.altKey);
    dx = x - d.x;
    dy = y - d.y;
    let w = Math.max(100, Math.abs(dx)),
      h = Math.max(55, Math.abs(dy));
    if (!d.saved) {
      if (Math.hypot(dx, dy) < 8) return;
      save();
      d.saved = true;
      selected =
        pg().items.push(
          Object.assign(
            mode === "Caption" ? caption(x, y, "") : balloon(x, y, ""),
            pendingBalloon?.attrs,
          ),
        ) - 1;
      b = item();
    }
    Object.assign(b, {
      x: (x + d.x) / 2,
      y: (y + d.y) / 2,
      width: w,
      minW: w,
      minH: h,
      tx: clamp((x + d.x) / 2 + 100, 15, 985),
      ty: clamp(Math.max(y, d.y) + 110, 15, H - 15),
    });
    if (b.tailMode === 5) offPanel(b);
    return drawVectors();
  }
  {
    if (!d.saved) {
      if (
        Math.hypot(dx, dy) < (e.pointerType === "mouse" ? 2 : 3 * point(e)[2])
      )
        return;
      save();
      d.saved = true;
    }
    if (d.cloneMove) {
      d.cloneMove = false;
      const copies = copyForPaste(captureObjects(selectionIndices()), 0, 0);
      const first = pg().items.length;
      pg().items.push(...copies);
      setObjectSelection(copies.map((_, j) => first + j));
      if (d.origins) d.origins.forEach((o, j) => (o.i = first + j));
      d.hit = selected;
      b = item();
      drawVectors();
      panelUI();
    }
    const axisMove = d.kind === "move" && e.shiftKey;
    if (axisMove) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    if (d.kind === "artCenter") return setArtCenter(x, y);
    if (d.kind === "guide") {
      const g = pg().guides[d.guide];
      g.pos = clamp(
        Math.round((g.axis ? y : x) * mmUnit * 10) / (10 * mmUnit),
        0,
        guideLimit(g.axis),
      );
      drawVectors();
      $("#hint").textContent = guideMM(g.pos) + " mm";
      return;
    }
    if (d.kind === "glyph") return moveGlyph(d, b, dx, dy);
    if (d.kind === "polygon") {
      polygonDrag(d, x, y);
      return queuePanelDrag(d);
    }
    if (d.kind === "seam") {
      d.moveSeam(dx, dy);
      return queuePanelDrag(d);
    }
    if (d.kind === "height") {
      const i = d.vertical.index;
      const available = H - 68 - pg().gap * (d.heights.length - 1);
      changeHeight(
        i,
        d.heights[i] + ((i === 0 ? 1 : -1) * 100 * dy) / available,
        d.heights,
      );
    }
    if (d.kind === "divider") {
      let key = "col" + d.split.row;
      pg()[key] = clamp(
        Math.round(d.split.value + (dx * 100) / (932 - pg().gap)),
        15,
        85,
      );
      let slider = $("#" + key);
      slider.value = pg()[key];
      slider.previousElementSibling.querySelector("output").textContent =
        slider.value + " %";
    }
    if (d.kind === "tail2") {
      b.tx2 = clamp(x, 0, 1000);
      b.ty2 = clamp(y, 0, H);
    }
    if (b?.tailMode === 4 && ["bend", "bend2"].includes(d.kind)) {
      const { nx, ny } = curve(b, boxes[selected]),
        key = d.kind === "bend" ? "bend" : "bend2";
      const [u, v] = curveControls(b, boxes[selected])[key === "bend" ? 0 : 1];
      b[key] = clamp((b[key] ?? -45) + (x - u) * nx + (y - v) * ny, -180, 180);
    } else if (d.kind === "bend") {
      let { nx, ny, mid } = curve(b, boxes[selected]);
      b.bend = clamp(
        Math.round(b.bend + 2 * ((x - mid[0]) * nx + (y - mid[1]) * ny)),
        -180,
        180,
      );
    }
    if (d.kind === "move" && d.origins)
      moveSelection(d, dx, dy, point(e)[2], e.altKey || axisMove);
    else if (d.kind === "move") {
      [b.x, b.y] = alignPoint(
        d,
        clamp(d.bx + dx, 0, 1000),
        clamp(d.by + dy, 0, H),
        point(e)[2],
        e.altKey || axisMove,
        guideBounds(boxes[selected], b.angle),
      );
    }
    if (d.kind === "move" && b?.tailMode === 5 && !d.origins) offPanel(b);
    if (d.kind === "tail") {
      disconnectBalloon(b);
      b.tx = clamp(x, 0, 1000);
      b.ty = clamp(y, 0, H);
      if (b.tailMode === 5) offPanel(b);
    }
    if (d.textTransform) return transformMove(d, b, x, y, e.shiftKey);
    if (d.kind === "resize") {
      const { rect, sx, sy } = d;
      const w = clamp(rect.w + sx * dx, 60, 1500),
        h = clamp(rect.h + sy * dy, 40, H);
      if (b.shape < 4 && resizeFlow(b, d, w, h)) return drawVectors();
      if (!sx || !sy) {
        resizeSide(b, d, w, h);
        return drawVectors();
      }
      delete b.sideFrame;
      b.minW = w;
      b.minH = h;
      b.width = w;
      let r = { w, h };
      if (b.shape !== 4) {
        b.fixedFrame = 1;
        r = measure(b);
      } else {
        // Free-standing titles retain their existing scale-to-fit behavior.
        b.size = d.size;
        r = measure(b);
        if (r.w > w + 0.1 || r.h > h + 0.1) {
          let low = 0,
            high = 1;
          for (let i = 0; i < 10; i++) {
            const factor = (low + high) / 2;
            b.size = Math.max(8, d.size * factor);
            r = measure(b);
            if (r.w <= w + 0.1 && r.h <= h + 0.1) low = factor;
            else high = factor;
          }
          b.size = Math.max(8, d.size * low);
          r = measure(b);
        }
      }
      b.x = rect.x + (sx * (r.w - rect.w)) / 2;
      b.y = rect.y + (sy * (r.h - rect.h)) / 2;
    }
    if (d.kind === "pan") {
      const r = rects()[pi],
        midX = r[0] + r[2] / 2,
        midY = r[1] + r[3] / 2;
      const [cx, cy] = alignPoint(
        d,
        midX + d.dx + dx,
        midY + d.dy + dy,
        point(e)[2],
        e.altKey,
      );
      active().dx = cx - midX;
      active().dy = cy - midY;
      showCropPreview(d);
    }
  }
  if (movingPanel(d)) return queuePanelDrag(d);
  if (d.kind === "pan") draw();
  else drawVectors();
};
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => {
      if (drag?.id === e.pointerId) {
        if (drag.kind === "cover") {
          const d = drag;
          drag = null;
          return finishCover(d, item(), e.type === "pointerup");
        }
        if (movingPanel(drag)) {
          const d = drag;
          clearPanelPreview(d);
          drag = null;
          if (d.saved) {
            realignDocks();
            draw();
            persist();
          }
          return;
        }
        if (drag.kind === "area" || drag.kind === "vp") {
          const d = drag;
          drag = null;
          if (e.type === "pointerup" && d.kind === "area") finishArea(d.points);
          drawVectors();
          persist();
          return;
        }
        if (drag.kind === "marquee") {
          if (e.type === "pointerup") {
            if (!drag.rect) setObjectSelection([]);
            mode = "Auswahl";
          } else setObjectSelection(drag.previous);
          drag = null;
          return ui();
        }
        if (drag.kind === "cut") {
          const d = drag;
          drag = null;
          if (e.type === "pointerup") finishCut(d, e);
          return ui();
        }
        if (drag.kind === "stroke") {
          if (e.type === "pointerup") updateInkPath(drag, e);
          releaseInkPath(drag);
          if (layers(active()).some((l) => l.clip)) draw();
          refreshLayers();
          queueThumb();
          scheduleReference();
        }
        if (drag.saved) lastLetterTap = null;
        if (drag.kind === "move" && !drag.saved && e.type === "pointerup") {
          if (pickMany || drag.toggleOnTap) {
            toggleObject(drag.hit);
            ui();
          } else if (!drag.origins && !transformSession) tapLetter(drag, e);
        }
        if (drag.kind === "create" && e.type !== "pointercancel") {
          ui();
          if (drag.saved) editHere();
          else toast("Mit Maus oder Stift eine Blase aufziehen");
        }
        if (["resize", "bend", "bend2", "rotate"].includes(drag.kind)) {
          panelUI();
          updateStatus();
        }
        if (drag.kind === "tail" && drag.saved && item().tailMode !== 5) {
          let b = item(),
            i = boxes.findLastIndex(
              (r, i) =>
                i !== selected &&
                editableObject(pg().items[i]) &&
                pg().items[i].shape < 4 &&
                Math.abs(b.tx - r.x) < r.w / 2 &&
                Math.abs(b.ty - r.y) < r.h / 2,
            );
          if (i >= 0) {
            let dest = pg().items[i];
            dest.id ??= Math.random();
            b.link = dest.id;
            hintConnection(b, i);
            draw();
          }
          panelUI();
        }
        drag.cropPreview?.remove();
        const local =
          e.type === "pointerup" &&
          ["move", "pan", "rotate", "resize"].includes(drag.kind);
        const refresh =
          [
            "tail",
            "tail2",
            "bend",
            "bend2",
            "guide",
            "move",
            "resize",
            "rotate",
          ].includes(drag.kind) || drag.matches?.length;
        const checkOverlap = local &&
          (drag.kind === "move" || (drag.kind === "resize" && drag.saved));
        const selectionOnly = drag.kind === "move" && !drag.saved;
        drag = null;
        if (refresh) drawVectors();
        if (checkOverlap && !transformSession && inline.hidden) hintOverlap();
        if (local) showLocalActions(e.clientX, e.clientY, false);
        if (!selectionOnly) persist();
      }
    };
const read = (file) =>
  new Promise((resolve, reject) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
async function loadImage(src) {
  let image = new Image();
  image.src = src;
  await image.decode();
  return { image, src, crop: [0, 0, image.width, image.height] };
}
function setPanelImage(q, im) {
  const img = "image" + Math.random();
  assets[img] = im;
  Object.assign(q, {
    img,
    fit: 0,
    dx: 0,
    dy: 0,
    scale: 100,
    rotation: 0,
    mirrorX: false,
    mirrorY: false,
  });
}
// Decoding two drops may finish out of order, especially on a tablet.
const pendingImages = new WeakMap();
async function insert(file, i = pi) {
  if (!file || i < 0) return;
  const destination = pg(),
    target = destination.panels[i];
  if (!target) return;
  if (target.locked) return toast("Bild gesperrt");
  const request = { previous: target.img };
  pendingImages.set(target, request);
  try {
    const im = await loadImage(await read(file));
    if (pendingImages.get(target) !== request || target.img !== request.previous)
      return;
    if (
      destination !== pg() ||
      destination.panels[i] !== target ||
      target.locked ||
      projectBusy
    )
      return toast("Seite gewechselt · Bild erneut einsetzen");
    save();
    pi = i;
    clearObjectSelection();
    setPanelImage(active(), im);
    ui();
  } catch {
    if (pendingImages.get(target) === request)
      toast("Bild konnte nicht geladen werden. Probiere PNG oder JPEG.");
  } finally {
    if (pendingImages.get(target) === request) pendingImages.delete(target);
  }
}
canvas.ondragover = (e) => e.preventDefault();
canvas.ondrop = (e) => {
  e.preventDefault();
  insert(e.dataTransfer.files[0], hitPanel(...point(e)));
};
$("#imageFile").onchange = (e) => {
  insert(e.target.files[0]);
  e.target.value = "";
};
const customFonts = [];
function download(href, name) {
  let a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}
function exportProject(portable = false) {
  let data = projectData(portable === true);
  let url = URL.createObjectURL(
    new Blob([JSON.stringify(data)], {
      type: "application/json",
    }),
  );
  download(url, doc.name + ".comic");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
$("#projectFile").onchange = async (e) => {
  let f = e.target.files[0];
  if (!f) return;
  e.target.value = "";
  await projectTask(async () => {
    try {
      const data = validateProject(JSON.parse(await f.text())),
        map = new Map(),
        pictures = {},
        batch = fontBatch(),
        nextProfiles = { ...profiles };
      for (let [key, src] of Object.entries(data.images)) {
        if (!/^data:image\//.test(src)) throw Error();
        let id = "image" + Math.random();
        pictures[id] = await loadImage(src);
        map.set(key, id);
      }
      let fontIds = [];
      for (let f of data.customFonts)
        fontIds.push(await restoreFont(f, false, batch));
      for (let p of data.doc.pages) {
        for (let panel of p.panels)
          if (panel.img) panel.img = map.get(panel.img) || panel.img;
        for (let [i, b] of p.items.entries()) {
          mapObjectFonts(b, (id) => (id < 6 ? id : fontIds[id - 6]));
          p.items[i] = { ...base, optical: 0, ...b };
        }
      }
      data.doc.fontProfiles = {};
      for (const [i, p] of Object.entries(data.profiles || {})) {
        const key = +i >= 6 ? fontIds[+i - 6] : +i;
        const saved = { ...p, features: { ...p.features } };
        nextProfiles[key] ??= structuredClone(saved);
        data.doc.fontProfiles[key] = saved;
      }
      await changeBook(data.doc, 0, null, pictures, false, {
        batch,
        profiles: nextProfiles,
      });
    } catch {
      if (modal.open) modal.close();
      toast("Projekt konnte nicht geöffnet werden");
    }
  });
};
async function init() {
  await Promise.all(
    ["Comic", "Bangers", "DM"].map((f) => document.fonts.load("36px " + f)),
  );
  let sample = await loadImage("assets/orion.png");
  [
    [5, 5, 1110, 720],
    [5, 737, 550, 659],
    [567, 737, 549, 659],
  ].forEach(
    (crop, i) => (assets["sample" + i] = { image: sample.image, crop }),
  );
  await loadOutlineFonts();
  await resume();
  setupDocks();
  ready = true;
  if (legacySession && db) await storeSession();
  ui();
  fit();
  installGestures($("#view"));
  for (const [cmd, symbol] of [
    ["projects", "files"],
    ["reader", "book-open"],
  ]) {
    $("#workspaceTools [data-act=" + cmd + "]").insertAdjacentHTML(
      "afterbegin",
      icon(symbol),
    );
  }
  setupStudioTools();
  setupProjects();
  setupComfort();
  installKeys();
  new ResizeObserver(() => {
    if (resizingDock) {
      sizePaper();
      placeEditor();
    } else fit();
  }).observe($("#view"));
}
setupChrome();
setupScript();
init();

// Older projects share a single column value. Each row overrides it independently.
function dividers(p = pg()) {
  const frames = templateRects(p),
    result = [];
  let first = 0;
  layouts[p.layout].forEach(([n], i) => {
    const [x, y, w, h] = frames[first];
    if (n === 2)
      result.push({
        row: i,
        x: x + w + p.gap / 2,
        y,
        h,
        value: p["col" + i] ?? p.column,
      });
    first += n;
  });
  return result;
}
function rowHeights(p) {
  const count = layouts[p.layout].length;
  if (count === 1) return [100];
  if (count === 2) return [p.split, 100 - p.split];
  return p.heights ?? [100 / 3, 100 / 3, 100 / 3];
}
function heightControls() {
  const values = rowHeights(pg());
  if (values.length === 1) return "";
  return values
    .slice(0, values.length === 2 ? 1 : 3)
    .map((v, i) =>
      range(
        ["Höhe oben", "Höhe Mitte", "Höhe unten"][i],
        "height" + i,
        Math.round(v),
        12,
        100 - (values.length - 1) * 12,
        " %",
      ),
    )
    .join("");
}
function changeHeight(index, value, original) {
  const min = 12;
  if (original.length === 2) pg().split = clamp(value, min, 100 - min);
  else {
    // The middle slider moves its lower edge. Each grip moves only its own edge.
    const neighbor = index === 1 ? 2 : 1;
    const pair = original[index] + original[neighbor];
    const heights = original.slice();
    heights[index] = clamp(value, min, pair - min);
    heights[neighbor] = pair - heights[index];
    pg().heights = heights;
  }
  rowHeights(pg()).forEach((v, i) => {
    const el = $("#height" + i);
    if (el) {
      el.value = Math.round(v);
      el.previousElementSibling.querySelector("output").textContent =
        el.value + " %";
    }
  });
}
function rowGrips() {
  const rows = layouts[pg().layout],
    frames = templateRects();
  let first = 0;
  return rows.slice(0, -1).map(([n], i) => {
    const [, y, , h] = frames[first];
    first += n;
    return {
      x: 500,
      y: y + h + pg().gap / 2,
      index: i === 0 ? 0 : 2,
      vertical: true,
    };
  });
}
function dividerUI() {
  if (reshape) return polygonUI();
  if (drag?.kind === "cut" || cutter) return cutPreview();
  return [...dividers(), ...rowGrips(), ...panelGeometry().grips]
    .map(
      (d) =>
        '<g transform="translate(' +
        d.x +
        " " +
        (d.vertical ? d.y : d.y + d.h / 2) +
        (d.vertical ? ") rotate(90" : "") +
        ')"><rect x="-24" y="-39" width="48" height="78" rx="20" fill="var(--accent)" stroke="#181c20" stroke-width="4"/><path d="M-5 -14v28 M5 -14v28" stroke="#181c20" stroke-width="4" stroke-linecap="round"/></g>',
    )
    .join("");
}
function flipLayout(vertical) {
  save();
  let p = pg(),
    old = rects(),
    rows = layouts[p.layout],
    start = 0,
    groups = [];
  rows.forEach(([n], i) => {
    const ids = Array.from({ length: n }, () => start++);
    groups.push({
      ids: vertical ? ids : ids.reverse(),
      width: p["col" + i] ?? p.column,
    });
  });
  if (vertical) {
    groups.reverse();
    if (rows.length === 3 && p.heights) p.heights = p.heights.slice().reverse();
    if (rows.length === 2) p.split = 100 - p.split;
    if (p.layout === 0 || p.layout === 3) p.layout = 3 - p.layout;
  }
  groups.forEach(
    ({ width }, i) => (p["col" + i] = vertical ? width : 100 - width),
  );
  const order = flipCuts(
      p,
      groups.flatMap((g) => g.ids),
      vertical ? 1 : 0,
    ),
    frames = rects();

  function move(x, y) {
    let id = old.findIndex((r) => inPanel(r, x, y));
    if (id < 0) return [x, y];
    let r = frames[order.indexOf(id)];
    return [x + r[0] - old[id][0], y + r[1] - old[id][1]];
  }
  for (let b of p.items) {
    [b.x, b.y] = move(b.x, b.y);
    [b.tx, b.ty] = move(b.tx, b.ty);
  }
  pi = 0;
}
