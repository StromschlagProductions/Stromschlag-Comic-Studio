// Mouse events may arrive several times at the same pixel or jump many pixels.
// Resample in screen space, then store the finished path in image coordinates.
const mouseFirst =
  matchMedia("(pointer: fine)").matches && !navigator.maxTouchPoints;
const mouseStep = 2;

function startMouseInk(d, smooth, hasInk) {
  const scale = 1000 / d.bounds.width / d.transform[2];
  const radius = 2 + Math.round((14 * smooth) / 100);
  const base = hasInk ? document.createElement("canvas") : null;
  if (base) {
    base.width = d.surface.width;
    base.height = d.surface.height;
    base.getContext("2d").drawImage(d.surface, 0, 0);
  }
  d.mouseInk = {
    scale,
    radius,
    base,
    samples: [],
    remaining: mouseStep,
    stable: 0,
  };
  d.stroke.mouseCurve = true;
}

function sampleMouse(m, x, y) {
  if (!m.last) {
    m.samples.push([x, y]);
    m.last = [x, y];
    return;
  }
  const [a, b] = m.last,
    dx = x - a,
    dy = y - b,
    length = Math.hypot(dx, dy);
  if (!length) return;
  let t = m.remaining;
  for (; t <= length; t += mouseStep)
    m.samples.push([a + (t * dx) / length, b + (t * dy) / length]);
  m.remaining = t - length;
  m.last = [x, y];
}

// A symmetric triangular filter doesn't trail the cursor. Narrow the window
// near real turns. Reflect samples around the endpoints so the cursor and the
// stroke coincide without a hook when the button is released.
function mousePoint(samples, i, radius) {
  const last = samples.length - 1;
  const n = Math.min(radius, Math.floor(last / 2));
  const [x, y] = samples[i];
  if (!n || i === 0 || i === last) return [x, y];
  let span = n;
  if (n >= 4 && i >= n && i + n <= last) {
    const [a, b] = samples[i - n],
      [u, v] = samples[i + n];
    const dot = (x - a) * (u - x) + (y - b) * (v - y);
    const length = Math.hypot(x - a, y - b) * Math.hypot(u - x, v - y);
    const cosine = length ? dot / length : 1;
    span = Math.round(2 + (n - 2) * clamp((cosine + 0.08) / 0.75, 0, 1));
  }
  function at(j) {
    if (j >= 0 && j <= last) return samples[j];
    const end = j < 0 ? 0 : last;
    const [ex, ey] = samples[end],
      [px, py] = samples[2 * end - j];
    return [2 * ex - px, 2 * ey - py];
  }
  let sx = x * (span + 1),
    sy = y * (span + 1);
  for (let j = 1; j <= span; j++) {
    const weight = span + 1 - j;
    const left = at(i - j),
      right = at(i + j);
    sx += weight * (left[0] + right[0]);
    sy += weight * (left[1] + right[1]);
  }
  return [sx / (span + 1) ** 2, sy / (span + 1) ** 2];
}

function updateMouseInk(d, e) {
  const { stroke, mouseInk: m, bounds, rect, transform, surface } = d;
  const [X, Y, z] = transform,
    { scale, samples, base, radius } = m;
  const width =
    stroke.points[0]?.[2] ?? (stroke.erase ? rubber.size : pen.size) / z;
  const add = (sample) =>
    sampleMouse(m, sample.clientX - bounds.left, sample.clientY - bounds.top);
  for (const sample of e.getCoalescedEvents?.() || []) add(sample);
  add(e);
  // On release repaint the stroke once without intermediate clip boundaries.
  const before = stroke.points,
    from = e.type === "pointerup" ? 0 : Math.max(0, m.stable - 2);
  // Only the last few points can change as new samples arrive. Include the
  // adjacent quadratic joins in the region restored from the untouched layer.
  const dirty = before.slice(from);
  before.length = m.stable;
  const extra =
    Math.hypot(m.last[0] - samples.at(-1)[0], m.last[1] - samples.at(-1)[1]) >
    0.001;
  if (extra) samples.push(m.last);
  for (let i = m.stable; i < samples.length; i++) {
    const [x, y] = mousePoint(samples, i, radius);
    before.push([x * scale - X / z, y * scale - Y / z, width]);
  }
  if (extra) samples.pop();
  m.stable = samples.length > 2 * radius ? samples.length - radius : 0;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  function include([x, y]) {
    x0 = Math.min(x, x0);
    x1 = Math.max(x, x1);
    y0 = Math.min(y, y0);
    y1 = Math.max(y, y1);
  }
  dirty.forEach(include);
  for (let i = from; i < before.length; i++) include(before[i]);
  const sx = surface.width / rect[2],
    sy = surface.height / rect[3];
  const pad = width * 0.65;
  const left = Math.max(0, Math.floor((X - rect[0] + (x0 - pad) * z) * sx) - 2);
  const top = Math.max(0, Math.floor((Y - rect[1] + (y0 - pad) * z) * sy) - 2);
  const right = Math.min(
    surface.width,
    Math.ceil((X - rect[0] + (x1 + pad) * z) * sx) + 2,
  );
  const bottom = Math.min(
    surface.height,
    Math.ceil((Y - rect[1] + (y1 + pad) * z) * sy) + 2,
  );
  if (left >= right || top >= bottom) return;
  const c = surface.getContext("2d");
  c.save();
  c.beginPath();
  c.rect(left, top, right - left, bottom - top);
  c.clip();
  c.clearRect(left, top, right - left, bottom - top);
  if (base) c.drawImage(base, 0, 0);
  beginInk(c, rect, transform);
  paintSegments(c, stroke, 0);
  c.restore();
  c.restore();
}

// Stroke once, including at partial opacity. Repeated round caps at every
// pointer sample otherwise turn translucent pencil lines into dark beads.
function paintMouseCurve(c, points) {
  if (!points.length) return;
  const [x, y, width] = points[0];
  c.beginPath();
  if (points.length === 1) {
    c.fillStyle = c.strokeStyle;
    c.arc(x, y, width / 2, 0, Math.PI * 2);
    c.fill();
    return;
  }
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  c.moveTo(x, y);
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b] = points[i],
      [u, v] = points[i + 1];
    c.quadraticCurveTo(a, b, (a + u) / 2, (b + v) / 2);
  }
  const last = points.at(-1);
  c.lineTo(last[0], last[1]);
  c.stroke();
}
