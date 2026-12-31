let reshape = false;
function corners([x, y, w, h]) {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}
const vertices = (r) => r.poly || corners(r);
function inPanel(r, x, y) {
  if (!r.poly)
    return x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
  let inside = false;
  r.poly.forEach(([a, b], i) => {
    const [u, v] = r.poly[(i + 1) % r.poly.length];
    if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a)
      inside = !inside;
  });
  return inside;
}
function clipPanel(c, r) {
  c.beginPath();
  if (!r.poly) c.rect(...r);
  else {
    r.poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }
  c.clip();
}
function polygonBounds(poly) {
  const x = poly.map((p) => p[0]),
    y = poly.map((p) => p[1]),
    l = Math.min(...x),
    t = Math.min(...y);
  const r = [l, t, Math.max(...x) - l, Math.max(...y) - t];
  r.poly = poly;
  return r;
}
// Clip against two parallel half planes. Measure the gutter perpendicular to the cut.
function slopeSplit(r, axis, slope, gap, ratio, through) {
  const poly = vertices(r),
    ortho = 1 - axis;
  const score = (p) => p[axis] - slope * p[ortho];
  const values = poly.map(score),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const factor = Math.hypot(1, slope),
    g = Math.min(gap * factor, (hi - lo) / 3);
  const span = hi - lo - g,
    min = Math.min(48 * factor, span / 4);
  const raw = through ? score(through) - lo - g / 2 : ratio * span;
  const first = clamp(raw, min, span - min),
    center = lo + first + g / 2;
  function clip(points, bound, sign) {
    const out = [];
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length],
        u = sign * (score(a) - bound),
        v = sign * (score(b) - bound);
      if (u <= 0) out.push(a);
      if (u * v < 0) out.push(a.map((n, k) => n + ((b[k] - n) * u) / (u - v)));
    });
    return out;
  }
  const a = clip(poly, center - g / 2, 1),
    b = clip(poly, center + g / 2, -1);
  const seam = clip(clip(poly, center - g / 2, -1), center + g / 2, 1);
  const mid = [0, 1].map(
    (k) => seam.reduce((s, p) => s + p[k], 0) / seam.length,
  );
  return {
    axis,
    slope,
    span,
    first,
    min,
    ratio: first / span,
    valid: raw >= min && raw <= span - min,
    a: polygonBounds(a),
    b: polygonBounds(b),
    seam,
    x: mid[0],
    y: mid[1],
    vertical: !!axis,
    h: 0,
  };
}
function slantedCut(d, x, y) {
  const dx = x - d.x,
    dy = y - d.y;
  if (!Number.isFinite(dx) || Math.hypot(dx, dy) < d.threshold) return null;
  const axis = Math.abs(dx) > Math.abs(dy) ? 1 : 0;
  return slopeSplit(d.frame, axis, axis ? dy / dx : dx / dy, pg().gap, 0, [
    x,
    y,
  ]);
}
function masked(r, q) {
  if (!q.mask) return r;
  r.poly = q.mask.map(([u, v]) => [r[0] + u * r[2], r[1] + v * r[3]]);
  return r;
}
function polygonGrips() {
  const out = [];
  rects().forEach((r, j) => {
    const poly = vertices(r);
    poly.forEach(([x, y], i) => {
      const [u, v] = poly[(i + 1) % poly.length];
      out.push({ x, y, i, j, r });
      if (poly.length < 24)
        out.push({
          x: (x + u) / 2,
          y: (y + v) / 2,
          i: i + 1,
          j,
          r,
          insert: true,
        });
    });
  });
  return out;
}
function polygonUI() {
  return polygonGrips()
    .map(
      ({ x, y, insert }) =>
        `<circle cx="${x}" cy="${y}" r="${insert ? 10 : 15}" stroke="#15191e" stroke-width="3" fill="${insert ? "#79daff" : "var(--accent)"}"/>`,
    )
    .join("");
}
function polygonDrag(d, x, y) {
  const { i, j, r } = d.grip;
  const poly = vertices(r).map(([a, b]) => [
    clamp((a - r[0]) / r[2], 0, 1),
    clamp((b - r[1]) / r[3], 0, 1),
  ]);
  poly.splice(i, d.grip.insert ? 0 : 1, [
    clamp((x - r[0]) / r[2], 0, 1),
    clamp((y - r[1]) / r[3], 0, 1),
  ]);
  pg().panels[j].mask = poly;
}
