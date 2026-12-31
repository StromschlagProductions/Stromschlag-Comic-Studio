// The strip uses the same left/right convention as the print preview.
// Each move updates the single reading order used by the editor and export.
const pageStrip = document.createElement("div");
pageStrip.id = "pageStrip";
pageStrip.hidden = true;
pageStrip.setAttribute("role", "region");
pageStrip.setAttribute("aria-label", "Seitenverwaltung");
document.querySelector("main").before(pageStrip);
let pairs = false,
  stripPages = [],
  stripLeft,
  stripSelected = -1,
  stripDrag = null;
const thumbObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const el = entry.target;
      if (!el.isConnected) continue;
      if (entry.isIntersecting) renderThumb(el);
      else el.replaceChildren();
    }
  },
  { root: pageStrip, rootMargin: "0px 150px" },
);
function renderThumb(el) {
  const i = +el.dataset.thumb;
  const target = document.createElement("canvas"),
    scratch = document.createElement("canvas");
  target.width = scratch.width = 156;
  target.height = scratch.height = 221;
  paintStrip(i, target, scratch, 156, 221, 0);
  scratch.width = 0;
  const vector = sheetVector(i);
  el.replaceChildren(target, vector);
}
// Keep edits made just before a page switch, but do not repaint every
// other visible page after each stroke. Font calibration affects the whole book.
let refreshTimer;
const dirtyThumbs = new Set();
function queueThumb(all = false) {
  if (pageStrip.hidden) return;
  if (all) doc.pages.forEach((_, i) => dirtyThumbs.add(i));
  else dirtyThumbs.add(page);
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    if (pageStrip.hidden) return dirtyThumbs.clear();
    if (drag) return queueThumb();
    syncStrip();
    for (const el of pageStrip.querySelectorAll("[data-thumb]:not(:empty)"))
      if (dirtyThumbs.has(+el.dataset.thumb)) renderThumb(el);
    dirtyThumbs.clear();
  }, 240);
}
function pageGroup(i, double = pairs) {
  if (!double) return [i, 1];
  const right = pressGeometry(pressOptions(), i).right;
  const start = right ? i - 1 : i;
  return start < 0 ? [0, 1] : [start, Math.min(2, doc.pages.length - start)];
}
function canMove(start, length) {
  return (
    start >= 0 &&
    start + length <= doc.pages.length &&
    (!pairs || (length === 2 && pageGroup(start)[0] === start))
  );
}
function movePages(from, to) {
  const [start, count] = pageGroup(from);
  if (start === to || !canMove(start, count) || !canMove(to, count)) return;
  save();
  const current = pg();
  const moved = doc.pages.splice(start, count);
  doc.pages.splice(to, 0, ...moved);
  page = doc.pages.indexOf(current);
  ui();
}
function insertPages(count) {
  const [start, len] = pageGroup(page);
  // Insert before a lone back cover to keep it on the outside.
  const at =
    count === 1
      ? page + 1
      : start +
        (len === 1 && !pressGeometry(pressOptions(), start).right ? 0 : len);
  save();
  doc.pages.splice(at, 0, ...Array.from({ length: count }, blank));
  switchPage(at);
  mode = "Panels";
  ui();
}
function toggleStrip() {
  pageStrip.hidden = !pageStrip.hidden;
  layoutDocks();
  saveDocks();
  if (pageStrip.hidden) {
    stopStripDrag();
    thumbObserver.disconnect();
    pageStrip.replaceChildren();
    stripPages = [];
  }
  ui();
}
function makeStrip() {
  const stripButton = (name, k, text, title) =>
    `<button id="${name}" title="${title}" aria-label="${title}">${k ? icon(k) : ""}${text}</button>`;
  pageStrip.innerHTML = `<div class="pageTools">
    ${stripButton("pairMode", "book-open", "", "Zwischen Einzelseiten und Doppelseiten wechseln")}
    <div>${stripButton("insertSheet", "file-plus", "", "Leere Seite danach einfügen")}
    ${btn("copyPage", "copy", "", "", "Seite duplizieren")}
    ${btn("removePage", "trash-2", "", "", "Seite löschen")}</div></div>
    <div id="thumbRail" aria-label="Seiten in Lesereihenfolge"></div>
    <div class="pageTools">
    <div>${stripButton("shiftLeft", "chevron-left", "", "Nach links verschieben")}${stripButton("shiftRight", "chevron-right", "", "Nach rechts verschieben")}</div>
    ${stripButton("hideStrip", "x", "Zu", "Seitenleiste schließen")}</div>`;
  pageStrip.append(stripGrip);
  $("#pairMode").onclick = () => {
    pairs = !pairs;
    saveDocks();
    stripPages = [];
    syncStrip();
  };
  $("#hideStrip").onclick = toggleStrip;
  $("#insertSheet").onclick = () => insertPages(pairs ? 2 : 1);
  for (const [id, d] of [
    ["shiftLeft", -1],
    ["shiftRight", 1],
  ])
    $("#" + id).onclick = () => {
      const [start, count] = pageGroup(page);
      movePages(start, start + d * count);
    };
  const rail = $("#thumbRail");
  rail.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY))
        return;
      e.preventDefault();
      rail.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
    },
    { passive: false },
  );
  rail.onclick = (e) => {
    const button = e.target.closest("[data-sheet]");
    if (!button || stripDrag) return;
    const i = +button.dataset.sheet;
    if (i === page) return;
    const script = mode === "Skript";
    switchPage(i);
    if (script) mode = "Skript";
    ui();
    persist();
  };
  rail.onpointerdown = startStripDrag;
  rail.onpointermove = trackStripDrag;
  rail.onpointerup = finishStripDrag;
  rail.onpointercancel = rail.onlostpointercapture = stopStripDrag;
}
function syncStrip() {
  if (pageStrip.hidden) return;
  if (!pageStrip.childElementCount) makeStrip();
  const rail = $("#thumbRail"),
    o = pressOptions();
  const rebuild =
    stripPages.length !== doc.pages.length ||
    stripLeft !== o.left ||
    stripPages.some((p, i) => p !== doc.pages[i]);
  if (rebuild) {
    stopStripDrag();
    thumbObserver.disconnect();
    stripPages = doc.pages.slice();
    stripLeft = o.left;
    const modeLabel = pairs ? "Doppelseiten" : "Einzelseiten";
    $("#pairMode").innerHTML = icon(pairs ? "book-open" : "files") + modeLabel;
    $("#pairMode").setAttribute("aria-pressed", pairs);
    const insertTitle = pairs
      ? "Doppelseite einfügen"
      : "Leere Seite danach einfügen";
    $("#insertSheet").title = insertTitle;
    $("#insertSheet").setAttribute("aria-label", insertTitle);

    let html = "";
    for (let i = 0; i < stripPages.length; ) {
      const [start, count] = pageGroup(i);
      const movable = canMove(start, count);
      html += `<div class="pageUnit" data-start="${start}" data-size="${count}">`;
      for (let j = start; j < start + count; j++) {
        const right = pressGeometry(o, j).right;
        const label =
          j === 0 && right
            ? "Titel"
            : j === stripPages.length - 1 && !right
              ? "Rückseite"
              : right
                ? "Rechts"
                : "Links";
        html += `<button data-sheet="${j}" aria-label="Seite ${j + 1}, ${label}" title="Seite ${j + 1} · ${label}${movable ? " · Am Griff ziehen" : ""}">
        <span data-thumb="${j}"></span><span class="sheetCaption">${movable ? icon("grip-vertical") : ""}${j + 1} · ${label}</span></button>`;
      }
      html += "</div>";
      i += count;
    }
    rail.innerHTML = html;
    rail
      .querySelectorAll("[data-thumb]")
      .forEach((el) => thumbObserver.observe(el));
  }
  if (rebuild || stripSelected !== page) {
    stripSelected = page;
    rail.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const button = rail.querySelector(`[data-sheet="${page}"]`);
    button.setAttribute("aria-current", "page");
    button.parentElement.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
    const [start, count] = pageGroup(page);
    const copy = pageStrip.querySelector("[data-act=copyPage]");
    const remove = pageStrip.querySelector("[data-act=removePage]");
    const label = count === 2 ? "Doppelseite" : "Seite";
    copy.title = label + " duplizieren";
    remove.title = label + " löschen";
    remove.disabled = doc.pages.length <= count;
    $("#shiftLeft").disabled = !canMove(start - count, count);
    $("#shiftRight").disabled = !canMove(start + count, count);
  }
}
function startStripDrag(e) {
  const unit = e.target.closest(".pageUnit");
  if (!unit || e.button !== 0 || stripDrag || drag) return;
  const start = +unit.dataset.start,
    count = +unit.dataset.size;
  if (!canMove(start, count)) return;
  // A finger can scroll on the artwork. Use the label as the touch drag handle.
  if (e.pointerType === "touch" && !e.target.closest(".sheetCaption")) return;
  e.target.closest("button").setPointerCapture(e.pointerId);
  stripDrag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    unit,
    start,
    count,
    rail: e.currentTarget,
  };
}
function trackStripDrag(e) {
  const d = stripDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.ghost) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.rail.setPointerCapture(d.id);
    d.ghost = d.unit.cloneNode(true);
    d.ghost.id = "movingPages";
    d.ghost.inert = true;
    d.ghost
      .querySelectorAll("canvas")
      .forEach((el, i) =>
        el
          .getContext("2d")
          .drawImage(d.unit.querySelectorAll("canvas")[i], 0, 0),
      );
    document.body.append(d.ghost);
    d.unit.classList.add("lifting");
    d.units = [...d.rail.children].filter((el) =>
      canMove(+el.dataset.start, d.count),
    );
  }
  d.cx = e.clientX;
  d.cy = e.clientY;
  d.ghost.style.transform = `translate(${d.cx - d.ghost.offsetWidth / 2}px,${d.cy - 48}px)`;
  positionDrop();
}
function positionDrop() {
  const d = stripDrag;
  cancelAnimationFrame(d.frame);
  const r = d.rail.getBoundingClientRect();
  d.target?.classList.remove("dropLeft", "dropRight");
  d.target = null;
  if (
    d.cy < r.top - 24 ||
    d.cy > r.bottom + 24 ||
    d.cx < r.left - 24 ||
    d.cx > r.right + 24
  )
    return;
  const speed = d.cx < r.left + 26 ? -9 : d.cx > r.right - 26 ? 9 : 0;
  if (speed) {
    const old = d.rail.scrollLeft;
    d.rail.scrollLeft += speed;
    if (d.rail.scrollLeft !== old)
      d.frame = requestAnimationFrame(positionDrop);
  }
  let best = Infinity;
  for (const el of d.units) {
    const b = el.getBoundingClientRect(),
      distance = Math.abs(d.cx - b.left - b.width / 2);
    if (distance < best) {
      best = distance;
      d.target = el;
    }
  }
  if (d.target !== d.unit)
    d.target.classList.add(
      +d.target.dataset.start < d.start ? "dropLeft" : "dropRight",
    );
}
function finishStripDrag(e) {
  const d = stripDrag;
  if (!d || d.id !== e.pointerId) return;
  const to = d.target?.dataset.start;
  stopStripDrag();
  if (to != null) movePages(d.start, +to);
}
function stopStripDrag(e) {
  const d = stripDrag;
  if (
    !d ||
    (e && e.pointerId !== d.id) ||
    (e?.type === "lostpointercapture" && e.target !== d.rail)
  )
    return;
  cancelAnimationFrame(d.frame);
  d.unit.classList.remove("lifting");
  d.target?.classList.remove("dropLeft", "dropRight");
  d.ghost?.remove();
  stripDrag = null;
}
