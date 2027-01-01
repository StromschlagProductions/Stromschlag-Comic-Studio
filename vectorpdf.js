// Convert the studio's own SVG vocabulary to PDF operators in page coordinates.
// Keep photos and painted strokes in the normal raster stream below the paths.
function pdfPath(d) {
  let x = 0,
    y = 0,
    result = "";
  const n = precise;
  const emit = (op, ...args) => {
    result += args.map(n).join(" ") + " " + op + "\n";
  };
  const path = StudioIO.svgpath(d).abs().unshort().unarc();
  if (path.err) throw Error(path.err);
  for (const [cmd, a, b, c, d, e, f] of path.segments) {
    switch (cmd) {
      case "M":
      case "L":
        emit(cmd === "M" ? "m" : "l", (x = a), (y = b));
        break;
      case "H":
        emit("l", (x = a), y);
        break;
      case "V":
        emit("l", x, (y = a));
        break;
      case "C":
        emit("c", a, b, c, d, (x = e), (y = f));
        break;
      case "Q":
        emit(
          "c",
          (x + 2 * a) / 3,
          (y + 2 * b) / 3,
          (c + 2 * a) / 3,
          (d + 2 * b) / 3,
          (x = c),
          (y = d),
        );
        break;
      case "Z":
        result += "h\n";
        break;
      default:
        throw Error(cmd);
    }
  }
  return result;
}
function shapePath(el) {
  const v = (k) => Number(el.getAttribute(k));
  const x = v("x"),
    y = v("y"),
    w = v("width"),
    h = v("height");
  switch (el.localName) {
    case "path":
      return el.getAttribute("d");
    case "polygon":
      return "M" + el.getAttribute("points") + "Z";
    case "line":
      return `M${v("x1")} ${v("y1")}L${v("x2")} ${v("y2")}`;
    case "circle":
    case "ellipse": {
      const a = v("rx") || v("r"),
        b = v("ry") || v("r");
      return `M${v("cx") - a} ${v("cy")}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
    }
    case "rect": {
      const r = Math.min(w / 2, h / 2, v("rx"));
      if (!r) return `M${x} ${y}h${w}v${h}h${-w}Z`;
      const arc = `a${r} ${r} 0 0 1 `;
      return `M${x + r} ${y}h${w - 2 * r}${arc}${r} ${r}v${h - 2 * r}${arc}${-r} ${r}h${2 * r - w}${arc}${-r} ${-r}v${2 * r - h}${arc}${r} ${-r}Z`;
    }
    default:
      throw Error(el.localName);
  }
}
function exportPaths(index, options = {}) {
  const { icc, pureK = true } = options;
  const svg = sheetVector(index, undefined, options);
  svg.style.cssText =
    "position:fixed;left:-2000px;top:0;width:1000px;height:" +
    H +
    "px;visibility:hidden";
  document.body.append(svg);
  let content = "1 j\n",
    resources = "",
    seq = 0;
  const forms = [],
    gradients = [],
    alpha = [];
  const colors = new Map();
  function colorValues(s) {
    if (!colors.has(s)) {
      const values =
        icc && pureK && isPrintBlack(s) ? "0 0 0 1" : pdfComponents(s, icc);
      colors.set(s, values);
    }
    return colors.get(s);
  }
  function walk(el, parent = {}) {
    if (el.localName === "defs") return;
    const get = (k) => el.getAttribute(k);
    const props = { ...parent };
    for (const key of [
      "fill",
      "stroke",
      "stroke-width",
      "stroke-opacity",
      "fill-opacity",
      "paint-order",
    ])
      if (get(key) != null) props[key] = get(key);
    content += "q\n";
    if (get("clip-path")) {
      const id = get("clip-path").slice(5, -1);
      content +=
        pdfPath(svg.querySelector("#" + id + " path").getAttribute("d")) +
        "W* n\n";
    }
    const m = el.transform?.baseVal.consolidate()?.matrix;
    if (m)
      content +=
        [m.a, m.b, m.c, m.d, m.e, m.f].map((v) => +v.toFixed(7)).join(" ") +
        " cm\n";
    if (get("stroke-dasharray") && get("stroke-dasharray") !== "none")
      content += "[" + get("stroke-dasharray") + "] 0 d 1 J\n";
    if (
      el.localName === "g" ||
      el.localName === "svg" ||
      (el.localName === "text" && el.children.length)
    ) {
      // The balloon and its tail overlap. Apply opacity to their combined silhouette once.
      const opacity = +(get("opacity") ?? 1);
      const parentContent = content;
      if (opacity !== 1) content = "";
      for (const child of el.children) walk(child, props);
      if (opacity !== 1) {
        const id = forms.length;
        forms.push(content);
        alpha.push(`/O${id} << /CA ${opacity} /ca ${opacity} >>`);
        content = parentContent + `/O${id} gs /Bubble${id} Do\n`;
      }
    } else if (el.localName === "use") {
      content += `1 0 0 1 ${+get("x")} ${+get("y")} cm\n`;
      walk(svg.querySelector(get("href")), props);
    } else {
      let d = "";
      if (el.localName === "text" || el.localName === "tspan") {
        let b =
          doc.pages[index].items[+el.closest("[data-letter]").dataset.letter];
        if (el.localName === "tspan")
          b = {
            ...b,
            bold: get("font-weight") === "700",
            italic: get("font-style") === "italic",
          };
        if (el.hasAttribute("data-font")) b = { ...b, font: +get("data-font") };
        const font = outlineFont(b);
        if (!font || (b.font < 3 && (b.italic || b.bold)) || requiresShaping(b))
          throw Error(
            "Schriftschnitt oder OpenType-Variante benötigt Browserdruck",
          );
        let j = 0;
        for (const char of el.textContent) {
          if (!hasMappedGlyph(font, char) || char.length > 1)
            throw Error("Zeichen benötigt Browserdruck");
          const p = el.getStartPositionOfChar(j++);
          d += font
            .charToGlyph(char)
            .getPath(p.x, p.y, +get("data-size") || typeStyle(b).size)
            .toPathData(3);
        }
      } else d = shapePath(el);
      if (d) {
        const path = pdfPath(d),
          stroke = props.stroke,
          fill = props.fill || "#000000",
          weight = +(props["stroke-width"] ?? 1);
        if (props["stroke-opacity"] || props["fill-opacity"]) {
          alpha.push(
            `/A${seq} << /CA ${+(props["stroke-opacity"] ?? 1)} /ca ${+(props["fill-opacity"] ?? 1)} >>`,
          );
          content += "/A" + seq++ + " gs\n";
        }
        const line =
          stroke && stroke !== "none" && weight
            ? `${colorValues(stroke)} ${icc ? "K" : "RG"} ${weight} w\n${path}S\n`
            : "";
        if (props["paint-order"] === "stroke") content += line;
        if (fill.startsWith("url(")) {
          const stops = svg.querySelector(fill.slice(4, -1)).children;
          const bounds = el.getBBox();
          gradients.push(
            `/G${seq} << /ShadingType 2 /ColorSpace /${icc ? "DeviceCMYK" : "DeviceRGB"} /Coords [0 ${precise(bounds.y)} 0 ${precise(bounds.y + bounds.height)}] /Function << /FunctionType 2 /Domain [0 1] /C0 [${colorValues(stops[0].getAttribute("stop-color"))}] /C1 [${colorValues(stops[1].getAttribute("stop-color"))}] /N 1 >> /Extend [true true] >>`,
          );
          content += "q\n" + path + "W n /G" + seq++ + " sh Q\n";
        } else if (fill !== "none")
          content +=
            colorValues(fill) +
            (icc ? " k\n" : " rg\n") +
            path +
            (get("fill-rule") === "evenodd" ? "f*" : "f") +
            "\n";
        if (props["paint-order"] !== "stroke") content += line;
      }
    }
    content += "Q\n";
  }
  try {
    walk(svg);
    resources =
      "/Shading << " +
      gradients.join(" ") +
      " >> /ExtGState << " +
      alpha.join(" ") +
      " >>";
    return { content, resources, forms };
  } finally {
    svg.remove();
  }
}
