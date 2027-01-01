// Transfers are staged separately. A broken font or a full IndexedDB must
// never leave half a family registered, or change an existing project ID.
function fontBatch() {
  return {
    library: customFonts.map((f) => ({ ...f, extra: [...f.extra] })),
    loaded: [],
  };
}
async function commitFonts(batch, prefs = {}) {
  if (db) {
    if (!(await storeSession())) throw Error();
    await writeRecords((store) =>
      store.put(
        {
          ...sessionPrefs(currentBook.id),
          ...prefs,
          customFonts: batch.library,
        },
        "editor",
      ),
    );
  }
  installFonts(batch);
  if (prefs.profiles)
    ({ profiles, defaults, order, recent, sortMode, mixPresets } = prefs);
}
function installFonts(batch) {
  batch.library.forEach((f, i) => {
    customFonts[i] = f;
    fonts[i + 6] = f.name;
  });
  for (const font of batch.loaded) document.fonts.add(font);
  widths.clear();
}
function transferWindow(title) {
  const el = document.createElement("dialog");
  el.id = "fontTransfer";
  el.setAttribute("aria-labelledby", "transferTitle");
  el.innerHTML = `<div class="head"><h2 id="transferTitle">${title}</h2><button aria-label="Schließen">${icon("x")}</button></div>
  <div class="transferBody"></div><p role="status"></p>`;
  document.body.append(el);
  el.querySelector("button").onclick = () => el.close();
  el.onclose = () => el.remove();
  el.showModal();
  return el;
}
async function runFontTransfer(el, task) {
  const status = el.querySelector("[role=status]");
  el.oncancel = (e) => e.preventDefault();
  el.querySelector(".transferBody").inert = true;
  el.querySelector("button").disabled = true;
  try {
    const { batch, id, prefs, failed = [], sample } = await task(status);
    await commitFonts(batch, prefs);
    if (sample != null) $("#sample").value = sampleText = sample;
    showImportedFont(id);
    queueThumb(true);
    const count = batch.loaded.length;
    const message =
      (count
        ? count === 1
          ? "1 Schnitt neu"
          : count + " Schnitte neu"
        : prefs
          ? "Sicherung geladen"
          : failed.length
            ? "Keine neuen Schnitte"
            : "Bereits vorhanden") +
      " · " +
      (db ? "Lokal gesichert" : "Nur für diese Sitzung");
    $("#fontCount").title = message;
    $("#query").placeholder = message;
    $("#query").onfocus = (e) => (e.target.placeholder = "Schrift suchen");
    if (!failed.length && db) return el.close();
    el.classList.remove("systemPicker");
    el.querySelector(".transferBody").replaceChildren();
    status.textContent =
      message +
      (failed.length
        ? " · Folgende Schnitte waren nicht lesbar und wurden übersprungen. " +
          failed.join(", ")
        : "");
  } catch (e) {
    status.textContent = storageConflict
      ? "Ein anderer Tab hat gespeichert. Bitte lade das Studio neu."
      : "Import fehlgeschlagen. Prüfe die Datei und den freien Browserspeicher.";
  } finally {
    el.oncancel = null;
    el.querySelector(".transferBody").inert = false;
    el.querySelector("button").disabled = false;
  }
}

async function installedFontPicker() {
  const el = transferWindow("Installierte Schriften");
  const body = el.querySelector(".transferBody");
  function fallback(reason) {
    body.innerHTML = `<p>${reason}</p>
    <p>Du kannst Schriftdateien direkt importieren oder unter „Sicherung“ eine .stromfonts-Datei laden.</p>
    <button class="border wide">Dateien importieren</button>`;
    body.querySelector("button").onclick = () => {
      el.close();
      $("#fontFile").click();
    };
  }
  if (!window.queryLocalFonts)
    return fallback(
      "Der direkte Zugriff auf Geräteschriften erfordert einen unterstützten Browser wie Chrome oder Edge am Computer und eine sichere Verbindung.",
    );
  body.textContent = "Warte auf die Freigabe des Browsers …";
  let local;
  try {
    local = await window.queryLocalFonts();
  } catch (e) {
    return fallback(
      "Kein Zugriff. Erlaube in den Website-Einstellungen des Browsers den Zugriff auf lokale Schriftarten.",
    );
  }
  if (!el.open) return;
  if (!local.length)
    return fallback("Der Browser hat keine Schriftarten freigegeben.");
  el.classList.add("systemPicker");
  body.innerHTML = `
    <div class="systemControls">
      <input type="search" id="systemSearch" placeholder="Schrift suchen" aria-label="Installierte Schrift suchen">
      <input id="systemSample" aria-label="Vorschautext" placeholder="Eigener Vorschautext">
    </div>
    <div class="systemOptions">
      <label><input id="systemAll" type="checkbox">Alle Treffer</label>
      <label><input id="onlySelected" type="checkbox">Nur Auswahl</label>
      <span></span>
    </div>
    <div id="systemList"></div>
    <div class="transferActions"><p>Nur ausgewählte Schnitte werden lokal kopiert. Beachte die Schriftlizenzen.</p>
      <button id="takeFonts" class="yellow">Übernehmen</button></div>`;
  const search = $("#systemSearch"),
    sample = $("#systemSample"),
    list = $("#systemList"),
    all = $("#systemAll"),
    only = $("#onlySelected"),
    take = $("#takeFonts");
  sample.value = sampleText.replace(/\s+/g, " ");
  const grouped = new Map(),
    selected = new Set();
  for (const face of local) {
    if (!grouped.has(face.family)) grouped.set(face.family, []);
    grouped.get(face.family).push(face);
  }
  // local() selects the actual cut, including weights like Light and Black.
  // Keep the preview aliases out of the studio's saved font IDs.
  const aliases = new Map();
  el.addEventListener("close", () => {
    for (const font of aliases.values()) document.fonts.delete(font);
  });
  const groups = [...grouped]
    .sort(([a], [b]) => a.localeCompare(b, "de", { numeric: true }))
    .map(([name, faces]) => {
      faces.sort(
        (a, b) =>
          Number(/^(regular|normal|roman)$/i.test(b.style)) -
          Number(/^(regular|normal|roman)$/i.test(a.style)),
      );
      const card = document.createElement("section");
      card.innerHTML = `<label class="systemFamily"><input type="checkbox">${esc(name)}</label>
      <div class="systemPreview"></div><div class="systemCuts">${faces.map((f) => `<label title="${esc(f.fullName)}"><input type="checkbox">${esc(f.style || f.fullName)}</label>`).join("")}</div>`;
      const box = card.querySelector("input"),
        preview = card.querySelector(".systemPreview");
      const checks = card.querySelectorAll(".systemCuts input");
      function show(face) {
        if (!aliases.has(face)) {
          const font = new FontFace(
            "systemPreview" + aliases.size,
            "local(" + JSON.stringify(face.postscriptName) + ")",
          );
          aliases.set(face, font);
          document.fonts.add(font);
        }
        preview.style.fontFamily =
          aliases.get(face).family + ", " + JSON.stringify(face.family);
        preview.title = face.fullName;
      }
      show(faces[0]);
      box.onchange = () => toggle(faces, box.checked);
      checks.forEach((c, i) => {
        c.onchange = () => {
          show(faces[i]);
          toggle([faces[i]], c.checked);
        };
        c.onfocus = c.parentElement.onmouseenter = () => show(faces[i]);
      });
      function update() {
        let n = 0;
        checks.forEach((c, i) => {
          c.checked = selected.has(faces[i]);
          if (c.checked) n++;
        });
        box.checked = n === faces.length;
        box.indeterminate = n > 0 && !box.checked;
        card.classList.toggle("marked", n > 0);
      }
      return {
        card,
        preview,
        update,
        faces,
        keywords: [
          name,
          ...faces.map((f) => f.fullName + " " + f.postscriptName),
        ]
          .join(" ")
          .toLowerCase(),
      };
    });
  let visible = [];
  function toggle(faces, on) {
    for (const f of faces)
      if (on) selected.add(f);
      else selected.delete(f);
    if (!selected.size) only.checked = false;
    updateList();
  }
  function updateList() {
    const term = search.value.trim().toLowerCase();
    visible = [];
    let count = 0;
    for (const g of groups) {
      g.card.hidden =
        !g.keywords.includes(term) ||
        (only.checked && !g.faces.some((f) => selected.has(f)));
      if (g.card.hidden) continue;
      count++;
      visible.push(...g.faces);
      g.update();
    }
    const n = visible.filter((f) => selected.has(f)).length;
    all.disabled = !visible.length;
    all.checked = !!n && n === visible.length;
    all.indeterminate = n > 0 && !all.checked;
    only.disabled = !selected.size;
    take.disabled = !selected.size;
    take.textContent = "Übernehmen (" + selected.size + ")";
    el.querySelector(".systemOptions span").textContent =
      count === 1 ? "1 Familie" : count + " Familien";
  }
  list.append(...groups.map((g) => g.card));
  sample.oninput = () => {
    for (const g of groups)
      g.preview.textContent = sample.value || "MAMMUT! Was ist hier los?!";
  };
  sample.oninput();
  search.oninput = only.onchange = () => {
    updateList();
    list.scrollTop = 0;
  };
  all.onchange = () => toggle(visible, all.checked);
  updateList();
  search.focus();
  take.onclick = () =>
    runFontTransfer(el, async (status) => {
      const batch = fontBatch();
      let id,
        failed = [],
        n = 0;
      for (const f of selected) {
        status.textContent = `Lade ${++n} von ${selected.size} · ${f.fullName}`;
        try {
          const blob = await f.blob();
          const i = await addFont(f.fullName, await read(blob), { batch });
          id ??= i;
        } catch {
          failed.push(f.fullName);
        }
      }
      return { batch, id: id ?? chosen, failed, sample: sample.value };
    });
}

// Save only the studio library. A .comic carries its own project-specific overrides.
function fontArchive() {
  return {
    format: "stromfonts",
    version: 1,
    families: customFonts.map(({ name, ...f }) => ({
      name,
      faces: facesOf(f).map(({ src, slot }) => ({ src, slot })),
    })),
    profiles: fonts.map((_, i) => profiles[i] ?? null),
    order: fontIdsInOrder("manual"),
    recent,
    sortMode,
    mixPresets: structuredClone(mixPresets),
    standard: {
      font: defaults.font,
      cut: cutIndex(defaults),
      ...(defaults.mix ? { mix: defaults.mix } : {}),
    },
  };
}

function checkFontArchive(data) {
  function requireValid(ok) {
    if (!ok) throw Error();
  }
  requireValid(
    data.format === "stromfonts" &&
      data.version === 1 &&
      Array.isArray(data.families),
  );
  const size = 6 + data.families.length;
  const validId = (i) => Number.isInteger(i) && i >= 0 && i < size;
  requireValid(
    data.mixPresets == null ||
      (Array.isArray(data.mixPresets) &&
        data.mixPresets.every(
          (p) =>
            p && validId(p.font) && validMix(p.mix, size) && p.mix.name.trim(),
        )),
  );
  requireValid(
    data.standard?.mix === undefined || validMix(data.standard.mix, size),
  );
  const validCut = (i) => Number.isInteger(i) && i >= 0 && i < 4;
  requireValid(
    Array.isArray(data.profiles) &&
      data.profiles.length === size &&
      ["name", "manual", "recent"].includes(data.sortMode) &&
      validId(data.standard.font) &&
      validCut(data.standard.cut),
  );
  for (const ids of [data.order, data.recent]) {
    requireValid(
      Array.isArray(ids) &&
        ids.every(validId) &&
        new Set(ids).size === ids.length,
    );
  }
  requireValid(data.order.length === size && data.recent.length <= 30);
  for (const f of data.families) {
    requireValid(
      typeof f.name === "string" &&
        f.name.trim() &&
        f.name.length <= 512 &&
        Array.isArray(f.faces) &&
        f.faces.length > 0 &&
        f.faces.length <= 4,
    );
    requireValid(new Set(f.faces.map((a) => a.slot)).size === f.faces.length);
    for (const a of f.faces)
      requireValid(
        validCut(a.slot) &&
          typeof a.src === "string" &&
          a.src.startsWith("data:"),
      );
  }
  data.profiles = data.profiles.map((p) => {
    if (p === null) return null;
    const clean = { features: {} };
    for (const [key, min, max] of [
      ["category", 0, categories.length - 1],
      ["scale", 60, 150],
      ["leading", 60, 160],
      ["tracking", -6, 10],
      ["words", -10, 15],
    ]) {
      requireValid(Number.isFinite(p[key]) && p[key] >= min && p[key] <= max);
      clean[key] = p[key];
    }
    requireValid(Number.isInteger(clean.category));
    if (p.collection != null) {
      requireValid(
        typeof p.collection === "string" && p.collection.length <= 48,
      );
      clean.collection = p.collection;
    }
    if (p.star != null) {
      requireValid(typeof p.star === "boolean");
      clean.star = p.star;
    }
    for (const [tag, value] of Object.entries(p.features)) {
      requireValid(
        /^[a-z0-9]{4}$/.test(tag) &&
          (typeof value === "boolean" ||
            (Number.isInteger(value) && value >= 0 && value <= 6)),
      );
      clean.features[tag] = value;
    }
    return clean;
  });
  return data;
}

async function restoreLibrary(data, useSettings, status) {
  const batch = fontBatch(),
    ids = [0, 1, 2, 3, 4, 5];
  for (const { name, faces } of data.families) {
    status.textContent = `Prüfe Familie ${ids.length - 5} von ${data.families.length} · ${name}`;
    // Prefer exact matches, then a compatible family with missing slots.
    // Different bytes for the same cut must never replace a local font.
    let target,
      best = -1;
    batch.library.forEach((f, i) => {
      const existing = facesOf(f);
      let matches = 0;
      for (const a of faces) {
        const b = existing.find((b) => b.slot === a.slot);
        if (!b) continue;
        if (!sameFontBytes(a.src, b.src)) return;
        matches++;
      }
      if (matches > best && (matches === faces.length || name === f.name)) {
        best = matches;
        target = i + 6;
      }
    });
    for (const { src, slot } of faces) {
      if (
        target != null &&
        facesOf(batch.library[target - 6]).some((a) => a.slot === slot)
      )
        continue;
      target = await addFont(name, src, {
        batch,
        separate: true,
        name,
        slot,
        target,
      });
    }
    ids.push(target);
  }
  const next = { ...profiles };
  data.profiles.forEach((p, i) => {
    const id = ids[i];
    if (p && (useSettings || id >= fonts.length)) next[id] = p;
  });
  const merge = (a, b) => [...new Set([...a.map((i) => ids[i]), ...b])];
  const merged = mixPresets.slice();
  for (const entry of data.mixPresets || []) {
    const copy = structuredClone(entry);
    mapObjectFonts(copy, (id) => ids[id]);
    const i = merged.findIndex((r) => r.mix.name === copy.mix.name);
    if (i < 0) merged.push(copy);
    else if (useSettings) merged[i] = copy;
  }
  const prefs = {
    profiles: next,
    defaults,
    order,
    recent,
    sortMode,
    mixPresets: merged,
  };
  if (useSettings) {
    prefs.order = merge(data.order, fontIdsInOrder("manual"));
    prefs.recent = merge(data.recent, recent).slice(0, 30);
    prefs.sortMode = data.sortMode;
    prefs.defaults = {
      ...plainDefaults(),
      font: data.standard.font,
      ...cutFlags(data.standard.cut),
    };
    if (data.standard.mix) prefs.defaults.mix = data.standard.mix;
    mapObjectFonts(prefs.defaults, (id) => ids[id]);
  }
  return { batch, prefs, id: ids[6] ?? prefs.defaults.font };
}

function fontBackupDialog() {
  const el = transferWindow("Schriftbibliothek sichern");
  const body = el.querySelector(".transferBody");
  const count = customFonts.reduce((sum, f) => sum + facesOf(f).length, 0);
  const cuts = (n) => (n === 1 ? "1 Schnitt" : n + " Schnitte");
  body.innerHTML = `
    <p>Alle importierten Schriften (${cuts(count)}), Profile, Favoriten, Sammlungen, Reihenfolge und Standardschrift in einer Datei. Projektprofile bleiben im Comic.</p>
    <p>Die Datei enthält die Schriftdateien selbst. Übertrage sie nur, wenn deine Lizenzen das erlauben.</p>
    <button class="yellow wide" id="saveFonts">${icon("download")}Als .stromfonts sichern</button>
    <button class="border wide" id="loadFonts">${icon("folder-open")}Sicherung öffnen</button>
    <input type="file" id="fontArchiveFile" hidden>
    <div id="restorePreview"></div>`;
  $("#saveFonts").onclick = () => {
    try {
      const blob = new Blob([JSON.stringify(fontArchive())], {
        type: "application/octet-stream",
      });
      const url = URL.createObjectURL(blob);
      download(url, "Meine Comic-Schriften.stromfonts");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      el.querySelector("[role=status]").textContent =
        "Die Sicherung konnte nicht erstellt werden.";
    }
  };
  const input = $("#fontArchiveFile"),
    preview = $("#restorePreview");
  $("#loadFonts").onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = "";
    el.querySelector("[role=status]").textContent = "";
    preview.textContent = "Lese Sicherung …";
    const load = el.querySelector("#loadFonts");
    load.disabled = true;
    try {
      const data = checkFontArchive(JSON.parse(await file.text()));
      if (!el.open) return;
      preview.innerHTML = `<strong>${esc(file.name)}</strong>
        <p>${data.families.length === 1 ? "1 Familie" : data.families.length + " Familien"} · ${cuts(data.families.reduce((n, f) => n + f.faces.length, 0))}</p>
        <p>Fehlende Schnitte werden ergänzt. Deine bisherigen Schriften und Projektprofile bleiben erhalten.</p>
        <label><input id="useFontSettings" type="checkbox" ${customFonts.length ? "" : "checked"}>Auch vorhandene Studio-Profile, Sortierung und Standardschrift aus der Sicherung übernehmen</label>
        <button id="restoreFonts" class="yellow wide">Bibliothek ergänzen</button>`;
      $("#restoreFonts").onclick = () =>
        runFontTransfer(el, (status) =>
          restoreLibrary(data, $("#useFontSettings").checked, status),
        );
    } catch {
      preview.textContent =
        "Keine gültige .stromfonts-Sicherung. Die Bibliothek bleibt unverändert.";
    } finally {
      load.disabled = false;
    }
  };
}
