// The existing IndexedDB store is shared with older sessions. Metadata, the
// current revision, media references and the resume pointer commit together.
const projectId = () =>
  crypto.randomUUID?.() || Date.now() + "-" + Math.random();
const projectPrefix = "project:";
const backupInterval = 5 * 60 * 1000;
let currentBook = { id: projectId(), versions: [] },
  writerToken,
  changeCount = 0,
  savedCount = 0,
  writing = Promise.resolve(),
  projectBusy = false,
  storageConflict = false,
  legacySession = false,
  pendingSince = 0;
const recordKey = (id, rev) => "draft:" + id + ":" + rev;
const mediaKey = (id, key) => "media:" + id + ":" + key;
function mediaKeys(book) {
  return new Set([book, ...book.versions].flatMap((v) => v.images || []));
}
function getRecord(key, list = false) {
  return new Promise((resolve, reject) => {
    const store = db.transaction("session").objectStore("session");
    const req = list
      ? store.getAll(IDBKeyRange.bound(key, key + "\uffff"))
      : store.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function sessionPrefs(id) {
  return {
    id,
    fxSaved,
    mixPresets,
    customFonts,
    profiles,
    styles,
    defaults,
    uiScale,
    pencilOnly,
    brushPrefs: brushPrefs(),
    gestureVersion: 1,
    dialogueVersion: 1,
    order,
    recent,
    sortMode,
  };
}
// Serialise writes across tabs. Never overwrite newer work with an old tab.
function writeRecords(fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("session", "readwrite"),
      store = tx.objectStore("session");
    const req = store.get("writer"),
      next = projectId();
    let failure;
    req.onsuccess = () => {
      try {
        if (req.result !== writerToken) {
          storageConflict = true;
          throw Error(
            "Ein anderer Tab hat gespeichert. Als .comic sichern und neu laden.",
          );
        }
        fn(store);
        store.put(next, "writer");
      } catch (e) {
        failure = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      writerToken = next;
      resolve();
    };
    tx.onabort = () => reject(failure || tx.error || Error("Speicherfehler"));
  });
}
function reportStorageError() {
  const message = storageConflict
    ? "Anderer Tab aktiv · Datei sichern"
    : "Speichern fehlgeschlagen · Datei sichern";
  $("#status").dataset.warning = "true";
  $("#status").textContent = message;
  if (!modal.open) toast(message + " (.comic)");
}
function persist() {
  queueThumb();
  if (!ready || !db) return;
  changeCount++;
  clearTimeout(timer);
  $("#status").textContent = "Speichert …";
  pendingSince ||= performance.now();
  // Continuous typing still gets saved. Finish an active pen stroke before committing.
  const due = Math.max(
    0,
    Math.min(700, 15000 - (performance.now() - pendingSince)),
  );
  timer = setTimeout(function whenIdle() {
    if (drag) timer = setTimeout(whenIdle, 200);
    else storeSession();
  }, due);
}
// A stored checkpoint has its own media in IndexedDB. Decoded images in RAM
// are needed only by the open book and the states that undo/redo can reach.
function releaseUnusedImages(images) {
  if (drag || transformSession) return;
  const unused = new Set(Object.keys(assets).filter((k) => k.startsWith("image")));
  for (const id of images) unused.delete(id);
  for (const state of [...past, ...future]) {
    if (!unused.size) return;
    for (const sheet of state.doc.pages)
      for (const panel of sheet.panels) unused.delete(panel.img);
  }
  for (const id of unused) delete assets[id];
}
function storeSession(label = "", staged = null) {
  clearTimeout(timer);
  if (!ready || !db) return Promise.resolve(false);
  pendingSince = 0;
  writing = writing
    .then(async () => {
      const old = staged?.book ?? currentBook,
        source = staged?.documentData ?? doc,
        at = staged?.page ?? page,
        count = changeCount;
      if (
        !staged &&
        old.rev &&
        count === savedCount &&
        !label &&
        old.page === page
      )
        return true;
      const now = Date.now(),
        rev = projectId(),
        id = old.id;
      const images = [
        ...new Set(
          source.pages
            .flatMap((p) => p.panels.map((q) => q.img))
            .filter((key) => key?.startsWith("image")),
        ),
      ];
      const book = {
        ...old,
        name: source.name,
        updated: now,
        pages: source.pages.length,
        page: at,
        images,
        rev,
        versions: old.versions.slice(),
      };
      const snapshot = {
        rev,
        page: at,
        images,
        updated: now,
        pages: book.pages,
        name: book.name,
      };
      if (label) book.versions.unshift({ ...snapshot, label });
      // Keep an initial baseline, then one automatic checkpoint per five-minute interval.
      if (
        !label &&
        (!old.lastBackup || now - old.lastBackup >= backupInterval)
      ) {
        book.versions.unshift(snapshot);
        book.lastBackup = now;
      }
      let automatic = 0;
      book.versions = book.versions.filter((v) => v.label || ++automatic <= 8);
      const keep = new Set([rev, ...book.versions.map((v) => v.rev)]);
      const before = mediaKeys(old),
        after = mediaKeys(book);
      const draft = structuredClone(source),
        prefs = sessionPrefs(id);
      // A project import is committed together with its new font families.
      // Keep the live library unchanged until IndexedDB confirms the write.
      if (staged?.batch) {
        prefs.customFonts = staged.batch.library;
        prefs.profiles = staged.profiles;
      }
      await writeRecords((store) => {
        for (const key of images)
          if (!before.has(key))
            store.put(
              (staged?.pictures[key] ?? assets[key]).src,
              mediaKey(id, key),
            );
        for (const key of before)
          if (!after.has(key)) store.delete(mediaKey(id, key));
        for (const v of [old, ...old.versions])
          if (v.rev && !keep.has(v.rev)) store.delete(recordKey(id, v.rev));
        store.put(draft, recordKey(id, rev));
        store.put(book, projectPrefix + id);
        store.put(prefs, "editor");
      });
      delete $("#status").dataset.warning;
      currentBook = book;
      savedCount = count;
      if (count === changeCount) {
        $("#status").textContent = "Lokal gesichert";
        if (!staged && source === doc) releaseUnusedImages(images);
      }
      return true;
    })
    .catch(() => {
      reportStorageError();
      return false;
    });
  return writing;
}
function flushOnExit() {
  if (
    !projectBusy &&
    ready &&
    db &&
    (changeCount !== savedCount ||
      (currentBook.rev && page !== currentBook.page))
  )
    storeSession();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushOnExit();
});
window.addEventListener("pagehide", flushOnExit);
async function readDraft(book, version = book) {
  const [documentData, ...sources] = await Promise.all([
    getRecord(recordKey(book.id, version.rev)),
    ...version.images.map((k) => getRecord(mediaKey(book.id, k))),
  ]);
  if (!documentData?.pages?.length || sources.some((src) => !src))
    throw Error("Projekt unvollständig");
  const pictures = {};
  for (const [i, key] of version.images.entries())
    pictures[key] = await loadImage(sources[i]);
  return { documentData, pictures, at: version.page };
}
async function resume() {
  try {
    db = await new Promise((ok, no) => {
      const req = indexedDB.open("StromschlagComicStudio", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("session");
      req.onsuccess = () => ok(req.result);
      req.onerror = no;
    });
    const [data, token] = await Promise.all([
      getRecord("editor"),
      getRecord("writer"),
    ]);
    writerToken = token;
    $("#status").textContent = "Lokale Sicherung aktiv";
    if (!data) return;
    fxSaved = data.fxSaved || [];
    for (const f of data.customFonts) await restoreFont(f, true);
    if (data.id) {
      currentBook = await getRecord(projectPrefix + data.id);
      const loaded = await readDraft(currentBook);
      Object.assign(assets, loaded.pictures);
      doc = loaded.documentData;
      page = loaded.at;
    } else {
      legacySession = true;
      // Do not touch the previous session until the first successful commit.
      for (const [k, src] of Object.entries(data.images))
        assets[k] = await loadImage(src);
      doc = data.doc;
      page = data.page;
    }
    ({ profiles, styles, defaults, uiScale } = data);
    mixPresets = data.mixPresets || [];
    defaults = { ...base, autoTail: 1, ...defaults };
    if (defaults.size === 36 && !data.dialogueVersion)
      defaults.size = base.size;
    if (data.brushPrefs) loadBrushPrefs(data.brushPrefs);
    else if (Number.isFinite(data.mouseSmooth))
      pen.mouseSmooth = clamp(data.mouseSmooth, 0, 100);
    pencilOnly = data.gestureVersion === 1 ? data.pencilOnly : true;
    order = data.order ?? [];
    recent = data.recent ?? [];
    sortMode = data.sortMode ?? "manual";
    setObjectSelection(pg().items.length ? withGroups([0]) : []);
    setScale(uiScale);
  } catch {
    db = null;
    $("#status").dataset.warning = "true";
    $("#status").textContent = "Bitte manuell speichern";
  }
}
async function coverPreview() {
  const target = document.createElement("canvas"),
    scratch = document.createElement("canvas");
  target.width = scratch.width = 200;
  target.height = scratch.height = 283;
  const c = paintStrip(0, target, scratch, 200, 283, 0);
  const svg = sheetVector(0);
  svg.setAttribute("width", 200);
  svg.setAttribute("height", 283);
  // A thumbnail only. Never store user-provided HTML in the library.
  try {
    await embedFonts(svg, new Set(doc.pages[0].items.flatMap(objectFonts)));
    c.drawImage(await decodeVector(svg), 0, 0);
  } catch {}
  return target.toDataURL("image/jpeg", 0.84);
}
async function flushBook() {
  if (!db) return false;
  if (!(await storeSession())) return false;
  if (currentBook.coverRev !== currentBook.rev) {
    const cover = await coverPreview();
    const meta = { ...currentBook, cover, coverRev: currentBook.rev };
    await writeRecords((store) => store.put(meta, projectPrefix + meta.id));
    currentBook = meta;
  }
  return true;
}
function localError() {
  dialog(
    "Lokale Sicherung nicht verfügbar",
    "<p>" +
      (storageConflict
        ? "Ein anderes Fenster hat gespeichert. Sichere dieses Projekt als Datei und lade das Studio neu."
        : "Sichere deinen Comic als Datei, bevor du wechselst. Prüfe den freien Speicher und die Browser-Einstellungen.") +
      "</p>" +
      wide("save", "save", "Als .comic sichern", "yellow"),
  );
}
async function projectTask(fn) {
  if (projectBusy || !ready || drag) return;
  projectBusy = true;
  const controls = document.querySelectorAll(
    "body>main,body>header,#menubar,#bottom,#pageStrip",
  );
  for (const control of controls) control.inert = true;
  try {
    await fn();
  } catch (error) {
    console.error(error);
    if (storageConflict) localError();
    else
      dialog(
        "Projektaktion fehlgeschlagen",
        "<p>Die gespeicherten Projekte bleiben erhalten. Bitte Speicherplatz prüfen und eine Datei sichern.</p>" +
          wide("save", "save", "Als .comic sichern", "yellow"),
      );
  } finally {
    projectBusy = false;
    for (const control of controls) control.inert = false;
  }
}
async function changeBook(
  next,
  at = 0,
  book = null,
  pictures = {},
  newPage = false,
  staged = null,
) {
  if (db) {
    if (!(await flushBook())) return localError();
  } else if (
    !confirm(
      "Keine lokale Sicherung verfügbar. Aktuelles Projekt trotzdem verlassen?",
    )
  )
    return;
  // Continue showing the previous document until all its successor's
  // media, font references and metadata have been written successfully.
  const nextBook = book || { id: projectId(), versions: [] };
  const index = clamp(at, 0, next.pages.length - 1);
  if (db) {
    if (
      !(await storeSession("", {
        ...staged,
        pictures,
        book: nextBook,
        documentData: next,
        page: index,
      }))
    )
      return localError();
  } else currentBook = nextBook;
  doc = next;
  page = index;
  Object.assign(assets, pictures);
  if (staged) {
    installFonts(staged.batch);
    profiles = staged.profiles;
  }
  for (const key of Object.keys(assets))
    if (key.startsWith("image") && !currentBook.images?.includes(key) && db)
      delete assets[key];
  past = [];
  future = [];
  pendingCue = null;
  pendingBalloon = null;
  previewFont = null;
  editing = null;
  switchPage(page);
  if (newPage) mode = "Panels";
  modal.close();
  ui();
}
const projectDate = (stamp) =>
  new Date(stamp).toLocaleString("de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
function shelfButton(action, label, cls = "border") {
  return (
    '<button class="' +
    cls +
    '" data-shelf="' +
    action +
    '">' +
    label +
    "</button>"
  );
}
function showVersions() {
  const book = currentBook;
  dialog(
    "Sicherungen",
    '<div id="versions"><h3>' +
      esc(doc.name) +
      "</h3><p>Die letzten acht automatischen Stände bleiben erhalten. Benannte Sicherungen bleiben bis zum Löschen. Wiederherstellen öffnet eine Kopie.</p>" +
      '<form id="checkpoint"><input maxlength="60" aria-label="Name der Sicherung" placeholder="z. B. Vor dem Lettering"><button class="yellow">Stand sichern</button></form>' +
      '<div class="versionList">' +
      book.versions
        .map(
          (v) =>
            '<div class="version"><div><strong>' +
            esc(v.label || "Automatisch") +
            "</strong><small>" +
            projectDate(v.updated) +
            " · " +
            v.pages +
            " S.</small></div>" +
            shelfButton("recover:" + v.rev, "Als Kopie öffnen") +
            (v.label ? shelfButton("discard:" + v.rev, "Löschen") : "") +
            "</div>",
        )
        .join("") +
      "</div>" +
      shelfButton("list", "Zur Projektübersicht") +
      "</div>",
  );
  $("#checkpoint").onsubmit = (e) => {
    e.preventDefault();
    const label = $("#checkpoint input").value.trim() || "Manuell";
    projectTask(async () => {
      if (!(await storeSession(label))) return localError();
      showVersions();
    });
  };
}
async function projectShelf(trash = false) {
  if (!(await flushBook())) return localError();
  const all = await getRecord(projectPrefix, true);
  const books = all
    .filter((b) => !!b.trash === trash)
    .sort((a, b) => b.updated - a.updated);
  dialog(
    trash ? "Papierkorb" : "Meine Comics",
    '<div id="shelf"><div class="shelfTools">' +
      (trash
        ? shelfButton("list", "Zurück")
        : shelfButton("create", icon("file-plus") + "Neues Projekt", "yellow") +
          shelfButton("import", icon("folder-open") + "Datei öffnen") +
          shelfButton("versions", "Sicherungen") +
          shelfButton("trash", "Papierkorb")) +
      '</div><div class="books">' +
      (books
        .map((b) => {
          const active = b.id === currentBook.id;
          const title = esc(b.name);
          return (
            '<article class="book' +
            (active ? " current" : "") +
            '"><button class="bookCover" ' +
            (trash ? "disabled" : 'data-shelf="load:' + b.id + '"') +
            ' aria-label="' +
            title +
            ' öffnen">' +
            (b.cover
              ? '<img alt="" src="' + b.cover + '">'
              : "<span>" + icon("files") + "</span>") +
            "</button><h3>" +
            title +
            "</h3><p>" +
            (active ? "Geöffnet · " : "") +
            b.pages +
            (b.pages === 1 ? " Seite" : " Seiten") +
            "<br>" +
            projectDate(b.updated) +
            '</p><div class="bookTools">' +
            (trash
              ? shelfButton("restore:" + b.id, "Zurückholen") +
                shelfButton("erase:" + b.id, "Löschen")
              : shelfButton("copy:" + b.id, "Kopieren") +
                (active
                  ? shelfButton("renameBook", "Umbenennen")
                  : shelfButton("archive:" + b.id, "Papierkorb"))) +
            "</div></article>"
          );
        })
        .join("") || "<p>Papierkorb ist leer.</p>") +
      '</div><p>Auf diesem Gerät in diesem Browser gespeichert. Beim Löschen der Websitedaten gehen auch Sicherungen verloren.</p><div class="shelfTools">' +
      shelfButton(
        "download",
        icon("save") + "Aktuellen Comic als Datei sichern",
      ) +
      '<label><input id="shelfStart" type="checkbox"> Beim Start zeigen</label></div></div>',
  );
  try {
    $("#shelfStart").checked = localStorage.getItem("comic-shelf") === "1";
  } catch {}
  $("#shelfStart").onchange = (e) => {
    try {
      localStorage.setItem("comic-shelf", e.target.checked ? "1" : "0");
    } catch {}
  };
}
function openProjects() {
  return projectTask(() => projectShelf());
}
function setupProjects() {
  $("#status").onclick = openProjects;
  $("#status").title = "Projektübersicht öffnen";
  modal.addEventListener("click", (e) => {
    const action = e.target.closest("[data-shelf]")?.dataset.shelf;
    if (!action || projectBusy) return;
    const [cmd, id] = action.split(":");
    if (cmd === "download") return exportProject();
    if (cmd === "import") return $("#projectFile").click();
    if (cmd === "create") {
      dialog(
        "Neues Projekt",
        '<form id="createComic"><input aria-label="Projektname" maxlength="60" value="Mein Comic"><button class="wide yellow">Projekt anlegen</button></form>',
      );
      $("#createComic").onsubmit = (e) => {
        e.preventDefault();
        const name = $("#createComic input").value.trim() || "Mein Comic";
        projectTask(() =>
          changeBook({ name, pages: [blank()] }, 0, null, {}, true),
        );
      };
      $("#createComic input").select();
      return;
    }
    if (cmd === "renameBook") {
      modal.close();
      return $("#title").click();
    }
    projectTask(async () => {
      if (cmd === "list" || cmd === "trash")
        return projectShelf(cmd === "trash");
      if (cmd === "versions") return showVersions();
      if (cmd === "recover" || cmd === "discard") {
        const v = currentBook.versions.find((v) => v.rev === id);
        if (!v) return;
        if (cmd === "recover") {
          const result = await readDraft(currentBook, v);
          result.documentData.name += " · Wiederhergestellt";
          return changeBook(
            result.documentData,
            result.at,
            null,
            result.pictures,
          );
        }
        if (!v.label || !confirm("Sicherung „" + v.label + "“ löschen?"))
          return;
        const old = currentBook,
          updated = {
            ...old,
            versions: old.versions.filter((entry) => entry !== v),
          };
        await writeRecords((store) => {
          if (v.rev !== old.rev) store.delete(recordKey(old.id, v.rev));
          const keep = mediaKeys(updated);
          for (const k of v.images)
            if (!keep.has(k)) store.delete(mediaKey(old.id, k));
          store.put(updated, projectPrefix + old.id);
        });
        currentBook = updated;
        return showVersions();
      }
      const book = await getRecord(projectPrefix + id);
      if (!book) return;
      if (cmd === "load" || cmd === "copy") {
        if (cmd === "load" && id === currentBook.id) return modal.close();
        const result = await readDraft(book);
        if (cmd === "copy") result.documentData.name += " · Kopie";
        return changeBook(
          result.documentData,
          result.at,
          cmd === "copy" ? null : book,
          result.pictures,
        );
      }
      if (id === currentBook.id) return;
      if (
        cmd === "erase" &&
        (!book.trash ||
          !confirm(
            "„" + book.name + "“ mit allen Sicherungen endgültig löschen?",
          ))
      )
        return;
      await writeRecords((store) => {
        if (cmd === "erase") {
          for (const v of [book, ...book.versions])
            store.delete(recordKey(id, v.rev));
          for (const k of mediaKeys(book)) store.delete(mediaKey(id, k));
          store.delete(projectPrefix + id);
        } else if (cmd === "archive" || cmd === "restore")
          store.put({ ...book, trash: cmd === "archive" }, projectPrefix + id);
      });
      return projectShelf(cmd === "erase");
    });
  });
  try {
    if (localStorage.getItem("comic-shelf") === "1" && db) openProjects();
  } catch {}
}
