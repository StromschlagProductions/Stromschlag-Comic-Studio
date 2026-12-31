// Recognition is opt-in. Fit in image space, using the current screen scale
// for tolerances. The raw samples remain available until the pointer lifts.
function recognizeInk(p, scale) {
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const start = p[0],
    end = p.at(-1),
    chord = distance(start, end);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    length = 0;
  p.forEach(([x, y], i) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    if (i) length += distance(p[i], p[i - 1]);
  });
  const w = maxX - minX,
    h = maxY - minY,
    size = Math.hypot(w, h);
  if (size < 18 * scale || length > 4.1 * size) return;
  const closed = chord < size * 0.16 && Math.min(w, h) > size * 0.12;
  const tolerance = Math.max(scale * 3, size * 0.045);
  function fit(name, fn) {
    return {
      name,
      points: p.map((q, i) => [...fn(i / (p.length - 1)), ...q.slice(2)]),
    };
  }
  const mix = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  if (closed) {
    const x = (minX + maxX) / 2,
      y = (minY + maxY) / 2;
    const radial = p.map(([u, v]) =>
      Math.hypot((2 * (u - x)) / w, (2 * (v - y)) / h),
    );
    const aspect = Math.min(w, h) / Math.max(w, h);
    const angle = Math.atan2((start[1] - y) / h, (start[0] - x) / w);
    const direction = p.reduce(
      (a, [u, v], i) =>
        i ? a + (p[i - 1][0] - x) * (v - y) - (p[i - 1][1] - y) * (u - x) : 0,
      0,
    );
    if (
      radial.every((r) => Math.abs(r - 1) < 0.22) &&
      Math.abs(direction) > w * h
    ) {
      const round = aspect > 0.93,
        rx = round ? (w + h) / 4 : w / 2,
        ry = round ? rx : h / 2;
      return fit(round ? "Kreis" : "Ellipse", (t) => {
        const a = angle + Math.sign(direction) * t * Math.PI * 2;
        return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
      });
    }
  }
  // Douglas-Peucker with a small depth bound rejects elaborate doodles.
  const vertices = [start];
  function split(i, j, depth) {
    const a = p[i],
      b = p[j],
      dx = b[0] - a[0],
      dy = b[1] - a[1];
    let worst = tolerance,
      index;
    for (let k = i + 1; k < j; k++) {
      const t = clamp(
        ((p[k][0] - a[0]) * dx + (p[k][1] - a[1]) * dy) /
          (dx * dx + dy * dy || 1),
        0,
        1,
      );
      const diff = distance(mix(a, b, t), p[k]);
      if (diff > worst) {
        worst = diff;
        index = k;
      }
    }
    if (!index) {
      vertices.push(b);
      return true;
    }
    return (
      depth < 6 && split(i, index, depth + 1) && split(index, j, depth + 1)
    );
  }
  if (!split(0, p.length - 1, 0)) return;
  if (!closed && vertices.length === 2 && length < chord * 1.35)
    return fit("Gerade", (t) => mix(start, end, t));
  if (!closed && vertices.length >= 4) {
    // Circle through the ends and the middle. Require a consistently small
    // residual and the correct arc length before accepting a curved stroke.
    const mid = p[Math.floor(p.length / 2)];
    const a = mid[0] - start[0],
      b = mid[1] - start[1],
      u = end[0] - start[0],
      v = end[1] - start[1];
    const det = 2 * (a * v - b * u);
    if (Math.abs(det) > size * size * 0.05) {
      const x = start[0] + ((a * a + b * b) * v - chord * chord * b) / det;
      const y = start[1] + (chord * chord * a - (a * a + b * b) * u) / det;
      const radius = distance(start, [x, y]);
      const first = Math.atan2(start[1] - y, start[0] - x);
      let sweep = Math.atan2(end[1] - y, end[0] - x) - first;
      if (sweep * det < 0) sweep += Math.sign(det) * 2 * Math.PI;
      if (
        Math.abs(Math.abs(sweep) * radius - length) < length * 0.15 &&
        p.every(
          (q) => Math.abs(distance(q, [x, y]) - radius) < tolerance * 0.85,
        )
      )
        return fit("Bogen", (t) => [
          x + radius * Math.cos(first + t * sweep),
          y + radius * Math.sin(first + t * sweep),
        ]);
    }
  }
  if (closed) {
    vertices.pop();
    // A closed stroke may begin halfway down an edge.
    const prev = vertices.at(-1),
      next = vertices[1];
    if (
      vertices.length > 3 &&
      distance(prev, start) + distance(start, next) <
        distance(prev, next) + tolerance
    )
      vertices.shift();
    if (vertices.length !== 3 && vertices.length !== 4) return;
    if (
      vertices.length === 4 &&
      vertices.every(
        ([x, y]) =>
          Math.min(x - minX, maxX - x) < tolerance * 1.6 &&
          Math.min(y - minY, maxY - y) < tolerance * 1.6,
      )
    ) {
      for (let i = 0; i < 4; i++) {
        const [x, y] = vertices[i];
        vertices[i] = [
          x - minX < w / 2 ? minX : maxX,
          y - minY < h / 2 ? minY : maxY,
        ];
      }
    }
    vertices.push(vertices[0]);
  }
  if (vertices.length < 3 || vertices.length > 7) return;
  const lengths = vertices.slice(1).map((v, i) => distance(v, vertices[i]));
  const total = lengths.reduce((a, b) => a + b, 0);
  if (Math.min(...lengths) < size * 0.12 || length > total * 1.25) return;
  return fit(
    closed ? (vertices.length === 4 ? "Dreieck" : "Viereck") : "Linienzug",
    (t) => {
      let offset = t * total,
        j = 0;
      while (j < lengths.length - 1 && offset > lengths[j])
        offset -= lengths[j++];
      return mix(vertices[j], vertices[j + 1], offset / lengths[j]);
    },
  );
}
