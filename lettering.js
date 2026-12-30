// SVG uses 1000 design units across 210 mm. Keep layout and print coordinates identical.
const H = (1000 * 297) / 210;
const families = ["Comic", "Bangers", "DM", "Georgia", "Arial", "Courier New"];
const family = (i) => families[i] || "custom" + i;
let profiles = {},
  styles = {},
  previewFont = null;
function typeStyle(b) {
  let p = profiles[b.font] || {},
    size = (b.size * (p.scale ?? 100)) / 100;
  let features = Object.entries(p.features || {})
    .filter(([k]) => /^[a-z0-9]{4}$/.test(k))
    .map(([k, v]) => "'" + k + "' " + Number(v))
    .join(",");
  return {
    size,
    lh: (((size * (b.leading ?? 110)) / 100) * (p.leading ?? 100)) / 100,
    css:
      "font-family:" +
      family(b.font) +
      ";font-size:" +
      size +
      "px;font-weight:" +
      (b.bold ? 700 : 400) +
      ";font-style:" +
      (b.italic ? "italic" : "normal") +
      ";letter-spacing:" +
      ((b.tracking || 0) + (p.tracking || 0)) +
      "px;word-spacing:" +
      ((b.words || 0) + (p.words || 0)) +
      "px;font-kerning:" +
      (p.features?.kern === false ? "none" : "normal") +
      ";font-feature-settings:" +
      (features || "normal"),
  };
}
const probe = document.createElement("span");
probe.style.cssText =
  "position:fixed;visibility:hidden;white-space:pre;top:0;left:0;";
document.body.append(probe);
const widths = new Map();
// Score whole-word breaks against an oval silhouette, preserving hard returns.
function stackDialogue(text, width, limit, fallback) {
  const words = text.split(" ");
  const count = fallback.length;
  if (count < 2 || words.length > 48 || words.includes("")) return fallback;
  const total = width(text) - (count - 1) * width(" ");
  let best = Infinity,
    result = fallback;
  for (let rows = count; rows <= Math.min(count + 1, words.length); rows++) {
    const weights = Array.from({ length: rows }, (_, i) =>
      Math.sqrt(1 - ((2 * i + 1 - rows) / rows) ** 2),
    );
    const unit = total / weights.reduce((a, b) => a + b);
    let paths = new Map([[0, { cost: 0, lines: [] }]]);
    for (let i = 0; i < rows; i++) {
      const next = new Map();
      for (const [start, path] of paths) {
        for (let end = start + 1; end <= words.length - (rows - i - 1); end++) {
          const line = words.slice(start, end).join(" ");
          const w = width(line);
          if (w > limit) break;
          const pause = /[.,!?…:;]$/.test(line) && end < words.length;
          // Full-width outer lines force a wider balloon and hide extra art.
          const outer = Math.max(0, w / limit - weights[i]);
          const cost =
            path.cost +
            3 * outer ** 2 +
            ((w - unit * weights[i]) / limit) ** 2 -
            (pause ? 0.015 : 0);
          if (cost < (next.get(end)?.cost ?? Infinity))
            next.set(end, { cost, lines: [...path.lines, line] });
        }
      }
      paths = next;
    }
    const candidate = paths.get(words.length);
    if (!candidate) continue;
    const score = candidate.cost + (rows - count) * 0.045;
    if (score < best) {
      best = score;
      result = candidate.lines;
    }
  }
  return result;
}

// Fit the ink rectangles plus a rounded margin, including the sloped sides.
function fitOval(lines, width, b, size, lh, pad, tw, th) {
  const corners = lines.map((s, i) => [
    (b.align === 1 ? width(s) : tw) / 2,
    Math.abs(i - (lines.length - 1) / 2) * lh + size / 2,
  ]);
  let best = Infinity,
    fit;
  const minimum = Math.max(b.minH || 0, th + 2 * pad);
  for (let step = 0; step <= 10; step++) {
    const h = Math.max(minimum, (th + 2 * pad) * (1.01 + step * 0.05));
    let w = Math.max(b.minW || 0, tw + 2 * pad);
    for (const [x, y] of corners) {
      for (let j = 0; j <= 8; j++) {
        const a = (j * Math.PI) / 16;
        const dy = (2 * (y + pad * Math.sin(a))) / h;
        w = Math.max(w, (2 * (x + pad * Math.cos(a))) / Math.sqrt(1 - dy * dy));
      }
    }
    if (w * h < best) {
      best = w * h;
      fit = { w, h };
    }
  }
  return fit;
}
// A manually resized frame shows a prefix of the dialogue. Never edit b.text.
function framedDialogue(b, width, size, lh, pad) {
  const w = b.minW,
    h = b.minH;
  const tokens = b.text.match(/[^ \n]+|\n/g) || [];
  const maxRows = Math.min(
    tokens.length,
    1 + Math.floor((h - 2 * pad - size) / lh),
  );
  let lines = [],
    shown = 0;
  function capacity(y) {
    if (b.shape === 1) {
      const radius = Math.min(b.radius ?? 34, w / 2, h / 2);
      const dy = Math.max(0, y + pad - (h / 2 - radius));
      return (
        w - 2 * (pad + radius - Math.sqrt(Math.max(0, radius ** 2 - dy ** 2)))
      );
    }
    let half = w / 2;
    for (let i = 0; i <= 8; i++) {
      const angle = (i * Math.PI) / 16;
      const dy = (2 * (y + pad * Math.sin(angle))) / h;
      half = Math.min(
        half,
        (w / 2) * Math.sqrt(Math.max(0, 1 - dy * dy)) - pad * Math.cos(angle),
      );
    }
    return 2 * half;
  }
  // With each possible row count, keep the best wrap for every reachable word.
  for (let rows = 1; rows <= maxRows && shown < tokens.length; rows++) {
    const limits = Array.from({ length: rows }, (_, i) =>
      capacity(size / 2 + Math.abs(i - (rows - 1) / 2) * lh),
    );
    const narrow = Math.min(...limits);
    let paths = new Map([[0, { cost: 0, lines: [] }]]);
    for (let row = 0; row < rows && paths.size; row++) {
      const limit = b.align === 1 ? limits[row] : narrow;
      const next = new Map();
      for (const [start, path] of paths) {
        let line = "";
        for (let i = start; i < tokens.length; i++) {
          const newline = tokens[i] === "\n";
          if (!newline) line += (line ? " " : "") + tokens[i];
          const length = width(line);
          if (length > limit) break;
          const hard = newline || tokens[i + 1] === "\n";
          const end = i + 1 + Number(!newline && hard);
          const cost =
            path.cost +
            ((limit - length) / w) ** 2 -
            (/[.,!?…:;]$/.test(line) ? 0.015 : 0);
          if (cost < (next.get(end)?.cost ?? Infinity))
            next.set(end, { cost, lines: [...path.lines, line] });
          if (hard) break;
        }
      }
      paths = next;
    }
    for (const [end, path] of paths)
      if (end > shown) {
        shown = end;
        lines = path.lines;
      }
  }
  return {
    w,
    h,
    lines,
    tw: Math.max(0, ...lines.map(width)),
    overflow: shown < tokens.length,
  };
}
function measure(b, editingText = false) {
  let { css, lh, size } = typeStyle(b);
  probe.style.cssText =
    "position:fixed;visibility:hidden;white-space:pre;top:0;left:0;" + css;
  function width(s) {
    const key = css + "|" + s;
    if (!widths.has(key)) {
      if (widths.size > 5000) widths.clear();
      probe.textContent = s;
      widths.set(key, probe.getBoundingClientRect().width);
    }
    return widths.get(key);
  }
  const auto = b.lettering && b.shape !== 4;
  const round = [0, 2, 3].includes(b.shape);
  let plain = b.shape === 4,
    pad = plain ? 5 : (b.padding ?? 28),
    limit = Math.max(size, b.width - 2 * pad),
    lines = [];
  if (auto) {
    // CSS cap uses the chosen font's capital height, including profile scaling.
    const key = "cap:" + css;
    if (!widths.has(key)) {
      probe.style.height = "1cap";
      widths.set(
        key,
        probe.style.height ? probe.getBoundingClientRect().height : size * 0.7,
      );
    }
    const cap = widths.get(key) || size * 0.7;
    pad = (cap * (b.marginPct ?? 110)) / 100 + b.outline / 2;
    limit = Math.max(size, b.width - 2 * pad);
  }
  if (!plain && b.fixedFrame && !editingText) {
    return {
      x: b.x,
      y: b.y,
      lh,
      css,
      size,
      limit,
      ...framedDialogue(b, width, size, lh, pad),
    };
  }
  if (auto) {
    for (const word of b.text.split(/[ \n]/))
      limit = Math.max(limit, width(word));
  }
  for (let paragraph of b.text.split("\n")) {
    const start = lines.length;
    let line = "";
    for (let word of paragraph.split(" ")) {
      if (line && width(line + " " + word) > limit) {
        lines.push(line);
        line = "";
      }
      if (line) line += " ";
      if (width(word) <= limit) line += word;
      else
        for (let c of word) {
          if (line && width(line + c) > limit) {
            lines.push(line);
            line = "";
          }
          line += c;
        }
    }
    lines.push(line);
    if (auto && round && b.align === 1 && !editingText) {
      const fallback = lines.splice(start);
      lines.push(...stackDialogue(paragraph, width, limit, fallback));
    }
  }
  let tw = Math.max(24, ...lines.map(width)),
    th = size + (lines.length - 1) * lh;

  let h = Math.max(b.minH || 0, th + 2 * pad + (round ? th * 0.19 : 0));
  let w = Math.max(b.minW || 0, tw + 2 * pad);
  // Leave space for the corners of long lines near the top and bottom of the ellipse.
  if (auto && round)
    ({ w, h } = fitOval(lines, width, b, size, lh, pad, tw, th));
  else if (round)
    lines.forEach((s, j) => {
      let f = (Math.abs(j - (lines.length - 1) / 2) * lh + size * 0.7) / h;
      w = Math.max(w, (width(s) + pad) / Math.sqrt(1 - f * f));
    });
  return { x: b.x, y: b.y, w, h, lines, lh, css, tw, size, limit };
}
function linked(b) {
  return b.link && pg().items.find((t) => t.id === b.link);
}
function tip(b) {
  let t = linked(b);
  return t ? [(b.x + t.x) / 2, (b.y + t.y) / 2] : [b.tx, b.ty];
}
function curve(b, r) {
  let dx = b.tx - b.x,
    dy = b.ty - b.y,
    l = Math.hypot(dx, dy) || 1,
    nx = -dy / l,
    ny = dx / l;
  let f = Math.min(0.92, 1 / Math.hypot((2 * dx) / r.w, (2 * dy) / r.h));
  let ax = b.x + dx * f * 0.78,
    ay = b.y + dy * f * 0.78;
  let control = [
    (ax + b.tx) / 2 + nx * (b.bend || 0),
    (ay + b.ty) / 2 + ny * (b.bend || 0),
  ];
  return {
    ax,
    ay,
    nx,
    ny,
    control,
    mid: [(ax + b.tx + 2 * control[0]) / 4, (ay + b.ty + 2 * control[1]) / 4],
  };
}
function shape(b, r) {
  let { x, y } = b,
    w = r.w / 2,
    h = r.h / 2;
  if (b.shape === 1)
    return (
      '<rect x="' +
      (x - w) +
      '" y="' +
      (y - h) +
      '" width="' +
      r.w +
      '" height="' +
      r.h +
      '" rx="' +
      (b.radius ?? 34) +
      '"/>'
    );
  if (b.shape === 0)
    return (
      '<ellipse cx="' + x + '" cy="' + y + '" rx="' + w + '" ry="' + h + '"/>'
    );
  let d = "M" + (x + w) + " " + y,
    n = b.shape === 2 ? 14 : 20;
  function point(i, k) {
    let a = (2 * Math.PI * i) / n;
    return [x + w * k * Math.cos(a), y + h * k * Math.sin(a)].join(" ");
  }
  for (let j = 1; j <= n; j++)
    d +=
      (b.shape === 2 ? "Q" : "L") +
      point(j - 0.5, b.shape === 2 ? 1.22 : 1.26) +
      " " +
      point(j, 1);
  return '<path d="' + d + 'Z"/>';
}
function svgItem(b, i, clean) {
  let r = measure(b, !clean && i === selected && !inline.hidden),
    { x, y, lines, lh, css, tw, size } = r;
  boxes[i] = r;
  let result = "";
  if (b.shape !== 4) {
    let body = shape(b, r),
      tail = "";
    if (!linked(b) && b.shape === 2) {
      for (let j = 0; j < 3; j++)
        tail +=
          '<circle cx="' +
          (b.tx + (x - b.tx) * j * 0.14) +
          '" cy="' +
          (b.ty + (y - b.ty) * j * 0.14) +
          '" r="' +
          (6 + j * 4) +
          '"/>';
    } else if (!linked(b)) {
      let { ax, ay, nx, ny, control } = curve(b, r);
      let side = (s, k) => [ax + nx * s * k, ay + ny * s * k].join(" ");
      let c = (s) =>
        [
          control[0] + nx * s * b.tail * 0.24,
          control[1] + ny * s * b.tail * 0.24,
        ].join(" ");
      tail =
        '<path d="M' +
        side(1, b.tail * 0.68) +
        "Q" +
        c(1) +
        " " +
        b.tx +
        " " +
        b.ty +
        "Q" +
        c(-1) +
        " " +
        side(-1, b.tail * 0.68) +
        'Z"/>';
    }
    result =
      '<g fill="' +
      esc(b.fill) +
      '" stroke="' +
      esc(b.border) +
      '" stroke-width="' +
      b.outline +
      '" stroke-linejoin="round">' +
      body +
      tail +
      '<g stroke="none">' +
      body +
      tail +
      "</g></g>";
  }
  if (!clean && r.overflow) {
    result += `<g transform="translate(${x + r.w / 2},${y})" class="overflowMark"><title>Text ausgeblendet</title><circle r="13" fill="#c93424" stroke="white" stroke-width="2"/><path d="M-7 0H7M0 -7V7" stroke="white" stroke-width="3"/></g>`;
  }
  if (!clean && i === selected && !inline.hidden) return result;
  let tx = x + ((b.align - 1) * tw) / 2;
  return (
    result +
    '<g transform="rotate(' +
    (b.angle || 0) +
    " " +
    x +
    " " +
    y +
    ')" style="' +
    esc(css) +
    ';white-space:pre" fill="' +
    esc(b.color) +
    '" stroke="' +
    esc(b.border) +
    '" stroke-width="' +
    (b.shape === 4 ? b.outline : 0) +
    '" paint-order="stroke" stroke-linejoin="round" text-anchor="' +
    ["start", "middle", "end"][b.align] +
    '">' +
    lines
      .map(
        (s, j) =>
          '<text x="' +
          tx +
          '" y="' +
          (y + (j - (lines.length - 1) / 2) * lh + size * 0.34) +
          '">' +
          esc(s) +
          "</text>",
      )
      .join("") +
    "</g>"
  );
}
function bridge(b) {
  let t = linked(b);
  if (!t) return "";
  return [b.border, b.fill]
    .map(
      (c, i) =>
        '<line x1="' +
        b.x +
        '" y1="' +
        b.y +
        '" x2="' +
        t.x +
        '" y2="' +
        t.y +
        '" stroke="' +
        esc(c) +
        '" stroke-width="' +
        (b.tail + (i ? 0 : b.outline * 2)) +
        '"/>',
    )
    .join("");
}
function handles() {
  let b = item(),
    box = boxes[selected];
  if (!box) return "";
  let { x, y, w, h } = box,
    r = clamp(5300 / canvas.getBoundingClientRect().width, 6, 16);
  let circle = ([a, c], color, k = 1) =>
    '<circle cx="' +
    a +
    '" cy="' +
    c +
    '" r="' +
    r * k +
    '" fill="' +
    color +
    '" stroke="#20252c" stroke-width="2.5"/>';
  let html =
    '<rect x="' +
    (x - w / 2 - 9) +
    '" y="' +
    (y - h / 2 - 9) +
    '" width="' +
    (w + 18) +
    '" height="' +
    (h + 18) +
    '" stroke="#ffcf32" stroke-width="3" stroke-dasharray="9 6" fill="none"/>';
  for (let s of [-1, 1])
    for (let t of [-1, 1])
      html += circle([x + s * (w / 2 + 9), y + t * (h / 2 + 9)], "white");
  if (b.shape !== 4) {
    if (!linked(b) && b.shape !== 2)
      html += circle(curve(b, box).mid, "#74ddff");
    html += circle(tip(b), "#ffda35", 1.35);
  }
  return html;
}
function draw(clean = false) {
  ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / H, 0, 0);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1000, H);
  releaseSurfaces();
  rects().forEach((r, i) => drawPanel(r, i, clean));
  drawVectors(clean);
}
function drawVectors(clean = false) {
  let frames = "";
  rects().forEach((r, i) => {
    frames +=
      '<rect x="' +
      r[0] +
      '" y="' +
      r[1] +
      '" width="' +
      r[2] +
      '" height="' +
      r[3] +
      '" fill="none" stroke="' +
      (!clean && mode === "Bilder" && pi === i ? "#ffcd38" : "#101014") +
      '" stroke-width="6"/>';
  });
  boxes = [];
  let content =
    pg().items.map(bridge).join("") +
    pg()
      .items.map((b, i) =>
        svgItem(
          i === selected && previewFont !== null
            ? { ...b, font: previewFont }
            : b,
          i,
          clean,
        ),
      )
      .join("");
  $("#vector").innerHTML =
    frames +
    content +
    (clean ? "" : mode === "Panels" ? dividerUI() : handles());
  if (!clean && ready) {
    placeEditor();
    updateStatus();
  }
}

// Keep the editor at design resolution so its text metrics are independent of zoom.
const inline = document.createElement("textarea");
inline.id = "content";
inline.hidden = true;
inline.setAttribute("aria-label", "Direkt auf der Seite schreiben");
inline.dataset.key = "text";
inline.spellcheck = false;
document.querySelector("#paper").append(inline);
function placeEditor() {
  const b = item(),
    r = boxes[selected];
  if (!b || !r || inline.hidden) return;
  const k = canvas.getBoundingClientRect().width / 1000;
  const width = Math.max(r.tw + 2, r.limit + 1),
    height = r.lh * r.lines.length + 4;
  inline.style.cssText = r.css + ";line-height:" + r.lh + "px";
  const offset = ((b.align - 1) * (r.tw - width)) / 2;
  const angle = ((b.angle || 0) * Math.PI) / 180;
  Object.assign(inline.style, {
    width: width + "px",
    height: height + "px",
    left: (b.x + offset * Math.cos(angle)) * k - width / 2 + "px",
    top: (b.y + offset * Math.sin(angle)) * k - height / 2 + "px",
    transform: "rotate(" + (b.angle || 0) + "deg) scale(" + k + ")",
    color: b.color,
    textAlign: ["left", "center", "right"][b.align],
    webkitTextStroke: (b.shape === 4 ? b.outline : 0) + "px " + b.border,
    paintOrder: "stroke fill",
  });
}
function editHere(x, y) {
  let b = item(),
    r = boxes[selected];
  if (!b) return;
  inline.value = b.text;
  inline.hidden = false;
  draw();
  inline.focus({ preventScroll: true });
  let pos = b.text.length;
  if (x != null) {
    const a = (-(b.angle || 0) * Math.PI) / 180;
    const px = (x - b.x) * Math.cos(a) - (y - b.y) * Math.sin(a);
    const py = (x - b.x) * Math.sin(a) + (y - b.y) * Math.cos(a);
    const row = clamp(
      Math.round(py / r.lh + (r.lines.length - 1) / 2),
      0,
      r.lines.length - 1,
    );
    let start = 0;
    for (let j = 0; j < row; j++) {
      start += r.lines[j].length;
      if ([" ", "\n"].includes(b.text[start])) start++;
    }
    const line = r.lines[row];
    probe.style.cssText =
      "position:fixed;visibility:hidden;white-space:pre;top:0;left:0;" + r.css;
    probe.textContent = line;
    const target =
      px -
      ((b.align - 1) * r.tw) / 2 +
      (probe.getBoundingClientRect().width * b.align) / 2;
    let prev = 0;
    pos = start;
    for (let c of line) {
      probe.textContent = line.slice(0, pos - start + c.length);
      let end = probe.getBoundingClientRect().width;
      if (target < (prev + end) / 2) break;
      pos += c.length;
      prev = end;
    }
  }
  inline.setSelectionRange(pos, pos);
}
inline.onblur = () => {
  inline.hidden = true;
  editing = null;
  draw();
};
inline.onkeydown = (e) => {
  if (
    !e.isComposing &&
    (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey)))
  ) {
    e.preventDefault();
    inline.blur();
  }
};
