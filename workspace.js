// Device preferences stay outside the comic and the undo history.
const workspaceKey = "stromschlag-comic-studio.workspace";
const dockBelow = matchMedia("(max-width:740px)");
const dimensions = {};
let resizingDock = null;

function dockRange(kind) {
  const narrow = dockBelow.matches;
  if (kind === "strip") {
    const max = Math.min(
      360,
      Math.floor(innerHeight * 0.44),
      innerHeight - (narrow ? 545 : 382),
    );
    return [104, Math.max(104, max), 140];
  }
  if (kind === "lower") {
    const available = $("main").clientHeight;
    return [100, Math.max(100, available - 315), Math.round(innerHeight * 0.3)];
  }
  const scale = uiScale / 100,
    small = innerWidth <= 1100;
  const max = Math.floor(
    Math.min(
      620,
      innerWidth - (small ? 85 : 100) * scale - (innerWidth <= 900 ? 342 : 410),
    ),
  );
  return [
    Math.min(max, Math.round(244 * scale)),
    max,
    Math.round((small ? 280 : 320) * scale),
  ];
}
function sizeDock(handle, kind) {
  const [min, max, initial] = dockRange(kind);
  const size = clamp(dimensions[kind] ?? initial, min, max);
  document.documentElement.style.setProperty(
    "--" + kind + "-size",
    size + "px",
  );
  handle.setAttribute(
    "aria-orientation",
    kind === "side" ? "vertical" : "horizontal",
  );
  handle.setAttribute("aria-valuemin", min);
  handle.setAttribute("aria-valuemax", max);
  handle.setAttribute("aria-valuenow", size);
}
function layoutDocks() {
  sizeDock(stripGrip, "strip");
  sizeDock(sideGrip, dockBelow.matches ? "lower" : "side");
  const stripToggle = $("#stripToggle");
  stripToggle.title = pageStrip.hidden
    ? "Seitenleiste einblenden"
    : "Seitenleiste ausblenden";
  stripToggle.setAttribute("aria-label", stripToggle.title);
  stripToggle.setAttribute("aria-expanded", !pageStrip.hidden);
  const open = !document.body.classList.contains("collapsed");
  const label = "Eigenschaften " + (open ? "ausblenden" : "einblenden");
  const toggle = $("#sideToggle");
  toggle.title = label;
  toggle.setAttribute("aria-label", label);
  toggle.setAttribute("aria-expanded", open);
  toggle.innerHTML = icon(open ? "chevron-right" : "chevron-left");
  $("#menus [data-act=toggle]").setAttribute("aria-expanded", open);
}
function saveDocks() {
  try {
    localStorage.setItem(
      workspaceKey,
      JSON.stringify({
        ...dimensions,
        hidden: document.body.classList.contains("collapsed"),
        pages: !pageStrip.hidden,
        pairs,
      }),
    );
  } catch {
    /* Private browsing can disable local storage. */
  }
}
function toggleProperties(
  open = document.body.classList.contains("collapsed"),
) {
  document.body.classList.toggle("collapsed", !open);
  layoutDocks();
  saveDocks();
}
function createGrip(id, label, controls) {
  const el = document.createElement("div");
  el.id = id;
  el.className = "dockGrip";
  el.tabIndex = 0;
  el.setAttribute("role", "separator");
  el.setAttribute("aria-label", label);
  el.setAttribute("aria-controls", controls);
  el.title =
    label + " · Ziehen oder Pfeiltasten · Doppelklick für Standardgröße";
  const kind = () =>
    id === "stripGrip" ? "strip" : dockBelow.matches ? "lower" : "side";
  const coordinate = (k, e) =>
    k === "side" ? -e.clientX : k === "lower" ? -e.clientY : e.clientY;
  function set(k, value) {
    const [min, max] = dockRange(k);
    dimensions[k] = clamp(Math.round(value), min, max);
    sizeDock(el, k);
    if (k === "strip" && dockBelow.matches) sizeDock(sideGrip, "lower");
  }
  el.onpointerdown = (e) => {
    if (e.button !== 0 || resizingDock || drag || stripDrag) return;
    const k = kind();
    el.setPointerCapture(e.pointerId);
    resizingDock = {
      id: e.pointerId,
      k,
      origin: coordinate(k, e),
      size: +el.getAttribute("aria-valuenow"),
      old: dimensions[k],
    };
    el.classList.add("held");
  };
  el.onpointermove = (e) => {
    const d = resizingDock;
    if (!d || e.pointerId !== d.id || kind() !== d.k) return;
    set(d.k, d.size + coordinate(d.k, e) - d.origin);
  };
  el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      (e) => {
        const d = resizingDock;
        if (!d || e.pointerId !== d.id) return;
        if (e.type === "pointercancel") dimensions[d.k] = d.old;
        resizingDock = null;
        el.classList.remove("held");
        layoutDocks();
        saveDocks();
        fit();
        revealThumbnail();
      };
  function reset() {
    delete dimensions[kind()];
    layoutDocks();
    saveDocks();
    revealThumbnail();
  }
  el.ondblclick = reset;
  el.onkeydown = (e) => {
    const k = kind(),
      [min, max] = dockRange(k),
      step = e.shiftKey ? 32 : 8;
    const keys =
      k === "side"
        ? ["ArrowRight", "ArrowLeft"]
        : k === "lower"
          ? ["ArrowDown", "ArrowUp"]
          : ["ArrowUp", "ArrowDown"];
    if (e.key === "Enter") return reset();
    if (!keys.includes(e.key) && !["Home", "End"].includes(e.key)) return;
    e.preventDefault();
    set(
      k,
      e.key === "Home"
        ? min
        : e.key === "End"
          ? max
          : +el.getAttribute("aria-valuenow") +
            (keys[0] === e.key ? -step : step),
    );
    saveDocks();
    revealThumbnail();
  };
  return el;
}
function revealThumbnail() {
  pageStrip
    .querySelector("[aria-current]")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
const stripGrip = createGrip("stripGrip", "Höhe der Seitenleiste", "pageStrip");
const sideGrip = createGrip(
  "sideGrip",
  "Größe der Eigenschaften",
  "properties",
);
function setupDocks() {
  try {
    const prefs = JSON.parse(localStorage.getItem(workspaceKey));
    if (prefs) {
      for (const k of ["side", "strip", "lower"])
        if (Number.isFinite(prefs[k])) dimensions[k] = prefs[k];
      pageStrip.hidden = !prefs.pages;
      pairs = !!prefs.pairs;
      document.body.classList.toggle("collapsed", !!prefs.hidden);
    }
  } catch {}
  $("#sideDivider").prepend(sideGrip);
  $("#sideToggle").onclick = () => toggleProperties();
  layoutDocks();
  window.addEventListener("resize", layoutDocks);
}
