// Display aids stay outside the artwork, thumbnails and export trees.
let letterFocus = false,
  letterFade = 65,
  pendingBalloon = null;
const balloonExtras = {
  autoTail: 1,
  doubleLine: 0,
  erupt: 0,
  bend2: -45,
  dash: 0,
  tailMode: 0,
  edgeStyle: 0,
  opacity: 100,
};
const looks = [
  ["Normal", {}],
  ["Gedanke", { shape: 2 }],
  ["Schreien", { shape: 3, outline: 6, bold: true }],
  ["Flüstern", { dash: 1, outline: 3, italic: true }],
  ["Funkgerät", { tailMode: 1, tail: 30 }],
  ["Telefon", { shape: 1, radius: 12, tailMode: 1 }],
  ["Roboter", { shape: 1, radius: 0, edgeStyle: 2, font: 5, bold: true }],
  ["Angst", { edgeStyle: 1, outline: 4 }],
  [
    "Übernatürlich",
    { fill: "#242031", border: "#100923", color: "#ffffff", italic: true },
  ],
  [
    "Caption",
    {
      shape: 5,
      align: 0,
      radius: 0,
      outline: 2,
      padding: 10,
      lettering: false,
      ...captionStyles[0],
    },
  ],
];
function balloonStyle(b) {
  return Object.fromEntries(
    Object.entries({
      ...base,
      ...balloonExtras,
      ...(b.mix ? { mix: b.mix } : {}),
    }).map(([k, v]) => [k, b[k] ?? (k === "autoTail" ? 0 : v)]),
  );
}
function balloonEdge(b, x, y, w, h) {
  if (b.edgeStyle === 2 && b.shape === 1) {
    const k = Math.min(w, h) * 0.38;
    const points = [
      [-w + k, -h],
      [w - k, -h],
      [w, -h + k],
      [w, h - k],
      [w - k, h],
      [-w + k, h],
      [-w, h - k],
      [-w, -h + k],
    ];
    return (
      '<path d="M' + points.map(([a, c]) => [x + a, y + c]).join("L") + 'Z"/>'
    );
  }
  if (b.edgeStyle === 1 && b.shape === 0) {
    const points = Array.from({ length: 80 }, (_, i) => {
      const a = (2 * Math.PI * i) / 80,
        k = 1.04 + 0.026 * Math.sin(17 * a) + 0.048 * Math.sin(31 * a);
      return [x + w * k * Math.cos(a), y + h * k * Math.sin(a)];
    });
    return '<path d="M' + points.join("L") + 'Z"/>';
  }
}
function presetPreview(style) {
  const b = {
    ...base,
    ...style,
    x: 0,
    y: 0,
    text: "Aa",
    size: 36,
    width: 220,
    minW: 158,
    minH: 86,
    tx: 87,
    ty: 115,
  };
  const old = boxes;
  try {
    boxes = [];
    const image = svgItem(b, 0, true),
      r = boxes[0],
      w = Math.max(140, r.w * 0.7),
      h = Math.max(80, r.h * 0.71);
    return (
      '<svg viewBox="' +
      [-w, -h, 2 * w, h + 130].join(" ") +
      '">' +
      image +
      "</svg>"
    );
  } finally {
    boxes = old;
  }
}
function balloonGallery() {
  const b = item(),
    own = Object.entries(styles);
  const all = [
    ...looks.map(([name, look]) => [
      name,
      { ...base, ...balloonExtras, ...look },
    ]),
    ...own,
  ];
  const tiles = all.map(
    ([name, style], i) =>
      '<div class="lookTile"><button data-look="' +
      i +
      '">' +
      presetPreview(style) +
      "<span>" +
      esc(name) +
      "</span></button>" +
      (i >= looks.length
        ? '<button class="removeLook" data-remove="' +
          i +
          '" title="Vorlage löschen" aria-label="Vorlage löschen">' +
          icon("x") +
          "</button>"
        : "") +
      "</div>",
  );
  dialog(
    "Sprechblasen & Captions",
    "<p>" +
      (b
        ? "Wähle einen Stil für den markierten Text."
        : "Stil wählen und anschließend auf der Seite aufziehen.") +
      "</p>" +
      '<div class="lookGrid">' +
      tiles.slice(0, looks.length).join("") +
      "</div>" +
      (own.length
        ? '<h3>Eigene Vorlagen</h3><div class="lookGrid">' +
          tiles.slice(looks.length).join("") +
          "</div>"
        : "") +
      (b
        ? '<div class="row saveLook"><input id="styleName" maxlength="60" placeholder="Name deiner Vorlage" aria-label="Name deiner Vorlage">' +
          btn("remember", "save", "Speichern", "yellow") +
          "</div>"
        : ""),
  );
  for (const el of modal.querySelectorAll("[data-look]"))
    el.onclick = () => {
      const i = +el.dataset.look;
      const [name, style] = all[i];
      const attrs =
        i >= looks.length
          ? balloonStyle(style)
          : {
              ...balloonExtras,
              shape: 0,
              bend: 0,
              tail: 26,
              radius: 34,
              fill: base.fill,
              color: base.color,
              border: base.border,
              outline: base.outline,
              align: 1,
              padding: base.padding,
              lettering: true,
              italic: false,
              bold: false,
              ...looks[i][1],
            };
      modal.close();
      if (b) {
        save();
        if (b.shape === 5 && attrs.shape !== 5) {
          b.tx = b.x + 75;
          b.ty = b.y + measure(b).h / 2 + 85;
        }
        if (attrs.shape === 5 || attrs.tailMode === 2) disconnectBalloon(b);
        Object.assign(b, attrs);
        if (b.shape === 5 || b.shape === 2 || b.tailMode === 2) {
          delete b.tx2;
          delete b.ty2;
        }
        if (b.shape === 5) {
          delete b.dock;
          delete b.anchorPanel;
        }
        if (b.tailMode === 5) {
          disconnectBalloon(b);
          offPanel(b);
        }
      } else {
        selectTool(style.shape === 5 ? "Caption" : "Sprechblase");
        pendingBalloon = { name, attrs };
      }
      ui();
    };
  for (const el of modal.querySelectorAll("[data-remove]"))
    el.onclick = () => {
      const name = all[+el.dataset.remove][0];
      if (!confirm("Vorlage „" + name + "“ löschen?")) return;
      delete styles[name];
      persist();
      balloonGallery();
    };
}
function setLetterFocus(on) {
  letterFocus = on;
  if (on) artworkOnly = false;
  $("#paper").classList.toggle("letterFocus", on);
  $("#fadeBar").hidden = !on;
  $("#letterToggle").setAttribute("aria-pressed", on);
  document.documentElement.style.setProperty("--letter-fade", letterFade / 100);
  ui();
}
function setupStudioTools() {
  $("#workspaceTools").insertAdjacentHTML(
    "beforeend",
    '<button id="letterToggle" title="Lettering-Modus (L)">Aufhellen</button><button data-act="letterDesk" id="deskLaunch" title="Lettering-Editor">Lettering-Editor</button><button id="refToggle" title="Referenzfenster">Referenz</button>',
  );
  $("#letterToggle").onclick = () => setLetterFocus(!letterFocus);
  $("#refToggle").onclick = () => toggleReference();
  $("section").insertAdjacentHTML(
    "beforeend",
    '<div id="fadeBar" hidden><label>Lettering <input id="letterFade" aria-label="Zeichnung aufhellen" type="range" min="0" max="100" value="65"><output>65 %</output></label><button data-act="letterDesk">Texte</button><button aria-label="Lettering-Modus beenden">' +
      icon("x") +
      "</button></div>",
  );
  $("#letterFade").oninput = (e) => {
    letterFade = +e.target.value;
    $("#fadeBar output").textContent = letterFade + " %";
    document.documentElement.style.setProperty(
      "--letter-fade",
      letterFade / 100,
    );
  };
  $("#fadeBar button:last-child").onclick = () => setLetterFocus(false);
}

let reference = null,
  refTimer;
function scheduleReference() {
  if (!reference || refTimer) return;
  refTimer = setTimeout(() => {
    refTimer = 0;
    if (!reference) return;
    if (drag) {
      scheduleReference();
      return;
    }
    reference.render();
  }, 150);
}
function toggleReference(initialStudy = null) {
  if (reference) {
    reference.close();
    return;
  }
  const box = document.createElement("div");
  box.id = "refPanel";
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", "Referenzfenster");
  box.innerHTML =
    '<div class="row refHead"><strong>Referenz</strong><button title="Schließen">' +
    icon("x") +
    "</button></div>" +
    '<div class="row refControls"><select aria-label="Quelle"></select><button title="Bild öffnen">' +
    icon("image") +
    '</button><input type="file" accept="image/*" hidden></div>' +
    '<div id="refPane"><div id="refSheet"></div></div><div class="row refFoot"><button title="Verkleinern">' +
    icon("minus") +
    '</button><button title="Einpassen">100 %</button><button title="Vergrößern">' +
    icon("plus") +
    '</button><div class="refGrip" title="Größe ändern"></div></div>';
  document.body.append(box);
  const head = box.firstElementChild,
    select = box.querySelector("select"),
    file = box.querySelector("input"),
    view = $("#refPane"),
    sheet = $("#refSheet");
  const [closeBtn, load, minus, fitBtn, plus] = box.querySelectorAll("button");
  let study = initialStudy,
    previousSource = null,
    source = study ? "study" : "current",
    image = null,
    ratio = 1000 / H,
    scale = 1,
    dx = 0,
    dy = 0;
  const touches = new Map();
  function bounds() {
    box.style.left =
      clamp(box.offsetLeft, 0, innerWidth - box.offsetWidth) + "px";
    box.style.top =
      clamp(box.offsetTop, 0, innerHeight - box.offsetHeight) + "px";
    place();
  }
  function place() {
    const w = Math.min(view.clientWidth, view.clientHeight * ratio) * scale,
      h = w / ratio;
    dx = clamp(dx, -w / 2, w / 2);
    dy = clamp(dy, -h / 2, h / 2);
    Object.assign(sheet.style, {
      width: w + "px",
      height: h + "px",
      left: (view.clientWidth - w) / 2 + dx + "px",
      top: (view.clientHeight - h) / 2 + dy + "px",
    });
    fitBtn.textContent = Math.round(scale * 100) + " %";
  }
  function reset() {
    dx = dy = 0;
    scale = 1;
    place();
  }
  function zoomBy(f, x = view.clientWidth / 2, y = view.clientHeight / 2) {
    const next = clamp(scale * f, 1, 16),
      k = next / scale;
    dx = dx * k + (x - view.clientWidth / 2) * (1 - k);
    dy = dy * k + (y - view.clientHeight / 2) * (1 - k);
    scale = next;
    if (scale === 1) reset();
    else place();
  }
  function render() {
    const options =
      '<option value="current">Aktuelle Seite</option>' +
      doc.pages
        .map(
          (_, i) => '<option value="' + i + '">Seite ' + (i + 1) + "</option>",
        )
        .join("") +
      (image ? '<option value="image">Eigenes Bild</option>' : "") +
      (study ? `<option value="study">${esc(study.title)}</option>` : "");
    if (select.innerHTML !== options) select.innerHTML = options;
    if (
      source !== "current" &&
      source !== "image" &&
      source !== "study" &&
      !doc.pages[+source]
    )
      source = "current";
    select.value = source;
    if (source === "study") {
      const { width, height } = study.svg.viewBox.baseVal;
      ratio = width / height;
      if (study.svg.parentElement !== sheet) sheet.replaceChildren(study.svg);
    } else if (source === "image") {
      ratio = image.naturalWidth / image.naturalHeight;
      if (image.parentElement !== sheet) sheet.replaceChildren(image);
    } else {
      ratio = 1000 / H;
      const i = source === "current" ? page : +source;
      const preview = document.createElement("canvas"),
        temp = document.createElement("canvas");
      preview.width = temp.width = 900;
      preview.height = temp.height = Math.round(H * 0.9);
      paintStrip(i, preview, temp, preview.width, preview.height, 0);
      temp.width = 0;
      sheet.replaceChildren(preview, sheetVector(i));
    }
    place();
  }
  select.onchange = () => {
    if (select.value === "study") previousSource = source;
    source = select.value;
    reset();
    render();
  };
  file.onchange = async () => {
    const f = file.files[0];
    file.value = "";
    if (!f) return;
    try {
      const next = (await loadImage(await read(f))).image;
      if (!box.isConnected) return;
      image = next;
      source = "image";
      reset();
      render();
    } catch {
      toast("Referenzbild nicht lesbar.");
    }
  };
  load.onclick = () => file.click();
  minus.onclick = () => zoomBy(0.8);
  plus.onclick = () => zoomBy(1.25);
  fitBtn.onclick = view.ondblclick = reset;
  view.onwheel = (e) => {
    e.preventDefault();
    const r = view.getBoundingClientRect();
    zoomBy(Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top);
  };
  function span() {
    const [a, b] = [...touches.values()];
    return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  }
  view.onpointerdown = (e) => {
    if (e.button) return;
    view.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  };
  view.onpointermove = (e) => {
    const prev = touches.get(e.pointerId);
    if (!prev) return;
    const before = span();
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (before && touches.size === 2) {
      const [a, b] = [...touches.values()],
        r = view.getBoundingClientRect();
      zoomBy(
        span() / before,
        (a[0] + b[0]) / 2 - r.left,
        (a[1] + b[1]) / 2 - r.top,
      );
    } else {
      dx += e.clientX - prev[0];
      dy += e.clientY - prev[1];
      place();
    }
  };
  view.onlostpointercapture =
    view.onpointercancel =
    view.onpointerup =
      (e) => touches.delete(e.pointerId);
  for (const handle of [head, box.querySelector(".refGrip")]) {
    let start;
    handle.onpointerdown = (e) => {
      if (e.button || e.target.closest("button")) return;
      handle.setPointerCapture(e.pointerId);
      start = [
        e.clientX,
        e.clientY,
        box.offsetLeft,
        box.offsetTop,
        box.offsetWidth,
        box.offsetHeight,
      ];
    };
    handle.onpointermove = (e) => {
      if (!start || !handle.hasPointerCapture(e.pointerId)) return;
      const [x, y, a, b, w, h] = start;
      if (handle === head) {
        box.style.left = a + e.clientX - x + "px";
        box.style.top = b + e.clientY - y + "px";
      } else {
        box.style.width = Math.min(innerWidth - a, w + e.clientX - x) + "px";
        box.style.height = Math.min(innerHeight - b, h + e.clientY - y) + "px";
      }
      bounds();
    };
  }
  closeBtn.onclick = () => {
    window.removeEventListener("resize", bounds);
    box.remove();
    reference = null;
    $("#refToggle").setAttribute("aria-pressed", "false");
  };
  function setStudy(next) {
    if (!study && !next) return;
    if (source !== "study") previousSource = source;
    study = next;
    if (study || source === "study") {
      if (!study && !previousSource) return closeBtn.onclick();
      source = study ? "study" : previousSource;
      reset();
    }
    render();
  }
  reference = { render, close: closeBtn.onclick, setStudy };
  $("#refToggle").setAttribute("aria-pressed", "true");
  window.addEventListener("resize", bounds);
  render();
  bounds();
}
