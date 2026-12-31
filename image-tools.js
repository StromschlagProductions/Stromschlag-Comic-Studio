// Orthogonal orientation shared by the image and its ink. The first three
// numbers remain the image origin and uniform scale in page units.
function transform(p, [x, y, w, h]) {
  const im = assets[p.img];
  const [, , iw, ih] = im?.crop || [0, 0, w, h];
  const theta = ((p.rotation || 0) * Math.PI) / 180;
  const cos = +Math.cos(theta).toFixed(12),
    sin = +Math.sin(theta).toFixed(12);
  const sx = p.mirrorX ? -1 : 1,
    sy = p.mirrorY ? -1 : 1;
  const a = sx * cos,
    b = sy * sin,
    c = -sx * sin,
    d = sy * cos;
  // Project the panel onto the image axes for fill. For contain, project the
  // image onto the page axes instead. This also covers non-right angles.
  const spanU = Math.abs(a) * w + Math.abs(b) * h;
  const spanV = Math.abs(c) * w + Math.abs(d) * h;
  const fit =
    p.fit === 2
      ? 1
      : p.fit === 1
        ? Math.min(
            w / (Math.abs(a) * iw + Math.abs(c) * ih),
            h / (Math.abs(b) * iw + Math.abs(d) * ih),
          )
        : Math.max(spanU / iw, spanV / ih);
  const z = (fit * p.scale) / 100;
  let u = a * p.dx + b * p.dy,
    v = c * p.dx + d * p.dy;
  if (im && !p.fit) {
    const du = Math.max(0, (iw * z - spanU) / 2),
      dv = Math.max(0, (ih * z - spanV) / 2);
    u = clamp(u, -du, du);
    v = clamp(v, -dv, dv);
  }
  u -= (iw * z) / 2;
  v -= (ih * z) / 2;
  return [x + w / 2 + a * u + c * v, y + h / 2 + b * u + d * v, z, a, b, c, d];
}

function applyImageMatrix(ctx, [x, y, z, a, b, c, d]) {
  ctx.transform(a * z, b * z, c * z, d * z, x, y);
}
function paintPhoto(ctx, im, matrix) {
  ctx.save();
  applyImageMatrix(ctx, matrix);
  ctx.drawImage(im.image, ...im.crop, 0, 0, im.crop[2], im.crop[3]);
  ctx.restore();
}
function panStart(p, r) {
  const [x, y, z, a, b, c, d] = transform(p, r),
    [, , w, h] = assets[p.img].crop;
  return {
    dx: x + (z * (a * w + c * h)) / 2 - r[0] - r[2] / 2,
    dy: y + (z * (b * w + d * h)) / 2 - r[1] - r[3] / 2,
  };
}

function imageTools(p) {
  const lock = wide(
    "imageLock",
    p.locked ? "check" : null,
    p.locked ? "Bild entsperren" : "Bild sperren",
    p.locked ? "on border" : "border",
  );
  if (p.locked)
    return group(
      lock +
        "<p>Das Bild ist gesperrt. Du kannst weiterhin auf den Ebenen darüber zeichnen.</p>",
    );
  return group(
    row(
      btn("turn:-90", null, "↶ 90°", "border", "Nach links drehen") +
        btn("turn:90", null, "↷ 90°", "border", "Nach rechts drehen"),
    ) +
      range("Drehung", "rotation", p.rotation || 0, -180, 180, "°") +
      "<label>Spiegeln</label>" +
      row(
        btn(
          "mirror:X",
          null,
          "↔ Horizontal",
          p.mirrorX ? "border on" : "border",
        ) +
          btn(
            "mirror:Y",
            null,
            "↕ Vertikal",
            p.mirrorY ? "border on" : "border",
          ),
      ) +
      (rects().length > 1 ? wide("imageSwap", "copy", "Bild tauschen …") : "") +
      lock +
      "<p>Die Zeichenebenen folgen dem Bild. Texte und Rahmen bleiben an ihrer Position.</p>",
  );
}

function imageAction(action, value, p) {
  if (
    !["turn", "mirror", "imageLock", "imageSwap", "imageTarget"].includes(
      action,
    )
  )
    return false;
  if (!p?.img || (p.locked && action !== "imageLock")) return true;
  if (action === "imageSwap") {
    const choices = rects()
      .map((r, i) => {
        const other = pg().panels[i];
        if (i === pi || other.locked) return "";
        return wide(
          "imageTarget:" + i,
          other.img ? "image" : "square-dashed",
          "Panel " +
            (i + 1) +
            (other.img ? "" : other.ink.length ? " · Zeichnung" : " · leer"),
        );
      })
      .join("");
    dialog(
      "Bild tauschen",
      "<p>Bild und Zeichenebenen aus Panel " +
        (pi + 1) +
        " mit dem gewählten Panel tauschen. Rahmen und Texte bleiben stehen.</p>" +
        (choices || "<p>Alle anderen Bilder sind gesperrt.</p>"),
    );
    return true;
  }
  if (action === "imageTarget") {
    const panels = pg().panels,
      other = panels[+value];
    if (!other || other.locked || other === p) return true;
    save();
    const { mask: maskA, ...artA } = p,
      { mask: maskB, ...artB } = other;
    panels[pi] = { ...artB, mask: maskA };
    panels[+value] = { ...artA, mask: maskB };
    pi = +value;
  } else {
    save();
    if (action === "imageLock") p.locked = !p.locked;
    if (action === "turn") {
      const delta = +value;
      const sign = !!p.mirrorX === !!p.mirrorY ? 1 : -1;
      p.rotation = (((p.rotation || 0) + sign * delta + 540) % 360) - 180;
      [p.dx, p.dy] = delta > 0 ? [-p.dy, p.dx] : [p.dy, -p.dx];
    }
    if (action === "mirror") {
      const k = "mirror" + value;
      p[k] = !p[k];
      if (value === "X") p.dx = -p.dx;
      else p.dy = -p.dy;
    }
  }
  ui();
  return true;
}
