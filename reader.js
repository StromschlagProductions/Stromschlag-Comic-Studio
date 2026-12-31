// Display at most one spread. The editor keeps its own page, zoom and selection.
function openReader() {
  if (!ready || drag) return;
  let index = page,
    spread = pairs,
    start,
    count,
    down,
    hideTimer,
    ownsScreen = false;
  try {
    spread =
      (localStorage.getItem("comic-read-pairs") ?? String(pairs)) === "true";
  } catch {}
  modal.innerHTML = `<div id="reader" role="region" aria-label="Lesemodus" tabindex="-1">
    <div id="readStage"></div>
    <div class="readBar readTop"><strong>${esc(doc.name)}</strong>
    <button id="readPairs"></button>
    <button id="readFull" title="Vollbild" aria-label="Vollbild">${icon("maximize")}</button>
    <button id="readClose" aria-label="Zurück zum Studio" title="Schließen (Esc)">${icon("x")}</button></div>
    <div class="readBar readBottom">
    <button id="readPrev" aria-label="Zurück">${icon("chevron-left")}</button>
    <span id="readLabel" aria-live="polite"></span>
    <button id="readNext" aria-label="Weiter">${icon("chevron-right")}</button>
    <button id="readEdit" title="Diese Seite bearbeiten">${icon("pen-line")}<span>Bearbeiten</span></button>
    </div></div>`;
  modal.showModal();
  const root = $("#reader"),
    stage = $("#readStage"),
    prev = $("#readPrev"),
    next = $("#readNext"),
    pair = $("#readPairs"),
    full = $("#readFull");
  function bars(visible) {
    clearTimeout(hideTimer);
    root.classList.toggle("quiet", !visible);
    if (visible)
      hideTimer = setTimeout(() => {
        if (!root.querySelector("button:focus-visible")) bars(false);
      }, 3500);
  }
  function show() {
    [start, count] = pageGroup(index, spread);
    stage.replaceChildren();
    const width = Math.min(
      stage.clientWidth / count,
      (stage.clientHeight * 210) / 297,
    );
    const resolution = Math.round(
      clamp(width * (window.devicePixelRatio || 1), 600, 1900),
    );
    for (let i = start; i < start + count; i++) {
      const sheet = document.createElement("div"),
        art = document.createElement("canvas"),
        scratch = document.createElement("canvas");
      sheet.className = "readSheet";
      sheet.style.width = width + "px";
      sheet.setAttribute("aria-label", "Seite " + (i + 1));
      art.width = scratch.width = resolution;
      art.height = scratch.height = Math.round((resolution * 297) / 210);
      paintStrip(i, art, scratch, art.width, art.height, 0);
      scratch.width = 0;
      sheet.append(art, sheetVector(i));
      stage.append(sheet);
    }
    if (
      (start === 0 && document.activeElement === prev) ||
      (start + count === doc.pages.length && document.activeElement === next)
    )
      root.focus({ preventScroll: true });
    prev.disabled = start === 0;
    next.disabled = start + count === doc.pages.length;
    pair.innerHTML =
      icon(spread ? "book-open" : "files") +
      (spread ? "Doppelseiten" : "Einzelseiten");
    pair.setAttribute("aria-pressed", spread);
    pair.title = spread
      ? "Zu Einzelseiten wechseln"
      : "Zu Doppelseiten wechseln";
    $("#readLabel").textContent =
      start +
      1 +
      (count === 2 ? "–" + (start + 2) : "") +
      " / " +
      doc.pages.length;
  }
  function step(dir) {
    if (count == null) show();
    const to = dir > 0 ? start + count : start - 1;
    if (to < 0 || to >= doc.pages.length) return;
    index = to;
    show();
  }
  function close() {
    modal.close();
  }
  function edit() {
    close();
    switchPage(index);
    ui();
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  pair.onclick = () => {
    spread = !spread;
    try {
      localStorage.setItem("comic-read-pairs", spread);
    } catch {}
    show();
  };
  $("#readClose").onclick = close;
  $("#readEdit").onclick = edit;
  full.hidden =
    !document.fullscreenEnabled || !document.documentElement.requestFullscreen;
  // A modal dialog itself cannot enter fullscreen. Use the root element.
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        ownsScreen = true;
      }
    } catch {
      full.hidden = true;
    }
  };
  root.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === "Tab") {
      bars(true);
      return;
    }
    if (e.key === " " && e.target.matches("button")) return;
    if (["ArrowLeft", "PageUp"].includes(e.key)) step(-1);
    else if (["ArrowRight", "PageDown", " "].includes(e.key)) step(1);
    else if (e.key === "Home" || e.key === "End") {
      index = e.key === "Home" ? 0 : doc.pages.length - 1;
      show();
    } else if (e.key.toLowerCase() === "d") pair.click();
    else if (["Escape", "r", "R"].includes(e.key)) close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  root.onpointermove = (e) => {
    if (e.pointerType === "mouse" && !down) bars(true);
  };
  stage.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) {
      down = null;
      return;
    }
    root.focus({ preventScroll: true });
    stage.setPointerCapture(e.pointerId);
    down = e;
  };
  stage.onpointercancel = () => {
    down = null;
  };
  stage.onpointerup = (e) => {
    if (!down || down.pointerId !== e.pointerId) return;
    const dx = e.clientX - down.clientX,
      dy = e.clientY - down.clientY;
    down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy))
      return step(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) > 10) return;
    const x = e.clientX / innerWidth;
    if (x < 0.25) step(-1);
    else if (x > 0.75) step(1);
    else bars(root.classList.contains("quiet"));
  };
  const observer = new ResizeObserver(() => {
    if (root.isConnected && modal.open) show();
  });
  observer.observe(stage);
  modal.addEventListener("close", function cleanup() {
    if (modal.open && root.isConnected) return;
    modal.removeEventListener("close", cleanup);
    clearTimeout(hideTimer);
    observer.disconnect();
    if (ownsScreen && document.fullscreenElement === document.documentElement)
      document.exitFullscreen().catch(() => {});
    root.remove();
  });
  root.focus();
  bars(true);
}
