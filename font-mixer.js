// Recipes reference installed family IDs. They never alter the source fonts.
let mixPresets = [];
const mixModes = {
  fixed: "Nur feste Zeichen",
  repeat: "Wiederholte Buchstaben",
  alternate: "Abwechselnd",
  shuffle: "Zufall mit festem Muster",
};
function validMix(mix, count) {
  const text = (v) => typeof v === "string" && v.length <= 512;
  return (
    !!mix &&
    typeof mix.mode === "string" &&
    Object.hasOwn(mixModes, mix.mode) &&
    text(mix.name) &&
    text(mix.keep) &&
    typeof mix.fold === "boolean" &&
    Number.isInteger(mix.seed) &&
    mix.seed >= 0 &&
    mix.seed < 1000000 &&
    Array.isArray(mix.rows) &&
    mix.rows.length > 0 &&
    mix.rows.length <= 8 &&
    mix.rows.every(
      (r) =>
        r &&
        Number.isInteger(r.font) &&
        r.font >= 0 &&
        r.font < count &&
        text(r.chars) &&
        typeof r.auto === "boolean" &&
        Number.isFinite(r.scale) &&
        r.scale >= 50 &&
        r.scale <= 200 &&
        Number.isFinite(r.tracking) &&
        r.tracking >= -5 &&
        r.tracking <= 15,
    )
  );
}
function objectFonts(b) {
  return [
    b.font,
    ...(b.glyphs || []).filter((g) => g.font != null).map((g) => g.font),
    ...(b.mix?.rows.map((r) => r.font) || []),
  ];
}
function mapObjectFonts(b, map) {
  b.font = map(b.font);
  if (b.glyphs)
    b.glyphs = b.glyphs.map((g) =>
      g.font == null ? g : { ...g, font: map(g.font) },
    );
  if (b.mix)
    b.mix = {
      ...b.mix,
      rows: b.mix.rows.map((r) => ({ ...r, font: map(r.font) })),
    };
}
function assignRecipe(b, recipe) {
  b.font = recipe.font;
  if (recipe.mix) b.mix = structuredClone(recipe.mix);
  else delete b.mix;
}
function mixLabel(b) {
  return b.mix ? b.mix.name || "Mix · " + fonts[b.font] : fonts[b.font];
}
function mixKey(char, fold) {
  const key = char.normalize("NFC");
  return fold ? key.toLocaleLowerCase("de") : key;
}
// Resolve each grapheme once per text, before wrapping. Substrings used for
// measurement, inline editing, SVG and PDF then share the same UTF-16 offsets.
function fixedLetters(m) {
  const fixed = new Map();
  for (const row of m.rows)
    for (const ch of fxChars(row.chars)) {
      const k = mixKey(ch, m.fold);
      if (!fixed.has(k)) fixed.set(k, row);
    }
  for (const ch of fxChars(m.keep)) fixed.set(mixKey(ch, m.fold), null);
  return fixed;
}
const mixCache = new WeakMap();
function mixAssignments(b) {
  const cached = mixCache.get(b);
  if (cached && cached.text === b.text && cached.mix === b.mix)
    return cached.slots;
  const m = b.mix,
    fixed = fixedLetters(m),
    counts = new Map(),
    slots = [];
  const cycle = [null, ...m.rows.filter((r) => r.auto)];
  let n = 0,
    state = m.seed + 1;
  for (const ch of fxChars(b.text)) {
    const key = mixKey(ch, m.fold);
    let row = fixed.get(key);
    if (row === undefined && /[\p{L}\p{N}]/u.test(ch)) {
      if (m.mode === "repeat") {
        const at = counts.get(key) || 0;
        counts.set(key, at + 1);
        row = cycle[at % cycle.length];
      } else if (m.mode === "alternate") row = cycle[n++ % cycle.length];
      else if (m.mode === "shuffle") {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        row = cycle[Math.floor((state / 4294967296) * cycle.length)];
      }
    }
    for (let i = 0; i < ch.length; i++) slots.push(row || null);
  }
  mixCache.set(b, { text: b.text, mix: m, slots });
  return slots;
}
function styledRuns(b, start, end) {
  const runs = b.fx ? [{ start, end }] : textRuns(b, start, end);
  if (!b.mix) return runs;
  const slots = mixAssignments(b),
    parts = [];
  for (const run of runs) {
    let i = run.start;
    while (i < run.end) {
      const row = slots[i];
      let j = i + 1;
      while (j < run.end && slots[j] === row) j++;
      parts.push({ ...run, start: i, end: j, row });
      i = j;
    }
  }
  return parts;
}
function mixFace(b, row) {
  return row
    ? {
        ...b,
        font: row.font,
        size: (b.size * row.scale) / 100,
        tracking: (b.tracking || 0) + row.tracking,
      }
    : b;
}
function mixRow(font) {
  return { font, chars: "", auto: true, scale: 100, tracking: 0 };
}
function plainDefaults() {
  const { mix, ...rest } = defaults;
  return rest;
}
icons.mixIcon = [
  [
    "path",
    {
      d: "M3 5h3c6 0 6 14 12 14h3m-4-4 4 4-4 4M3 19h3c2 0 3-2 4-4m4-6c1-2 2-4 4-4h3m-4-4 4 4-4 4",
    },
  ],
];
function mixSelection(fromLibrary = false) {
  const indices = selectionIndices(),
    target = item() || defaults;
  if (indices.some((i) => pg().items[i].locked || pg().items[i].hidden))
    return toast("Auswahl enthält gesperrte oder ausgeblendete Texte.");
  const source = fromLibrary
    ? { ...target, font: chosen, ...cutFlags(previewCut) }
    : target;
  openMixer(
    source,
    (recipe) => {
      if (fromLibrary) {
        previewFont = null;
        modal.close();
      }
      if (indices.length) save();
      for (const b of indices.length
        ? indices.map((i) => pg().items[i])
        : [defaults]) {
        if (recipe.mix) assignRecipe(b, recipe);
        else delete b.mix;
        if (fromLibrary && recipe.mix) Object.assign(b, cutFlags(previewCut));
        if (b !== defaults) {
          snapDock(b);
          if (b.tailMode === 5) offPanel(b);
        }
      }
      rememberFont(recipe.font);
      ui();
      persist();
    },
    indices.length === 0
      ? "Als Dialogstandard"
      : indices.length > 1
        ? "Für " + indices.length + " Texte"
        : "Übernehmen",
  );
}
function openMixer(source, apply, label = "Übernehmen") {
  const box = document.createElement("dialog");
  box.className = "fontMixer";
  box.setAttribute("aria-label", "Font-Mixer");
  const find = (selector) => box.querySelector(selector);
  const sample = "MAMMUT! MMMMMM …\nSssst! Alles klar?";
  const names = fontIdsInOrder()
    .map((i) => '<option value="' + i + '">' + esc(fonts[i]) + "</option>")
    .join("");
  const colors = [
    "#eab869",
    "#78cec0",
    "#aab8ff",
    "#ed96b1",
    "#c5da84",
    "#deacfa",
    "#82caff",
    "#ff997a",
    "#e9de9d",
  ];
  const hints = {
    fixed:
      "Lege die Buchstaben unten fest. Alle übrigen Zeichen kommen aus der Grundschrift.",
    repeat:
      "Beim ersten M greift die Grundschrift, beim zweiten die nächste Schrift. Der Wechsel beginnt bei jedem Textobjekt von vorn.",
    alternate:
      "Buchstaben und Ziffern wechseln der Reihe nach die Schrift. Leerzeichen und Satzzeichen überspringen den Wechsel.",
    shuffle:
      "Das Muster bleibt beim Öffnen, Umbrechen und Drucken gleich. Mit „Neu mischen“ kannst du eine andere Folge ausprobieren.",
  };
  const fresh = () => ({
    font: source.font,
    mix: {
      name: "",
      mode: "repeat",
      fold: true,
      keep: "",
      seed: 0,
      rows: [mixRow(source.font === 1 ? 0 : 1)],
    },
  });
  let draft = source.mix
    ? { font: source.font, mix: structuredClone(source.mix) }
    : fresh();
  const initial = structuredClone(draft);
  box.innerHTML = `
 <div class="row fontTitle"><h2>Font-Mixer</h2><select id="mxList" aria-label="Gespeicherte Mischung"></select>
 <button id="mxDelete" title="Gespeicherte Mischung löschen">${icon("trash-2")}</button>
 <button id="mxMax"></button><button id="mxClose" title="Schließen">${icon("x")}</button></div>
 <div id="mxMain">
 <div id="mxSetup">
 <div class="mxHead"><h3>Schriften</h3><button class="border" id="mxAdd">${icon("plus")} Schrift</button></div>
 <label for="mxBase">Grundschrift</label>
 <div class="mxFont"><span></span><select id="mxBase">${names}</select></div>
 <button id="mxLevel" class="border wide" title="Größe der Zusatzschriften an der gemessenen Höhe der Großbuchstaben ausrichten">Buchstabenhöhe angleichen</button>
 <div id="mxRows"></div>
 <label>Immer Grundschrift<input id="mxKeep" type="text" maxlength="512" placeholder="z. B. I oder ÄÖÜ"></label>
 <label class="mxCheck"><input id="mxFold" type="checkbox">Groß- und Kleinbuchstaben koppeln</label>
 </div>
 <div id="mxStage">
 <div class="mxHead"><h3>Vorschau</h3><button id="mxCompare" aria-pressed="false">Original</button><button id="mxDemo">Testtext</button></div>
 <div id="mxSample"></div>
 <textarea title="Nur Vorschau · ändert den Comictext nicht" id="mxText" aria-label="Vorschautext" rows="2"></textarea>
 <div class="mxHead"><label for="mxMode">Mischung</label><select id="mxMode">${Object.entries(
   mixModes,
 )
   .map(([v, t]) => '<option value="' + v + '">' + t + "</option>")
   .join(
     "",
   )}</select><button id="mxRoll" class="border">Neu mischen</button></div>
 <p id="mxHint"></p>
 <div class="mxHead"><h3>Feste Zeichen</h3><button id="mxReset">Zuordnungen lösen</button></div>
 <div id="mxLetters"></div>
 <p>Tippe auf einen Buchstaben, um seine Schrift zu wechseln. Ein farbiger Rand zeigt eine feste Zuordnung. Ohne Rand gilt der Mischmodus.</p>
 <div id="mxFinding"></div>
 </div></div>
 <div id="mxFoot" class="fontActions">
 <input id="mxName" type="text" placeholder="Name der Mischung" aria-label="Name der Mischung" maxlength="60">
 <button id="mxSave" class="border" title="Mischung speichern">${icon("save")} Speichern</button>
 <span role="status" id="mxFeedback"></span>
 <button id="mxRemove" ${source.mix ? "" : "hidden"}>Mix lösen</button>
 <button id="mxApply" class="yellow">${label}</button><div class="mxResize" title="Fenstergröße ändern"></div>
 </div>`;
  document.body.append(box);
  box.onclose = () => box.remove();
  box.showModal();
  floatingWindow(
    "studio.fontMixer.v1",
    find(".fontTitle"),
    find("#mxMax"),
    find(".mxResize"),
    box,
  );
  const sampleInput = find("#mxText"),
    name = find("#mxName"),
    select = find("#mxList"),
    msg = find("#mxFeedback");
  sampleInput.value = source.text || sample;
  let compare = false,
    fixed;
  function fontBadge(element, i, font) {
    element.style.color = colors[i];
    element.style.fontFamily = family(font);
    element.textContent = "Aa";
  }
  function refreshPresets(index = -1) {
    select.replaceChildren(new Option("Aktuelle Mischung", "-1"));
    mixPresets.forEach(({ mix }, i) => select.add(new Option(mix.name, i)));
    select.value = String(index);
    find("#mxDelete").disabled = index < 0;
  }
  function sync() {
    const m = draft.mix;
    name.value = m.name;
    find("#mxMode").value = m.mode;
    find("#mxFold").checked = m.fold;
    find("#mxKeep").value = m.keep;
    find("#mxBase").value = draft.font;
    find("#mxRows").innerHTML = m.rows
      .map(
        (
          r,
          i,
        ) => `<div class="mxSource" data-source="${i}" style="--row:${colors[i + 1]}">
 <div class="mxFont"><span></span><select data-field="font" aria-label="Zusatzschrift ${i + 1}">${names}</select><button data-drop="${i}" title="Schrift entfernen" ${m.rows.length === 1 ? "disabled" : ""}>${icon("x")}</button></div>
 <div class="mxValues">
 <label>Feste Zeichen<input data-field="chars" maxlength="512" placeholder="z. B. AS"></label>
 <label>Größe %<input data-field="scale" type="number" min="50" max="200"></label>
 <label>Laufweite<input data-field="tracking" type="number" min="-5" max="15" step="0.5"></label>
 </div>
 <label class="mxCheck"><input data-field="auto" type="checkbox">Automatisch mitmischen</label></div>`,
      )
      .join("");
    m.rows.forEach((row, i) => {
      const el = find('[data-source="' + i + '"]');
      for (const field of el.querySelectorAll("[data-field]")) {
        const k = field.dataset.field;
        if (k === "auto") field.checked = row.auto;
        else field.value = row[k];
      }
    });
    find("#mxAdd").disabled = m.rows.length >= 8;
    show();
  }
  function key(char) {
    return mixKey(char, draft.mix.fold);
  }
  function owner(char) {
    const row = fixed.get(key(char));
    return row === undefined
      ? -1
      : row === null
        ? 0
        : draft.mix.rows.indexOf(row) + 1;
  }
  function alphabet() {
    const m = draft.mix;
    const chars = new Set(
      fxChars(
        "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß" +
          (m.fold ? "" : "abcdefghijklmnopqrstuvwxyzäöü") +
          "0123456789!?" +
          m.keep +
          m.rows.map((r) => r.chars).join(""),
      ),
    );
    find("#mxLetters").replaceChildren();
    for (const char of chars) {
      if (!char.trim()) continue;
      const button = document.createElement("button"),
        id = owner(char),
        font = id > 0 ? m.rows[id - 1].font : draft.font;
      button.textContent = char;
      button.dataset.char = char;
      button.setAttribute(
        "aria-label",
        char + " · " + (id < 0 ? "Mischmodus" : fonts[font]),
      );
      button.title = button.getAttribute("aria-label");
      button.style.fontFamily = family(font);
      if (id >= 0) {
        button.style.borderColor = button.style.color = colors[id];
      }
      find("#mxLetters").append(button);
    }
  }
  function show() {
    const m = draft.mix;
    fixed = fixedLetters(m);
    compare = false;
    find("#mxCompare").setAttribute("aria-pressed", "false");
    msg.textContent = "";
    fontBadge(find("#mxSetup>.mxFont span"), 0, draft.font);
    m.rows.forEach((row, i) =>
      fontBadge(find('[data-source="' + i + '"] span'), i + 1, row.font),
    );
    find("#mxHint").textContent = hints[m.mode];
    find("#mxRoll").hidden = m.mode !== "shuffle";
    for (const field of box.querySelectorAll('[data-field="auto"]'))
      field.disabled = m.mode === "fixed";
    alphabet();
    preview();
  }
  function preview() {
    const b = {
      ...base,
      ...source,
      text: sampleInput.value,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      tx2: undefined,
      link: null,
      dock: 0,
      angle: 0,
      hidden: false,
      tailMode: 2,
    };
    if (b.text !== source.text) {
      delete b.marks;
      delete b.glyphs;
    }
    if (!compare) assignRecipe(b, draft);
    const r = measure(b);
    const margin = Math.max(9, (b.outline || 0) * 2.5);
    const w = r.w + 2 * margin,
      h = r.h + 2 * margin;
    const display = find("#mxSample");
    display.innerHTML =
      '<svg viewBox="' +
      [-w / 2, -h / 2, w, h].join(" ") +
      '" aria-label="Mischvorschau">' +
      letterSVG(b, null, true, r) +
      "</svg>";
    for (const span of display.querySelectorAll("tspan")) {
      const title = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "title",
      );
      title.textContent = fonts[+(span.dataset.font ?? b.font)];
      span.append(title);
    }
    const notes = fontFindings(b);
    const m = draft.mix;
    if (m.mode !== "fixed" && !m.rows.some((r) => r.auto))
      notes.unshift(
        "Keine Zusatzschrift für den automatischen Wechsel ausgewählt.",
      );
    if (
      [m.keep, ...m.rows.map((r) => r.chars)].some((s, i) =>
        fxChars(s).some((c) => owner(c) !== i),
      )
    )
      notes.unshift(
        "Doppelte Zeichen · die erste Zuordnung von oben gilt. „Immer Grundschrift“ hat Vorrang.",
      );
    find("#mxFinding").textContent = notes.join(" · ");
  }
  find("#mxRows").oninput = (e) => {
    const field = e.target,
      k = field.dataset.field;
    if (!k) return;
    const row = draft.mix.rows[+field.closest("[data-source]").dataset.source];
    if (field.type === "number" && (!field.value || !field.validity.valid))
      return;
    row[k] =
      k === "auto" ? field.checked : k === "chars" ? field.value : +field.value;
    show();
  };
  find("#mxRows").onchange = (e) => {
    if (
      e.target.type === "number" &&
      (!e.target.validity.valid || !e.target.value)
    ) {
      const row =
        draft.mix.rows[+e.target.closest("[data-source]").dataset.source];
      e.target.value = row[e.target.dataset.field];
    }
  };
  find("#mxRows").onclick = (e) => {
    const del = e.target.closest("[data-drop]");
    if (!del) return;
    draft.mix.rows.splice(+del.dataset.drop, 1);
    sync();
  };
  find("#mxLevel").onclick = () => {
    const height = capHeight({ ...source, font: draft.font });
    for (const row of draft.mix.rows)
      row.scale = clamp(
        Math.round((100 * height) / capHeight({ ...source, font: row.font })),
        50,
        200,
      );
    sync();
    msg.textContent = "Versalhöhe angeglichen";
  };
  find("#mxAdd").onclick = () => {
    const font = fontIdsInOrder().find(
      (id) => !objectFonts(draft).includes(id),
    );
    draft.mix.rows.push(mixRow(font ?? draft.font));
    sync();
    find("#mxRows").lastElementChild.scrollIntoView({ block: "nearest" });
  };
  find("#mxBase").oninput = (e) => {
    draft.font = +e.target.value;
    show();
  };
  find("#mxMode").oninput = (e) => {
    draft.mix.mode = e.target.value;
    show();
  };
  find("#mxRoll").onclick = () => {
    draft.mix.seed = (draft.mix.seed + 1) % 1000000;
    show();
  };
  find("#mxKeep").oninput = (e) => {
    draft.mix.keep = e.target.value;
    show();
  };
  find("#mxFold").oninput = (e) => {
    draft.mix.fold = e.target.checked;
    show();
  };
  find("#mxReset").onclick = () => {
    draft.mix.keep = "";
    for (const r of draft.mix.rows) r.chars = "";
    sync();
  };
  find("#mxLetters").onclick = (e) => {
    const ch = e.target.dataset.char;
    if (!ch) return;
    const m = draft.mix,
      id = owner(ch);
    const strip = (s) =>
      fxChars(s)
        .filter((c) => key(c) !== key(ch))
        .join("");
    const dest = id === m.rows.length ? m.keep : m.rows[Math.max(0, id)].chars;
    if (id !== 0 && dest.length + ch.length > 512) {
      msg.textContent = "Maximal 512 Zeichen pro Schrift.";
      return;
    }
    m.keep = strip(m.keep);
    for (const row of m.rows) row.chars = strip(row.chars);
    if (id === m.rows.length) m.keep += ch;
    else if (id !== 0) m.rows[Math.max(0, id)].chars += ch;
    sync();
  };
  name.oninput = () => {
    draft.mix.name = name.value.trim();
    msg.textContent = "";
  };
  let previousText = source.text || "";
  sampleInput.oninput = () => {
    find("#mxDemo").textContent = "Testtext";
    preview();
  };
  if (sampleInput.value === sample) find("#mxDemo").textContent = "Mein Text";
  find("#mxDemo").onclick = () => {
    const demo = sampleInput.value !== sample;
    if (demo) previousText = sampleInput.value;
    sampleInput.value = demo ? sample : previousText;
    find("#mxDemo").textContent = demo ? "Mein Text" : "Testtext";
    preview();
  };
  find("#mxCompare").onclick = (e) => {
    compare = !compare;
    e.currentTarget.setAttribute("aria-pressed", compare);
    preview();
  };
  select.onchange = () => {
    const i = +select.value;
    draft = structuredClone(i < 0 ? initial : mixPresets[i]);
    find("#mxDelete").disabled = i < 0;
    sync();
  };
  find("#mxSave").onclick = () => {
    if (!draft.mix.name) {
      msg.textContent = "Bitte einen Namen eingeben.";
      return name.focus();
    }
    const i = mixPresets.findIndex((v) => v.mix.name === draft.mix.name);
    if (i >= 0 && !confirm("Mischung „" + draft.mix.name + "“ ersetzen?"))
      return;
    const id = i < 0 ? mixPresets.length : i;
    mixPresets[id] = structuredClone(draft);
    refreshPresets(id);
    persist();
    msg.textContent = "Gespeichert";
  };
  find("#mxDelete").onclick = () => {
    const i = +select.value;
    if (
      i < 0 ||
      !confirm(
        "Gespeicherte Mischung entfernen? Bereits gestaltete Texte bleiben erhalten.",
      )
    )
      return;
    mixPresets.splice(i, 1);
    refreshPresets();
    persist();
    msg.textContent = "Entfernt";
  };
  find("#mxRemove").onclick = () => {
    box.close();
    apply({ font: source.font });
  };
  find("#mxApply").onclick = () => {
    box.close();
    apply(draft);
  };
  find("#mxClose").onclick = () => box.close();
  refreshPresets();
  sync();
}
