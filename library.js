let pencilOnly = true,
  ready = false,
  db,
  timer,
  uiScale = 100;
function projectData(portable = false) {
  let images = {},
    used = new Set();
  for (let p of doc.pages) {
    for (let { img } of p.panels)
      if (img?.startsWith("image")) images[img] = assets[img].src;
    for (let b of p.items) for (const id of objectFonts(b)) used.add(id);
  }
  let copy = structuredClone(doc),
    fileFonts = [],
    settings = {},
    ids = {};
  for (let i of used) {
    ids[i] = i < 6 ? i : 5 + fileFonts.push(customFonts[i - 6]);
    settings[ids[i]] = structuredClone(profile(i));
  }
  delete copy.fontProfiles;
  const samples = new Map();
  for (const p of copy.pages) {
    for (const b of p.items) mapObjectFonts(b, (id) => ids[id]);
    if (portable)
      for (const q of p.panels) {
        if (!q.img?.startsWith("sample")) continue;
        if (!samples.has(q.img)) {
          const asset = assets[q.img],
            [, , w, h] = asset.crop;
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d").drawImage(asset.image, ...asset.crop, 0, 0, w, h);
          const id = "image" + Math.random();
          images[id] = c.toDataURL();
          samples.set(q.img, id);
        }
        q.img = samples.get(q.img);
      }
  }
  return {
    version: 2,
    doc: copy,
    images,
    customFonts: fileFonts,
    profiles: settings,
  };
}
function validateProject(data) {
  if (
    ![0, 1, 2].includes(data?.version ?? 0) ||
    !Array.isArray(data.doc?.pages) ||
    !data.doc.pages.length
  )
    throw Error();
  if (!data.version && data.doc.name == null) data.doc.name = "Mein Comic";
  if (
    typeof data.doc.name !== "string" ||
    !Array.isArray(data.customFonts) ||
    !data.images ||
    typeof data.images !== "object" ||
    Array.isArray(data.images)
  )
    throw Error();
  if (data.doc.palette != null && !validPalette(data.doc.palette))
    throw Error();
  if (data.doc.script && !validScript(data.doc.script)) throw Error();
  if (data.doc.scriptId != null && typeof data.doc.scriptId !== "string")
    throw Error();
  for (let p of data.doc.pages) {
    if (
      !Array.isArray(p.items) ||
      !Array.isArray(p.panels) ||
      !layouts[p.layout] ||
      !validPanelTree(p) ||
      !validPerspective(p.perspective)
    )
      throw Error();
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
    if (
      p.guides !== undefined &&
      (!Array.isArray(p.guides) ||
        p.guides.length > 100 ||
        p.guides.some(
          (g) =>
            !g ||
            ![0, 1].includes(g.axis) ||
            !Number.isFinite(g.pos) ||
            g.pos < 0 ||
            g.pos > (g.axis ? H : 1000),
        ))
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
        ![q.mirrorX, q.mirrorY, q.locked].every(
          (v) => v == null || typeof v === "boolean",
        ) ||
        ![q.dx, q.dy, q.scale, q.fit ?? 0, q.rotation ?? 0].every(
          Number.isFinite,
        ) ||
        q.scale <= 0 ||
        !Array.isArray(q.ink) ||
        !validPlan(q.plan) ||
        !validLayers(q) ||
        !validInkTools(q) ||
        !validArt(q)
      )
        throw Error();
      if (q.img?.startsWith("image") && !data.images?.[q.img]) throw Error();
      if (q.img && !/^(sample[012]|image[.0-9e-]+)$/.test(q.img)) throw Error();
    }
    for (let b of p.items) {
      if (
        typeof b.text !== "string" ||
        !Number.isFinite(b.x) ||
        !Number.isFinite(b.y) ||
        !(Number.isFinite(b.size ?? base.size) && (b.size ?? base.size) > 0) ||
        ![0, 1, 2].includes(b.align ?? base.align) ||
        ![0, 1, 2, 3, 4, 5].includes(b.shape ?? base.shape) ||
        !Number.isInteger(b.font) ||
        b.font < 0 ||
        b.font >= 6 + data.customFonts.length
      )
        throw Error();
      for (let [k, v] of Object.entries({ ...base, ...b })) {
        if (k === "glyphs") {
          if (!validGlyphs(v, b.text, 6 + data.customFonts.length))
            throw Error();
        } else if (k === "mix") {
          if (!validMix(v, 6 + data.customFonts.length)) throw Error();
        } else if (k === "cover") {
          if (b.shape !== 4 || !validCover(v)) throw Error();
        } else if (k === "stretchX" || k === "stretchY") {
          if (!Number.isFinite(v) || v < 0.05 || v > 16) throw Error();
        } else if (k === "marks") {
          if (!validMarks(v, b.text)) throw Error();
        } else if (k === "fx") {
          if (b.shape !== 4 || !validFX(v)) throw Error();
        } else if (k === "cue") {
          if (typeof v !== "string") throw Error();
        } else if (["lettering", "hidden", "locked"].includes(k)) {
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
  for (const [id, p] of Object.entries(data.profiles || {})) {
    if (
      !/^(0|[1-9]\d*)$/.test(id) ||
      +id >= 6 + data.customFonts.length ||
      !p ||
      typeof p !== "object" ||
      Array.isArray(p)
    )
      throw Error();
    for (let key of ["scale", "leading", "tracking", "words"])
      if (p[key] != null && !Number.isFinite(p[key])) throw Error();
  }
  return data;
}
async function exportPNG() {
  const name = doc.name + "-" + (page + 1) + ".png";
  // Render on independent surfaces. The working canvas, live ink layers
  // and selection must survive even a failed export on low-memory devices.
  const copy = document.createElement("canvas");
  const scratch = document.createElement("canvas");
  try {
    copy.width = scratch.width = 2480;
    copy.height = scratch.height = 3508;
    const c = paintStrip(page, copy, scratch, copy.width, copy.height, 0);
    scratch.width = 0;
    const svg = sheetVector(page);
    const ids = new Set(pg().items.flatMap(objectFonts));
    svg.setAttribute("width", copy.width);
    svg.setAttribute("height", copy.height);
    await embedFonts(svg, ids);
    const img = await decodeVector(svg);
    c.drawImage(img, 0, 0);
    downloadArtwork(await png300(copy), name);
  } catch {
    toast("PNG-Export fehlgeschlagen");
  } finally {
    copy.width = scratch.width = 0;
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
  if (doc.fontProfiles?.[i]) return doc.fontProfiles[i];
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
      Object.values({ ...profiles, ...doc.fontProfiles })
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
    `<div class="fontBody">
      <div class="fontBrowser">
        <div class="fontControls">
          <input id="query" type="search" aria-label="Schrift suchen" placeholder="Schrift suchen">
          <select id="sortMode" aria-label="Sortierung"><option value="manual">Eigene Reihenfolge</option><option value="name">Name A–Z</option><option value="recent">Zuletzt benutzt</option></select>
          <select id="filter" aria-label="Sammlung">${["Alle", "Favoriten", "Vergleich", ...categories].map((t) => "<option>" + t + "</option>").join("") + collectionOptions()}</select>
          <textarea id="sample" rows="1" aria-label="Vorschautext" placeholder="Vorschautext">${esc(sampleText)}</textarea>
          <select id="previewCut" aria-label="Schriftschnitt">${cutNames.map((t) => "<option>" + t + "</option>").join("")}</select>
          <div class="seg" role="group" aria-label="Darstellung">
            <button id="fontOverview" title="Übersicht" aria-label="Übersicht">${icon("layout-dashboard")}</button>
            <button id="fontRows" title="Liste mit vollständigem Text" aria-label="Liste">${icon("align-left")}</button>
          </div>
        </div>
        <div id="fontList" aria-label="Schriften"></div>
      </div>
      <div id="settings">
        <button id="libraryGlyphs" class="border wide">Glyphen ansehen</button>
        <button id="libraryMix" class="border wide">Font-Mixer</button>
        <button id="typeProof" class="border wide">A4-Schriftprobe</button>
        <h3>Schriftprofil &amp; OpenType</h3>
        <div id="calibrate"></div>
      </div>
    </div>
    <div class="fontActions">
      <button id="fontBackup" class="border" title="Bibliothek sichern oder wiederherstellen">${icon("save")}Sicherung</button>
      <button id="fontProfileSwitch" class="border" aria-expanded="false" aria-controls="settings">Profil</button>
      ${btn("close", null, "Abbrechen", "border")}
      ${btn("useFont", "check", item() ? "Übernehmen" : "Als Standard", "yellow")}
      <div id="fontResize" title="Fenstergröße ändern"></div>
    </div>`,
  );
  openFontWindow();
  $("#libraryGlyphs").onclick = () =>
    openGlyphs(
      { ...defaults, ...cutFlags(previewCut), font: chosen, text: "" },
      0,
    );
  $("#libraryMix").onclick = () => mixSelection(true);
  $("#typeProof").onclick = openTypeProof;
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
  dragFonts($("#fontList"));
  $("#query").oninput = renderFonts;
  $("#sample").oninput = (e) => {
    sampleText = e.target.value;
    refreshSamples();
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
  const count = list.querySelectorAll("[data-pick]").length;
  $("#fontCount").textContent =
    count === fonts.length ? count : count + " / " + fonts.length;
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
  featureProof();
  const list = $("#fontList"),
    size = list.classList.contains("overview") ? 21 : 25;
  for (let el of list.querySelectorAll("[data-index]")) {
    let i = +el.dataset.index,
      span = el.querySelector("span"),
      t = typeStyle({ font: i, size, ...cutFlags(previewCut) });
    el.querySelector(".cuts").textContent = faceSummary(i, previewCut);
    el.classList.toggle("picked", i === chosen);
    span.style.cssText = t.css + ";line-height:" + t.lh + "px";
    span.textContent = sampleText || fonts[i];
    el.querySelector("[data-pick]").title = [
      fonts[i],
      el.querySelector(".cuts").textContent,
      span.textContent,
    ]
      .filter(Boolean)
      .join("\n");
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
    '<strong id="profileName">' +
      esc(fonts[i]) +
      '</strong><label>Kategorie<select id="category">' +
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
      '</select></label><label>Eigene Sammlung<input id="collection" list="collectionNames" maxlength="48" placeholder="z. B. Wild & zappelig" value="' +
      esc(p.collection || "") +
      '"></label><datalist id="collectionNames">' +
      collections()
        .map((t) => '<option value="' + esc(t) + '"></option>')
        .join("") +
      '</datalist><div class="fontSliders">' +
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
      '</div><div class="features">' +
      (tags.length
        ? '<p style="grid-column:1/-1">Familie · ' +
          esc(tags.join(", ")) +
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
      "</select></label><p>Profil gilt für diese Schrift " +
      (doc.fontProfiles?.[i] ? "in diesem Projekt" : "im ganzen Studio") +
      ". Die Nummern 1 bis 6 wählen Alternativen, sofern der Schnitt sie enthält. Kontextvarianten steuern automatische Wechsel. Die Wirkung hängt von Schrift und Browser ab.</p>",
  );
  $("#calibrate .features").insertAdjacentHTML(
    "beforebegin",
    '<div id="featureProof"></div>',
  );
  const ref = item() || defaults;
  if (i !== ref.font) {
    const button = document.createElement("button");
    button.className = "wide border";
    button.id = "matchHeight";
    button.textContent = "Höhe an " + fonts[ref.font] + " angleichen";
    button.title =
      "Passt die Größenkorrektur im Schriftprofil an. Das betrifft alle Texte mit diesem Profil.";
    button.onclick = () => {
      const slider = $("#calibrate [data-profile=scale]");
      slider.value = Math.round(
        (p.scale * capHeight(ref)) /
          capHeight({ font: i, ...cutFlags(previewCut) }),
      );
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    };
    $("#calibrate .fontSliders").after(button);
  }
  featureProof();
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
    queueThumb(true);
  };
}
function setupLibrary() {
  modal.addEventListener("close", () => {
    if (!modal.open && modal.classList.contains("library")) {
      modal.classList.remove("library");
      previewFont = null;
      drawVectors();
    }
  });
  modal.addEventListener("keydown", (e) => {
    if (
      !modal.classList.contains("library") ||
      e.target.matches("input,textarea,select")
    )
      return;
    if (e.key === "Enter" && !e.target.closest("button:not([data-pick])")) {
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
    showImportedFont(ids[0]);
    persist();
    const count = new Set(ids).size;
    $("#query").placeholder = ids.length + "/" + files.length + " geladen";
    $("#query").onfocus = (e) => (e.target.placeholder = "Schrift suchen");
    $("#query").title =
      count === 1 ? "Eine Schriftfamilie" : count + " Schriftfamilien";
  };
}
function showImportedFont(id) {
  if (!modal.open) browse();
  const select = $("#filter");
  select
    .querySelectorAll('option[value^="group:"]')
    .forEach((el) => el.remove());
  select.insertAdjacentHTML("beforeend", collectionOptions());
  select.value = filter = "Alle";
  $("#sortMode").value = sortMode;
  $("#query").value = "";
  if (modal.classList.contains("showProfile")) $("#fontProfileSwitch").click();
  renderFonts();
  choose(id);
  $(".picked")?.scrollIntoView({ block: "nearest" });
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
  if (pickMany || moreSelected.length) {
    $("#hint").textContent =
      selectionIndices().length + " ausgewählt · Umschalt-Klick oder Rahmen";
    return;
  }
  $("#hint").textContent = item()
    ? item().shape === 5
      ? mode === "Auswahl"
        ? "Caption · Doppeltippen oder F2 zum Bearbeiten"
        : "Caption · Zum Bearbeiten antippen"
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
    delete defaults.mix;
    Object.assign(defaults, { font: chosen, ...cutFlags(previewCut) });
    rememberFont(chosen);
  }
  if (a === "useFont" && item()) {
    save();
    for (const i of selectionIndices())
      Object.assign(pg().items[i], { font: chosen, ...cutFlags(previewCut) });
    rememberFont(chosen);
    previewFont = null;
  }
  if (a === "straight" || a === "curved") {
    save();
    if (linked(item())) item().joinBend = a === "straight" ? 0 : 55;
    else {
      if ([1, 2, 4].includes(item().tailMode)) item().tailMode = 0;
      item().bend = a === "straight" ? 0 : 55;
    }
  }
  if (a === "styles") {
    balloonGallery();
    return true;
  }
  if (a === "remember") {
    const name = $("#styleName").value.trim();
    if (name && name !== "__proto__") {
      if (
        Object.hasOwn(styles, name) &&
        !confirm("Gleichnamige Vorlage ersetzen?")
      )
        return true;
      styles[name] = balloonStyle(item());
      persist();
      toast("Vorlage gespeichert");
    } else toast("Bitte einen Namen eingeben.");
  }
  if (a === "toggle") toggleProperties();
  if (a === "export") $("#export").click();
  if (a === "undo" || a === "redo") $("#" + a).click();
  return false;
}
const studioWebsite =
  '<a class="studioWebsite" href="https://larseickstaedt.de/comic-studio.html" target="_blank" rel="noopener noreferrer" title="In neuem Tab öffnen">Website von Stromschlag Comic Studio ↗</a>';
function setupChrome() {
  setupLibrary();
  const menus = {
    Datei: [
      ["projects", "Meine Comics"],
      ["versions", "Sicherungen"],
      ["new", "Neues Projekt"],
      ["open", "Projekt öffnen"],
      ["save", "Projekt speichern"],
      ["archive", "Projektarchiv"],
      ["review", "Comic prüfen"],
      ["export", "Exportieren"],
    ],
    Bearbeiten: [
      ["letterDesk", "Lettering-Editor …"],
      ["compareLettering", "Lettering vergleichen …"],
      ["mixer", "Font-Mixer …"],
      ["format", "Formatpinsel"],
      ["undo", "Rückgängig"],
      ["redo", "Wiederholen"],
      ["multiPick", "Mehrfachauswahl"],
      ["selectObjects", "Alle Textobjekte auswählen"],
      ["groupObjects", "Gruppieren"],
      ["ungroupObjects", "Gruppe lösen"],
      ["copyObjects", "Kopieren"],
      ["cutObjects", "Ausschneiden"],
      ["pasteObjects", "Einfügen"],
      ["pageOptions", "Seiten verwalten"],
    ],
    Ansicht: [
      ["desks", "Arbeitsbereiche …"],
      ["focus", "Leisten aus-/einblenden"],
      ["objectManager", "Textobjekte verwalten"],
      ["artwork", "Nur Artwork"],
      ["letterFocus", "Lettering-Modus"],
      ["readingPath", "Lesereihenfolge anzeigen"],
      ["reference", "Referenzfenster"],
      ["reader", "Lesemodus"],
      ["guides", "Raster & Hilfslinien"],
      ["pageOptions", "Seitenleiste ein-/ausblenden"],
      ["toggle", "Eigenschaften ein-/ausblenden"],
      ["fit", "Ganze Seite"],
      ["in", "Vergrößern"],
      ["out", "Verkleinern"],
    ],
    Werkzeuge: [
      ["bindings", "Tastaturbefehle …"],
      ["magnify", "Lupe"],
      ["tool:" + artMode, "Raster & Aktionslinien"],
      ["storyboard", "Storyboard"],
      ["library", "Schriftbibliothek"],
      ...Object.keys(tools)
        .slice(0, -1)
        .map((t) => ["tool:" + t, t]),
    ],
    Hilfe: [
      ["bindings", "Tastaturbefehle …"],
      ["manual", "Handbuch"],
      ["hintSettings", "Bedienhinweise …"],
      ["inspiration", "Stil & Inspiration …", "deskHidden"],
      ["tool:Hilfe", "Bedienung"],
      ["news", "Was ist neu?"],
      ["website"],
    ],
  };
  $("#menus").innerHTML = Object.entries(menus)
    .map(
      ([m, list]) =>
        "<details><summary>" +
        m +
        "</summary><div>" +
        list
          .map(([a, t, cls]) =>
            a === "website" ? studioWebsite : btn(a, null, t, cls),
          )
          .join("") +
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
    btn("storyboard", "panels-top-left", "Storyboard", "storyLaunch");
  $("#scale").onchange = (e) => setScale(e.target.value);
}
// Read the advertised feature records of raw SFNT fonts. Shaping stays with the browser.
function readTags(src) {
  try {
    const raw = atob(src.split(",")[1]),
      bytes = sfntBytes(raw),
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
    const { x, y, row } = moving,
      r = list.getBoundingClientRect();
    const dy = y < r.top + 28 ? -6 : y > r.bottom - 28 ? 6 : 0;
    const old = list.scrollTop;
    list.scrollTop += dy;
    const rows = [...list.children],
      current = rows.indexOf(row);
    const px = clamp(x, r.left + 1, r.right - 1),
      py = clamp(y, r.top + 1, r.bottom - 1);
    const target = document.elementFromPoint(px, py)?.closest(".fontRow");
    let index = rows.indexOf(target);
    if (index < 0 && py > rows.at(-1).getBoundingClientRect().bottom)
      index = rows.length - 1;
    if (index >= 0 && index !== current)
      list.insertBefore(row, rows[index + (index > current ? 1 : 0)] || null);
    if (dy && list.scrollTop !== old) frame = requestAnimationFrame(update);
  }
  list.onpointerdown = (e) => {
    let grip = e.target.closest(".grip");
    if (!grip || moving || e.button !== 0) return;
    e.preventDefault();
    list.setPointerCapture(e.pointerId);
    let row = grip.closest(".fontRow");
    moving = { row, x: e.clientX, y: e.clientY, id: e.pointerId };
    row.classList.add("moving");
  };
  list.onpointermove = (e) => {
    if (moving?.id !== e.pointerId) return;
    moving.x = e.clientX;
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
