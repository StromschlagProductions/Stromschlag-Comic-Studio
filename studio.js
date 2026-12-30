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
function toast(t) {
  clearTimeout(notice);
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  notice = setTimeout(() => ($("#toast").hidden = true), 2600);
}
const tools = {
  Auswahl: "mouse-pointer-2",
  Panels: "panels-top-left",
  Bilder: "image",
  Sprechblase: "message-circle",
  Text: "type",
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
const base = {
  shape: 0,
  font: 0,
  size: 36,
  width: 310,
  fill: "#ffffff",
  color: "#101012",
  border: "#101012",
  outline: 5,
  tail: 48,
  align: 1,
  bold: false,
  italic: false,
};
let defaults = { ...base },
  pen = { type: 0, color: "#121212", size: 9, opacity: 100, pressure: true },
  rubber = { size: 45 };
const panel = () => ({ img: null, scale: 100, dx: 0, dy: 0, ink: [] });
const blank = () => ({
  layout: 0,
  gap: 16,
  split: 52,
  column: 50,
  panels: Array.from({ length: 6 }, panel),
  items: [],
});
const balloon = (x, y, text, style = {}) => ({
  ...defaults,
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
  balloon(508, 175, "Bereit für den\nStart?", {
    tx: 753,
    ty: 179,
    width: 335,
    size: 40,
  }),
  balloon(179, 1110, "Mehr als\nbereit!", {
    tx: 302,
    ty: 975,
    size: 34,
    width: 250,
  }),
  balloon(741, 1090, "WOOOSH!", {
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
const snap = () => structuredClone({ doc, page, pi, selected, mode });
function save() {
  past.push(snap());
  if (past.length > 45) past.shift();
  future = [];
  historyUI();
}
function historyUI() {
  $("#undo").disabled = !past.length;
  $("#redo").disabled = !future.length;
}
function restore(from, to) {
  if (!from.length) return;
  to.push(snap());
  ({ doc, page, pi, selected, mode } = from.pop());
  ui();
}
const layouts = [
  [[1], [2]],
  [[1]],
  [[2], [2]],
  [[2], [1]],
  [[1], [1], [1]],
  [[2], [2], [2]],
];
function rects(p = pg()) {
  const rows = layouts[p.layout],
    g = p.gap,
    w = 932,
    h = 1182 - g * (rows.length - 1);
  let y = 34,
    rs = [];
  rows.forEach(([n], i) => {
    let height =
      rows.length === 2
        ? (h * (i ? 100 - p.split : p.split)) / 100
        : h / rows.length;
    let a = ((w - g) * p.column) / 100;
    rs.push([34, y, n === 1 ? w : a, height]);
    if (n === 2) rs.push([34 + a + g, y, w - g - a, height]);
    y += height + g;
  });
  return rs;
}
function transform(p, [x, y, w, h]) {
  let im = assets[p.img],
    [, , iw, ih] = im?.crop || [0, 0, w, h],
    z = (Math.max(w / iw, h / ih) * p.scale) / 100;
  return [x + (w - iw * z) / 2 + p.dx, y + (h - ih * z) / 2 + p.dy, z];
}
const ink = document.createElement("canvas"),
  ic = ink.getContext("2d");
ink.width = canvas.width;
ink.height = canvas.height;
function paintInk(p, X, Y, z) {
  ic.resetTransform();
  ic.clearRect(0, 0, ink.width, ink.height);
  ic.scale(1.6, 1.6);
  ic.translate(X, Y);
  ic.scale(z, z);
  ic.lineCap = "round";
  for (let s of p.ink) {
    ic.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
    ic.globalAlpha = s.opacity / 100;
    ic.strokeStyle = s.color;
    let prev = s.points[0];
    for (let point of s.points) {
      ic.lineWidth = point[2];
      ic.beginPath();
      ic.moveTo(prev[0], prev[1]);
      ic.lineTo(point[0] + 0.001, point[1]);
      ic.stroke();
      prev = point;
    }
  }
  ctx.drawImage(ink, 0, 0, 1000, 1250);
}
function drawPanel(r, i, clean) {
  let [x, y, w, h] = r,
    p = pg().panels[i],
    im = assets[p.img],
    [X, Y, z] = transform(p, r);
  ctx.save();
  ctx.beginPath();
  ctx.rect(...r);
  ctx.clip();
  if (im)
    ctx.drawImage(im.image, ...im.crop, X, Y, im.crop[2] * z, im.crop[3] * z);
  else if (!clean && !p.ink.length) {
    ctx.fillStyle = "#f7f7f8";
    ctx.fillRect(...r);
    ctx.fillStyle = "#85858b";
    ctx.font = "600 25px DM";
    ctx.textAlign = "center";
    ctx.fillText("+ Bild einfügen", x + w / 2, y + h / 2);
  }
  if (p.ink.length) paintInk(p, X, Y, z);
  ctx.restore();
  ctx.strokeStyle = "#121215";
  ctx.lineWidth = 6;
  ctx.strokeRect(...r);
  if (!clean && mode === "Bilder" && pi === i) {
    ctx.strokeStyle = "#ffda35";
    ctx.lineWidth = 7;
    ctx.strokeRect(...r);
  }
}
function measure(b) {
  let family =
    ["Comic", "Bangers", "DM", "Georgia", "Arial", "Courier New"][b.font] ||
    "custom" + b.font;
  ctx.font =
    (b.italic ? "italic " : "") +
    (b.bold ? "bold " : "") +
    b.size +
    'px "' +
    family +
    '"';
  let lines = [],
    limit = Math.max(60, b.width - (b.shape === 4 ? 0 : b.size * 1.65));
  for (let paragraph of b.text.split("\n")) {
    let line = "";
    for (let word of paragraph.split(" ")) {
      if (line && ctx.measureText(line + " " + word).width > limit) {
        lines.push(line);
        line = "";
      }
      if (line) line += " ";
      for (let c of word) {
        if (line && ctx.measureText(line + c).width > limit) {
          lines.push(line);
          line = "";
        }
        line += c;
      }
    }
    lines.push(line);
  }
  let tw = Math.max(40, ...lines.map((t) => ctx.measureText(t).width)),
    lh = b.size * 1.1;
  let pad = b.shape === 4 ? 10 : b.size * (b.shape === 3 ? 2.45 : 1.75);
  return { lines, lh, tw, w: tw + pad, h: lh * lines.length + pad * 0.87 };
}
function outline(b, w, h) {
  let q = new Path2D(),
    a = w / 2,
    d = h / 2;
  if (b.shape === 0) q.ellipse(0, 0, a, d, 0, 0, Math.PI * 2);
  if (b.shape === 1) q.roundRect(-a, -d, w, h, Math.min(31, d * 0.45));
  if (b.shape === 2 || b.shape === 3) {
    let count = b.shape === 2 ? 14 : 19;
    for (let i = 0; i <= count; i++) {
      let t = (i * Math.PI * 2) / count,
        k = t - Math.PI / count;
      if (!i) q.moveTo(a, 0);
      else if (b.shape === 2)
        q.quadraticCurveTo(
          a * 1.21 * Math.cos(k),
          d * 1.25 * Math.sin(k),
          a * Math.cos(t),
          d * Math.sin(t),
        );
      else {
        q.lineTo(a * 1.26 * Math.cos(k), d * 1.32 * Math.sin(k));
        q.lineTo(a * Math.cos(t), d * Math.sin(t));
      }
    }
    q.closePath();
  }
  return q;
}
function balloonDraw(b, i, clean) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(((b.angle || 0) * Math.PI) / 180);
  let { lines, lh, tw, w, h } = measure(b),
    path = outline(b, w, h);
  let target = linked(b);
  let dx = (target?.x ?? b.tx) - b.x,
    dy = (target?.y ?? b.ty) - b.y;
  ctx.lineJoin = "round";
  ctx.lineWidth = b.outline;
  ctx.fillStyle = b.fill;
  ctx.strokeStyle = b.border;
  if (b.shape !== 4) {
    let tail = new Path2D(),
      angle = Math.atan2(dy, dx);
    if (target) {
      /* Steg liegt unter beiden Blasen */
    } else if (b.shape === 2) {
      for (let j = 0; j < 3; j++) {
        let f = 1 - j * 0.15;
        ctx.beginPath();
        ctx.arc(dx * f, dy * f, 6 + j * 5, 0, 7);
        ctx.fill();
        if (b.outline) ctx.stroke();
      }
    } else {
      let t = b.tail * 0.75;
      tail.moveTo(-Math.sin(angle) * t, Math.cos(angle) * t);
      tail.lineTo(dx, dy);
      tail.lineTo(Math.sin(angle) * t, -Math.cos(angle) * t);
      tail.closePath();
    }
    if (b.outline) {
      ctx.stroke(path);
      ctx.stroke(tail);
    }
    ctx.fill(tail);
    ctx.fill(path);
  }
  ctx.textAlign = ["left", "center", "right"][b.align];
  ctx.textBaseline = "middle";
  ctx.fillStyle = b.color;
  lines.forEach((s, j) => {
    let x = ((b.align - 1) * tw) / 2,
      y = (j - (lines.length - 1) / 2) * lh + b.size * 0.05;
    if (b.shape === 4 && b.outline) ctx.strokeText(s, x, y);
    ctx.fillText(s, x, y);
  });
  boxes[i] = { x: b.x, y: b.y, w, h };
  ctx.restore();
}
function linked(b) {
  return b.link && pg().items.find((t) => t.id === b.link);
}
function tip(b) {
  let t = linked(b);
  return t ? [(b.x + t.x) / 2, (b.y + t.y) / 2] : [b.tx, b.ty];
}
function bridge(b) {
  let t = linked(b);
  if (!t) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(t.x, t.y);
  ctx.strokeStyle = b.border;
  ctx.lineWidth = b.tail + b.outline;
  ctx.stroke();
  ctx.strokeStyle = b.fill;
  ctx.lineWidth = b.tail;
  ctx.stroke();
  ctx.restore();
}
function handles() {
  let b = item(),
    box = boxes[selected];
  if (!box) return;
  let { x, y, w, h } = box,
    r = clamp((5 * 1000) / canvas.clientWidth, 6, 16);
  ctx.save();
  ctx.strokeStyle = "#ffcf00";
  ctx.lineWidth = r * 0.43;
  ctx.setLineDash([9, 6]);
  ctx.strokeRect(x - w / 2 - 9, y - h / 2 - 9, w + 18, h + 18);
  ctx.setLineDash([]);
  for (let s of [-1, 1])
    for (let t of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + s * (w / 2 + 9), y + t * (h / 2 + 9), r, 0, 7);
      ctx.fillStyle = "white";
      ctx.fill();
      ctx.stroke();
    }
  if (b.shape !== 4) {
    ctx.fillStyle = "#ffdb28";
    ctx.strokeStyle = "#17171a";
    ctx.beginPath();
    ctx.arc(...tip(b), r * 1.35, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function draw(clean = false) {
  ctx.setTransform(1.6, 0, 0, 1.6, 0, 0);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1000, 1250);
  rects().forEach((r, i) => drawPanel(r, i, clean));
  boxes = [];
  pg().items.forEach(bridge);
  pg().items.forEach((b, i) => balloonDraw(b, i, clean));
  if (!clean && item()) handles();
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
    '<label for="' + k + '">' + t + "</label><output>" + v + unit + "</output>",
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
function panelUI() {
  let b = item(),
    p = active(),
    a = $("aside"),
    title = b ? (b.shape === 4 ? "Text" : "Sprechblase") : mode,
    body = "";
  if (b) {
    if (b.shape !== 4)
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
    body += group(
      '<label for="content">Text</label><textarea id="content" data-key="text">' +
        esc(b.text) +
        "</textarea>" +
        '<div class="row"><select aria-label="Schriftart" data-key="font">' +
        fonts
          .map(
            (f, i) =>
              '<option value="' +
              i +
              '" ' +
              (b.font === i ? "selected" : "") +
              ">" +
              esc(f) +
              "</option>",
          )
          .join("") +
        "</select>" +
        btn("font", "plus", "", "border", "Eigene Schrift laden") +
        "</div>" +
        row(
          '<div class="step border">' +
            btn("smaller", "minus", "", "", "Kleiner") +
            esc(b.size) +
            " px" +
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
    body += group(
      row(
        (b.shape === 4 ? "" : color("Füllung", "fill", b.fill)) +
          color("Kontur", "border", b.border),
      ) +
        range("Konturstärke", "outline", b.outline, 0, 16, " px") +
        ([0, 1, 3].includes(b.shape)
          ? range("Schweifbreite", "tail", b.tail, 10, 90, " px")
          : ""),
    );
    if (b.shape !== 4)
      body += wide("defaults", "star", "Als Standard festlegen");
    body += group(
      range("Textbreite", "width", b.width, 120, 900, " px") +
        (b.shape === 4
          ? range("Drehung", "angle", b.angle || 0, -45, 45, "°")
          : ""),
    );
  } else if (mode === "Panels") {
    body =
      group(
        '<label>Seitenlayout</label><div class="layouts">' +
          layouts
            .map((_, i) =>
              btn(
                "layout:" + i,
                null,
                '<svg viewBox="0 0 1000 1250">' +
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
        range("Panelabstand", "gap", pg().gap, 6, 75, " px") +
          (layouts[pg().layout].length === 2
            ? range("Obere Reihe", "split", pg().split, 25, 75, " %")
            : "") +
          (layouts[pg().layout].some((r) => r[0] === 2)
            ? range("Linke Spalte", "column", pg().column, 25, 75, " %")
            : ""),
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
    if (p.img)
      body +=
        group(
          range("Bildgröße", "scale", p.scale, 25, 400, " %") +
            "<p>Zieh das Bild im Panel, um den Ausschnitt zu verschieben.</p>",
        ) +
        wide("reset", "maximize", "Panel ausfüllen") +
        wide("remove", "trash-2", "Bild entfernen");
  } else if (mode === "Zeichnen" || mode === "Radierer") {
    let er = mode === "Radierer";
    body =
      group(
        (er
          ? ""
          : seg("type", pen.type, ["pen-tool", "pencil", "brush"]) +
            "<label>" +
            ["Fineliner", "Bleistift", "Pinsel"][pen.type] +
            "</label>" +
            row(
              color("Farbe", "color", pen.color) +
                btn("pick", "pipette", "Pipette", "border"),
            )) +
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
              '<label><input data-key="pressure" type="checkbox" ' +
              (pen.pressure ? "checked" : "") +
              "> Stiftdruck nutzen</label>"),
      ) +
      "<p>Die Zeichnung liegt über dem Bild. Der Radierer entfernt nur eigene Striche.</p>";
  } else
    body =
      group(
        "<p>" +
          (["Text", "Sprechblase"].includes(mode)
            ? "Tippe auf die Seite, um " +
              (mode === "Text" ? "Text" : "eine Sprechblase") +
              " einzufügen."
            : mode === "Hand"
              ? "Zieh die vergrößerte Seite mit der Hand."
              : "Wähle ein Bild oder eine Sprechblase auf der Seite aus.") +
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
        btn("duplicate", "copy", "", "", "Duplizieren") +
        btn("delete", "trash-2", "", "", "Löschen") +
        "</div>"
      : "") +
    "</div>" +
    body;
}
function fit() {
  let v = $("#view"),
    w =
      (Math.min(v.clientWidth - 48, (v.clientHeight - 48) * 0.8) * zoom) / 100;
  $("#paper").style.cssText = "width:" + w + "px;height:" + w * 1.25 + "px";
  $("#zoom").innerHTML =
    btn("out", "minus", "", "", "Verkleinern") +
    btn("fit", null, zoom + " %", "", "Einpassen") +
    btn("in", "plus", "", "", "Vergrößern") +
    "<i></i>" +
    btn("fit", "maximize", "", "", "Seite einpassen");
  draw();
}
function ui() {
  $("nav").innerHTML = Object.entries(tools)
    .map(
      ([name, k]) =>
        (name === "Zeichnen" ? "<hr>" : "") +
        btn("tool:" + name, k, name, mode === name ? "on" : ""),
    )
    .join("");
  $("#title").innerHTML =
    "<span>" + esc(doc.name) + "</span>" + icon("pen-line");
  $("#pages").innerHTML =
    btn("prev", "chevron-left", "", "", "Vorherige Seite") +
    btn(
      "pageOptions",
      null,
      "Seite " + (page + 1) + " / " + doc.pages.length,
      "",
      "Seiten verwalten",
    ) +
    btn("next", "chevron-right", "", "", "Nächste Seite") +
    "<i></i>" +
    btn("add", "plus", "", "", "Neue Seite");
  $("[data-act=prev]").disabled = !page;
  $("[data-act=next]").disabled = page === doc.pages.length - 1;
  canvas.style.cursor =
    mode === "Hand"
      ? "grab"
      : ["Zeichnen", "Radierer", "Sprechblase", "Text"].includes(mode)
        ? "crosshair"
        : "default";
  panelUI();
  historyUI();
  draw();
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
    wide("png", "file-image", "Aktuelle Seite als PNG", "yellow") +
      wide("print", "printer", "Drucken / PDF speichern") +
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
      wide("new", "file-plus", "Neues Projekt") +
      wide("open", "folder-open", "Projekt öffnen"),
  );
function switchPage(n) {
  page = n;
  pi = 0;
  selected = -1;
  mode = "Auswahl";
  zoom = 100;
  fit();
}
function selectTool(t) {
  if (t === "Hilfe")
    return dialog(
      "Comic Studio · 0.1",
      "<p>Mit + neben der Seitenzahl startest du eine leere Seite. Unter Panels wählst du die Aufteilung.</p><p>Ziehe Bilder direkt in die Panels. Mit Zeichnen malst du darüber.</p><p>Wähle Sprechblase und tippe auf die Seite. Ziehe die Blase am Körper, die Spitze am gelben Punkt. Ziehe die Spitze in eine zweite Blase, um beide zu verbinden. Die Ecken ändern den Textumbruch.</p><p>Speichere dein Projekt vor dem Schließen über Exportieren. Alle Bilder bleiben lokal.</p>" +
        wide("open", "folder-open", "Projekt öffnen"),
    );
  mode = t;
  selected = -1;
  $("aside").scrollTop = 0;
}
document.addEventListener("click", (e) => {
  let button = e.target.closest("[data-act]");
  if (!button) return;
  let [a, v] = button.dataset.act.split(":"),
    b = item(),
    p = active();
  if (modal.open) modal.close();
  if (a === "tool") selectTool(v);
  if (a === "new") {
    save();
    doc = { name: "Mein Comic", pages: [blank()] };
    switchPage(0);
    mode = "Panels";
  }
  if (a === "rename") {
    save();
    doc.name = $("#name").value.trim() || "Mein Comic";
  }
  if (a === "pageOptions")
    dialog(
      "Seiten verwalten",
      wide("add", "file-plus", "Neue leere Seite", "yellow") +
        wide("copyPage", "copy", "Seite duplizieren") +
        (doc.pages.length > 1
          ? wide("removePage", "trash-2", "Aktuelle Seite löschen")
          : ""),
    );
  if (a === "copyPage") {
    save();
    doc.pages.splice(page + 1, 0, structuredClone(pg()));
    switchPage(page + 1);
  }
  if (a === "removePage") {
    save();
    doc.pages.splice(page, 1);
    switchPage(Math.min(page, doc.pages.length - 1));
  }
  if (a === "add") {
    save();
    doc.pages.push(blank());
    switchPage(doc.pages.length - 1);
    mode = "Panels";
  }
  if (a === "next" || a === "prev") switchPage(page + (a === "next" ? 1 : -1));
  if (["in", "out", "fit"].includes(a)) {
    zoom = a === "fit" ? 100 : clamp(zoom + (a === "in" ? 25 : -25), 50, 350);
    return fit();
  }
  if (a === "layout") {
    save();
    pg().layout = +v;
    pi = 0;
  }
  if (a === "type") {
    pen.type = +v;
    pen.opacity = [100, 55, 85][v];
    pen.size = [7, 4, 26][v];
  }
  if (a === "pick") {
    mode = "Pipette";
    toast("Farbe auf der Seite antippen");
    return;
  }
  if (a === "duplicate") {
    save();
    selected =
      pg().items.push({
        ...b,
        id: undefined,
        link: undefined,
        x: b.x + 40,
        y: b.y + 65,
        tx: b.tx + 40,
        ty: b.ty + 65,
      }) - 1;
  }
  if (a === "delete") {
    save();
    pg().items.splice(selected, 1);
    selected = -1;
  }
  if (a === "bold" || a === "italic") {
    save();
    b[a] = !b[a];
  }
  if (a === "shape" || a === "align") {
    save();
    b[a] = +v;
  }
  if (a === "smaller" || a === "bigger") {
    save();
    b.size = clamp(b.size + (a === "bigger" ? 2 : -2), 10, 150);
  }
  if (a === "reset" || a === "remove") {
    save();
    Object.assign(p, { dx: 0, dy: 0, scale: 100 });
    if (a === "remove") p.img = null;
  }
  if (a === "image") $("#imageFile").click();
  if (a === "font") $("#fontFile").click();
  if (a === "open") $("#projectFile").click();
  if (a === "defaults") {
    for (let k in base) defaults[k] = b[k];
    try {
      localStorage.setItem(
        "strom-defaults",
        JSON.stringify({ defaults, custom: customFonts }),
      );
      toast("Als Standard gespeichert");
    } catch {
      toast("Standard gilt für diese Sitzung");
    }
  }
  if (a === "png") {
    draw(true);
    download(canvas.toDataURL(), doc.name + "-" + (page + 1) + ".png");
  }
  if (a === "save") exportProject();
  if (a === "print") printPages();
  ui();
});
let editing = null;
document.addEventListener("input", (e) => {
  let el = e.target,
    k = el.dataset.key;
  if (!k) return;
  let target =
    item() ||
    { Panels: pg(), Bilder: active(), Zeichnen: pen, Radierer: rubber }[mode];
  if (editing !== el) {
    save();
    editing = el;
  }
  target[k] =
    el.type === "checkbox"
      ? el.checked
      : typeof target[k] === "number" || k === "angle"
        ? +el.value
        : el.value;
  if (el.type === "range")
    el.previousElementSibling.querySelector("output").textContent =
      el.value + el.dataset.unit;
  draw();
});
document.addEventListener("change", () => (editing = null));
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input,textarea,select") || modal.open) return;
  if ((e.metaKey || e.ctrlKey) && ["y", "z"].includes(e.key.toLowerCase())) {
    e.preventDefault();
    $(e.shiftKey || e.key === "y" ? "#redo" : "#undo").click();
  }
  if (e.key === "Delete" && item()) $("[data-act=delete]").click();
  if (e.key === "Escape") {
    selectTool("Auswahl");
    ui();
  }
});
function point(e) {
  let r = canvas.getBoundingClientRect(),
    k = 1000 / r.width;
  return [(e.clientX - r.left) * k, (e.clientY - r.top) * k, k];
}
const hitPanel = (x, y) =>
  rects().findIndex(
    ([l, t, w, h]) => x >= l && x <= l + w && y >= t && y <= t + h,
  );
function addStroke(e) {
  let [x, y] = point(e),
    [X, Y, z] = drag.transform;
  let pressure =
    e.pointerType === "pen" && pen.pressure ? Math.max(0.09, e.pressure) : 1;
  let width = mode === "Radierer" ? rubber.size : pen.size * pressure;
  drag.stroke.points.push([(x - X) / z, (y - Y) / z, width / z]);
}
canvas.onpointerdown = (e) => {
  if (drag || e.button !== 0) return;
  let [x, y, k] = point(e),
    i = hitPanel(x, y),
    b = item(),
    box = boxes[selected];
  canvas.setPointerCapture(e.pointerId);
  let start = (kind, data = {}) => {
    drag = { id: e.pointerId, x, y, kind, ...data };
  };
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
        ctx.getImageData(x * 1.6, y * 1.6, 1, 1).data.slice(0, 3),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
    mode = "Zeichnen";
    return ui();
  }
  if (["Zeichnen", "Radierer"].includes(mode)) {
    if (i < 0) return;
    save();
    pi = i;
    let stroke = {
      color: pen.color,
      opacity: mode === "Radierer" ? 100 : pen.opacity,
      erase: mode === "Radierer",
      points: [],
    };
    active().ink.push(stroke);
    start("stroke", { stroke, transform: transform(active(), rects()[i]) });
    addStroke(e);
    return draw();
  }
  if (mode === "Sprechblase" || mode === "Text") {
    save();
    let plain = mode === "Text";
    selected =
      pg().items.push(
        balloon(
          x,
          y,
          plain ? "Text" : "Hallo!",
          plain
            ? { shape: 4, outline: 0, font: 1, size: 60 }
            : { tx: clamp(x + 110, 15, 985), ty: clamp(y + 140, 15, 1235) },
        ),
      ) - 1;
    mode = "Auswahl";
    ui();
    $("#content").focus();
    $("#content").select();
    return;
  }
  if (b && b.shape !== 4 && Math.hypot(x - tip(b)[0], y - tip(b)[1]) < 20 * k) {
    start("tail");
    return;
  }
  if (
    b &&
    Math.abs(Math.abs(x - b.x) - box.w / 2 - 9) < 15 * k &&
    Math.abs(Math.abs(y - b.y) - box.h / 2 - 9) < 15 * k
  ) {
    start("resize", { width: b.width });
    return;
  }
  let hit = boxes.findLastIndex(
    (r) => Math.abs(x - r.x) <= r.w / 2 && Math.abs(y - r.y) <= r.h / 2,
  );
  if (hit >= 0 && mode !== "Bilder") {
    selected = hit;
    b = item();
    mode = "Auswahl";
    start("move", { bx: b.x, by: b.y });
    ui();
    if (e.detail >= 2) $("#content").focus();
    return;
  }
  selected = -1;
  if (i >= 0 && mode !== "Panels") {
    pi = i;
    mode = "Bilder";
    if (active().img) start("pan", { dx: active().dx, dy: active().dy });
    else $("#imageFile").click();
  } else if (mode === "Panels" && i >= 0 && !pg().panels[i].img) {
    pi = i;
    mode = "Bilder";
    $("#imageFile").click();
  }
  ui();
};
canvas.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  let d = drag,
    [x, y] = point(e),
    dx = x - d.x,
    dy = y - d.y,
    b = item();
  if (d.kind === "hand")
    return $("#view").scrollTo(
      d.left + d.x - e.clientX,
      d.top + d.y - e.clientY,
    );
  if (d.kind === "stroke") addStroke(e);
  else {
    if (!d.saved) {
      if (Math.hypot(dx, dy) < 2) return;
      save();
      d.saved = true;
    }
    if (d.kind === "move") {
      b.x = clamp(d.bx + dx, 0, 1000);
      b.y = clamp(d.by + dy, 0, 1250);
    }
    if (d.kind === "tail") {
      delete b.link;
      b.tx = clamp(x, 0, 1000);
      b.ty = clamp(y, 0, 1250);
    }
    if (d.kind === "resize")
      b.width = clamp(
        Math.round(d.width + 2 * dx * Math.sign(d.x - b.x)),
        120,
        900,
      );
    if (d.kind === "pan") {
      active().dx = d.dx + dx;
      active().dy = d.dy + dy;
    }
  }
  draw();
};
canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) {
    if (drag.kind === "resize") panelUI();
    if (drag.kind === "tail" && drag.saved) {
      let b = item(),
        i = boxes.findIndex(
          (r, i) =>
            i !== selected &&
            pg().items[i].shape !== 4 &&
            Math.abs(b.tx - r.x) < r.w / 2 &&
            Math.abs(b.ty - r.y) < r.h / 2,
        );
      if (i >= 0) {
        let dest = pg().items[i];
        dest.id ??= Math.random();
        b.link = dest.id;
        toast("Verbunden · Am gelben Punkt wieder lösen");
        draw();
      }
    }
    drag = null;
  }
};
canvas.ondblclick = () => {
  if (item()) {
    $("#content").focus();
    $("#content").select();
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
async function insert(file, i = pi) {
  if (!file || i < 0) return;
  try {
    let im = await loadImage(await read(file)),
      key = "image" + Math.random();
    assets[key] = im;
    save();
    pi = i;
    selected = -1;
    mode = "Bilder";
    Object.assign(active(), { img: key, dx: 0, dy: 0, scale: 100 });
    ui();
  } catch {
    toast("Bild konnte nicht geladen werden. Probiere PNG oder JPEG.");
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
async function addFont(name, src) {
  if (!/^data:[^,]*;base64,/.test(src)) throw Error();
  let i = customFonts.findIndex((f) => f.src === src);
  if (i >= 0) return i + 6;
  let font = new FontFace("custom" + fonts.length, "url(" + src + ")");
  await font.load();
  document.fonts.add(font);
  customFonts.push({ name, src });
  return fonts.push(name) - 1;
}
$("#fontFile").onchange = async (e) => {
  let file = e.target.files[0];
  if (!file) return;
  try {
    let id = await addFont(file.name, await read(file));
    save();
    item().font = id;
    ui();
  } catch {
    toast("Schrift konnte nicht geladen werden");
  }
  e.target.value = "";
};
function download(href, name) {
  let a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}
async function printPages() {
  let root = document.createElement("div"),
    start = page;
  root.id = "print";
  document.body.append(root);
  try {
    for (page = 0; page < doc.pages.length; page++) {
      draw(true);
      let img = new Image();
      img.src = canvas.toDataURL();
      root.append(img);
    }
    page = start;
    draw();
    await Promise.all([...root.children].map((im) => im.decode()));
    window.print();
  } finally {
    page = start;
    root.remove();
    draw();
  }
}
function exportProject() {
  let images = {};
  for (let p of doc.pages)
    for (let { img } of p.panels)
      if (img?.startsWith("image")) images[img] = assets[img].src;
  let url = URL.createObjectURL(
    new Blob([JSON.stringify({ doc, images, customFonts })], {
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
  try {
    let data = JSON.parse(await f.text()),
      map = {};
    if (!data.doc?.pages?.length) throw Error();
    for (let [key, src] of Object.entries(data.images)) {
      if (!/^data:image\//.test(src)) throw Error();
      let id = "image" + Math.random();
      assets[id] = await loadImage(src);
      map[key] = id;
    }
    let fontIds = [];
    for (let f of data.customFonts) fontIds.push(await addFont(f.name, f.src));
    for (let p of data.doc.pages) {
      if (!layouts[p.layout] || p.panels.length !== 6) throw Error();
      for (let panel of p.panels)
        if (panel.img) panel.img = map[panel.img] || panel.img;
      for (let b of p.items) if (b.font >= 6) b.font = fontIds[b.font - 6];
    }
    save();
    doc = data.doc;
    switchPage(0);
    ui();
  } catch {
    toast("Projekt konnte nicht geöffnet werden");
  }
};
async function init() {
  try {
    let saved = JSON.parse(localStorage.getItem("strom-defaults"));
    if (saved) {
      for (let f of saved.custom) await addFont(f.name, f.src);
      Object.assign(defaults, saved.defaults);
    }
  } catch {}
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
  ui();
  fit();
  new ResizeObserver(fit).observe($("#view"));
}
init();
