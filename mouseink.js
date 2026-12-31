// Both mouse and Pencil use screen-space distances, independent of event batching.
// Only the finished geometry, including pressure widths, lives in the comic.
const mouseFirst =
  matchMedia("(pointer: fine)").matches && !navigator.maxTouchPoints;
const inkStep = 2;

function startInkPath(d, settings, pointerType, hasInk) {
  const { stroke, surface, bounds, transform } = d;
  const scale = 1000 / bounds.width / transform[2];
  const base = hasInk ? document.createElement("canvas") : null;
  if (base) {
    base.width = surface.width;
    base.height = surface.height;
    base.getContext("2d").drawImage(surface, 0, 0);
  }
  const brush = stroke.erase
    ? {
        ...settings,
        size: rubber.size,
        pressure: false,
        smooth: 0,
        mouseSmooth: 0,
        taperIn: 0,
        taperOut: 0,
        stabilize: 0,
        filter: 0,
        speed: 0,
        tilt: 0,
        grain: 0,
        hatch: 0,
        pressureAlpha: 0,
        quick: false,
      }
    : { ...settings };
  if (brush.contour && !stroke.erase)
    stroke.outlineInk = {
      width: brush.rim / transform[2],
      extra: brush.outer / transform[2],
      offset: brush.drop / transform[2],
      border: brush.rimColor,
      second: brush.outerColor,
      shadow: brush.dropColor,
    };
  const width = brush.size / transform[2];
  const smooth = pointerType === "mouse" ? brush.mouseSmooth : brush.smooth;
  const radius = 2 + Math.round((14 * smooth) / 100);
  const maxRadius = radius + Math.ceil((12 * brush.stabilize) / 100);
  const taper = (amount) =>
    Math.round((Math.min(100, (6 * width) / scale) * amount) / 100 / inkStep);
  d.path = {
    brush,
    scale,
    radius,
    maxRadius,
    width,
    base,
    samples: [],
    remaining: inkStep,
    stable: 0,
    pen: pointerType === "pen",
    start: taper(brush.taperIn),
    end: taper(brush.taperOut),
  };
  if (pointerType === "mouse") stroke.mouseCurve = true;
  stroke.brushPath = true;
  if (brush.grain) stroke.grain = brush.grain;
  if (brush.hatch) stroke.hatch = brush.hatch;
  if (brush.grain || brush.hatch) stroke.textureScale = 1 / transform[2];
}

function sampleInk(m, sample, bounds) {
  const { brush } = m;
  const [x, y] = guidedSample(
    m,
    sample.clientX - bounds.left,
    sample.clientY - bounds.top,
  );
  const force =
    m.pen && brush.pressure
      ? ((sample.type === "pointerup" ? m.last?.[2] : sample.pressure) ?? 1)
      : 1;
  const tilt = m.pen
    ? Math.min(1, Math.hypot(sample.tiltX || 0, sample.tiltY || 0) / 75)
    : 0;
  const next = [x, y, force, tilt, sample.timeStamp];
  if (!m.last) {
    m.samples.push(next);
    m.last = next;
    return;
  }
  const [a, b] = m.last,
    dx = x - a,
    dy = y - b,
    length = Math.hypot(dx, dy);
  if (!length) return;
  let t = m.remaining;
  for (; t <= length; t += inkStep) {
    m.samples.push(
      next.map((v, k) => m.last[k] + ((v - m.last[k]) * t) / length),
    );
  }
  m.remaining = t - length;
  m.last = next;
}

// A symmetric triangular filter doesn't trail the cursor. Narrow the window
// near real turns. Reflect samples around the endpoints so the cursor and the
// stroke coincide without a hook when the button is released.
function smoothPoint(samples, i, radius, filter, expression) {
  const last = samples.length - 1;
  const n = Math.min(radius, Math.floor(last / 2));
  const [x, y] = samples[i];
  if (!n || i === 0 || i === last) return [x, y];
  let span = n;
  if (n >= 4 && i >= n && i + n <= last) {
    const [a, b] = samples[i - Math.floor(n)],
      [u, v] = samples[i + Math.floor(n)];
    const dot = (x - a) * (u - x) + (y - b) * (v - y);
    const length = Math.hypot(x - a, y - b) * Math.hypot(u - x, v - y);
    const cosine = length ? dot / length : 1;
    const corner = 1 - clamp((cosine + 0.08) / 0.55, 0, 1);
    span = n - (n - 2) * corner * (1 - filter * (1 - expression));
  }
  function at(j) {
    if (j >= 0 && j <= last) return samples[j];
    const end = j < 0 ? 0 : last;
    const [ex, ey] = samples[end],
      [px, py] = samples[2 * end - j];
    return [2 * ex - px, 2 * ey - py];
  }
  let sum = span + 1;
  let sx = x * (span + 1),
    sy = y * (span + 1);
  for (let j = 1; j <= Math.ceil(span); j++) {
    const weight = span + 1 - j;
    const left = at(i - j),
      right = at(i + j);
    sum += 2 * weight;
    sx += weight * (left[0] + right[0]);
    sy += weight * (left[1] + right[1]);
  }
  // A second pass over the local trend suppresses small deviations without
  // feeding unfiltered samples back into an already smoothed curve.
  const fx = sx / sum,
    fy = sy / sum;
  if (!filter) return [fx, fy];
  const across = Math.min(6, i, last - i);
  let u = 0,
    v = 0;
  for (let j = 1; j <= across; j++) {
    const [a, b] = samples[i - j],
      [c, d] = samples[i + j];
    u += a + c;
    v += b + d;
  }
  const wandering = Math.hypot(u / (2 * across) - x, v / (2 * across) - y);
  const correction =
    filter *
    (1 - expression * clamp(wandering / (across * inkStep * 0.4), 0, 1));
  const wide = Math.min(Math.floor(last / 2), Math.floor(span) + 6);
  u = 0;
  v = 0;
  for (let j = 1; j <= wide; j++) {
    const weight = wide + 1 - j;
    const left = at(i - j),
      right = at(i + j);
    u += weight * (left[0] + right[0] - 2 * fx);
    v += weight * (left[1] + right[1] - 2 * fy);
  }
  return [
    fx + (correction * u) / (wide * (wide + 1)),
    fy + (correction * v) / (wide * (wide + 1)),
  ];
}

// Control points at 25%, 50%, 75% of input pressure.
function inkResponse(b, pressure) {
  const p = 4 * clamp(pressure, 0, 1) ** (100 / b.sensitivity);
  const i = Math.min(3, Math.floor(p));
  const curve = [0, b.low, b.mid, b.high, 100];
  return (curve[i] + (curve[i + 1] - curve[i]) * (p - i)) / 100;
}

function inkPoint(m, i, [X, Y, z, a = 1, bx = 0, c = 0, d = 1]) {
  const { brush: b, samples: s, width, scale } = m,
    last = s.length - 1;
  const lo = Math.max(0, i - 3),
    hi = Math.min(last, i + 3);
  const speed = clamp(
    ((hi - lo) * inkStep) / Math.max(1, s[hi][4] - s[lo][4]),
    0,
    1,
  );
  const radius = m.radius + ((12 * b.stabilize) / 100) * speed;
  const [x, y] = smoothPoint(s, i, radius, b.filter / 100, b.expression / 100);
  const pressure =
    (s[Math.max(0, i - 1)][2] + 2 * s[i][2] + s[Math.min(last, i + 1)][2]) / 4;
  const response = inkResponse(b, pressure);
  let w = width * (b.minimum / 100 + (1 - b.minimum / 100) * response);
  w *= 1 + (b.tilt * s[i][3]) / 100;
  w *= 1 - (b.speed * speed) / 100;
  if (last > 1) {
    const ramp = Math.min(
      1,
      m.start ? i / Math.min(m.start, last / 2) : 1,
      m.end ? (last - i) / Math.min(m.end, last / 2) : 1,
    );
    w *= 0.07 + 0.93 * ramp;
  }
  const u = x * scale - X / z,
    v = y * scale - Y / z;
  const point = [a * u + bx * v, c * u + d * v, w];
  if (b.pressureAlpha && b.pressure && m.pen)
    point.push(1 - (b.pressureAlpha * (1 - response)) / 100);
  return point;
}

function updateInkPath(d, e) {
  const { path: m, bounds, stroke } = d;
  for (const sample of e.getCoalescedEvents?.() || [])
    sampleInk(m, sample, bounds);
  sampleInk(m, e, bounds);
  const up = e.type === "pointerup";
  if (m.hold && Math.hypot(m.last[0] - m.hold[0], m.last[1] - m.hold[1]) > 5) {
    clearTimeout(m.timer);
    m.hold = null;
    if (m.snapped) {
      m.snapped = false;
      m.stable = 0;
      delete stroke.shapeName;
    }
  }
  if (m.snapped) return;
  if (!up && m.brush.quick && !m.hold && m.samples.length >= 12) {
    m.hold = m.last;
    m.timer = setTimeout(() => {
      if (!m.hold) return;
      const shape = recognizeInk(stroke.points, m.scale);
      if (!shape) return;
      const old = stroke.points;
      stroke.points = shape.points;
      stroke.shapeName = shape.name;
      m.snapped = true;
      repaintInk(d, old, 0);
      if (d === drag) toast(shape.name + " · Zum Freihandstrich weiterziehen");
    }, 550);
  }
  const { samples, last } = m;
  const from = up ? 0 : Math.max(0, m.stable - 2);
  const old = stroke.points.slice(from);
  stroke.points.length = m.stable;
  const extra =
    Math.hypot(last[0] - samples.at(-1)[0], last[1] - samples.at(-1)[1]) >
    0.001;
  if (extra) samples.push(last);
  for (let i = m.stable; i < samples.length; i++)
    stroke.points.push(inkPoint(m, i, d.transform));
  if (extra) samples.pop();
  const windowSize = Math.max(m.maxRadius + 6, m.start, m.end);
  m.stable =
    samples.length > 2 * windowSize + 1 ? samples.length - windowSize - 1 : 0;
  repaintInk(d, old, from);
}

function releaseInkPath(d) {
  const m = d.path;
  clearTimeout(m.timer);
  m.hold = null;
  if (m.base) m.base.width = 0;
  if (m.source) m.source.canvas.width = 0;
  if (m.selection) m.selection.width = 0;
  if (m.layerMask) m.layerMask.width = 0;
}

// Restore the dirty rectangle from before this stroke, including under overlaps.
function repaintInk(d, dirty, from) {
  const { stroke, path: m, rect, transform, surface } = d;
  const { base, width, brush } = m;
  const [X, Y, z, a, b, cx, cy] = transform,
    before = stroke.points;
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
  const edge = stroke.outlineInk;
  const pad =
    width * 0.65 * (1 + brush.tilt / 100) +
    (edge ? edge.width + edge.extra + edge.offset : 0);
  // Project the dirty rectangle back into panel coordinates for partial redraws.
  const u = (x0 + x1) / 2,
    v = (y0 + y1) / 2,
    ex = (x1 - x0) / 2 + pad,
    ey = (y1 - y0) / 2 + pad;
  const centerX = X - rect[0] + z * (a * u + cx * v),
    centerY = Y - rect[1] + z * (b * u + cy * v);
  const halfW = z * (Math.abs(a) * ex + Math.abs(cx) * ey),
    halfH = z * (Math.abs(b) * ex + Math.abs(cy) * ey);
  const left = Math.max(0, Math.floor((centerX - halfW) * sx) - 2);
  const top = Math.max(0, Math.floor((centerY - halfH) * sy) - 2);
  const right = Math.min(surface.width, Math.ceil((centerX + halfW) * sx) + 2);
  const bottom = Math.min(
    surface.height,
    Math.ceil((centerY + halfH) * sy) + 2,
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
  // Limit pressure and texture work to segments touching the restored area.
  // Include older segments when the path intersects itself.
  const margin = 2 * pad + 4 / (z * Math.min(sx, sy));
  renderInkStroke(
    c,
    stroke,
    rect,
    transform,
    from ? [x0 - margin, y0 - margin, x1 + margin, y1 + margin] : null,
    m,
    [left, top, right - left, bottom - top],
  );
  if (m.layerMask) applyStencil(c, m.layerMask);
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

// A repeatable tile anchored to the image keeps grain and hatching aligned
// across redraws, zoom levels, page thumbnails and exports.
const inkTiles = new Map();
function inkTexture(c, s) {
  const key = [s.color, s.grain, s.hatch].join();
  let tile = inkTiles.get(key);
  if (!tile) {
    tile = document.createElement("canvas");
    tile.width = tile.height = 64;
    const g = tile.getContext("2d");
    g.fillStyle = s.color;
    g.fillRect(0, 0, 64, 64);
    const pixels = g.getImageData(0, 0, 64, 64);
    let seed = 71;
    for (let i = 0; i < 4096; i++) {
      seed = (seed * 16807) % 2147483647;
      const x = i % 64,
        y = i >> 6;
      const hatch =
        s.hatch && (x + y) % 8 >= 2 && !(s.hatch === 2 && (x - y + 64) % 8 < 2);
      pixels.data[i * 4 + 3] = hatch
        ? 0
        : 255 * (1 - (((s.grain || 0) / 100) * seed) / 2147483647);
    }
    g.putImageData(pixels, 0, 0);
    if (inkTiles.size >= 16) inkTiles.delete(inkTiles.keys().next().value);
    inkTiles.set(key, tile);
  }
  const pattern = c.createPattern(tile, "repeat");
  pattern.setTransform(new DOMMatrix().scale(s.textureScale));
  return pattern;
}

// Fill the union in a single pass so translucent strokes have no dark joints.
// Each disc and connecting trapezoid winds clockwise, even at a reversal.
function paintBrushPath(c, s, region) {
  const { points: p } = s;
  if (!p.length) return;
  if (s.grain || s.hatch) c.strokeStyle = inkTexture(c, s);
  const shaded = p[0].length > 3;
  if (!shaded && s.brush !== 3 && p.every((q) => q[2] === p[0][2]))
    return paintMouseCurve(c, p);
  c.fillStyle = c.strokeStyle;
  const angle = ((s.nib ?? 40) * Math.PI) / 180;
  const opacity = c.globalAlpha;
  // Nested masks apply only the additional opacity needed at each pressure level.
  const levels = shaded ? 12 : 1;
  const visible = [];
  if (region) {
    const [left, top, right, bottom] = region;
    for (let i = 0; i < p.length; i++) {
      const [x, y] = p[i],
        [a, b] = p[i ? i - 1 : 0];
      if (
        Math.max(a, x) >= left &&
        Math.min(a, x) <= right &&
        Math.max(b, y) >= top &&
        Math.min(b, y) <= bottom
      )
        visible.push(i);
    }
  }
  for (let level = 1; level <= levels; level++) {
    c.globalAlpha = opacity / (levels - opacity * (level - 1));
    c.beginPath();
    for (let n = 0; n < (region ? visible.length : p.length); n++) {
      const i = region ? visible[n] : n;
      const [x, y, w, alpha = 1] = p[i];
      if (alpha * levels + 0.5 < level) continue;
      const [a, b, v] = p[i ? i - 1 : 0];
      let dx = y - b,
        dy = a - x;
      const length = Math.hypot(dx, dy);
      const flat = s.brush === 3;
      if (flat) {
        const sign = dx * Math.cos(angle) + dy * Math.sin(angle) < 0 ? -1 : 1;
        dx = sign * Math.cos(angle);
        dy = sign * Math.sin(angle);
      } else {
        c.moveTo(x + w / 2, y);
        c.arc(x, y, w / 2, 0, 2 * Math.PI);
        if (!length) continue;
        dx /= length;
        dy /= length;
      }
      const u = (dx * v) / 2,
        t = (dy * v) / 2,
        j = (dx * w) / 2,
        k = (dy * w) / 2;
      c.moveTo(a + u, b + t);
      c.lineTo(x + j, y + k);
      c.lineTo(x - j, y - k);
      c.lineTo(a - u, b - t);
      c.closePath();
      if (flat) {
        // Give a nib dragged along its own axis a thin but visible edge.
        const r = w * 0.075;
        c.moveTo(x + j + dy * r, y + k - dx * r);
        c.lineTo(x + j - dy * r, y + k + dx * r);
        c.lineTo(x - j - dy * r, y - k + dx * r);
        c.lineTo(x - j + dy * r, y - k - dx * r);
        c.closePath();
      }
    }
    c.fill();
  }
  c.globalAlpha = opacity;
}
