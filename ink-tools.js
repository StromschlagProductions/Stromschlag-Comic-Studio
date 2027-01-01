// Selections use the same local coordinates as ink, including rotated images.
function toInkPoint([x, y, z, a, b, c, d], u, v) {
  return [(a * (u - x) + b * (v - y)) / z, (c * (u - x) + d * (v - y)) / z];
}
function pagePoint([x, y, z, a, b, c, d], [u, v]) {
  return [x + z * (a * u + c * v), y + z * (b * u + d * v)];
}
function inkBuffer(c) {
  const el = document.createElement("canvas");
  el.width = c.canvas.width;
  el.height = c.canvas.height;
  return el.getContext("2d");
}
function validStencil(m) {
  return (
    m == null ||
    (typeof m.inverse === "boolean" &&
      Number.isFinite(m.feather) &&
      m.feather >= 0 &&
      Array.isArray(m.points) &&
      m.points.length >= 3 &&
      m.points.every(
        (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
      ))
  );
}
function validInkTools(q) {
  const flags = (o, keys) =>
    keys.every((k) => o[k] == null || typeof o[k] === "boolean");
  const color = (v) => /^#[a-f0-9]{6}$/i.test(v);
  return (
    q.ink.every(
      (s) =>
        s &&
        (s.flood ||
          (Array.isArray(s.points) &&
            s.points.every(
              (point) =>
                Array.isArray(point) &&
                point.length >= 3 &&
                point.every(Number.isFinite) &&
                point[2] >= 0,
            ))) &&
        validStencil(s.area) &&
        flags(s, ["alphaLock", "flood"]) &&
        (!s.flood ||
          (color(s.color) &&
            Number.isFinite(s.opacity) &&
            s.opacity >= 0 &&
            s.opacity <= 100)) &&
        (!s.outlineInk ||
          (["width", "extra", "offset"].every(
            (k) => Number.isFinite(s.outlineInk[k]) && s.outlineInk[k] >= 0,
          ) &&
            ["border", "second", "shadow"].every((k) =>
              color(s.outlineInk[k]),
            ))),
    ) &&
    (!q.layers ||
      q.layers.every(
        (l) =>
          validStencil(l.stencil) &&
          flags(l, ["clip", "locked", "alphaLock", "maskOff"]),
      ))
  );
}
function traceArea(m) {
  const path = new Path2D();
  for (const [x, y] of m.points) path.lineTo(x, y);
  path.closePath();
  return path;
}
// Sample a soft boundary in drawing units. Unlike a CSS blur this also works
// on WebKit and at the boundary between two PDF strips.
function stencilCanvas(c, m) {
  const mask = inkBuffer(c);
  const path = traceArea(m);
  mask.setTransform(c.getTransform());
  if (m.feather > 0) {
    mask.globalCompositeOperation = "lighter";
    mask.globalAlpha = 1 / 32;
    for (let i = 0; i < 32; i++) {
      const angle = i * 2.399963,
        r = m.feather * Math.sqrt(i / 32);
      mask.save();
      mask.translate(r * Math.cos(angle), r * Math.sin(angle));
      mask.fill(path, "evenodd");
      mask.restore();
    }
  } else mask.fill(path, "evenodd");
  if (m.inverse) {
    mask.resetTransform();
    mask.globalAlpha = 1;
    mask.globalCompositeOperation = "xor";
    mask.fillRect(0, 0, mask.canvas.width, mask.canvas.height);
  }
  return mask.canvas;
}
function applyStencil(c, mask) {
  c.save();
  c.resetTransform();
  c.globalAlpha = 1;
  c.globalCompositeOperation = "destination-in";
  c.drawImage(mask, 0, 0);
  c.restore();
}
function renderInkStroke(c, s, rect, matrix, region, cache, dirty) {
  if (!s.area && !s.alphaLock && !s.flood)
    return s.panelSketch
      ? paintStoredStroke(c, s, rect, matrix)
      : paintSegments(c, s, 0, region);
  // Isolate the source so alpha lock and soft selections never erase old ink.
  const source = cache?.source || inkBuffer(c);
  if (cache) cache.source = source;
  const w = source.canvas.width,
    h = source.canvas.height;
  source.save();
  source.resetTransform();
  if (dirty) {
    source.beginPath();
    source.rect(...dirty);
    source.clip();
  }
  source.clearRect(0, 0, w, h);
  source.setTransform(c.getTransform());
  source.lineCap = "round";
  if (s.flood) {
    source.save();
    source.resetTransform();
    source.fillStyle = s.color;
    source.globalAlpha = s.opacity / 100;
    source.fillRect(0, 0, w, h);
    source.restore();
  } else paintSegments(source, { ...s, erase: false }, 0, region);
  if (s.area) {
    const mask = cache?.selection || stencilCanvas(c, s.area);
    if (cache) cache.selection = mask;
    applyStencil(source, mask);
    if (!cache) mask.width = 0;
  }
  c.save();
  c.resetTransform();
  c.globalAlpha = 1;
  c.globalCompositeOperation = s.erase
    ? "destination-out"
    : s.alphaLock
      ? "source-atop"
      : "source-over";
  source.restore();
  if (dirty) c.drawImage(source.canvas, ...dirty, ...dirty);
  else c.drawImage(source.canvas, 0, 0);
  c.restore();
  if (!cache) source.canvas.width = 0;
}
function rawLayer(c, p, l, r, matrix) {
  for (const s of p.ink)
    if ((s.layer ?? 0) === l.id) renderInkStroke(c, s, r, matrix);
}
function clipBase(p, l) {
  let i = layers(p).indexOf(l);
  while (i > 0 && p.layers[i].clip) i--;
  return p.layers[i];
}
function layerStencil(c, p, l, r, matrix) {
  let mask = l.stencil && !l.maskOff ? stencilCanvas(c, l.stencil) : null;
  if (l.clip) {
    const base = clipBase(p, l),
      b = inkBuffer(c);
    if (base !== l && base.visible && base.opacity) {
      b.setTransform(c.getTransform());
      b.lineCap = "round";
      rawLayer(b, p, base, r, matrix);
      if (base.stencil && !base.maskOff) {
        const bm = stencilCanvas(b, base.stencil);
        applyStencil(b, bm);
        bm.width = 0;
      }
      if (base.opacity < 100) {
        b.resetTransform();
        b.globalAlpha = base.opacity / 100;
        b.globalCompositeOperation = "destination-in";
        b.fillRect(0, 0, b.canvas.width, b.canvas.height);
      }
    }
    if (mask) {
      applyStencil(b, mask);
      mask.width = 0;
    }
    mask = b.canvas;
  }
  return mask;
}
// End the saved panel transform before applying a full-canvas mask. Otherwise
// the antialiased clip is applied twice and leaves a fringe on the panel edge.
function finishInkLayer(c, p, l, r, matrix) {
  rawLayer(c, p, l, r, matrix);
  const mask = layerStencil(c, p, l, r, matrix);
  c.restore();
  if (mask) {
    applyStencil(c, mask);
    mask.width = 0;
  }
}
function prepareMaskedStroke(d, p, l) {
  if (!l.clip && (!l.stencil || l.maskOff)) return;
  const c = inkBuffer(d.surface.getContext("2d"));
  beginInk(c, d.rect, d.transform);
  rawLayer(c, p, l, d.rect, d.transform);
  d.path.base && (d.path.base.width = 0);
  d.path.base = c.canvas;
  d.path.layerMask = layerStencil(c, p, l, d.rect, d.transform);
  c.restore();
}
function paintOutline(c, s, region) {
  const { width, extra, offset, border, second, shadow } = s.outlineInk;
  const pass = (color, expand, shift = 0) => {
    const points = s.points.map(([x, y, d, ...rest]) => [
      x + shift,
      y + shift,
      d + 2 * expand,
      ...rest,
    ]);
    paintSegments(c, { ...s, points, color, outlineInk: null }, 0, region);
  };
  if (offset) pass(shadow, width + extra, offset);
  if (extra) pass(second, width + extra);
  if (width) pass(border, width);
  pass(s.color, 0);
}

const inkAreas = new WeakMap();
// Keep an active selection through undo, without serializing editor state.
function snapshotPanel(original, copy) {
  const selection = inkAreas.get(original);
  if (selection) inkAreas.set(copy, structuredClone(selection));
  return copy;
}
let areaTool = "",
  polygon = [],
  softEdge = 0,
  areaOpen = false,
  perspectiveOpen = false,
  placingVP = false;
const drawingMode = () => mode === "Zeichnen" || mode === "Radierer";
const inkShapes = {
  lasso: "Lasso",
  poly: "Polygon",
  rect: "Rechteck",
  oval: "Ellipse",
};
function inkOptions(p) {
  const m = inkAreas.get(p);
  const perspective = pg().perspective;
  return (
    '<details class="inkControls" id="areaControls" ' +
    (areaOpen || areaTool ? "open" : "") +
    "><summary>Auswahl & Füllung" +
    (m ? " · aktiv" : "") +
    "</summary>" +
    '<div class="inkChoices">' +
    Object.entries(inkShapes)
      .map(([v, t]) =>
        btn("areaTool:" + v, null, t, areaTool === v ? "on" : "border"),
      )
      .join("") +
    "</div>" +
    (areaTool === "poly" ? wide("areaEnd", "check", "Polygon schließen") : "") +
    (areaTool
      ? "<small>" +
        (areaTool === "poly"
          ? "Ecken antippen, dann schließen."
          : "Bereich im Panel aufziehen.") +
        " Esc bricht ab.</small>"
      : "") +
    range(
      "Weiche Kante",
      "inkSoft",
      m ? Math.round(m.feather * transform(p, rects()[pi])[2]) : softEdge,
      0,
      45,
      " px",
    ) +
    (m
      ? row(
          btn("areaInvert", null, "Umkehren", "border") +
            btn("areaClear", null, "Aufheben", "border"),
        )
      : "") +
    wide("areaFill", null, m ? "Auswahl füllen" : "Ebene füllen", "border") +
    (m ? wide("areaMask", null, "Als Ebenenmaske", "border") : "") +
    '</details><details class="inkControls" id="perspControls" ' +
    (perspectiveOpen ? "open" : "") +
    "><summary>Perspektive" +
    (perspective ? " · aktiv" : "") +
    "</summary>" +
    '<div class="inkChoices">' +
    [0, 1, 2, 3]
      .map((n) =>
        btn(
          "vpCount:" + n,
          null,
          n ? n + (n === 1 ? " Punkt" : " Punkte") : "Aus",
          (perspective?.points.length || 0) === n ? "on" : "border",
        ),
      )
      .join("") +
    "</div>" +
    (perspective
      ? '<label><input id="vpAssist" type="checkbox" ' +
        (perspective.assist ? "checked" : "") +
        "> Linien führen</label>" +
        wide(
          "vpEdit",
          null,
          placingVP ? "Punkte fertig · Zeichnen" : "Fluchtpunkte verschieben",
          placingVP ? "yellow" : "border",
        ) +
        (placingVP
          ? "<small>Ziehe die nummerierten Punkte. Die ersten beiden teilen sich den Horizont.</small>"
          : "<small>Die erste Strichrichtung wählt den passenden Fluchtpunkt.</small>") +
        wide("vpReset", null, "Zurücksetzen", "border")
      : "") +
    "</details>"
  );
}
function finishArea(points) {
  if (points.length < 3) return toast("Mindestens drei Punkte setzen.");
  const [x, y] = points[0];
  if (
    !points.some((p) => Math.abs(p[0] - x) > 0.1) ||
    !points.some((p) => Math.abs(p[1] - y) > 0.1)
  )
    return toast("Eine Fläche aufziehen.");
  const p = active(),
    matrix = transform(p, rects()[pi]);
  inkAreas.set(p, {
    points: points.map(([x, y]) => toInkPoint(matrix, x, y)),
    inverse: false,
    feather: softEdge / matrix[2],
  });
  areaTool = "";
  polygon = [];
  areaOpen = true;
  panelUI();
  drawVectors();
}
function editArea(a, v, p) {
  const m = inkAreas.get(p),
    l = currentLayer(p);
  if (a === "areaTool") {
    placingVP = false;
    areaOpen = true;
    polygon = [];
    areaTool = areaTool === v ? "" : v;
  } else if (a === "areaEnd") return finishArea(polygon);
  else if (a === "areaClear") {
    inkAreas.delete(p);
    areaTool = "";
    polygon = [];
  } else if (a === "areaInvert" && m) m.inverse = !m.inverse;
  else if (a === "areaMask" || a === "areaFill") {
    if (l.locked) return toast("Ebene ist gesperrt.");
    if (a === "areaMask") {
      if (!m) return;
      save();
      l.stencil = structuredClone(m);
      l.maskOff = false;
      inkAreas.delete(p);
    } else {
      if (!l.visible || !l.opacity) return toast("Ebene ist unsichtbar.");
      if (
        !m &&
        !l.alphaLock &&
        !confirm("Ganze Ebene mit der aktuellen Zeichenfarbe füllen?")
      )
        return;
      save();
      p.ink.push({
        layer: l.id,
        flood: true,
        area: structuredClone(m),
        alphaLock: !!l.alphaLock,
        points: [],
        opacity: pen.opacity,
        color: pen.color,
      });
    }
    areaTool = "";
    polygon = [];
  } else if (a === "vpCount" || a === "vpReset") {
    const old = pg().perspective;
    const count = a === "vpReset" ? old.points.length : +v;
    save();
    perspectiveOpen = true;
    if (count) {
      const initial =
        count === 1
          ? [[500, 480]]
          : [
              [70, 500],
              [930, 500],
              [500, 1330],
            ];
      pg().perspective = {
        points: initial.slice(0, count),
        assist: old?.assist ?? true,
      };
    } else delete pg().perspective;
    placingVP = false;
  } else if (a === "vpEdit") {
    placingVP = !placingVP;
    areaTool = "";
    polygon = [];
  } else return false;
  ui();
  return true;
}
function inkOptionInput(el) {
  if (el.id === "inkSoft") {
    softEdge = +el.value;
    const m = inkAreas.get(active());
    if (m) m.feather = softEdge / transform(active(), rects()[pi])[2];
    el.previousElementSibling.querySelector("output").textContent =
      softEdge + " px";
    return true;
  }
  if (el.id === "vpAssist") {
    save();
    pg().perspective.assist = el.checked;
    return true;
  }
  return false;
}
function inkToolStart(i, x, y, k, start) {
  if (placingVP && pg().perspective) {
    const id = pg().perspective.points.findIndex(
      ([a, b]) => Math.hypot(a - x, b - y) < 24 * k,
    );
    if (id >= 0) start("vp", { index: id });
    else toast("Nummerierten Fluchtpunkt ziehen oder „Punkte fertig“ wählen.");
    return true;
  }
  if (!areaTool) return false;
  if (i < 0) return true;
  if (i !== pi) {
    if (polygon.length) {
      toast("Polygon zuerst schließen.");
      return true;
    }
    pi = i;
    ui();
  }
  if (areaTool === "poly") {
    if (
      polygon.length >= 3 &&
      Math.hypot(x - polygon[0][0], y - polygon[0][1]) < 10 * k
    )
      finishArea(polygon);
    else {
      polygon.push([x, y]);
      drawVectors();
    }
  } else start("area", { points: [[x, y]] });
  return true;
}
function moveInkTool(d, x, y) {
  if (d.kind === "vp") {
    if (!d.saved) {
      save();
      d.saved = true;
    }
    const pts = pg().perspective.points;
    pts[d.index] = [clamp(x, -5000, 6000), clamp(y, -5000, 6500)];
    if (d.index < 2 && pts.length > 1) pts[1 - d.index][1] = pts[d.index][1];
  } else if (areaTool === "lasso") {
    if (Math.hypot(d.points.at(-1)[0] - x, d.points.at(-1)[1] - y) > 0.25)
      d.points.push([x, y]);
  } else if (areaTool === "rect")
    d.points = [
      [d.x, d.y],
      [x, d.y],
      [x, y],
      [d.x, y],
    ];
  else
    d.points = Array.from({ length: 96 }, (_, i) => [
      (d.x + x + (x - d.x) * Math.cos((i * Math.PI) / 48)) / 2,
      (d.y + y + (y - d.y) * Math.sin((i * Math.PI) / 48)) / 2,
    ]);
  // Replace only the drawing guides while moving a lasso or vanishing point.
  const overlay = $("#inkOverlay");
  if (overlay) overlay.innerHTML = inkOverlay();
}
function validPerspective(p) {
  return (
    p == null ||
    (typeof p.assist === "boolean" &&
      Array.isArray(p.points) &&
      p.points.length > 0 &&
      p.points.length <= 3 &&
      p.points.every(
        (q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite),
      ))
  );
}
function inkOverlay() {
  if (!drawingMode()) return "";
  const k = 1000 / (canvas.getBoundingClientRect().width || 1000);
  let html = "";
  const pts = pg().perspective?.points || [];
  for (const [j, [x, y]] of pts.entries()) {
    const color = ["#00a4c2", "#e1537a", "#9751e3"][j];
    let path = "";
    const len = Math.hypot(x, y) + 2000;
    for (let a = 0; a < Math.PI; a += Math.PI / 18) {
      const u = len * Math.cos(a),
        v = len * Math.sin(a);
      path += "M" + (x - u) + " " + (y - v) + "L" + (x + u) + " " + (y + v);
    }
    html +=
      '<path d="' +
      path +
      '" stroke="' +
      color +
      '" opacity=".42" stroke-width="' +
      k +
      '"/>' +
      '<g transform="translate(' +
      x +
      " " +
      y +
      ") scale(" +
      k +
      ')"><circle r="' +
      (placingVP ? 15 : 9) +
      '" stroke="white" fill="' +
      color +
      '"/><text y="4" text-anchor="middle" fill="white" style="font: bold 12px sans-serif">' +
      (j + 1) +
      "</text></g>";
  }
  const m = inkAreas.get(active()),
    r = rects()[pi];
  const matrix = transform(active(), r);
  const pending = drag?.kind === "area" ? drag.points : polygon;
  const points = pending.length
    ? pending
    : m?.points.map((pt) => pagePoint(matrix, pt));
  if (points?.length) {
    const poly = vertices(r).join(" ");
    const d = "M" + points.join("L") + "Z";
    const fill =
      (m?.inverse && !pending.length ? "" : "M" + vertices(r).join("L") + "Z") +
      d;
    html +=
      '<defs><clipPath id="pickBound"><polygon points="' +
      poly +
      '"/></clipPath></defs><g clip-path="url(#pickBound)"><path d="' +
      fill +
      '" fill="#28477a" fill-opacity=".26" fill-rule="evenodd"/><path d="' +
      d +
      '" stroke="white" stroke-width="' +
      2 * k +
      '" fill="none"/><path d="' +
      d +
      '" stroke="#161922" stroke-dasharray="' +
      5 * k +
      " " +
      4 * k +
      '" stroke-width="' +
      1.6 * k +
      '" fill="none"/></g>';
    if (polygon.length)
      html += polygon
        .map(
          ([x, y]) =>
            '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="' +
            4 * k +
            '" fill="#eab864" stroke="black"/>',
        )
        .join("");
  }
  return html;
}
function guidedSample(m, x, y) {
  if (!m.rays || !m.samples.length) return [x, y];
  const [ox, oy] = m.samples[0],
    dx = x - ox,
    dy = y - oy;
  if (!m.axis) {
    if (Math.hypot(dx, dy) < 3) return [ox, oy];
    const distance = ([u, v]) => Math.abs(u * dy - v * dx);
    m.axis = m.rays.reduce((a, b) => (distance(a) < distance(b) ? a : b));
  }
  const [a, b] = m.axis,
    t = a * dx + b * dy;
  return [ox + a * t, oy + b * t];
}
function initializeRays(d) {
  const g = pg().perspective;
  if (!g?.assist || d.stroke.erase) return;
  const rays = g.points.map(([x, y]) => [x - d.x, y - d.y]);
  if (rays.length === 1) rays.push([1, 0]);
  if (g.points.length < 3) rays.push([0, 1]);
  d.path.rays = rays
    .filter(([x, y]) => Math.hypot(x, y) > 0.01)
    .map(([x, y]) => {
      const n = Math.hypot(x, y);
      return [x / n, y / n];
    });
  if (!d.path.rays.length) d.path.rays = null;
  d.path.brush.quick = false;
}
