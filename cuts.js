// Each template slot can hold a split tree. Panel content follows the leaves
// from left to right or top to bottom, including currently hidden template slots.
let cutter = false,
  cutDirection = 0;
function leafCount(node) {
  return node ? leafCount(node.a) + leafCount(node.b) : 1;
}
function validPanelTree(p) {
  if (!p.cuts) return p.panels.length === 6;
  function valid(node, depth) {
    return (
      node === null ||
      (depth < 32 &&
        node &&
        [0, 1].includes(node.axis) &&
        Number.isFinite(node.ratio) &&
        Math.abs(node.slope ?? 0) <= 1 &&
        Number.isFinite(node.slope ?? 0) &&
        node.ratio > 0 &&
        node.ratio < 1 &&
        valid(node.a, depth + 1) &&
        valid(node.b, depth + 1))
    );
  }
  return (
    Array.isArray(p.cuts) &&
    p.cuts.length === 6 &&
    p.cuts.every((n) => valid(n, 0)) &&
    p.cuts.reduce((sum, n) => sum + leafCount(n), 0) === p.panels.length
  );
}
function panelGeometry(p = pg()) {
  const frames = [],
    grips = [],
    leaves = [];
  function walk(rect, parent, key, depth) {
    const node = parent[key];
    if (!node) {
      frames.push(masked(rect, p.panels[frames.length]));
      leaves.push({ parent, key, depth });
      return;
    }
    const { axis, ratio } = node;
    if (node.slope != null || rect.poly) {
      const cut = slopeSplit(rect, axis, node.slope || 0, p.gap, ratio);
      grips.push({ ...cut, node });
      walk(cut.a, node, "a", depth + 1);
      walk(cut.b, node, "b", depth + 1);
      return;
    }
    const length = rect[axis + 2],
      gap = Math.min(p.gap, length / 3);
    const span = length - gap;
    const min = Math.min(48, span / 4);
    const first = clamp(ratio * span, min, span - min);
    const a = rect.slice(),
      b = rect.slice();
    a[axis + 2] = first;
    b[axis] += first + gap;
    b[axis + 2] = span - first;
    grips.push({
      node,
      axis,
      span,
      min,
      first,
      x: rect[0] + (axis === 0 ? first + gap / 2 : rect[2] / 2),
      y: rect[1] + (axis === 1 ? first + gap / 2 : rect[3] / 2),
      vertical: axis === 1,
      h: 0,
    });
    walk(a, node, "a", depth + 1);
    walk(b, node, "b", depth + 1);
  }
  const roots = p.cuts ?? Array(6).fill(null);
  templateRects(p).forEach((r, i) => walk(r, roots, i, 0));
  return { frames, grips, leaves, roots };
}
function rects(p = pg()) {
  return panelGeometry(p).frames;
}
function planCut(d, x, y) {
  if (d.direction === 3) return slantedCut(d, x, y);
  let axis;
  if (d.direction) axis = d.direction === 1 ? 1 : 0;
  else {
    const dx = Math.abs(x - d.x),
      dy = Math.abs(y - d.y);
    if (Math.max(dx, dy) < d.threshold) return null;
    axis = dy > dx ? 0 : 1;
  }
  if (d.frame.poly) return slopeSplit(d.frame, axis, 0, pg().gap, 0, [x, y]);
  const rect = d.frame.slice(),
    gap = pg().gap,
    span = rect[axis + 2] - gap;
  const first = (axis === 0 ? x : y) - rect[axis] - gap / 2;
  const valid = first >= 48 && span - first >= 48;
  rect[axis] += clamp(first, 0, Math.max(0, span));
  rect[axis + 2] = Math.min(gap, rect[axis + 2]);
  return { axis, rect, valid, ratio: first / span };
}
function clearCutHover() {
  if (!drag) $("#vector .cutPreview")?.remove();
}
function cutPreview(cut = drag?.kind === "cut" && drag.cut) {
  if (!cut) return "";
  if (cut.seam)
    return `<polygon class="cutPreview" points="${cut.seam.join(" ")}" fill="${cut.valid ? "var(--accent)" : "#ef5941"}" fill-opacity=".85"/>`;
  const [x, y, w, h] = cut.rect,
    color = cut.valid ? "var(--accent)" : "#ef5941";
  return `<rect class="cutPreview" x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" fill-opacity=".85" stroke="#181c20" stroke-width="3"/>`;
}
function finishCut(d, e) {
  const p = pg(),
    { leaves, roots } = panelGeometry(p);
  const leaf = leaves[d.index];
  const cut = planCut(d, ...point(e));
  if (!cut) return;
  if (!cut.valid || !leaf || leaf.depth >= 32) {
    toast("Ziehe eine Linie mit etwas Abstand zum Panelrand.");
    return;
  }
  save();
  p.cuts = roots;
  leaf.parent[leaf.key] = {
    axis: cut.axis,
    ratio: cut.ratio,
    slope: cut.slope,
    a: null,
    b: null,
  };
  p.panels.splice(d.index + 1, 0, panel());
  pi = d.index;
}
function flipCuts(p, order, axis) {
  const roots = p.cuts ?? Array(6).fill(null);
  let index = 0;
  const offsets = roots.map((n) => {
    const start = index;
    index += leafCount(n);
    return start;
  });
  const ids = [];
  function mirror(node, start) {
    if (!node) {
      ids.push(start);
      return null;
    }
    const second = start + leafCount(node.a);
    if (node.axis === axis)
      return {
        axis,
        ratio: 1 - node.ratio,
        slope: node.slope == null ? undefined : -node.slope,
        a: mirror(node.b, second),
        b: mirror(node.a, start),
      };
    return {
      ...node,
      slope: node.slope == null ? undefined : -node.slope,
      a: mirror(node.a, start),
      b: mirror(node.b, second),
    };
  }
  if (p.cuts)
    p.cuts = [
      ...order.map((i) => mirror(roots[i], offsets[i])),
      ...roots.slice(order.length),
    ];
  else ids.push(...order);
  p.panels = [...ids.map((i) => p.panels[i]), ...p.panels.slice(ids.length)];
  for (const panel of p.panels.slice(0, ids.length)) {
    if (panel.mask)
      panel.mask = panel.mask.map(([u, v]) => (axis ? [u, 1 - v] : [1 - u, v]));
  }
  return ids;
}

// Keep parallel dividers stationary when a neighboring edge moves. A perpendicular
// split shares that edge across both of its children.
function seamDrag(grip, grips) {
  if (grip.seam)
    return (dx, dy) => {
      const delta = grip.axis ? dy - grip.slope * dx : dx - grip.slope * dy;
      grip.node.ratio =
        clamp(grip.first + delta, grip.min, grip.span - grip.min) / grip.span;
    };
  const edges = [];
  const byNode = new Map(grips.map((g) => [g.node, g]));
  function touching(node, side, length) {
    if (!node) return Math.max(0, length - 48);
    if (node.axis !== grip.axis)
      return Math.min(
        touching(node.a, side, length),
        touching(node.b, side, length),
      );
    const child = byNode.get(node);
    edges.push({ child, side });
    return side === 1
      ? touching(node.b, side, child.span - child.first)
      : touching(node.a, side, child.first);
  }
  const low = -touching(grip.node.a, 1, grip.first);
  const high = touching(grip.node.b, -1, grip.span - grip.first);
  return (dx, dy) => {
    const delta = clamp(grip.axis === 0 ? dx : dy, low, high);
    grip.node.ratio = (grip.first + delta) / grip.span;
    for (const { child, side } of edges) {
      child.node.ratio =
        (child.first + (side === 1 ? 0 : -delta)) / (child.span + side * delta);
    }
  };
}
