// Display lettering stays editable. Apply the same warp to outlines, counters and Bézier controls.
icons.burst = [
  ["path", { d: "M10 2l4 5 7-3-3 7 5 4-8 1-3 6-3-6-8 2 5-7-4-5 7 1Z" }],
];
const fxBase = {
  outer: 6,
  rim: "#fff4cc",
  end: "#ff5025",
  gradient: 1,
  depth: 10,
  side: "#a72b23",
  shadow: 12,
  shade: "#24192e",
  arc: 0,
  wave: 0,
  vanish: 0,
  skew: 0,
  burst: 0,
  burstColor: "#f14732",
  rays: 14,
  letters: {},
};
const fxLooks = [
  ["Krach", "#ffe45c", { burst: 36, arc: 9, skew: 12 }],
  [
    "Tempo",
    "#fffced",
    { end: "#ffac28", skew: 17, vanish: -33, side: "#9c2525", rim: "#ffbb29" },
  ],
  [
    "Welle",
    "#d6fcff",
    { end: "#34b5f9", wave: 24, side: "#2447a0", rim: "#ffffff" },
  ],
  [
    "Titel",
    "#fff0a5",
    { arc: 22, depth: 14, side: "#942331", end: "#f39927", outer: 4 },
  ],
  [
    "Glut",
    "#fffbad",
    { end: "#ed3925", side: "#651d36", rim: "#ef5529", skew: -14, wave: 12 },
  ],
  ["Flach", "#ffffff", { gradient: 0, depth: 0, shadow: 0, outer: 0 }],
];
let fxSaved = [],
  fxIndex = 0,
  fxLook = 0;
const fxFonts = new Map();
async function loadOutlineFonts() {
  await Promise.all(
    ["Comic", "Bangers", "DM"].map(async (name, i) => {
      try {
        const response = await fetch("assets/" + name + ".ttf");
        fxFonts.set(i, StudioIO.parse(await response.arrayBuffer()));
      } catch {}
    }),
  );
}
// opentype.js hasChar also accepts glyph 0, the .notdef placeholder.
function hasMappedGlyph(font, char) {
  return font.charToGlyphIndex(char) > 0;
}
function outlineFont(b) {
  if (b.font < 6) return fxFonts.get(b.font);
  const f = facesOf(customFonts[b.font - 6]).find(
    (a) => a.slot === cutIndex(b),
  );
  if (!f) return null;
  if (!fxFonts.has(f)) {
    try {
      fxFonts.set(
        f,
        StudioIO.parse(
          Uint8Array.from(atob(f.src.split(",")[1]), (c) => c.charCodeAt(0))
            .buffer,
        ),
      );
    } catch {
      fxFonts.set(f, null);
    }
  }
  return fxFonts.get(f);
}
function fxStyle(n) {
  const [, color, settings] = fxLooks[n];
  return {
    font: 1,
    bold: false,
    italic: false,
    angle: 0,
    outline: 8,
    border: "#171420",
    color,
    fx: { ...fxBase, ...settings, letters: {} },
  };
}
function validFX(f) {
  if (
    !f ||
    typeof f !== "object" ||
    !f.letters ||
    typeof f.letters !== "object"
  )
    return false;
  for (const [k, v] of Object.entries(fxBase)) {
    if (k === "letters") continue;
    if (
      typeof v === "string"
        ? !/^#[a-f0-9]{6}$/i.test(f[k])
        : !Number.isFinite(f[k]) || Math.abs(f[k]) > 200
    )
      return false;
  }
  return (
    Math.abs(f.vanish) <= 65 &&
    f.depth >= 0 &&
    f.depth <= 36 &&
    f.rays >= 4 &&
    f.rays <= 36 &&
    Number.isInteger(f.rays) &&
    Object.entries(f.letters).every(
      ([i, l]) =>
        /^\d+$/.test(i) &&
        l &&
        ["x", "y", "turn", "scale"].every(
          (k) => Number.isFinite(l[k]) && Math.abs(l[k]) <= 500,
        ),
    )
  );
}
const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("de", { granularity: "grapheme" })
    : null;
function fxChars(text) {
  return segmenter
    ? Array.from(segmenter.segment(text), (s) => s.segment)
    : Array.from(text);
}
const freshLetter = () => ({ x: 0, y: 0, turn: 0, scale: 100 });
const precise = (n) => Math.round(n * 100) / 100;
function calcFX(b, r, width) {
  const f = b.fx,
    size = r.size;
  const slots = b.mix ? mixAssignments(b) : [];
  const bySource = new Map();
  function glyphFace(row) {
    if (!bySource.has(row)) {
      const style = mixFace(b, row);
      const features = Object.entries(profile(style.font)?.features || {});
      bySource.set(row, {
        style,
        type: row ? typeStyle(style) : r,
        font: features.some(([k, v]) => k !== "kern" && v)
          ? null
          : outlineFont(style),
      });
    }
    return bySource.get(row);
  }
  const units = [],
    centers = [];
  let index = 0,
    halfW = 0,
    halfH = 0;
  function bound(x, y) {
    halfW = Math.max(halfW, Math.abs(x));
    halfH = Math.max(halfH, Math.abs(y));
  }
  r.lines.forEach((line, rowIndex) => {
    const start = r.starts[rowIndex];
    const lineWidth = Math.max(1, width(line, start));
    const origin = ((b.align - 1) * (r.tw - lineWidth)) / 2;
    const chars = fxChars(line);
    let prefix = "",
      prev = 0;
    for (const char of chars) {
      if (char.trim() === "") {
        prefix += char;
        prev = width(prefix, start);
        continue;
      }
      const l = f.letters[index] || freshLetter();
      prefix += char;
      const advance = width(prefix, start);
      const at = start + prefix.length - char.length;
      const choice = b.glyphs?.find((g) => g.at === at);
      const pin = choice && pinnedGlyph(b, choice);
      const cx =
        (advance +
          prev -
          lineWidth +
          (at > start ? ((choice?.kern || 0) * size) / 1000 : 0)) /
        2;

      const y0 = (rowIndex - (r.lines.length - 1) / 2) * r.lh;
      const rot = (l.turn * Math.PI) / 180,
        cos = (Math.cos(rot) * l.scale) / 100,
        sin = (Math.sin(rot) * l.scale) / 100;
      function project(u, v) {
        const x = cx + u * cos - v * sin,
          y = y0 + u * sin + v * cos;
        const t = clamp((2 * x) / lineWidth, -1.3, 1.3);
        const z = 1 / (1 - (t * f.vanish) / 140);
        const px =
          origin +
          (lineWidth / 2) * ((t - f.vanish / 140) * z) +
          (x - (t * lineWidth) / 2) -
          (y * f.skew) / 100 +
          l.x;
        const py =
          y * z +
          ((f.arc * (t * t - 1) + f.wave * Math.sin(t * Math.PI)) * size) /
            100 +
          l.y;
        bound(px, py);
        return [precise(px), precise(py)];
      }
      const center = project(0, 0);
      centers.push(center);
      const { style, type, font } = glyphFace(
        slots[start + prefix.length - char.length],
      );
      const glyph = pin?.glyph || font?.charToGlyph(char);
      if (
        pin ||
        (glyph?.index &&
          Array.from(char).length === 1 &&
          !(style.font < 3 && (b.italic || b.bold)))
      ) {
        const glyphSize = pin?.size ?? type.size;
        const offset =
          (-glyph.advanceWidth * glyphSize) /
          (pin?.font || font).unitsPerEm /
          2;
        const path = glyph.getPath(offset, size * 0.34, glyphSize);
        let d = "";
        for (const cmd of path.commands) {
          d += cmd.type;
          for (const suffix of ["1", "2", ""]) {
            const x = cmd["x" + suffix];
            if (x != null) d += project(x, cmd["y" + suffix]).join(" ") + " ";
          }
        }
        units.push(`<path d="${d}"/>`);
      } else {
        const [x, y] = center,
          A = project(1, 0),
          B = project(0, 1);
        const matrix = [A[0] - x, A[1] - y, B[0] - x, B[1] - y, x, y].map(
          precise,
        );
        for (const dx of [-1, 1])
          for (const dy of [-1, 1])
            project((dx * (advance - prev)) / 2, (dy * type.size) / 2);
        units.push(
          `<text data-font="${style.font}" data-size="${type.size}" style="${esc(type.css)}" text-anchor="middle" transform="matrix(${matrix.join(" ")})" y="${size * 0.34}">${esc(char)}</text>`,
        );
      }
      prev = advance;
      index++;
    }
  });
  const extra = (b.outline + 2 * f.outer) / 2 + f.depth + f.shadow;
  halfW = Math.max(halfW, 12) + extra;
  halfH = Math.max(halfH, size * 0.32) + extra;
  let star = "";
  if (f.burst) {
    const rx = halfW + f.burst,
      ry = halfH + f.burst;
    const points = Array.from({ length: 2 * f.rays }, (_, i) => {
      const a = (i * Math.PI) / f.rays,
        k = i % 2 ? 0.71 : 0.95 + 0.05 * Math.sin(i * 12);
      return [
        precise(rx * k * Math.cos(a)),
        precise(ry * k * Math.sin(a)),
      ].join(",");
    });
    star = `<polygon points="${points.join(" ")}" fill="${f.burstColor}" stroke="${b.border}" stroke-width="5"/>`;
    halfW = rx + 3;
    halfH = ry + 3;
  }
  return {
    ...r,
    w: halfW * 2,
    h: halfH * 2,
    units: units.join(""),
    centers,
    star,
  };
}
let fxSerial = 0;
function effectSVG(b, r) {
  const f = b.fx,
    key = "effect" + ++fxSerial,
    id = key + "Ink";
  const stroke = b.outline + 2 * f.outer;
  function layer(x, y, fill, color, w) {
    return `<use href="#${id}" x="${x}" y="${y}" fill="${fill}" stroke="${color}" stroke-width="${w}"/>`;
  }
  let html = `<g transform="translate(${b.x} ${b.y}) rotate(${b.angle || 0}) scale(${b.stretchX || 1} ${b.stretchY || 1})" stroke-linejoin="round"><defs><g id="${id}">${r.units}</g><linearGradient id="${key}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${b.color}"/><stop offset="1" stop-color="${f.end}"/></linearGradient></defs>${r.star}`;
  if (f.shadow)
    html += layer(
      f.shadow + f.depth * 0.6,
      f.shadow + f.depth,
      f.shade,
      f.shade,
      stroke,
    );
  for (let j = f.depth; j > 0; j--)
    html += layer(j * 0.6, j, f.side, f.side, stroke);
  if (f.outer) html += layer(0, 0, f.rim, f.rim, stroke);
  if (b.outline) html += layer(0, 0, b.border, b.border, b.outline);
  return (
    html +
    layer(0, 0, f.gradient ? `url(#${key})` : b.color, "none", 0) +
    "</g>"
  );
}
function fxToolbar(b) {
  let html =
    '<div class="fxLooks">' +
    fxLooks
      .map(([label, c], i) =>
        btn(
          "look:" + i,
          null,
          `<span style="color:${c}">${label}</span>`,
          !b && fxLook === i ? "on" : "border",
        ),
      )
      .join("") +
    "</div>";
  if (!b)
    return group("<label>Stil wählen und auf die Seite tippen</label>" + html);
  return group(
    html +
      row(
        btn("fxSave", "save", "Speichern", "border") +
          btn("fxLoad", "folder-open", "Vorlagen", "border"),
      ),
  );
}
function fxSection(name, body, key) {
  return `<details data-fx-section="${key}"><summary>${name}</summary>${group(body)}</details>`;
}
function fxControls(b) {
  const f = b.fx;
  const slider = (title, k, min, max) =>
    range(title, "fx_" + k, f[k], min, max);
  const ink = (title, k) => color(title, "fx_" + k, f[k]);
  const chars = fxChars(b.text).filter((c) => c.trim());
  fxIndex = clamp(fxIndex, 0, Math.max(0, chars.length - 1));
  const letter = f.letters[fxIndex] || freshLetter();
  return (
    fxSection(
      "Farbverlauf & zweite Kontur",
      row(
        btn(
          "fxToggle:gradient",
          null,
          "Verlauf",
          f.gradient ? "on" : "border",
        ) + ink("Endfarbe", "end"),
      ) +
        ink("Außenfarbe", "rim") +
        slider("Außenstärke", "outer", 0, 22),
      "fill",
    ) +
    fxSection(
      "Tiefe & Schlagschatten",
      ink("Seitenfarbe", "side") +
        slider("Tiefe", "depth", 0, 36) +
        ink("Schattenfarbe", "shade") +
        slider("Versatz", "shadow", 0, 42),
      "depth",
    ) +
    fxSection(
      "Bogen, Welle & Perspektive",
      slider("Bogen", "arc", -90, 90) +
        slider("Welle", "wave", -65, 65) +
        slider("Flucht", "vanish", -65, 65) +
        slider("Neigung", "skew", -70, 70),
      "form",
    ) +
    fxSection(
      "Explosion",
      ink("Farbe", "burstColor") +
        slider("Ausdehnung", "burst", 0, 160) +
        slider("Strahlen", "rays", 5, 36),
      "burst",
    ) +
    fxSection(
      "Einzelne Buchstaben",
      chars.length
        ? '<p>Zeichen auf der Seite ziehen oder hier auswählen.</p><div class="fxLetters">' +
            chars
              .map((c, i) =>
                btn(
                  "glyph:" + i,
                  null,
                  esc(c),
                  fxIndex === i ? "on" : "border",
                ),
              )
              .join("") +
            "</div>" +
            [
              ["Horizontal", "x", -250, 250],
              ["Vertikal", "y", -250, 250],
              ["Drehung", "turn", -180, 180],
              ["Größe (%)", "scale", 25, 250],
            ]
              .map(([t, k, min, max]) =>
                range(t, "glyph_" + k, letter[k], min, max),
              )
              .join("") +
            wide("glyphReset", null, "Zeichen zurücksetzen")
        : "Zuerst Text eingeben.",
      "glyph",
    ) +
    wide("fxOff", "type", "In einfachen Text umwandeln")
  );
}
function refreshFX() {
  const open = [...document.querySelectorAll("aside details[open]")].map(
    (el) => el.dataset.fxSection,
  );
  const top = $("aside").scrollTop;
  panelUI();
  for (const el of document.querySelectorAll("aside details"))
    if (open.includes(el.dataset.fxSection)) el.open = true;
  $("aside").scrollTop = top;
  drawVectors();
}
function effectAction(a, v, b) {
  if (a === "look") {
    fxLook = +v;
    if (b) {
      save();
      const style = fxStyle(+v);
      if (b.fx) {
        style.fx.letters = b.fx.letters;
        for (const k of ["font", "bold", "italic", "angle"])
          style[k] = b[k] ?? style[k];
      }
      Object.assign(b, style);
    }
    refreshFX();
    return true;
  }
  if (a === "fxSave") {
    dialog(
      "Schriftzug speichern",
      '<input id="fxName" maxlength="60" placeholder="Name der Vorlage">' +
        wide("fxStore", "save", "Vorlage speichern", "yellow"),
    );
    $("#fxName").focus();
    return true;
  }
  if (a === "fxStore") {
    const name = $("#fxName").value.trim();
    if (name) {
      const style = {};
      for (const k of [
        "fx",
        "font",
        "size",
        "angle",
        "color",
        "border",
        "outline",
        "bold",
        "italic",
        "tracking",
        "leading",
        "words",
        "width",
        "align",
      ])
        style[k] = structuredClone(b[k] ?? 0);
      style.fx.letters = {};
      fxSaved.push({ name, style });
      persist();
      toast("Vorlage gespeichert");
    }
    return true;
  }
  if (a === "fxLoad" || a === "fxForget") {
    if (a === "fxForget") {
      fxSaved.splice(+v, 1);
      persist();
    }
    dialog(
      "Eigene Vorlagen",
      fxSaved
        .map(({ name }, i) =>
          row(
            btn("fxApply:" + i, null, esc(name), "border") +
              btn("fxForget:" + i, "trash-2", "", "", "Vorlage löschen"),
          ),
        )
        .join("") || "<p>Noch keine Vorlage gespeichert.</p>",
    );
    return true;
  }
  if (
    !["fxApply", "fxToggle", "fxOff", "fxOn", "glyph", "glyphReset"].includes(a)
  )
    return false;
  if (a === "glyph") fxIndex = +v;
  else {
    save();
    if (a === "fxApply") Object.assign(b, structuredClone(fxSaved[+v].style));
    if (a === "fxOn") b.fx = { ...fxBase, letters: {} };
    if (a === "fxToggle") b.fx[v] = 1 - b.fx[v];
    if (a === "fxOff") delete b.fx;
    if (a === "glyphReset") delete b.fx.letters[fxIndex];
  }
  refreshFX();
  return true;
}
function glyphMode() {
  return (
    item()?.fx && inline.hidden && $('aside [data-fx-section="glyph"][open]')
  );
}
function glyphAt(b, r, x, y) {
  const a = (-(b.angle || 0) * Math.PI) / 180;
  const X = (x - b.x) * Math.cos(a) - (y - b.y) * Math.sin(a),
    Y = (x - b.x) * Math.sin(a) + (y - b.y) * Math.cos(a);
  let nearest = -1,
    min = r.size * 0.65;
  r.centers?.forEach(([u, v], i) => {
    const dist = Math.hypot(
      u - X / (b.stretchX || 1),
      v - Y / (b.stretchY || 1),
    );
    if (dist < min) {
      min = dist;
      nearest = i;
    }
  });
  return nearest;
}
function glyphHandles(b, r) {
  const center = r.centers?.[fxIndex];
  if (!center || !glyphMode()) return "";
  return `<g transform="translate(${b.x} ${b.y}) rotate(${b.angle || 0}) scale(${b.stretchX || 1} ${b.stretchY || 1})"><circle cx="${center[0]}" cy="${center[1]}" r="${r.size * 0.44}" fill="#70dfff25" stroke="#71e4ff" stroke-width="3" stroke-dasharray="7 4"/></g>`;
}
function moveGlyph(d, b, dx, dy) {
  const a = (-(b.angle || 0) * Math.PI) / 180;
  const l = (b.fx.letters[fxIndex] ??= freshLetter());
  l.x = clamp(
    Math.round(
      d.left + (dx * Math.cos(a) - dy * Math.sin(a)) / (b.stretchX || 1),
    ),
    -250,
    250,
  );
  l.y = clamp(
    Math.round(
      d.top + (dx * Math.sin(a) + dy * Math.cos(a)) / (b.stretchY || 1),
    ),
    -250,
    250,
  );
  for (const k of ["x", "y"]) {
    const el = $("#glyph_" + k);
    if (el) {
      el.value = l[k];
      el.previousElementSibling.querySelector("output").textContent = el.value;
    }
  }
  drawVectors();
}
