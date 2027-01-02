// Device-local presets. Colour stays on the palette when switching tools.
const brushDefaults = [
  ["Fineliner", 0, { size: mouseFirst ? 4 : 9, smooth: mouseFirst ? 0 : 30 }],
  [
    "Bleistift",
    1,
    {
      size: 5,
      opacity: 70,
      grain: 85,
      tilt: 95,
      pressureAlpha: 60,
      smooth: 12,
      mouseSmooth: 25,
    },
  ],
  [
    "Pinsel",
    2,
    { size: 26, opacity: 85, taperIn: 20, taperOut: 50, minimum: 12 },
  ],
  ["Breitfeder", 3, { size: 20, smooth: 40, minimum: 30 }],
  [
    "Comic-Tusche",
    2,
    {
      size: 12,
      smooth: 58,
      mouseSmooth: 65,
      stabilize: 35,
      filter: 38,
      taperIn: 30,
      taperOut: 65,
      minimum: 6,
    },
  ],
  [
    "Manga-Feder",
    0,
    {
      size: 7,
      smooth: 45,
      mouseSmooth: 55,
      filter: 25,
      taperIn: 30,
      taperOut: 75,
      minimum: 4,
      sensitivity: 80,
    },
  ],
  ["Marker", 2, { size: 32, opacity: 48, pressure: false, smooth: 20 }],
  ["Schraffierstift", 2, { size: 36, hatch: 1, minimum: 35 }],
  [
    "Konturpinsel",
    2,
    {
      size: 36,
      pressure: false,
      contour: true,
      rim: 5,
      rimColor: "#121212",
      outer: 0,
      outerColor: "#ffffff",
      drop: 0,
      dropColor: "#463040",
      color: "#ffce3b",
    },
  ],
].map(([name, type, options]) => ({
  name,
  type,
  smooth: 35,
  mouseSmooth: 45,
  stabilize: 0,
  filter: 0,
  expression: 65,
  sensitivity: 100,
  nib: 40,
  opacity: 100,
  pressure: true,
  low: 25,
  mid: 50,
  high: 75,
  minimum: 9,
  pressureAlpha: 0,
  tilt: 0,
  speed: 0,
  taperIn: 0,
  taperOut: 0,
  grain: 0,
  hatch: 0,
  quick: false,
  ...options,
}));
let brushes = brushDefaults.map((b) => ({ ...b })),
  brushIndex = 0;
function brushPrefs() {
  return {
    list: brushes.map((b, i) => (i === brushIndex ? { ...pen } : b)),
    version: 2,
    index: brushIndex,
  };
}
function loadBrushPrefs(saved) {
  if (!saved?.list?.[saved.index]) return;
  brushes = saved.list.map((b) => ({ ...brushDefaults[0], ...b }));
  brushIndex = saved.index;
  if (!saved.version) {
    brushes.splice(8, 0, { ...brushDefaults[8] });
    if (brushIndex >= 8) brushIndex++;
  }
  pen = { ...brushes[brushIndex] };
}
function selectBrush(i) {
  if (!brushes[i]) return;
  brushes[brushIndex] = { ...pen };
  brushIndex = i;
  pen = {
    ...brushes[i],
    color: brushes[i].contour ? brushes[i].color : pen.color,
  };
  panelUI();
  persist();
}
function brushPicker() {
  const options = brushes.map(
    (b, i) =>
      '<option value="' +
      i +
      '" ' +
      (i === brushIndex ? "selected" : "") +
      ">" +
      esc(b.name) +
      "</option>",
  );
  return (
    '<div class="row"><select aria-label="Stift auswählen" id="brushPicker">' +
    options.join("") +
    "</select></div>" +
    '<label class="quickShape"><input type="checkbox" data-key="quick" ' +
    (pen.quick ? "checked" : "") +
    ">Formen beim Stillhalten</label>" +
    wide("brushEdit", "settings-2", "Stift einstellen") +
    (pen.contour
      ? '<details class="inkControls" open><summary>Kontur & Schatten</summary>' +
        color("Kontur", "rimColor", pen.rimColor) +
        range("Breite", "rim", pen.rim, 0, 24, " px") +
        color("Zweite Kontur", "outerColor", pen.outerColor) +
        range("Breite außen", "outer", pen.outer, 0, 24, " px") +
        color("Schatten", "dropColor", pen.dropColor) +
        range("Versatz", "drop", pen.drop, 0, 40, " px") +
        "</details>"
      : "")
  );
}

function openBrushEditor() {
  let b = { ...pen };
  const custom = brushIndex >= brushDefaults.length;
  dialog(
    "Stift einstellen",
    `
    <div id="brushEditor">
      <div class="brushTools">
        <strong id="brushTitle">${esc(b.name)}</strong>
        <div class="seg" id="brushTabs">
          <button data-tab="line">Linie</button><button data-tab="pressure">Druck</button><button data-tab="tip">Spitze</button>
        </div>
        <div id="brushControls"></div>
      </div>
      <div class="brushPreview">
        <div class="row"><strong>Testfeld</strong>
          <div class="row"><button id="brushExample">Beispiel</button>
          <button id="clearPad">Leeren</button></div>
        </div>
        <canvas id="brushPad" aria-label="Stift ausprobieren"></canvas>
        <p id="brushHint">Zeichne hier eine Linie. Änderungen siehst du sofort.</p>
        <label for="brushName">Als eigenen Stift speichern</label>
        <div class="row"><input id="brushName" placeholder="Neuer Name" maxlength="48" autocomplete="off">
        <button class="border" id="copyBrush">Kopie speichern</button></div>
        <div role="status" id="brushMessage"></div>
      </div>
      <div class="brushActions">
        <button id="resetBrush">${icon("rotate-ccw")}${custom ? "Änderungen verwerfen" : "Zurücksetzen"}</button>
        ${custom ? '<button id="removeBrush">Löschen</button>' : ""}
        <button id="applyBrush" class="yellow">${icon("check")}Übernehmen</button>
      </div>
    </div>`,
  );
  const root = $("#brushEditor"),
    controls = $("#brushControls"),
    pad = $("#brushPad");
  const message = $("#brushMessage");
  const setting = (title, key, min = 0, max = 100, unit = " %") =>
    range(title, "brush_" + key, b[key], min, max, unit);
  const check = (title, key) =>
    '<label class="brushCheck"><input type="checkbox" data-brush="' +
    key +
    '" ' +
    (b[key] ? "checked" : "") +
    ">" +
    title +
    "</label>";
  let tab = "line";
  function showTab() {
    for (const button of root.querySelectorAll("[data-tab]")) {
      button.classList.toggle("on", button.dataset.tab === tab);
      button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
    }
    if (tab === "line")
      controls.innerHTML =
        setting("Stiftglättung", "smooth") +
        setting("Mausglättung", "mouseSmooth") +
        setting("Stabilisierung bei Tempo", "stabilize") +
        setting("Zittern filtern", "filter") +
        setting("Ausdruck erhalten", "expression") +
        "<p>Ausdruck bewahrt beim Filtern bewusste Richtungswechsel.</p>" +
        check("Formen beim Stillhalten", "quick") +
        "<p>Am Ende kurz stillhalten. Weiterziehen stellt die freie Linie wieder her.</p>";
    if (tab === "pressure")
      controls.innerHTML =
        check("Stiftdruck nutzen", "pressure") +
        '<div class="row"><label>Druckkurve</label><button id="linearBrush">Linear</button></div>' +
        '<svg id="responseGraph" viewBox="0 0 300 110" aria-label="Druck nach rechts, Strichbreite nach oben"></svg>' +
        setting("Leichter Druck", "low") +
        setting("Mittlerer Druck", "mid") +
        setting("Starker Druck", "high") +
        setting("Empfindlichkeit", "sensitivity", 40, 180) +
        setting("Mindestbreite", "minimum", 1) +
        setting("Druck auf Deckkraft", "pressureAlpha") +
        "<p>Die drei Punkte bestimmen, wie stark der Stift bei 25, 50 und 75 % Druck reagiert.</p>";
    if (tab === "tip")
      controls.innerHTML =
        setting("Strichstärke", "size", 1, 120, " px") +
        setting("Deckkraft", "opacity", 1) +
        (b.type === 3 ? setting("Federwinkel", "nib", -90, 90, "°") : "") +
        setting("Anfang verjüngen", "taperIn") +
        setting("Ende verjüngen", "taperOut") +
        setting("Bei Tempo dünner", "speed", 0, 95) +
        setting("Bei Neigung breiter", "tilt") +
        setting("Körnung", "grain") +
        '<div class="row"><label for="brushHatch">Schraffur</label><select id="brushHatch" data-brush="hatch">' +
        ["Keine", "Parallel", "Kreuzweise"]
          .map(
            (n, i) =>
              '<option value="' +
              i +
              '" ' +
              (b.hatch === i ? "selected" : "") +
              ">" +
              n +
              "</option>",
          )
          .join("") +
        "</select></div>";
    controls.scrollTop = 0;
    graph();
  }
  const keys = ["low", "mid", "high"];
  function pressureValue(index, value) {
    b[keys[index]] = clamp(Math.round(value), 0, 100);
    keys.forEach((key, i) => {
      if (i < index) b[key] = Math.min(b[key], b[keys[index]]);
      if (i > index) b[key] = Math.max(b[key], b[keys[index]]);
      const slider = $("#brush_" + key);
      slider.value = b[key];
      slider.previousElementSibling.querySelector("output").textContent =
        b[key] + " %";
    });
  }
  function graph() {
    if (tab !== "pressure") return;
    const graph = $("#responseGraph");
    const path = Array.from(
      { length: 101 },
      (_, i) => 10 + 2.8 * i + "," + (100 - 90 * inkResponse(b, i / 100)),
    ).join(" ");
    graph.innerHTML =
      '<path d="M10 10V100H290M10 55H290M150 10V100M10 100L290 10" fill="none" stroke="#525d6b"/>' +
      '<polyline fill="none" stroke="var(--accent)" stroke-width="3" points="' +
      path +
      '"/>' +
      keys
        .map(
          (k, i) =>
            '<circle cx="' +
            (10 + 280 * ((i + 1) / 4) ** (b.sensitivity / 100)) +
            '" cy="' +
            (100 - b[k] * 0.9) +
            '" r="6" fill="white"/>',
        )
        .join("");
  }
  let handle = null;
  controls.onpointerdown = (e) => {
    const g = e.target.closest("#responseGraph");
    if (!g) return;
    const r = g.getBoundingClientRect();
    const x = ((e.clientX - r.left) * 300) / r.width;
    const distances = [...g.querySelectorAll("circle")].map((c) =>
      Math.abs(+c.getAttribute("cx") - x),
    );
    handle = distances.indexOf(Math.min(...distances));
    g.setPointerCapture(e.pointerId);
    controls.onpointermove(e);
  };
  controls.onpointermove = (e) => {
    if (handle === null) return;
    const r = $("#responseGraph").getBoundingClientRect();
    pressureValue(handle, (100 - (110 * (e.clientY - r.top)) / r.height) / 0.9);
    refresh();
  };
  controls.onpointerup =
    controls.onpointercancel =
    controls.onlostpointercapture =
      () => {
        handle = null;
      };
  root.addEventListener("input", (e) => {
    e.stopPropagation();
    const el = e.target,
      k = el.dataset.brush || el.dataset.key?.slice(6);
    if (!k) return;
    if (keys.includes(k)) pressureValue(keys.indexOf(k), +el.value);
    else {
      b[k] = el.type === "checkbox" ? el.checked : +el.value;
      if (el.type === "range")
        el.previousElementSibling.querySelector("output").textContent =
          el.value + el.dataset.unit;
    }
    refresh();
  });
  let traces = null,
    activeTrace = null,
    frame;
  function refresh() {
    graph();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(preview);
  }
  function preview() {
    const r = pad.getBoundingClientRect(),
      width = r.width,
      height = r.height;
    if (!width || !height) return;
    const density = Math.min(2, window.devicePixelRatio || 1);
    // Keep pale inks legible when the palette is set to white.
    const [r8, g8, b8] = b.color
      .slice(1)
      .match(/../g)
      .map((h) => parseInt(h, 16));
    pad.style.background =
      0.3 * r8 + 0.59 * g8 + 0.11 * b8 > 180 ? "#292e36" : "";
    pad.width = Math.round(width * density);
    pad.height = Math.round(height * density);
    const c = pad.getContext("2d");
    c.scale(density, density);
    const lines = traces ?? [
      {
        type: "pen",
        points: Array.from({ length: 151 }, (_, i) => {
          const t = i / 150;
          return [
            0.09 + 0.82 * t,
            0.48 + 0.19 * Math.sin(t * 3 * Math.PI) + 0.009 * Math.sin(t * 100),
            0.04 + 0.95 * Math.sin(Math.PI * t),
            i * 6,
            42 * t,
            0,
          ];
        }),
      },
    ];
    for (const trace of lines) {
      const stroke = {
        brushPath: true,
        brush: b.type,
        color: b.color,
        opacity: b.opacity,
        nib: b.nib,
        points: [],
      };
      const d = {
        bounds: { width: 1000, left: 0, top: 0 },
        transform: [0, 0, 1],
        stroke,
      };
      startInkPath(d, b, trace.type, false);
      for (const [x, y, pressure, timeStamp, tiltX, tiltY] of trace.points)
        sampleInk(
          d.path,
          {
            clientX: x * width,
            clientY: y * height,
            pressure,
            timeStamp,
            tiltX,
            tiltY,
          },
          d.bounds,
        );
      const m = d.path;
      if (
        m.samples.at(-1) !== m.last &&
        Math.hypot(
          m.last[0] - m.samples.at(-1)[0],
          m.last[1] - m.samples.at(-1)[1],
        ) > 0.001
      )
        m.samples.push(m.last);
      stroke.points = m.samples.map((_, i) => inkPoint(m, i, d.transform));
      if (trace.held && b.quick)
        stroke.points = recognizeInk(stroke.points, 1)?.points || stroke.points;
      paintSegments(c, stroke, 0);
    }
    $("#brushHint").textContent =
      traces === null
        ? "Beispiel mit wechselndem Stiftdruck. Zeichne hier deine eigene Linie."
        : "Regler bewegen, um die Teststriche neu zu berechnen.";
  }
  let holdTimer;
  pad.onpointerdown = (e) => {
    if (
      activeTrace ||
      e.button !== 0 ||
      (e.pointerType === "touch" && pencilOnly)
    )
      return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    activeTrace = { id: e.pointerId, type: e.pointerType, points: [] };
    (traces ??= []).push(activeTrace);
    pad.onpointermove(e);
  };
  pad.onpointermove = (e) => {
    if (activeTrace?.id !== e.pointerId) return;
    const r = pad.getBoundingClientRect();
    for (const s of [...(e.getCoalescedEvents?.() || []), e]) {
      activeTrace.points.push([
        (s.clientX - r.left) / r.width,
        (s.clientY - r.top) / r.height,
        s.pressure,
        s.timeStamp,
        s.tiltX,
        s.tiltY,
      ]);
    }
    clearTimeout(holdTimer);
    activeTrace.held = false;
    if (b.quick)
      holdTimer = setTimeout(() => {
        if (activeTrace) {
          activeTrace.held = true;
          refresh();
        }
      }, 550);
    refresh();
  };
  pad.onlostpointercapture =
    pad.onpointerup =
    pad.onpointercancel =
      (e) => {
        if (activeTrace?.id !== e.pointerId) return;
        clearTimeout(holdTimer);
        activeTrace = null;
      };
  const observer = new ResizeObserver(refresh);
  observer.observe(pad);
  modal.addEventListener(
    "close",
    () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(holdTimer);
    },
    { once: true },
  );
  function commit() {
    pen = { ...b };
    brushes[brushIndex] = { ...b };
    modal.close();
    panelUI();
    persist();
  }
  root.onclick = (e) => {
    const el = e.target.closest("button");
    if (!el) return;
    if (el.dataset.tab) {
      tab = el.dataset.tab;
      showTab();
      return;
    }
    if (el.id === "applyBrush") return commit();
    if (el.id === "copyBrush") {
      const name = $("#brushName").value.trim();
      if (
        !name ||
        brushes.some((p) => p.name.toLowerCase() === name.toLowerCase())
      ) {
        message.textContent = "Bitte einen neuen, eindeutigen Namen eingeben.";
        return $("#brushName").focus();
      }
      brushes[brushIndex] = { ...pen };
      brushIndex = brushes.length;
      b.name = name;
      return commit();
    }
    if (el.id === "removeBrush") {
      if (!confirm("„" + b.name + "“ aus der Stiftbibliothek löschen?")) return;
      brushes.splice(brushIndex, 1);
      brushIndex = 0;
      b = { ...brushes[0], color: pen.color };
      return commit();
    }
    if (el.id === "resetBrush") {
      b = { ...(custom ? pen : brushDefaults[brushIndex]), color: pen.color };
      showTab();
    }
    if (el.id === "linearBrush") {
      Object.assign(b, { low: 25, mid: 50, high: 75, sensitivity: 100 });
      showTab();
    }
    if (el.id === "clearPad") traces = [];
    if (el.id === "brushExample") traces = null;
    refresh();
  };
  showTab();
  refresh();
}
