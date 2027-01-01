// SVG geometry is shared by the page, the style swatches and both export paths.
const frameStyles = ["Glatt", "Doppelstrich", "Verlauf", "Ausgefranst"];

function frameControls(p) {
  return (
    range("Rahmenstärke", "frameWidth", p.frameWidth ?? 6, 0, 20, " px") +
    '<div class="frameStyles">' +
    frameStyles
      .map((label, style) =>
        btn(
          "frameStyle:" + style,
          null,
          '<svg aria-hidden="true" viewBox="0 0 94 16">' +
            frameSVG([-10, 8, 114, 50], style, 7, "currentColor", 0) +
            "</svg>" +
            label,
          "border" + (style === (p.frameStyle ?? 0) ? " on" : ""),
          label,
        ),
      )
      .join("") +
    "</div>"
  );
}

function frameSVG(r, style, weight, color, index) {
  const [x, y, w, h] = r;
  if (!weight) return "";
  const rect = (stroke, thickness, opacity = 1) =>
    r.poly
      ? `<polygon points="${r.poly.join(" ")}" stroke-linejoin="round" fill="none" stroke="${stroke}" stroke-width="${thickness}" stroke-opacity="${opacity}"/>`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${stroke}" stroke-width="${thickness}" stroke-opacity="${opacity}"/>`;
  if (style === 1)
    return (
      rect(color, weight) +
      rect(
        color === "currentColor" ? "#191d23" : (pg().paperColor ?? "#ffffff"),
        weight * 0.36,
      )
    );
  if (style === 2) {
    // Layer translucent strokes so the fade remains vector-based in print.
    let result = "";
    for (let i = 12; i > 0; i--)
      result += rect(color, (weight * i) / 12, 0.05 + 0.34 * (1 - i / 12));
    return result;
  }
  if (style === 3) {
    // Stable irregular contours on either side of the panel edge.
    let seed = (index + 1) * 193;
    function jitter() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function contour(sign) {
      const size = Math.min(weight, w * 0.45, h * 0.45);
      const corners = r.poly || [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];
      let path = "";
      corners.forEach(([a, b], i) => {
        const [c, d] = corners[(i + 1) % corners.length];
        const length = Math.hypot(c - a, d - b);
        if (!length) return;
        const steps = Math.max(2, Math.ceil(length / 3));
        for (let j = 0; j < steps; j++) {
          const t = j / steps;
          const amount =
            j === 0 ? 0 : sign * size * (0.14 + 0.68 * jitter() ** 2);
          const px = a + (c - a) * t + ((d - b) / length) * amount;
          const py = b + (d - b) * t - ((c - a) / length) * amount;
          path += (path ? "L" : "M") + px.toFixed(2) + " " + py.toFixed(2);
        }
      });
      return path + "Z";
    }
    return `<path fill="${color}" fill-rule="evenodd" d="${contour(1)}${contour(-1)}"/>`;
  }
  return rect(color, weight);
}

function panelFrames(clean, frames = rects()) {
  const { frameWidth = 6, frameStyle = 0 } = pg();
  return frames
    .map((r, i) => {
      const selected = !clean && (mode === "Bilder" || mode === artMode) && pi === i;
      return (
        frameSVG(r, frameStyle, frameWidth, pg().frameColor ?? "#101014", i) +
        (selected ? frameSVG(r, 0, 3, "var(--accent)", i) : "")
      );
    })
    .join("");
}
