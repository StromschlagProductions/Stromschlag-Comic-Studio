// Coordinates of text handles live in the object's rotated frame.
function turnPoint(x, y, angle) {
  const a = (angle * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}
function fromLetter(b, u, v) {
  const [x, y] = turnPoint(u, v, b.angle || 0);
  return [b.x + x, b.y + y];
}
function textGrip(b, r, x, y, k) {
  if (
    !b ||
    b.locked ||
    b.shape !== 4 ||
    !r ||
    !inline.hidden ||
    moreSelected.length ||
    pickMany ||
    !["Auswahl", "Text", "Effekte", "Sprechblase", "Caption"].includes(mode)
  )
    return;
  const [u, v] = turnPoint(x - b.x, y - b.y, -(b.angle || 0));
  const halfW = r.w / 2 + 9,
    halfH = r.h / 2 + 9;
  const ax = Math.abs(u),
    ay = Math.abs(v),
    sx = Math.sign(u) || 1,
    sy = Math.sign(v) || 1;
  const outer = Math.hypot(ax - halfW, ay - halfH);
  const horizontal = Math.hypot(ax - halfW, v),
    vertical = Math.hypot(u, ay - halfH);
  const nearest = Math.min(outer, horizontal, vertical);
  if (nearest <= Math.min(15 * k, Math.hypot(halfW, halfH) * 0.6)) {
    if (nearest === outer) return { kind: "resize", sx, sy };
    if (nearest === horizontal) return { kind: "resize", sx, sy: 0 };
    return { kind: "resize", sx: 0, sy };
  }
  if (
    Math.hypot(u, v + halfH + 32 * k) < 16 * k ||
    (outer <= 36 * k && (ax > halfW || ay > halfH))
  )
    return { kind: "rotate" };
}
function transformStart(b, box, x, y, k, start) {
  const grip = textGrip(b, box, x, y, k);
  if (!grip) return false;
  start(grip.kind, {
    ...grip,
    rect: box,
    original: { ...b },
    angle0: Math.atan2(y - b.y, x - b.x),
    textTransform: true,
    secondFinger: !!heldTextFinger,
  });
  return true;
}
function transformMove(d, b, x, y, shift) {
  const o = d.original;
  if (d.kind === "rotate") {
    let a =
      (o.angle || 0) +
      ((Math.atan2(y - o.y, x - o.x) - d.angle0) * 180) / Math.PI;
    b.angle =
      Math.round((((a + 540) % 360) - 180) / (shift ? 15 : 1)) *
      (shift ? 15 : 1);
  } else {
    const { sx, sy, rect: r } = d;
    const [u, v] = turnPoint(x - d.x, y - d.y, -(o.angle || 0));
    let fx = 1 + (u * sx) / r.w,
      fy = 1 + (v * sy) / r.h;
    const free = shift || d.secondFinger || !sx || !sy;
    if (!free)
      fx = fy = 1 + (u * sx * r.w + v * sy * r.h) / (r.w * r.w + r.h * r.h);
    const a = o.stretchX || 1,
      c = o.stretchY || 1;
    if (!free)
      fx = fy = clamp(
        fx,
        Math.max(0.05 / a, 0.05 / c),
        Math.min(16 / a, 16 / c),
      );
    b.stretchX = clamp(a * fx, 0.05, 16);
    b.stretchY = clamp(c * fy, 0.05, 16);
    [b.x, b.y] = fromLetter(
      o,
      (sx * r.w * (b.stretchX / a - 1)) / 2,
      (sy * r.h * (b.stretchY / c - 1)) / 2,
    );
  }
  drawVectors();
}
function textRotateHandle(b, r) {
  const k = 1000 / canvas.getBoundingClientRect().width;
  const [x, y] = fromLetter(b, 0, -r.h / 2 - 9);
  return (
    '<g transform="translate(' +
    x +
    " " +
    y +
    ") rotate(" +
    (b.angle || 0) +
    ") scale(" +
    k +
    ')" stroke="#222830" stroke-width="1.6"><path d="M0 -5V-22" stroke="#ffce71"/><circle cy="-32" r="10" fill="#ffce71"/><path d="M4 -29A5 5 0 1 1 4 -35M4 -39V-34H0" fill="none"/></g>'
  );
}
// Only repaint the moving panels at display resolution, at most once per frame.
// The normal high-resolution surface remains intact until release.
const movingPanel = (d) =>
  ["seam", "polygon", "height", "divider"].includes(d?.kind);
function queuePanelDrag(d) {
  if (d.frame) return;
  d.frame = requestAnimationFrame(() => {
    d.frame = 0;
    if (d !== drag) return;
    if (!d.preview) {
      const view = (d.preview = document.createElement("canvas"));
      view.className = "panelMotion";
      view.width = clamp(Math.round(canvas.clientWidth * 1.25), 500, 1150);
      view.height = Math.round((view.width * H) / 1000);
      d.scratch = document.createElement("canvas");
      d.scratch.width = view.width;
      d.scratch.height = view.height;
      canvas.after(view);
    }
    const view = d.preview,
      c = view.getContext("2d"),
      rs = rects();
    c.setTransform(view.width / 1000, 0, 0, view.height / H, 0, 0);
    const old = d.previous;
    const changed = rs.map(
      (r, i) =>
        !old ||
        JSON.stringify(r.poly || r) !== JSON.stringify(old[i].poly || old[i]),
    );
    c.fillStyle = pg().paperColor || "#fff";
    if (!old) c.fillRect(0, 0, 1000, H);
    else {
      c.save();
      c.beginPath();
      changed.forEach((v, i) => {
        if (v)
          for (const [x, y, w, h] of [old[i], rs[i]])
            c.rect(x - 2, y - 2, w + 4, h + 4);
      });
      c.clip();
      c.fillRect(0, 0, 1000, H);
    }
    const intersects = (a, b) =>
      a[0] <= b[0] + b[2] + 3 &&
      b[0] <= a[0] + a[2] + 3 &&
      a[1] <= b[1] + b[3] + 3 &&
      b[1] <= a[1] + a[3] + 3;
    rs.forEach((r, i) => {
      if (
        changed[i] ||
        changed.some(
          (v, j) => v && (intersects(r, old[j]) || intersects(r, rs[j])),
        )
      )
        drawPanel(r, i, false, c, d.scratch);
    });
    if (old) c.restore();
    d.previous = rs;
    const frames = $("#motionFrames"),
      grips = $("#motionGrips");
    if (frames && grips) {
      frames.innerHTML = panelFrames(false);
      grips.innerHTML = dividerUI();
    }
  });
}
function clearPanelPreview(d) {
  if (!d?.preview && !d?.frame) return;
  cancelAnimationFrame(d.frame);
  if (d.preview) {
    d.preview.remove();
    d.preview.width = d.scratch.width = 0;
  }
}
let heldTextFinger = false;
