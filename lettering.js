// SVG uses 1000 design units across 210 mm. Keep layout and print coordinates identical.
const H = (1000 * 297) / 210;
const families = ["Comic", "Bangers", "DM", "Georgia", "Arial", "Courier New"];
const family = (i) => families[i] || "custom" + i;
let profiles = {},
  styles = {},
  previewFont = null;
function typeStyle(b) {
  let p = profile(b.font) || {},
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
function stackDialogue(text, width, limit, fallback, balanced, plainStyle) {
  const words = text.split(" ");
  const count = fallback.length;
  if (count < 2 || words.length > 48 || words.includes("")) return fallback;
  // Moving a balloon does not change its line breaks. Use the same bounded
  // cache and font invalidation as measured widths, only for uniform type.
  const key = plainStyle && JSON.stringify([plainStyle, text, limit, balanced]);
  if (key && widths.has(key)) return widths.get(key);
  const offsets = words.map((_, i) =>
    i ? words.slice(0, i).join(" ").length + 1 : 0,
  );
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
          const w = width(line, offsets[start]);
          if (w > limit) break;
          const pause = /[.,!?…:;]$/.test(line) && end < words.length;
          // Full-width outer lines force a wider balloon and hide extra art.
          const outer = Math.max(0, w / limit - weights[i]);
          // Avoid dangling articles and isolated short words when the oval
          // has room for a more natural phrase. Hard breaks always win.
          let penalty = 0;
          if (balanced) {
            if (
              end < words.length &&
              /^(der|die|das|ein|eine|einen|einem|einer|dem|den|im|am|zum|zur|in|mit|von|zu|für|auf|an|und|oder|the|a|of|to)$/i.test(
                words[end - 1],
              )
            )
              penalty += 0.055;
            if (
              end === words.length &&
              end === start + 1 &&
              w < unit * 0.55 &&
              !/[!?…]$/.test(line)
            )
              penalty += 0.09;
            if (
              end < words.length &&
              (/[(„«»]$/.test(line) || /^[,.:;!?%)]/.test(words[end]))
            )
              penalty += 0.4;
          }
          const cost =
            path.cost +
            penalty +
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
  if (key && widths.size < 5000) widths.set(key, result);
  return result;
}

// Measure visible ink, including ascenders, accents, descenders and mixed
// faces. This affects placement only. The type size and line spacing stay fixed.
const inkProbe = document.createElement("canvas").getContext("2d");
function inkLayout(b, lines, starts, size, lh, pins) {
  function ink(face, text, bold, italic) {
    const px = typeStyle(face).size;
    const font =
      (italic ? "italic " : "") +
      (bold ? "700 " : "") +
      "512px " +
      family(face.font);
    const key = "ink:" + font + "|" + text;
    if (!widths.has(key)) {
      inkProbe.font = font;
      const m = inkProbe.measureText(text);
      if (widths.size > 5000) widths.clear();
      widths.set(key, [m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]);
    }
    // A common reference size avoids whole-pixel jumps at small point sizes.
    const [a, d] = widths.get(key);
    return [(a * px) / 512, (d * px) / 512];
  }
  const spans = lines.map((line, i) => {
    const start = starts[i],
      end = start + line.length;
    let up = 0,
      down = 0;
    for (const m of styledRuns(b, start, end)) {
      const [a, d] = ink(
        mixFace(b, m.row),
        b.text.slice(m.start, m.end),
        m.bold ?? b.bold,
        m.italic ?? b.italic,
      );
      up = Math.max(up, a);
      down = Math.max(down, d);
    }
    if (pins)
      for (const [at, pin] of pins) {
        if (!pin || at < start || at >= end) continue;
        const box = pin.glyph.getBoundingBox();
        const scale = pin.size / pin.font.unitsPerEm;
        up = Math.max(up, box.y2 * scale);
        down = Math.max(down, -box.y1 * scale);
      }
    if (!Number.isFinite(up + down) || up + down <= 0) {
      up = size * 0.68;
      down = 0;
    }
    const y = (i - (lines.length - 1) / 2) * lh;
    return [y - up, y + down];
  });
  const top = Math.min(...spans.map((s) => s[0])),
    bottom = Math.max(...spans.map((s) => s[1]));
  const baseline = -(top + bottom) / 2;
  const edges = spans.map(([u, v]) =>
    Math.max(Math.abs(u + baseline), Math.abs(v + baseline)),
  );
  return { baseline, edges, height: Math.max(size * 0.65, bottom - top) };
}

// Fit the ink rectangles plus a rounded margin, including the sloped sides.
function fitOval(lines, width, b, size, lh, pad, tw, th, ink) {
  const corners = lines.map((s, i) => [
    (b.align === 1 ? width(s, i) : tw) / 2,
    ink?.edges[i] ?? Math.abs(i - (lines.length - 1) / 2) * lh + size / 2,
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
        w = Math.max(
          w,
          (2 * (x + pad * Math.cos(a))) /
            Math.sqrt(Math.max(1e-8, 1 - dy * dy)),
        );
      }
    }
    if (b.sideFrame && w <= b.minW + 0.01 && h <= b.minH + 0.01)
      return { w: b.minW, h: b.minH };
    // After a manual resize, prefer growing vertically to exceeding the requested width.
    const extra = b.fixedFrame ? Math.max(0, w - b.minW) : 0;
    const score = (w + 4 * extra) * h;
    if (score < best) {
      best = score;
      fit = { w, h };
    }
  }
  return fit;
}
function measure(b, editingText = false) {
  let r = layoutText(b, editingText, 1);
  // A side grip can borrow whitespace, but never shrink the type.
  if (b.sideFrame && !editingText && b.shape !== 4) {
    for (const factor of [0.8, 0.6, 0.4]) {
      if (r.w <= b.minW + 0.01 && r.h <= b.minH + 0.01) break;
      r = layoutText(b, false, factor);
    }
  }
  return r;
}
function layoutText(b, editingText, factor) {
  let { css, lh, size } = typeStyle(b);
  probe.style.cssText =
    "position:fixed;visibility:hidden;white-space:pre;top:0;left:0;" + css;
  // Resolve each fixed outline once, even when the wrapping algorithm tries
  // many candidate lines. Reuse measured positions in the final SVG.
  const pins =
    b.glyphs && new Map(b.glyphs.map((g) => [g.at, pinnedGlyph(b, g)]));
  const measured = pins && new Map();
  function details(s, offset) {
    const key = offset + "|" + s;
    if (!measured.has(key))
      measured.set(key, glyphLine(b, s, offset, measureRun, pins));
    return measured.get(key);
  }
  function width(s, offset = 0) {
    return pins ? details(s, offset).width : measureRun(s, offset);
  }
  function measureRun(s, offset) {
    const rich =
      b.mix || (b.marks?.length && !b.fx) ? ordinaryText(b, s, offset) : null;
    const key = css + (rich == null ? "|plain|" + s : "|rich|" + rich);
    if (!widths.has(key)) {
      if (widths.size > 5000) widths.clear();
      if (rich == null) probe.textContent = s;
      else probe.innerHTML = rich;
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
  if (factor !== 1) {
    pad = Math.min(pad, Math.max(b.outline / 2 + 2, pad * factor));
    limit = Math.max(size, b.width - 2 * pad);
  }
  // Only the break opportunities change. Keep the original text and UTF-16
  // offsets so glyphs, formatting, search, copy and export still line up.
  let breaks = b.text;
  if (b.shape < 4 && b.marks?.some((m) => m.keep)) {
    const chars = breaks.split("");
    for (const m of b.marks)
      if (m.keep)
        for (let i = m.start; i < m.end; i++)
          if (chars[i] === " ") chars[i] = "\u00a0";
    breaks = chars.join("");
  }
  if (auto || (b.fixedFrame && !plain) || breaks !== b.text) {
    for (const word of breaks.matchAll(/[^ \n]+/g))
      limit = Math.max(
        limit,
        width(
          b.text.slice(word.index, word.index + word[0].length),
          word.index,
        ),
      );
  }
  const starts = [];
  let paragraphStart = 0;
  for (const paragraph of breaks.split("\n")) {
    const fallback = [];
    let line = "",
      lineStart = paragraphStart;
    for (const match of paragraph.matchAll(/[^ ]+/g)) {
      const word = match[0],
        at = paragraphStart + match.index;
      if (
        line &&
        width(b.text.slice(lineStart, at + word.length), lineStart) > limit
      ) {
        fallback.push(line);
        line = "";
      }
      if (!line) lineStart = at;
      if (width(b.text.slice(at, at + word.length), at) <= limit)
        line = breaks.slice(lineStart, at + word.length);
      else {
        for (const c of fxChars(word)) {
          if (line && width(line + c, lineStart) > limit) {
            fallback.push(line);
            lineStart += line.length;
            line = "";
          }
          line += c;
        }
      }
    }
    fallback.push(line);
    const wrapped =
      auto && round && b.align === 1 && !editingText
        ? stackDialogue(
            paragraph,
            (s, i = 0) =>
              width(s.replaceAll("\u00a0", " "), paragraphStart + i),
            limit,
            fallback,
            !!b.optical,
            !pins && !b.mix && !b.marks?.length ? css : null,
          )
        : fallback;
    let offset = 0;
    for (const s of wrapped) {
      const start = paragraph.indexOf(s, offset);
      starts.push(paragraphStart + start);
      lines.push(
        b.text.slice(paragraphStart + start, paragraphStart + start + s.length),
      );
      offset = start + s.length;
    }
    paragraphStart += paragraph.length + 1;
  }
  const lineWidth = (s, i) => width(s, starts[i]);
  const lineWidths = lines.map(lineWidth);
  const ink =
    auto && b.optical && b.shape < 4 && !editingText && !b.erupt
      ? inkLayout(b, lines, starts, size, lh, pins)
      : null;
  let tw = Math.max(24, ...lineWidths),
    th = ink?.height ?? size + (lines.length - 1) * lh;

  let h = Math.max(b.minH || 0, th + 2 * pad + (round ? th * 0.19 : 0));
  let w = Math.max(b.minW || 0, tw + 2 * pad);
  // Leave space for the corners of long lines near the top and bottom of the ellipse.
  if ((auto || b.fixedFrame) && round)
    ({ w, h } = fitOval(lines, lineWidth, b, size, lh, pad, tw, th, ink));
  else if (round)
    lines.forEach((s, j) => {
      let f = (Math.abs(j - (lines.length - 1) / 2) * lh + size * 0.7) / h;
      w = Math.max(w, (lineWidth(s, j) + pad) / Math.sqrt(1 - f * f));
    });
  const r = {
    x: b.x,
    y: b.y,
    w,
    h,
    lines,
    starts,
    lh,
    css,
    tw,
    size,
    limit,
    lineWidths,
    baseline: ink?.baseline ?? size * 0.34,
  };
  if (b.glyphs && !b.fx) r.details = lines.map((s, i) => details(s, starts[i]));
  const result = b.fx && !editingText ? calcFX(b, r, width) : r;
  if (b.shape === 4) {
    result.w *= b.stretchX || 1;
    result.h *= b.stretchY || 1;
  }
  return result;
}
function linked(b) {
  return b.link && pg().items.find((t) => t.id === b.link);
}
// The bend is independent of the original speech tail. Offset both sides
// along the curve normal so the connector stays equally wide around the turn.
function bridgeAxis(b, t) {
  const dx = t.x - b.x,
    dy = t.y - b.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length,
    ny = dx / length;
  const radius = tailWidth(b) / 2 + b.outline * (b.doubleLine ? 2.25 : 0.5);
  const max = Math.min(180, length / 2, (length * length) / (8 * radius + 1));
  const bend = clamp(b.joinBend || 0, -max, max);
  return { dx, dy, nx, ny, bend };
}
function tip(b) {
  const t = linked(b);
  if (!t) return [b.tx, b.ty];
  const { nx, ny, bend } = bridgeAxis(b, t);
  return [(b.x + t.x) / 2 + nx * bend, (b.y + t.y) / 2 + ny * bend];
}
function bridgePath(b, t) {
  const { dx, dy, nx, ny, bend } = bridgeAxis(b, t);
  const radius = tailWidth(b) / 2;
  const sides = [[], []];
  const steps = bend
    ? Math.max(8, Math.ceil(Math.sqrt(Math.abs(bend) * 12)))
    : 1;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const rise = 4 * bend * u * (1 - u),
      slope = 4 * bend * (1 - 2 * u);
    const x = b.x + dx * u + nx * rise,
      y = b.y + dy * u + ny * rise;
    const vx = dx + nx * slope,
      vy = dy + ny * slope;
    const scale = radius / Math.hypot(vx, vy);
    sides[0].push([x - vy * scale, y + vx * scale]);
    sides[1].push([x + vy * scale, y - vx * scale]);
  }
  return "M" + sides[0].concat(sides[1].reverse()).join("L") + "Z";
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
  const edge = balloonEdge(b, x, y, w, h);
  if (edge) return edge;
  if ([1, 5].includes(b.shape))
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
function svgItem(b, i, clean, layout, openings, connected) {
  const svg = letterSVG(b, i, clean, layout, openings, connected);
  if (!svg || b.shape !== 4)
    return b.dock && b.shape < 4 ? clipDock(b, svg) : svg;
  return maskSound(b, svg);
}
function letterSVG(
  b,
  i,
  clean,
  r = measure(b, !clean && i === selected && !inline.hidden),
  openings = [],
  connected = linked(b),
) {
  const { x, y, lines, lh, css, tw, size } = r;
  if (i !== null) boxes[i] = r;
  if (b.hidden || (!clean && artworkOnly)) return "";
  if (r.units != null) return effectSVG(b, r);
  let result = "";
  if (b.shape !== 4) {
    let body = shape(b, r),
      tail = "";
    if (!connected && b.shape === 2) {
      for (let j = 0; j < 3; j++)
        tail +=
          '<circle cx="' +
          (b.tx + (x - b.tx) * j * 0.14) +
          '" cy="' +
          (b.ty + (y - b.ty) * j * 0.14) +
          '" r="' +
          (6 + j * 4) +
          '"/>';
    } else if (b.shape !== 5 && !connected && b.tailMode !== 2) {
      tail = extraTail(b, r);
    }
    if (b.tailMode === 1 && b.shape < 4 && b.shape !== 2 && !connected) {
      const { ax, ay, nx, ny } = curve(b, r);
      const point = (t, k) =>
        [
          ax + (b.tx - ax) * t + nx * tailWidth(b) * k,
          ay + (b.ty - ay) * t + ny * tailWidth(b) * k,
        ].join(" ");
      tail =
        '<path d="M' +
        [
          point(0, 0.65),
          point(0.57, -0.03),
          point(0.49, 0.54),
          point(1, 0),
          point(0.39, -0.08),
          point(0.48, -0.56),
          point(0, -0.65),
        ].join("L") +
        'Z"/>';
    }
    if (
      Number.isFinite(b.tx2) &&
      b.shape < 4 &&
      b.shape !== 2 &&
      b.tailMode !== 2
    )
      tail += extraTail(secondTail(b), r);
    if (b.shape === 5)
      result = `<g fill="${esc(b.fill)}" fill-opacity="${b.opacity / 100}" stroke="${esc(b.border)}" stroke-width="${b.outline}">${body}</g>`;
    else result = balloonSurface(b, body + tail, openings);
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
    (b.shape === 4
      ? ") translate(" +
        x +
        " " +
        y +
        ") scale(" +
        (b.stretchX || 1) +
        " " +
        (b.stretchY || 1) +
        ") translate(" +
        -x +
        " " +
        -y
      : "") +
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
      .map((s, j) =>
        r.details
          ? detailedLine(
              b,
              r.details[j],
              tx,
              y + (j - (lines.length - 1) / 2) * lh + r.baseline,
              b.erupt &&
                b.shape < 4 &&
                lines.length > 1 &&
                j === lines.length - 1,
              y + r.h / 2,
              Math.max(size * 0.25, b.outline * 1.6),
            )
          : (b.erupt &&
            b.shape < 4 &&
            lines.length > 1 &&
            j === lines.length - 1
              ? '<text stroke="' +
                esc(b.fill) +
                '" stroke-width="' +
                Math.max(size * 0.25, b.outline * 1.6) +
                '" transform="translate(' +
                tx +
                " " +
                (y + r.h / 2) +
                ") scale(1.35) translate(" +
                -tx +
                " " +
                (-y - (j - (lines.length - 1) / 2) * lh) +
                ')" x="'
              : '<text x="') +
            tx +
            '" y="' +
            (y + (j - (lines.length - 1) / 2) * lh + r.baseline) +
            '">' +
            markedText(b, s, r.starts[j], true) +
            "</text>",
      )
      .join("") +
    "</g>"
  );
}
// A second fill hides the inner half of every stroke. Reuse this pass for
// connectors so line weight, colour, dashes and double borders match the balloon.
function balloonSurface(b, geometry, openings = []) {
  const fill = esc(b.fill);
  const dash = b.dash === 1 ? "15 9" : b.dash === 2 ? "1 10" : "none";
  const double =
    b.doubleLine && b.outline
      ? `<g stroke-width="${b.outline * 4.5}">${geometry}</g><g stroke="${fill}" stroke-width="${b.outline * 2.7}">${geometry}</g>`
      : "";
  return `<g opacity="${(b.opacity ?? 100) / 100}" stroke-dasharray="${dash}" stroke-linecap="round" fill="${fill}" stroke="${esc(b.border)}" stroke-width="${b.outline}" stroke-linejoin="round">${outsideOpenings(double + geometry, openings)}<g stroke="none">${geometry}</g></g>`;
}

// Subtract each opening separately: overlapping cuts at a junction must not
// cancel one another under the even-odd rule. Text and fills stay intact.
function outsideOpenings(svg, paths) {
  for (const path of paths)
    svg = clippedLetter(svg, "M-5000 -5000H6000V6500H-5000Z " + path);
  return svg;
}

// Use the same dimensions for the join and the lettering, including live edits.
// PSD keeps the connectors on their own layer and exports hidden items separately.
function letteringParts(items, clean, layers = false) {
  const layouts = items.map((b, i) =>
    measure(b, !clean && i === selected && !inline.hidden),
  );
  const openings = items.map(() => []);
  const ids = new Map();
  items.forEach((b, i) => {
    if (b.id && !b.hidden && b.shape < 4) ids.set(b.id, i);
  });
  const paths = [];
  function silhouette(i) {
    if (!paths[i]) {
      const holder = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg",
      );
      holder.innerHTML = shape(items[i], layouts[i]);
      paths[i] = shapePath(holder.firstElementChild);
    }
    return paths[i];
  }

  let bridges = "";
  items.forEach((b, i) => {
    const j = ids.get(b.link);
    if (
      j == null ||
      i === j ||
      b.hidden ||
      b.shape >= 4 ||
      (!clean && artworkOnly)
    )
      return;
    const t = items[j];
    const dx = t.x - b.x,
      dy = t.y - b.y,
      length = Math.hypot(dx, dy);
    // Include the spikes of burst balloons (up to 1.26 times the radius).
    // Remove the shared arc only for linked balloons that can overlap.
    if (
      Math.abs(dx) <= (layouts[i].w + layouts[j].w) * 0.65 &&
      Math.abs(dy) <= (layouts[i].h + layouts[j].h) * 0.65
    ) {
      openings[i].push(silhouette(j));
      openings[j].push(silhouette(i));
    }
    if (!length) return;
    const gap = bridgePath(b, t);
    openings[i].push(gap);
    openings[j].push(gap);

    let strip = balloonSurface(b, `<path d="${gap}"/>`);
    if (b.opacity < 100 || t.opacity < 100)
      strip = outsideOpenings(strip, [silhouette(i), silhouette(j)]);
    bridges += strip;
  });
  const letters = items.map((b, i) =>
    svgItem(
      layers && b.hidden ? { ...b, hidden: false } : b,
      i,
      clean,
      layouts[i],
      openings[i],
      // Resolve links in the preview itself. A hidden target still suppresses
      // the original tail, even though its connecting strip is invisible.
      b.link && (ids.has(b.link) || items.some((t) => t.id === b.link)),
    ),
  );
  return { bridges, letters };
}
function resizePoints(b, box) {
  const signs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  signs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  return signs.map(([sx, sy]) => {
    const [x, y] = fromLetter(b, sx * (box.w / 2 + 9), sy * (box.h / 2 + 9));
    return { sx, sy, x, y };
  });
}
function handles() {
  if (moreSelected.length || pickMany || drag?.kind === "marquee")
    return selectionOverlay();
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
  if (b.shape === 4)
    html =
      '<g transform="rotate(' +
      (b.angle || 0) +
      " " +
      b.x +
      " " +
      b.y +
      ')">' +
      html +
      "</g>" +
      textRotateHandle(b, box);
  for (const grip of resizePoints(b, box))
    html += circle([grip.x, grip.y], "white", grip.sx && grip.sy ? 1 : 0.85);
  if (b.shape < 4 && b.tailMode !== 2) {
    if (!linked(b) && b.shape !== 2)
      html += tailGrips(b, box)
        .map((p) => circle(p, "#74ddff"))
        .join("");
    if (Number.isFinite(b.tx2) && b.shape !== 2)
      html += circle([b.tx2, b.ty2], "var(--accent)", 1.35);
    html += circle(tip(b), "var(--accent)", 1.35);
  }
  return html + glyphHandles(b, box);
}
function draw(clean = false) {
  ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / H, 0, 0);
  ctx.fillStyle = pg().paperColor || "white";
  ctx.fillRect(0, 0, 1000, H);
  releaseSurfaces();
  rects().forEach((r, i) => drawPanel(r, i, clean));
  drawVectors(clean);
}
function drawVectors(clean = false) {
  if (
    !clean &&
    item()?.dock &&
    !item().locked &&
    (mode === "Auswahl" || mode === "Sprechblase") &&
    !moreSelected.length
  )
    snapDock(item());
  const frames = panelFrames(clean);
  boxes = [];
  const items =
    previewFont === null
      ? pg().items
      : pg().items.map((b, i) =>
          i === selected || moreSelected.includes(i)
            ? { ...b, font: previewFont, ...cutFlags(previewCut) }
            : b,
        );
  const { bridges, letters } = letteringParts(items, clean);
  // The route passes behind the lettering. Only its numbers sit on top.
  const route = clean ? null : readingPath(items, boxes);
  const content = bridges + letters.join("");
  $("#vector").innerHTML =
    (mode === "Panels" && !clean
      ? '<g id="motionFrames">' + frames + "</g>"
      : frames) +
    (route?.line ?? "") +
    content +
    (clean
      ? ""
      : printGuides() +
        alignmentOverlay() +
        (drawingMode() ? '<g id="inkOverlay">' + inkOverlay() + "</g>" : "") +
        liveLetterCheck() +
        (route?.markers ?? "") +
        (masking ? '<g id="coverDraft">' + coverOverlay() + "</g>" : "") +
        tailAim() +
        (mode === "Panels"
          ? '<g id="motionGrips">' + dividerUI() + "</g>"
          : handles()));
  if (!clean && ready) {
    placeEditor();
    updateStatus();
    scheduleReference();
  }
}

// Keep the editor at design resolution so its text metrics are independent of zoom.
const inline = document.createElement("div");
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
  const offset = ((b.stretchX || 1) * (b.align - 1) * (r.tw - width)) / 2;
  const angle = ((b.angle || 0) * Math.PI) / 180;
  Object.assign(inline.style, {
    width: width + "px",
    height: height + "px",
    left: (b.x + offset * Math.cos(angle)) * k - width / 2 + "px",
    top: (b.y + offset * Math.sin(angle)) * k - height / 2 + "px",
    transform:
      "rotate(" +
      (b.angle || 0) +
      "deg) scale(" +
      k * (b.stretchX || 1) +
      "," +
      k * (b.stretchY || 1) +
      ")",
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
  displayEditor(b);
  inline.hidden = false;
  draw();
  inline.focus({ preventScroll: true });
  let pos = b.text.length;
  if (x != null) {
    const a = (-(b.angle || 0) * Math.PI) / 180;
    const px =
      ((x - b.x) * Math.cos(a) - (y - b.y) * Math.sin(a)) / (b.stretchX || 1);
    const py =
      ((x - b.x) * Math.sin(a) + (y - b.y) * Math.cos(a)) / (b.stretchY || 1);
    const row = clamp(
      Math.round(py / r.lh + (r.lines.length - 1) / 2),
      0,
      r.lines.length - 1,
    );
    const start = r.starts[row];
    const line = r.lines[row];
    probe.style.cssText =
      "position:fixed;visibility:hidden;white-space:pre;top:0;left:0;" + r.css;
    probe.innerHTML = markedText(b, line, start);
    const target =
      px -
      ((b.align - 1) * r.tw) / 2 +
      (probe.getBoundingClientRect().width * b.align) / 2;
    let prev = 0;
    pos = start;
    for (let c of line) {
      probe.innerHTML = markedText(
        b,
        line.slice(0, pos - start + c.length),
        start,
      );
      let end = probe.getBoundingClientRect().width;
      if (target < (prev + end) / 2) break;
      pos += c.length;
      prev = end;
    }
  }
  inline.setSelectionRange(pos, pos);
}
inline.onblur = () => {
  textHistory = new WeakMap();
  wordBar.hidden = true;
  beforeEdit = null;
  inline.hidden = true;
  editing = null;

  draw();
  hintOverlap();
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
