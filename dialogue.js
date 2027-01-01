// A flow is opt-in on each directed link. All the text remains in the normal
// page objects, including after unlinking, saving or opening an older project.
function disconnectBalloon(b) {
  delete b.link;
  delete b.flowTo;
}
function flowEnabled(b) {
  return !!b.link && b.flowTo === b.link;
}
function flowTargets(first) {
  const list = [first];
  while (flowEnabled(list.at(-1))) {
    const next = linked(list.at(-1));
    if (!editableObject(next) || next.shape >= 4 || list.includes(next)) break;
    list.push(next);
  }
  return list;
}
function canFlow(b) {
  const target = linked(b);
  if (
    !editableObject(b) ||
    !editableObject(target) ||
    target.shape >= 4 ||
    target === b
  )
    return false;
  const seen = new Set([b]);
  for (let t = target; t; t = linked(t)) {
    if (seen.has(t)) return false;
    seen.add(t);
  }
  return !pg().items.some(
    (t) => t !== b && flowEnabled(t) && t.link === b.link,
  );
}
function flowControls(b) {
  const enabled = flowEnabled(b);
  let html = "";
  if (!b.link)
    html += wide(
      "splitDialogue",
      "message-circle",
      "Dialog teilen …",
      "border",
    );
  else if (enabled || canFlow(b))
    html +=
      wide(
        "toggleFlow",
        "align-left",
        enabled ? "Textfluss ausschalten" : "Textfluss einschalten",
        enabled ? "on" : "border",
      ) +
      '<p class="wordTip">' +
      (enabled
        ? "Beim Ziehen fließen Wörter in die nächste Blase oder zurück."
        : "Beim Verkleinern kann Text zur verbundenen Blase weiterfließen.") +
      "</p>";
  else
    html +=
      '<p class="wordTip">Textfluss braucht eine eindeutige Verbindung zu einer bearbeitbaren Blase.</p>';
  return html;
}
function toggleDialogueFlow(b) {
  if (!b || b.shape >= 4 || !editableObject(b)) return;
  if (flowEnabled(b)) {
    save();
    delete b.flowTo;
  } else {
    if (!canFlow(b)) return toast("Verbindung und gesperrte Blasen prüfen.");
    save();
    b.flowTo = b.link;
  }
  ui();
}

// Split only on ordinary word boundaries. Hard returns, protected phrases,
// nonbreaking spaces and Unicode clusters remain intact. Offsets are UTF-16.
function dialogueStream(items) {
  let text = "";
  const marks = [],
    glyphs = [];
  for (const b of items) {
    if (!b.text) continue;
    if (text) text += " ";
    const at = text.length;
    text += b.text;
    for (const m of b.marks || [])
      marks.push({ ...m, start: at + m.start, end: at + m.end });
    for (const g of b.glyphs || []) glyphs.push({ ...g, at: at + g.at });
  }
  const ends = [];
  let mark = 0;
  for (const match of text.matchAll(/\S +(?=\S)/gu)) {
    const at = match.index + match[0].length - 1;
    while (mark < marks.length && marks[mark].end <= at) mark++;
    if (marks[mark]?.keep && marks[mark].start <= at) continue;
    ends.push(at);
  }
  if (text.trim()) ends.push(text.length);
  return { text, marks, glyphs, ends };
}
function dialogueSlice(b, source, start, end) {
  b.text = source.text.slice(start, end);
  setMarks(
    b,
    source.marks
      .filter((m) => m.end > start && m.start < end)
      .map((m) => ({
        ...m,
        start: Math.max(m.start, start) - start,
        end: Math.min(m.end, end) - start,
      })),
  );
  const glyphs = source.glyphs
    .filter((g) => g.at >= start && g.at < end)
    .map((g) => ({ ...g, at: g.at - start }));
  if (glyphs.length) b.glyphs = glyphs;
  else delete b.glyphs;
  return b;
}
function balancedDialogue(source, count) {
  const { ends, text } = source;
  if (ends.length < count) return null;
  let start = 0,
    first = 0;
  const ranges = [];
  for (let n = count; n > 1; n--) {
    const goal = (text.length - start) / n;
    let best = Infinity,
      at = first;
    for (let j = first; j <= ends.length - n; j++) {
      const end = ends[j];
      const pause = /[.!?…]/.test(text[end - 1])
        ? 0.26
        : /[,;:]/.test(text[end - 1])
          ? 0.13
          : 0;
      const score = Math.abs((end - start) / goal - 1) - pause;
      if (score < best) {
        best = score;
        at = j;
      }
    }
    ranges.push([start, ends[at]]);
    start = ends[at] + 1;
    first = at + 1;
  }
  ranges.push([start, text.length]);
  return ranges;
}

// Use a fixed snapshot for a whole drag so reversing the gesture restores
// words with their emphasis. The last balloon can always expand.
function resizeFlow(b, d, w, h) {
  if (!flowEnabled(b)) return false;
  if (!d.flow) {
    const chain = flowTargets(b);
    if (chain.length < 2) return false;
    const source = dialogueStream(chain);
    if (source.ends.length < chain.length) return false;
    d.flow = { chain, source, frames: chain.map((t) => measure(t)) };
  }
  const { chain, source, frames } = d.flow;
  const { ends } = source;
  let start = 0,
    first = 0;
  for (let i = 0; i < chain.length - 1; i++) {
    const target = chain[i];
    const width = i ? frames[i].w : w,
      height = i ? frames[i].h : h;
    const trial = {
      ...target,
      width,
      minW: width,
      minH: height,
      sideFrame: 1,
      fixedFrame: 1,
    };
    let low = first,
      high = ends.length - (chain.length - i);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const r = measure(dialogueSlice(trial, source, start, ends[mid]));
      if (r.w <= width + 0.01 && r.h <= height + 0.01) low = mid;
      else high = mid - 1;
    }
    dialogueSlice(target, source, start, ends[low]);
    Object.assign(target, {
      width,
      minW: width,
      minH: height,
      sideFrame: 1,
      fixedFrame: 1,
    });
    first = low + 1;
    start = ends[low] + 1;
  }
  dialogueSlice(chain.at(-1), source, start, source.text.length);
  const r = measure(b);
  b.x = d.rect.x + (d.sx * (r.w - d.rect.w)) / 2;
  b.y = d.rect.y + (d.sy * (r.h - d.rect.h)) / 2;
  for (const entry of chain) {
    if (entry.dock) snapDock(entry);
    if (entry.tailMode === 5) offPanel(entry);
  }
  return true;
}

function splitCandidates(b, source, ranges, axis, flow) {
  const frame = rects().find((r) => inPanel(r, b.x, b.y)) || [0, 0, 1000, H];
  const parts = ranges.map(([start, end], i) => {
    const part = dialogueSlice(structuredClone(b), source, start, end);
    for (const key of [
      "minW",
      "minH",
      "fixedFrame",
      "sideFrame",
      "dock",
      "anchorPanel",
      "flowTo",
      "joinBend",
    ])
      delete part[key];
    if (i) {
      part.id = Math.random();
      delete part.roleStyle;
    }
    if (i < ranges.length - 1) {
      part.tailMode = 0;
      delete part.tx2;
      delete part.ty2;
    }
    return part;
  });
  const col = axis === 1;
  const gap = 24;
  const extent = frame[axis + 2];
  const available = col
    ? frame[2] - 16
    : (extent - 2 * 8 - gap * (parts.length - 1)) / parts.length;
  const boxes = parts.map((part) => {
    part.width = Math.min(part.width, Math.max(100, available));
    return measure(part);
  });
  const along = (r) => (col ? r.h : r.w),
    across = (r) => (col ? r.w : r.h);
  const span = boxes.reduce(
    (sum, r) => sum + along(r),
    gap * (boxes.length - 1),
  );
  const other = 1 - axis;
  const maxCross = Math.max(...boxes.map(across));
  const fits = span + 16 <= extent && maxCross + 16 <= frame[other + 2];
  const bounds = fits ? frame : [0, 0, 1000, H];
  const coord = col ? "y" : "x",
    cross = col ? "x" : "y";
  const center = (key, ax, length) =>
    clamp(
      b[key],
      bounds[ax] + 8 + length / 2,
      bounds[ax] + bounds[ax + 2] - 8 - length / 2,
    );
  let pos = center(coord, axis, span) - span / 2;
  const mid = center(cross, other, maxCross);
  parts.forEach((part, i) => {
    const size = along(boxes[i]);
    part[coord] = pos + size / 2;
    part[cross] = mid;
    pos += size + gap;
    if (i + 1 < parts.length) {
      part.link = parts[i + 1].id;
      if (flow) part.flowTo = part.link;
    }
    if (part.tailMode === 5) offPanel(part);
  });
  return {
    parts,
    fits,
    valid: span + 16 <= bounds[axis + 2] && maxCross + 16 <= bounds[other + 2],
  };
}

function openDialogueSplit() {
  const b = item();
  if (!editableObject(b) || b.shape >= 4 || b.link || moreSelected.length)
    return toast("Eine einzelne Sprechblase ohne ausgehenden Steg wählen.");
  const source = dialogueStream([b]);
  if (source.ends.length < 2)
    return toast("Zum Teilen brauchen wir mindestens zwei trennbare Wörter.");
  dialog(
    "Dialog teilen",
    `<div id="dialogueSplit">
  <div class="pressGrid"><label>Aufteilung<select id="splitCount"><option value="2">2 Blasen</option><option value="3" ${source.ends.length < 3 ? "disabled" : ""}>3 Blasen</option></select></label>
  <label>Anordnung<select id="splitAxis"><option value="auto">Automatisch</option><option value="1">Untereinander</option><option value="0">Nebeneinander</option></select></label></div>
  <div id="splitSample"></div>
  <ol id="splitWords"></ol>
  <label class="pencilOnly"><input type="checkbox" id="splitFlow"> Textfluss beim Ziehen</label>
  <p id="splitNote" role="status"></p>
  <button class="wide yellow" id="applySplit">Dialog teilen</button></div>`,
  );
  let proposal;
  const at = selected;
  function show() {
    const ranges = balancedDialogue(source, +$("#splitCount").value);
    const axis = $("#splitAxis").value;
    const build = (n) =>
      splitCandidates(b, source, ranges, n, $("#splitFlow").checked);
    proposal = build(axis === "auto" ? 1 : +axis);
    if (axis === "auto" && !proposal.fits) {
      const row = build(0);
      if (row.fits || (!proposal.valid && row.valid)) proposal = row;
    }
    const { parts, fits, valid } = proposal;
    const items = pg().items.slice();
    items.splice(at, 1, ...parts);
    const svg = sheetVector(page, items);
    const sizes = parts.map((t) => measure(t));
    const x = Math.min(...sizes.map((r) => r.x - r.w / 2)) - 20,
      y = Math.min(...sizes.map((r) => r.y - r.h / 2)) - 20;
    const w = Math.max(...sizes.map((r) => r.x + r.w / 2)) - x + 20,
      h = Math.max(...sizes.map((r) => r.y + r.h / 2)) - y + 20;
    svg.setAttribute("viewBox", [x, y, w, h].join(" "));
    $("#splitSample").replaceChildren(svg);
    $("#splitWords").innerHTML = parts
      .map((t) => "<li>" + esc(t.text) + "</li>")
      .join("");
    $("#applySplit").disabled = !valid;
    $("#splitNote").textContent = !valid
      ? "Zu wenig Platz auf der Seite. Ändere die Anordnung."
      : fits
        ? "Die letzte Blase behält den ursprünglichen Schweif."
        : "Die Blasen ragen über den Panelrand. Position nach dem Teilen prüfen.";
  }
  $("#dialogueSplit").oninput = show;
  $("#applySplit").onclick = () => {
    if (!proposal.valid || pg().items[at] !== b) return;
    save();
    pg().items.splice(at, 1, ...proposal.parts);
    modal.close();
    ui();
  };
  show();
}
