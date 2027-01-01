function floatingWindow(key, title, maximize, grip, frameDialog) {
  const modal = frameDialog || $("dialog");
  let prefs = {};
  try {
    prefs = JSON.parse(localStorage.getItem(key)) || {};
  } catch {}
  const remember = () => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {}
  };

  let frame;
  function place(request = prefs.bounds) {
    const w = innerWidth,
      h = innerHeight;
    const scale = Math.min(uiScale / 100, w / 328, h / 330);
    const minW = Math.min(w, 480 * scale),
      minH = Math.min(h, 390 * scale);
    let width = clamp(request?.width || w * 0.89, minW, w);
    let height = clamp(request?.height || h * 0.89, minH, h);
    let x = clamp(request?.x ?? (w - width) / 2, 0, w - width);
    let y = clamp(request?.y ?? (h - height) / 2, 0, h - height);
    if (prefs.maximized) [x, y, width, height] = [0, 0, w, h];
    frame = { x, y, width, height, minW, minH };
    modal.style.setProperty("--font-zoom", scale);
    for (const [key, n] of Object.entries({ x, y, width, height }))
      modal.style.setProperty("--font-" + key, n / scale + "px");
  }
  function showState() {
    modal.classList.toggle("maximized", !!prefs.maximized);
    maximize.title = prefs.maximized
      ? "Fenster wiederherstellen"
      : "Fenster maximieren";
    maximize.setAttribute("aria-label", maximize.title);
    maximize.innerHTML = icon(prefs.maximized ? "copy" : "maximize");
    place();
  }
  function toggleSize() {
    prefs.maximized = !prefs.maximized;
    showState();
    remember();
  }
  maximize.onclick = toggleSize;
  // A fast tap after maximizing can lose its synthesized click during reflow.
  // Handle a tap released on the button once, keeping normal keyboard/mouse clicks.
  maximize.addEventListener(
    "touchend",
    (e) => {
      if (!e.cancelable || e.touches.length || e.changedTouches.length !== 1)
        return;
      const { clientX, clientY } = e.changedTouches[0];
      if (!maximize.contains(document.elementFromPoint(clientX, clientY)))
        return;
      e.preventDefault();
      maximize.click();
    },
    { passive: false },
  );
  title.ondblclick = (e) => {
    if (!e.target.closest("button")) toggleSize();
  };
  function handle(el, resize) {
    let start = null;
    el.onpointerdown = (e) => {
      if (
        prefs.maximized ||
        !e.isPrimary ||
        e.button !== 0 ||
        e.target.closest("button")
      )
        return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      start = { ...frame, px: e.clientX, py: e.clientY, id: e.pointerId };
    };
    el.onpointermove = (e) => {
      if (start?.id !== e.pointerId) return;
      const dx = e.clientX - start.px,
        dy = e.clientY - start.py;
      if (resize)
        place({
          ...start,
          width: clamp(start.width + dx, start.minW, innerWidth - start.x),
          height: clamp(start.height + dy, start.minH, innerHeight - start.y),
        });
      else place({ ...start, x: start.x + dx, y: start.y + dy });
    };
    el.onlostpointercapture =
      el.onpointercancel =
      el.onpointerup =
        (e) => {
          if (start?.id !== e.pointerId) return;
          start = null;
          const { x, y, width, height } = frame;
          prefs.bounds = { x, y, width, height };
          remember();
        };
  }
  handle(title, false);
  handle(grip, true);
  showState();
  const onResize = () => place();
  window.addEventListener("resize", onResize);
  modal.addEventListener(
    "close",
    () => {
      window.removeEventListener("resize", onResize);
      modal.classList.remove("maximized", "showProfile");
      modal.removeAttribute("aria-labelledby");
      for (const key of ["x", "y", "width", "height", "zoom"])
        modal.style.removeProperty("--font-" + key);
    },
    { once: true },
  );

  return { prefs, remember };
}

// Geometry is in viewport pixels, even when the studio's UI scale changes.
const fontWindowKey = "studio.fontWindow.v1";
function openFontWindow() {
  modal.classList.add("library");
  const title = modal.firstElementChild;
  title.classList.add("fontTitle");
  title.querySelector("h2").id = "fontHeading";
  modal.setAttribute("aria-labelledby", "fontHeading");
  title.lastElementChild.insertAdjacentHTML(
    "beforebegin",
    '<span id="fontCount"></span>' +
      btn("uploadFonts", "plus", "Dateien importieren", "border") +
      `<button id="installedFonts" class="border" title="Installierte Schriften">${icon("type")}Installierte Schriften</button>` +
      '<button id="fontMax"></button>',
  );
  $("#installedFonts").onclick = installedFontPicker;
  $("#fontBackup").onclick = fontBackupDialog;
  const maximize = $("#fontMax"),
    grip = $("#fontResize"),
    list = $("#fontList");
  const { prefs, remember } = floatingWindow(
    fontWindowKey,
    title,
    maximize,
    grip,
  );
  const switchPane = $("#fontProfileSwitch");
  switchPane.onclick = () => {
    const profile = modal.classList.toggle("showProfile");
    switchPane.textContent = profile ? "Schriften" : "Profil";
    switchPane.setAttribute("aria-expanded", profile);
  };
  function changeView() {
    list.classList.toggle("overview", !prefs.rows);
    $("#fontOverview").setAttribute("aria-pressed", !prefs.rows);
    $("#fontRows").setAttribute("aria-pressed", !!prefs.rows);
    $(".picked")?.scrollIntoView({ block: "nearest" });
  }
  $("#fontOverview").onclick = $("#fontRows").onclick = (e) => {
    prefs.rows = e.currentTarget.id === "fontRows";
    changeView();
    refreshSamples();
    remember();
  };
  changeView();
}
