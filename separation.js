// Treat exact black and the two built-in near-black inks as line art.
// Photograph and drawing pixels never participate in the SVG ink mask.
function isPrintBlack(color) {
  return /^#(000000|101012|101014)$/i.test(color);
}

// Render a second SVG with identical glyph positioning, clip paths and opacity.
// White denotes black ink, all other paints knock it out. Keep gradient stops
// out of the solid mask. The source SVG belongs to this print job only.
function blackMask(svg) {
  const mask = svg.cloneNode(true);
  let found = false;
  const paints = "[fill],[stroke],[stop-color]";
  const source = svg.querySelectorAll(paints);
  mask.querySelectorAll(paints).forEach((el, i) => {
    for (const key of ["fill", "stroke", "stop-color"]) {
      const paint = el.getAttribute(key);
      if (!paint || paint === "none" || paint.startsWith("url(")) continue;
      const k = key !== "stop-color" && isPrintBlack(paint);
      if (k) {
        source[i].setAttribute(key, "#000000");
        found = true;
      }
      el.setAttribute(key, k ? "#ffffff" : "#000000");
    }
  });
  return found ? mask : null;
}

async function maskCoverage(mask, svg, scratch) {
  for (const key of ["width", "height", "viewBox"])
    mask.setAttribute(key, svg.getAttribute(key));
  const c = scratch.getContext("2d", { willReadFrequently: true });
  c.resetTransform();
  c.fillStyle = "#000";
  c.fillRect(0, 0, scratch.width, scratch.height);
  c.drawImage(await decodeVector(mask), 0, 0);
  return c.getImageData(0, 0, scratch.width, scratch.height).data;
}

// Unmix antialiasing before ICC conversion, then composite K in plate space.
// Otherwise the edges of a black letter on white would still use four inks.
function printPixels(data, icc, mask) {
  const rgb = new Uint8Array(
    data.buffer,
    data.byteOffset,
    (data.length / 4) * 3,
  );
  for (let a = 0, b = 0; a < data.length; a += 4) {
    const k = mask?.[a] || 0;
    for (let n = 0; n < 3; n++) {
      const v = data[a + n];
      rgb[b++] =
        k && k < 255 ? Math.min(255, Math.round((v * 255) / (255 - k))) : v;
    }
  }
  if (!icc) return rgb;
  const plates = icc.convert(rgb);
  if (mask)
    for (let j = 0; j < mask.length; j += 4) {
      const k = mask[j];
      if (!k) continue;
      const remain = 1 - k / 255;
      for (let n = 0; n < 4; n++)
        plates[j + n] = Math.round(plates[j + n] * remain);
      plates[j + 3] += k;
    }
  return plates;
}

// Extra PDF marks live entirely in the slug, outside the BleedBox.
// Use four inks only on the short registration targets, never for type.
function controlMarks(o, s, pt) {
  const { w, h } = s;
  let content = "q " + (o.icc ? "1 1 1 1 K" : "0 G") + " 0.25 w\n";
  for (const [x, y] of [
    [5, h / 2],
    [w - 5, h / 2],
    [w / 2, 5],
    [w / 2, h - 5],
  ]) {
    content += `${pt(x - 3)} ${pt(y)} m ${pt(x + 3)} ${pt(y)} l ${pt(x)} ${pt(y - 3)} m ${pt(x)} ${pt(y + 3)} l S\n`;
    content += `q ${pt(1)} 0 0 ${pt(1)} ${pt(x)} ${pt(y)} cm .09 w ${pdfPath("M-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z")} S Q\n`;
  }
  const swatches = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [1, 1, 0, 0],
    [0, 1, 1, 0],
    [1, 0, 1, 0],
    ...Array.from({ length: 11 }, (_, i) => [0, 0, 0, i / 10]),
  ];
  for (const [j, ink] of swatches.entries()) {
    const color = o.icc
      ? ink.join(" ") + " k"
      : ink
          .slice(0, 3)
          .map((n) => (1 - n) * (1 - ink[3]))
          .join(" ") + " rg";
    content += `${color} ${pt(13 + j * 4.6)} ${pt(h - 7.2)} ${pt(4.4)} ${pt(4.4)} re f\n`;
  }
  const label = o.format === "jacket" ? "Umschlag" : "S. " + (s.slots[0].i + 1);
  const title = Array.from(doc.name)
    .filter((c) => hasMappedGlyph(fxFonts.get(2), c))
    .slice(0, 46)
    .join("");
  const text = `${title}  /  ${label}  /  ${o.icc ? "CMYK" : "RGB"}  /  ${o.dpi} ppi  /  ${new Date().toISOString().slice(0, 10)}`;
  const size = Math.min(
    2.6,
    (w / 2 - 20) / fxFonts.get(2).getAdvanceWidth(text, 1),
  );
  return content + "Q\n" + pdfLabel(o, text, size, w / 4, 5, pt);
}
