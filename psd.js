// One flattened preview plus individually movable pixel layers, in painting order.
async function exportPSD() {
  const index = page,
    sheet = pg(),
    name = doc.name,
    width = 2480,
    height = 3508;
  const scratch = document.createElement("canvas"),
    composite = document.createElement("canvas");
  for (const c of [scratch, composite]) {
    c.width = width;
    c.height = height;
  }
  const ctx = scratch.getContext("2d", { willReadFrequently: true }),
    out = composite.getContext("2d");
  const children = [];
  const progress = document.createElement("p");
  dialog(
    "Photoshop-Datei erstellen",
    "<p>Seite " + (index + 1) + " · 300 ppi</p>",
  );
  modal.append(progress);
  function check() {
    if (!modal.open || !progress.isConnected) throw Error("Abgebrochen");
  }
  function reset() {
    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(width / 1000, 0, 0, height / H, 0, 0);
  }
  function push(title, region = [0, 0, width, height], layer = null) {
    const { visible = true, blend = "normal", opacity = 100 } = layer || {};
    const [left, top, w, h] = region;
    if (visible) {
      out.save();
      out.globalAlpha = opacity / 100;
      out.globalCompositeOperation = blend === "normal" ? "source-over" : blend;
      out.drawImage(scratch, 0, 0);
      out.restore();
    }
    children.push({
      name: title,
      hidden: !visible,
      opacity: opacity / 100,
      blendMode: blend.replace("-", " "),
      left,
      top,
      imageData: ctx.getImageData(left, top, w, h),
    });
  }
  try {
    reset();
    ctx.fillStyle = sheet.paperColor || "#ffffff";
    ctx.fillRect(0, 0, 1000, H);
    push("Papier");
    rects(sheet).forEach((r, j) => {
      const p = sheet.panels[j],
        im = assets[p.img],
        prefix = "Panel " + (j + 1) + " · ";
      const matrix = transform(p, r),
        [x, y, w, h] = r;
      const region = [
        Math.floor((x * width) / 1000),
        Math.floor((y * height) / H),
        Math.ceil((w * width) / 1000) + 2,
        Math.ceil((h * height) / H) + 2,
      ];
      function clipped(fn) {
        reset();
        ctx.save();
        clipPanel(ctx, r);
        fn();
        ctx.restore();
      }
      function artwork(behind) {
        for (const [key, names] of Object.entries(artTracks)) {
          const a = p[key];
          if (!a || a.behind !== behind) continue;
          clipped(() =>
            paintArt(ctx, r, key, { ...a, hidden: false, opacity: 100 }),
          );
          push(prefix + names[a.kind], region, {
            visible: !a.hidden,
            opacity: a.opacity,
          });
        }
      }
      artwork(true);
      if (im) {
        clipped(() => paintPhoto(ctx, im, matrix));
        push(prefix + "Bild", region);
      }
      artwork(false);
      for (const layer of p.layers || [newLayer(0)]) {
        const strokes = p.ink.filter((s) => (s.layer ?? 0) === layer.id);
        if (!strokes.length) continue;
        clipped(() => {
          applyImageMatrix(ctx, matrix);
          ctx.lineCap = "round";
          for (const s of strokes) paintSegments(ctx, s, 0);
        });
        push(prefix + layer.name, region, layer);
      }
    });
    const parts = onSheet(index, () => [
      ["Panelrahmen", panelFrames(true)],
      ["Verbindungen", sheet.items.map(bridge).join("")],
      ...sheet.items.map((b, j) => [
        (b.fx
          ? "Effekt"
          : b.shape === 5
            ? "Caption"
            : b.shape === 4
              ? "Text"
              : "Sprechblase") +
          " · " +
          b.text.slice(0, 30).replace(/\s+/g, " "),
        svgItem({ ...b, hidden: false }, j, true),
        b.font,
        b.hidden,
      ]),
    ]);
    for (const [label, body, font, hidden] of parts) {
      if (!body) continue;
      check();
      progress.textContent = label;
      const svg = $("#vector").cloneNode(false);
      svg.removeAttribute("id");
      svg.setAttribute("width", width);
      svg.setAttribute("height", height);
      svg.innerHTML = body;
      if (font != null) await embedFonts(svg, [font]);
      const img = await decodeVector(svg);
      reset();
      ctx.resetTransform();
      ctx.drawImage(img, 0, 0);
      // Keep only the occupied rectangle of sparse lettering layers.
      const pixels = ctx.getImageData(0, 0, width, height).data;
      let x0 = width,
        y0 = height,
        x1 = -1,
        y1 = -1;
      for (let y = 0, k = 3; y < height; y++)
        for (let x = 0; x < width; x++, k += 4)
          if (pixels[k]) {
            x0 = Math.min(x, x0);
            x1 = Math.max(x, x1);
            y0 = Math.min(y, y0);
            y1 = y;
          }
      if (x1 >= x0)
        push(label, [x0, y0, x1 - x0 + 1, y1 - y0 + 1], { visible: !hidden });
    }
    check();
    const bytes = StudioIO.writePsd({
      width,
      height,
      children,
      canvas: composite,
      imageResources: {
        resolutionInfo: {
          horizontalResolution: 300,
          verticalResolution: 300,
          horizontalResolutionUnit: "PPI",
          verticalResolutionUnit: "PPI",
          widthUnit: "Centimeters",
          heightUnit: "Centimeters",
        },
      },
    });
    const url = URL.createObjectURL(
      new Blob([bytes], { type: "image/vnd.adobe.photoshop" }),
    );
    download(url, name + "-" + (index + 1) + ".psd");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    if (modal.open && progress.isConnected) {
      console.error(e);
      toast("PSD-Export fehlgeschlagen");
    }
  } finally {
    scratch.width = composite.width = 0;
    if (progress.isConnected && modal.open) modal.close();
  }
}
