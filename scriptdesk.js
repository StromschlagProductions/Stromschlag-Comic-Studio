// Script imports are local snapshots. Keep the selected text and source IDs, not the entire project.
icons.caption = [
  ["rect", { x: 2, y: 4, width: 20, height: 16, rx: 1 }],
  ["path", { d: "M6 9h12M6 14h8" }],
];
icons.script = [
  ["path", { d: "M5 2h10l4 4v16H5zM14 2v5h5M8 11h8M8 15h8M8 19h5" }],
];
const captionStyles = [
  { fill: "#ffdc60", color: "#141414", font: 2, bold: true, italic: false },
  { fill: "#fff7e2", color: "#19191b", font: 0, bold: false, italic: true },
  { fill: "#1e2631", color: "#ffffff", font: 2, bold: false, italic: false },
];
function caption(x, y, text) {
  return balloon(x, y, text, {
    ...base,
    ...captionStyles[0],
    shape: 5,
    align: 0,
    radius: 0,
    outline: 2,
    padding: 10,
    lettering: false,
    width: 225,
    opacity: 100,
  });
}
function captionControls() {
  return group(
    "<label>Caption-Vorlagen</label>" +
      row(
        ["Ort & Zeit", "Gedanke", "Off"]
          .map((name, i) => btn("captionStyle:" + i, null, name, "border"))
          .join(""),
      ),
  );
}
const cueNames = storyKinds.slice(0, 3);
let pendingCue = null,
  cueDrag = null;
function readScript(source, format, planning = false) {
  if (!["stromscript", "txt", "fountain"].includes(format)) throw Error();
  const cards = [];
  let documentId = "",
    sceneId = "";
  let roleId = "",
    scene = "",
    role = "";
  function add(kind, text, id) {
    text = text.trim();
    if (text)
      cards.push({
        kind,
        text,
        scene,
        ...(sceneId ? { sceneId } : {}),
        ...(format === "stromscript" && id ? { source: true, documentId } : {}),
        role: kind === 0 || kind === 4 ? role : "",
        ...(roleId && (kind === 0 || kind === 4) ? { roleId } : {}),
        id: id || crypto.randomUUID(),
      });
  }
  if (format === "stromscript") {
    const d = JSON.parse(source);
    if (
      d.format !== "stromscript" ||
      ![1, 2].includes(d.version) ||
      !Array.isArray(d.blocks)
    )
      throw Error();
    if (typeof d.documentId === "string") documentId = d.documentId;
    for (const block of d.blocks) {
      const t = block.runs
        .map((r) => r[0])
        .join("")
        .replaceAll("\u2028", "\n")
        .trim();
      switch (block.kind) {
        case 0:
          sceneId = block.id || crypto.randomUUID();
          scene = t;
          // The scene heading doubles as an optional caption, keyed by its block ID.
          add(1, scene, sceneId);
          roleId = "";
          role = "";
          break;
        case 2:
          roleId = typeof block.role === "string" ? block.role : "";
          role = t;
          break;
        case 3:
          add(0, t, block.id);
          break;
        case 6:
          add(2, t.replace(/^SFX:\s*/i, ""), block.id);
          break;
        case 1:
          if (/^CAPTION:/i.test(t)) add(1, t.slice(8), block.id);
          else if (planning) add(3, t, block.id);
          break;
        default: {
          const kind = { 4: 4, 5: 5, 7: 6, 8: 7, 9: 8, 10: 10 }[block.kind];
          if (planning && kind != null) add(kind, t, block.id);
        }
      }
    }
  } else {
    let speaking = false;
    for (let line of source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\[\[[\s\S]*?\]\]/g, "")
      .split(/\r?\n/)) {
      const t = line.trim();
      if (!t) {
        if (format === "fountain" && !speaking) role = "";
        continue;
      }
      if (/^(?:\.|INT\.|EXT\.|INT\.\/EXT\.|#|SZENE:)/i.test(t)) {
        scene = t.replace(/^(?:\.|#+|SZENE:)\s*/i, "");
        role = "";
        speaking = false;
        continue;
      }
      const tagged = t.match(/^!?(CAPTION|SFX|DIALOG):\s*(.+)$/i);
      if (tagged) {
        role = "";
        speaking = false;
        add(
          { CAPTION: 1, SFX: 2, DIALOG: 0 }[tagged[1].toUpperCase()],
          tagged[2],
        );
        continue;
      }
      if (format === "txt") {
        const parts = t.match(/^([^:]{1,48}):\s*(.+)$/);
        role = parts?.[1] || "";
        add(0, parts?.[2] || t);
        continue;
      }
      if (
        t.startsWith("@") ||
        (!speaking && /^[\p{Lu}][\p{Lu}\d .'’-]*$/u.test(t))
      ) {
        role = t.replace(/^@/, "");
        speaking = true;
        continue;
      }
      if (t.startsWith("(")) continue;
      if (/^[!>=]/.test(t)) {
        role = "";
        speaking = false;
        continue;
      }
      if (role) {
        add(0, t);
        speaking = false;
      }
    }
  }
  if (!cards.length || !validScript(cards)) throw Error();
  return cards;
}
function validScript(cards) {
  return (
    Array.isArray(cards) &&
    cards.every(
      (c) =>
        c &&
        Number.isInteger(c.kind) &&
        c.kind >= 0 &&
        c.kind < storyKinds.length &&
        (c.roleId == null || typeof c.roleId === "string") &&
        (c.sceneId == null || typeof c.sceneId === "string") &&
        (c.documentId == null || typeof c.documentId === "string") &&
        (c.source == null || typeof c.source === "boolean") &&
        [c.text, c.id, c.scene, c.role].every((v) => typeof v === "string"),
    ) &&
    new Set(cards.map((c) => c.id)).size === cards.length
  );
}
function scriptList() {
  const cards = doc.script || [],
    placed = new Map();
  doc.pages.forEach((p, i) =>
    p.items.forEach((b, j) => {
      if (b.cue) placed.set(b.cue, [i, j]);
    }),
  );
  pendingCue = null;
  let last = "";
  const html = cards
    .map((c, i) => {
      if (c.kind > 2) return "";
      const dest = placed.get(c.id);
      const scene = c.sceneId || c.scene;
      const heading =
        last !== scene && c.scene && !isSceneCaption(c)
          ? "<h3>" + esc(c.scene) + "</h3>"
          : "";
      last = scene;
      return (
        heading +
        `<div class="cueRow"><button class="cueCard ${dest ? "placed" : ""}" data-cue="${i}"><strong>${esc(c.role || cardLabel(c))}</strong><span>${esc(c.text)}</span></button>${dest ? btn("locateCue:" + i, null, "✓ S. " + (dest[0] + 1), "cuePage", "Zur Platzierung") : ""}</div>`
      );
    })
    .join("");
  return (
    group(
      wide("storyboard", "panels-top-left", "Storyboard öffnen", "yellow") +
        wide("importScript", "folder-open", "Skript laden") +
        "<small>.stromscript · .fountain · .txt</small>" +
        wide("writeCue", "plus", "Text hinzufügen") +
        (cards.length ? wide("clearScript", null, "Liste entfernen") : ""),
    ) +
    (cards.length
      ? `<p>${cards.filter((c) => c.kind < 3 && placed.has(c.id)).length} von ${cards.filter((c) => c.kind < 3).length} platziert</p><p>Karte ziehen oder antippen und auf die Seite tippen. Auf einem Text ersetzt sie den Inhalt.</p>${html}`
      : "<p>Lade dein Skript aus Stromscript oder lege einzelne Texte an. Ziehe eine Szene als Caption für Ort und Zeit auf die Seite.</p>")
  );
}
function placeCue(index, x, y) {
  const c = doc.script?.[index];
  if (!c || x < 0 || x > 1000 || y < 0 || y > H) return;
  save();
  const hit = hitLetter(x, y, 1);
  let b = pg().items[hit];
  if (b) {
    b.text = c.text;
    delete b.marks;
    delete b.glyphs;
  } else {
    b = makeCue(c, x, y);
    const r = measure(b);
    b.x = clamp(x, r.w / 2, 1000 - r.w / 2);
    b.y = clamp(y, r.h / 2, H - r.h / 2);
    b.tx = clamp(b.x + 80, 0, 1000);
    b.ty = clamp(b.y + r.h / 2 + 65, 0, H);
    pg().items.push(b);
  }
  b.cue = c.id;
  pendingCue = null;
  ui();
}
function scriptAction(a, v) {
  if (a === "clearScript") {
    if (
      confirm(
        "Alle Skript- und Storyboardkarten entfernen? Platzierte Texte und Panelnotizen bleiben erhalten.",
      )
    ) {
      save();
      delete doc.script;
      delete doc.scriptId;
      for (const p of doc.pages) {
        for (const q of p.panels) if (q.plan) q.plan.refs = [];
        for (const b of p.items) {
          delete b.cue;
          delete b.roleStyle;
        }
      }
      ui();
    }
    return true;
  }
  if (a === "importScript") {
    $("#scriptFile").click();
    return true;
  }
  if (a === "writeCue") {
    dialog(
      "Text hinzufügen",
      '<select id="cueKind">' +
        cueNames.map((n) => "<option>" + n + "</option>").join("") +
        '</select><textarea id="cueText" placeholder="Text für die Seite"></textarea>' +
        wide("addCue", null, "Hinzufügen", "yellow"),
    );
    $("#cueText").focus();
    return true;
  }
  if (a === "addCue") {
    const text = $("#cueText").value.trim();
    if (text) {
      save();
      doc.script = [
        ...(doc.script || []),
        {
          text,
          kind: $("#cueKind").selectedIndex,
          id: crypto.randomUUID(),
          role: "",
          scene: "",
        },
      ];
      ui();
      $("aside").scrollTop = $("aside").scrollHeight;
    }
    return true;
  }
  if (a === "locateCue") {
    const id = doc.script[v].id;
    const dest = doc.pages.findIndex((p) => p.items.some((b) => b.cue === id));
    switchPage(dest);
    const i = pg().items.findIndex((b) => b.cue === id);
    if (editableObject(pg().items[i])) setObjectSelection(withGroups([i]));
    else toast("Objekt gesperrt oder ausgeblendet");
    ui();
    return true;
  }
  return false;
}
function setupScript() {
  $("#scriptFile").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const project = doc;
    try {
      const source = await f.text(),
        format = f.name.split(".").pop().toLowerCase();
      if (doc !== project) return;
      if (
        doc.script?.length ||
        (format === "stromscript" &&
          readScript(source, format, true).some((c) => c.kind > 2))
      ) {
        return openStoryboard({ source, format });
      }
      const cards = readScript(source, format);
      if (doc !== project) return;
      save();
      doc.script = cards;
      doc.scriptId = storyDocumentId(source, format);
      selectTool("Skript");
      ui();
    } catch {
      toast(
        "Kein lesbares Skript mit Dialogen, Captions oder Effekten gefunden.",
      );
    }
  };
  const sidebar = $("aside");
  sidebar.addEventListener("pointerdown", (e) => {
    const card = e.target.closest("[data-cue]");
    if (!card || e.button !== 0 || cueDrag) return;
    card.setPointerCapture(e.pointerId);
    cueDrag = {
      card,
      index: +card.dataset.cue,
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
    };
  });
  sidebar.addEventListener("pointermove", (e) => {
    const d = cueDrag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.ghost && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) {
      d.ghost = d.card.cloneNode(true);
      d.ghost.removeAttribute("data-cue");
      d.ghost.id = "cueGhost";
      document.body.append(d.ghost);
    }
    if (d.ghost)
      d.ghost.style.transform = `translate(${e.clientX + 12}px,${e.clientY + 12}px)`;
  });
  function finish(e) {
    const d = cueDrag;
    if (!d || d.id !== e.pointerId) return;
    cueDrag = null;
    d.ghost?.remove();
    if (e.type !== "pointerup" || mode !== "Skript") return;
    if (d.ghost) {
      if (document.elementFromPoint(e.clientX, e.clientY) === canvas)
        placeCue(d.index, ...point(e));
    } else {
      sidebar.querySelector(".cueCard.on")?.classList.remove("on");
      pendingCue = d.index;
      d.card.classList.add("on");
    }
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    sidebar.addEventListener(name, finish);
}
