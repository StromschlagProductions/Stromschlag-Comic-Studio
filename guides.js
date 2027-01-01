// Display preferences belong to the device. Manual lines belong to a page.
// All geometry is in the editor's page coordinates, independent of zoom.
const guidePrefs = {
  grid: false,
  show: false,
  snap: false,
  lock: false,
  step: 10,
  inset: 5,
};
const guideKey = "comic-alignment";
try {
  const prefs = JSON.parse(localStorage.getItem(guideKey));
  for (const key of ["grid", "show", "snap", "lock"])
    guidePrefs[key] = prefs?.[key] === true;
  if (Number.isFinite(prefs?.step)) guidePrefs.step = clamp(prefs.step, 2, 50);
  if (Number.isFinite(prefs?.inset))
    guidePrefs.inset = clamp(prefs.inset, 0, 30);
} catch {}
const guideLimit = (axis) => (axis ? H : 1000);
const guideMM = (n) => Math.round(n * mmUnit * 100) / 100;
function updateGuidance() {
  try {
    localStorage.setItem(guideKey, JSON.stringify(guidePrefs));
  } catch {}
  drawVectors();
}
function toggleGuidance(key) {
  guidePrefs[key] = !guidePrefs[key];
  updateGuidance();
  toast(
    { grid: "Raster", show: "Hilfslinien", snap: "Einrasten" }[key] +
      (guidePrefs[key] ? " an" : " aus"),
  );
}
function guideDialog() {
  const prefs = guidePrefs;
  const toggle = (key, title) =>
    '<label><input id="align-' +
    key +
    '" type="checkbox" ' +
    (prefs[key] ? "checked" : "") +
    ">" +
    title +
    (labelFor(key) ? " (" + labelFor(key) + ")" : "") +
    "</label>";
  const field = (key, min, max, title) =>
    "<label>" +
    title +
    '<input id="align-' +
    key +
    '" type="number" step=".5" min="' +
    min +
    '" max="' +
    max +
    '" value="' +
    prefs[key] +
    '"></label>';
  dialog(
    "Raster & Hilfslinien",
    `<div id="alignment">
    <div class="guideOptions">${toggle("grid", "Raster")}${field("step", 2, 50, "Abstand in mm")}
    ${toggle("show", "Hilfslinien")}${field("inset", 0, 30, "Innenrand in mm")}
    ${toggle("snap", "Einrasten")}${toggle("lock", "Linien sperren")}</div>
    <p>Ziehe Schrift oder Sprechblasen an die Seiten- und Panelmitte, Ränder oder andere Texte. Beim Einrasten zeigen pinke Maßlinien gleiche Abstände zwischen drei Objekten. Drücke Alt erst während des Ziehens, um das Einrasten auszusetzen.</p>
    <h3>Eigene Linien · Seite ${page + 1}</h3>
    <form id="newGuide"><select aria-label="Richtung" id="guideAxis"><option value="0">Vertikal</option><option value="1">Horizontal</option></select>
    <input id="guidePosition" type="number" aria-label="Position in Millimetern" min="0" max="210" step="any" value="105" required>
    <span>mm</span><button class="yellow" aria-label="Linie hinzufügen">${icon("plus")}</button></form>
    <div id="guideList"></div>
    <p>Von links bzw. oben gemessen. Mit dem Auswahlwerkzeug auf einem freien Abschnitt verschieben. Hilfslinien erscheinen nur im Editor.</p>
    <button class="wide yellow" data-act="close">Fertig</button>
    </div>`,
  );
  for (const key of Object.keys(prefs)) {
    const el = $("#align-" + key);
    el.onchange = () => {
      if (el.type === "checkbox") prefs[key] = el.checked;
      else if (Number.isFinite(el.valueAsNumber))
        prefs[key] = clamp(el.valueAsNumber, +el.min, +el.max);
      if (el.type === "number") el.value = prefs[key];
      updateGuidance();
    };
  }
  const axis = $("#guideAxis"),
    position = $("#guidePosition"),
    list = $("#guideList");
  axis.onchange = () => {
    position.max = +axis.value ? 297 : 210;
    position.value = position.max / 2;
  };
  function render() {
    list.innerHTML = (pg().guides || [])
      .map(
        (g, i) =>
          `<div><span>${g.axis ? "Horizontal" : "Vertikal"}</span><input aria-label="Position der Linie ${i + 1}" type="number" value="${guideMM(g.pos)}" min="0" max="${g.axis ? 297 : 210}" step="any"><span>mm</span><button aria-label="Linie ${i + 1} entfernen">${icon("trash-2")}</button></div>`,
      )
      .join("");
    Array.from(list.children).forEach((row, i) => {
      row.querySelector("button").onclick = () => {
        save();
        pg().guides.splice(i, 1);
        render();
        drawVectors();
      };
      row.querySelector("input").onchange = (e) => {
        if (e.target.value && e.target.checkValidity()) {
          save();
          const g = pg().guides[i];
          g.pos = clamp(e.target.valueAsNumber / mmUnit, 0, guideLimit(g.axis));
          drawVectors();
        } else render();
      };
    });
  }
  $("#newGuide").onsubmit = (e) => {
    e.preventDefault();
    if (pg().guides?.length >= 100) {
      position.setCustomValidity("Maximal 100 Hilfslinien pro Seite.");
      position.reportValidity();
      position.setCustomValidity("");
      return;
    }
    const g = {
      axis: +axis.value,
      pos: clamp(position.valueAsNumber / mmUnit, 0, guideLimit(+axis.value)),
    };
    if (
      !pg().guides?.some(
        (old) => old.axis === g.axis && Math.abs(old.pos - g.pos) < 0.001,
      )
    ) {
      save();
      (pg().guides ??= []).push(g);
    }
    prefs.show = $("#align-show").checked = true;
    updateGuidance();
    render();
    list.scrollTop = list.scrollHeight;
  };
  render();
}
function guideHit(x, y, k) {
  if (
    mode !== "Auswahl" ||
    !guidePrefs.show ||
    guidePrefs.lock ||
    !pg().guides ||
    hitLetter(x, y, k) >= 0
  )
    return -1;
  let index = -1,
    best = 6 * k;
  pg().guides.forEach(({ axis, pos }, i) => {
    const dist = Math.abs((axis ? y : x) - pos);
    if (dist < best) {
      best = dist;
      index = i;
    }
  });
  return index;
}
function guideBounds(r, angle = 0) {
  const radians = (angle * Math.PI) / 180,
    c = Math.abs(Math.cos(radians)),
    s = Math.abs(Math.sin(radians));
  return [(r.w * c + r.h * s) / 2, (r.h * c + r.w * s) / 2];
}
function panelTargets(frame, axis) {
  const left = frame[axis],
    right = left + frame[axis + 2],
    mid = (left + right) / 2;
  const gap = guidePrefs.inset / mmUnit;
  return {
    mid,
    edges:
      gap > 0 && gap < frame[axis + 2] / 2
        ? [left, right, left + gap, right - gap]
        : [left, right],
  };
}
// Compare like anchors first. Custom guides and object edges take precedence
// over grid ticks. Tolerance stays constant in screen pixels as zoom changes.
function alignPoint(d, x, y, k, bypass, extent = [0, 0]) {
  d.matches = [];
  if (!guidePrefs.snap || bypass) return [x, y];
  const frames = rects(),
    panel = frames.find((r) => inPanel(r, x, y));
  return [x, y].map((pos, axis) => {
    const size = extent[axis],
      limit = guideLimit(axis);
    let delta = 0,
      best = 5 * k,
      target = null;
    function test(line, offset = 0) {
      const difference = line - pos - offset;
      if (
        Math.abs(difference) >= best ||
        pos + difference < 0 ||
        pos + difference > limit
      )
        return;
      best = Math.abs(difference);
      delta = difference;
      target = line;
    }
    function any(line) {
      test(line);
      if (size) {
        test(line, -size);
        test(line, size);
      }
    }
    if (guidePrefs.show)
      for (const g of pg().guides || []) if (axis === g.axis) any(g.pos);
    for (const frame of [panel, [0, 0, 1000, H]]) {
      if (!frame) continue;
      const { mid, edges } = panelTargets(frame, axis);
      test(mid);
      for (const edge of edges) any(edge);
    }
    boxes.forEach((box, i) => {
      if (
        artworkOnly ||
        pg().items[i].hidden ||
        i === selected ||
        moreSelected.includes(i)
      )
        return;
      const center = axis ? box.y : box.x;
      const half = guideBounds(box, pg().items[i].angle)[axis];
      test(center);
      test(center - half, -size);
      test(center + half, size);
      test(center - half, size);
      test(center + half, -size);
    });
    if (size && d.kind === "move") {
      const match = gapSnap(axis, x, y, extent, 5 * k);
      if (match && Math.abs(match.pos - pos) <= best) {
        d.matches.push(match);
        return match.pos;
      }
    }
    if (target === null && guidePrefs.grid) {
      const step = guidePrefs.step / mmUnit;
      test(Math.round(pos / step) * step);
    }
    if (target !== null) d.matches.push({ axis, pos: target });
    return pos + delta;
  });
}
function alignmentOverlay() {
  const { show, grid, step, inset, snap } = guidePrefs;
  const button = $("#workspaceTools [data-act=guides]");
  button.setAttribute("aria-pressed", show || grid || snap);
  button.title = "Raster & Hilfslinien" + (snap ? " · Einrasten aktiv" : "");
  if (!show && !grid && !drag?.matches?.length) return "";
  let html = '<g data-alignment="" fill="none" pointer-events="none">';
  const line = (axis, pos, color, width = 1) =>
    `<path d="M${axis ? 0 : pos} ${axis ? pos : 0}${axis ? "H1000" : "V" + H}" stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"/>`;
  if (grid) {
    const interval = step / mmUnit;
    let path = "";
    for (let i = interval; i < 1000; i += interval) path += "M" + i + " 0V" + H;
    for (let i = interval; i < H; i += interval) path += "M0 " + i + "H1000";
    html += `<path d="${path}" stroke="#61caff" stroke-opacity=".48" vector-effect="non-scaling-stroke"/>`;
  }
  if (show) {
    html += '<g stroke="#52efce" stroke-opacity=".82" stroke-dasharray="6 5">';
    html += line(0, 500, "#39baee") + line(1, H / 2, "#39baee");
    const a = inset / mmUnit;
    if (a && pg().layout !== 6)
      html += `<rect x="${a}" y="${a}" width="${1000 - 2 * a}" height="${H - 2 * a}" stroke="#39baee" vector-effect="non-scaling-stroke"/>`;
    for (const r of rects()) {
      const [x, y, w, h] = r;
      const points = vertices(r);
      // Restrict the panel marks to the visible polygon.
      const id = "alignClip" + rectClipIndex++;
      html += `<clipPath id="${id}"><polygon points="${points.join(" ")}" fill="#fff"/></clipPath><g clip-path="url(#${id})"><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" vector-effect="non-scaling-stroke"/>`;
      if (a && Math.min(w, h) > 2 * a)
        html += `<rect x="${x + a}" y="${y + a}" width="${w - 2 * a}" height="${h - 2 * a}" vector-effect="non-scaling-stroke"/>`;
      html += "</g>";
    }
    html += "</g>";
    for (const g of pg().guides || [])
      html += line(g.axis, g.pos, "#00bcff", 1.5);
  }
  for (const match of drag?.matches || [])
    html += match.gaps
      ? gapMarks(match)
      : line(match.axis, match.pos, "#ff4db4", 1.65);
  return html + "</g>";
}
let rectClipIndex = 0;

// Compare edge gaps, including the space on either side of the moving box.
// Only neighbors in the same row/column participate.
function gapSnap(axis, x, y, extent, tolerance) {
  const pos = axis ? y : x,
    cross = axis ? x : y,
    half = extent[axis];
  const before = [],
    after = [];
  boxes.forEach((box, i) => {
    if (
      artworkOnly ||
      pg().items[i].hidden ||
      i === selected ||
      moreSelected.includes(i)
    )
      return;
    const size = guideBounds(box, pg().items[i].angle);
    if (
      Math.abs((axis ? box.x : box.y) - cross) >=
      size[1 - axis] + extent[1 - axis]
    )
      return;
    const mid = axis ? box.y : box.x;
    const lo = mid - size[axis],
      hi = mid + size[axis];
    if (hi <= pos - half + tolerance) before.push({ lo, hi });
    else if (lo >= pos + half - tolerance) after.push({ lo, hi });
  });
  before.sort((a, b) => b.hi - a.hi);
  after.sort((a, b) => a.lo - b.lo);
  const [l, ll] = before,
    [r, rr] = after;
  let result;
  function candidate(mid, gaps) {
    const gap = gaps[0][1] - gaps[0][0];
    if (
      gap <= 0 ||
      Math.abs(mid - pos) >= tolerance ||
      mid - half < 0 ||
      mid + half > guideLimit(axis)
    )
      return;
    if ((l && mid - half < l.hi) || (r && mid + half > r.lo)) return;
    tolerance = Math.abs(mid - pos);
    result = { axis, pos: mid, cross, gaps };
  }
  if (l && r) {
    const mid = (l.hi + r.lo) / 2;
    candidate(mid, [
      [l.hi, mid - half],
      [mid + half, r.lo],
    ]);
  }
  if (ll) {
    const end = l.hi + l.lo - ll.hi;
    candidate(end + half, [
      [ll.hi, l.lo],
      [l.hi, end],
    ]);
  }
  if (rr) {
    const start = r.lo - (rr.lo - r.hi);
    candidate(start - half, [
      [start, r.lo],
      [r.hi, rr.lo],
    ]);
  }
  return result;
}
function gapMarks(match) {
  const { axis, cross, gaps } = match;
  const k = 1000 / ($("#paper").getBoundingClientRect().width || 1000);
  return gaps
    .map(([start, end]) => {
      const mid = (start + end) / 2,
        tick = 5 * k;
      const point = (a, b) => (axis ? b + " " + a : a + " " + b);
      const label =
        Number(guideMM(end - start).toFixed(1)).toLocaleString("de-DE") + " mm";
      const x = axis ? cross + 34 * k : mid,
        y = axis ? mid : cross - 15 * k;
      return `<g data-equal-gap=""><path d="M${point(start, cross)}L${point(end, cross)}M${point(start, cross - tick)}L${point(start, cross + tick)}M${point(end, cross - tick)}L${point(end, cross + tick)}" stroke="#ff4db4" stroke-width="1.7" vector-effect="non-scaling-stroke"/><g transform="translate(${x} ${y}) scale(${k})"><rect x="-28" y="-9" width="56" height="18" rx="4" fill="#932861"/><text y="4" text-anchor="middle" fill="white" font-family="DM,sans-serif" font-size="11">${label}</text></g></g>`;
    })
    .join("");
}
// Show the continuation of the tip while aiming at a speaker's mouth.
function tailAim() {
  const b = drag?.kind === "tail2" ? secondTail(item()) : item();
  if (
    !["bend", "bend2", "tail", "tail2"].includes(drag?.kind) ||
    !b ||
    linked(b) ||
    b.tailMode === 2
  )
    return "";
  let { control, ax, ay } = curve(b, boxes[selected]);
  if (b.tailMode === 4) control = curveControls(b, boxes[selected])[1];
  const straight = b.tailMode === 1 || b.shape === 2;
  const dx = b.tx - (straight ? ax : control[0]),
    dy = b.ty - (straight ? ay : control[1]);
  const scale =
    (0.8 * Math.hypot(b.tx - ax, b.ty - ay)) / (Math.hypot(dx, dy) || 1);
  const x = b.tx + dx * scale,
    y = b.ty + dy * scale;
  return `<g data-tail-aim="" pointer-events="none" fill="none" stroke="#ff4db4"><path d="M${b.tx} ${b.ty}L${x} ${y}" stroke-dasharray="5 4" stroke-width="1.7" vector-effect="non-scaling-stroke"/><circle cx="${x}" cy="${y}" r="6" stroke-width="1.5" vector-effect="non-scaling-stroke"/></g>`;
}
