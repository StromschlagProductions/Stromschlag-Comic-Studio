let pencilOnly = true,
  ready = false,
  db,
  timer,
  uiScale = 100;
function persist() {
  queueThumb();
  if (!ready || !db) return;
  clearTimeout(timer);
  $("#status").textContent = "Speichert …";
  timer = setTimeout(() => {
    if (!drag) storeSession();
  }, 950);
}
function storeSession() {
  if (!db || !ready) return;
  clearTimeout(timer);
  try {
    const tx = db.transaction("session", "readwrite");
    let images = {};
    for (let p of doc.pages)
      for (let { img } of p.panels)
        if (img?.startsWith("image")) images[img] = assets[img].src;
    tx.objectStore("session").put(
      {
        doc,
        page,
        images,
        fxSaved,
        customFonts,
        profiles,
        styles,
        defaults,
        uiScale,
        pencilOnly,
        gestureVersion: 1,
        dialogueVersion: 1,
        order,
        recent,
        sortMode,
      },
      "editor",
    );
    tx.oncomplete = () => ($("#status").textContent = "Lokal gesichert");
    tx.onabort = () =>
      ($("#status").textContent = "Speicher voll · Projekt exportieren");
  } catch {
    $("#status").textContent = "Bitte Projekt exportieren";
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) storeSession();
});
async function resume() {
  try {
    db = await new Promise((ok, no) => {
      let req = indexedDB.open("StromschlagComicStudio", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("session");
      req.onsuccess = () => ok(req.result);
      req.onerror = no;
    });
    let data = await new Promise((ok, no) => {
      let req = db.transaction("session").objectStore("session").get("editor");
      req.onsuccess = () => ok(req.result);
      req.onerror = no;
    });
    $("#status").textContent = "Lokale Sicherung aktiv";
    if (!data) return;
    fxSaved = data.fxSaved || [];
    for (let f of data.customFonts) await restoreFont(f, true);
    for (let [k, src] of Object.entries(data.images))
      assets[k] = await loadImage(src);
    ({ doc, page, profiles, styles, defaults, uiScale } = data);
    defaults = { ...base, ...defaults };
    if (defaults.size === 36 && !data.dialogueVersion)
      defaults.size = base.size;
    pencilOnly = data.gestureVersion === 1 ? data.pencilOnly : true;
    order = data.order ?? [];
    recent = data.recent ?? [];
    sortMode = data.sortMode ?? "manual";
    selected = pg().items.length ? 0 : -1;
    setScale(uiScale);
  } catch {
    db = null;
    $("#status").textContent = "Bitte manuell speichern";
  }
}
function projectData() {
  let images = {},
    used = new Set();
  for (let p of doc.pages) {
    for (let { img } of p.panels)
      if (img?.startsWith("image")) images[img] = assets[img].src;
    for (let b of p.items) used.add(b.font);
  }
  let copy = structuredClone(doc),
    fileFonts = [],
    settings = {},
    ids = {};
  for (let i of used) {
    ids[i] = i < 6 ? i : 5 + fileFonts.push(customFonts[i - 6]);
    if (profiles[i]) settings[ids[i]] = profiles[i];
  }
  for (let p of copy.pages) for (let b of p.items) b.font = ids[b.font];
  return {
    version: 2,
    doc: copy,
    images,
    customFonts: fileFonts,
    profiles: settings,
  };
}
function validateProject(data) {
  if (!Array.isArray(data.doc?.pages) || !data.doc.pages.length) throw Error();
  if (data.doc.script && !validScript(data.doc.script)) throw Error();
  for (let p of data.doc.pages) {
    for (const c of [p.paperColor, p.frameColor])
      if (c != null && !/^#[a-f0-9]{6}$/i.test(c)) throw Error();
    if (
      p.heights != null &&
      (!Array.isArray(p.heights) ||
        p.heights.length !== 3 ||
        !p.heights.every((v) => Number.isFinite(v) && v >= 11.99) ||
        Math.abs(p.heights.reduce((s, v) => s + v, 0) - 100) > 0.01)
    )
      throw Error();

    if (
      !Number.isInteger(p.layout) ||
      ![0, 1, 2, 3].includes(p.frameStyle ?? 0) ||
      !Number.isFinite(p.frameWidth ?? 6) ||
      p.frameWidth < 0 ||
      p.frameWidth > 20 ||
      ![
        p.gap,
        p.column,
        p.split,
        p.col0 ?? 50,
        p.col1 ?? 50,
        p.col2 ?? 50,
      ].every(Number.isFinite)
    )
      throw Error();
    for (let q of p.panels) {
      if (
        q.mask != null &&
        (!Array.isArray(q.mask) ||
          q.mask.length < 3 ||
          q.mask.length > 24 ||
          !q.mask.every(
            (pair) =>
              Array.isArray(pair) &&
              pair.length === 2 &&
              pair.every((t) => Number.isFinite(t) && t >= 0 && t <= 1),
          ))
      )
        throw Error();
      if (
        ![q.dx, q.dy, q.scale, q.fit ?? 0].every(Number.isFinite) ||
        !Array.isArray(q.ink) ||
        !validLayers(q)
      )
        throw Error();
      if (q.img && !/^(sample[012]|image[.0-9e-]+)$/.test(q.img)) throw Error();
    }
    for (let b of p.items) {
      if (
        typeof b.text !== "string" ||
        !Number.isInteger(b.font) ||
        b.font < 0 ||
        b.font >= 6 + data.customFonts.length
      )
        throw Error();
      for (let [k, v] of Object.entries({ ...base, ...b })) {
        if (k === "fx") {
          if (b.shape !== 4 || !validFX(v)) throw Error();
        } else if (k === "cue") {
          if (typeof v !== "string") throw Error();
        } else if (k === "lettering") {
          if (typeof v !== "boolean") throw Error();
        } else if (["fill", "color", "border"].includes(k)) {
          if (!/^#[a-f0-9]{6}$/i.test(v)) throw Error();
        } else if (
          !["text", "bold", "italic"].includes(k) &&
          !Number.isFinite(v)
        )
          throw Error();
      }
      if (!data.version) {
        b.y *= H / 1250;
        b.ty *= H / 1250;
      }
    }
  }
  for (let p of Object.values(data.profiles || {}))
    for (let key of ["scale", "leading", "tracking", "words"])
      if (p[key] != null && !Number.isFinite(p[key])) throw Error();
  return data;
}
async function exportPNG() {
  outputResolution(true);
  draw(true);
  let svg = $("#vector").cloneNode(true),
    copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  let c = copy.getContext("2d");
  c.drawImage(canvas, 0, 0);
  let ids = [...new Set(pg().items.map((b) => b.font))];
  svg.setAttribute("width", copy.width);
  svg.setAttribute("height", copy.height);
  outputResolution(false);
  draw();
  try {
    await embedFonts(svg, ids);
    const img = await decodeVector(svg);
    c.drawImage(img, 0, 0);
    download(copy.toDataURL(), doc.name + "-" + (page + 1) + ".png");
  } catch {
    toast("PNG-Export fehlgeschlagen");
  }
}
async function embedFonts(svg, ids) {
  let css = "";
  for (let i of ids) {
    if (i >= 6) {
      for (const face of facesOf(customFonts[i - 6])) {
        const { weight, style } = cutStyle(face.slot);
        css += `@font-face{font-family:${family(i)};font-weight:${weight};font-style:${style};src:url(${face.src})}`;
      }
      continue;
    }
    let src =
      i < 3
        ? await read(
            await (
              await fetch(
                [...document.styleSheets[0].cssRules]
                  .find(
                    (r) =>
                      r.style?.fontFamily === family(i) &&
                      r.type === CSSRule.FONT_FACE_RULE,
                  )
                  .style.getPropertyValue("src")
                  .match(/url\(["']?([^"')]+)/)[1],
              )
            ).blob(),
          )
        : null;
    if (src)
      css += "@font-face{font-family:" + family(i) + ";src:url(" + src + ")}";
  }
  let style = document.createElementNS(svg.namespaceURI, "style");
  style.textContent = css;
  svg.prepend(style);
}
async function decodeVector(svg) {
  let img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  return img;
}
const categories = ["Dialog", "Titel", "Soundwords", "Erzähler", "Standard"];
function profile(i) {
  return (profiles[i] ??= {
    category: [0, 2, 4, 4, 4, 4][i] ?? 0,
    scale: 100,
    leading: 100,
    tracking: 0,
    words: 0,
    features: {},
  });
}
const features = {
  kern: "Kerning",
  calt: "Kontextvarianten",
  liga: "Ligaturen",
  salt: "Alternativen",
  dlig: "Weitere Ligaturen",
  rand: "Zufallsvarianten",
};
function collections() {
  return [
    ...new Set(
      Object.values(profiles)
        .map((p) => p.collection)
        .filter((v) => typeof v === "string" && v),
    ),
  ].sort((a, b) => a.localeCompare(b, "de"));
}
function collectionOptions() {
  return collections()
    .map(
      (t) => '<option value="group:' + esc(t) + '">★ ' + esc(t) + "</option>",
    )
    .join("");
}
let previewCut = 0,
  chosen = 0,
  comparison = new Set(),
  filter = "Alle",
  sampleText = "";
function browse() {
  chosen = item()?.font ?? defaults.font;
  previewCut = cutIndex(item() || defaults);
  filter = "Alle";
  sampleText = item()?.text || "MAMMUT! Was ist hier los?!";
  dialog(
    "Schriftbibliothek",
    '<div class="row">' +
      btn("uploadFonts", "plus", "Importieren", "border") +
      '<input id="query" placeholder="Schrift suchen"><select id="previewCut" aria-label="Schriftschnitt">' +
      cutNames.map((t) => "<option>" + t + "</option>").join("") +
      '</select></div><textarea id="sample" aria-label="Vorschautext">' +
      esc(sampleText) +
      '</textarea><div class="row"><select id="sortMode" aria-label="Sortierung"><option value="manual">Eigene Reihenfolge</option><option value="name">Name A–Z</option><option value="recent">Zuletzt benutzt</option></select><select id="filter" aria-label="Sammlung">' +
      ["Alle", "Favoriten", "Vergleich", ...categories]
        .map((t) => "<option>" + t + "</option>")
        .join("") +
      collectionOptions() +
      '</select></div><div id="fontList"></div><details id="settings"><summary>Schriftprofil & OpenType</summary><div id="calibrate"></div></details>' +
      row(
        btn("close", null, "Abbrechen", "border") +
          btn(
            "useFont",
            "check",
            item() ? "Übernehmen" : "Als Standard",
            "yellow",
          ),
      ),
  );
  modal.classList.add("library");
  $("#previewCut").selectedIndex = previewCut;
  $("#previewCut").onchange = (e) => {
    previewCut = e.target.selectedIndex;
    refreshSamples();
    draw();
  };
  $("#sortMode").value = sortMode;
  $("#sortMode").onchange = (e) => {
    sortMode = e.target.value;
    renderFonts();
    persist();
  };
  $("#settings").ontoggle = () =>
    $(".picked")?.scrollIntoView({ block: "nearest" });
  dragFonts($("#fontList"));
  $("#query").oninput = renderFonts;
  $("#sample").oninput = (e) => {
    sampleText = e.target.value;
    renderFonts();
  };
  $("#filter").onchange = (e) => {
    filter = e.target.value;
    renderFonts();
  };
  renderFonts();
  choose(chosen);
  $(".picked")?.scrollIntoView({ block: "nearest" });
}
function renderFonts() {
  let list = $("#fontList"),
    q = $("#query").value.toLowerCase();
  list.innerHTML =
    fontIdsInOrder()
      .map((i) => {
        let name = fonts[i];
        let p = profile(i);
        if (
          !name.toLowerCase().includes(q) ||
          !(
            filter === "Alle" ||
            (filter === "Favoriten" && p.star) ||
            (filter === "Vergleich" && comparison.has(i)) ||
            filter === categories[p.category] ||
            (filter === "group:" + p.collection && !!p.collection)
          )
        )
          return "";
        return (
          '<div class="fontRow" data-index="' +
          i +
          '"><div class="grip" title="Ziehen zum Sortieren">' +
          icon("grip-vertical") +
          '</div><button data-pick="' +
          i +
          '"><small>' +
          esc(name) +
          '</small><small class="cuts"></small><span></span></button>' +
          btn("fav:" + i, "star", "", p.star ? "on" : "", "Favorit") +
          btn(
            "compare:" + i,
            "check",
            "",
            comparison.has(i) ? "on" : "",
            "Zum Vergleich",
          ) +
          "</div>"
        );
      })
      .join("") ||
    "<p>Keine Treffer. Setze zum Vergleichen Häkchen bei den Schriften.</p>";
  for (let el of list.querySelectorAll("[data-pick]")) {
    let i = +el.dataset.pick;
    el.onclick = () => choose(i);
    el.onpointerenter = (e) => {
      if (e.pointerType === "mouse" && item()) {
        previewFont = i;
        draw();
      }
    };
    el.onpointerleave = () => {
      previewFont = chosen;
      draw();
    };
  }
  refreshSamples();
}
function refreshSamples() {
  for (let el of $("#fontList").querySelectorAll("[data-index]")) {
    let i = +el.dataset.index,
      span = el.querySelector("span"),
      t = typeStyle({ font: i, size: 25, ...cutFlags(previewCut) });
    el.querySelector(".cuts").textContent = faceSummary(i, previewCut);
    el.classList.toggle("picked", i === chosen);
    span.style.cssText = t.css + ";line-height:" + t.lh + "px";
    span.textContent = sampleText;
  }
}
function choose(i) {
  chosen = i;
  previewFont = i;
  draw();
  refreshSamples();
  let p = profile(i),
    tags = customFonts[i - 6]?.tags || [];
  $("#calibrate").innerHTML = group(
    "<strong>" +
      esc(fonts[i]) +
      '</strong><select id="category">' +
      categories
        .map(
          (s, j) =>
            "<option " +
            (p.category === j ? "selected" : "") +
            ">" +
            s +
            "</option>",
        )
        .join("") +
      '</select><label>Eigene Sammlung<input id="collection" list="collectionNames" maxlength="48" placeholder="z. B. Wild & zappelig" value="' +
      esc(p.collection || "") +
      '"></label><datalist id="collectionNames">' +
      collections()
        .map((t) => '<option value="' + esc(t) + '"></option>')
        .join("") +
      "</datalist>" +
      Object.entries({
        scale: ["Größenkorrektur", 60, 150],
        leading: ["Zeilenabstand", 60, 160],
        tracking: ["Zeichenabstand", -6, 10],
        words: ["Wortabstand", -10, 15],
      })
        .map(
          ([k, [t, min, max]]) =>
            "<label>" +
            t +
            " <output>" +
            p[k] +
            '</output><input type="range" min="' +
            min +
            '" max="' +
            max +
            '" value="' +
            p[k] +
            '" data-profile="' +
            k +
            '"></label>',
        )
        .join("") +
      '<div class="features">' +
      (tags.length
        ? '<p style="grid-column:1/-1">Im Font erkannt · ' +
          tags.join(", ") +
          "</p>"
        : "") +
      Object.entries({
        ...features,
        ...Object.fromEntries(
          tags
            .filter((t) => /^cv[0-9]{2}$/.test(t))
            .map((t) => [t, "Variante " + t]),
        ),
      })
        .map(([k, t]) =>
          k === "salt" || k.startsWith("cv")
            ? "<label>" +
              t +
              '<select data-feature="' +
              k +
              '">' +
              Array.from(
                { length: 7 },
                (_, n) =>
                  '<option value="' +
                  n +
                  '" ' +
                  (Number(p.features[k] || 0) === n ? "selected" : "") +
                  ">" +
                  (n || "Aus") +
                  "</option>",
              ).join("") +
              "</select></label>"
            : '<label><input type="checkbox" data-feature="' +
              k +
              '" ' +
              ((p.features[k] ?? ["kern", "calt", "liga"].includes(k))
                ? "checked"
                : "") +
              ">" +
              t +
              "</label>",
        )
        .join("") +
      '</div><label>Stilsatz<select id="ss"><option>Standard</option>' +
      Array.from(
        { length: 20 },
        (_, j) => "ss" + String(j + 1).padStart(2, "0"),
      )
        .map(
          (k) =>
            "<option " +
            (p.features[k] ? "selected" : "") +
            ">" +
            k +
            "</option>",
        )
        .join("") +
      "</select></label><p>Profil gilt für diese Schrift im ganzen Studio. Die Nummern 1 bis 6 wählen Alternativen, sofern der Schnitt sie enthält. Kontextvarianten steuern automatische Wechsel. Die Wirkung hängt von Schrift und Browser ab.</p>",
  );
  $("#collection").onchange = (e) => {
    p.collection = e.target.value.trim();
    const select = $("#filter");
    select
      .querySelectorAll('option[value^="group:"]')
      .forEach((el) => el.remove());
    select.insertAdjacentHTML("beforeend", collectionOptions());
    select.value = filter;
    if (select.selectedIndex < 0) select.value = filter = "Alle";
    renderFonts();
    persist();
  };
  $("#calibrate").oninput = (e) => {
    let el = e.target,
      k = el.dataset.profile;
    if (k) {
      p[k] = +el.value;
      el.previousElementSibling.textContent = p[k];
    }
    if (el.dataset.feature)
      p.features[el.dataset.feature] =
        el.type === "checkbox" ? el.checked : +el.value;
    if (el.id === "category") p.category = el.selectedIndex;
    if (el.id === "ss") {
      for (let key in p.features)
        if (key.startsWith("ss")) delete p.features[key];
      if (el.selectedIndex) p.features[el.value] = true;
    }
    refreshSamples();
    draw();
    persist();
  };
}
function setupLibrary() {
  modal.addEventListener("close", () => {
    if (!modal.open) {
      modal.classList.remove("library");
      previewFont = null;
      draw();
    }
  });
  modal.addEventListener("keydown", (e) => {
    if (
      !modal.classList.contains("library") ||
      e.target.matches("input,textarea,select")
    )
      return;
    if (e.key === "Enter") {
      e.preventDefault();
      $("[data-act=useFont]").click();
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    let rows = [...modal.querySelectorAll("[data-index]")];
    let r =
      rows[
        clamp(
          rows.findIndex((el) => +el.dataset.index === chosen) +
            (e.key === "ArrowDown" ? 1 : -1),
          0,
          rows.length - 1,
        )
      ];
    if (r) {
      choose(+r.dataset.index);
      r.scrollIntoView({ block: "nearest" });
    }
  });
  $("#fontFile").onchange = async (e) => {
    let files = [...e.target.files],
      ids = [];
    e.target.value = "";
    for (let f of files)
      try {
        ids.push(await addFont(f.name, await read(f)));
      } catch {}
    if (!ids.length) return toast("Keine lesbare Schrift gefunden");
    if (!modal.open) browse();
    $("#filter").value = filter = "Alle";
    $("#query").value = "";
    renderFonts();
    choose(ids[0]);
    $(".picked")?.scrollIntoView({ block: "nearest" });
    persist();
    const count = new Set(ids).size;
    $("#query").placeholder = ids.length + "/" + files.length + " geladen";
    $("#query").onfocus = (e) => (e.target.placeholder = "Schrift suchen");
    $("#query").title =
      count === 1 ? "Eine Schriftfamilie" : count + " Schriftfamilien";
  };
}
function choice(label, key, value, list) {
  return (
    "<label>" +
    label +
    '<select data-key="' +
    key +
    '">' +
    list
      .map(
        (t, i) =>
          '<option value="' +
          i +
          '" ' +
          (i === value ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function setScale(value) {
  uiScale = +value;
  $("#scale").value = value;
  $(".actions").classList.toggle("enlarged", uiScale >= 125);
  document.documentElement.style.setProperty("--ui", value / 100);
  if (ready) layoutDocks();
  persist();
}
function updateStatus() {
  $("#hint").textContent = item()
    ? item().shape === 5
      ? "Erzählkasten · Zum Bearbeiten antippen"
      : item().shape === 4
        ? "Text ziehen zum Verschieben"
        : "Gelb · Spitze    /    Blau · Krümmung"
    : mode === "Sprechblase"
      ? "Sprechblase auf der Seite aufziehen"
      : mode;
}
function extraAction(a, v) {
  if (a === "library") {
    browse();
    return true;
  }
  if (a === "useFont" && !item()) {
    Object.assign(defaults, { font: chosen, ...cutFlags(previewCut) });
    rememberFont(chosen);
  }
  if (a === "useFont" && item()) {
    save();
    Object.assign(item(), { font: chosen, ...cutFlags(previewCut) });
    rememberFont(chosen);
    previewFont = null;
  }
  if (a === "straight" || a === "curved") {
    save();
    item().bend = a === "straight" ? 0 : 55;
  }
  if (a === "styles")
    dialog(
      "Stilvorlagen",
      Object.keys(styles)
        .map((s, i) => wide("apply:" + i, "message-circle", esc(s)))
        .join("") +
        '<input id="styleName" placeholder="Name der Vorlage">' +
        wide("remember", "save", "Aktuellen Stil speichern", "yellow"),
    );
  if (a === "remember") {
    let name = $("#styleName").value.trim();
    if (name && name !== "__proto__") {
      styles[name] = Object.fromEntries(
        Object.keys(base).map((k) => [k, item()[k]]),
      );
      persist();
      toast("Vorlage gespeichert");
    }
  }
  if (a === "apply") {
    save();
    Object.assign(item(), Object.values(styles)[v]);
  }
  if (a === "toggle") toggleProperties();
  if (a === "export") $("#export").click();
  if (a === "undo" || a === "redo") $("#" + a).click();
  return false;
}
function setupChrome() {
  setupLibrary();
  const menus = {
    Datei: [
      ["new", "Neues Projekt"],
      ["open", "Projekt öffnen"],
      ["save", "Projekt speichern"],
      ["export", "Exportieren"],
    ],
    Bearbeiten: [
      ["undo", "Rückgängig"],
      ["redo", "Wiederholen"],
      ["pageOptions", "Seiten verwalten"],
    ],
    Ansicht: [
      ["pageOptions", "Seitenleiste ein-/ausblenden"],
      ["toggle", "Eigenschaften ein-/ausblenden"],
      ["fit", "Ganze Seite"],
      ["in", "Vergrößern"],
      ["out", "Verkleinern"],
    ],
    Werkzeuge: [
      ["library", "Schriftbibliothek"],
      ...Object.keys(tools)
        .slice(0, -1)
        .map((t) => ["tool:" + t, t]),
    ],
    Hilfe: [
      ["tool:Hilfe", "Bedienung"],
      ["news", "Was ist neu?"],
    ],
  };
  $("#menus").innerHTML = Object.entries(menus)
    .map(
      ([m, list]) =>
        "<details><summary>" +
        m +
        "</summary><div>" +
        list.map(([a, t]) => btn(a, null, t)).join("") +
        "</div></details>",
    )
    .join("");
  document.addEventListener(
    "click",
    (e) => {
      for (let m of document.querySelectorAll("#menus details"))
        if (e.target !== m.querySelector("summary")) m.open = false;
    },
    true,
  );
  $("#quick").innerHTML =
    btn("new", "file-plus", "", "", "Neues Projekt") +
    btn("open", "folder-open", "", "", "Öffnen") +
    btn("save", "save", "", "", "Speichern") +
    "<i></i>";
  $("#stripToggle").innerHTML =
    icon("files") + "<span>Seiten</span>" + icon("chevron-down");
  $("#more").innerHTML =
    btn("library", "book-open", "Schriften") +
    btn("toggle", "settings-2", "", "", "Eigenschaften");
  $("#scale").onchange = (e) => setScale(e.target.value);
}
// Read the advertised feature records of raw SFNT fonts. Shaping stays with the browser.
function readTags(src) {
  try {
    const raw = atob(src.split(",")[1]),
      bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0)),
      v = new DataView(bytes.buffer);
    if (!["OTTO", "true", "\u0000\u0001\u0000\u0000"].includes(raw.slice(0, 4)))
      return [];
    const tags = new Set();
    for (let n = 0; n < v.getUint16(4); n++) {
      let at = 12 + n * 16,
        table = raw.slice(at, at + 4);
      if (table === "kern") tags.add("kern");
      if (!["GSUB", "GPOS"].includes(table)) continue;
      let start = v.getUint32(at + 8),
        list = start + v.getUint16(start + 6);
      for (let j = 0; j < v.getUint16(list); j++) {
        let i = list + 2 + j * 6,
          tag = raw.slice(i, i + 4);
        if (/^[a-z0-9]{4}$/.test(tag)) tags.add(tag);
      }
    }
    return [...tags].sort();
  } catch {
    return [];
  }
}

// Font ids are referenced by saved objects. Reorder only the presentation.
let order = [],
  recent = [],
  sortMode = "manual";
function fontIdsInOrder(mode = sortMode) {
  const ids = [...new Set([...order, ...fonts.keys()])].filter(
    (i) => i < fonts.length,
  );
  if (mode === "name")
    return ids.sort((a, b) =>
      fonts[a].localeCompare(fonts[b], "de", { numeric: true }),
    );
  if (mode === "recent") return [...new Set([...recent, ...ids])];
  return ids;
}
function rememberFont(i) {
  recent = [i, ...recent.filter((id) => id !== i)].slice(0, 30);
  persist();
}
function dragFonts(list) {
  let moving, frame;
  function update() {
    const { y, row } = moving,
      r = list.getBoundingClientRect();
    const dy = y < r.top + 28 ? -6 : y > r.bottom - 28 ? 6 : 0;
    list.scrollTop += dy;
    const rows = [...list.children].filter((el) => el !== row);
    const next = rows.find((el) => {
      let b = el.getBoundingClientRect();
      return y < b.top + b.height / 2;
    });
    if (row.nextElementSibling !== (next || null))
      list.insertBefore(row, next || null);
    if (dy) frame = requestAnimationFrame(update);
  }
  list.onpointerdown = (e) => {
    let grip = e.target.closest(".grip");
    if (!grip || moving || e.button !== 0) return;
    e.preventDefault();
    list.setPointerCapture(e.pointerId);
    let row = grip.closest(".fontRow");
    moving = { row, y: e.clientY, id: e.pointerId };
    row.classList.add("moving");
  };
  list.onpointermove = (e) => {
    if (moving?.id !== e.pointerId) return;
    moving.y = e.clientY;
    cancelAnimationFrame(frame);
    update();
  };
  function end(e) {
    if (moving?.id !== e.pointerId) return;
    cancelAnimationFrame(frame);
    moving = null;
    if (e.type === "pointerup") {
      let sorted = [...list.children].map((el) => +el.dataset.index),
        subset = new Set(sorted);
      let j = 0;
      order = fontIdsInOrder().map((i) => (subset.has(i) ? sorted[j++] : i));
      $("#sortMode").value = sortMode = "manual";
      persist();
    }
    renderFonts();
  }
  list.onpointercancel = list.onpointerup = list.onlostpointercapture = end;
}
