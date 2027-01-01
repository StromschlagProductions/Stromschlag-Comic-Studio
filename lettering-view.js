// Display-only route. Group nearly level dialogue by panel row before x,
// using the balloon tops rather than the layer order.
let showReadingPath = false;
// Prefer the top center. Keep the whole badge on the page and clear of
// visible lettering and earlier badges, including those in adjacent panels.
function readingMarker(box, obstacles, placed) {
  const { x, y, dx, dy } = box;
  const gap = 22; // radius 19 plus outline and breathing room
  let best, leastOverlap = Infinity;
  for (const offset of [0, -0.65, 0.65, -1, 1]) {
    const candidates = [
      [x + offset * dx, y - dy - gap],
      [x - dx - gap, y + offset * dy],
      [x + dx + gap, y + offset * dy],
      [x + offset * dx, y + dy + gap],
    ];
    for (const [cx, cy] of candidates) {
      const px = clamp(cx, gap, 1000 - gap);
      const py = clamp(cy, gap, H - gap);
      let overlap = 0;
      for (const r of obstacles) {
        const u = Math.max(0, Math.abs(px - r.x) - r.dx);
        const v = Math.max(0, Math.abs(py - r.y) - r.dy);
        overlap += Math.max(0, gap * gap - u * u - v * v);
      }
      for (const [mx, my] of placed)
        overlap += Math.max(0, (2 * gap) ** 2 - (px - mx) ** 2 - (py - my) ** 2);
      if (overlap < 0.001) return [px, py];
      // On very crowded pages all nearby positions may be occupied.
      if (overlap < leastOverlap) {
        best = [px, py];
        leastOverlap = overlap;
      }
    }
  }
  return best;
}
function readingPath(items, layouts) {
  if (!showReadingPath || artworkOnly || !inline.hidden) return null;
  const panels = rects();
  const buckets = new Map();
  const obstacles = [];
  items.forEach((b, i) => {
    if (b.hidden) return;
    const r = layouts[i];
    const [dx, dy] = guideBounds(r, b.angle);
    const edge = (b.outline || 0) / 2;
    const box = { x: r.x, y: r.y, dx: dx + edge, dy: dy + edge };
    obstacles.push(box);
    if (b.shape === 4) return;
    let panel = panels.findIndex((frame) => inPanel(frame, r.x, r.y));
    if (panel < 0) {
      // A caption may sit in a gutter. Use the nearest panel.
      let best = Infinity;
      panels.forEach(([x, y, w, h], j) => {
        const distance = Math.hypot(
          r.x - clamp(r.x, x, x + w),
          r.y - clamp(r.y, y, y + h),
        );
        if (distance < best) {
          best = distance;
          panel = j;
        }
      });
    }
    if (!buckets.has(panel)) buckets.set(panel, []);
    buckets.get(panel).push({
      x: r.x,
      y: r.y - r.h / 2,
      h: r.h,
      caption: b.shape === 5,
      box,
    });
  });
  const points = [];
  for (const key of [...buckets.keys()].sort((a, b) => a - b)) {
    const rowList = [];
    for (const entry of buckets.get(key).sort((a, b) => a.y - b.y)) {
      const row = rowList.at(-1),
        first = row?.[0];
      // A short opening caption can sit slightly below a tall balloon.
      // Compare its top to the balloon's midline, regardless of caption height.
      const openingCaption =
        rowList.length === 1 &&
        entry.caption &&
        !first.caption &&
        entry.x < first.x &&
        entry.y <= first.y + first.h / 2;
      if (
        openingCaption ||
        (first && entry.y - first.y < 0.45 * Math.min(entry.h, first.h))
      )
        row.push(entry);
      else rowList.push([entry]);
    }
    for (const row of rowList) points.push(...row.sort((a, b) => a.x - b.x));
  }
  if (!points.length) return null;
  const positions = [];
  for (const { box } of points)
    positions.push(readingMarker(box, obstacles, positions));
  const line = positions.join(" ");
  return {
    line: `<g data-reading-line="" opacity="0.5" pointer-events="none" fill="none" stroke-linejoin="round">
      <polyline points="${line}" stroke="#181c24" stroke-width="6"/>
      <polyline points="${line}" stroke="#ffc467" stroke-width="3.5" stroke-dasharray="11 6"/>
    </g>`,
    markers: `<g data-reading-path="" pointer-events="none">
    ${positions.map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle r="19" fill="#171c24" stroke="#ffc467" stroke-width="3"/><text fill="#fff" text-anchor="middle" font-family="DM" font-weight="700" font-size="22" y="7">${i + 1}</text></g>`).join("")}</g>`,
  };
}
function toggleReadingPath() {
  showReadingPath = !showReadingPath;
  const button = $('#menus [data-act="readingPath"]');
  button.setAttribute("aria-pressed", showReadingPath);
  button.classList.toggle("on", showReadingPath);
  button.textContent = showReadingPath
    ? "Lesereihenfolge ausblenden"
    : "Lesereihenfolge anzeigen";
  drawVectors();
  toast(
    showReadingPath
      ? "Lesereihenfolge · Vorschlag nach Panel und Position"
      : "Lesereihenfolge ausgeblendet",
  );
}

// Compare visible capital heights, including each family's saved scale.
// Adjust only the individual object's point size, never the global profile.
function matchLetterSize(from, to, cache = new Map()) {
  const height = (b) => {
    const key = [b.font, !!b.bold, !!b.italic].join("/");
    if (!cache.has(key)) cache.set(key, capHeight(b));
    return cache.get(key);
  };
  if (from.font === to.font) return;
  to.size =
    clamp(
      Math.round(((from.size * height(from)) / height(to)) * pt * 100) / 100,
      5,
      120,
    ) / pt;
}
function compareLettering() {
  const entries = pg().items;
  const selectedIds = new Set(selectionIndices());
  const eligible = (b) => b.shape < 4 && editableObject(b);
  const hasSelection = entries.some(
    (b, i) => eligible(b) && selectedIds.has(i),
  );
  if (!entries.some(eligible))
    return toast("Auf dieser Seite gibt es keine bearbeitbaren Sprechblasen.");
  const presets = [...looks, ...Object.entries(styles)].filter(
    ([, s]) => (s.shape ?? 0) < 4,
  );
  const options = fontIdsInOrder()
    .map((id) => `<option value="${id}">${esc(fonts[id])}</option>`)
    .join("");
  dialog(
    "Lettering vergleichen · Seite " + (page + 1),
    `<div id="letterCompare">
    <div class="compareSettings">
    <div class="compareFamily"><label for="compareFont">Schrift</label><div class="fontChoices"><button id="comparePrev" aria-label="Vorherige Schrift">${icon("chevron-left")}</button><select id="compareFont"><option value="">Wie bisher</option>${options}</select><button id="compareNext" aria-label="Nächste Schrift">${icon("chevron-right")}</button></div></div>
    <label>Blasenstil<select id="compareStyle"><option value="">Wie bisher</option>${presets.map(([name], i) => `<option value="${i}">${esc(name)}</option>`).join("")}</select></label>
    <label>Umfang<select id="compareScope"><option value="all">Alle Sprechblasen</option>${hasSelection ? '<option value="selection">Auswahl</option>' : ""}</select></label>
    </div>
    <div class="compareActions"><label><input id="compareHeight" type="checkbox" checked> Buchstabenhöhe angleichen</label>
    <label>Zoom <select id="compareZoom"><option value="1">Ganze Seite</option><option value="1.5">150 %</option><option value="2">200 %</option><option value="3">300 %</option><option value="5">500 %</option></select></label></div>
    <div class="comparePages">${["Original", "Vorschlag"].map((name, i) => `<section><strong>${name}</strong><div class="comparePort" tabindex="0" aria-label="${name}"><div class="compareSheet"><canvas></canvas></div></div></section>`).join("")}</div>
    <div class="compareActions"><small id="compareNote" role="status"></small><button class="yellow" id="compareApply" disabled>Übernehmen</button></div>
  </div>`,
  );
  const root = $("#letterCompare"),
    font = $("#compareFont"),
    style = $("#compareStyle"),
    apply = $("#compareApply");
  const ports = [...root.querySelectorAll(".comparePort")],
    sheets = [...root.querySelectorAll(".compareSheet")];
  const art = sheets[0].querySelector("canvas"),
    scratch = document.createElement("canvas");
  art.width = scratch.width = 1400;
  art.height = scratch.height = Math.round(H * 1.4);
  paintStrip(page, art, scratch, art.width, art.height, 0);
  scratch.width = 0;
  const second = sheets[1].querySelector("canvas");
  second.width = art.width;
  second.height = art.height;
  second.getContext("2d").drawImage(art, 0, 0);
  sheets[0].append(sheetVector(page));
  const size = () => {
    const width =
      Math.min(ports[0].clientWidth, (ports[0].clientHeight * 1000) / H) *
      +$("#compareZoom").value;
    for (const sheet of sheets) sheet.style.width = width + "px";
  };
  const observer = new ResizeObserver(() => {
    if (root.isConnected) size();
  });
  observer.observe(ports[0]);
  function releasePreview() {
    if (modal.open && root.isConnected) return;
    modal.removeEventListener("close", releasePreview);
    observer.disconnect();
    art.width = second.width = 0;
    root.remove();
  }
  modal.addEventListener("close", releasePreview);
  $("#compareZoom").onchange = size;
  ports.forEach((port, i) => {
    port.onscroll = () => {
      const other = ports[1 - i];
      if (Math.abs(port.scrollTop - other.scrollTop) > 1)
        other.scrollTop = port.scrollTop;
      if (Math.abs(port.scrollLeft - other.scrollLeft) > 1)
        other.scrollLeft = port.scrollLeft;
    };
  });
  let changes = [];
  function render() {
    const cache = new Map();
    changes = [];
    let warnings = 0;
    const next = entries.map((b, i) => {
      if (
        !eligible(b) ||
        ($("#compareScope").value === "selection" && !selectedIds.has(i))
      )
        return b;
      const copy = structuredClone(b);
      if (style.value !== "") {
        const look = { ...base, ...balloonExtras, ...presets[+style.value][1] };
        for (const k of [
          "shape",
          "radius",
          "dash",
          "outline",
          "doubleLine",
          "edgeStyle",
          "fill",
          "border",
          "color",
          "opacity",
        ])
          copy[k] = look[k];
        // Keep special tails (two speakers, off-panel or no tail) and joins.
        if (!copy.link && (copy.tailMode ?? 0) < 2 && look.tailMode < 2) {
          copy.tailMode = look.tailMode;
          if (look.tailMode === 1) copy.tail = look.tail;
        }
      }
      if (font.value !== "") {
        assignRecipe(copy, { font: +font.value });
        if ($("#compareHeight").checked) matchLetterSize(b, copy, cache);
      }
      if (JSON.stringify(b) === JSON.stringify(copy)) return b;
      snapDock(copy);
      if (copy.tailMode === 5) offPanel(copy);
      if (letterWarnings(copy, measure(copy)).length) warnings++;
      changes.push([i, copy]);
      return copy;
    });
    sheets[1].querySelector("svg")?.remove();
    sheets[1].append(sheetVector(page, next));
    apply.disabled = !changes.length;
    const first = changes[0];
    const scale =
      first && first[1].size !== entries[first[0]].size
        ? ` · ${changes.length > 1 ? "Erste Blase " : ""}${+(entries[first[0]].size * pt).toFixed(2)} → ${+(first[1].size * pt).toFixed(2)} pt`
        : "";
    $("#compareNote").textContent = changes.length
      ? `${changes.length} ${changes.length === 1 ? "Blase" : "Blasen"}${scale}${warnings ? " · " + warnings + " mit Hinweis im Lettering-Editor" : ""}`
      : "Schrift oder Blasenstil wählen. Gesperrte und ausgeblendete Blasen bleiben erhalten.";
  }
  for (const id of [
    "compareScope",
    "compareHeight",
    "compareFont",
    "compareStyle",
  ])
    $("#" + id).onchange = render;
  for (const [id, d] of [
    ["comparePrev", -1],
    ["compareNext", 1],
  ])
    $("#" + id).onclick = () => {
      font.selectedIndex = (font.selectedIndex + d + font.length) % font.length;
      render();
    };
  apply.onclick = () => {
    if (!changes.length || pg().items !== entries) return;
    save();
    for (const [i, b] of changes) entries[i] = b;
    if (font.value !== "") rememberFont(+font.value);
    modal.close();
    ui();
  };
  render();
  size();
}
