// Sketch strokes live in panel space, independent of a background added later.
function paintStoredStroke(c, s, r, matrix) {
  if (!s.panelSketch) return paintSegments(c, s, 0);
  const [x, y, z, a, b, u, v] = matrix;
  c.save();
  c.transform(
    a / z,
    u / z,
    b / z,
    v / z,
    -(a * x + b * y) / z,
    -(u * x + v * y) / z,
  );
  c.translate(r[0], r[1]);
  paintSegments(
    c,
    { ...s, points: s.points.map(([x, y, d]) => [x * r[2], y * r[3], d]) },
    0,
  );
  c.restore();
}
function sketchLayer(q) {
  return q.layers?.find((l) => l.storySketch);
}
function ensurePlan(q) {
  return (q.plan ??= { status: 0, refs: [] });
}
function storySketch(i, done) {
  const q = pg().panels[i],
    r = rects()[i],
    [x, y, w, h] = r;
  const box = storyDialog(
    "Skizze · Panel " + (i + 1),
    `
    <div class="row"><button id="skUndo">${icon("undo-2")}Letzter Strich</button>
    <button id="skEye">${icon("eye")}Sichtbar</button>
    <button id="skDone" class="yellow">Fertig</button></div>
    <canvas id="skCanvas"></canvas>
    <p>Mit Stift oder Maus zeichnen. Die Skizze liegt im Editor auf einer eigenen Ebene. Vor der Ausgabe bei Bedarf ausblenden.</p>`,
  );
  const surface = box.querySelector("canvas"),
    c = surface.getContext("2d"),
    scratch = document.createElement("canvas"),
    eye = box.querySelector("#skEye"),
    undo = box.querySelector("#skUndo");
  const scale = Math.min(1500 / w, 1300 / h);
  surface.width = scratch.width = Math.round(w * scale);
  surface.height = scratch.height = Math.round(h * scale);
  let stroke, pointer;
  function refresh() {
    c.resetTransform();
    c.clearRect(0, 0, surface.width, surface.height);
    artworkTransform(c, r, surface.width, surface.height);
    c.save();
    clipPanel(c, r);
    c.fillStyle = pg().paperColor || "#fff";
    c.fillRect(...r);
    c.restore();
    drawPanel(r, i, true, c, scratch);
    const l = sketchLayer(q);
    eye.disabled = !l;
    eye.setAttribute("aria-pressed", !!l?.visible);
    undo.disabled =
      !!l?.locked ||
      !l ||
      !q.ink.some((s) => s.panelSketch && s.layer === l.id);
  }
  refresh();
  eye.onclick = () => {
    save();
    const l = sketchLayer(q);
    l.visible = !l.visible;
    refresh();
  };
  undo.onclick = () => {
    const k = q.ink.findLastIndex(
      (s) => s.panelSketch && s.layer === sketchLayer(q)?.id,
    );
    if (k < 0) return;
    save();
    q.ink.splice(k, 1);
    refresh();
  };
  function add(e) {
    const bounds = surface.getBoundingClientRect();
    const a = (e.clientX - bounds.left) / bounds.width,
      b = (e.clientY - bounds.top) / bounds.height;
    const d =
      ((e.pointerType === "pen" ? 1 + 4 * e.pressure : 2.5) * w) / bounds.width;
    const points = stroke.points;
    points.push([a, b, d]);
    c.save();
    clipPanel(c, r);
    c.lineCap = "round";
    paintSegments(
      c,
      {
        ...stroke,
        points: points.slice(-2).map(([a, b, d]) => [x + a * w, y + b * h, d]),
      },
      0,
    );
    c.restore();
  }
  surface.onpointerdown = (e) => {
    if (
      sketchLayer(q)?.locked ||
      e.button ||
      pointer != null ||
      (pencilOnly && e.pointerType === "touch")
    )
      return;
    const b = surface.getBoundingClientRect();
    if (
      !inPanel(
        r,
        x + (w * (e.clientX - b.left)) / b.width,
        y + (h * (e.clientY - b.top)) / b.height,
      )
    )
      return;
    pointer = e.pointerId;
    surface.setPointerCapture(pointer);
    stroke = { panelSketch: true, points: [], opacity: 100, color: "#378def" };
    add(e);
  };
  surface.onpointermove = (e) => {
    if (pointer === e.pointerId) add(e);
  };
  surface.onpointerup =
    surface.onpointercancel =
    surface.onlostpointercapture =
      (e) => {
        if (pointer !== e.pointerId) return;
        pointer = null;
        if (e.type === "pointerup") {
          save();
          const stack = layers(q);
          let layer = sketchLayer(q);
          if (!layer) {
            layer = {
              ...newLayer(Math.max(...stack.map((l) => l.id)) + 1),
              name: "Storyboard · Skizze",
              storySketch: true,
            };
            stack.push(layer);
          }
          layer.visible = true;
          stroke.layer = layer.id;
          q.ink.push(stroke);
          const plan = ensurePlan(q);
          if (!plan.status) plan.status = 1;
        }
        refresh();
      };
  box.querySelector("#skDone").onclick = () => box.close();
  box.addEventListener("close", () => {
    scratch.width = surface.width = 0;
    done();
  });
}

function storyCards() {
  return doc.script || [];
}
function cueFor(b) {
  return storyCards().find((c) => c.id === b.cue);
}
function panelTexts(p, r) {
  return p.items.filter((b) => inPanel(r, b.x, b.y));
}
function sameRole(a, b) {
  if (!a?.role || !b?.role) return false;
  if (a.roleId && b.roleId) return a.roleId === b.roleId;
  const normalize = (s) =>
    s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("de");
  return normalize(a.role) === normalize(b.role);
}
function roleSource(c) {
  if (c.role)
    for (const p of doc.pages)
      for (const b of p.items) {
        if (b.roleStyle && sameRole(cueFor(b), c)) return b;
      }
}
function copyRoleStyle(from, b) {
  assignRecipe(b, from);
  for (const key of Object.keys({ ...base, ...balloonExtras }))
    if (!["width", "shape"].includes(key))
      b[key] = from[key] ?? base[key] ?? balloonExtras[key];
  if (from.shape < 4) b.shape = from.shape;
}
function makeCue(c, x, y) {
  if (c.kind === 1) return caption(x, y, c.text);
  if (c.kind === 2)
    return balloon(x, y, c.text, {
      shape: 4,
      font: 1,
      size: 60,
      outline: 4,
      color: "#ffda42",
      width: 450,
    });
  const b = balloon(x, y, c.text);
  const from = roleSource(c);
  if (from) copyRoleStyle(from, b);
  return b;
}
function assignStoryCard(i, c) {
  const r = rects()[i],
    q = pg().panels[i];
  if (c.kind > 2) {
    if (q.plan?.refs.includes(c.id)) return;
    save();
    ensurePlan(q).refs.push(c.id);
    return;
  }
  const texts = panelTexts(pg(), r);
  if (texts.some((b) => b.cue === c.id)) return;
  save();
  const [x, y, w, h] = r;
  const b = makeCue(c, x + w / 2, y + h / 2);
  b.width = Math.min(w * 0.8, b.width);
  const height = measure(b).h;
  const next = texts.reduce((n, t) => Math.max(n, t.y + measure(t).h / 2), y);
  b.y = clamp(next + height / 2 + 16, y + 0.12 * h, y + 0.84 * h);
  if (!inPanel(r, b.x, b.y)) {
    const poly = vertices(r);
    [b.x, b.y] = [0, 1].map(
      (k) => poly.reduce((n, p) => p[k] + n, 0) / poly.length,
    );
  }
  b.tx = b.x + Math.min(w * 0.22, 80);
  b.ty = Math.min(y + h - 6, b.y + height / 2 + 65);
  b.cue = c.id;
  pg().items.push(b);
}

// Move the content between layout slots. Frames and the panel masks stay put.
function swapStoryPanels(i, j) {
  const frames = rects(),
    p = pg();
  if (!frames[j] || i === j) return false;
  const a = p.panels[i],
    b = p.panels[j];
  const moves = p.items
    .map((item) => ({
      item,
      slot: frames.findIndex((r) => inPanel(r, item.x, item.y)),
    }))
    .filter((m) => [i, j].includes(m.slot));
  if (a.locked || b.locked || moves.some((m) => m.item.locked)) {
    toast("Zum Tauschen zuerst gesperrte Objekte entsperren.");
    return false;
  }
  save();
  for (const { item, slot } of moves) {
    const [x, y, w, h] = frames[slot],
      [X, Y, W, H] = frames[slot === i ? j : i];
    item.x = X + ((item.x - x) * W) / w;
    item.y = Y + ((item.y - y) * H) / h;
    item.tx = X + ((item.tx - x) * W) / w;
    item.ty = Y + ((item.ty - y) * H) / h;
  }
  [a.mask, b.mask] = [b.mask, a.mask];
  [p.panels[i], p.panels[j]] = [b, a];
  return true;
}

function openStoryboard(importFile) {
  const button = (id, label, key = "", cls = "") =>
    `<button id="${id}" title="${label}" aria-label="${label}" class="${cls}">${key ? icon(key) : ""}${cls === "symbol" ? "" : label}</button>`;
  const arrow = (id, name, delta) =>
    button(id, name, delta < 0 ? "chevron-left" : "chevron-right", "symbol");
  dialog(
    "Storyboard",
    `
    <div id="board" data-tab="1">
      <div id="sourcePane" class="boardPane">
        <div class="row"><strong>Skript & Ideen</strong>${button("newCard", "Karte", "plus", "border")}</div>
        <input type="search" placeholder="Szene, Figur, Text …" id="cardQuery" aria-label="Karten durchsuchen">
        <div id="storyCards"></div>
      </div>
      <div id="stagePane">
        <div class="boardBar">${arrow("backStory", "Vorige Seite", -1)}<b id="storyNumber"></b>${arrow("nextStory", "Nächste Seite", 1)}
        ${button("storyPairs", "Doppelseiten", "book-open", "symbol")}
        ${button("storyAdd", "Neue Seite", "plus", "symbol")}</div>
        <div id="storyStage"></div>
        <div class="boardBar">${arrow("moveBack", "Seite nach vorne verschieben", -1)}
          <select id="boardLayout" aria-label="Seitenlayout">${["3 Panels · 1 + 2", "Ganzes Panel", "4 Panels", "3 Panels · 2 + 1", "3 Reihen", "6 Panels", "Cover"].map((t, i) => `<option value="${i}">${t}</option>`).join("")}</select>
        ${arrow("moveForward", "Seite nach hinten verschieben", 1)}</div>
        <div id="storyStrip"></div>
      </div>
      <div class="boardPane" id="planPane"></div>
    </div>
    <div class="fontActions storyFoot">
      ${button("storyUndo", "Rückgängig", "undo-2", "symbol")}
      ${button("storyRedo", "Wiederholen", "redo-2", "symbol")}
      <span id="storyHint" role="status"></span>
      ${button("storyEdit", "Im Editor öffnen", "pen-line", "yellow")}
      <div id="fontResize" title="Fenstergröße ändern"></div>
    </div>`,
  );
  const root = $("#board"),
    title = modal.firstElementChild;
  modal.classList.add("storyWindow");
  modal.setAttribute("aria-label", "Storyboard");
  title.classList.add("fontTitle");
  title.lastElementChild.insertAdjacentHTML(
    "beforebegin",
    `
    <div id="storyTabs">${["Karten", "Seiten", "Panel"].map((t, i) => `<button data-tab="${i}">${t}</button>`).join("")}</div>
    ${button("storyLoad", "Skript laden", "folder-open", "border")}
    <input type="file" id="storyFile" hidden accept=".stromscript,.fountain,.txt">
    ${button("storyMax", "Maximieren", "maximize", "symbol")}`,
  );
  floatingWindow(
    "studio.storyWindow.v1",
    title,
    $("#storyMax"),
    $("#fontResize"),
  );
  let spread = false,
    armed = null,
    edit = false,
    dragCard,
    renderFrame;
  const hint = $("#storyHint"),
    strip = $("#storyStrip"),
    stage = $("#storyStage"),
    plan = $("#planPane"),
    cards = $("#storyCards");
  const readyBoard = () => modal.open && root.isConnected;
  function tab(i) {
    root.dataset.tab = i;
    for (const b of title.querySelectorAll("[data-tab]"))
      b.setAttribute("aria-pressed", b.dataset.tab === String(i));
  }
  for (const b of title.querySelectorAll("[data-tab]"))
    b.onclick = () => tab(+b.dataset.tab);
  tab(1);
  function message(text = "") {
    hint.textContent =
      text ||
      (armed
        ? "Zielpanel antippen oder Karte erneut antippen, um abzubrechen."
        : "Karte ins Panel ziehen oder Karte und Panel antippen.");
  }
  function historyButtons() {
    $("#storyUndo").disabled = !past.length;
    $("#storyRedo").disabled = !future.length;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.target.isConnected) continue;
        if (e.isIntersecting) renderThumb(e.target);
        else e.target.replaceChildren();
      }
    },
    { root: strip, rootMargin: "0px 120px" },
  );
  function renderStrip() {
    observer.disconnect();
    strip.innerHTML = doc.pages
      .map((p, i) => {
        const state = rects(p).map((_, j) => p.panels[j].plan?.status || 0);
        return `<button draggable="true" data-page="${i}" aria-label="Seite ${i + 1}" aria-pressed="${page === i}">
        <span class="storyThumb" data-thumb="${i}"></span>
        <b>${i + 1}</b><span class="dots">${state.map((n) => `<i class="state${n}" title="${storyStates[n]}"></i>`).join("")}</span></button>`;
      })
      .join("");
    for (const tile of strip.children) {
      const i = +tile.dataset.page;
      observer.observe(tile.firstElementChild);
      tile.onclick = () => go(i);
      tile.ondragstart = (e) =>
        e.dataTransfer.setData("application/x-comic-page", String(i));
      tile.ondragover = (e) => {
        if (e.dataTransfer.types.includes("application/x-comic-page"))
          e.preventDefault();
      };
      tile.ondrop = (e) => {
        e.preventDefault();
        const from = e.dataTransfer.getData("application/x-comic-page");
        if (from !== "") movePage(+from, i);
      };
    }
    const selected = strip.children[page];
    if (
      selected.offsetLeft < strip.scrollLeft ||
      selected.offsetLeft + selected.offsetWidth >
        strip.scrollLeft + strip.clientWidth
    )
      strip.scrollLeft =
        selected.offsetLeft - strip.clientWidth / 2 + selected.offsetWidth / 2;
  }
  function renderSheet(n) {
    const wrapper = document.createElement("div");
    wrapper.className = "storySheet";
    const target = document.createElement("canvas"),
      scratch = document.createElement("canvas");
    target.width = scratch.width = 740;
    target.height = scratch.height = Math.round(H * 0.74);
    paintStrip(n, target, scratch, target.width, target.height, 0);
    scratch.width = 0;
    const svg = sheetVector(n);
    const overlay = svg.cloneNode(false);
    overlay.innerHTML = rects(doc.pages[n])
      .map((r, i) => {
        const q = doc.pages[n].panels[i],
          state = q.plan?.status ?? 0;
        const point = vertices(r).reduce((a, b) =>
          a[0] + a[1] <= b[0] + b[1] ? a : b,
        );
        return `<g class="boardTarget state${state}" data-slot="${i}" data-sheet="${n}" role="button" aria-label="Seite ${n + 1}, Panel ${i + 1}" aria-pressed="${page === n && pi === i}" tabindex="0">
      <polygon points="${vertices(r).join(" ")}"/>
      <g transform="translate(${point[0] + 6} ${point[1] + 6})"><rect rx="9" width="93" height="58"/><circle cx="20" cy="29" r="10"/><text x="58" y="46">${i + 1}</text></g></g>`;
      })
      .join("");
    wrapper.append(target, svg, overlay);
    wrapper.onclick = (e) => {
      const hit = e.target.closest("[data-slot]");
      if (hit) selectPanel(n, +hit.dataset.slot);
    };
    wrapper.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key) && e.target.dataset.slot != null) {
        e.preventDefault();
        selectPanel(n, +e.target.dataset.slot);
      }
    };
    wrapper.ondragover = (e) => {
      if (e.dataTransfer.files.length || e.dataTransfer.types.includes("Files"))
        e.preventDefault();
    };
    wrapper.ondrop = (e) => {
      e.preventDefault();
      const hit = e.target.closest("[data-slot]");
      if (!hit || !e.dataTransfer.files.length) return;
      armed = null;
      go(n, +hit.dataset.slot);
      imageIntoPanel(e.dataTransfer.files[0]);
    };
    return wrapper;
  }
  function renderStage() {
    const [start, count] = pageGroup(page, spread);
    stage.replaceChildren(
      ...Array.from({ length: count }, (_, i) => renderSheet(start + i)),
    );
    stage.classList.toggle("two", count === 2);
    $("#storyNumber").textContent = `Seite ${page + 1} / ${doc.pages.length}`;
    $("#boardLayout").value = pg().layout;
    $("#storyPairs").setAttribute("aria-pressed", spread);
    $("#backStory").disabled = start === 0;
    $("#nextStory").disabled = start + count >= doc.pages.length;
    $("#moveBack").disabled = page === 0;
    $("#moveForward").disabled = page === doc.pages.length - 1;
  }
  function redraw() {
    cancelAnimationFrame(renderFrame);
    renderFrame = requestAnimationFrame(() => {
      if (!readyBoard()) return;
      renderStage();
      const thumb = strip.children[page]?.firstElementChild;
      if (thumb) renderThumb(thumb);
      historyButtons();
    });
  }
  function go(n, i = 0) {
    if (!doc.pages[n]) return;
    if (page !== n) clearObjectSelection();
    page = n;
    pi = i;
    render();
  }
  function movePage(i, j) {
    if (!doc.pages[i] || !doc.pages[j] || i === j) return;
    save();
    clearObjectSelection();
    doc.pages.splice(j, 0, ...doc.pages.splice(i, 1));
    go(j);
    persist();
  }
  function selectPanel(n, i) {
    if (page !== n) clearObjectSelection();
    page = n;
    pi = i;
    if (armed) {
      assignStoryCard(i, armed);
      armed = null;
    }
    render();
  }
  $("#storyPairs").onclick = () => {
    spread = !spread;
    renderStage();
  };
  $("#backStory").onclick = () => go(pageGroup(page, spread)[0] - 1);
  $("#nextStory").onclick = () => {
    const [i, n] = pageGroup(page, spread);
    go(i + n);
  };
  $("#moveBack").onclick = () => movePage(page, page - 1);
  $("#moveForward").onclick = () => movePage(page, page + 1);
  $("#storyAdd").onclick = () => {
    save();
    doc.pages.splice(page + 1, 0, blank());
    go(page + 1);
  };
  $("#boardLayout").onchange = (e) => {
    const value = +e.target.value,
      p = pg();
    if (value === p.layout) return;
    const next = rects({ ...p, layout: value });
    if (
      rects()
        .slice(next.length)
        .some((_, k) => {
          const q = p.panels[next.length + k];
          return q.img || q.ink.length || q.plan || q.lines || q.tone;
        }) &&
      !confirm(
        "Einige Panels werden ausgeblendet. Ihre Inhalte bleiben im bisherigen Layout erhalten. Wechseln?",
      )
    ) {
      e.target.value = p.layout;
      return;
    }
    save();
    if (p.layout === 6 && !p.frameWidth) p.frameWidth = 6;
    if (value === 6) p.frameWidth = 0;
    p.layout = value;
    pi = 0;
    render();
  };
  function renderCards() {
    const term = $("#cardQuery").value.toLowerCase().trim();
    const used = new Map();
    doc.pages.forEach((p, n) => {
      const frames = rects(p);
      for (const b of p.items)
        if (b.cue && !used.has(b.cue))
          used.set(b.cue, [
            n,
            Math.max(
              0,
              frames.findIndex((r) => inPanel(r, b.x, b.y)),
            ),
          ]);
      frames.forEach((r, j) => {
        for (const id of p.panels[j].plan?.refs || [])
          if (!used.has(id)) used.set(id, [n, j]);
      });
    });
    let last = null;
    cards.innerHTML =
      storyCards()
        .map((c, k) => {
          if (
            ![c.scene, c.text, c.role, cardLabel(c)]
              .join(" ")
              .toLowerCase()
              .includes(term)
          )
            return "";
          const dest = used.get(c.id);
          const scene = c.sceneId || c.scene;
          const titleCard = isSceneCaption(c);
          const arrows = `<button data-up="${k}" title="Szene nach oben" aria-label="Szene nach oben">↑</button>
            <button data-down="${k}" title="Szene nach unten" aria-label="Szene nach unten">↓</button>`;
          const header =
            scene !== last && !titleCard
              ? `<div class="sceneTitle"><b>${esc(c.scene || "Ohne Szene")}</b>${arrows}</div>`
              : "";
          const body = titleCard
            ? `<span class="sceneTitle">${esc(c.text)}</span><b>Szene · Caption für Ort & Zeit</b>`
            : `<b>${esc(c.role ? c.role + " · " : "")}${storyKinds[c.kind]}</b><span>${esc(c.text)}</span>`;
          last = scene;
          return (
            header +
            `<div class="storyCard" data-card="${k}" aria-current="${armed === c}">
        <button class="cardBody" title="Ins Panel ziehen oder auswählen">${body}</button>
        <div class="row">${dest ? `<button data-locate="${dest.join(",")}">✓ S. ${dest[0] + 1} · P. ${dest[1] + 1}</button>` : titleCard ? "<small>Optional</small>" : "<small>Offen</small>"}
        ${titleCard ? arrows : ""}
        ${!c.source ? '<button class="editCard" title="Karte ändern">' + icon("pen-line") + "</button>" : ""}
        <button class="assignCard" title="In gewähltes Panel einfügen">${icon("plus")}</button></div></div>`
          );
        })
        .join("") ||
      `<p>${term ? "Keine Treffer." : "Lade ein Skript oder beginne mit einer eigenen Karte. Eine Szene kann sich über mehrere Seiten erstrecken."}</p>`;
    for (const card of cards.querySelectorAll("[data-card]")) {
      const c = storyCards()[+card.dataset.card],
        handle = card.firstElementChild;
      handle.onclick = () => {
        armed = armed === c ? null : c;
        renderCards();
        message();
        if (armed) tab(1);
      };
      handle.onpointerdown = (e) => {
        if (e.button || !e.isPrimary || e.pointerType === "touch") return;
        dragCard = { x: e.clientX, y: e.clientY, id: e.pointerId };
        handle.setPointerCapture(e.pointerId);
      };
      handle.onpointermove = (e) => {
        if (e.pointerId !== dragCard?.id) return;
        if (
          !dragCard.ghost &&
          Math.hypot(e.clientX - dragCard.x, e.clientY - dragCard.y) < 6
        )
          return;
        if (!dragCard.ghost) {
          dragCard.ghost = document.createElement("div");
          dragCard.ghost.className = "boardGhost";
          dragCard.ghost.textContent = c.text;
          root.append(dragCard.ghost);
        }
        const rect = root.getBoundingClientRect(),
          scale = rect.width / root.offsetWidth;
        dragCard.ghost.style.left = (e.clientX - rect.left) / scale + 12 + "px";
        dragCard.ghost.style.top = (e.clientY - rect.top) / scale + 10 + "px";
        root.querySelector(".over")?.classList.remove("over");
        document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-slot]")
          ?.classList.add("over");
      };
      handle.onpointercancel =
        handle.onlostpointercapture =
        handle.onpointerup =
          (e) => {
            if (dragCard?.id !== e.pointerId) return;
            const ghost = dragCard.ghost;
            dragCard = null;
            if (!ghost) return;
            ghost.remove();
            root.querySelector(".over")?.classList.remove("over");
            const hit = document
              .elementFromPoint(e.clientX, e.clientY)
              ?.closest("[data-slot]");
            if (hit && e.type === "pointerup") {
              armed = c;
              selectPanel(+hit.dataset.sheet, +hit.dataset.slot);
            } else renderCards();
          };
      card.querySelector(".assignCard").onclick = () => {
        armed = c;
        selectPanel(page, pi);
        tab(1);
      };
      const locate = card.querySelector("[data-locate]");
      if (locate)
        locate.onclick = () => {
          armed = null;
          go(...locate.dataset.locate.split(",").map(Number));
          tab(1);
        };
      const edit = card.querySelector(".editCard");
      if (edit) edit.onclick = () => editCard(c);
    }
    for (const b of cards.querySelectorAll("[data-up],[data-down]"))
      b.onclick = () =>
        moveScene(
          +(b.dataset.up ?? b.dataset.down),
          b.dataset.up != null ? -1 : 1,
        );
  }
  function moveScene(k, delta) {
    const groups = new Map();
    const key = (c) => c.sceneId || c.scene;
    for (const c of storyCards()) {
      if (!groups.has(key(c))) groups.set(key(c), []);
      groups.get(key(c)).push(c);
    }
    const ids = [...groups.keys()],
      i = ids.indexOf(key(storyCards()[k]));
    if (i + delta < 0 || i + delta >= ids.length) return;
    save();
    ids.splice(i + delta, 0, ...ids.splice(i, 1));
    doc.script = ids.flatMap((id) => groups.get(id));
    render();
  }
  function editCard(c) {
    const scenes = [
      ...new Set(
        storyCards()
          .map((a) => a.scene)
          .filter(Boolean),
      ),
    ];
    const box = storyDialog(
      c ? "Karte ändern" : "Neue Karte",
      `
      <label>Szene<input id="sceneName" list="sceneList" placeholder="z. B. Die Landung" value="${esc(c?.scene ?? scenes.at(-1) ?? "")}"></label>
      <datalist id="sceneList">${scenes.map((s) => `<option value="${esc(s)}"></option>`).join("")}</datalist>
      <label>Art<select id="storyKind">${storyKinds.map((s, i) => `<option value="${i}">${s}</option>`).join("")}</select></label>
      <label>Figur<input id="storyRole" value="${esc(c?.role || "")}"></label>
      <label>Text<textarea id="storyText">${esc(c?.text || "")}</textarea></label>
      <p>Platzierte Texte kannst du separat im Panel bearbeiten.</p>
      <button id="saveCard" class="yellow wide">Speichern</button>
      ${c ? '<button id="removeCard" class="border wide">Karte entfernen</button>' : ""}`,
    );
    const kind = box.querySelector("#storyKind");
    kind.value = c?.kind ?? 0;
    kind.onchange = () =>
      (box.querySelector("#storyRole").parentElement.hidden = ![0, 4].includes(
        +kind.value,
      ));
    kind.onchange();
    box.querySelector("#saveCard").onclick = () => {
      const text = box.querySelector("#storyText").value.trim();
      if (!text) return box.querySelector("#storyText").focus();
      const scene = box.querySelector("#sceneName").value.trim();
      const card = {
        text,
        kind: +kind.value,
        role: [0, 4].includes(+kind.value)
          ? box.querySelector("#storyRole").value.trim()
          : "",
        scene,
        sceneId: storyCards().find((a) => a.scene === scene)?.sceneId || "",
        id: c?.id || crypto.randomUUID(),
      };
      save();
      if (c) doc.script = doc.script.map((a) => (a === c ? card : a));
      else {
        const list = storyCards().slice();
        const pos = list.findLastIndex((a) => a.scene === scene);
        list.splice(pos < 0 ? list.length : pos + 1, 0, card);
        doc.script = list;
      }
      armed = null;
      $("#cardQuery").value = "";
      box.close();
      render();
      cards
        .querySelector(`[data-card="${doc.script.indexOf(card)}"]`)
        ?.scrollIntoView({ block: "nearest" });
    };
    if (c)
      box.querySelector("#removeCard").onclick = () => {
        if (
          !confirm("Karte löschen? Bereits platzierte Texte bleiben erhalten.")
        )
          return;
        save();
        doc.script = doc.script.filter((a) => a !== c);
        detachStoryCard(c.id);
        armed = null;
        box.close();
        render();
      };
  }
  async function imageIntoPanel(file) {
    const q = active();
    if (!file) return;
    if (q.locked) return message("Das Panelbild ist gesperrt.");
    if (q.img && !confirm("Bild im gewählten Panel ersetzen?")) return;
    try {
      const im = await loadImage(await read(file));
      if (!readyBoard() || q !== active()) return;
      save();
      setPanelImage(q, im);
      render();
    } catch {
      message("Bild konnte nicht geladen werden.");
    }
  }
  function renderPlan() {
    const q = active(),
      data = q.plan || {},
      r = rects()[pi],
      texts = panelTexts(pg(), r);
    const notes = (data.refs || [])
      .map((id) => storyCards().find((c) => c.id === id))
      .filter(Boolean);
    plan.innerHTML = `
      <div class="row"><strong>Panel ${pi + 1}</strong>
      ${arrow("panelEarlier", "Mit vorigem Panel tauschen", -1)}
      ${arrow("panelLater", "Mit nächstem Panel tauschen", 1)}</div>
      <label class="planStatus state${data.status || 0}"><i></i><select id="panelState" aria-label="Bearbeitungsstatus">${storyStates.map((s, i) => `<option value="${i}">${s}</option>`).join("")}</select></label>
      <div class="row">${button("sketchPanel", "Skizze", "pencil", "border")}${button("planImage", "Bild", "image", "border")}
      <input hidden type="file" id="boardImage" accept="image/*"></div>
      ${sketchLayer(q) ? button("showSketch", sketchLayer(q).visible ? "Skizze ausblenden" : "Skizze einblenden", "eye") : ""}
      ${Object.entries(planFields)
        .map(
          ([k, name]) => `<label>${name}
      ${["summary", "notes"].includes(k) ? `<textarea data-plan="${k}">${esc(data[k] || "")}</textarea>` : `<input data-plan="${k}" value="${esc(data[k] || "")}">`}</label>`,
        )
        .join("")}
      <strong>Planungskarten</strong>
      ${notes.map((c, i) => `<div class="planNote"><button data-unlink="${i}" title="Zuordnung lösen">${icon("x")}</button><b>${storyKinds[c.kind]}</b><p>${esc(c.text)}</p></div>`).join("") || "<small>Handlung und Hinweise hier zuordnen. Sie erscheinen nur im Storyboard.</small>"}
      <strong>Lettering</strong>
      ${
        texts
          .map((b, k) => {
            const c = cueFor(b),
              locked = b.locked || b.hidden || b.fx;
            return `<div class="planText"><label>${esc(c?.role || (b.shape === 5 ? "Caption" : b.shape === 4 ? "Text" : "Sprechblase"))}
        <textarea data-line="${k}" ${locked ? "readonly" : ""}>${esc(b.text)}</textarea></label>
        ${c && c.text !== b.text ? "<small>Eigene Comicfassung</small>" : ""}
        <div class="row">
        <button data-open="${k}">Editor</button>
        ${!locked && b.shape < 4 && !b.marks?.length && !b.glyphs?.length ? `<button data-split="${k}" title="Am Textcursor teilen">Teilen</button>` : ""}
        ${!locked && c?.role && b.shape < 4 ? `<button data-role="${k}" title="Gestaltung für diese Figur übernehmen">Rollenstil</button>` : ""}
        </div></div>`;
          })
          .join("") ||
        "<small>Dialoge und Effekte aus der Kartenliste ins Panel ziehen.</small>"
      }`;
    $("#panelEarlier").disabled = !pi;
    $("#panelLater").disabled = pi === rects().length - 1;
    function swap(delta) {
      if (swapStoryPanels(pi, pi + delta)) {
        pi += delta;
        render();
      } else
        message("Entsperre die beteiligten Bilder und Texte vor dem Tauschen.");
    }
    $("#panelEarlier").onclick = () => swap(-1);
    $("#panelLater").onclick = () => swap(1);
    $("#panelState").value = data.status ?? 0;
    $("#panelState").onchange = (e) => {
      save();
      ensurePlan(q).status = +e.target.value;
      render();
    };
    $("#sketchPanel").onclick = () => storySketch(pi, render);
    if ($("#showSketch"))
      $("#showSketch").onclick = () => {
        save();
        const l = sketchLayer(q);
        l.visible = !l.visible;
        render();
      };
    $("#planImage").onclick = () => $("#boardImage").click();
    $("#boardImage").onchange = (e) => imageIntoPanel(e.target.files[0]);
    for (const input of plan.querySelectorAll("[data-plan],[data-line]")) {
      let started = false;
      input.onblur = () => (started = false);
      input.oninput = () => {
        if (!started) {
          save();
          started = true;
        }
        if (input.dataset.plan) ensurePlan(q)[input.dataset.plan] = input.value;
        else {
          const b = texts[+input.dataset.line];
          shiftMarks(b, input.value);
          b.text = input.value;
          redraw();
        }
        persist();
        historyButtons();
      };
    }
    for (const b of plan.querySelectorAll("[data-unlink]"))
      b.onclick = () => {
        save();
        q.plan.refs = q.plan.refs.filter(
          (id) => id !== notes[+b.dataset.unlink].id,
        );
        render();
      };
    for (const b of plan.querySelectorAll("[data-open]"))
      b.onclick = () => openEditor(texts[+b.dataset.open]);
    for (const el of plan.querySelectorAll("[data-role]"))
      el.onclick = () => {
        const b = texts[+el.dataset.role],
          role = cueFor(b).role;
        if (
          !confirm(
            "Schrift, Farben und Blasenstil für „" +
              role +
              "“ auf alle ungesperrten Dialoge dieser Figur und neue Karten anwenden?",
          )
        )
          return;
        save();
        for (const p of doc.pages)
          for (const t of p.items)
            if (t.shape < 4 && sameRole(cueFor(t), cueFor(b))) {
              delete t.roleStyle;
              if (!t.locked) copyRoleStyle(b, t);
            }
        b.roleStyle = 1;
        render();
      };
    for (const el of plan.querySelectorAll("[data-split]"))
      el.onclick = () => {
        const k = +el.dataset.split,
          b = texts[k];
        const input = plan.querySelector(`[data-line="${k}"]`),
          at = input.selectionStart;
        const left = b.text.slice(0, at).trim(),
          right = b.text.slice(at).trim();
        if (!left || !right) {
          input.focus();
          return message(
            "Setze den Cursor zwischen zwei Wörter und wähle Teilen.",
          );
        }
        save();
        const source = dialogueStream([b]);
        const start = b.text.indexOf(left);
        const next = dialogueSlice(
          structuredClone(b), source, b.text.lastIndexOf(right), b.text.length,
        );
        next.id = Math.random();
        delete next.roleStyle;
        dialogueSlice(b, source, start, start + left.length);
        delete b.flowTo;
        b.link = next.id;
        next.y = clamp(
          b.y + measure(b).h / 2 + measure(next).h / 2 + 15,
          r[1] + 20,
          r[1] + r[3] - 20,
        );
        next.x = clamp(b.x + 40, r[0] + 30, r[0] + r[2] - 30);
        pg().items.splice(pg().items.indexOf(b) + 1, 0, next);
        clearObjectSelection();
        render();
      };
  }
  function render() {
    if (!readyBoard()) return;
    if (!rects()[pi]) pi = 0;
    const scroll = plan.scrollTop;
    renderCards();
    renderStrip();
    renderStage();
    renderPlan();
    plan.scrollTop = scroll;
    message();
    historyButtons();
  }
  function openEditor(b) {
    edit = true;
    const n = page,
      i = pi;
    switchPage(n);
    pi = i;
    if (b && editableObject(b))
      setObjectSelection(withGroups([pg().items.indexOf(b)]));
    else mode = "Panels";
    modal.close();
  }
  $("#storyEdit").onclick = () => openEditor();
  $("#storyUndo").onclick = () => {
    armed = null;
    restore(past, future);
    render();
  };
  $("#storyRedo").onclick = () => {
    armed = null;
    restore(future, past);
    render();
  };
  $("#newCard").onclick = () => editCard();
  $("#cardQuery").oninput = renderCards;
  function compare(data) {
    try {
      storyImport(data, () => {
        armed = null;
        $("#cardQuery").value = "";
        render();
        tab(0);
      });
    } catch {
      message("Die Datei enthält kein lesbares Skript.");
    }
  }
  $("#storyLoad").onclick = () => $("#storyFile").click();
  $("#storyFile").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const source = await f.text();
      if (readyBoard())
        compare({ source, format: f.name.split(".").pop().toLowerCase() });
    } catch {
      message("Die Datei konnte nicht gelesen werden.");
    }
  };
  modal.addEventListener(
    "close",
    () => {
      observer.disconnect();
      cancelAnimationFrame(renderFrame);
      modal.classList.remove("storyWindow");
      modal.removeAttribute("aria-label");
      if (!edit) selectTool("Auswahl");
      queueThumb(true);
      fit();
      ui();
    },
    { once: true },
  );
  render();
  if (importFile) compare(importFile);
}
