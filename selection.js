// The first index stays compatible with the single-object editor. The rest
// are transient page-local selections. Only group IDs belong to the comic.
let moreSelected = [],
  pickMany = false,
  objectClipboard = null;
function selectionIndices() {
  return item() ? [selected, ...moreSelected].sort((a, b) => a - b) : [];
}
function setObjectSelection(indices) {
  [selected = -1, ...moreSelected] = indices.filter((i) =>
    editableObject(pg().items[i]),
  );
}
function clearObjectSelection() {
  setObjectSelection([]);
  pickMany = false;
}
function withGroups(indices) {
  const groups = new Set(
    indices.map((i) => pg().items[i].groupId).filter(Boolean),
  );
  const result = new Set(indices);
  if (groups.size)
    pg().items.forEach((b, i) => {
      if (groups.has(b.groupId)) result.add(i);
    });
  return [...result];
}
function toggleObject(i) {
  const members = withGroups([i]),
    current = selectionIndices();
  setObjectSelection(
    members.every((n) => current.includes(n))
      ? current.filter((n) => !members.includes(n))
      : withGroups([...current, i]),
  );
}
function selectionBounds(indices) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const i of indices) {
    const box = boxes[i],
      [w, h] = guideBounds(box, pg().items[i].angle);
    left = Math.min(left, box.x - w);
    right = Math.max(right, box.x + w);
    top = Math.min(top, box.y - h);
    bottom = Math.max(bottom, box.y + h);
  }
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    w: right - left,
    h: bottom - top,
  };
}
function selectionOverlay() {
  const indices = selectionIndices();
  const outline = (x, y, w, h, style) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" vector-effect="non-scaling-stroke" ${style}/>`;
  let svg =
    '<g data-selection="" fill="none" stroke="var(--accent)" stroke-width="2">';
  for (const i of indices) {
    const { x, y, w, h } = selectionBounds([i]);
    svg += outline(
      x - w / 2 - 5,
      y - h / 2 - 5,
      w + 10,
      h + 10,
      'rx="5" fill="#e0aa5a" fill-opacity="0.1"',
    );
  }
  if (indices.length > 1) {
    const { x, y, w, h } = selectionBounds(indices);
    svg += outline(
      x - w / 2 - 13,
      y - h / 2 - 13,
      w + 26,
      h + 26,
      'stroke-dasharray="6 4" stroke-width="1.5"',
    );
  }
  if (drag?.kind === "marquee" && drag.rect)
    svg += outline(
      ...drag.rect,
      'stroke="#79ccff" fill="#79ccff" fill-opacity=".12"',
    );
  return svg + "</g>";
}
function updateMarquee(d, x, y) {
  const left = Math.min(d.x, x),
    top = Math.min(d.y, y),
    width = Math.abs(x - d.x),
    height = Math.abs(y - d.y);
  d.rect = [left, top, width, height];
  const matches = boxes.flatMap(({ x, y }, i) =>
    x >= left && x <= left + width && y >= top && y <= top + height ? [i] : [],
  );
  setObjectSelection(withGroups([...d.initial, ...matches]));
  drawVectors();
}
function selectionPointer(e, x, y, k, start) {
  const add = e.shiftKey || e.ctrlKey || e.metaKey;
  if (mode !== "Auswahl" && !(mode === "Bilder" && add)) return false;
  if (!add && !pickMany && !moreSelected.length) return false;
  const hit = hitLetter(x, y, k),
    indices = selectionIndices();
  if (hit < 0) {
    if (!add && !pickMany && guideHit(x, y, k) >= 0) return false;
    start("marquee", { initial: add ? indices : [], previous: indices });
    return true;
  }
  if (add || (pickMany && !indices.includes(hit))) {
    mode = "Auswahl";
    toggleObject(hit);
    ui();
  } else if (indices.includes(hit)) {
    startObjectMove(hit, start);
  } else selectLetter(hit, start);
  return true;
}
function startObjectMove(hit, start) {
  const indices = selectionIndices();
  if (indices.length === 1) {
    start("move", { hit, bx: item().x, by: item().y });
    return;
  }
  const origins = indices.map((i) => {
    const { x, y, tx, ty, tx2, ty2 } = pg().items[i];
    return { i, x, y, tx, ty, tx2, ty2 };
  });
  start("move", { hit, origins, bounds: selectionBounds(indices) });
}
// Clamp a single translation so the relative positions cannot drift apart.
function boundedDelta(objects, dx, dy) {
  for (const b of objects) {
    dx = clamp(dx, Math.min(0, -b.x), Math.max(0, 1000 - b.x));
    dy = clamp(dy, Math.min(0, -b.y), Math.max(0, H - b.y));
  }
  return [dx, dy];
}
function translateObject(b, origin, dx, dy) {
  b.x = origin.x + dx;
  b.y = origin.y + dy;
  b.tx = origin.tx + dx;
  b.ty = origin.ty + dy;
  if (Number.isFinite(origin.tx2)) {
    b.tx2 = origin.tx2 + dx;
    b.ty2 = origin.ty2 + dy;
  }
  if (dx || dy) {
    delete b.dock;
    delete b.anchorPanel;
  }
  if (b.tailMode === 5) offPanel(b);
}
function moveSelection(d, dx, dy, k, bypass) {
  const { x, y, w, h } = d.bounds;
  const [u, v] = alignPoint(d, x + dx, y + dy, k, bypass, [w / 2, h / 2]);
  [dx, dy] = boundedDelta(d.origins, u - x, v - y);
  for (const b of d.origins) translateObject(pg().items[b.i], b, dx, dy);
}

function selectionIsGroup(indices) {
  const id = pg().items[indices[0]]?.groupId;
  return (
    !!id &&
    indices.length > 1 &&
    indices.every((i) => pg().items[i].groupId === id)
  );
}
function cleanGroups() {
  const counts = new Map();
  for (const b of pg().items)
    if (b.groupId) counts.set(b.groupId, (counts.get(b.groupId) || 0) + 1);
  for (const b of pg().items) if (counts.get(b.groupId) === 1) delete b.groupId;
}
function removeObjects(indices) {
  const remove = new Set(indices);
  const ids = new Set(indices.map((i) => pg().items[i].id).filter(Boolean));
  pg().items = pg().items.filter((b, i) => !remove.has(i));
  for (const b of pg().items) if (ids.has(b.link)) delete b.link;
  cleanGroups();
  clearObjectSelection();
}
function captureObjects(indices) {
  return {
    items: structuredClone(indices.map((i) => pg().items[i])),
    sourceBook: currentBook.id,
    book: currentBook.id,
    page,
    copies: 0,
  };
}
function pasteObjects(clip) {
  const copies = structuredClone(clip.items);
  const sameBook = clip.book === currentBook?.id;
  const repeat = sameBook && clip.page === page ? clip.copies + 1 : 0;
  const shift = Math.min(repeat, 10) * 32;
  let [dx, dy] = boundedDelta(copies, shift, shift);
  if (shift && dx === 0 && dy === 0)
    [dx, dy] = boundedDelta(copies, -shift, -shift);
  const ids = new Map(),
    groups = new Map();
  for (const b of copies) {
    if (b.id) ids.set(b.id, Math.random());
    if (b.groupId && !groups.has(b.groupId))
      groups.set(b.groupId, Math.random());
  }
  for (const b of copies) {
    if (b.id) b.id = ids.get(b.id);
    // A copy must never accidentally point back to an original balloon.
    if (ids.has(b.link)) b.link = ids.get(b.link);
    else delete b.link;
    if (b.groupId) b.groupId = groups.get(b.groupId);
    if (clip.sourceBook !== currentBook.id) delete b.cue;
    translateObject(b, b, dx, dy);
  }
  save();
  selectTool("Auswahl");
  const first = pg().items.length;
  pg().items.push(...copies);
  cleanGroups();
  setObjectSelection(copies.map((_, i) => first + i));
  clip.page = page;
  clip.book = currentBook?.id;
  clip.copies = repeat;
  ui();
}
function objectAction(a, v) {
  const indices = selectionIndices();
  if (a === "multiPick" || a === "selectObjects") artworkOnly = false;
  if (a === "distribute") {
    distributeObjects(indices, v === "vertical");
  } else if (a === "multiPick") {
    if (mode !== "Auswahl") selectTool("Auswahl");
    pickMany = !pickMany;
    if (pickMany) setObjectSelection(withGroups(selectionIndices()));
    ui();
  } else if (a === "selectObjects") {
    if (!pg().items.length) return toast("Keine Textobjekte auf dieser Seite");
    selectTool("Auswahl");
    setObjectSelection(pg().items.map((_, i) => i));
    ui();
  } else if (a === "member") {
    if (!editableObject(pg().items[+v])) return true;
    clearObjectSelection();
    selected = +v;
    ui();
    editHere();
  } else if (a === "toggleObject") {
    toggleObject(+v);
    ui();
  } else if (a === "clearObjects") {
    clearObjectSelection();
    ui();
  } else if (a === "pasteObjects") {
    if (objectClipboard) pasteObjects(objectClipboard);
    else toast("Zuerst ein Objekt im Studio kopieren");
  } else if (
    [
      "groupObjects",
      "ungroupObjects",
      "copyObjects",
      "cutObjects",
      "delete",
      "duplicate",
    ].includes(a)
  ) {
    if (!indices.length) return toast("Zuerst ein Textobjekt auswählen");
    if (a === "duplicate") {
      pasteObjects(captureObjects(indices));
    } else if (a === "groupObjects") {
      const members = withGroups(indices);
      if (members.length < 2) return toast("Mindestens zwei Objekte auswählen");
      if (selectionIsGroup(members)) return toast("Bereits gruppiert");
      save();
      const id = Math.random();
      for (const i of members) pg().items[i].groupId = id;
      setObjectSelection(members);
      pickMany = false;
      ui();
    } else if (a === "ungroupObjects") {
      const members = withGroups(indices);
      if (!members.some((i) => pg().items[i].groupId))
        return toast("Keine Gruppe ausgewählt");
      save();
      for (const i of members) delete pg().items[i].groupId;
      setObjectSelection([selected]);
      pickMany = false;
      ui();
    } else {
      if (a !== "delete") {
        objectClipboard = captureObjects(indices);
        if (a === "cutObjects") objectClipboard.copies = -1;
        toast(
          (indices.length === 1 ? "1 Objekt" : indices.length + " Objekte") +
            (a === "cutObjects" ? " ausgeschnitten" : " kopiert"),
        );
      }
      if (a !== "copyObjects") {
        save();
        removeObjects(indices);
      }
      ui();
    }
  } else return false;
  return true;
}
function objectShortcut(e) {
  if (drag || e.altKey || !(e.ctrlKey || e.metaKey)) return false;
  const key = e.key.toLowerCase();
  const action = {
    a: "selectObjects",
    c: "copyObjects",
    x: "cutObjects",
    v: "pasteObjects",
    d: "duplicate",
    g: e.shiftKey ? "ungroupObjects" : "groupObjects",
  }[key];
  if (
    !action ||
    (e.shiftKey && key !== "g") ||
    (key === "v" && !objectClipboard)
  )
    return false;
  if (!item() && !["v", "a"].includes(key)) return false;
  e.preventDefault();
  if (!e.repeat) objectAction(action);
  return true;
}
icons.clipboard = [
  ["rect", { x: 5, y: 5, width: 14, height: 16, rx: 2 }],
  ["rect", { x: 9, y: 2, width: 6, height: 5, rx: 1, fill: "var(--panel)" }],
  ["path", { d: "M9 12h6M9 16h4" }],
];
function objectToolbar() {
  const single = !moreSelected.length && !pickMany;
  return (
    '<div class="objectTools">' +
    btn(
      "multiPick",
      "square-dashed",
      "Mehrfachauswahl",
      pickMany ? "on border" : "border",
      "Mehrere Objekte antippen oder Rahmen aufziehen",
    ) +
    (single && item()
      ? btn("copyObjects", "clipboard", "", "border", "Kopieren (Strg+C)")
      : "") +
    (single && objectClipboard
      ? btn("pasteObjects", "files", "", "border", "Einfügen (Strg+V)")
      : "") +
    "</div>"
  );
}
function selectionPanel() {
  const indices = selectionIndices();
  const grouped = selectionIsGroup(indices);
  const anyGroup = indices.some((i) => pg().items[i].groupId);
  const actions = [
    indices.length > 1 &&
      !grouped &&
      btn("groupObjects", "layers", "Gruppieren", "yellow"),
    anyGroup && btn("ungroupObjects", "layers", "Gruppe lösen", "border"),
    indices.length && btn("copyObjects", "copy", "Kopieren", "border"),
    indices.length && btn("cutObjects", null, "Ausschneiden", "border"),
    objectClipboard && btn("pasteObjects", "files", "Einfügen", "border"),
    indices.length && btn("clearObjects", null, "Auswahl aufheben", "border"),
  ]
    .filter(Boolean)
    .join("");
  const members = pg()
    .items.map((b, i) => {
      if (!editableObject(b)) return "";
      const on = indices.includes(i);
      const label = b.fx
        ? "Effekt"
        : b.shape === 5
          ? "Caption"
          : b.shape === 4
            ? "Text"
            : "Sprechblase";
      return `<div class="objectRow"><button data-act="toggleObject:${i}" aria-pressed="${on}" title="${esc(b.text)}">${icon(on ? "check" : "square-dashed")}<span><small>${label}${b.groupId ? " · Gruppe" : ""}</small>${esc(b.text || "Ohne Text")}</span></button>${btn("member:" + i, "pen-line", "", "", "Einzeln bearbeiten")}</div>`;
    })
    .join("");
  const distribute =
    distributionUnits(indices).length >= 3
      ? group(
          "<label>Gleiche Abstände</label>" +
            row(
              btn("distribute:horizontal", null, "Horizontal", "border") +
                btn("distribute:vertical", null, "Vertikal", "border"),
            ),
        )
      : "";
  return `<div class="objectActions">${actions}</div>${distribute}
    <p>${grouped ? "Zum Verschieben ein Gruppenmitglied ziehen. Mit dem Stift-Symbol einzeln bearbeiten." : pickMany ? "Objekte antippen oder einen Rahmen um ihre Mittelpunkte ziehen. Zum Verschieben ein markiertes Objekt ziehen." : "Zum Verschieben ein markiertes Objekt ziehen. Umschalt-Klick ändert die Auswahl."}</p>
    <div class="row"><label>Auf dieser Seite</label>${btn("selectObjects", null, "Alle auswählen")}</div>
    ${members || "<p>Noch keine Textobjekte auf dieser Seite.</p>"}`;
}

// A saved group counts as a single unit. Keep the two outside units fixed.
function distributionUnits(indices) {
  const units = new Map();
  for (const i of indices) {
    const key = pg().items[i].groupId || "item" + i;
    if (!units.has(key)) units.set(key, []);
    units.get(key).push(i);
  }
  return [...units.values()];
}
function distributeObjects(indices, vertical) {
  const units = distributionUnits(indices)
    .map((members) => {
      const b = selectionBounds(members);
      const length = vertical ? b.h : b.w;
      return { members, length, start: (vertical ? b.y : b.x) - length / 2 };
    })
    .sort((a, b) => a.start - b.start);
  if (units.length < 3) return;
  const last = units.at(-1);
  const gap =
    (last.start +
      last.length -
      units[0].start -
      units.reduce((n, u) => n + u.length, 0)) /
    (units.length - 1);
  if (gap < 0)
    return toast(
      "Zu wenig Platz. Ziehe die äußeren Objekte weiter auseinander.",
    );
  save();
  let pos = units[0].start + units[0].length + gap;
  for (const u of units.slice(1, -1)) {
    const delta = pos - u.start;
    for (const i of u.members) {
      const b = pg().items[i];
      if (u.members.length > 1)
        translateObject(b, b, vertical ? 0 : delta, vertical ? delta : 0);
      else b[vertical ? "y" : "x"] += delta;
    }
    pos += u.length + gap;
  }
  ui();
  persist();
}
